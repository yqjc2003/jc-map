"use client";

/**
 * 天地图服务面板
 *
 * 把账号已开通的 Web 服务接到地图上：
 * - 搜索        /v2/search        搜索 POI 并在地图上标注
 * - 地理编码    /geocoder?ds=     地址 → 坐标（搜索无结果时兜底）
 * - 逆地理编码  /geocoder         点击地图 → 地址气泡（在 map-view 中处理）
 * - 行政区划    /v2/administrative 查询轮廓并绘制
 *
 * UI 层按设计规范 §5，两个页签（搜索 / 行政区划）共用一套契约：
 *
 * - **外壳交给 PanelFrame**（§5.1）：标题、摘要行、操作组都在外壳里，
 *   所以清除按钮从原来的「搜索行尾」提到了头部 —— 头部清的是「结果 + 地图图层」
 *   两处，内容区不再出现第二枚清除按钮。清除的目标跟着当前页签走，
 *   否则在行政区划页签点垃圾桶会去清搜索点，用户根本对不上。
 * - **列表行交给 ListRow**（§5.2）：搜索结果一律两行式，行内不再放按钮。
 * - **加载态分两级**（§7.3）：按钮内 spinner + 文案变化，列表区再来一行 .busy ——
 *   规范明确不允许「按钮变灰但没有文字」。
 * - **空态必须指出下一步动作**（§7.3）：未搜索 / 搜索无结果 / 未查询
 *   是三种不同状态，文案不能都用一句「暂无数据」糊过去。
 * - **相机行为**统一到 §7.1：点单个 POI 是 flyTo(zoom 14 / 1200ms)，
 *   行政区划是一组对象，一律 fitBounds(padding 48 / 900ms)。
 *
 * **页签是受控的**：`tab` / `onTabChange` 由 app/page.tsx 持有。
 * 「全部功能」里「地点搜索」和「行政区划」是两个独立入口，
 * 点哪个都要直接落到对应页签，所以页签状态不能藏在本组件内部。
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Popup } from "maplibre-gl";
import {
  IconLoader2,
  IconSearch,
} from "@/lib/icons";
import type { Map as MapLibreMap } from "maplibre-gl";
import { flyToPoint, fitMapBounds } from "./camera";
import { useMap } from "./map-context";
import { ListRow } from "./list-row";
import { PanelFrame } from "./panel-frame";
import type { ServiceTab } from "./panel-kinds";
import * as tdt from "@/lib/map/tianditu/api";
import { CHINA_SEARCH_BOUNDS, clampMapBound } from "@/lib/map/map-config";
import type { SearchPoi } from "@/lib/map/tianditu/types";
import {
  EMPTY_FEATURE_COLLECTION,
  GEO_SOURCE_IDS,
  buildPointCollection,
  ensureGeoLayers,
  parseBoundaryGeoJSON,
  setGeoData,
} from "@/lib/map/layers";

/** 页签顺序即界面顺序 */
const TABS: { key: ServiceTab; label: string }[] = [
  { key: "search", label: "搜索" },
  { key: "admin", label: "行政区划" },
];

/** 转义 HTML，避免把服务端返回的文本直接注入 DOM */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 坐标串 "lng,lat" → 坐标 */
function parseLonLat(text?: string): { lon: number; lat: number } | null {
  if (!text) return null;
  const parts = text.split(",").map(Number);
  if (parts.length < 2) return null;
  const [lon, lat] = parts;
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return { lon, lat };
}

/** 逐点扩展，避免大行政区轮廓展开为函数参数时超过调用栈上限。 */
function fitToGeoJSON(map: MapLibreMap, geo: unknown) {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      const [x, y] = value;
      if (typeof x === "number" && typeof y === "number") {
        west = Math.min(west, x);
        east = Math.max(east, x);
        south = Math.min(south, y);
        north = Math.max(north, y);
      } else {
        value.forEach(walk);
      }
    } else if (value && typeof value === "object") {
      for (const key of ["features", "geometry", "coordinates"]) {
        walk((value as Record<string, unknown>)[key]);
      }
    }
  };
  walk(geo);
  if (west <= east) fitMapBounds(map, [[west, south], [east, north]]);
}

/** 搜索结果行的次信息：地址优先，没有就退回类型名 / 城市 */
function poiMeta(poi: SearchPoi): string {
  return poi.address ?? poi.typeName ?? poi.city ?? "";
}

