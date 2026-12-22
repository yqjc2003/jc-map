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
 * 道路标注另走 OpenFreeMap 的 MVT 矢量瓦片（transportation_name 图层），
 * 文字由 MapLibre symbol 图层在屏幕空间渲染，倾斜 / 旋转视角下不会像栅格
 * 注记那样把字压在地面上。天地图栅格注记（cia / cva）也保留，
 * 与 OpenFreeMap 互斥切换（默认天地图），并支持「关闭」——三者同属
 * 「道路标注」这一行，一次只显示一种，或全部隐藏。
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

/**
 * OpenFreeMap 矢量瓦片：道路标注数据源
 *
 * 免 key、无请求次数限制、允许商用，数据来自 OSM（每周更新）。
 * 用 TileJSON 而不是写死瓦片 URL —— 上游会把瓦片目录按构建版本滚动，
 * 写死 URL 会在下次构建后失效。
 */
const OPENFREEMAP_TILEJSON = "https://tiles.openfreemap.org/planet";
/** 只渲染文字不使用图标，但 MapLibre 要求 style 根节点声明 sprite */
const OPENFREEMAP_SPRITE = "https://tiles.openfreemap.org/sprites/ofm_f384/ofm";
/** symbol 图层必需的 SDF 字形端点（含 Noto Sans 中文） */
const OPENFREEMAP_GLYPHS =
  "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
const OPENFREEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> ' +
  '<a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

/**
 * 道路标注来源（互斥，一次只显示一种 ；off = 全部隐藏）
 *
 * - openfreemap  OpenFreeMap 矢量路名（symbol 图层，倾斜 / 旋转时文字朝向屏幕）
 * - tianditu     天地图栅格注记（cia / cva，PNG 瓦片，文字方向固定）
 * - off          关闭道路标注，不显示任何道路标注图层
 */
export type RoadLabelKind = "tianditu" | "openfreemap" | "off";

/** 默认道路标注来源：天地图栅格注记 */
export const DEFAULT_ROAD_LABELS: RoadLabelKind = "tianditu";

/**
 * 把请求的道路标注来源解析成实际能用的值
 *
 * 没配天地图 key 时天地图栅格注记图层根本不存在，选 tianditu 会什么都不显示，
 * 因此回落到 OpenFreeMap；off 保持关闭。
 */
export function resolveRoadLabelKind(
  requested: RoadLabelKind | null | undefined,
  tiandituAvailable: boolean = hasTiandituKey
): RoadLabelKind {
  const want = requested ?? DEFAULT_ROAD_LABELS;
  if (want === "tianditu" && !tiandituAvailable) return "openfreemap";
  return want;
}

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
  roadLabels: "jc-road-labels",
} as const;

