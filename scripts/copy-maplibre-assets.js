/**
 * MapLibre GL JS worker 资源拷贝脚本
 *
 * 在 npm install 后自动执行（postinstall），
 * 将 node_modules/maplibre-gl/dist 下的 worker 文件拷贝到 public/maplibre。
 *
 * 为什么需要这一步：
 * MapLibre v6 是 ESM-only，瓦片解码跑在独立 worker 文件（maplibre-gl-worker.mjs）里。
 * 打包器（webpack / Turbopack）会重写 import.meta.url，导致 worker 的最终 URL 解析失败，
 * 表现为「地图容器渲染出来但一片灰、Console 没有任何报错」。
 * 因此必须显式把 worker 放到 public/ 下由静态服务器托管，并调用 setWorkerUrl()。
 *
 * 两个处理细节：
 * 1. 落盘为 .js 而非 .mjs —— 静态托管对 .mjs 的 MIME 处理不如 .js 稳妥。
 * 2. worker 与它依赖的 shared chunk 必须落在同一目录，相对 import 才能解析得到。
 *    v6.13+ 的 worker 已是自包含构建，此时不会产生 shared 文件。
 *
 * 拷贝失败必须让构建失败（exit 1），否则会发布一个静默空白的地图。
 */

const fs = require("fs");
const path = require("path");

const dist = path.join(__dirname, "..", "node_modules", "maplibre-gl", "dist");
const dest = path.join(__dirname, "..", "public", "maplibre");

/** 在 dist 中查找第一个存在的文件 */
function findFirst(candidates) {
  for (const name of candidates) {
    if (fs.existsSync(path.join(dist, name))) return name;
  }
  return null;
}

if (!fs.existsSync(dist)) {
  console.error("[maplibre] node_modules/maplibre-gl/dist 未找到");
  process.exit(1);
}

const workerSrc = findFirst([
  "maplibre-gl-worker.mjs",
  "maplibre-gl-worker.js",
]);

if (!workerSrc) {
  console.error("[maplibre] 未找到 worker 文件（maplibre-gl-worker.mjs）");
  console.error("[maplibre] 当前安装的 maplibre-gl 版本可能不兼容，请确认版本为 v6");
  process.exit(1);
}

/**
 * 把对 shared chunk 的 .mjs 引用改写成 .js
 * 同时覆盖 './maplibre-gl-shared.mjs' 与带 hash 的 'maplibre-gl-shared-abc123.mjs'
 */
function rewriteSharedRefs(source) {
  return source.replace(/maplibre-gl-shared([\w.-]*)\.mjs/g, "maplibre-gl-shared$1.js");
}

console.log("[maplibre] 正在拷贝 worker 到 public/maplibre ...");

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

const workerCode = rewriteSharedRefs(
  fs.readFileSync(path.join(dist, workerSrc), "utf8")
);
fs.writeFileSync(path.join(dest, "maplibre-gl-worker.js"), workerCode);

console.log("[maplibre] worker 拷贝完成：public/maplibre/maplibre-gl-worker.js");

// 只有当 worker 确实引用了 shared chunk 时才需要一并拷贝
if (workerCode.includes("maplibre-gl-shared")) {
  const sharedFiles = fs
    .readdirSync(dist)
    .filter((name) => /^maplibre-gl-shared[\w.-]*\.m?js$/.test(name))
    .filter((name) => fs.statSync(path.join(dist, name)).size > 0);

  if (sharedFiles.length === 0) {
    console.error("[maplibre] worker 引用了 shared chunk，但 dist 中没有可用的非空文件");
    process.exit(1);
  }

  for (const name of sharedFiles) {
    const targetName = name.replace(/\.mjs$/, ".js");
    const code = rewriteSharedRefs(fs.readFileSync(path.join(dist, name), "utf8"));
    fs.writeFileSync(path.join(dest, targetName), code);
  }

  console.log(`[maplibre] shared chunk：${sharedFiles.join(", ")}`);
} else {
  console.log("[maplibre] worker 为自包含构建，无需 shared chunk");
}
