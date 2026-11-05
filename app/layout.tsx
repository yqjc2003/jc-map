import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "JC Map - 中国地理数据可视化",
  description:
    "基于 Next.js + Cesium.js 的中国地理数据融合可视化应用，融合温度、台风、地震等多维数据",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <head>
        {/* Cesium 组件样式（postinstall 拷贝到 public/cesium） */}
        <link rel="stylesheet" href="/cesium/Widgets/widgets.css" />
      </head>
      <body>
        <nav className="navbar">
          <Link href="/" className="navbar-brand">
            JC Map
          </Link>
          <div className="navbar-links">
            <Link href="/">综合视图</Link>
            <Link href="/temperature">温度</Link>
            <Link href="/typhoon">台风</Link>
            <Link href="/earthquake">地震</Link>
          </div>
          <div className="navbar-spacer" />
          <div className="navbar-info">中国地理数据融合</div>
        </nav>
        {children}
      </body>
    </html>
  );
}
