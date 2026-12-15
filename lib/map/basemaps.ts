/**
 * 底图配置
 *
 * 首选天地图（国内访问快、EPSG:3857 栅格、与球面投影兼容）：
 * - img_w  卫星影像
 * - vec_w  矢量底图
 * - cia_w  影像注记
 * - cva_w  矢量注记
 * - ter_w  地形晕渲
 *
 * 未配置天地图 key 时没有天地图图层，底图组里只有免 key 的 Esri World Imagery。
 * 天地图连续加载失败时，页面会提示并切换到 Esri。
 */

import type { Map as MapLibreMap, MapOptions } from "maplibre-gl";

/**
 * MapLibre 接受的 style 定义
 *
 * 从 MapOptions["style"] 派生：maplibre-gl 只再导出了 MapOptions，
 * StyleSpecification / ProjectionSpecification 没有再导出，
 * 直接从 "@maplibre/maplibre-gl-style-spec" 引入会依赖传递依赖，不稳定。
 *
 * MapOptions["style"] 是 `StyleSpecification | string` 的联合类型，
 * 这里用 Extract 取出对象分支。
 */
export type StyleSpec = Extract<NonNullable<MapOptions["style"]>, object>;

/**
 * 天地图 token
 *
 * NEXT_PUBLIC_* 是构建期内联的常量，必须以字面量方式引用，
 * 不能用变量名动态拼接，否则取不到值。
 */
const TIANDITU_KEY = process.env.NEXT_PUBLIC_TIANDITU_KEY ?? "";

/** 是否已配置天地图 key */
export const hasTiandituKey = TIANDITU_KEY.length > 0;

/** 天地图瓦片子域名（MapLibre 栅格源不支持 {s} 占位符，这里展开成多个候选 URL） */
const TIANDITU_SUBDOMAINS = ["0", "1", "2", "3"];

/** 天地图最高层级 */
const TIANDITU_MAX_ZOOM = 18;

/** 天地图版权声明 */
const TIANDITU_ATTRIBUTION = "© 国家地理信息公共服务平台 天地图";

/** Esri 回退影像版权声明 */
const ESRI_ATTRIBUTION =
  "Tiles © Esri — Esri, Maxar, Earthstar Geographics, and the GIS User Community";

/** 栅格 source 定义 */
export interface RasterSourceSpec {
  type: "raster";
  tiles: string[];
  tileSize: number;
  minzoom: number;
  maxzoom: number;
  attribution: string;
}

/**
 * 底图类型（互斥，一次只显示一种）
 *
 * - imagery   天地图卫星影像（img_w）
 * - vector    天地图矢量底图（vec_w）
 * - hillshade 天地图地形晕染（ter_w，叠在卫星影像之上）
 * - esri      Esri World Imagery（免 key，底图组里的显式选项）
 */
export type BasemapKind = "imagery" | "vector" | "hillshade" | "esri";

/** 默认底图：有天地图 key 用天地图卫星影像，否则用免 key 的 Esri 影像 */
export const DEFAULT_BASEMAP: BasemapKind = hasTiandituKey ? "imagery" : "esri";

/** 仅用于 MapLibre 的背景图层，减少瓦片加载时的色差。 */
export const BASEMAP_BACKGROUND: Record<BasemapKind, string> = {
  imagery: "#141a13",
  esri: "#141a13",
  vector: "#e8eef7",
  hillshade: "#e6ece9",
};

/**
 * 把请求的底图解析成实际能用的底图
 *
 * 没有天地图 key 时底图组里只有 Esri 影像，
 * 请求 imagery / vector / hillshade 一律落到 esri，
 * 免得界面显示「已选中矢量」而地图上其实还是 Esri。
 */
export function resolveBasemapKind(
  requested: BasemapKind | null | undefined,
  fallback: BasemapKind = DEFAULT_BASEMAP
): BasemapKind {
  const want = requested ?? fallback;
  if (!hasTiandituKey && want !== "esri") return "esri";
  return want;
}

