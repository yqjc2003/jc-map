# JC Map - 地理数据可视化

基于 **Next.js + MapLibre GL JS** 的地理数据可视化应用。底图使用**天地图**（国内访问快、EPSG:3857 栅格、与球面投影完全兼容），支持 **2D / 倾斜 / 球体** 三档视图切换，并接入了天地图的搜索、地理编码、逆地理编码、驾车、公交、行政区划、静态地图等 Web 服务。

> 本项目原先基于 Cesium.js，因硬编码的第三方影像 token 与 23MB 静态资源导致「地球加载不出来、影像看不到」，现已整体替换为 MapLibre GL JS（轻量、无第三方 token 依赖）。

## 功能概览

- **三档视图切换** — 2D（墨卡托）/ 倾斜（2.5D 俯仰）/ 球体（真地球，可旋转到背面）
- **天地图底图** — 卫星影像、矢量底图、地形晕渲、地名注记，栅格底图在球体投影下同样出图
- **图层开关** — 晕渲 / 注记 / 3D 地形（栅格 DEM 驱动真实高程，**默认开启**）
- **天地图服务面板** — 搜索、路线（驾车 / 步行 / 公交）、行政区划、静态地图导出四个页签；搜索结果可一键清除，点击结果慢速飞行定位
- **城市天气** — 按城市名检索（本地列表 + 天地图在线检索 + wttr.in 兜底），展示实况 + 3 日预报；选择记录缓存在浏览器 localStorage，**最多 5 个城市**
- **台风路径** — 默认关闭；打开时调用中国气象局台风网接口，绘制路径线（按强度逐段着色）与观测点，可点选查看气压 / 风速
- **地图点击逆地理编码** — 点地图任意位置弹出地址气泡
- **自动回退** — 天地图域名白名单未配置时自动切到 Esri World Imagery，界面给出明确提示，地图不会白屏
- **URL 参数直达** — `?view=globe`、`?basemap=vector` 可直接进入指定视图，方便分享
- **全图标工具栏** — 右上角所有切换项使用 lucide-react 图标（无文字按钮）

## 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Next.js | 15.x | 应用框架（App Router） |
| React | 18.x | UI 库 |
| MapLibre GL JS | 6.x | 地图渲染引擎（2D / 3D 球体） |
| TypeScript | 5.x | 类型安全 |

## 快速开始

```bash
# 安装依赖（会自动执行 postinstall 拷贝 MapLibre worker 到 public/）
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 启动生产服务器
npm run start
```

开发服务器启动后访问 http://localhost:3000

## 配置

### 环境变量

复制 `.env.local.example` 为 `.env.local` 并填入配置：

```bash
cp .env.local.example .env.local
```

| 变量 | 说明 | 是否必须 |
|------|------|---------|
| `NEXT_PUBLIC_TIANDITU_KEY` | 天地图应用 token（浏览器端） | 否（不配则回退 Esri 影像） |

### 申请天地图 token 与配置域名白名单

1. 打开 <https://console.tianditu.gov.cn/> → 注册 → **开发者** → **创建新应用** → 申请 **浏览器端** token
2. 在应用的 **域名白名单** 里加入所有会访问本应用的域名，**否则瓦片与 Web 服务都会返回 403（`301007 域名不匹配`）**：

   | 环境 | 需要加入的域名 |
   |------|---------------|
   | 本地开发 | `127.0.0.1`、`localhost`（两个都要加，二者是不同的域名） |
   | Vercel 预览 | `*.vercel.app`（或逐个添加预览域名） |
   | Vercel 生产 | 你的生产域名，如 `jc-map.vercel.app` |

   > 天地图的白名单是**精确匹配**的：`localhost` 和 `127.0.0.1` 是两个不同的条目，只加其中一个会导致另一个访问方式被拒。本地开发建议直接访问 `http://127.0.0.1:3000`。

3. key 放在两处：
   - 本地 `.env.local`（已在 `.gitignore` 中，不会入库）
   - Vercel 项目 **Settings → Environment Variables** → `NEXT_PUBLIC_TIANDITU_KEY`

