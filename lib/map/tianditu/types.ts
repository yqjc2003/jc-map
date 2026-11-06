/**
 * 天地图 Web 服务 API 类型定义
 *
 * 覆盖账号已开通的服务：
 * 瓦片 / 静态地图 / 地理编码 / 逆地理编码 / 搜索 v2.0 / 行政区划 / 公交 / 驾车
 */

/* ============================================================
 *  通用
 * ============================================================ */

/** 天地图服务状态码（各接口通用语义） */
export interface TiandituStatus {
  /** 1000 正常、2001-2007 参数错误、3000 服务错误、3001 无数据 */
  infocode?: number;
  /** 中文描述 */
  cndesc?: string;
  /** 部分接口用 status 字段表示状态 */
  status?: number | string;
  /** 提示信息 */
  msg?: string;
}

/* ============================================================
 *  搜索服务 v2.0  (/v2/search?type=query)
 * ============================================================ */

export interface SearchPostStr {
  /** 搜索关键字（必填，注意大小写） */
  keyWord: string;
  /** 查询类型：1 普通、2 视野内、3 周边、7 地名搜索、10 多边形、12 行政区划、13 数据分类、14 统计 */
  queryType: 1 | 2 | 3 | 7 | 10 | 12 | 13 | 14;
  /** 起始位 0-300 */
  start?: number;
  /** 返回条数 1-300 */
  count?: number;
  /** 指定行政区国标码或名称，如 "156110000" */
  specify?: string;
  /** 视野范围 "minx,miny,maxx,maxy" */
  mapBound?: string;
  /** 地图级别 1-18 */
  level?: number;
  /** 周边搜索中心 "lng,lat" */
  pointLonlat?: string;
  /** 周边搜索半径 */
  queryRadius?: string;
  /** 多边形搜索顶点 "lng,lat;lng,lat;..." */
  polygon?: string;
  /** 数据分类，逗号分隔 */
  dataTypes?: string;
  /** poi 信息类别：1 基本、2 详细 */
  show?: 1 | 2;
}

export interface SearchPoi {
  name: string;
  phone?: string;
  address?: string;
  /** 坐标 "x,y" */
  lonlat: string;
  /** 101 POI、102 公交站点（天地图实际返回的是字符串 "101"） */
  poiType?: number | string;
  ename?: string;
  province?: string;
  city?: string;
  county?: string;
  typeName?: string;
  source?: string;
  /** 公交站线路信息 */
  stationData?: { lineName: string; uuid: string }[];
  stationUuid?: string;
}

export interface SearchResult {
  /** 1 普通 POI、2 统计、3 行政区、4 建议词、5 线路 */
  resultType?: number;
  count?: number;
  keyword?: string;
  pois?: SearchPoi[];
  /** 建议词 */
  suggests?: { name: string; address?: string; gbCode?: string }[];
  /**
   * 行政区结果（resultType=3）
   *
   * 实测天地图有时返回**单个对象**、有时返回**数组**，
   * 用 extractSearchAreas() 归一化后再用。
   */
  area?:
    | { name: string; lonlat: string; adminCode?: number; bound?: string }
    | { name: string; lonlat: string; adminCode?: number; bound?: string }[];
  /** 统计结果（resultType=2） */
  statistics?: {
    count?: number;
    adminCount?: number;
    priorityCitys?: { name: string; count?: number; lonlat: string }[];
  };
  /** 线路结果（resultType=5） */
  lineData?: { stationNum?: number; poiType?: number; name?: string; uuid?: string }[];
  status?: TiandituStatus;
}

/* ============================================================
 *  地理编码  (/geocoder?ds=)
 * ============================================================ */

export interface GeoCodingResult {
  /** 0 正常、101 结果为空、404 出错 */
  status?: number | string;
  msg?: string;
  location?: {
    /** 天地图返回的是字符串形式的经纬度，这里两种都兼容 */
    lon: number | string;
    lat: number | string;
    level?: string;
    keyWord?: string;
    score?: number;
  };
}

/* ============================================================
 *  逆地理编码  (/geocoder?type=geocode&postStr=)
 * ============================================================ */

export interface ReverseGeoCodingResult {
  /** 0 正确、1 错误、404 出错 */
  status?: number | string;
  msg?: string;
  result?: {
    formatted_address?: string;
    addressComponent?: {
      address?: string;
      /** 注意：天地图实际字段名是 address_distance（文档里的 distince 是笔误） */
      address_distance?: number;
      address_position?: string;
      /** 直辖市等场景下 city 可能为空，需要用 province / county 兜底 */
      city?: string;
      province?: string;
      county?: string;
      nation?: string;
      town?: string;
      poi?: string;
      poi_distance?: number;
      poi_position?: string;
      road?: string;
      road_distance?: number;
    };
    location?: { lon: string; lat: string };
  };
}

/* ============================================================
 *  行政区划  (/v2/administrative)
 * ============================================================ */

export interface AdministrativeParams {
  /** 行政区划名称或编码（仅名称支持模糊查询） */
  keyword: string;
  /** 显示下级级数：0 不返回、1 下一级、2 下两级、3 下三级 */
  childLevel?: 0 | 1 | 2 | 3;
  /** 是否需要轮廓数据 */
  extensions?: boolean;
}

