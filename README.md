# jc-map · 我的地图

基于 **Next.js 15 + MapLibre GL JS 6** 的地理数据可视化应用。底图使用天地图（国内访问快、EPSG:3857 栅格），叠加 OpenFreeMap 矢量道路标注，支持 **2D / 倾斜 / 3D 球体** 三档视角，并接入台风、气象预警、雷达回波、空气质量、实时航班、地震、无人机限飞区等实时数据图层。桌面与移动端各自一套布局。

## 功能

### 地图显示

- **三档视角** — 2D 墨卡托 / 倾斜 2.5D（pitch 55°）/ 3D 真地球球面
- **四种底图互斥** — 卫星影像（默认）/ 矢量地图 / 地形晕染 / Esri 影像；后三者依赖天地图 key，Esri 影像免 key 始终可用
- **道路标注** — 右上角「道路标注」行三选一：**天地图**（默认，栅格注记 `cia` / `cva`）/ **OpenFreeMap**（矢量路名 `transportation_name`）/ **关闭**（不显示任何道路标注）。矢量路名在屏幕空间渲染，**倾斜 / 旋转视角下不趴在地面、不会倒置**；天地图注记依赖天地图 key，未配置时该选项置灰并自动回落到 OpenFreeMap
- **3D 地形** — Terrarium 栅格 DEM 驱动真实高程，默认开启；**地形夸张 1 ~ 10 倍**（默认 3 倍，步长 0.1），拖动即时生效
- **底图降级** — 同一可见天地图源连续 3 次瓦片加载失败时提示并切到 Esri 影像；若当时道路标注选的是天地图注记，会同时回落到 OpenFreeMap
- **昼夜模式** — 界面跟随浏览器本地时间（06:00 / 18:00）自动切换浅色 / 深色，无手动切换控件
- **URL 参数直达** — `?view=2d|tilt|globe`、`?basemap=imagery|vector|hillshade|esri`

### 数据面板

「全部功能」按域分组，共 5 域 10 项；入口表只有一份（`components/map/panel-kinds.ts`），桌面弹层与移动端宫格共用：

**地图** — 地点搜索、行政区划 · **气象** — 台风路径、灾害预警信号、雷达回波拼图 · **航空** — 限飞区查询、实时航班态势 · **环境** — 城市天气、空气质量 AQI · **地学** — 地震目录

