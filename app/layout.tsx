import type { Metadata } from "next";
import Link from "next/link";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "JC Map - 地理数据可视化",
  description:
    "基于 Next.js + MapLibre GL JS 的地理数据可视化应用，支持 2D / 倾斜 / 球体三档投影切换",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>
        <nav className="navbar">
          <Link href="/" className="navbar-brand">
            JC Map
          </Link>
          <div className="navbar-spacer" />
          <div className="navbar-info">MapLibre GL JS · 2D / 倾斜 / 球体</div>
        </nav>
        {children}
      </body>
    </html>
  );
}
