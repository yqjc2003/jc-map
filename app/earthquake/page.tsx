/**
 * 地震数据页面
 * 服务端组件，展示中国区域近期地震记录表格
 */

import Link from "next/link";
import { fetchEarthquakes } from "@/lib/api/earthquake";
import { formatDateTime } from "@/lib/utils";

function getMagBadgeClass(mag: number): string {
  if (mag < 3) return "badge-mag-low";
  if (mag < 5) return "badge-mag-mid";
  if (mag < 6) return "badge-mag-high";
  return "badge-mag-severe";
}

export default async function EarthquakePage() {
  const earthquakes = await fetchEarthquakes({
    minMagnitude: 3.0,
  });

  earthquakes.sort(
    (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
  );

  return (
    <main className="data-page">
      <div className="data-page-header">
        <div>
          <h1>地震记录</h1>
          <p>中国区域近 30 天地震数据 | 数据源: USGS FDSN API</p>
        </div>
        <Link href="/" className="btn-back">
          ← 返回综合视图
        </Link>
      </div>

      {earthquakes.length === 0 ? (
        <p style={{ color: "var(--text-muted)" }}>
          暂无地震数据，请检查网络连接或稍后重试。
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>震级</th>
              <th>深度</th>
              <th>位置</th>
              <th>经纬度</th>
            </tr>
          </thead>
          <tbody>
            {earthquakes.map((eq) => (
              <tr key={eq.id}>
                <td>{formatDateTime(eq.time)}</td>
                <td>
                  <span className={`badge ${getMagBadgeClass(eq.magnitude)}`}>
                    M{eq.magnitude.toFixed(1)}
                  </span>
                </td>
                <td>{eq.depth} km</td>
                <td>{eq.place}</td>
                <td style={{ color: "var(--text-muted)" }}>
                  {eq.lon.toFixed(2)}, {eq.lat.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