export interface ServicePanelProps {
  /** 是否展开 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
  /** 骨架：桌面卡片 / 移动抽屉，由 app/page.tsx 传入 */
  variant: "card" | "sheet";
  /** 当前页签（受控，见文件头） */
  tab: ServiceTab;
  /** 切换页签 */
  onTabChange: (tab: ServiceTab) => void;
}

export function ServicePanel({
  open,
  onClose,
  variant,
  tab,
  onTabChange: setTab,
}: ServicePanelProps) {
  const { map, ready } = useMap();

  const request = useRef(0);
  const pendingFocus = useRef<(() => void) | null>(null);
  const popup = useRef<Popup | null>(null);
  const [selected, setSelected] = useState<SearchPoi | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invalidateRequest = useCallback(() => {
    request.current++;
    pendingFocus.current = null;
  }, []);

  // 离开页签后，旧请求不得覆盖新结果、错误提示或地图视角。
  useEffect(() => {
    setBusy(false);
    setError(null);
    return invalidateRequest;
  }, [open, tab, invalidateRequest]);

  /* ---------------- 搜索 ---------------- */
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<SearchPoi[]>([]);
  /** 是否已经查过一次：区分「还没搜」和「搜了没结果」两种空态 */
  const [searched, setSearched] = useState(false);

  /* ---------------- 行政区划 ---------------- */
  const [adminKeyword, setAdminKeyword] = useState("");
  const [adminName, setAdminName] = useState<string | null>(null);
  /** 轮廓是否真的画出来了（没有 boundary 时只定位到中心点） */
  const [adminDrawn, setAdminDrawn] = useState(false);

  /* ---------------- 地图交互 ---------------- */

  // 等结果列表替换加载提示后，再按抽屉实际高度计算地图可见范围。
  useLayoutEffect(() => {
    if (busy || !open) return;
    pendingFocus.current?.();
    pendingFocus.current = null;
  }, [busy, open]);

  // 样式加载完成后创建业务图层
  useEffect(() => {
    if (!map || !ready) return;
    ensureGeoLayers(map);
  }, [map, ready]);

  const handleSearch = async () => {
    if (!map || busy || !keyword.trim()) return;
    const id = ++request.current;
    setBusy(true);
    setError(null);

    try {
      // 视野很大时经度会超出 [-180,180]，天地图会报「mapBound 解析异常」，
      // 所以这里裁剪到中国境内的合法范围（见 lib/map/map-config.ts）
      const bounds = map.getBounds();
      const mapBound = clampMapBound({
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
      });

      const response = await tdt.searchPlaces({
        keyWord: keyword.trim(),
        queryType: 1,
        start: 0,
        count: 20,
        level: 12,
        mapBound,
        show: 1,
      });

      if (id !== request.current) return;
      let pois = tdt.searchPoints(response);

      // 普通搜索受地图范围限制，视野内没有结果时改用「地名搜索」（queryType=7）
      if (pois.length === 0) {
        const fallback = await tdt.searchPlaces({
          keyWord: keyword.trim(),
          queryType: 7,
          level: 12,
          mapBound: clampMapBound(CHINA_SEARCH_BOUNDS),
          start: 0,
          count: 20,
          show: 1,
        });
        if (id !== request.current) return;
        pois = tdt.searchPoints(fallback);
      }

      // 仍然无结果时用地理编码兜底（地址 → 坐标）
      if (pois.length === 0) {
        const point = await tdt.geocodePoint(keyword.trim());
        if (point) {
          pois = [
            {
              name: keyword.trim(),
              lonlat: `${point.lon},${point.lat}`,
              address: "地理编码结果",
            },
          ];
        }
      }

      if (id !== request.current) return;
      popup.current?.remove();
      setSelected(null);
      setResults(pois);
      setSearched(true);

      const points = pois
        .map((poi) => {
          const coord = parseLonLat(poi.lonlat);
          return coord ? { ...coord, name: poi.name } : null;
        })
        .filter((p): p is { lon: number; lat: number; name: string } => p !== null);

      ensureGeoLayers(map);
      const collection = buildPointCollection(points);
      setGeoData(map, GEO_SOURCE_IDS.points, collection);
      pendingFocus.current = () => {
        if (points.length === 1) {
          flyToPoint(map, [points[0].lon, points[0].lat], 14);
        } else if (points.length > 1) {
          fitToGeoJSON(map, collection);
        }
      };
    } catch (err) {
      if (id !== request.current) return;
      const message = err instanceof tdt.TiandituError ? err.message : "天地图服务连接失败";
      setError(message + "，请检查后重试。");
    } finally {
      if (id === request.current) setBusy(false);
    }
  };

  const focusPoi = (poi: SearchPoi) => {
    if (!map) return;
    const coord = parseLonLat(poi.lonlat);
    if (!coord) {
      setError("该地点没有坐标，请选择其他结果。");
      return;
    }
    setError(null);
    setSelected(poi);
    popup.current?.remove();

    // 点单个 POI 属于「定位到它」：zoom 14 / 1200ms（规范 §7.1）
    flyToPoint(map, [coord.lon, coord.lat], 14);

    popup.current = new Popup({ closeButton: true, maxWidth: "280px" })
      .setLngLat([coord.lon, coord.lat])
      .setHTML(
        `<div class="map-popup"><strong>${escapeHtml(poi.name)}</strong>` +
          (poi.address ? `<span>${escapeHtml(poi.address)}</span>` : "") +
          `</div>`
      )
      .addTo(map);
  };

  /** 清除搜索结果（列表 + 地图上的标注点） */
  const clearSearch = () => {
    popup.current?.remove();
    setSelected(null);
    setResults([]);
    setSearched(false);
    setError(null);
    if (map) {
      setGeoData(map, GEO_SOURCE_IDS.points, EMPTY_FEATURE_COLLECTION);
    }
  };

  /* ---------------- 行政区划 ---------------- */

  const handleAdmin = async () => {
    if (!map || busy || !adminKeyword.trim()) return;
    const id = ++request.current;
    setBusy(true);
    setError(null);

    try {
      const response = await tdt.queryAdministrative({
        keyword: adminKeyword.trim(),
        childLevel: 0,
        extensions: true,
      });

      if (id !== request.current) return;
      clearAdmin();
      const district = response.data?.district?.[0];
      if (!district || (!district.boundary && !district.center)) {
        setError("未找到该行政区划，请检查省市名称后重试。");
        return;
      }

      setAdminName(district.name);

      const geo = parseBoundaryGeoJSON(district.boundary);
      ensureGeoLayers(map);

      if (geo) {
        setGeoData(map, GEO_SOURCE_IDS.boundary, geo);
        setAdminDrawn(true);
        pendingFocus.current = () => fitToGeoJSON(map, geo);
      } else if (district.center) {
        const { lng, lat } = district.center;
        // 只有中心点没有轮廓的退化情况：没有范围可 fitBounds，只能飞过去，
        // 时长沿用行政区划那一档（900ms），不要和 POI 的 1200ms 混起来
        setAdminDrawn(false);
        pendingFocus.current = () => flyToPoint(map, [lng, lat], 8, 900);
      } else {
        setAdminName(null);
        setError("该地区没有可用的轮廓或中心点，请换一个地区查询。");
      }
    } catch (err) {
      if (id !== request.current) return;
      const message = err instanceof tdt.TiandituError ? err.message : "天地图服务连接失败";
      setError(message + "，请检查后重试。");
    } finally {
      if (id === request.current) setBusy(false);
    }
  };

  /* ---------------- 头部清除：按页签清理「结果 + 地图图层」 ---------------- */

  const clearAdmin = () => {
    setAdminName(null);
    setAdminDrawn(false);
    setError(null);
    if (map) {
      setGeoData(map, GEO_SOURCE_IDS.boundary, EMPTY_FEATURE_COLLECTION);
    }
  };

  const handleClear = () => {
    if (tab === "search") clearSearch();
    else clearAdmin();
  };

  const clearDisabled =
    busy || (tab === "search" ? results.length === 0 : adminName === null);

  const clearLabel =
    tab === "search" ? "清除搜索结果" : "清除行政区划轮廓";

  /* ---------------- 页签 ---------------- */

  // role="tablist" 要求方向键在页签之间移动焦点，否则键盘用户到不了另一个页签
  const handleTabKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const offset =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (offset === 0) return;

    event.preventDefault();
    const index = TABS.findIndex((item) => item.key === tab);
    const next = TABS[(index + offset + TABS.length) % TABS.length];
    setTab(next.key);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[data-tab="${next.key}"]`)
      ?.focus();
  };

  const tabs = (
    <nav className="tabs" role="tablist" aria-label="天地图服务" onKeyDown={handleTabKeyDown}>
      {TABS.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          id={`tab-${item.key}`}
          aria-controls={tab === item.key ? `panel-${item.key}` : undefined}
          data-tab={item.key}
          aria-selected={tab === item.key}
          tabIndex={tab === item.key ? 0 : -1}
          onClick={() => setTab(item.key)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );

  if (!open) return null;

  return (
    <PanelFrame
      title="天地图服务"
      meta="搜索 · 行政区划"
      onClose={onClose}
      onClear={handleClear}
      clearDisabled={clearDisabled}
      clearLabel={clearLabel}
      variant={variant}
      tabs={tabs}
    >
      <div key={tab} role="tabpanel" className="service-content" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {error ? <p className="err" role="alert">{error}</p> : null}

        {/* ---------- 搜索 ---------- */}
        {tab === "search" ? (
          <>
            <div className="sec">
              <p className="hint">
                输入地名或地址，在地图上查看搜索结果。
              </p>
              <div className="field-row">
                <input
                  className="field"
                  type="search"
                  value={keyword}
                  placeholder="国家博物馆 / 上海市浦东新区"
                  aria-label="搜索关键词"
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSearch();
                  }}
                />
                <button
                  type="button"
                  className={
                    busy ? "btn btn--primary is-busy" : "btn btn--primary"
                  }
                  disabled={!ready || busy || !keyword.trim()}
                  onClick={handleSearch}
                >
                  {busy ? (
                    <IconLoader2 size={14} aria-hidden />
                  ) : (
                    <IconSearch size={14} aria-hidden />
                  )}
                  {busy ? "查询中…" : "搜索"}
                </button>
              </div>
            </div>

            <div className="sec">
              <div className="sec-label">搜索结果</div>
              {busy ? (
                <p className="busy" role="status">
                  <IconLoader2 size={12} aria-hidden />
                  正在查询…
                </p>
              ) : results.length === 0 ? (
                <p className="empty" role="status">
                  {searched
                    ? "没有匹配的地点，换个关键词试试。"
                    : "输入地名后点击搜索。"}
                </p>
              ) : (
                <>
                  <div className="sumline" role="status">
                    <b>{results.length}</b> 条结果<span>点击可定位</span>
                  </div>
                  <ul className="list">
                    {results.map((poi, index) => (
                      <ListRow
                        key={`${poi.lonlat}-${index}`}
                        active={selected === poi}
                        title={poi.name}
                        sub={poi.county ?? poi.city ?? undefined}
                        meta={poiMeta(poi) || undefined}
                        hint="点击定位"
                        onClick={() => focusPoi(poi)}
                      />
                    ))}
                  </ul>
                </>
              )}
            </div>
          </>
        ) : null}

        {/* ---------- 行政区划 ---------- */}
        {tab === "admin" ? (
          <>
            <div className="sec">
              <p className="hint">
                输入省或市的名称，在地图上绘制行政区轮廓。
              </p>
              <div className="field-row">
                <input
                  className="field"
                  type="search"
                  value={adminKeyword}
                  placeholder="浙江省 / 西安市"
                  aria-label="行政区划名称"
                  onChange={(e) => setAdminKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) handleAdmin();
                  }}
                />
                <button
                  type="button"
                  className={
                    busy ? "btn btn--primary is-busy" : "btn btn--primary"
                  }
                  disabled={!ready || busy || !adminKeyword.trim()}
                  onClick={handleAdmin}
                >
                  {busy ? (
                    <IconLoader2 size={14} aria-hidden />
                  ) : (
                    <IconSearch size={14} aria-hidden />
                  )}
                  {busy ? "查询中…" : "查询"}
                </button>
              </div>
            </div>

            <div className="sec">
              {/* 「已加载」是个状态而不是分区名，没结果时挂上去会和下面的空态自相矛盾 */}
              {adminName ? <div className="sec-label">已加载</div> : null}
              {busy ? (
                <p className="busy" role="status">
                  <IconLoader2 size={12} aria-hidden />
                  正在查询…
                </p>
              ) : adminName ? (
                <div className="sumline" role="status">
                  <b>{adminName}</b>
                  <span>{adminDrawn ? "轮廓已绘制" : "已定位到区域中心"}</span>
                </div>
              ) : (
                // 查不到的详情由上面的 .err 说明，这里只负责指出下一步动作
                <p className="empty" role="status">输入省 / 市名称后点击查询。</p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </PanelFrame>
  );
}
