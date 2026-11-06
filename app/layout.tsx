import type { Metadata, Viewport } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "JC Map - 地理数据可视化",
  description:
    "基于 Next.js + MapLibre GL JS 的地理数据可视化应用，支持 2D / 倾斜 / 球体三档投影切换",
};

/**
 * 移动端视口配置
 *
 * viewportFit: "cover" 让页面延伸到刘海 / home 指示条区域，
 * 配合 CSS 里的 env(safe-area-inset-*) 让开安全区。
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
