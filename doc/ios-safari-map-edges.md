# iPhone Safari 地图上下色带调研

**2026-12-15 实施更新**　用户反馈独立模式底部仍有色块。现已移除顶部 56px 渐变，底部导航、安全区、页面背景和浏览器主题色共用白天 `#fbfbf9`、夜间 `#14161a`。底图切换只影响地图图层。下文记录修改前的截图与布局，对照页保留原布局用于比较。

2026-12-14 · 基于用户截图、项目当前布局和 WebKit 公开实现。截图可见 Safari 地址栏，按普通标签页分析，具体 iOS 小版本未知。

**建议保留 MapLibre GL JS。** 普通标签页可以去掉网页叠加的渐变、尝试让地址栏与底部导航同色。要让地图随拖动一直延伸到屏幕边缘，先验证从主屏幕启动的网页 App。未找到能在 iPhone Safari 普通标签页中稳定控制两端系统区域的 Web 地图引擎。

## 截图中的三处边界

| 位置 | 观测和项目证据 | 可控范围 |
| --- | --- | --- |
| 顶部时钟周围 | 1206 × 2622 的 JPEG，在 x=12、y=100 和 y=2350 处均为 `#6B7461`。与[卫星图页面底色](../lib/map/basemaps.ts) `#68755E` 接近，和地图加载底色 `#141A13` 差异很大 | 页面可影响取色，状态栏由系统绘制。只有图片无法确定具体取色路径 |
| 时钟下方的绿色渐隐 | [全局样式](../app/globals.css) 的 `html[data-ios-browser="true"] .map-container::after` 在地图上覆盖了 56 CSS px。[页面](../app/page.tsx) 仅在检测到 iOS 浏览器模式时设置标记 | 可完整删除该渐变。若状态栏仍为纯色，接缝可能变得明显 |
| “视图 / 定位 / 全部”下方 | 原图从 y=2328 附近由深色突变为灰绿。应用底栏是半透明、相对定位的 `.mobile-tabbar`，页面背景跟随底图。最下面是 Safari 自己的按钮和地址栏 | 可试着将地址栏的背景接成底栏色。应用底栏本身也挡住了地图，想看到连续影像还要将其改为浮动控件 |

## 为什么再加大画布不够

项目已设置 [`viewport-fit=cover`](../app/layout.tsx)，根页面禁止滚动。可见布局高 `100dvh`，地图固定定位、高 `100lvh`。[地图组件](../components/map/map-view.tsx) 将二者的高度差传给 `map.setPadding`，用于调整视野中心。[CSS 规范](https://www.w3.org/TR/css-values-4/#viewport-variants)定义的大视口以可折叠浏览器界面收起时的尺寸计算。它不保证用户能看见画布的每个像素。[安全区](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)用于布局和避让刘海等遮挡。

[WebKit 工程师的说明](https://bugs.webkit.org/show_bug.cgi?id=301756#c2)解释了固定或吸附元素靠近浏览器栏时的颜色延伸。[WebKit 源码](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/LocalFrameView.cpp#L2131-L2315)的 `fixedContainerEdges` 会按边检查元素的位置、覆盖范围和背景。该实现可能随版本变化。不能靠 `theme-color` 指定两端分别显示什么内容。普通长网页滚动时能透出内容，也不能证明锁定滚动的地图有同样效果。[Apple 开发者论坛](https://developer.apple.com/forums/thread/800798)有固定元素被裁剪的复现报告。

## 选型

| 路径 | 对这个项目的价值 |
| --- | --- |
| [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/examples/view-a-fullscreen-map/) | 当前安装 6.16.0。全屏控件在缺少原生接口时改用 CSS 铺满浏览器视口。保留投影、地形、图层和交互代码 |
| [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/example/fullscreen/) / [OpenLayers](https://openlayers.org/en/latest/examples/full-screen.html) | 浏览器不支持全屏接口时会隐藏全屏按钮。换库无法补上 [iPhone 的元素全屏能力](https://bugs.webkit.org/show_bug.cgi?id=206854) |
| [Apple MapKit JS](https://developer.apple.com/documentation/mapkitjs/map/mapconstructor) | 仍然填充网页 DOM 容器，不具备原生地图应用的窗口控制权 |
| [独立网页 App](https://webkit.org/blog/17333/) | 可去掉 Safari 地址栏，复用现有地图和页面。[Apple 的状态栏配置](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariHTMLRef/Articles/MetaTags.html)允许内容在独立模式下延伸到状态栏下方。时钟、信号等系统图标仍会覆盖地图 |
| 原生 iOS 容器 | 若要求可控的全屏布局，可先验证用 WKWebView 承载现有页面。要做原生地图时再考虑 [MapLibre Native](https://maplibre.org/maplibre-native/ios/latest/documentation/maplibre/mlnmapview/contentinset/) 或 [MapKit 配合 SwiftUI 安全区布局](https://developer.apple.com/documentation/swiftui/view/ignoressafearea(_:edges:))。需要额外的应用开发与分发 |

## 验证与决策

1. **先验证现有站点。** 在 iPhone Safari 的共享菜单选“添加到主屏幕”，开启“作为网页 App 打开”，从新图标启动。[Apple 操作说明](https://support.apple.com/zh-cn/guide/iphone/iphea86e5236/27/ios/27)给出了入口。项目已配置 `black-translucent`。在地图左下角 ⓘ 展开“屏幕诊断”，核对“模式 standalone”或“iOS 独立 是”。收起面板并拖动地图，检查顶部影像和底栏安全区。只想临时增加浏览面积，也可在 Safari 页面菜单里选“更多” → [“隐藏工具栏”](https://support.apple.com/zh-cn/guide/iphone/-iphb3100d149/ios)，该操作由用户控制。
2. **普通 Safari 对照。** 用静态服务器单独提供 [safari-edges.html](./safari-edges.html)，在 iPhone Safari 顶层标签页打开。文件无外部依赖，不会请求地图服务。不要在 iframe、文件预览或开发工具的设备外框里判断 Safari 栏色。

   | 组别 | 验证方式和判断 |
   | --- | --- |
   | 原布局 | 核对灰绿背景、56px 渐变和深色底栏能否复现类似分界 |
   | 裸图 | 移除网页渐变和底栏，保留固定图层。点“平移条纹”，看时钟、地址栏后方的黄色斜线能否随页面同步移动。单纯变色只说明取色发生变化 |
   | 固定栏 | 若地址栏接近深色，可在现有底栏底部留白内试用全宽、不透明、固定的同色背景层，白天和夜间分别跟随导航底色。保留原导航在布局中占位，避免抽屉压住按钮 |
   | 滚动 | 使用普通文档并停在中段。若仅此组能透出图案，说明依赖页面滚动。强制滚动会与地图手势、回顶、键盘和旋转冲突，不宜直接用于主页面 |

3. **验收。** 同一台手机、同一 Safari 栏布局下对比，记录 iOS 版本。分别测试竖横屏、昼夜、切换底图、抽屉开关和搜索键盘收起。核对地图焦点、定位按钮、系统图标对比度和 Home 指示条。若固定栏取色不稳定，优先使用统一的页面和导航底色，接受浏览器保留区。

对照页仅用 CSS 图案分离浏览器与地图引擎因素。桌面 WebKit 和 Chromium 已通过四组页面的布局、跳转和图案位移检查。iPhone 系统栏与实际地图的合成效果仍待真机验证。