> key 是浏览器端 key，**不要提交进代码仓库**。`NEXT_PUBLIC_*` 变量会被构建期内联进前端产物，这是天地图浏览器端 token 的正常用法。

### 天地图服务接入情况

账号开通的服务与本项目的实现方式：

| 天地图服务 | 接口 | 本项目用法 |
|-----------|------|-----------|
| 瓦片服务 | `/{svc}_w/wmts` | 影像 `img` / 矢量 `vec` / 影像注记 `cia` / 矢量注记 `cva` / 地形晕渲 `ter` |
| 搜索服务 v2.0 | `/v2/search` | 「搜索」页签，普通搜索 → 地名搜索 → 地理编码三级兜底 |
| 地理编码 | `/geocoder?ds=` | 地址 → 坐标，用于搜索兜底与路线端点解析 |
| 逆地理编码 | `/geocoder?type=geocode` | 点击地图 → 地址气泡 |
| 驾车服务 | `/drive?type=search` | 「路线」页签驾车规划（**返回 XML**，已单独解析），策略可选最快 / 最短 / 避开高速 |
| 步行路线 | `/drive?type=search`（`style=3`） | 「路线」页签步行规划，与驾车共用 `/drive` |
| 公交服务 | `/transit?type=busline` | 「路线」页签公交换乘规划（⚠️ 天地图该服务目前常年 504，见下方说明） |
| 行政区划服务 | `/v2/administrative` | 「行政」页签查询并绘制轮廓（**返回 WKT**，已转 GeoJSON） |
| 静态地图服务 | `/staticimage` | 「导出」页签按当前视野生成 PNG |
| 三维地形服务 | `mapservice/swdx` | ⚠️ 仅提供 Cesium 插件接口，MapLibre 无法消费；改用 **Terrarium 栅格 DEM + `map.setTerrain()`** 实现 3D 地形 |
| 三维地名服务 | `mapservice/GetTiles` | ⚠️ 同样是 Cesium 专用接口；改用天地图 **矢量/影像注记图层 + 搜索 POI 名称** 替代 |
| 公交服务（线路详情） | `/transit?type=busline&postStr={"uuid":...}` | 暂未接入，可按需扩展 |

### 已知问题：公交服务不可用

实测天地图的公交规划接口 `/transit?type=busline` **在服务端就不可用** —— 无论传什么参数（正确的、驼峰的、故意传错的），响应都是 CloudWAF 的 `504 Gateway Time-out`（有的是等满 60 秒后返回，有的直接超时）。这是天地图服务侧的问题，不是本项目的调用方式问题。

本项目的处理：给该请求设 25 秒超时，并把 504 翻译成「天地图该服务当前不可用（服务端网关超时 504）。可稍后重试，或改用驾车 / 步行路线规划」。**驾车与步行规划实测稳定可用**（`/drive` 返回正常 XML）。

### 天地图接口的返回格式坑

| 接口 | 坑 |
|------|-----|
| `/drive` | 返回 **XML**（不是 JSON）。主折线在 `<routelatlon>`，`<distance>` 单位是 **公里**，`<duration>` 单位是 **秒**，`<simple>` 里每段的 `<streetDistance>` 才是 **米** |
| `/geocoder?ds=` | `location.lon` / `location.lat` 是**字符串**，需转 number 才能喂给 MapLibre |
| `/v2/administrative` | `boundary` 是 **WKT**（`MULTIPOLYGON(((...)))`），不是 GeoJSON |
| `/v2/search` | `poi.poiType` 是**字符串** `"101"`，不是数字 |
| `/geocoder?type=geocode` | 距离字段是 `*_distance`（文档里的 `*_distince` 是笔误）；直辖市场景下 `city` 可能为空，需用 `province` / `county` 兜底 |

接口细节见 `doc/天地图-api.md`。

> **坐标系提醒**：天地图各接口返回的经纬度是 **WGS84（CGCS2000）**，与 MapLibre 使用的坐标系一致，**不需要也不能**再做 GCJ02 ↔ WGS84 转换，否则会产生 50m~1km 的偏移。

## 天气与台风数据源

这两个模块**不走天地图**，各自使用独立的公开数据源：