/** source id 常量 */
export const SOURCE_IDS = {
  imagery: "jc-imagery-src",
  esri: "jc-esri-src",
  vector: "jc-vector-src",
  imageryAnnotation: "jc-imagery-annotation-src",
  vectorAnnotation: "jc-vector-annotation-src",
  hillshade: "jc-hillshade-src",
  openFreeMap: "jc-openfreemap-src",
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
// 道路标注来源三选一：openfreemap → 只显示矢量路名；tianditu → 只显示天地图栅格注记
// （矢量底图用 cva，其余底图用 cia，避免两套字叠在一起）；off → 全部隐藏。
export function applyBasemap(
  map: MapLibreMap,
  basemap: BasemapKind,
  roadLabels: RoadLabelKind = DEFAULT_ROAD_LABELS
) {
  for (const kind of ["imagery", "vector", "hillshade", "esri", "imageryAnnotation", "vectorAnnotation"] as const) {
    const layer = LAYER_IDS[kind];
    if (!map.getLayer(layer)) continue;
    const tiandituLabels = roadLabels === "tianditu";
    const visible = kind === "vectorAnnotation" ? tiandituLabels && basemap === "vector"
      : kind === "imageryAnnotation" ? tiandituLabels && basemap !== "vector"
      : kind === basemap;
    map.setLayoutProperty(layer, "visibility", visible ? "visible" : "none");
  }

  /*
   * 矢量路名的可见性与配色只在此处改，避免和底图切换互相覆盖。
   * 亮底图（矢量 / 地形晕染）用深字白描边，影像底图用白字深描边。
   */
  if (map.getLayer(LAYER_IDS.roadLabels)) {
    map.setLayoutProperty(
      LAYER_IDS.roadLabels,
      "visibility",
      roadLabels === "openfreemap" ? "visible" : "none"
    );
    const light = basemap === "vector" || basemap === "hillshade";
    map.setPaintProperty(
      LAYER_IDS.roadLabels,
      "text-color",
      light ? "#333333" : "#ffffff"
    );
    map.setPaintProperty(
      LAYER_IDS.roadLabels,
      "text-halo-color",
      light ? "#ffffff" : "rgba(10, 14, 23, 0.85)"
    );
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
 * initialBasemap 决定哪些底图图层初始可见 —— 避免地图先闪一下默认底图再切过去。
 * initialRoadLabels 决定初始道路标注来源（天地图栅格注记 / OpenFreeMap 矢量路名 / 关闭），
 * 首屏就按最终状态设置 visibility，避免先闪一下另一种标注。
 */
export function buildStyle(
  basemaps: BasemapBundle,
  backgroundColor = "#0a0e17",
  initialBasemap: BasemapKind = "imagery",
  initialRoadLabels: RoadLabelKind = resolveRoadLabelKind(DEFAULT_ROAD_LABELS)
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
   * 两套天地图注记（cia / cva）都保留在 style 里；是否初始可见取决于
   * 初始道路标注来源（默认天地图）与初始底图：矢量底图配 cva，其余配 cia。
   */
  const tiandituLabels = initialRoadLabels === "tianditu";
  if (basemaps.imageryAnnotation) {
    pushRaster(
      SOURCE_IDS.imageryAnnotation,
      LAYER_IDS.imageryAnnotation,
      basemaps.imageryAnnotation,
      tiandituLabels && initialBasemap !== "vector" ? "visible" : "none"
    );
  }
  if (basemaps.vectorAnnotation) {
    pushRaster(
      SOURCE_IDS.vectorAnnotation,
      LAYER_IDS.vectorAnnotation,
      basemaps.vectorAnnotation,
      tiandituLabels && initialBasemap === "vector" ? "visible" : "none"
    );
  }

  /*
   * OpenFreeMap 道路标注（矢量）
   *
   * 只取 transportation_name 一个 source-layer，不叠加它的底图要素：
   * 底图仍由天地图 / Esri 决定，这里只借路段的名称几何。
   *
   * 关键参数（解决栅格注记在 3D 视角下的老问题）：
   * - symbol-placement: line        —— 路名沿道路走向排布
   * - text-rotation-alignment: map  —— 在地图上跟随道路方向
   * - text-pitch-alignment: viewport —— 倾斜时字仍朝向屏幕，不趴在地面
   * - text-keep-upright: true       —— 旋转地图时字不会倒过来
   */
  sources[SOURCE_IDS.openFreeMap] = {
    type: "vector",
    url: OPENFREEMAP_TILEJSON,
    attribution: OPENFREEMAP_ATTRIBUTION,
  };
  layers.push({
    id: LAYER_IDS.roadLabels,
    type: "symbol",
    source: SOURCE_IDS.openFreeMap,
    "source-layer": "transportation_name",
    minzoom: 12,
    layout: {
      visibility: initialRoadLabels === "openfreemap" ? "visible" : "none",
      "symbol-placement": "line",
      "symbol-spacing": 200,
      "text-field": [
        "coalesce",
        ["get", "name:zh"],
        ["get", "name:zh-Hans"],
        ["get", "name"],
      ],
      "text-font": ["Noto Sans Regular"],
      "text-size": 12,
      "text-rotation-alignment": "map",
      "text-pitch-alignment": "viewport",
      "text-keep-upright": true,
      "text-max-angle": 25,
      "text-allow-overlap": false,
      "text-optional": true,
    },
    paint: {
      "text-color": "#ffffff",
      "text-halo-color": "rgba(10, 14, 23, 0.85)",
      "text-halo-width": 1.4,
      "text-halo-blur": 0.6,
    },
  });

  return {
    version: 8,
    sources: sources as StyleSpec["sources"],
    sprite: OPENFREEMAP_SPRITE,
    glyphs: OPENFREEMAP_GLYPHS,
    layers: layers as StyleSpec["layers"],
  } as StyleSpec;
}
