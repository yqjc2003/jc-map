"use client";

/**
 * 限飞区（禁飞区）面板
 *
 * - 数据源：大疆 FlySafe 地理围栏（经 /api/nfz 代理）
 * - 默认按「当前地图视野」检索；也可以按设备当前位置检索
 * - 结果在地图上以多边形绘制（按等级着色），点击图形看详情
 *
 * 上游接口有 1000km 对角线的硬限制，视野太大时代理层会把检索框按中心缩小，
 * 面板上会给出提示。
 *
 * **摘要为什么只有一个元素**（规范 §2.2 第 10 条）：
 * 旧版 `.nfz-summary` 里只有一句「共 N 个限飞区」，却用 `space-between` 排版，
 * 单元素撑开两端的写法在窄面板里看起来像是布局坏掉了。
 * 现在总数并进 `PanelFrame` 的 meta（头部摘要行），
 * 结果区上方只留一条 `.sumline`（`N 个限飞区` + `按等级排序`），有结果时才出现。
 *
 * **加载为什么要有独立提示**（规范 §2.2 第 5 条 / §5.3）：
 * 旧版查询中只是把按钮文案改成「查询中…」，列表区一片空白，
 * 用户不知道是没数据还是在等。现在按钮内 spinner 与列表级 `.busy` 一起给。
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  IconCurrentLocation,
  IconLoader2,
  IconRadar2,
} from "@/lib/icons";
import { Popup, type MapLayerMouseEvent } from "maplibre-gl";
import { flyToPoint } from "./camera";
import { hitsObservation, useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";
import { ListRow } from "./list-row";
import { fetchNfzAreas, type NfzBounds } from "@/lib/api/nfz";
import { getCurrentPosition } from "@/lib/api/geolocation";
import {
  nfzEffectiveText,
  nfzLevelInfo,
  nfzTypeLabel,
  type NfzArea,
} from "@/lib/nfz/types";
import {
  NFZ_LAYER_IDS,
  clearNfzData,
  ensureNfzLayers,
  setNfzData,
  setNfzSearchBox,
} from "@/lib/map/nfz-layers";

/** 转义 HTML，避免把服务端返回的文本直接注入 DOM */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 等级严重度（数字越小越靠前） */
const LEVEL_SEVERITY: Record<number, number> = {
  2: 0, // 禁飞区
  10: 1, // 特殊限高区
  3: 2, // 加强警告区
  7: 3, // 管制限制区
  0: 4, // 警告区
  1: 5, // 授权区
  8: 6, // 已批准区
};

/** 按当前位置检索时的半径（km） */
const LOCATE_RADIUS_KM = 50;

export interface NfzPanelProps {
  /** 是否开启 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
  /** 骨架：桌面卡片 / 移动抽屉，由 app/page.tsx 传入 */
  variant: "card" | "sheet";
}