export interface AdministrativeDistrict {
  name: string;
  /** 行政区划编码 */
  gb?: string;
  /** 轮廓数据（extensions=true 时返回） */
  boundary?: string;
  center?: { lng: number; lat: number };
  /** 5 国家级、4 省级、3 市级、2 区县级 */
  level?: number;
  children?: AdministrativeDistrict[];
}

export interface AdministrativeResult {
  message?: string;
  status?: number;
  data?: {
    suggestion?: string[];
    district?: AdministrativeDistrict[];
  };
}

/* ============================================================
 *  驾车规划  (/drive?type=search)
 * ============================================================ */

export interface DrivePostStr {
  /** 起点 "lng,lat" */
  orig: string;
  /** 终点 "lng,lat" */
  dest: string;
  /** 途经点 "lng,lat;lng,lat" */
  mid?: string;
  /** 0 最快、1 最短、2 避开高速、3 步行 */
  style?: "0" | "1" | "2" | "3";
}

/**
 * 驾车规划的一个转向步骤
 *
 * 对应 XML 里 `<routes>` 下的 `<item>`
 */
export interface DriveStep {
  /** item 的 id */
  id?: string;
  /** 文字指引，如「沿东直门桥走40米并向西直行到东直门内大街/簋街」 */
  guide?: string;
  /** 当前道路名 */
  streetName?: string;
  /** 下一道路名 */
  nextStreetName?: string;
  /** 路侧标志物 */
  signage?: string;
  /** 是否收费 */
  tollStatus?: string;
  /** 转向点坐标 "lng,lat" */
  turnLatLon?: string;
}

/**
 * 驾车规划的简化路段
 *
 * 对应 XML 里 `<simple>` 下的 `<item>`
 */
export interface DriveSegment {
  /** 经过的道路名，逗号分隔 */
  streetNames?: string;
  /** 该路段坐标串 "lng,lat;lng,lat" */
  streetLatLon?: string;
  /** 该路段长度（**米**） */
  distance?: number;
  /** 路段序号 */
  segmentNumber?: number;
}

/**
 * 驾车规划结果
 *
 * 字段与天地图返回的 XML 一一对应（实测结构）：
 * ```xml
 * <result orig='..' mid='' dest='..'>
 *   <parameters>…</parameters>
 *   <routes count='11' time='0.0'>
 *     <item id='0'><strguide/><streetName/><turnlatlon/></item>  ← 转向步骤
 *   </routes>
 *   <simple>
 *     <item id='0'><streetNames/><streetLatLon/><streetDistance/></item> ← 简化路段
 *   </simple>
 *   <distance>7.5</distance>        ← 公里
 *   <duration>542.0</duration>      ← 秒
 *   <routelatlon>lng,lat;lng,lat;…</routelatlon>
 * </result>
 * ```
 */
export interface DriveResult {
  resultCode?: number;
  /** 路线总里程（**公里**，天地图 XML 的 distance 单位是 km） */
  distance?: number;
  /** 预计耗时（**秒**） */
  duration?: number;
  /** 路线坐标串 "lng,lat;lng,lat"（XML 的 routelatlon） */
  points?: string;
  /** 转向步骤 */
  steps?: DriveStep[];
  /** 简化路段 */
  segments?: DriveSegment[];
  /** 起点 "lng,lat" */
  orig?: string;
  /** 终点 "lng,lat" */
  dest?: string;
  [key: string]: unknown;
}

/* ============================================================
 *  公交规划  (/transit?type=busline)
 * ============================================================ */

export interface TransitPostStr {
  /** 起点 "lng,lat" */
  startposition: string;
  /** 终点 "lng,lat" */
  endposition: string;
  /** 规划类型（按位组合）：0 较快捷、1 少换乘、2 少步行、3 不坐地铁 */
  linetype?: string;
}

export interface TransitSegment {
  segmentType?: number;
  stationStart?: { name?: string; lonlat?: string };
  stationEnd?: { name?: string; lonlat?: string };
  segmentLine?: {
    segmentName?: string;
    direction?: string;
    /** 本段线路坐标串，点之间空格隔开 */
    linePoint?: string;
    segmentDistance?: number;
    segmentStationCount?: number;
    segmentTime?: number;
  };
}

export interface TransitLine {
  lineName?: string;
  segments?: TransitSegment[];
}

export interface TransitResult {
  /** 0 正常、1 找不到起点、2 找不到终点、3 规划失败、4/5 距离过近、6 参数错误 */
  resultCode?: number;
  /** 0 不含地铁、1 含地铁 */
  hasSubway?: 0 | 1;
  results?: { lineType?: number; lines?: TransitLine[] }[];
}

/* ============================================================
 *  静态地图  (/staticimage)
 * ============================================================ */

export interface StaticImageParams {
  /** 图片宽度 1-1024 */
  width?: number;
  /** 图片高度 1-1024 */
  height?: number;
  /** 中心点 "lng,lat" */
  center?: string;
  /** 地图级别 3-18 */
  zoom?: number;
  /** 标注点 "lng,lat|lng,lat" */
  markers?: string;
  /** 标注样式，与 markers 一一对应 */
  markerStyles?: string;
  /** 折线 "lng,lat;lng,lat|lng,lat;lng,lat" */
  paths?: string;
  /** 折线样式 "color,weight,opacity[,fillColor]" */
  pathStyles?: string;
  /** 叠加图层，如 "vec_c,cva_c" */
  layers?: string;
}
