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
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, LocateFixed, RefreshCw, Scan, Trash2 } from "lucide-react";
import { Popup, type MapLayerMouseEvent } from "maplibre-gl";
import { useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";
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

interface NfzPanelProps {
  /** 是否开启 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
}

export function NfzPanel({ open, onClose }: NfzPanelProps) {
  const { map, ready, registerInteractiveLayer, unregisterInteractiveLayer } =
    useMap();

  const popupRef = useRef<Popup | null>(null);
  const initialized = useRef(false);
  const queryVersion = useRef(0);
  const [hasResult, setHasResult] = useState(false);
  const [areas, setAreas] = useState<NfzArea[]>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);

  /* ---------------- 查询 ---------------- */

  const runQuery = useCallback(
    async (params: {
      bounds?: NfzBounds;
      lon?: number;
      lat?: number;
      radius?: number;
    }) => {
      if (!map) return;

      const version = ++queryVersion.current;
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
      } catch (err) {
        if (version !== queryVersion.current) return;
        setHasResult(false);
        setAreas([]);
        setTruncated(false);
        clearNfzData(map);
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (version === queryVersion.current) setLoading(false);
      }
    },
    [map]
  );

  /** 按当前地图视野检索 */
  const queryViewport = useCallback(async () => {
    if (!map) return;
    const b = map.getBounds();
    await runQuery({
      bounds: {
        west: b.getWest(),
        south: b.getSouth(),
        east: b.getEast(),
        north: b.getNorth(),
      },
    });
  }, [map, runQuery]);

  /** 按设备当前位置检索 */
  const queryByPosition = useCallback(async () => {
    setLocating(true);
    try {
      const position = await getCurrentPosition();
      map?.flyTo({
        center: [position.lng, position.lat],
        zoom: 12,
        duration: 1200,
      });
      await runQuery({
        lon: position.lng,
        lat: position.lat,
        radius: LOCATE_RADIUS_KM,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "定位失败");
    } finally {
      setLocating(false);
    }
  }, [map, runQuery]);

  /* 首次打开时查询；收起面板保留地图结果 */
  useEffect(() => {
    if (!map || !ready) return;
    ensureNfzLayers(map);
    if (open && !initialized.current) {
      initialized.current = true;
      void queryViewport();
    }
  }, [map, ready, open, queryViewport]);

  const clearResults = () => {
    popupRef.current?.remove();
    popupRef.current = null;
    queryVersion.current += 1;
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
      const url = area.url;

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

    map.on("click", NFZ_LAYER_IDS.fill, handleClick);

    return () => {
      map.off("click", NFZ_LAYER_IDS.fill, handleClick);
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
    map.flyTo({
      center: [area.lng, area.lat],
      zoom: 13,
      duration: 1200,
    });
  };

  if (!open) return null;

  return (
    <PanelFrame
      label="限飞区查询"
      title="限飞区查询"
      onClose={onClose}
      actions={
        <>
        <button type="button" className="icon-btn" onClick={clearResults} disabled={!hasResult && !loading} title="清除限飞区" aria-label="清除限飞区">
          <Trash2 size={15} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => void queryViewport()}
          disabled={loading}
          title="按当前视野重新查询"
          aria-label="按当前视野重新查询"
        >
          {loading ? (
            <Loader2 size={15} strokeWidth={1.75} className="icon-spin" />
          ) : (
            <RefreshCw size={15} strokeWidth={1.75} />
          )}
        </button>
        </>
      }
    >
      {error && <div className="service-error">{error}</div>}

      <div className="service-panel-body">
        <section className="service-section">
          <p className="service-hint">
            数据源：大疆 FlySafe 地理围栏，仅检索中国大陆范围。按当前地图视野查询，缩小地图可以看到更多细节。
          </p>

          <div className="service-row">
            <button
              type="button"
              className="service-btn primary has-icon"
              onClick={() => void queryViewport()}
              disabled={loading}
            >
              <Scan size={14} strokeWidth={1.75} aria-hidden />
              {loading ? "查询中…" : "查询当前视野"}
            </button>
            <button
              type="button"
              className="service-btn has-icon"
              onClick={() => void queryByPosition()}
              disabled={loading || locating}
            >
              <LocateFixed size={14} strokeWidth={1.75} aria-hidden />
              {locating ? "定位中…" : "按当前位置"}
            </button>
          </div>

          {truncated && (
            <p className="service-hint nfz-warn">
              当前视野超过大疆接口的检索上限（矩形对角线 ≤ 1000km），已按中心自动缩小范围。
            </p>
          )}

          {!loading && areas.length === 0 && !error && (
            <p className="service-hint">{hasResult ? "当前范围内没有限飞区记录。" : "点击查询当前视野，查看限飞区。"}</p>
          )}

          {areas.length > 0 && (
            <div className="nfz-summary">
              <span>共 {areas.length} 个限飞区</span>
            </div>
          )}

          <ul className="service-list nfz-list">
            {sorted.map((area) => {
              const info = nfzLevelInfo(area.level);
              const effective = nfzEffectiveText(area);

              return (
                <li key={`${area.area_id}-${area.name}`}>
                  <button
                    type="button"
                    className="service-list-item"
                    onClick={() => handleSelect(area)}
                  >
                    <strong>{area.name}</strong>
                    <span>
                      <i
                        className="nfz-dot"
                        style={{ background: info.color }}
                        aria-hidden
                      />
                      {info.label} · {nfzTypeLabel(area.type)}
                      {effective ? ` · ${effective}` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </PanelFrame>
  );
}
