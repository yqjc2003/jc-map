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
    label: "球体",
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
