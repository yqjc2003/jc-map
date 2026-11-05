/**
 * Cesium 静态资源拷贝脚本
 *
 * 在 npm install 后自动执行（postinstall），
 * 将 node_modules/cesium/Build/Cesium 下的资源拷贝到 public/cesium。
 *
 * 采用实际拷贝（而非软链），确保 Vercel 部署时资源可靠送达。
 * 使用 Node 内置 fs.cpSync（Node 16.7+ 支持）。
 */

const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "node_modules", "cesium", "Build", "Cesium");
const dest = path.join(__dirname, "..", "public", "cesium");

if (!fs.existsSync(src)) {
  console.warn("[cesium] node_modules/cesium 未找到，跳过资源拷贝");
  process.exit(0);
}

console.log("[cesium] 正在拷贝静态资源到 public/cesium ...");

// 清理旧目录
fs.rmSync(dest, { recursive: true, force: true });

// 递归拷贝
fs.cpSync(src, dest, { recursive: true });

console.log("[cesium] 资源拷贝完成");
