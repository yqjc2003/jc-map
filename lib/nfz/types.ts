/**
 * 大疆限飞区（禁飞区）数据类型
 *
 * 数据源：大疆 FlySafe 地理围栏查询
 *   https://fly-safe.dji.com/nfz/nfz-query
 *
 * 上游原始接口（浏览器无法直连，见 app/api/nfz/route.ts 的说明）：
 *   https://flysafe-api.dji.com/api/qep/geo/feedback/areas/in_rectangle
 *     ?ltlat=左上角纬度&ltlng=左上角经度&rblat=右下角纬度&rblng=右下角经度
 *     &zones_mode=flysafe_website&level=0,1,2,3,7,8,10
 */

/**
 * 限飞区等级（上游 level 字段）
 *
 * 取值来自 DJI 官网自己的前端代码，与官方图例一一对应。
 */
export type NfzLevel = 0 | 1 | 2 | 3 | 7 | 8 | 10;

/** 几何形状（上游 shape 字段） */
export type NfzShape = 0 | 1 | 2;

/** 围栏的几何描述（复合区 shape=2 时，真实几何放在 sub_areas 里） */
export interface NfzSubArea {
  /** 0=圆形（用 lat/lng/radius） 1=多边形（用 polygon_points） */
  shape: 0 | 1;
  lat: number;
  lng: number;
  /** 圆形半径（米） */
  radius: number;
  /** 多边形顶点：[[ring]]，ring 为 [经度, 纬度] 序列 */
  polygon_points: number[][][] | null;
  color?: string;
  level?: number;
  height?: number;
}

/** 一个限飞区记录 */
export interface NfzArea {
  area_id: number;
  name: string;
  /** 区域类型（机场 / 禁飞区 / 干扰区 …） */
  type: number;
  /** 0=圆形 1=多边形 2=复合（几何在 sub_areas） */
  shape: NfzShape;
  /** 中心点经纬度 */
  lat: number;
  lng: number;
  /** 半径（米），shape=0 时是围栏半径，否则是参考半径 */
  radius: number;
  level: NfzLevel;
  /** 生效时间（unix 秒，0=长期有效） */
  begin_at: number;
  /** 失效时间（unix 秒，0=长期有效） */
  end_at: number;
  /** 国家代码，中国大陆为 "CN" */
  country: string;
  city: string;
  /** 多边形顶点：[[ring]] */
  polygon_points: number[][][] | null;
  /** DJI 官方图例配色 */
  color: string;
  url: string;
  sub_areas: NfzSubArea[] | null;
  description: string;
  /** 限高（米），0 表示不限高 */
  height: number;
  address: string;
  data_source: number;
}

/** 等级对应的中文名与官方配色 */
export interface NfzLevelInfo {
  label: string;
  color: string;
}

/**
 * 等级 -> 中文名 / 配色
 *
 * 配色与 DJI 官网图例一致（警告区黄、禁飞区红、加强警告区橙…），
 * 上游返回的 color 字段也用同一套色值，两者可以互相印证。
 */
export const NFZ_LEVEL_INFO: Record<NfzLevel, NfzLevelInfo> = {
  0: { label: "警告区", color: "#ffcc00" },
  1: { label: "授权区", color: "#1088f2" },
  2: { label: "禁飞区", color: "#de4329" },
  3: { label: "加强警告区", color: "#ee8815" },
  7: { label: "管制限制区", color: "#37c4db" },
  8: { label: "已批准区", color: "#00be00" },
  10: { label: "特殊限高区", color: "#377a26" },
};

/**
 * 等级 -> 面填充透明度
 *
 * 警告区（level 0）往往是大到覆盖半个省的范围，
 * 透明度给高了会把底图整片染色，所以按等级区分深浅。
 */
export const NFZ_LEVEL_FILL_OPACITY: Record<NfzLevel, number> = {
  0: 0.08, // 警告区
  1: 0.14, // 授权区
  2: 0.24, // 禁飞区
  3: 0.18, // 加强警告区
  7: 0.16, // 管制限制区
  8: 0.12, // 已批准区
  10: 0.18, // 特殊限高区
};

/**
 * 区域类型 -> 中文名
 *
 * 由实际返回的记录归纳而来：type=10 机场、type=29 禁飞区、
 * type=42 石化企业、type=43 干扰区、type=35 重点场所、type=1 管制空域。
 */
export const NFZ_TYPE_LABELS: Record<number, string> = {
  0: "机场",
  1: "管制空域",
  10: "机场",
  29: "禁飞区",
  35: "重点场所",
  42: "石化企业",
  43: "干扰区",
};

/** 取等级信息（未知等级退回警告区配色） */
export function nfzLevelInfo(level: number): NfzLevelInfo {
  return NFZ_LEVEL_INFO[level as NfzLevel] ?? NFZ_LEVEL_INFO[0];
}

/** 取区域类型中文名 */
export function nfzTypeLabel(type: number): string {
  return NFZ_TYPE_LABELS[type] ?? "其他管制区";
}

/**
 * 限制高度 / 有效期 的可读描述
 */
export function nfzEffectiveText(area: NfzArea): string {
  const parts: string[] = [];

  if (area.height > 0) {
    parts.push(`限高 ${area.height} m`);
  }
  if (area.begin_at > 0) {
    const from = new Date(area.begin_at * 1000);
    const to = area.end_at > 0 ? new Date(area.end_at * 1000) : null;
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
    parts.push(
      to ? `${fmt(from)} 至 ${fmt(to)}` : `${fmt(from)} 起长期`
    );
  }

  return parts.join(" · ");
}
