"use client";

/**
 * MapView - MapLibre 地图容器
 *
 * 核心职责：
 * 1. 注入 MapLibre worker 地址（v6 的 worker 必须显式指定，否则地图静默空白）
 * 2. 创建 Map 实例（内联 style + 天地图栅格底图）
 * 3. 通过 Context 把 map 实例分发给子组件
 * 4. 地图点击交互：普通模式走天地图逆地理编码，点选模式交给业务面板
 * 5. 卸载时释放 WebGL 资源
 *
 * 本组件必须以 next/dynamic({ ssr: false }) 的方式引入，
 * 因为 WebGL 只能在浏览器端初始化。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AttributionControl, Map, Popup, setWorkerUrl } from "maplibre-gl";
import { MapContext, type MapContextValue, type PickingTarget } from "./map-context";
import {
  buildStyle,
  getBasemaps,
  hasTiandituKey,
  LAYER_IDS,
  probeTianditu,
  tiandituUnavailableNotice,
} from "@/lib/map/basemaps";
import { DEFAULT_VIEW, MAX_PITCH } from "@/lib/map/map-config";
import { reverseGeocode } from "@/lib/map/tianditu/api";
import { useTheme } from "@/components/theme-provider";
import { THEME_META } from "@/lib/theme/day-night";
import type { BasemapKind } from "@/lib/map/basemaps";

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
}: {
  children?: ReactNode;
  /** 初始底图（URL 参数可能在挂载后才生效，用 ref 跟进最新值） */
  initialBasemap?: BasemapKind;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  /** 当前昼夜模式（跟随系统时间） */
  const theme = useTheme();
  const themeRef = useRef(theme);
  const initialBasemapRef = useRef(initialBasemap);
  const pickCallbackRef = useRef<
    ((point: { lon: number; lat: number }) => void) | null
  >(null);
  const pickingRef = useRef<PickingTarget | null>(null);
  const popupRef = useRef<Popup | null>(null);
  /** 业务图层（点击时不再走逆地理编码） */
  const interactiveLayersRef = useRef<Set<string>>(new Set());

  const [picking, setPickingState] = useState<PickingTarget | null>(null);
  const [ctxValue, setCtxValue] = useState<MapContextValue>({
    map: null,
    ready: false,
    error: null,
    notice: null,
    picking: null,
    setPicking: () => {},
    onPick: () => {},
    registerInteractiveLayer: () => {},
    unregisterInteractiveLayer: () => {},
  });

  const setPicking = useCallback((target: PickingTarget | null) => {
    pickingRef.current = target;
    setPickingState(target);
    setCtxValue((prev) => ({ ...prev, picking: target }));
  }, []);

  const onPick = useCallback(
    (callback: ((point: { lon: number; lat: number }) => void) | null) => {
      pickCallbackRef.current = callback;
    },
    []
  );

  const registerInteractiveLayer = useCallback((layerId: string) => {
    interactiveLayersRef.current.add(layerId);
  }, []);

  const unregisterInteractiveLayer = useCallback((layerId: string) => {
    interactiveLayersRef.current.delete(layerId);
  }, []);

  /**
   * 昼夜切换：同步地图背景色
   *
   * 地图底色（瓦片没加载出来时露出的底）在白天是浅色、夜间是深色，
   * 跟着 UI 主题一起换。style 里已经带了一份初始颜色，
   * 这里只负责运行中切换。
   */
  useEffect(() => {
    themeRef.current = theme;

    const map = mapRef.current;
    if (!map || !map.getLayer(LAYER_IDS.background)) return;

    map.setPaintProperty(
      LAYER_IDS.background,
      "background-color",
      THEME_META[theme].mapBackground
    );
  }, [theme]);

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
    if (!containerRef.current) return;

    let map: Map | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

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

      // 0. 先探测天地图瓦片是否可用
      //    浏览器端 key 会校验域名白名单，未配置时返回 403 + 301007，
      //    这时回退到 Esri，避免整张地图空白。
      let forceEsri = false;
      if (hasTiandituKey) {
        const probe = await probeTianditu();
        if (disposed) return;
        if (!probe.ok) {
          forceEsri = true;
          setCtxValue((prev) => ({
            ...prev,
            notice: tiandituUnavailableNotice(probe.reason),
          }));
        }
      }

      try {
        // 1. 注入 worker 地址（必须在创建 Map 之前）
        setWorkerUrl(WORKER_URL);

        // 2. 创建 Map 实例
        const basemaps = getBasemaps(forceEsri);
        // 天地图不可用时底图强制走 Esri；否则用页面选中的那一种
        const initialBasemap: BasemapKind = forceEsri
          ? "esri"
          : initialBasemapRef.current;
        map = new Map({
          container: containerRef.current as HTMLDivElement,
          style: buildStyle(
            basemaps,
            THEME_META[themeRef.current].mapBackground,
            initialBasemap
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

        // 天地图要求必须展示版权声明，放在左下角；
        // compact 模式下空间不够会自动折叠成一个 ⓘ 按钮，点开即可查看
        map.addControl(new AttributionControl({ compact: true }), "bottom-left");

      // 3. 样式加载完成后再开放交互
      map.once("load", () => {
        if (timeoutId) clearTimeout(timeoutId);
        const loadedMap = map as Map;
        // 加载完成时再对一次底色：style 载入前 setPaintProperty 无效
        loadedMap.setPaintProperty(
          LAYER_IDS.background,
          "background-color",
          THEME_META[themeRef.current].mapBackground
        );
        setCtxValue((prev) => ({ ...prev, map: loadedMap, ready: true }));
      });

      // 4. 错误监听：worker 加载失败时 MapLibre 只抛 error 事件，不会自动提示
      map.on("error", (e) => {
        const message = e?.error?.message ?? "未知错误";
        console.error("[map] MapLibre error:", message);
        // 瓦片 404 之类的资源错误不阻断交互，只记日志
        // （ErrorEvent 类型上没有 sourceId，这里做一次安全收窄）
        const sourceId = (e as { sourceId?: string }).sourceId;
        if (sourceId) return;
        setCtxValue((prev) => ({ ...prev, error: message }));
      });

      // 5. 地图点击：点选模式交给业务面板，普通模式走天地图逆地理编码
      map.on("click", (event) => {
        const currentMap = map;
        if (!currentMap) return;

        const point = { lon: event.lngLat.lng, lat: event.lngLat.lat };

        if (pickingRef.current) {
          pickCallbackRef.current?.(point);
          return;
        }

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

        reverseGeocode(point.lon, point.lat)
          .then((result) => {
            if (!map) return;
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
            console.warn("[map] 逆地理编码失败:", err);
          });
      });

      // 6. 超时兜底已在 init 开头设置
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
  }, []);

  // 把 setPicking / onPick 注入 Context（组件只创建一次，无需放进依赖数组）
  const contextValue: MapContextValue = {
    ...ctxValue,
    picking,
    setPicking,
    onPick,
    registerInteractiveLayer,
    unregisterInteractiveLayer,
  };

  return (
    <MapContext.Provider value={contextValue}>
      <div className="map-container">
        <div ref={containerRef} className="map-canvas" />
        {!ctxValue.ready && !ctxValue.error && (
          <div className="map-loading">
            <div className="map-loading-spinner" />
            <span>正在加载地图…</span>
          </div>
        )}
        {ctxValue.error && (
          <div className="map-error">
            <strong>地图加载失败</strong>
            <span>{ctxValue.error}</span>
          </div>
        )}
        {children}
      </div>
    </MapContext.Provider>
  );
}
