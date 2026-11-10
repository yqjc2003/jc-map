import type { Metadata, Viewport } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { DEFAULT_BASEMAP, hasTiandituKey } from "@/lib/map/basemaps";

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
 * themeColor 这里只给出夜间的默认值；实际颜色由 ThemeProvider 在运行时
 * 按系统时间切换（见 components/theme-provider.tsx），
 * 这样 iOS Safari 的地址栏 / 状态栏不会跟实际主题对不上。
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0a0e17",
};

/**
 * 首屏防闪烁脚本
 *
 * 在 React 水合之前就按本地时间把 <html data-theme> 写好，
 * 否则服务端渲染出来的夜间样式会先闪一下再切到白天。
 *
 * 同时把 <html data-basemap> 也写好：页面根背景色（--bg-base）跟底图走，
 * iOS Safari 浏览器模式下的状态栏区 / 工具栏预留带就是拿它补色的，
 * 晚一步就会先闪一下主题色。
 *
 * 必须是**同步执行的原生内联 <script>**：
 * - 放在 <body> 里的第一个子元素，浏览器解析到它时立即执行，
 *   早于应用内容（加载遮罩）被解析和绘制；
 * - 不能用 next/script 的 beforeInteractive —— 它会被改写成
 *   `self.__next_s.push(...)`，要等运行时起来才执行，首帧仍会闪。
 *
 * 规则必须与 lib/theme/day-night.ts 保持一致（06:00 ~ 18:00 为白天）。
 */
const THEME_INIT_SCRIPT = `(function(){try{var h=new Date().getHours();var t=(h>=6&&h<18)?"day":"night";var e=document.documentElement;e.dataset.theme=t;var c=t==="day"?"#f8fafc":"#0a0e17";var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++){m[i].setAttribute("content",c);}var b=new URLSearchParams(location.search).get("basemap");if(b!=="imagery"&&b!=="vector"&&b!=="hillshade"&&b!=="esri"){b="${DEFAULT_BASEMAP}";}else if(${hasTiandituKey ? "false" : "true"}&&b!=="esri"){b="esri";}e.dataset.basemap=b;}catch(_){}})();`;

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
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        {/* 必须是 body 的第一个子元素：同步执行，早于首帧绘制 */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
