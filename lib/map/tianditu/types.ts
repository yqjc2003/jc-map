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