| 模块 | 数据源 | 说明 |
|------|--------|------|
| 城市天气 | [open-meteo](https://open-meteo.com/) `https://api.open-meteo.com/v1/forecast` | 免 key、CORS 开放。返回 WMO 天气码，由 `lib/api/weather.ts` 映射成中文描述与图标 |
| 台风路径 | [中国气象局台风网](https://typhoon.nmc.cn/) `https://typhoon.nmc.cn/weatherservice/typhoon/jsons` | 免 key，但返回 **JSONP**，因此经 `app/api/typhoon/*` 路由代理剥离后返回纯 JSON |

**天地图域名白名单不影响这两个模块** —— 它们走的是各自的域名。

### 城市检索：本地列表 + 在线检索

本地内置列表（`lib/data/china-cities.ts`）只有 70 多个主要城市，「阳泉市」这类地级市查不到，
所以天气面板的检索是**两条腿走路**（`lib/api/city-search.ts`）：

1. **本地列表**（`searchCities`）：输入即出结果，零延迟，覆盖主要城市
2. **在线检索**（`searchCitiesOnline`）：输入停顿 550ms 后触发，按以下优先级取候选
   - **天地图行政区划搜索**（`/v2/search` queryType=1）——中文行政区划覆盖最全，
     `阳泉` / `阳泉市` / `山西省阳泉市` 都能命中并返回标准地名「阳泉市」；国外城市也能命中（`London` → 伦敦）
   - **天地图正向地理编码**（`/geocoder?ds=`）—— 行政区划搜索没命中时兜底。
     **只接受 `level` 含「行政区划」的结果**：天地图的地理编码对英文地名经常命中同名 POI
     （`London` 会命中内蒙古一个叫「London」的景点），`level` 是「兴趣点」时必须丢掉
   - **逆地理编码**（`/geocoder?type=geocode`）—— 给首选候选补上省份 / 区县
   - **wttr.in** —— 天地图完全查不到时兜底，支持全球地名

> 天地图 token 有调用频次限制（错误码 `302010`「该tk已限流」），
> 所以在线检索最多发 3 个请求，且每个失败都会静默降级到下一级数据源。

### 命名统一与结果去重

天地图返回的是行政区划全称（「北京市」「阳泉市」），本地列表用的是简称（「北京」「苏州」），
两边混在一起会让下拉列表和天气卡片出现两种风格，所以统一做了归一化：

- `normalizeCityName()` 去掉结尾的「市」：「阳泉市」→「阳泉」、「北京市」→「北京」
- `normalizeProvinceName()` 去掉省级后缀：「江苏省」→「江苏」、「广西壮族自治区」→「广西」
- `isSameCity()` 按归一化后的名称 + 省份判断两个候选是不是同一座城市

去重有两层：

- **坐标去重**：本地列表的城市中心与天地图的行政区代表点可能差好几公里，
  单纯按坐标会把「北京」和「北京市」当成两个城市，所以额外加了名称比对
- **拼音片段按音节边界匹配**：拼音音节一定以元音或 n / ng 结尾，
  所以「zhou」能命中「chang|zhou」，而「hangzhou」不会命中「c|hangzhou」
  （否则搜「hangzhou」会蹦出「常州」）

### wttr.in 为什么要走服务端代理

wttr.in 虽然返回 `Access-Control-Allow-Origin: *`，但**浏览器不能直连**：
它的响应带 `Transfer-Encoding: chunked`，这个头在 **HTTP/2 里是非法的**，
而浏览器默认用 HTTP/2 访问 https，于是连接会被上游直接掐掉：

```
net::ERR_CONNECTION_CLOSED
```

实测同一台机器上 curl（HTTP/1.1）正常返回 200，Chrome（HTTP/2）连接被关闭。
因此统一走同源代理 `app/api/wttr/route.ts` —— 服务端 Node 的 fetch（undici）默认 HTTP/1.1，没这个问题。
上游 opencage 偶发 500，代理层会自动重试一次。

另外 `lang=zh` 实测**仍然返回英文描述**（翻译只覆盖部分端点），
所以 wttr.in 的 WWO 天气码在适配层折算成 WMO 码，全应用只维护一份中文码表
（`lib/api/weather.ts` 的 `WMO_CODES`，完整 WWO 码表见
<https://www.worldweatheronline.com/feed/wwoConditionCodes.txt>）。

### 天气城市缓存

- 城市列表存在 `localStorage` 的 `jc-map:weather-cities`，**上限 5 个**，超出时淘汰最早添加的并提示
- 天气数据存在 `jc-map:weather-data`，TTL 10 分钟，切回面板不必重新请求
- 隐私模式下 `localStorage` 不可用时静默降级（功能仍可用，只是不缓存）

### 台风路径图层

- 路径线**逐段着色**：每两个相邻观测点一段，颜色取前一个观测点当时的强度等级（热带低压 → 超强台风 六档配色）
- 观测点小圆点按当时强度着色，最后一个点（当前位置）加白色描边加大
- 点击观测点弹出气泡：时间 / 气压 / 风速
- 台风列表通过 `app/api/typhoon/list` 代理，默认取当年，活跃台风排最前，其次按路径末点时间倒序
- **不动地图视角**：打开面板、点「重新查询」、点列表里的台风，都只切换画出来的路径，
  不会把用户从当前浏览的位置拽走（台风面板原本会自动 `fitBounds` 到台风路径上）

## 移动端适配

- **面板改成底部抽屉**：窄屏下面板原本在左上角占满整行（`left:8 / right:8`），
  会把右上角的图标工具栏整个盖住，用户没法切换投影 / 底图 / 面板。
  现在窄屏下面板贴底（`bottom`），工具栏始终可点；底部留 30px 给天地图版权信息
- **输入框字号 16px**：iOS Safari 对小于 16px 的输入框会在聚焦时自动放大页面
- **安全区**：`viewport-fit: cover` + `env(safe-area-inset-*)`，刘海屏 / home 指示条不再遮挡
- **关掉毛玻璃**：窄屏下 `backdrop-filter: blur()` 在中低端手机上会明显拖慢滚动与地图交互

## 天地图搜索范围（mapBound）裁剪

天地图搜索接口的 `mapBound` 必须是 `minx,miny,maxx,maxy`，且经度不能超出 `[-180, 180]`。
地图缩得很远时 `map.getBounds()` 会算出越界的经度，天地图会直接返回：

```json
{"count":0,"resultType":1,"status":{"cndesc":"mapBound 解析异常","infocode":2002}}
```

`lib/map/map-config.ts` 的 `clampMapBound()` 负责裁剪：先夹到合法经纬度区间，
再与中国境内范围（`72,3,136,54`）求交集，视野完全在境外时退回全国范围，跨 180° 经线时也退回全国范围。

## 项目结构

```
jc-map/
├── app/
│   ├── layout.tsx                # 根布局（MapLibre CSS，无导航栏）
│   ├── page.tsx                  # 主页面（图标工具栏 + 三种抽屉面板）
│   ├── globals.css               # 全局样式（深色主题）
│   └── api/
│       ├── typhoon/               # 台风接口代理（剥离 JSONP）
│       │   ├── list/route.ts
│       │   └── detail/route.ts
│       └── wttr/route.ts         # wttr.in 代理（HTTP/2 下浏览器不能直连）
├── components/map/
│   ├── map-view.tsx              # Map 实例创建、worker 注入、点击交互
│   ├── map-context.ts            # MapContext + useMap()
│   ├── toolbar.tsx               # 右上角图标工具栏
│   ├── projection-switch.tsx     # 2D / 倾斜 / 球体
│   ├── basemap-switch.tsx        # 影像 / 矢量
│   ├── layer-switch.tsx          # 晕渲 / 注记 / 3D 地形
│   ├── service-panel.tsx         # 天地图服务面板（搜索/路线/行政/导出）
│   ├── weather-panel.tsx         # 城市天气面板（检索 / 缓存 / 预报）
│   └── typhoon-panel.tsx         # 台风路径面板
├── lib/
│   ├── api/
│   │   ├── weather.ts            # open-meteo 客户端 + WMO 天气码映射
│   │   ├── wttr.ts               # wttr.in 客户端 + WWO→WMO 天气码折算
│   │   ├── city-search.ts        # 城市在线检索（天地图 → wttr.in 兜底）
│   │   └── typhoon.ts            # 台风列表 / 详情客户端
│   ├── data/china-cities.ts      # 主要城市坐标与检索
│   ├── nmc/                      # 中国气象局台风网
│   │   ├── nmc-config.ts         # 请求 URL / 超时 / 请求头
│   │   ├── typhoon-parser.ts     # JSONP + 数组格式解析
│   │   └── types.ts              # 台风类型与强度等级配色
│   ├── weather-cache.ts          # localStorage 城市列表（上限 5）与天气缓存
│   └── map/
│       ├── basemaps.ts           # 天地图 WMTS 源、Esri 回退、可用性探测
│       ├── map-config.ts         # 默认视角、投影档位常量
│       ├── layers.ts             # 业务图层（点位/路线/行政区划）GeoJSON 工具
│       ├── typhoon-layers.ts     # 台风路径图层（逐段着色）
│       ├── wkt.ts                # WKT → GeoJSON（行政区划轮廓）
│       └── tianditu/
│           ├── api.ts            # 天地图 Web 服务客户端
│           └── types.ts          # 接口类型定义
├── scripts/
│   └── copy-maplibre-assets.js   # postinstall 拷贝 MapLibre worker
├── public/maplibre/              # MapLibre worker（自动生成，gitignore）
├── doc/天地图-api.md              # 天地图 WEB 服务 API 参考资料
├── next.config.ts
├── package.json
├── tsconfig.json
└── .env.local.example
```

## MapLibre worker 处理

MapLibre v6 是 ESM-only，**瓦片解码跑在独立 worker 文件**里。打包器会重写 `import.meta.url`，导致 worker URL 解析失败 → **地图空白且控制台不报错**。

本项目沿用「打包器无关」方案：

1. `npm install` 时自动执行 `scripts/copy-maplibre-assets.js`
2. 把 `node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs` 拷贝为 `public/maplibre/maplibre-gl-worker.js`
   （改成 `.js` 是为了规避 Vercel 对 `.mjs` 的 MIME 处理差异）
3. 运行时在创建 `Map` 之前调用 `setWorkerUrl("/maplibre/maplibre-gl-worker.js")`
4. 不依赖 webpack/turbopack 配置，兼容所有打包器

找不到 worker 文件时脚本会 `process.exit(1)` —— **宁可构建失败，也不要上线一个空白地图**。

## 部署到 Vercel

1. 将代码推送到 GitHub/GitLab 仓库
2. 在 Vercel 导入项目，框架自动识别为 Next.js
3. 在 Environment Variables 里配置 `NEXT_PUBLIC_TIANDITU_KEY`
4. 部署（Vercel 构建时会自动执行 `npm install`，postinstall 脚本会拷贝 worker）

> 部署后记得回到天地图控制台，把 **Vercel 生产域名** 加进 key 的域名白名单。

## 开发说明

### 添加新图层

1. 在 `lib/map/layers.ts` 中登记 source / layer id
2. 用 `ensureGeoLayers(map)` 创建图层、`setGeoData(map, sourceId, geojson)` 写入数据
3. 在 `components/map/` 下写组件，通过 `useMap()` 拿到 `map` 实例
4. 把组件挂到 `app/page.tsx` 的 `<MapView>` 内部（children 位置）

### 图层组件模式

```tsx
"use client";
import { useEffect } from "react";
import { useMap } from "./map-context";

export function MyLayer({ data }: { data: MyData[] }) {
  const { map, ready } = useMap();

  useEffect(() => {
    if (!map || !ready) return;
    // 添加 source / layer...
  }, [map, ready, data]);

  return null;
}
```

### MapLibre SSR 注意事项

MapLibre 依赖 WebGL，只能在浏览器端初始化：

- `components/map/map-view.tsx` 通过 `next/dynamic` + `ssr: false` 引入
- `Map` 实例在 `useEffect` 中创建，卸载时 `map.remove()` 释放 WebGL 资源
- `setWorkerUrl()` 必须在 `new Map()` **之前**调用
- `map.setProjection()` 必须在 style `load` 事件之后调用
