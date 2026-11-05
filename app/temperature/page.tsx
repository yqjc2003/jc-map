/**
 * 温度数据页面
 * 服务端组件，展示中国主要城市实时温度
 * 数据源: wttr.in
 */

import Link from "next/link";
import { fetchRealtimeTemperatures } from "@/lib/api/temperature";

// 强制动态渲染（实时天气数据，每次请求获取最新）
export const dynamic = "force-dynamic";
export const revalidate = 0;

function getTempBadgeClass(temp: number): string {
  if (temp <= 0) return "badge-temp-cold";
  if (temp <= 15) return "badge-temp-cool";
  if (temp <= 25) return "badge-temp-mild";
  if (temp <= 32) return "badge-temp-warm";
  return "badge-temp-hot";
}

export default async function TemperaturePage() {
  const temperatures = await fetchRealtimeTemperatures();

  temperatures.sort((a, b) => b.temperature - a.temperature);

  return (
    <main className="data-page">
      <div className="data-page-header">
        <div>
          <h1>温度数据</h1>
          <p>中国主要城市实时温度 | 数据源: Open-Meteo API</p>
        </div>
        <Link href="/" className="btn-back">
          ← 返回综合视图
        </Link>
      </div>

      {temperatures.length === 0 ? (
        <p style={{ color: "var(--text-muted)" }}>
          暂无温度数据，请检查网络连接或稍后重试。
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>城市</th>
              <th>温度</th>
              <th>经纬度</th>
              <th>时间</th>
            </tr>
          </thead>
          <tbody>
            {temperatures.map((temp) => (
              <tr key={temp.id}>
                <td>{temp.name}</td>
                <td>
                  <span className={`badge ${getTempBadgeClass(temp.temperature)}`}>
                    {temp.temperature.toFixed(1)}°C
                  </span>
                </td>
                <td style={{ color: "var(--text-muted)" }}>
                  {temp.lon.toFixed(2)}, {temp.lat.toFixed(2)}
                </td>
                <td style={{ color: "var(--text-muted)" }}>{temp.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
