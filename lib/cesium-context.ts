/**
 * Cesium React Context
 *
 * 提供 Viewer 实例和 Cesium 模块引用给子组件（图层组件）使用。
 * 采用打包器无关方案：Viewer 在 useEffect 中通过动态 import 创建，
 * Cesium 模块通过 context 传递给图层组件。
 */

import { createContext, useContext } from "react";

export interface CesiumContextValue {
  /** Cesium Viewer 实例 */
  viewer: any | null;
  /** Cesium 模块命名空间 */
  Cesium: any | null;
}

const defaultValue: CesiumContextValue = {
  viewer: null,
  Cesium: null,
};

export const CesiumContext = createContext<CesiumContextValue>(defaultValue);

/** 获取当前 Cesium Viewer 和模块 */
export function useCesium(): CesiumContextValue {
  return useContext(CesiumContext);
}
