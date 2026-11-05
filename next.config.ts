import type { NextConfig } from "next";

/**
 * Next.js 配置
 *
 * 采用「打包器无关」方案处理 Cesium 资源：
 * - 不使用 webpack 配置（兼容 Turbopack）
 * - Cesium 静态资源通过 postinstall 脚本拷贝到 public/cesium
 * - 运行时在客户端设置 window.CESIUM_BASE_URL = "/cesium"
 *
 * 如遇 Cesium 引用了 Node 内置模块（如 fs）导致客户端报错，
 * 可在 turbopack.resolveAlias 中将其映射到空模块：
 *   turbopack: {
 *     resolveAlias: { fs: { browser: false } }
 *   }
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 静态资源导出优化（可选，如需纯静态导出可取消注释）
  // output: "export",
};

export default nextConfig;
