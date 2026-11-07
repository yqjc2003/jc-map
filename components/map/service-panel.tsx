"use client";

/**
 * 天地图服务面板
 *
 * 把账号已开通的 Web 服务接到地图上：
 * - 搜索        /v2/search        搜索 POI 并在地图上标注
 * - 地理编码    /geocoder?ds=     地址 → 坐标（搜索无结果时兜底）
 * - 逆地理编码  /geocoder         点击地图 → 地址气泡（在 map-view 中处理）
 * - 驾车        /drive            路线规划并绘制
 * - 公交        /transit          线路规划并绘制
 * - 行政区划    /v2/administrative 查询轮廓并绘制
 * - 静态地图    /staticimage      生成当前视野的静态图
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Popup } from "maplibre-gl";
import {
  Bus,
  Car,
  Footprints,
  ImageDown,
  MapPin,
  Route,
  Search,
  X,
} from "lucide-react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";
import * as tdt from "@/lib/map/tianditu/api";
import { clampMapBound } from "@/lib/map/map-config";
import type { SearchPoi } from "@/lib/map/tianditu/types";
import {
  EMPTY_FEATURE_COLLECTION,
  GEO_SOURCE_IDS,
  buildLineCollection,
  buildPointCollection,
  ensureGeoLayers,
  parseBoundaryGeoJSON,
  setGeoData,
} from "@/lib/map/layers";

/** 面板页签 */
type PanelTab = "search" | "route" | "admin" | "export";

/** 路线端点 */
interface Endpoint {
  name: string;
  lon: number;
  lat: number;
}

/** 转义 HTML，避免把服务端返回的文本直接注入 DOM */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 距离格式化（米 → 公里），用于公交分段距离 */
function formatDistance(meters?: number): string {
  if (!meters || !Number.isFinite(meters)) return "";
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

/** 距离格式化（公里），天地图驾车 XML 的 distance 单位就是公里 */
function formatKm(km?: number): string {
  if (!km || !Number.isFinite(km)) return "";
  return km >= 10 ? `${km.toFixed(0)} km` : `${km.toFixed(1)} km`;
}

/** 耗时格式化（秒 → 分钟） */
function formatMinutes(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "";
  return `约 ${Math.max(1, Math.round(seconds / 60))} 分钟`;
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

/** 公交规划 resultCode → 可读提示（见 doc/天地图-api.md 第 2 节） */
const TRANSIT_ERRORS: Record<number, string> = {
  1: "公交规划失败：找不到起点",
  2: "公交规划失败：找不到终点",
  3: "公交规划失败：未规划出线路",
  4: "起终点相距 200 米以内，天地图不规划公交，建议改用驾车",
  5: "起终点相距 500 米以内，公交结果可能不完整",
  6: "公交规划失败：参数错误",
};

/** 让地图视野包含一组点 */
function fitToPoints(map: MapLibreMap, points: [number, number][]): void {
  if (points.length === 0) return;
  const lons = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  map.fitBounds(
    [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ],
    { padding: 60, duration: 900 }
  );
}

/** 让地图视野包含一个 GeoJSON 要素集合 */
function fitToGeoJSON(map: MapLibreMap, geo: unknown): void {
  const coordinates: number[] = [];

  // 注意：传进来的是 FeatureCollection（对象），不能只遍历数组，
  // 否则会在第一层就 return 掉，视野永远不动。
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      // [lng, lat] 是一个坐标点
      if (
        value.length >= 2 &&
        typeof value[0] === "number" &&
        typeof value[1] === "number"
      ) {
        coordinates.push(value[0], value[1]);
        return;
      }
      value.forEach(walk);
      return;
    }
    if (value && typeof value === "object") {
      Object.values(value).forEach(walk);
    }
  };

  walk(geo);

  if (coordinates.length < 4) return;
  const lons = coordinates.filter((_, i) => i % 2 === 0);
  const lats = coordinates.filter((_, i) => i % 2 === 1);
  map.fitBounds(
    [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ],
    { padding: 40, duration: 900 }
  );
}

