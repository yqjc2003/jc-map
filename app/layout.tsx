import type { Metadata, Viewport } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "JC Map - 地理数据可视化",
  description:
    "基于 Next.js + MapLibre GL JS 的地理数据可视化应用，支持 2D / 倾斜 / 球体三档投影切换",
  applicationName: "JC Map",
  /**
   * iOS「添加到主屏幕」后按独立应用运行，
   * statusBarStyle 用 black-translucent 让内容延伸到状态栏，
   * 配合 viewportFit: "cover" + CSS 的 env(safe-area-inset-*) 让开刘海。
   */
  appleWebApp: {
    capable: true,
    title: "JC Map",
    statusBarStyle: "black-translucent",
  },
  // 避免 iOS 把页面里的数字 / 邮箱自动识别成电话或链接
  formatDetection: {
    telephone: false,
    date: false,
    address: false,
    email: false,
  },
};

/**
 * 移动端视口配置
 *
 * viewportFit: "cover" 让页面延伸到刘海 / home 指示条区域，
 * 配合 CSS 里的 env(safe-area-inset-*) 让开安全区。
 *
 * themeColor 让 iOS Safari 的地址栏 / 状态栏跟地图深色底一致，
 * 避免滚动时出现一条突兀的白色横条。
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0a0e17",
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
