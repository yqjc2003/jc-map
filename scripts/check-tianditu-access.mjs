/**
 * 天地图访问权限自检
 *
 * 服务端探测仅供参考，请在实际访问域名下用浏览器复核。
 *   301007 → 域名白名单没配
 *   301012 → 用了浏览器端 key 在服务端调用
 *
 * 用法：node scripts/check-tianditu-access.mjs
 */

import { readFileSync } from "node:fs";

let KEY = "";
try {
  const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  KEY = (env.match(/NEXT_PUBLIC_TIANDITU_KEY\s*=\s*(\S+)/) || [])[1] || "";
} catch {
  console.log("读取 .env.local 失败（未配置本地 key）");
}

if (!KEY) {
  console.log("未配置 NEXT_PUBLIC_TIANDITU_KEY，跳过探测。");
  process.exit(0);
}

const BOUND = "72,3,136,54";
const query = { keyWord: "庐江县", queryType: 1, start: 0, count: 10, level: 12, mapBound: BOUND, show: 1 };
const probes = [
  ["行政区划搜索", `https://api.tianditu.gov.cn/v2/search?type=query&tk=${KEY}&postStr=${encodeURIComponent(JSON.stringify(query))}`],
  ["正向地理编码", `https://api.tianditu.gov.cn/geocoder?ds=${encodeURIComponent(JSON.stringify({ keyWord: "庐江县" }))}&tk=${KEY}`],
  ["影像瓦片", `https://t0.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX=1&TILEROW=0&TILECOL=0&tk=${KEY}`],
];

for (const [label, url] of probes) {
  try {
    const r = await fetch(url, {
      headers: { Referer: "http://127.0.0.1:4899/", Origin: "http://127.0.0.1:4899" },
      signal: AbortSignal.timeout(15000),
    });
    const body = (await r.text()).slice(0, 200);
    const code = (body.match(/"code"\s*:\s*(\d+)/) || [])[1] || "-";
    const msg = (body.match(/"msg"\s*:\s*"([^"]+)"/) || [])[1] || "";
    console.log(`[${r.status}] ${label}  code=${code} ${msg}`);
  } catch (e) {
    console.log(`[ERR] ${label}  ${e.message}`);
  }
}

console.log(
  "\n说明：浏览器端 key 在服务端调用可能返回 301012（权限类型错误），属预期。\n" +
  "浏览器报 301007 时请用 127.0.0.1 访问本地页面，并核对天地图应用域名白名单。"
);