/** 底图资源集合 */
export interface BasemapBundle {
  /** 天地图卫星影像底图（未配置天地图 key 时为 null） */
  imagery: RasterSourceSpec | null;
  /** Esri World Imagery（免 key，始终存在） */
  esri: RasterSourceSpec;
  /** 矢量底图（未配置天地图 key 时为 null） */
  vector: RasterSourceSpec | null;
  /** 影像注记（未配置天地图 key 时为 null） */
  imageryAnnotation: RasterSourceSpec | null;
  /** 矢量注记（未配置天地图 key 时为 null） */
  vectorAnnotation: RasterSourceSpec | null;
  /** 地形晕渲（未配置天地图 key 时为 null） */
  hillshade: RasterSourceSpec | null;
}

/**
 * 构造天地图 WMTS 瓦片 URL 列表
 *
 * WMTS 参数必须严格对应：TILEMATRIX={z} TILEROW={y} TILECOL={x}
 * 行列号写反会导致瓦片错位或整片空白。
 */
function tiandituTiles(service: string, layer: string): string[] {
  return TIANDITU_SUBDOMAINS.map(
    (s) =>
      `https://t${s}.tianditu.gov.cn/${service}_w/wmts?SERVICE=WMTS&REQUEST=GetTile` +
      `&VERSION=1.0.0&LAYER=${layer}&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles` +
      `&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${TIANDITU_KEY}`
  );
}

/** Esri World Imagery（免 key，注意其行列号顺序是 {z}/{y}/{x}） */
const ESRI_TILES = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
];

/** Esri World Imagery 栅格源（始终可用） */
const ESRI_SOURCE: RasterSourceSpec = {
  type: "raster",
  tiles: ESRI_TILES,
  tileSize: 256,
  minzoom: 0,
  maxzoom: 19,
  attribution: ESRI_ATTRIBUTION,
};

/**
 * 构造当前生效的底图资源集合
 *
 * 配置 key 后保留所有底图源，降级后仍可手动切回重试。
 */
export function getBasemaps(): BasemapBundle {
  if (hasTiandituKey) {
    const make = (service: string, layer: string): RasterSourceSpec => ({
      type: "raster",
      tiles: tiandituTiles(service, layer),
      tileSize: 256,
      minzoom: 0,
      maxzoom: TIANDITU_MAX_ZOOM,
      attribution: TIANDITU_ATTRIBUTION,
    });

    return {
      imagery: make("img", "img"),
      esri: ESRI_SOURCE,
      vector: make("vec", "vec"),
      imageryAnnotation: make("cia", "cia"),
      vectorAnnotation: make("cva", "cva"),
      hillshade: make("ter", "ter"),
    };
  }

  return {
    imagery: null,
    esri: ESRI_SOURCE,
    vector: null,
    imageryAnnotation: null,
    vectorAnnotation: null,
    hillshade: null,
  };
}

/** 图层 id 常量（切换底图 / 叠加层时按 id 改 visibility） */
export const LAYER_IDS = {
  background: "jc-background",
  imagery: "jc-imagery",
  esri: "jc-esri",
  vector: "jc-vector",
  imageryAnnotation: "jc-imagery-annotation",
  vectorAnnotation: "jc-vector-annotation",
  hillshade: "jc-hillshade",
} as const;

/** source id 常量 */
export const SOURCE_IDS = {
  imagery: "jc-imagery-src",
  esri: "jc-esri-src",
  vector: "jc-vector-src",
  imageryAnnotation: "jc-imagery-annotation-src",
  vectorAnnotation: "jc-vector-annotation-src",
  hillshade: "jc-hillshade-src",
} as const;

const tiandituLayers = new Map<string, string>([
  [SOURCE_IDS.imagery, LAYER_IDS.imagery],
  [SOURCE_IDS.vector, LAYER_IDS.vector],
  [SOURCE_IDS.hillshade, LAYER_IDS.hillshade],
  [SOURCE_IDS.imageryAnnotation, LAYER_IDS.imageryAnnotation],
  [SOURCE_IDS.vectorAnnotation, LAYER_IDS.vectorAnnotation],
]);

/** 只计当前可见的天地图瓦片。各源独立计数，注记成功不能掩盖底图失败。 */
export function tileFailureMonitor() {
  const failures = new Map<string, number>();
  return (sourceId: string, success: boolean, visible: (layer: string) => boolean) => {
    const layer = tiandituLayers.get(sourceId);
    if (!layer) return false;
    if (success || !visible(layer)) {
      failures.delete(sourceId);
      return false;
    }
    const count = (failures.get(sourceId) ?? 0) + 1;
    failures.set(sourceId, count);
    if (count < 3) return false;
    failures.clear();
    return true;
  };
}

