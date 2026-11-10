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
 * 未配置天地图 key 时自动回退到免 key 的 Esri World Imagery，
 * 保证地图不会白屏。
 */

import type { MapOptions } from "maplibre-gl";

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
 * - esri      Esri World Imagery（免 key，可显式选用，也可作为天地图不可用时的回退）
 */
export type BasemapKind = "imagery" | "vector" | "hillshade" | "esri";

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
  /** 当前是否在使用天地图 */
  usingTianditu: boolean;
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

/** 构造当前生效的底图资源集合 */
export function getBasemaps(forceEsri = false): BasemapBundle {
  if (hasTiandituKey && !forceEsri) {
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
      usingTianditu: true,
    };
  }

  return {
    imagery: null,
    esri: ESRI_SOURCE,
    vector: null,
    imageryAnnotation: null,
    vectorAnnotation: null,
    hillshade: null,
    usingTianditu: false,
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

/**
 * 构造 MapLibre 内联 style
 *
 * 使用内联 style 而非外部 style JSON：
 * 不依赖任何第三方 style 服务、不需要 access token、切换底图只是改图层可见性。
 *
 * backgroundColor 是瓦片还没加载出来时的背景色，
 * 跟着昼夜主题走（见 lib/theme/day-night.ts）。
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

/** 未配置天地图 key 时的界面提示 */
export const MISSING_KEY_NOTICE =
  "未配置 NEXT_PUBLIC_TIANDITU_KEY，当前使用 Esri World Imagery 回退影像源";

/**
 * 探测天地图瓦片是否可用
 *
 * 天地图的浏览器端 key 会校验请求来源的域名白名单：
 * 域名没加入白名单时会返回 403 + 301007「域名不匹配」。
 *
 * 浏览器的 fetch 会自动带上 Referer，因此这里能在运行时判断
 * 「这个 key 在当前域名下能不能用」，从而决定是否回退到 Esri。
 */
export async function probeTianditu(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (!hasTiandituKey) {
    return { ok: false, reason: "未配置 NEXT_PUBLIC_TIANDITU_KEY" };
  }

  // 取一张低层级的瓦片做探测
  const url = tiandituTiles("img", "img")[0]
    .replace("{z}", "3")
    .replace("{y}", "3")
    .replace("{x}", "6");

  try {
    // 探测最多等 6 秒，避免网络异常时地图迟迟不出来
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    let response: Response;
    try {
      response = await fetch(url, {
        method: "GET",
        mode: "cors",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.ok) return { ok: true };

    let reason = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { msg?: string; resolve?: string };
      reason = body.msg ?? body.resolve ?? reason;
    } catch {
      // 非 JSON 响应，保留 HTTP 状态码
    }
    return { ok: false, reason };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "网络请求失败",
    };
  }
}

/** 天地图不可用时的界面提示 */
export function tiandituUnavailableNotice(reason?: string): string {
  const detail = reason ? `（${reason}）` : "";
  return `天地图瓦片不可用${detail}：请到天地图 API 控制台把当前域名加入该 token 的域名白名单，现已临时回退到 Esri 影像`;
}