export function NfzPanel({ open, onClose, variant }: NfzPanelProps) {
  const { map, ready, registerInteractiveLayer, unregisterInteractiveLayer } =
    useMap();

  const popupRef = useRef<Popup | null>(null);
  const initialized = useRef(false);
  const queryVersion = useRef(0);
  const focusTarget = useRef<[number, number] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hasResult, setHasResult] = useState(false);
  const [areas, setAreas] = useState<NfzArea[]>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);

  useLayoutEffect(() => {
    if (loading) return;
    if (map && open && focusTarget.current) {
      flyToPoint(map, focusTarget.current, 12);
    }
    focusTarget.current = null;
  }, [map, loading, open]);

  /* ---------------- 查询 ---------------- */

  const runQuery = useCallback(
    async (params: {
      bounds?: NfzBounds;
      lon?: number;
      lat?: number;
      radius?: number;
    }, focusBox = false) => {
      if (!map || !ready) return;

      const version = ++queryVersion.current;
      popupRef.current?.remove();
      setSelectedId(null);
      setLoading(true);
      setError(null);

      try {
        const result = await fetchNfzAreas(params);
        if (version !== queryVersion.current) return;
        setHasResult(true);
        setAreas(result.areas);
        setTruncated(result.truncated);
        setNfzData(map, result.areas);
        setNfzSearchBox(map, result.bounds);
        if (focusBox) focusTarget.current = [result.center.lng, result.center.lat];
      } catch (err) {
        if (version !== queryVersion.current) return;
        focusTarget.current = null;
        setHasResult(false);
        setAreas([]);
        setTruncated(false);
        clearNfzData(map);
        const reason = err instanceof Error && /[\u4e00-\u9fff]/.test(err.message) ? err.message : "限飞区查询失败";
        setError(reason + "，请调整视野或稍后重试。");
      } finally {
        if (version === queryVersion.current) setLoading(false);
      }
    },
    [map, ready]
  );

  /** 按当前地图视野检索 */
  const queryViewport = useCallback(async (focusBox = true) => {
    if (!map) return;
    const b = map.getBounds();
    await runQuery({
      bounds: {
        west: b.getWest(),
        south: b.getSouth(),
        east: b.getEast(),
        north: b.getNorth(),
      },
    }, focusBox);
  }, [map, runQuery]);

  /** 按设备当前位置检索 */
  const queryByPosition = useCallback(async () => {
    if (!ready || !map) return;
    const version = ++queryVersion.current;
    setError(null);
    setLocating(true);
    try {
      const position = await getCurrentPosition();
      if (version !== queryVersion.current) return;
      setLocating(false);
      focusTarget.current = [position.lng, position.lat];
      await runQuery({
        lon: position.lng,
        lat: position.lat,
        radius: LOCATE_RADIUS_KM,
      });
    } catch (err) {
      if (version === queryVersion.current) setError(err instanceof Error ? err.message : "定位失败，请重试。");
    } finally {
      if (version === queryVersion.current) setLocating(false);
    }
  }, [map, ready, runQuery]);

  /* 首次打开时查询；收起面板保留地图结果 */
  useEffect(() => {
    if (!map || !ready) return;
    ensureNfzLayers(map);
    if (open && !initialized.current) {
      initialized.current = true;
      void queryViewport(false);
    }
  }, [map, ready, open, queryViewport]);

  const clearResults = () => {
    popupRef.current?.remove();
    popupRef.current = null;
    queryVersion.current += 1;
    focusTarget.current = null;
    setSelectedId(null);
    setLocating(false);
    setLoading(false);
    setHasResult(false);
    setAreas([]);
    setTruncated(false);
    setError(null);
    if (map) clearNfzData(map);
  };

  /* ---------------- 注册业务图层（点击时不再弹地址气泡） ---------------- */

  useEffect(() => {
    const layers = [NFZ_LAYER_IDS.fill, NFZ_LAYER_IDS.outline];

    if (map && ready) layers.forEach(registerInteractiveLayer);

    return () => {
      layers.forEach(unregisterInteractiveLayer);
    };
  }, [map, ready, registerInteractiveLayer, unregisterInteractiveLayer]);

  /* ---------------- 点击地图上的限飞区看详情 ---------------- */

  useEffect(() => {
    if (!map || !ready) return;

    const handleClick = (event: MapLayerMouseEvent) => {
      if (hitsObservation(event)) return;
      const feature = event.features?.[0];
      const props = feature?.properties as Record<string, unknown> | undefined;
      if (!props) return;

      const height = Number(props.height);
      const beginAt = Number(props.beginAt);
      const endAt = Number(props.endAt);

      const area: NfzArea = {
        area_id: Number(props.areaId),
        name: String(props.name ?? ""),
        type: Number(props.type),
        shape: 0,
        lat: Number(props.centerLat),
        lng: Number(props.centerLng),
        radius: Number(props.radius),
        level: Number(props.level) as NfzArea["level"],
        begin_at: beginAt,
        end_at: endAt,
        country: "CN",
        city: String(props.city ?? ""),
        polygon_points: null,
        color: String(props.color ?? ""),
        url: String(props.url ?? ""),
        sub_areas: null,
        description: String(props.description ?? ""),
        height: height,
        address: String(props.address ?? ""),
        data_source: 0,
      };

      const effective = nfzEffectiveText(area);
      setSelectedId(area.area_id);
      const url = /^https?:\/\//i.test(area.url) ? area.url : "";

      popupRef.current?.remove();
      popupRef.current = new Popup({ closeButton: true, maxWidth: "280px" })
        .setLngLat([event.lngLat.lng, event.lngLat.lat])
        .setHTML(
          `<div class="map-popup"><strong>${escapeHtml(area.name)}</strong>` +
            `<span>${escapeHtml(
              `${nfzLevelInfo(area.level).label} · ${nfzTypeLabel(area.type)}`
            )}</span>` +
            (effective ? `<span>${escapeHtml(effective)}</span>` : "") +
            (area.address ? `<span>${escapeHtml(area.address)}</span>` : "") +
            (area.description
              ? `<span>${escapeHtml(area.description)}</span>`
              : "") +
            (url
              ? `<span><a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">大疆公告</a></span>`
              : "") +
            `</div>`
        )
        .addTo(map);
    };

    map.on("click", [NFZ_LAYER_IDS.fill, NFZ_LAYER_IDS.outline], handleClick);

    return () => {
      map.off("click", [NFZ_LAYER_IDS.fill, NFZ_LAYER_IDS.outline], handleClick);
    };
  }, [map, ready]);

  /* ---------------- 排序：禁飞区在前 ---------------- */

  const sorted = useMemo(() => {
    return [...areas].sort((a, b) => {
      const sa = LEVEL_SEVERITY[a.level] ?? 9;
      const sb = LEVEL_SEVERITY[b.level] ?? 9;
      if (sa !== sb) return sa - sb;
      return a.name.localeCompare(b.name, "zh-CN");
    });
  }, [areas]);

  /* ---------------- 点击列表项：飞到该区域 ---------------- */

  const handleSelect = (area: NfzArea) => {
    if (!map) return;
    popupRef.current?.remove();
    setSelectedId(area.area_id);
    flyToPoint(map, [area.lng, area.lat], 13);
  };


  if (!open) return null;

  return (
    <PanelFrame
      title="限飞区查询"
      meta="大疆 FlySafe · 仅检索中国大陆"
      onClose={onClose}
      onClear={clearResults}
      clearDisabled={!hasResult && !loading && !locating}
      clearLabel="清除限飞区"
      onRefresh={() => void queryViewport()}
      refreshing={loading}
      refreshDisabled={!ready || locating}
      refreshLabel="按当前视野重新查询"
      variant={variant}
    >
      {error ? <p className="err" role="alert">{error}</p> : null}

      {/* ---------- 检索 ---------- */}
      <div className="sec">
        <p className="hint">
          按当前视野查询，或查看当前位置周边 50 公里内的限飞区。
        </p>

        <div className="field-row">
          <button
            type="button"
            className={loading ? "btn btn--primary is-busy" : "btn btn--primary"}
            onClick={() => void queryViewport()}
            disabled={!ready || loading || locating}
          >
            {loading ? <IconLoader2 size={14} /> : <IconRadar2 size={14} />}
            {loading ? "查询中…" : "查询当前视野"}
          </button>
          <button
            type="button"
            className={locating ? "btn is-busy" : "btn"}
            onClick={() => void queryByPosition()}
            disabled={!ready || loading || locating}
          >
            {locating ? <IconLoader2 size={14} /> : <IconCurrentLocation size={14} />}
            {locating ? "定位中…" : "按当前位置"}
          </button>
        </div>
      </div>

      {/* ---------- 结果 ---------- */}
      <div className="sec">
        {truncated ? (
          <p className="hint warn">
            当前视野超过大疆接口的检索上限（矩形对角线 ≤ 1000km），已按中心自动缩小范围。
          </p>
        ) : null}

        {/* 列表级加载：按钮的 spinner 只管按钮本身，结果区要有自己的一行 */}
        {loading ? (
          <p className="busy" role="status">
            <IconLoader2 size={12} />
            正在查询限飞区…
          </p>
        ) : null}

        {/* 空态分两种：还没查过 → 指出下一步动作；查过没结果 → 指出该怎么调 */}
        {!loading && areas.length === 0 && !error ? (
          <p className="empty" role="status">
            {hasResult
              ? "当前范围内没有限飞区记录，缩小地图再查一次。"
              : "点击查询当前视野，查看限飞区。"}
          </p>
        ) : null}

        {areas.length > 0 ? (
          <>
            <div className="sumline" role="status">
              <b>{areas.length}</b> 个限飞区
              <span>按等级排序</span>
            </div>

            <ul className="list">
              {sorted.map((area) => {
                const info = nfzLevelInfo(area.level);
                const effective = nfzEffectiveText(area);
                const type = nfzTypeLabel(area.type);

                return (
                  <ListRow
                    key={`${area.area_id}-${area.name}`}
                    active={selectedId === area.area_id}
                    title={area.name}
                    dot={info.color}
                    meta={
                      <span>
                        {info.label}{type !== info.label && " · " + type}
                        {effective && <> · <span className="reading">{effective}</span></>}
                      </span>
                    }
                    onClick={() => handleSelect(area)}
                    hint="点击在地图上定位"
                  />
                );
              })}
            </ul>
          </>
        ) : null}
      </div>
    </PanelFrame>
  );
}
