/**
 * 地图投影与默认视角配置
 */

/**
 * 投影档位
 * - 2d    墨卡托平面
 * - tilt  墨卡托平面 + 俯仰（2.5D）
 * - globe 真地球球面（可旋转到背面）
 */
export type ProjectionMode = "2d" | "tilt" | "globe";

/** MapLibre 支持的投影类型（本项目只用到两种） */
export type ProjectionType = "mercator" | "globe";

/** 传给 map.setProjection() 的结构 */
export interface ProjectionSpec {
  type: ProjectionType;
}

/** 各档位的显示名与相机参数 */
export interface ProjectionModeConfig {
  /** 按钮上的显示名 */
  label: string;
  /** 投影类型 */
  projection: ProjectionSpec;
  /** 俯仰角（度） */
  pitch: number;
  /** 方位角（度） */
  bearing: number;
}

/**
 * 三档投影配置
 *
 * 球体模式下 pitch 归零：MapLibre 的 globe 本身已提供立体观感，
 * 再叠加俯仰容易出现「地平线断裂」与相机跳变。
 */
export const PROJECTION_MODES: Record<ProjectionMode, ProjectionModeConfig> = {
  "2d": {
    label: "2D",
    projection: { type: "mercator" },
    pitch: 0,
    bearing: 0,
  },
  tilt: {
    label: "倾斜",
    projection: { type: "mercator" },
    pitch: 55,
    bearing: -15,
  },
  globe: {
    label: "3D",
    projection: { type: "globe" },
    pitch: 0,
    bearing: 0,
  },
};

/** 默认进入的档位 */
export const DEFAULT_PROJECTION_MODE: ProjectionMode = "2d";

/**
 * 默认视角：中国区域
 * 与原 Cesium 版本的 CHINA_CAMERA_VIEW（经度 104 / 纬度 35.5）对齐
 */
export const DEFAULT_VIEW = {
  /** [经度, 纬度] */
  center: [104, 35.5] as [number, number],
  zoom: 3.6,
  pitch: 0,
  bearing: 0,
};

/** 相机俯仰上限（球体与倾斜模式都需要放开默认的 60°） */
export const MAX_PITCH = 85;

/** 投影切换动画时长（毫秒） */
export const PROJECTION_ANIMATION_DURATION = 800;

/**
 * 中国境内的检索范围
 *
 * 天地图搜索的 mapBound 超出这个范围既没有意义（国内服务），
 * 也会触发上游的限流与解析错误。
 */
export const CHINA_SEARCH_BOUNDS = {
  west: 72.0,
  south: 3.0,
  east: 136.0,
  north: 54.0,
};

/** 地图视野（与 MapLibre 的 LngLatBounds 字段同名） */
export interface ViewBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/**
 * 把地图视野裁剪成天地图能接受的检索范围
 *
 * 天地图的 mapBound 格式是 `minx,miny,maxx,maxy`（经度,纬度,经度,纬度），
 * 且经度必须落在 [-180, 180]、纬度必须落在 [-90, 90]。
 *
 * 地图缩到很小（视野很大）时，`map.getBounds()` 会算出超出范围的经度，
 * 比如 `26.56,7.97,226.66,72.50` —— 东边经度 226 已经越界，
 * 天地图会直接返回：
 *
 *     {"count":0,"resultType":1,"status":{"cndesc":"mapBound 解析异常","infocode":2002}}
 *
 * 这里做三步：
 * 1. 先夹到合法的经纬度区间；
 * 2. 再与中国境内的范围求交集（视野完全在中国境外时退回到全国范围）；
 * 3. 跨 180° 经线（west > east）时直接用全国范围，避免出现反了的区间。
 *
 * @returns 天地图 mapBound 参数，形如 "72.0,3.0,136.0,54.0"
 */
export function clampMapBound(bounds: ViewBounds): string {
  const china = CHINA_SEARCH_BOUNDS;

  // 跨 180° 经线时 MapLibre 的 west > east，无法表示成单一区间
  if (bounds.west > bounds.east) {
    return `${china.west},${china.south},${china.east},${china.north}`;
  }

  // 先夹到合法的经纬度区间
  const west = Math.min(Math.max(bounds.west, -180), 180);
  const east = Math.min(Math.max(bounds.east, -180), 180);
  const south = Math.min(Math.max(bounds.south, -90), 90);
  const north = Math.min(Math.max(bounds.north, -90), 90);

  // 再与中国境内求交集
  const minX = Math.max(west, china.west);
  const maxX = Math.min(east, china.east);
  const minY = Math.max(south, china.south);
  const maxY = Math.min(north, china.north);

  // 视野完全在境外（或范围退化为零）时退回全国范围
  if (minX >= maxX || minY >= maxY) {
    return `${china.west},${china.south},${china.east},${china.north}`;
  }

  return `${minX},${minY},${maxX},${maxY}`;
}
