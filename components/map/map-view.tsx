"use client";

/**
 * MapView - MapLibre 地图容器
 *
 * 核心职责：
 * 1. 注入 MapLibre worker 地址（v6 的 worker 必须显式指定，否则地图静默空白）
 * 2. 创建 Map 实例（内联 style + 天地图栅格底图）
 * 3. 通过 Context 把 map 实例分发给子组件
 * 4. 地图点击交互：命中业务图层时显示详情，否则查询地址
 * 5. 卸载时释放 WebGL 资源
 *
 * 本组件必须以 next/dynamic({ ssr: false }) 的方式引入，
 * 因为 WebGL 只能在浏览器端初始化。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Map, Popup, setWorkerUrl } from "maplibre-gl";
import { MapContext, type MapContextValue } from "./map-context";
import {
  buildStyle,
  BASEMAP_BACKGROUND,
  DEFAULT_ROAD_LABELS,
  getBasemaps,
  applyBasemap,
  resolveRoadLabelKind,
  tileFailureMonitor,
} from "@/lib/map/basemaps";
import { DEFAULT_VIEW, MAX_PITCH } from "@/lib/map/map-config";
import { reverseGeocode } from "@/lib/map/tianditu/api";
import type { BasemapKind, RoadLabelKind } from "@/lib/map/basemaps";

/** worker 静态资源地址（由 scripts/copy-maplibre-assets.js 拷贝到 public/） */
const WORKER_URL = "/maplibre/maplibre-gl-worker.js";

/** 样式加载超时（毫秒）——超时通常意味着 worker 没部署成功 */
const LOAD_TIMEOUT = 20_000;

