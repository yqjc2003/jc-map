import type { Metadata, Viewport } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { DAY_END_HOUR, DAY_START_HOUR, THEME_META } from "@/lib/theme/day-night";

export const metadata: Metadata = {
  title: "我的地图",
  description:
    "基于 Next.js + MapLibre GL JS 的地理数据可视化应用，支持 2D / 倾斜 / 3D 三档投影切换",
  applicationName: "我的地图",
  /**
   * iOS「添加到主屏幕」后按独立应用运行，
   * statusBarStyle 用 black-translucent 让内容延伸到状态栏，
   * 配合 viewportFit: "cover" + CSS 的 env(safe-area-inset-*) 让开刘海。
   */
  appleWebApp: {
    capable: true,
    title: "我的地图",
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
 * theme-color 由首屏脚本创建，避免水合时 Next.js 再插入默认颜色。
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

const tabbarColors = {
  "--tabbar-day": THEME_META.day.themeColor,
  "--tabbar-night": THEME_META.night.themeColor,
} as React.CSSProperties;

/**
 * 首屏防闪烁脚本
 *
 * 在 React 水合之前就按本地时间把 <html data-theme> 写好，
 * 同时设置与导航栏同色的 theme-color，避免首屏出现异色边缘。
 *
 * 必须是**同步执行的原生内联 <script>**：
 * - 放在 <body> 里的第一个子元素，浏览器解析到它时立即执行，
 *   早于应用内容（加载遮罩）被解析和绘制；
 * - 不能用 next/script 的 beforeInteractive —— 它会被改写成
 *   `self.__next_s.push(...)`，要等运行时起来才执行，首帧仍会闪。
 */
const THEME_INIT_SCRIPT = `(function(){
  var hour = new Date().getHours();
  var theme = hour >= ${DAY_START_HOUR} && hour < ${DAY_END_HOUR} ? "day" : "night";
  var root = document.documentElement;
  root.dataset.theme = theme;
  var meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.content = root.style.getPropertyValue("--tabbar-" + theme);
  document.head.appendChild(meta);
})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    /*
     * suppressHydrationWarning：首屏脚本会在 React 水合之前往 <html> 上写
     * data-theme（避免白天模式闪一下夜间样式），这与服务端渲染的 <html>
     * 属性对不上。React 不会去改这个属性，只是会报一个告警，这里显式静音。
     */
    <html lang="zh-CN" style={tabbarColors} suppressHydrationWarning>
      <body>
        {/* 必须是 body 的第一个子元素：同步执行，早于首帧绘制 */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