interface ServicePanelProps {
  /** 是否展开 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
}

export function ServicePanel({ open, onClose }: ServicePanelProps) {
  const { map, ready, picking, setPicking, onPick } = useMap();

  const [tab, setTab] = useState<PanelTab>("search");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* ---------------- 搜索 ---------------- */
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<SearchPoi[]>([]);

  /* ---------------- 路线 ---------------- */
  const [routeMode, setRouteMode] = useState<"drive" | "walk" | "transit">("drive");
  /** 驾车策略：0 最快、1 最短、2 避开高速 */
  const [driveStyle, setDriveStyle] = useState<"0" | "1" | "2">("0");
  const [originText, setOriginText] = useState("");
  const [destinationText, setDestinationText] = useState("");
  const [origin, setOrigin] = useState<Endpoint | null>(null);
  const [destination, setDestination] = useState<Endpoint | null>(null);
  const [routeSummary, setRouteSummary] = useState<string[]>([]);
  /** 驾车 / 步行的转向步骤 */
  const [routeSteps, setRouteSteps] = useState<string[]>([]);

  /* ---------------- 行政区划 ---------------- */
  const [adminKeyword, setAdminKeyword] = useState("");
  const [adminName, setAdminName] = useState<string | null>(null);

  /* ---------------- 静态地图 ---------------- */
  const [staticUrl, setStaticUrl] = useState<string | null>(null);

  /** 当前点选目标（与 context 同步） */
  const pickTargetRef = useRef<"origin" | "destination" | null>(null);

  /* ---------------- 地图交互 ---------------- */

  // 样式加载完成后创建业务图层
  useEffect(() => {
    if (!map || !ready) return;
    ensureGeoLayers(map);
  }, [map, ready]);

  // 注册点选回调
  useEffect(() => {
    onPick((point) => {
      const target = pickTargetRef.current;
      if (!target) return;
      const name = `${point.lon.toFixed(4)}, ${point.lat.toFixed(4)}`;
      if (target === "origin") {
        setOrigin({ name, lon: point.lon, lat: point.lat });
        setOriginText(name);
      } else {
        setDestination({ name, lon: point.lon, lat: point.lat });
        setDestinationText(name);
      }
      pickTargetRef.current = null;
      setPicking(null);
    });
    return () => onPick(null);
  }, [onPick, setPicking]);

  // 关闭面板时退出点选模式
  useEffect(() => {
    if (!open && picking) {
      pickTargetRef.current = null;
      setPicking(null);
    }
  }, [open, picking, setPicking]);

  const startPicking = (target: "origin" | "destination") => {
    if (picking === target) {
      pickTargetRef.current = null;
      setPicking(null);
      return;
    }
    pickTargetRef.current = target;
    setPicking(target);
  };

  /** 统一的异常处理：把天地图错误码翻译成人话 */
  const handleError = useCallback((err: unknown) => {
    if (err instanceof tdt.TiandituError) {
      setError(err.message);
    } else {
      setError(err instanceof Error ? err.message : String(err));
    }
    console.error("[tianditu]", err);
  }, []);

  /* ---------------- 搜索 ---------------- */