/** 转义 HTML，避免把服务端返回的文本直接注入 DOM */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function MapView({
  children,
  initialBasemap = "imagery",
  roadLabels = resolveRoadLabelKind(DEFAULT_ROAD_LABELS),
  onTileFailure,
}: {
  children?: ReactNode;
  /** 初始底图（URL 参数可能在挂载后才生效，用 ref 跟进最新值） */
  initialBasemap?: BasemapKind;
  /** 当前道路标注选项（天地图 / OpenFreeMap / off），用于首屏 style 与降级时保持同步 */
  roadLabels?: RoadLabelKind;
  onTileFailure: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  /** 可见区高度探针（CSS 里写的 100dvh），用来量出被浏览器工具栏盖住的高度 */
  const probeRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const initialBasemapRef = useRef(initialBasemap);
  const roadLabelsRef = useRef(roadLabels);
  const popupRef = useRef<Popup | null>(null);
  /** 业务图层（点击时不再走逆地理编码） */
  const interactiveLayersRef = useRef<Set<string>>(new Set());

  const [ctxValue, setCtxValue] = useState<MapContextValue>({
    map: null,
    ready: false,
    error: null,
    registerInteractiveLayer: () => {},
    unregisterInteractiveLayer: () => {},
  });

  const registerInteractiveLayer = useCallback((layerId: string) => {
    interactiveLayersRef.current.add(layerId);
  }, []);

  const unregisterInteractiveLayer = useCallback((layerId: string) => {
    interactiveLayersRef.current.delete(layerId);
  }, []);

  /**
   * 底图初始值
   *
   * URL 参数（?basemap=vector）是在挂载后才写进状态的，
   * 而地图实例的 style 在初始化时就要定好初始可见图层，
   * 所以这里用 ref 跟进最新值，地图初始化时读到的是最新选择。
   */
  useEffect(() => {
    initialBasemapRef.current = initialBasemap;
  }, [initialBasemap]);

  useEffect(() => {
    roadLabelsRef.current = roadLabels;
  }, [roadLabels]);

  useEffect(() => {
    if (!containerRef.current) return;

    let map: Map | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let lookup = 0;

    const init = async () => {
      // 超时兜底：worker 未部署成功时 style 永远不会 load
      timeoutId = setTimeout(() => {
        setCtxValue((prev) =>
          prev.ready
            ? prev
            : {
                ...prev,
                error:
                  "地图加载超时。若页面空白，请确认 public/maplibre/maplibre-gl-worker.js 已随构建产物部署。",
              }
        );
      }, LOAD_TIMEOUT);

      try {
        // 1. 注入 worker 地址（必须在创建 Map 之前）
        setWorkerUrl(WORKER_URL);

        // 2. 创建 Map 实例
        const basemaps = getBasemaps();
        // 天地图图层不存在（未配置 key）时只能用 Esri
        const initialBasemap: BasemapKind =
          basemaps.imagery && initialBasemapRef.current !== "esri"
            ? initialBasemapRef.current
            : "esri";
        map = new Map({
          container: containerRef.current as HTMLDivElement,
          style: buildStyle(
            basemaps,
            BASEMAP_BACKGROUND[initialBasemap],
            initialBasemap,
            roadLabelsRef.current
          ),
          center: DEFAULT_VIEW.center,
          zoom: DEFAULT_VIEW.zoom,
          pitch: DEFAULT_VIEW.pitch,
          bearing: DEFAULT_VIEW.bearing,
          maxPitch: MAX_PITCH,
          // 版权信息手动放到左下角（MapLibre 默认在右下角）
          attributionControl: false,
        });
        mapRef.current = map;

        // 比例尺没有用 MapLibre 内置的 ScaleControl：
        // v6 的 ScaleControl 不生成独立的刻度线元素，刻度线靠控件自身的 border 画，
        // 想做成「刻度 + 数值」的样式就得连边框一起接管。
        // 改用自绘的 ScaleBar 组件（见 components/map/scale-bar.tsx），
        // 由左下角的 MapBottomLeft 容器统一摆放。

        // 3. 样式加载完成后再开放交互
        map.once("load", () => {
          if (disposed) return;
          if (timeoutId) clearTimeout(timeoutId);
          const loadedMap = map as Map;
          setCtxValue((prev) => ({ ...prev, map: loadedMap, ready: true, error: null }));
        });

        const recordTile = tileFailureMonitor();
        const visible = (layer: string) => map?.getLayoutProperty(layer, "visibility") === "visible";
        map.on("sourcedata", e => {
          if (e.tile && e.sourceId) recordTile(e.sourceId, true, visible);
        });

        // 4. 错误监听：worker 加载失败时 MapLibre 只抛 error 事件，不会自动提示
        map.on("error", (e) => {
          const message = e?.error?.message ?? "未知错误";
          if (disposed || !map) return;

          /*
           * 矢量路名走境外 CDN（OpenFreeMap 的瓦片 / glyph / sprite）。
           * 这些资源偶尔加载失败时 MapLibre 会抛 error，但底图完全可用，
           * 不能让它冒出「地图加载失败」的整屏遮罩，也不能触发天地图降级。
           */
          if (/openfreemap|glyph|sprite|font/i.test(message)) {
            console.warn("[map] 矢量标注资源加载失败（不影响底图）:", message);
            return;
          }

          const { sourceId, tile } = e as { sourceId?: string; tile?: unknown };
          if (tile || sourceId) {
            if (tile && sourceId && recordTile(sourceId, false, visible)) {
              /*
               * 立刻把底图切到 Esri。道路标注与父组件的 onTileFailure 保持同一套规则：
               * 当前是天地图注记 → 回落到 OpenFreeMap；用户选的「关闭」保持关闭。
               */
              const current = roadLabelsRef.current;
              applyBasemap(map, "esri", current === "tianditu" ? "openfreemap" : current);
              onTileFailure();
            }
            return;
          }

          console.error("[map] MapLibre error:", message);
          setCtxValue((prev) => ({ ...prev, error: message }));
        });

        // 5. 地图点击 → 天地图逆地理编码（命中业务图层时不弹地址气泡）
        map.on("click", (event) => {
          const id = ++lookup;
          const currentMap = map;
          if (!currentMap) return;

          // 命中业务图层（台风观测点 / 限飞区）时不再弹地址气泡，
          // 否则两个气泡会叠在一起
          const businessLayers = [...interactiveLayersRef.current].filter((id) =>
            currentMap.getLayer(id)
          );
          if (businessLayers.length > 0) {
            const hits = currentMap.queryRenderedFeatures(event.point, {
              layers: businessLayers,
            });
            if (hits.length > 0) return;
          }

          reverseGeocode(event.lngLat.lng, event.lngLat.lat)
            .then((result) => {
              if (disposed || id !== lookup || !map) return;
              const address =
                result.result?.formatted_address ??
                result.result?.addressComponent?.address ??
                "未知地址";
              const component = result.result?.addressComponent;
              // 直辖市等场景下 city 可能为空，用 province / county 兜底并去重
              const region = Array.from(
                new Set(
                  [component?.province, component?.city, component?.county].filter(
                    (part): part is string => Boolean(part)
                  )
                )
              ).join(" ");
              const detail = [
                region,
                component?.poi ? `近 ${component.poi}` : undefined,
                component?.road ? `沿 ${component.road}` : undefined,
              ]
                .filter(Boolean)
                .join(" · ");

              popupRef.current?.remove();
              popupRef.current = new Popup({
                closeButton: true,
                closeOnClick: true,
                maxWidth: "280px",
              })
                .setLngLat(event.lngLat)
                .setHTML(
                  `<div class="map-popup"><strong>${escapeHtml(address)}</strong>` +
                    (detail ? `<span>${escapeHtml(detail)}</span>` : "") +
                    `</div>`
                )
                .addTo(map);
            })
            .catch((err) => {
              if (disposed || id !== lookup || !map) return;
              console.warn("[map] 逆地理编码失败:", err);
              const { lng, lat } = event.lngLat;
              popupRef.current?.remove();
              popupRef.current = new Popup({ maxWidth: "280px" })
                .setLngLat(event.lngLat)
                .setHTML(
                  '<div class="map-popup"><strong>地址查询失败，请稍后重试。</strong>' +
                  '<span class="coordinates">' + lng.toFixed(5) + ", " + lat.toFixed(5) + "</span></div>"
                )
                .addTo(map);
            });
        });

      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error("[map] Map 初始化失败:", err);
        setCtxValue((prev) => ({ ...prev, error: message }));
      }
    };

    void init();

    return () => {
      disposed = true;
      if (timeoutId) clearTimeout(timeoutId);
      popupRef.current?.remove();
      popupRef.current = null;
      if (map) {
        map.remove();
        mapRef.current = null;
      }
    };
  }, [onTileFailure]);

  /**
   * 可见区高度补偿
   *
   * iOS Safari 26 的底部工具栏浮在页面之上：布局视口（fixed 的包含块）
   * 比可见区高出一截。地图画布改成 fixed 铺满布局视口之后，
   * 地图焦点会整体偏低（偏到被工具栏盖住的那半截里）。
   *
   * 两个高度一比就知道差多少：
   * - 画布是 fixed + 100%，高度 = 布局视口高度
   * - 探针是 100dvh，高度 = 可见区高度
   * 差值就是被工具栏压住的那截，用 padding.bottom 让出来，
   * 地图焦点重新落在可见区中央。
   *
   * 桌面端两者相等，差值为 0，等于不做任何补偿。
   */
  useEffect(() => {
    const map = mapRef.current;
    const canvas = containerRef.current;
    const probe = probeRef.current;
    if (!map || !canvas || !probe) return;

    const syncPadding = () => {
      const layoutHeight = canvas.clientHeight;
      const visibleHeight = probe.clientHeight;
      if (!layoutHeight || !visibleHeight) return;

      const bleed = layoutHeight - visibleHeight;
      // 差值明显异常时（例如老浏览器不认 dvh，探针高度为 0）宁可不做补偿
      const bottom = bleed > 0 && bleed < layoutHeight / 3 ? bleed : 0;
      map.setPadding({ top: 0, right: 0, bottom, left: 0 });
    };

    syncPadding();

    // 旋转屏幕 / 浏览器工具栏收起展开都会改变布局视口高度，重新对一次
    const observer = new ResizeObserver(syncPadding);
    observer.observe(canvas);
    observer.observe(probe);
    return () => observer.disconnect();
  }, [ctxValue.ready]);

  // 把图层注册函数注入 Context（组件只创建一次，无需放进依赖数组）
  const contextValue: MapContextValue = {
    ...ctxValue,
    registerInteractiveLayer,
    unregisterInteractiveLayer,
  };

  return (
    <MapContext.Provider value={contextValue}>
      <div className="map-container">
        <div ref={containerRef} className="map-canvas" />
        {/* 可见区高度探针，只用来量高度，不参与布局 */}
        <div ref={probeRef} className="map-viewport-probe" aria-hidden="true" />
        {!ctxValue.ready && !ctxValue.error && (
          <div className="map-loading" role="status">
            <div className="map-loading-spinner" />
            <span>正在加载地图…</span>
          </div>
        )}
        {ctxValue.error && (
          <div className="map-error" role="alert">
            <strong>地图加载失败</strong>
            <span>{ctxValue.error}</span>
          </div>
        )}
        {children}
      </div>
    </MapContext.Provider>
  );
}
