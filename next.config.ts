import type { NextConfig } from "next";

/**
 * Next.js 配置
 *
 * 说明：
 * - 不使用 webpack / turbopack 特殊配置，MapLibre GL JS 走标准打包流程
 * - MapLibre v6 的 worker 文件由 scripts/copy-maplibre-assets.js 在 postinstall
 *   阶段拷贝到 public/maplibre/，运行时通过 setWorkerUrl() 显式指定
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 静态资源导出优化（可选，如需纯静态导出可取消注释）
  // output: "export",
};

export default nextConfig;