// 首屏瓦片可能在 map.load 之前报错，初始化和后续切换共用同一套可见性规则。
export function applyBasemap(map: MapLibreMap, basemap: BasemapKind, annotation: boolean) {
  for (const kind of ["imagery", "vector", "hillshade", "esri", "imageryAnnotation", "vectorAnnotation"] as const) {
    const layer = LAYER_IDS[kind];
    if (!map.getLayer(layer)) continue;
    const visible = kind === "vectorAnnotation" ? annotation && basemap === "vector"
      : kind === "imageryAnnotation" ? annotation && basemap !== "vector"
      : kind === basemap;
    map.setLayoutProperty(layer, "visibility", visible ? "visible" : "none");
  }
  map.setPaintProperty(LAYER_IDS.background, "background-color", BASEMAP_BACKGROUND[basemap]);
}

/**
 * 构造 MapLibre 内联 style
 *
 * 使用内联 style 而非外部 style JSON：
 * 不依赖任何第三方 style 服务、不需要 access token、切换底图只是改图层可见性。
 *
 * backgroundColor 是瓦片还没加载出来时的背景色，由初始底图决定。
 *
 * initialBasemap 决定哪些图层初始可见 —— 避免地图先闪一下默认底图再切过去。
 */
export function buildStyle(
  basemaps: BasemapBundle,
  backgroundColor = "#0a0e17",
  initialBasemap: BasemapKind = "imagery"
): StyleSpec {
  const sources: Record<string, unknown> = {};
  const layers: Record<string, unknown>[] = [
    {
      id: LAYER_IDS.background,
      type: "background",
      paint: { "background-color": backgroundColor },
    },
  ];

  const pushRaster = (
    sourceId: string,
    layerId: string,
    source: RasterSourceSpec,
    visibility: "visible" | "none"
  ) => {
    sources[sourceId] = source;
    layers.push({
      id: layerId,
      type: "raster",
      source: sourceId,
      layout: { visibility },
      paint: { "raster-opacity": 1 },
    });
  };

  // Esri World Imagery：免 key 兜底源，同时也是底图组里的一个显式选项
  pushRaster(
    SOURCE_IDS.esri,
    LAYER_IDS.esri,
    basemaps.esri,
    initialBasemap === "esri" ? "visible" : "none"
  );

  if (basemaps.imagery) {
    pushRaster(
      SOURCE_IDS.imagery,
      LAYER_IDS.imagery,
      basemaps.imagery,
      initialBasemap === "imagery" ? "visible" : "none"
    );
  }
  if (basemaps.vector) {
    pushRaster(
      SOURCE_IDS.vector,
      LAYER_IDS.vector,
      basemaps.vector,
      initialBasemap === "vector" ? "visible" : "none"
    );
  }
  if (basemaps.hillshade) {
    pushRaster(
      SOURCE_IDS.hillshade,
      LAYER_IDS.hillshade,
      basemaps.hillshade,
      initialBasemap === "hillshade" ? "visible" : "none"
    );
  }

  /*
   * 注记图层必须排在最后 —— MapLibre 按 style 里的数组顺序决定层级，
   * 放在最后才能保证「地名标注」永远压在
   * 卫星影像 / 矢量地图 / 地形晕染 / Esri 影像 之上，不会被晕染层盖住。
   *
   * 注记类型跟着底图走：矢量底图用 cva，其余用 cia，
   * 否则两套注记会叠在一起。
   */
  const vectorBase = initialBasemap === "vector";
  if (basemaps.imageryAnnotation) {
    pushRaster(
      SOURCE_IDS.imageryAnnotation,
      LAYER_IDS.imageryAnnotation,
      basemaps.imageryAnnotation,
      vectorBase ? "none" : "visible"
    );
  }
  if (basemaps.vectorAnnotation) {
    pushRaster(
      SOURCE_IDS.vectorAnnotation,
      LAYER_IDS.vectorAnnotation,
      basemaps.vectorAnnotation,
      vectorBase ? "visible" : "none"
    );
  }

  return {
    version: 8,
    sources: sources as StyleSpec["sources"],
    layers: layers as StyleSpec["layers"],
  } as StyleSpec;
}
