/**
 * 数据接口冒烟测试
 *
 * 覆盖「5 个新接入的实时数据」接口 + 参数校验分支：
 *   /api/earthquakes  地震目录（USGS）
 *   /api/alarms       灾害预警（中央气象台）
 *   /api/air-quality  空气质量（Open-Meteo）
 *   /api/radar        雷达回波时间轴（中央气象台 / RainViewer）
 *   /api/adsb         实时航班（adsb.lol / adsb.fi）
 *
 * 用法：node scripts/smoke-feeds.mjs            （默认 http://127.0.0.1:4899）
 *      BASE=http://127.0.0.1:3000 node scripts/smoke-feeds.mjs
 *
 * 退出码：全部通过 0，出现失败 1。
 */

const BASE = process.env.BASE || "http://127.0.0.1:4899";

/** 两点间的大圆距离（海里） */
function nauticalMiles(lat1, lon1, lat2, lon2) {
  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;
  return Math.hypot(dLat * 60, dLon * 60 * Math.cos((lat1 * Math.PI) / 180));
}

const cases = [
  {
    name: "地震目录 USGS",
    url: "/api/earthquakes?level=2.5&period=day",
    check: (j) => {
      if (!Array.isArray(j.events) || !j.events.length) return "没有事件";
      return `${j.events.length} 条，最新 ${j.events[0].place} M${j.events[0].mag}`;
    },
  },
  {
    name: "灾害预警 NMC",
    url: "/api/alarms",
    check: (j) => `${j.count} 条（省级 ${j.provinces?.length}）stale=${j.stale}`,
  },
  {
    name: "空气质量 Open-Meteo",
    url: "/api/air-quality",
    check: (j) => `${j.samples?.length} 个采样点`,
  },
  {
    name: "雷达时间轴 NMC",
    url: "/api/radar?provider=nmc",
    check: (j) => `${j.frames?.length} 帧，最新 ${j.frames?.at(-1)?.path}`,
  },
  {
    name: "雷达时间轴 RainViewer",
    url: "/api/radar?provider=rainviewer",
    check: (j) => `${j.frames?.length} 帧，最新 ${j.frames?.at(-1)?.path}`,
  },
  {
    name: "航班 ADS-B（小范围）",
    url: "/api/adsb?bounds=115.0,39.0,117.0,41.0",
    check: (j) => `${j.aircraft?.length} 架，来源 ${j.source}，半径 ${j.radius}nm`,
  },
  {
    name: "航班 ADS-B（全国视野）",
    url: "/api/adsb?bounds=73,18,135,54",
    check: (j) => {
      const dists = (j.aircraft || []).map((a) =>
        nauticalMiles(j.center.lat, j.center.lon, a.lat, a.lon)
      );
      const far = dists.length ? Math.max(...dists) : 0;
      // 上游可能返回略超出 radius 的点，标注与实际有出入时在这里暴露出来
      const over = far > j.radius * 1.1;
      return `${j.aircraft?.length} 架，标注半径 ${j.radius}nm，实际最远 ${far.toFixed(0)}nm${over ? "  ← 标注与实际不符" : ""}`;
    },
  },
];

const invalid = [
  ["/api/adsb?bounds=1,2,3", "bounds 参数不全"],
  ["/api/adsb?bounds=200,0,10,10", "bounds 越界"],
  ["/api/earthquakes?level=9.9&period=day", "非法震级"],
  ["/api/earthquakes?level=2.5&period=year", "非法时间范围"],
  ["/api/air-quality?city=nowhere", "不支持的城市"],
  ["/api/radar?frame=abc", "非法帧号"],
  ["/api/radar?provider=xxx", "未知雷达来源"],
];

let failed = 0;

console.log(`目标：${BASE}\n`);
for (const c of cases) {
  const t0 = Date.now();
  try {
    const res = await fetch(BASE + c.url, { signal: AbortSignal.timeout(30000) });
    const j = await res.json();
    const ok = res.status === 200;
    if (!ok) failed++;
    console.log(`${ok ? "通过" : "失败"} [${res.status}] ${c.name}  ${Date.now() - t0}ms  ${c.check(j)}`);
  } catch (e) {
    failed++;
    console.log(`失败 [ERR] ${c.name}  ${Date.now() - t0}ms  ${e.message}`);
  }
}

console.log("\n--- 参数校验（应返回 4xx）---");
for (const [url, label] of invalid) {
  const res = await fetch(BASE + url, { signal: AbortSignal.timeout(15000) });
  const j = await res.json().catch(() => ({}));
  const ok = res.status >= 400 && res.status < 500;
  if (!ok) failed++;
  console.log(`${ok ? "通过" : "失败"} [${res.status}] ${label}  ${JSON.stringify(j).slice(0, 90)}`);
}

console.log(`\n${failed ? `共 ${failed} 项失败` : "全部通过"}`);
process.exit(failed ? 1 : 0);
