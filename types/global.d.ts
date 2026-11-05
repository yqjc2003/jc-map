/**
 * 全局类型声明
 * 补充 Cesium 运行时注入到 window 的全局变量
 */

declare global {
  interface Window {
    /** Cesium 静态资源基址 */
    CESIUM_BASE_URL?: string;
  }
}

export {};
