import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";

function buildCommit(): string {
  const vercelCommit = process.env.VERCEL_GIT_COMMIT_SHA;
  if (vercelCommit) return vercelCommit.slice(0, 7);

  try {
    const commit = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return `${commit}（本地构建）`;
  } catch {
    return "未知";
  }
}

/**
 * Next.js 配置
 *
 * 说明：
 * - 部署目标是 Vercel（Next.js 原生 SSR），不启用 `output: "export"` 静态导出
 * - 不使用 webpack / turbopack 特殊配置，MapLibre GL JS 走标准打包流程
 * - MapLibre v6 的 worker 文件由 scripts/copy-maplibre-assets.js 在 postinstall
 *   阶段拷贝到 public/maplibre/，运行时通过 setWorkerUrl() 显式指定
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_BUILD_COMMIT: buildCommit() },
};

export default nextConfig;