每个面板的数据源、接口与更新规则统一见下方[已接入数据总表](#已接入数据总表)。

### 交互与适配

- **点地图空白处** 调天地图逆地理编码弹地址气泡；点到业务图层时不弹（由 `registerInteractiveLayer` 登记）
- **定位** — 浏览器 Geolocation 一键定位并打点；桌面右下、移动端底栏中间格
- **比例尺与版权** — 左下角常驻比例尺，版权 ⓘ 点开才展开完整声明
- **桌面** — 右上角四行折叠工具栏（投影 / 底图 / 道路标注 / 3D 地形）；右下角只有「全部功能」+「定位」两枚按钮，功能入口收进按域分组的宫格
- **移动端** — 底部工具栏固定 3 格（视图 / 定位 / 全部）；「视图」抽屉放投影、底图、标注、地形与整宽滑块；面板为底部抽屉，带拖拽把手与高度切换
- **触屏** — 可点区域 ≥ 40px、输入框字号 16px、安全区适配、无毛玻璃、尊重 `prefers-reduced-motion`

## 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Next.js | 15.x（App Router） | 应用框架 |
| React | 18.x | UI |
| MapLibre GL JS | 6.x | 地图渲染（栅格 / 矢量 / 地形 / 球体） |
| TypeScript | 5.x | 类型 |
| @tabler/icons-react | 3.58.x | 图标（统一经 `lib/icons.tsx` 导出） |

## 快速开始

```bash
npm install        # postinstall 会把 MapLibre worker 拷到 public/maplibre/
npm run dev        # http://127.0.0.1:3000
npm test           # 离线回归测试（tsx --test）
npm run lint       # ESLint
npm run build      # 先 lint 再 next build
npm run start      # 生产服务器
```

辅助脚本：`npm run smoke`（检查数据接口）、`npm run check:alarm-locate`（核对预警定位结果）、`npm run check:tianditu`（检查天地图访问）。前两个默认访问 `http://127.0.0.1:4899`，用开发服务器时传 `BASE=http://127.0.0.1:3000`。

## 配置

### 环境变量

复制 `.env.local.example` 为 `.env.local`：

| 变量 | 必填 | 说明 |
|------|------|------|
| `NEXT_PUBLIC_TIANDITU_KEY` | 否 | 天地图浏览器端 token。不配则天地图底图与 Web 服务不可用，只剩 Esri 影像底图；道路标注（OpenFreeMap）不需要 key |
| `OPEN_METEO_API_KEY` | 否 | 仅服务端空气质量代理用。配置后切到 Open-Meteo 付费接口；不配则用非商业免费接口 |

`vercel.json` 已声明 build / dev / install 命令，Vercel 可直接识别 Next.js。

### 天地图 token 与白名单

1. 在[天地图云中心](https://cloudcenter.tianditu.gov.cn/center/development/myApp)创建浏览器端应用获取 token。
2. 在应用里配置 **域名白名单**（不带协议与端口），否则瓦片与 Web 服务会返回 `403 / 301007`：

   | 环境 | 需要加入的域名 |
   |------|---------------|
   | 本地开发 | `127.0.0.1`（控制台不接受 `localhost`） |
   | Vercel 预览 | 逐个添加实际使用的预览域名 |
   | 生产 | 线上实际域名（如 `jcmap.vercel.app`、`map.sxyicheng.tech`） |

3. token 写入 `.env.local` 与 Vercel 环境变量，不要提交进仓库（`NEXT_PUBLIC_*` 会被构建期内联，这是浏览器端 token 的正常用法）。

> 天地图 token 有调用频次限制（错误码 `302010 该tk已限流`）。在线城市检索最多发 3 个请求，每一步失败都静默降级到下一级数据源。

## 已接入数据总表

一张表覆盖应用内全部数据：底图 / 地形 / 道路标注、天地图 Web 服务、实时业务数据。**加数据先改这张表**，再改代码。

### A. 底图、地形与道路标注（MapLibre 直接加载）

| # | 数据 / 图层 | 上游数据源 | 接入端点 | 形态 / 级别 | 更新与缓存 | 鉴权 | 覆盖范围 |
|---|---|---|---|---|---|---|---|
| 1 | 卫星影像（默认底图） | 天地图 WMTS | `https://t{0-3}.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&…&LAYER=img&…&tk=` | 栅格 256，z0–18 | 上游持续更新，浏览器直连 | 需 `NEXT_PUBLIC_TIANDITU_KEY` + 域名白名单 | 全球 |
| 2 | 矢量地图底图 | 天地图 WMTS | `…/vec_w/wmts?LAYER=vec` | 栅格 256，z0–18 | 同上 | 同上 | 全球 |
| 3 | 地形晕渲底图 | 天地图 WMTS | `…/ter_w/wmts?LAYER=ter` | 栅格 256，z0–18 | 同上 | 同上 | 全球 |
| 4 | 影像注记 `cia`（道路标注选「天地图」时） | 天地图 WMTS | `…/cia_w/wmts?LAYER=cia` | 栅格注记 | 选「天地图」且底图不是矢量时显示（影像 / 地形 / Esri 底图） | 同上 | 全球 |
| 5 | 矢量注记 `cva`（道路标注选「天地图」时） | 天地图 WMTS | `…/cva_w/wmts?LAYER=cva` | 栅格注记 | 选「天地图」且底图为「矢量地图」时显示 | 同上 | 全球 |
| 6 | Esri World Imagery | Esri ArcGIS Online | `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` | 栅格 256，z0–19 | 免 key；无 key 时或天地图连续 3 次失败后的兜底底图 | 无 | 全球 |
| 7 | **道路标注**（矢量路名） | [OpenFreeMap](https://openfreemap.org/)（OSM 数据） | 源 `https://tiles.openfreemap.org/planet`（TileJSON）；字型 `…/fonts/{fontstack}/{range}.pbf`；sprite `…/sprites/ofm_f384/ofm` | MVT `transportation_name` → MapLibre `symbol` 图层，`minzoom 12` | 官方每周构建；浏览器直连 | 无（免 key、无限量、可商用） | 全球；中文路名覆盖取决于 OSM 本地数据 |
| 8 | 3D 地形高程 | AWS Terrain Tiles（Terrarium / Mapzen） | `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` | `raster-dem`，z≤14 → `map.setTerrain()` | 静态长期数据；夸张 1–10×（默认 3×） | 无 | 全球 |

### B. 天地图 Web 服务（浏览器直连）

| # | 数据 / 图层 | 上游数据源 | 接入端点 | 形态 | 更新与缓存 | 鉴权 | 覆盖范围 |
|---|---|---|---|---|---|---|---|
| 9 | 地点搜索（POI） | 天地图搜索 v2.0 | `https://api.tianditu.gov.cn/v2/search` | JSON，按视野裁剪 `mapBound` | 实时查询，无本地缓存 | 天地图 key | 中国（含部分境外） |
| 10 | 地理编码 | 天地图 | `…/geocoder?ds=` | JSON | 搜索三级兜底的一环 | 天地图 key | 全球 |
| 11 | 逆地理编码 | 天地图 | `…/geocoder?type=geocode` | JSON | 点击地图实时查询 | 天地图 key | 全球 |
| 12 | 行政区划 | 天地图 v2.0 | `https://api.tianditu.gov.cn/v2/administrative` | 返回 WKT → `lib/map/wkt.ts` 转 GeoJSON | 查询时获取 | 天地图 key | 中国 |

### C. 实时业务数据（同源代理 `/api/*`）

| # | 数据 / 图层 | 上游数据源 | 本项目接口 | 形态 / 呈现 | 更新与缓存 | 鉴权 | 覆盖范围 |
|---|---|---|---|---|---|---|---|
| 13 | 城市天气（实况 + 预报） | [Open-Meteo](https://open-meteo.com/) forecast | 浏览器直连 `https://api.open-meteo.com/v1/forecast` | JSON + WMO 码映射；城市天气面板 | 前端 localStorage TTL 10 分钟，最多 5 个城市 | 无 | 全球 |
| 14 | 天气兜底 | wttr.in | `/api/wttr?city=…` | JSON（WWO → WMO 折算）；天地图检索不到时兜底 | 代理 `revalidate = 60s` | 无 | 全球 |
| 15 | 台风路径 | 中国气象局台风网（JSONP） | `/api/typhoon/list?year=`、`/api/typhoon/detail?id=…` | 点 + 折线，逐段按强度着色；台风路径面板 | 代理缓存 5 分钟 | 无 | 全球热带气旋（西北太平洋为主） |
| 16 | 灾害预警信号 | 中央气象台 `nmc.cn/rest/findAlarm` | `/api/alarms` | 列表 + 分级统计；按省 / 市 / 县落到地图 | 缓存 2 分钟；失败可用 ≤30 分钟快照；前台每 2 分钟轮询 | 无 | 中国 |
| 17 | 雷达回波拼图（主） | 中央气象台全国组合反射率 | `/api/radar?provider=nmc`、`/api/radar?frame=yyyyMMddHHmm` | 图像帧校正后叠加；近 21 帧、6 分钟一帧，可回放 | 目录缓存 2 分钟（失败快照 15 分钟）；PNG 缓存 30 分钟 | 无 | 中国 |
| 18 | 雷达回波（备，手动切） | [RainViewer](https://www.rainviewer.com/api.html) | `/api/radar?provider=rainviewer` 取目录；瓦片浏览器直连 `tilecache.rainviewer.com` | 栅格瓦片 z≤7；最近 13 帧 | 免费层 10 分钟一帧；单页限 90 个新瓦片/分钟 | 无（免 key） | 全球；**仅个人 / 教育用途** |
| 19 | 空气质量 AQI | Open-Meteo Air Quality（CAMS ENSEMBLE 模型） | `/api/air-quality`、`/api/air-quality?city=…` | 城市批量或城市周边 5×5 网格（步长 0.5°）；PM2.5 / 美标 AQI / 欧标 AQI，双线性插值做面 | 缓存 10 分钟 | 无；可选 `OPEN_METEO_API_KEY` 切付费域 | 全球 |
| 20 | 实时航班态势（ADS-B） | adsb.lol（优先）→ adsb.fi（兜底） | `/api/adsb?bounds=west,south,east,north` | 点（呼号 / 机型 / 高度 / 地速 / 航向 / 应答机码）；短线表示航向 | 服务端缓存 15 秒；前台 20 秒随视野刷新；查询半径 ≤250 海里 | 无 | 全球；密度取决于爱好者接收站，稀疏区漏报 |
| 21 | 地震目录 | [USGS 实时目录](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) | `/api/earthquakes?level=2.5&period=day` | GeoJSON 点；点大小=震级，颜色=PAGER 评级 | 上游每分钟；缓存 60 秒；`level` ∈ significant/4.5/2.5/1.0/all，`period` ∈ hour/day/week/month | 无 | 全球；中国境内小震覆盖有限 |
| 22 | 无人机限飞区 | 大疆 FlySafe 地理围栏 | `/api/nfz?bounds=w,s,e,n`（或 `lon/lat/radius`） | 圆形 / 多边形 / 复合面，按 7 个等级着色；虚线框标检索范围 | 代理 `revalidate = 600s`；矩形对角线 ≤900km（上游硬限 1000km） | 无 | 中国大陆（返回按 `country === "CN"` 过滤） |

### 关于这张表的几点说明

- **A 类**由 `lib/map/basemaps.ts` 的 `buildStyle()` / `applyBasemap()` 统一管理；底图四选一互斥，道路标注三选一互斥（`RoadLabelKind = "tianditu" | "openfreemap" | "off"`，默认 `tianditu`，无天地图 key 时回落 `openfreemap`），且永远在 style 数组最后（压在所有底图之上）。
- **B 类**直接由浏览器带 key 请求天地图（`lib/map/tianditu/api.ts`）；未配 key 时这些功能不可用，但底图仍可退回 Esri、道路标注仍可用。
- **C 类**统一走 `app/api/*/route.ts` 同源代理：绕过 CORS、剥 JSONP、限流裁剪、超时、进程内缓存。代理层用 `lib/server/feed.ts` 的 `cached()` 合并并发请求并限制缓存大小；**多实例部署时各实例各自缓存**，需自行统筹共享缓存与上游配额。
- 实时面板**按需挂载**（激活才请求，关闭即释放图层与轮询）；限飞区与台风在收起面板后保留图层。
- 表中「更新与缓存」的秒 / 分钟数为当前代码里的实际值，改阈值时请同步这张表。
- 各数据源条款不同：Open-Meteo 免费层**非商用**（商用需买 key 换 `customer-api.open-meteo.com` / `customer-air-quality-api.open-meteo.com`）；OpenFreeMap 需署名 OpenFreeMap / OpenMapTiles / OSM；RainViewer 仅个人与教育；大疆限飞区数据来自 DJI FlySafe 公开查询页。发布前逐项核对署名与用量。

## 项目结构

```
jc-map/
├── app/
│   ├── layout.tsx            # 根布局、PWA 元信息、昼夜首屏脚本
│   ├── page.tsx              # 两端骨架分派、地形落地、面板 / 抽屉状态
│   ├── globals.css           # 设计令牌、昼夜两套变量、桌面 / 移动骨架
│   ├── icon.svg / apple-icon.png / favicon.ico
│   └── api/
│       ├── adsb/ air-quality/ alarms/ earthquakes/ nfz/ radar/
│       ├── typhoon/{list,detail}/  wttr/
├── components/
│   ├── theme-provider.tsx
│   └── map/
│       ├── map-view.tsx      # Map 实例、worker 注入、点击交互
│       ├── panel-kinds.ts    # 唯一的入口表：5 域 10 项
│       ├── toolbar.tsx / view-drawer.tsx / mobile-tabbar.tsx / feature-menu.tsx
│       ├── collapsible-row.tsx / projection-switch.tsx / camera.ts / use-overlay.ts
│       ├── basemap-switch.tsx / basemap-layers.tsx / layer-switch.tsx
│       ├── terrain-controller.tsx / terrain-exaggeration-slider.tsx
│       ├── panel-frame.tsx / list-row.tsx / feed-panel.tsx / use-observations.ts
│       ├── service-panel.tsx / weather-panel.tsx / typhoon-panel.tsx / nfz-panel.tsx
│       ├── flight-panel.tsx / alarm-panel.tsx / air-quality-panel.tsx / quake-panel.tsx / radar-panel.tsx
│       ├── copyright-toggle.tsx / locate-button.tsx / scale-bar.tsx / map-bottom-left.tsx
├── lib/
│   ├── icons.tsx             # 图标唯一入口（Tabler 单图标子路径 + 自绘 IconCloudSun）
│   ├── hooks/                # use-media-query、use-basemap-availability
│   ├── api/                  # weather / wttr / city-search / typhoon / nfz / air-quality / alarm-location / observations / geolocation
│   ├── server/feed.ts        # 代理层公共工具（并发合并、缓存、超时）
│   ├── data/china-cities.ts
│   ├── nmc/                  # 台风网配置、解析、类型
│   ├── nfz/types.ts
│   ├── map/
│   │   ├── basemaps.ts       # 天地图 / Esri / OpenFreeMap 源 + style 构造 + 可见性
│   │   ├── map-config.ts     # 投影档位、默认视角、mapBound 裁剪
│   │   ├── terrain.ts        # DEM 源、夸张倍率、setTerrainExaggeration()
│   │   ├── layers.ts / typhoon-layers.ts / nfz-layers.ts / flight-layers.ts
│   │   ├── radar.ts / air-grid.ts / wkt.ts
│   │   └── tianditu/{api,types}.ts
│   ├── theme/day-night.ts
│   └── weather-cache.ts
├── scripts/
│   ├── copy-maplibre-assets.js / map.test.ts / smoke-feeds.mjs
│   ├── check-alarm-locate.mjs / check-tianditu-access.mjs
└── doc/
    ├── 天地图-api.md / ui-design-spec.md / ui-prototype.html
```

## 关键实现

### 道路标注：天地图栅格注记（默认）/ OpenFreeMap 矢量路名 / 关闭

天地图 `cia` / `cva` 是 PNG 栅格注记，文字已经烤进像素，MapLibre 里无法让它"立起来"：倾斜时被透视压扁、旋转时跟着地面转。因此道路标注改用 **MVT 矢量瓦片 + MapLibre `symbol` 图层**，在屏幕空间逐帧渲染。

`lib/map/basemaps.ts` 中：

- 新增 vector source `SOURCE_IDS.openFreeMap`（TileJSON），只取 `transportation_name` 一个 source-layer，不叠它的底图要素
- style 根节点声明 `glyphs`（`https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf`）和 `sprite`，这是 symbol 文字渲染所必需
- 图层 `LAYER_IDS.roadLabels` 的参数：

| 属性 | 值 | 作用 |
|------|----|------|
| `symbol-placement` | `line` | 路名沿道路走向排布 |
| `text-rotation-alignment` | `map` | 在地图上跟随道路方向 |
| `text-pitch-alignment` | `viewport` | 倾斜时文字仍朝向屏幕，不趴在地面 |
| `text-keep-upright` | `true` | 旋转地图时文字不倒置 |
| `text-field` | `coalesce(name:zh, name:zh-Hans, name)` | 优先中文名，缺失回退 |
| `text-font` | `Noto Sans Regular` | 与 glyphs 端点对应 |
| `minzoom` | 12 | 低层级不显示，避免密密麻麻 |

- 配色随底图切换：影像底图白字深描边，矢量 / 地形底图深字白描边（`applyBasemap` 内统一处理）
- **三选一互斥**：右上角「道路标注」行与移动端「视图」抽屉的「标注」都是三个选项（天地图 / OpenFreeMap / 关闭），默认天地图。`BasemapLayers` 把当前选择（`RoadLabelKind`）交给 `applyBasemap()`：选天地图时只显示 `cia` / `cva`（矢量底图用 `cva`，其余用 `cia`）；选 OpenFreeMap 时只显示矢量路名图层；选「关闭」时两套全部隐藏，不显示任何道路标注。三套图层在整个过程中互斥，同一时间最多只有一套可见
- 失败处理：OpenFreeMap 走境外 CDN，glyph / 瓦片加载失败只写 `console.warn`，不触发"地图加载失败"遮罩，也不计入天地图瓦片失败计数
- 中文路名覆盖取决于 OSM 本地数据：缺 `name:zh` 会回退到 `name`，小城市 / 新开发区可能没有路名

> 图层可见性只在 `components/map/basemap-layers.tsx` 一处调用 `applyBasemap` 处理，底图切换和图层开关不会互相覆盖。

### 底图与注记

- 底图四选一：`img_w`（默认）/ `vec_w` / `ter_w` / Esri；`applyBasemap(map, basemap, annotation, roadLabels)` 统一改 `visibility`
- 注记永远排在 style 数组最后，压在底图与地形晕染之上
- 瓦片失败计数只统计当前可见的天地图同源瓦片（`tileFailureMonitor`），各源独立；成功会重置计数
- 未配置天地图 key 时：前三个底图按钮置灰、只剩 Esri；道路标注仍可用 OpenFreeMap，天地图注记选项置灰

### 3D 地形与夸张

- 常量集中在 `lib/map/terrain.ts`：`TERRAIN_EXAGGERATION_MIN=1 / MAX=10 / STEP=0.1 / DEFAULT=3`，`TERRAIN_APPLY_INTERVAL=90ms`
- 拖动交互两条规则：
  1. **UI 逐帧跟手，只节流地图写入**——`onChange` 每次更新受控值，`onApply` 才按 90ms 合并调用；节流放错一侧会让滑块被旧值拽回
  2. **拖动期间整行不收起**——`CollapsibleRow` 的 `pinOpen` 冻结 hover 回缩，`pointerup` 兜底恢复
- `map.setTerrain()` 每次调用会重建地形渲染管线，所以必须节流；地形关闭 / 地图未 ready 时滑块置灰

### 面板与入口

- **入口表单一来源**：`components/map/panel-kinds.ts` 的 `FEATURE_GROUPS`（地图 / 气象 / 航空 / 环境 / 地学）。加功能 = 在这张表里加一行，桌面弹层与移动宫格同时生效，布局不动
- 面板按需挂载：数据面板在激活时才渲染，关闭即释放图层和轮询
- 面板外壳 `panel-frame.tsx`：三段式头部（标题 + 操作组 + 摘要行）；`variant="card"` 桌面卡片 / `variant="sheet"` 移动抽屉，按断点条件渲染而非 CSS 隐藏
- 桌面展开 / 收起用 `matchMedia("(hover: hover)")` 区分，不用纯 CSS `:hover`（移动端 tap 会补发 mouseenter 导致闪收）

### 交互约定

- 有自己点击弹窗的图层，在打开时调用 `useMap().registerInteractiveLayer(layerId)` 登记，关闭时 `unregisterInteractiveLayer`，否则点击会同时弹逆地理编码气泡
- 定位 / 缩放尽量走 `components/map/camera.ts`，按面板 / 抽屉实际占用算可见区域
- 打开面板默认保留原视角（台风重绘、限飞区打开都不动视角；手动查询才定位到结果）

### 昼夜主题

| 环节 | 做法 |
|------|------|
| 判定 | `lib/theme/day-night.ts` 纯函数，只看 `getHours()`，不看 `prefers-color-scheme` / 服务器时间 |
| 换肤 | `<html data-theme="day\|night">` + CSS 变量，两套值只覆盖变量 |
| 首屏 | `app/layout.tsx` 内联脚本在 hydration 前写好属性，`<html suppressHydrationWarning>` |
| 到点切换 | `theme-provider.tsx` 定时器 + 回前台 / 唤醒时复核 |
| 地址栏 | 同步 `<meta name="theme-color">` |

## 开发指南

### 添加一个业务图层

1. 在 `lib/map/layers.ts` 登记 source / layer id
2. 用 `ensureGeoLayers(map)` 建图层、`setGeoData(map, sourceId, geojson)` 写入
3. 在 `components/map/` 下写组件，用 `useMap()` 拿 `map`
4. 把组件挂到 `<MapView>` 的 children 中

```tsx
"use client";
import { useEffect } from "react";
import { useMap } from "./map-context";

export function MyLayer({ data }: { data: MyData[] }) {
  const { map, ready } = useMap();
  useEffect(() => {
    if (!map || !ready) return;
    /* addSource / addLayer / setData… */
  }, [map, ready, data]);
  return null;
}
```

需要可点击时：

```tsx
const { map, ready, registerInteractiveLayer, unregisterInteractiveLayer } = useMap();
useEffect(() => {
  if (open) registerInteractiveLayer(MY_LAYER_ID);
  return () => unregisterInteractiveLayer(MY_LAYER_ID);
}, [open, registerInteractiveLayer, unregisterInteractiveLayer]);
```

新数据源需要代理时，参照 `app/api/nfz/route.ts`：服务端转发 + AbortController 超时 + 缓存 + 错误翻译成中文。`lib/server/feed.ts` 里已有并发合并、缓存上限等公共工具可复用。

### 添加一个新面板

1. 在 `components/map/panel-kinds.ts` 的 `PanelKind` 和 `FEATURE_GROUPS` 里登记
2. 新建 `components/map/xxx-panel.tsx`，用 `PanelFrame` 外壳
3. 在 `app/page.tsx` 里按 `activePanel === "xxx"` 条件挂载

### 测试

- `npm test` → `scripts/map.test.ts`（离线回归：预警定位、城市检索、瓦片失败计数、AQI 插值、底图 / 矢量路名样式断言等）
- `npx tsc --noEmit` → 类型检查
- `npm run lint`、`npm run build` → 必须全过

## 部署

1. 推送到 GitHub / GitLab，在 Vercel 导入（框架自动识别 Next.js）
2. 配环境变量：`NEXT_PUBLIC_TIANDITU_KEY`（必需，否则只有 Esri 底图），可选 `OPEN_METEO_API_KEY`
3. 部署后把生产域名加进天地图 token 白名单
4. `npm install` 会自动执行 `scripts/copy-maplibre-assets.js`

### MapLibre worker

MapLibre v6 是 ESM-only，打包器会重写 `import.meta.url` 导致 worker 解析失败 → 地图空白且控制台无报错。本项目：

1. `postinstall` 把 `node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs` 拷贝为 `public/maplibre/maplibre-gl-worker.js`
2. 创建 `Map` 之前调用 `setWorkerUrl("/maplibre/maplibre-gl-worker.js")`
3. 拷贝失败脚本直接 `process.exit(1)`，宁可构建失败也不上线空白地图
4. 需要在 style `load` 之后才能调 `map.setProjection()`

## 踩坑备忘

| 坑 | 说明 |
|----|------|
| **坐标系数** | 天地图 / OpenFreeMap / USGS 都是 WGS84（CGCS2000），与 MapLibre 一致，**不要做 GCJ02 ↔ WGS84 转换**，会引入 50m~1km 偏移 |
| **`mapBound` 越界** | 缩得很远时 `getBounds()` 会算出超出 ±180 的经度，天地图报 `2002 mapBound 解析异常`。用 `clampMapBound()` 裁剪到中国范围，跨日界线退回全国范围 |
| **wttr.in 浏览器直连失败** | 响应带 `Transfer-Encoding: chunked`（HTTP/2 非法），Chrome 直接 `ERR_CONNECTION_CLOSED`；必须走服务端代理（Node fetch 默认 HTTP/1.1）。另：`lang=zh` 实际仍返回英文，需自己折算 WMO 码 |
| **JSONP** | 台风网返回 JSONP，经 `/api/typhoon/*` 剥成纯 JSON |
| **`/v2/administrative`** | `boundary` 是 WKT 不是 GeoJSON → `lib/map/wkt.ts` 转换；`/v2/search` 的 `poiType` 是字符串 |
| **逆地理编码字段** | `location.lon/lat` 是字符串需转 number；距离字段是 `*_distance`（文档写的 `*_distince` 是笔误）；直辖市 `city` 可能为空，用 `province`/`county` 兜底 |
| **OpenFreeMap 失败** | 境外 CDN 偶发失败只 `console.warn`，不要让它触发「地图加载失败」或天地图降级 |
| **glyphs / sprite** | 用 symbol 图层必须有 `glyphs`（和 `sprite`），否则文字渲染不出来；`lib/map/layers.ts` 的 circle/line/fill 无需它们 |
| **地形 `setTerrain`** | 每次调用重建管线，拖动时必须节流（仅写地图那一侧） |

## 版权与数据声明

- 天地图：© 国家地理信息公共服务平台 天地图
- OpenFreeMap：© OpenMapTiles · Data from OpenStreetMap（OSM ODbL）
- Esri World Imagery：Tiles © Esri — Esri, Maxar, Earthstar Geographics, and the GIS User Community
- 其他各源见「数据源一览」中的链接，界面左下角 ⓘ 会随当前底图展示对应署名

界面设计规范见 [`doc/ui-design-spec.md`](doc/ui-design-spec.md)，可交互原型见 [`doc/ui-prototype.html`](doc/ui-prototype.html)，天地图接口细节见 [`doc/天地图-api.md`](doc/天地图-api.md)。

## 许可证

本项目自本次许可变更起，对版权所有者有权授权的原创内容采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)（SPDX: `LicenseRef-MITNC-1.0`）。这是源代码可用（source-available）许可证，而非 OSI 认可的开源许可证。第三方代码、依赖、数据及其版权声明仍遵循各自许可，不受本次变更影响。

此前按 Apache-2.0 发布的版本保留其原有许可与已经授予的权利。 [历史许可文本](https://github.com/yqjc2003/jc-map/blob/2124f599d72864ca9a9a086f03f2e190ed509a29/LICENSE)。
