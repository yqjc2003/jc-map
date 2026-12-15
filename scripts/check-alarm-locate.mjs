/** 直接复用预警面板的本地定位实现，BASE 可覆盖本地站点地址。 */
import { localAlarmPosition as local } from "../lib/api/alarm-location.ts";

const BASE = process.env.BASE || "http://127.0.0.1:4899";
const res = await fetch(BASE + "/api/alarms", { signal: AbortSignal.timeout(30000) });
if (!res.ok) throw Error("预警接口不可用 HTTP " + res.status);
const j = await res.json();

const items = j.items || [];
if (!items.length) throw Error("没有可用于验证的预警");
const rows = items.map(({ region }) => ({ region, hit: local(region) }));
const hit = rows.filter((r) => r.hit).length;

console.log(`全国预警 ${items.length} 条（省级 ${(j.provinces || []).length} 条）`);
console.log(`本地可直接定位：${hit}/${rows.length}  （${((hit / rows.length) * 100).toFixed(1)}%）\n`);

const centers = rows.filter(r => r.hit?.note === "城市中心").length;
console.log("城市中心 " + centers + " 条，省会示意 " + (hit - centers) + " 条，未命中 " + (rows.length - hit) + " 条");
for (const r of rows.slice(0, 12)) {
  console.log(`  ${r.hit ? "命中" : "未命中"}  ${r.region}  ->  ${r.hit ? r.hit.name + "（" + r.hit.note + "）" : "null"}`);
}

const provinces = (j.provinces || []).map((a) => a.region);
const pHit = provinces.filter((p) => local(p)).length;
console.log(`\n省级条目：${pHit}/${provinces.length} 可定位`);

// 命中率过低说明行政区串解析失败，预警面板的地图点位会整片空掉
const ratio = hit / rows.length;
if (ratio < 0.95) {
  console.error(`\n失败：本地定位命中率 ${(ratio * 100).toFixed(1)}%，低于 95% 目标。`);
  process.exit(1);
}
console.log("\n通过");