  const handleSearch = async () => {
    if (!map || !keyword.trim()) return;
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

      let pois = response.pois ?? [];

      // 普通搜索受地图范围限制，视野内没有结果时改用「地名搜索」（queryType=7）
      if (pois.length === 0) {
        const fallback = await tdt.searchPlaces({
          keyWord: keyword.trim(),
          queryType: 7,
          start: 0,
          count: 20,
          show: 1,
        });
        pois = fallback.pois ?? [];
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

      setResults(pois);

      const points = pois
        .map((poi) => {
          const coord = parseLonLat(poi.lonlat);
          return coord ? { ...coord, name: poi.name } : null;
        })
        .filter((p): p is { lon: number; lat: number; name: string } => p !== null);

      ensureGeoLayers(map);
      setGeoData(map, GEO_SOURCE_IDS.points, buildPointCollection(points));

      if (points.length > 0) {
        fitToPoints(
          map,
          points.map((p) => [p.lon, p.lat] as [number, number])
        );
      }
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const focusPoi = (poi: SearchPoi) => {
    if (!map) return;
    const coord = parseLonLat(poi.lonlat);
    if (!coord) return;

    // 慢速飞行过去，方便看清移动路径
    map.flyTo({ center: [coord.lon, coord.lat], zoom: 13, duration: 2500 });

    new Popup({ closeButton: true, maxWidth: "280px" })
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
    setResults([]);
    setError(null);
    if (map) {
      setGeoData(map, GEO_SOURCE_IDS.points, EMPTY_FEATURE_COLLECTION);
    }
  };

  /* ---------------- 路线 ---------------- */

  /**
   * 把输入的文字解析成坐标
   * 先按 "lng,lat" 直接解析，失败再走天地图地理编码
   */
  const resolveEndpoint = async (
    text: string,
    picked: Endpoint | null
  ): Promise<Endpoint | null> => {
    const value = text.trim();
    if (!value) return picked;

    const direct = parseLonLat(value);
    if (direct) {
      return { name: value, lon: direct.lon, lat: direct.lat };
    }

    const point = await tdt.geocodePoint(value);
    if (!point) return picked;
    return { name: value, lon: point.lon, lat: point.lat };
  };

  const handlePlan = async () => {
    if (!map) return;
    setBusy(true);
    setError(null);
    setRouteSummary([]);
    setRouteSteps([]);

    try {
      const from = await resolveEndpoint(originText, origin);
      const to = await resolveEndpoint(destinationText, destination);
      if (!from || !to) {
        setError("请先设置起点和终点");
        return;
      }

      ensureGeoLayers(map);

      if (routeMode === "transit") {
        const result = await tdt.planTransit({
          startposition: `${from.lon},${from.lat}`,
          endposition: `${to.lon},${to.lat}`,
          linetype: "0",
        });

        const lines = tdt.extractTransitLines(result);
        if (lines.length === 0) {
          setError(TRANSIT_ERRORS[result.resultCode ?? -1] ?? "未获取到公交线路");
          return;
        }

        setGeoData(
          map,
          GEO_SOURCE_IDS.route,
          buildLineCollection(lines.map((line) => ({ coordinates: line.points })))
        );

        setRouteSummary(
          lines.map(
            (line) =>
              `${line.name}${line.distance ? ` · ${formatDistance(line.distance)}` : ""}`
          )
        );

        fitToPoints(map, lines.flatMap((line) => line.points));
      } else {
        // 驾车 / 步行都走 /drive，style=3 即步行
        const isWalk = routeMode === "walk";
        const result = await tdt.planDriving({
          orig: `${from.lon},${from.lat}`,
          dest: `${to.lon},${to.lat}`,
          style: isWalk ? "3" : driveStyle,
        });

        const path = tdt.extractDrivingPath(result);
        if (path.points.length < 2) {
          setError(
            result.resultCode
              ? `${isWalk ? "步行" : "驾车"}规划失败（resultCode=${result.resultCode}）`
              : `未获取到${isWalk ? "步行" : "驾车"}路线`
          );
          return;
        }

        setGeoData(
          map,
          GEO_SOURCE_IDS.route,
          buildLineCollection([{ coordinates: path.points }])
        );

        const summary = [isWalk ? "步行路线" : "驾车路线"];
        const km = formatKm(path.distanceKm);
        if (km) summary.push(km);
        const minutes = formatMinutes(path.durationSec);
        if (minutes) summary.push(minutes);
        setRouteSummary(summary);

        // 转向步骤（只保留有文字指引的）
        setRouteSteps(
          path.steps
            .map((step) => step.guide?.trim())
            .filter((guide): guide is string => Boolean(guide))
        );

        fitToPoints(map, path.points);
      }

      // 起终点一起标注
      setGeoData(
        map,
        GEO_SOURCE_IDS.points,
        buildPointCollection([
          { lon: from.lon, lat: from.lat, name: from.name },
          { lon: to.lon, lat: to.lat, name: to.name },
        ])
      );
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  /* ---------------- 行政区划 ---------------- */

  const handleAdmin = async () => {
    if (!map || !adminKeyword.trim()) return;
    setBusy(true);
    setError(null);

    try {
      const response = await tdt.queryAdministrative({
        keyword: adminKeyword.trim(),
        childLevel: 0,
        extensions: true,
      });

      const district = response.data?.district?.[0];
      if (!district) {
        setAdminName(null);
        setError("未查询到该行政区划");
        return;
      }

      setAdminName(district.name);

      const geo = parseBoundaryGeoJSON(district.boundary);
      ensureGeoLayers(map);

      if (geo) {
        setGeoData(map, GEO_SOURCE_IDS.boundary, geo);
        fitToGeoJSON(map, geo);
      } else if (district.center) {
        map.flyTo({
          center: [district.center.lng, district.center.lat],
          zoom: 8,
          duration: 900,
        });
      }
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  /* ---------------- 静态地图 ---------------- */

  const handleExport = () => {
    if (!map) return;
    const center = map.getCenter();
    const zoom = Math.round(Math.min(Math.max(map.getZoom(), 3), 18));

    setStaticUrl(
      tdt.staticImageUrl({
        center: `${center.lng.toFixed(6)},${center.lat.toFixed(6)}`,
        zoom,
        width: 640,
        height: 400,
        layers: "img_c,cia_c",
      })
    );
  };

  if (!open) return null;

  return (
    <PanelFrame
      label="天地图服务"
      title="天地图服务"
      onClose={onClose}
      // 点选模式下把抽屉压矮，把地图让出来给用户点
      className={picking ? "is-picking" : undefined}
    >
      <nav className="service-tabs">
        {(
          [
            ["search", "搜索"],
            ["route", "路线"],
            ["admin", "行政"],
            ["export", "导出"],
          ] as [PanelTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? "service-tab active" : "service-tab"}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {error && <div className="service-error">{error}</div>}

      <div className="service-panel-body">
        {/* ---------- 搜索 ---------- */}
        {tab === "search" && (
          <section className="service-section">
            <p className="service-hint">
              搜索服务 v2.0 + 地理编码：输入地名或地址，结果在地图上标注
            </p>
            <div className="service-row">
              <input
                className="service-input"
                value={keyword}
                placeholder="如：国家博物馆 / 上海市浦东新区"
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSearch();
                }}
              />
              <button
                type="button"
                className="service-btn has-icon"
                disabled={busy}
                onClick={handleSearch}
              >
                <Search size={14} strokeWidth={1.75} aria-hidden />
                搜索
              </button>
              <button
                type="button"
                className="icon-btn service-clear-btn"
                onClick={clearSearch}
                disabled={results.length === 0}
                title="清除搜索结果"
                aria-label="清除搜索结果"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>

            {results.length > 0 && (
              <p className="service-hint">共 {results.length} 条结果，点击可定位。</p>
            )}

            <ul className="service-list">
              {results.map((poi, index) => (
                <li key={`${poi.lonlat}-${index}`}>
                  <button
                    type="button"
                    className="service-list-item"
                    onClick={() => focusPoi(poi)}
                  >
                    <strong>{poi.name}</strong>
                    <span>{poi.address ?? poi.city ?? ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ---------- 路线 ---------- */}
        {tab === "route" && (
          <section className="service-section">
            <p className="service-hint">
              驾车 / 公交规划：可输入地址，也可直接点地图取点
            </p>

            <div className="service-row">
              <button
                type="button"
                className={
                  routeMode === "drive"
                    ? "service-btn has-icon active"
                    : "service-btn has-icon"
                }
                onClick={() => setRouteMode("drive")}
              >
                <Car size={14} strokeWidth={1.75} aria-hidden />
                驾车
              </button>
              <button
                type="button"
                className={
                  routeMode === "walk"
                    ? "service-btn has-icon active"
                    : "service-btn has-icon"
                }
                onClick={() => setRouteMode("walk")}
              >
                <Footprints size={14} strokeWidth={1.75} aria-hidden />
                步行
              </button>
              <button
                type="button"
                className={
                  routeMode === "transit"
                    ? "service-btn has-icon active"
                    : "service-btn has-icon"
                }
                onClick={() => setRouteMode("transit")}
              >
                <Bus size={14} strokeWidth={1.75} aria-hidden />
                公交
              </button>
            </div>

            {routeMode === "drive" && (
              <div className="service-row">
                <span className="service-hint">策略</span>
                {(
                  [
                    ["0", "最快"],
                    ["1", "最短"],
                    ["2", "避开高速"],
                  ] as ["0" | "1" | "2", string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={driveStyle === value ? "service-btn active" : "service-btn"}
                    onClick={() => setDriveStyle(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="service-endpoint">
              <div className="service-endpoint-head">
                <span>起点</span>
                <button
                  type="button"
                  className={
                    picking === "origin"
                      ? "service-btn has-icon active"
                      : "service-btn has-icon"
                  }
                  onClick={() => startPicking("origin")}
                >
                  <MapPin size={14} strokeWidth={1.75} aria-hidden />
                  {picking === "origin" ? "点击地图取点…" : "地图取点"}
                </button>
              </div>
              <input
                className="service-input"
                value={originText}
                placeholder="地址或 lng,lat"
                onChange={(e) => setOriginText(e.target.value)}
              />
            </div>

            <div className="service-endpoint">
              <div className="service-endpoint-head">
                <span>终点</span>
                <button
                  type="button"
                  className={
                    picking === "destination"
                      ? "service-btn has-icon active"
                      : "service-btn has-icon"
                  }
                  onClick={() => startPicking("destination")}
                >
                  <MapPin size={14} strokeWidth={1.75} aria-hidden />
                  {picking === "destination" ? "点击地图取点…" : "地图取点"}
                </button>
              </div>
              <input
                className="service-input"
                value={destinationText}
                placeholder="地址或 lng,lat"
                onChange={(e) => setDestinationText(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="service-btn primary has-icon"
              disabled={busy}
              onClick={handlePlan}
            >
              <Route size={14} strokeWidth={1.75} aria-hidden />
              {routeMode === "drive"
                ? "规划驾车路线"
                : routeMode === "walk"
                ? "规划步行路线"
                : "规划公交线路"}
            </button>

            {routeSummary.length > 0 && (
              <ul className="service-list">
                {routeSummary.map((item, index) => (
                  <li key={index} className="service-summary">
                    {item}
                  </li>
                ))}
              </ul>
            )}

            {routeSteps.length > 0 && (
              <ol className="service-steps">
                {routeSteps.map((guide, index) => (
                  <li key={index}>{guide}</li>
                ))}
              </ol>
            )}
          </section>
        )}

        {/* ---------- 行政区划 ---------- */}
        {tab === "admin" && (
          <section className="service-section">
            <p className="service-hint">
              行政区划服务：查询省 / 市轮廓并在地图上绘制
            </p>
            <div className="service-row">
              <input
                className="service-input"
                value={adminKeyword}
                placeholder="如：浙江省 / 西安市"
                onChange={(e) => setAdminKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAdmin();
                }}
              />
              <button
                type="button"
                className="service-btn has-icon"
                disabled={busy}
                onClick={handleAdmin}
              >
                <Search size={14} strokeWidth={1.75} aria-hidden />
                查询
              </button>
            </div>
            {adminName && <p className="service-hint">已加载：{adminName}</p>}
          </section>
        )}

        {/* ---------- 导出 ---------- */}
        {tab === "export" && (
          <section className="service-section">
            <p className="service-hint">静态地图服务：按当前视野生成 PNG</p>
            <button
              type="button"
              className="service-btn primary has-icon"
              onClick={handleExport}
            >
              <ImageDown size={14} strokeWidth={1.75} aria-hidden />
              生成静态图
            </button>
            {staticUrl && (
              <div className="service-preview">
                <img src={staticUrl} alt="天地图静态地图" />
                <a href={staticUrl} target="_blank" rel="noreferrer">
                  在新标签页打开原图
                </a>
              </div>
            )}
          </section>
        )}
      </div>
    </PanelFrame>
  );
}
