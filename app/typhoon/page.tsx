/**
 * 台风数据页面
 * 服务端组件，展示台风路径记录
 * 数据源: 中国气象局台风网 (typhoon.nmc.cn)
 */

import Link from "next/link";
import { headers } from "next/headers";
import { fetchTyphoons } from "@/lib/api/typhoon";
import { typhoonLevelToColor, formatDateTime } from "@/lib/utils";

// 强制动态渲染（SSR 时需请求内部 API 获取实时台风数据）
export const dynamic = "force-dynamic";

const LEVEL_LABELS: Record<string, string> = {
  tropical_depression: "热带低压",
  tropical_storm: "热带风暴",
  severe_tropical_storm: "强热带风暴",
  typhoon: "台风",
  severe_typhoon: "强台风",
  super_typhoon: "超强台风",
};

export default async function TyphoonPage() {
  // SSR 环境下 fetch 需要绝对 URL
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") ?? "http";
  const baseUrl = `${protocol}://${host}`;

  const typhoons = await fetchTyphoons({ baseUrl });

  return (
    <main className="data-page">
      <div className="data-page-header">
        <div>
          <h1>台风记录</h1>
          <p>台风路径数据 | 数据源: 中国气象局台风网 (typhoon.nmc.cn)</p>
        </div>
        <Link href="/" className="btn-back">
          ← 返回综合视图
        </Link>
      </div>

      {typhoons.length === 0 ? (
        <p style={{ color: "var(--text-muted)" }}>暂无台风数据。</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {typhoons.map((typhoon) => (
            <div key={typhoon.id}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  marginBottom: "0.75rem",
                }}
              >
                <h2 style={{ fontSize: "1.125rem" }}>{typhoon.name}</h2>
                <span style={{ color: "var(--text-dim)", fontSize: "0.875rem" }}>
                  ({typhoon.nameEn})
                </span>
                {typhoon.active && (
                  <span
                    className="badge"
                    style={{ background: "var(--danger)" }}
                  >
                    活跃
                  </span>
                )}
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>位置</th>
                    <th>风速</th>
                    <th>气压</th>
                    <th>等级</th>
                  </tr>
                </thead>
                <tbody>
                  {typhoon.track.map((point, i) => (
                    <tr key={i}>
                      <td>{formatDateTime(point.time)}</td>
                      <td style={{ color: "var(--text-muted)" }}>
                        {point.lon.toFixed(2)}, {point.lat.toFixed(2)}
                      </td>
                      <td>{point.windSpeed} m/s</td>
                      <td>{point.pressure} hPa</td>
                      <td>
                        <span
                          style={{
                            color: typhoonLevelToColor(point.level),
                            fontWeight: 600,
                          }}
                        >
                          {LEVEL_LABELS[point.level] ?? point.level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
