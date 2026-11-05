/**
 * Cesium 配置常量
 */

/**
 * 中国区域默认相机视角
 * 中心点约在兰州附近，高度 3500km 可覆盖全国
 */
export const CHINA_CAMERA_VIEW = {
  // 经度, 纬度, 高度(米)
  longitude: 104.0,
  latitude: 35.5,
  height: 4_000_000,
} as const;

/**
 * Viewer 默认选项
 * 关闭大部分内置 UI，由自定义组件替代
 * 使用 2D 模式（地图投影），无需 3D 球体
 */
export const VIEWER_OPTIONS = {
  animation: false,
  timeline: false,
  baseLayerPicker: false,
  geocoder: false,
  homeButton: false,
  sceneModePicker: false,
  navigationHelpButton: false,
  fullscreenButton: false,
  infoBox: true,
  selectionIndicator: true,
  // 2D 模式: 使用地图投影而非 3D 球体
  sceneMode: 2, // Cesium.SceneMode.SCENE2D
} as const;

/**
 * Cesium 静态资源基址
 * 对应 public/cesium 目录（postinstall 脚本拷贝）
 */
export const CESIUM_BASE_URL = "/cesium";

/**
 * 是否使用 Ion 高级地形/影像
 * 需要设置 NEXT_PUBLIC_CESIUM_ION_TOKEN
 */
export function useIonTerrain(): boolean {
  return !!process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;
}
