# 我的地图 - 地理数据可视化

基于 **Next.js + MapLibre GL JS** 的地理数据可视化应用。底图使用**天地图**（国内访问快、EPSG:3857 栅格、与球面投影完全兼容），支持 **2D / 倾斜 / 球体** 三档视图切换，并接入了天地图的搜索、地理编码、逆地理编码、行政区划等 Web 服务。

> 本项目原先基于 Cesium.js，因硬编码的第三方影像 token 与 23MB 静态资源导致「地球加载不出来、影像看不到」，现已整体替换为 MapLibre GL JS（轻量、无第三方 token 依赖）。

## 功能概览

- **三档视图切换** — 2D（墨卡托）/ 倾斜（2.5D 俯仰）/ 3D（真地球球面，可旋转到背面）
- **四种底图互斥** — 卫星影像 / 矢量地图 / 地形晕染 / Esri 影像，一次只显示一种
- **图层开关** — 道路标注（OpenFreeMap 矢量路名，默认开启）/ 3D 地形（栅格 DEM 驱动真实高程，默认开启），各占一行独立开关；道路标注图层永远压在底图之上
- **地形夸张** — 紧贴在「3D 地形」开关左侧的拖动条，**1 ~ 10 倍**垂直拉伸高程，**默认 3 倍**，拖动即时生效；未开 3D 地形时自动置灰
- **天地图服务面板** — 搜索、行政区划两个页签，各占「全部功能」宫格里的一格；搜索结果可一键清除，点击结果慢速飞行定位
- **城市天气** — 按城市名检索（本地列表 + 天地图在线检索 + wttr.in 兜底），展示实况 + 3 日预报；选择记录缓存在浏览器 localStorage，**最多 5 个城市**
- **台风路径** — 默认关闭；打开时调用中国气象局台风网接口，绘制路径线（按强度逐段着色）与观测点，可点选查看气压 / 风速
- **限飞区查询** — 默认关闭；打开时调用大疆 FlySafe 地理围栏接口，按当前地图视野（或设备当前位置）检索**中国大陆**范围内的限飞区，按等级着色绘制到地图上，点击可看详情
- **实时数据图层** — 实时航班态势、灾害预警信号、雷达回波拼图、空气质量 AQI 和地震目录，支持桌面与移动端
- **全部功能入口** — 所有功能收进一个按域分组的宫格（地图 / 气象 / 航空 / 环境 / 地学），桌面右下弹层、移动端底栏抽屉；未上线的成员带「规划」标签常驻展示，加功能不动布局
- **定位按钮** — 一键定位到设备当前位置（浏览器 Geolocation），并在地图上打点；桌面在右下、紧挨「全部功能」，移动端独占底部工具栏中间一格（定位是动作，不是面板）
- **地图点击逆地理编码** — 点地图任意位置弹出地址气泡
- **比例尺** — 左下角（版权 ⓘ 上方）显示当前视野下屏幕距离对应的实际米数 / 公里数，随缩放自动换算
- **底图降级** — 同一天地图源连续 3 次瓦片加载失败时提示用户，切换到 Esri 影像；道路标注走独立的 OpenFreeMap 矢量源，不受影响。
- **URL 参数直达** — `?view=globe`、`?basemap=vector`（含 `hillshade` / `esri`）可直接进入指定视图，方便分享
- **工具栏折叠式布局** — 右上角四行（投影 / 底图 / 道路标注 / 3D 地形）各折叠成一枚图标，桌面端悬停展开、移开回缩，触摸端轻点展开、选中回缩；右下角只有「全部功能」+「定位」两枚按钮，功能入口不再随功能条数增长
- **昼夜模式** — UI 跟随**系统本地时间**自动切换白天 / 黑夜配色（06:00 / 18:00），**纯自动、界面上没有任何切换控件**
- **中国轮廓 favicon** — 站点图标采用深海水蓝背景、亮红色渐变中国地图与黑色边界（Albers 等积圆锥投影绘制），另有 `apple-touch-icon` 与多尺寸 `favicon.ico`
- **版权信息居左** — 左下角默认只显示一枚 ⓘ 圆钮（比例尺在其上方），**点开才显示完整版权声明，再点一次收起**；版权文案随当前底图自动切换

## 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Next.js | 15.x | 应用框架（App Router） |
| React | 18.x | UI 库 |
| MapLibre GL JS | 6.x | 地图渲染引擎（2D / 3D 球体） |
| TypeScript | 5.x | 类型安全 |
| Tabler Icons | 3.58.x | 全应用图标（见 [图标系统](#图标系统)） |

## 快速开始

```bash
# 安装依赖（会自动执行 postinstall 拷贝 MapLibre worker 到 public/）
npm install

# 启动开发服务器
npm run dev

# 离线回归测试
npm test

# 构建前先运行独立的 ESLint CLI，失败时停止构建
npm run build

# 启动生产服务器
npm run start
```

开发服务器启动后访问 http://127.0.0.1:3000

`npm run lint` 可单独运行。构建日志中的 `Linting is disabled` 只表示跳过 Next.js 内置的重复检查。

服务启动后可通过 `npm run check:alarm-locate` 核对真实预警中的城市中心和省会示意数量，通过 `npm run smoke` 检查数据接口。两者默认访问 `http://127.0.0.1:4899`，使用开发服务器时将环境变量 `BASE` 设为 `http://127.0.0.1:3000`。

## 配置

### 环境变量

复制 `.env.local.example` 为 `.env.local` 并填入配置：

```bash
cp .env.local.example .env.local
```

| 变量 | 说明 | 是否必须 |
|------|------|---------|
| `NEXT_PUBLIC_TIANDITU_KEY` | 天地图应用 token（浏览器端） | 否（不配则只有 Esri 影像底图） |

### 申请天地图 token 与配置域名白名单

1. 登录[天地图云中心的「我的应用」](https://cloudcenter.tianditu.gov.cn/center/development/myApp)，选择当前使用的浏览器端应用。首次配置时创建浏览器端应用获取 token。
2. 在应用的 **域名白名单** 里加入所有会访问本应用的域名，**否则瓦片与 Web 服务都会返回 403（`301007 域名不匹配`）**：

   | 环境 | 需要加入的域名 |
   |------|---------------|
   | 本地开发 | `127.0.0.1`（不带协议和端口） |
   | Vercel 预览 | 逐个添加实际使用的预览域名 |
   | Vercel 生产 | 本项目使用 `jcmap.vercel.app` 和 `map.sxyicheng.tech` |

   > 控制台不接受 `localhost`。即使两个地址都指向本机，用 `localhost` 打开页面也无法匹配 `127.0.0.1`。请在浏览器中用 IP 地址验证瓦片、搜索和地理编码。

3. key 放在两处：
   - 本地 `.env.local`（已在 `.gitignore` 中，不会入库）
   - Vercel 项目 **Settings → Environment Variables** → `NEXT_PUBLIC_TIANDITU_KEY`

> key 是浏览器端 key，**不要提交进代码仓库**。`NEXT_PUBLIC_*` 变量会被构建期内联进前端产物，这是天地图浏览器端 token 的正常用法。

### 天地图服务接入情况

账号开通的服务与本项目的实现方式：

| 天地图服务 | 接口 | 本项目用法 |
|-----------|------|-----------|
| 瓦片服务 | `/{svc}_w/wmts` | 影像 `img` / 矢量 `vec` / 影像注记 `cia` / 矢量注记 `cva` / 地形晕渲 `ter` |
| 搜索服务 v2.0 | `/v2/search` | 「地点搜索」入口，普通搜索 → 地名搜索 → 地理编码三级兜底 |
| 地理编码 | `/geocoder?ds=` | 地址 → 坐标，用于搜索兜底 |
| 逆地理编码 | `/geocoder?type=geocode` | 点击地图 → 地址气泡 |
| 驾车 / 步行 / 公交 | `/drive`、`/transit` | **不接入**：路线功能已从产品里去掉（入口、客户端、类型、图层一并下线） |
| 行政区划服务 | `/v2/administrative` | 「行政区划」入口查询并绘制轮廓（**返回 WKT**，已转 GeoJSON） |
| 三维地形服务 | `mapservice/swdx` | ⚠️ 仅提供 Cesium 插件接口，MapLibre 无法消费；改用 **Terrarium 栅格 DEM + `map.setTerrain()`** 实现 3D 地形，并用拖动条做 **1~10 倍地形夸张** |
| 三维地名服务 | `mapservice/GetTiles` | ⚠️ 同样是 Cesium 专用接口；改用天地图 **矢量/影像注记图层 + 搜索 POI 名称** 替代 |

### 天地图接口的返回格式坑

| 接口 | 坑 |
|------|-----|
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

## 实时数据图层

在「全部功能」中打开。新面板按需加载，关闭时移除对应图层，清除时暂停自动刷新。台风和限飞区沿用原有的保留逻辑，先查限飞区再打开实时航班即可叠加对照。时间统一用北京时间。

| 面板 | 同源 GET 接口 | 查询和显示规则 |
|---|---|---|
| 实时航班态势 | `/api/adsb?bounds=115,38,118,41` | 西、南、东、北，允许跨日界线。优先 adsb.lol，异常或空集尝试 adsb.fi。中心半径上限 250 海里，服务端缓存 15 秒，前台每 20 秒重新读视野。短线表示航向。接收站稀疏区域可能漏报，不用于飞行决策。 |
| 灾害预警信号 | `/api/alarms` | 中央气象台全国统计与最近最多 3000 条，2 分钟更新。仅解析当前 10 条，按省市匹配本地城市，缺市级坐标时标在省会。其余地区才查询天地图，最多并发 3 个，失败 3 次后本页停止查询。成功位置在本机缓存 30 天，失败缓存 15 分钟。无坐标保留原文。省会和行政中心仅示意。 |
| 雷达回波拼图 | `/api/radar?provider=nmc`、`/api/radar?frame=yyyyMMddHHmm` | [全国拼图](https://www.nmc.cn/publish/radar/chinaall.html)近 21 帧，文件名时间为 UTC。只代理目录内的 PNG。用 22 个城市控制点拟合 825×739 产品的投影，剔除灰度地形、图例与南海插图，再采样到墨卡托平面。弱回波可能丢失，位置有偏差，仅供区域参考。 |
| 空气质量 AQI | `/api/air-quality`、`/api/air-quality?city=BJ` | [Open-Meteo 与 CAMS ENSEMBLE](https://open-meteo.com/en/docs/air-quality-api) 模型估算。批量查询主要城市或城市周边 5×5 个点，步长 0.5°，服务端缓存 10 分钟。美国 AQI 分级并做双线性插值，缺测留空。欧洲 AQI 和 PM2.5 分列。 |
| 地震目录 | `/api/earthquakes?level=2.5&period=day` | [USGS 实时目录](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php)每分钟更新。支持 significant、4.5、2.5、1.0、all 及 hour、day、week、month。点大小表示震级，颜色表示 PAGER 影响评级，境内小震覆盖有限。 |

- 各代理按服务进程合并并发请求、限制缓存大小。预警和雷达目录请求失败时，可分别使用过期不超过 30 分钟和 15 分钟的快照，面板显示缓存提示。多实例部署需另行统筹共享缓存与上游配额。
- 境外和备用回放由用户手动选择 `/api/radar?provider=rainviewer`。浏览器直连 [RainViewer](https://www.rainviewer.com/api/weather-maps-api.html) 取历史瓦片，最高 z7。单页每分钟最多 90 个新瓦片请求，多标签或同一公网 IP 仍可能合计超额。[使用范围](https://www.rainviewer.com/api.html)限个人与教育。
- 空气质量默认使用 [Open-Meteo 非商业免费接口](https://open-meteo.com/en/pricing)。配置服务端环境变量 `OPEN_METEO_API_KEY` 可切换空气质量到付费接口，原城市天气模块保持原配置。发布前请核对各数据源授权、署名和用量。

## 限飞区查询（大疆 FlySafe）

对应 DJI 官方的「飞行安全」查询页 <https://fly-safe.dji.com/nfz/nfz-query>。

### 数据链路

```
前端面板 → /api/nfz?bounds=…  →  flysafe-api.dji.com/api/qep/geo/feedback/areas/in_rectangle
```

**必须走服务端代理**：上游只对 `https://fly-safe.dji.com` 返回 `Access-Control-Allow-Origin`，
浏览器直连会被 CORS 拦掉；服务端转发没有这个限制（与 `app/api/wttr`、`app/api/typhoon/list` 同一套路）。

### 上游的两个硬限制（代理层已兜住）

1. **检索矩形的对角线不能超过约 1000km**，超过后上游直接返回
   `{"code":1,…,"data":"search distance greater than 1000 km"}`。
   代理层把矩形按中心等比缩到 900km 对角线以内，并在响应里回一个 `truncated` 标志，
   面板据此提示「已按中心自动缩小范围」。
   （上游返回的 `data.radius` 就是矩形对角线的一半，可以用来验证这个判断。）
2. **矩形必须按「左上角 / 右下角」表达**：
   `ltlat`=北、`ltlng`=西、`rblat`=南、`rblng`=东。

### 只查中国大陆

- 请求的矩形先与大陆范围（`73,17.5,135.5,53.6`）求交集；
- 返回结果再按 `country === "CN"` 过滤一次 —— 矩形跨境时上游会把
  港澳台、日韩、蒙古、越南的记录一起带回来。

### 几何解析

上游的 `shape` 有三种，含义（从实际数据归纳）：

| shape | 含义 | 几何来源 |
|-------|------|----------|
| 0 | 圆形 | `lat` / `lng` / `radius`（米） |
| 1 | 多边形 | `polygon_points`（`[[ring]]`，ring 为 `[lng, lat]` 序列，首尾闭合） |
| 2 | 复合区 | 真实几何在 `sub_areas[]` 里，逐个子区按上面两种规则展开 |

圆形按 72 段折线换算成多边形（周长误差 < 0.05%）。

### 等级与配色

`level` 取值与 DJI 官网图例一一对应（取自其前端代码，不是猜的）：

| level | 名称 | 颜色 |
|-------|------|------|
| 0 | 警告区 | `#ffcc00` |
| 1 | 授权区 | `#1088f2` |
| 2 | 禁飞区 | `#de4329` |
| 3 | 加强警告区 | `#ee8815` |
| 7 | 管制限制区 | `#37c4db` |
| 8 | 已批准区 | `#00be00` |
| 10 | 特殊限高区 | `#377a26` |

上游返回的 `color` 字段用的是同一套色值，可以直接拿来着色。
面填充透明度按等级区分 —— 警告区动辄覆盖半个省，透明度给高了会把底图整片染色。

### 交互

- 打开面板自动按**当前地图视野**检索，地图上用虚线框标出本次实际检索的范围
- 「按当前位置」按钮：拿设备坐标，以 50km 为半径检索，并把地图飞到该位置
- 点击列表项 → 飞到该区域；点击地图上的多边形 → 弹出详情（等级 / 限高 / 有效期 / 地址）
- 命中业务图层时**不再弹地址气泡**，避免两个气泡叠在一起
  （`map-view.tsx` 里通过 `registerInteractiveLayer` 注册业务图层）

## 界面设计

UI 遵循**纸感极简（测绘图册 / Cartographic Folio）**设计系统，规范见
[`doc/ui-design-spec.md`](doc/ui-design-spec.md)，可交互原型见
[`doc/ui-prototype.html`](doc/ui-prototype.html)（浏览器直接打开，可切换桌面 / 手机、浅色 / 深色）。

四条材质规则：

1. **地图是主，UI 是图例页** —— 面板宽 352px，只在需要时出现
2. **层级靠线和字号，不靠色块** —— 除语义色（台风 / 限飞区等级、危险态）外不用彩色面
3. **近实底 + 1px 发丝线** —— 96% 不透明、无 `backdrop-filter`、无投影
4. **只留一个强调色** —— 深靛 `#1f4e8c`，仅用于主操作 / 选中态 / 焦点环

全部设计令牌集中在 `app/globals.css` 的 `:root`，昼夜两套值只覆盖变量、结构完全复用。

## 工具栏布局

工具按钮按端分工：**桌面**右上角管地图怎么显示、右下角管功能面板与定位；
**移动端**「视图」抽屉管地图怎么显示、底部工具栏管去哪儿。

### 桌面右上角：折叠式四行

| 行 | 内容 | 关系 | 默认 | 收起时显示 |
|----|------|------|------|-----------|
| 1 | 2D / 倾斜 / 3D | 互斥（投影） | 2D | 当前投影的图标 |
| 2 | 卫星影像 / 矢量地图 / 地形晕染 / Esri 影像 | 互斥（底图） | 卫星影像 | 当前底图的图标 |
| 3 | 道路标注 | 独立开关 | 开启 | 路牌图标（开着时图标着 accent 色） |
| 4 | 3D 地形 + **地形夸张拖动条** | 独立开关 | 开启 | 实心山体图标 |

每一行**收起时只留一枚 36×36 的图标按钮**，展开时本行选项从触发按钮**左侧**铺开：

- **桌面端**：鼠标移入展开，鼠标移开自动回缩成单个图标（展开状态完全由鼠标位置决定）
- **触摸端**：轻点触发按钮展开，选中某个选项后立即回缩；点到行外也会收起

第 1、2 行是互斥的，收起时显示的就是当前选中的那一项，触发按钮只作状态指示
（`aria-expanded`）。第 3、4 行是**单开关行**：触发按钮本身就是那个开关，
点一下直接开 / 关，不再展开出第二个入口（`aria-pressed`）。
第 4 行展开时，触发按钮**紧左侧**会多出一条**地形夸张拖动条**（见下）——
它是 3D 地形的附属参数，必须和开关挨在一起，挂在最左边会让人以为它是另一组控件。

> 工具栏里的「当前启用」**只用图标着 accent 色**表达，不用实底蓝块 ——
> 实底蓝在右下角「全部功能」弹层里已经表示「该入口对应的面板正在打开」，复用同一套语义会混淆。

实现见 `components/map/collapsible-row.tsx`：用 `matchMedia("(hover: hover)")`
区分桌面与触摸。不用纯 CSS `:hover` 是因为移动端浏览器在 tap 时会补发
mouseover / mouseenter，纯 CSS 方案会「展开后立刻又被 click 收掉」。

> 触摸端点单开关行时，开关的同时会把这一行的附属控件（滑块）露出来，
> 否则触摸端永远够不到滑块。

### 桌面右下角：全部功能 + 定位

只有**两枚**按钮，功能怎么长都不变：上面是「全部功能」（`IconApps`），点开是一个
自按钮上缘往上铺开的分组弹层；下面是「定位到当前位置」。版权信息在左下角，两组互不遮挡。

弹层按域分组，每组一个宫格：

| 域 | 成员 |
|----|------|
| 地图 | 地点搜索、行政区划 |
| 气象 | 台风路径、灾害预警信号、雷达回波拼图 |
| 航空 | 限飞区查询、实时航班态势 |
| 环境 | 城市天气、空气质量 AQI |
| 地学 | 地震目录 |

「地点搜索」与「行政区划」是**两个独立入口**，但共用同一个天地图服务面板的两个页签 ——
点哪个就落在哪个页签，因此 `serviceTab` 提升到 `page.tsx` 受控。
当前 10 个入口均可打开。

入口表、图标、无障碍标签、分组统一来自 `components/map/panel-kinds.ts` 一份表，
桌面弹层与移动端抽屉共用同一份数据（`feature-menu.tsx` 的两个 `variant`），
`aria-label` 与面板可见标题**逐字一致**。

> 宫格是**分发点**不是常驻面板：打开它时先收掉已开的面板，选中后面板打开、宫格自己关闭。

### 移动端：底部工具栏 + 停靠抽屉

| 规则 | 值 |
|------|----|
| 底栏高度 | 50px 操作区加底部安全区，合计至少 64px |
| 底栏格数 | **固定 3 格**：视图 / 定位 / 全部 —— 功能增长全部压在「全部」里，栏宽永不增长 |
| 抽屉位置 | 紧贴底栏上沿，随安全区调整 |
| 抽屉最大高度 | 从可见高度扣除底栏，并为地图留出至少三分之一屏和 88px 两者中的较大值 |
| 抽屉圆角 | 12px 12px 0 0 |
| 拖拽把手 | 顶部 36×4px 短横线，下拖 64px 关闭 |
| 「视图」抽屉 | 投影 / 底图用 chip 组；标注与地形各一组开关，地形夸张滑块**整宽**、紧跟 3D 地形开关下方 |
| 「全部功能」抽屉 | 与「视图」同位置同尺寸，按域的 2 列宫格；与「视图」互斥，打开一个先收另一个，也先收掉已开的面板 |
| 定位 | 独占中间一格 —— **定位是动作不是面板**，点即执行；定位中图标旋转且禁用重复点击，失败提示浮在底栏上方居中 |
| 安全区 | `env(safe-area-inset-*)`，底栏 `padding-bottom` 让开 home 指示条 |

**两端按断点条件渲染**，不是用 CSS 藏起来 —— 隐藏的按钮依然是可聚焦元素，
键盘 Tab 会停在看不见的东西上（见 `lib/hooks/use-media-query.ts`）。

### 外观

**每一行不画共同的背景框体**：行容器（`.toolbar-row`）只负责排布，
底色、边框全部由每个 `.ibtn` 各自承担（1px `--rule-2` 边 + 4px 圆角 + `--paper` 底），
因此每个图标都是独立的一块、互不粘连；各行统一贴着右边缘右对齐
（各行按钮数不同，右边缘仍然对齐成整齐的一列）。

### 图标系统

全应用 38 个图标统一从 `lib/icons.tsx` 取，组件里不直接 import 图标包。
图标库是 **Tabler Icons v3.58.0**（单图标子路径导入 + `sideEffects: false`，只打进用到的那些），
24×24 网格、**描边 2 一律不覆写**，尺寸由 CSS 决定（工具栏与图标按钮 16px，移动端 18px）。
功能 → 图标映射表见规范 §5.5.3。

`IconCloudSun`（晴间少云）是全应用唯一的自绘图标：Tabler 有 `IconSun` 和 `IconCloud`
但没有「太阳被云遮住」的合成图形，云的部分取 `IconCloud` 路径等比缩放 0.76 后平移到右下，
太阳重画在左上，描边沿用 Tabler 的 2px，因此与库内原生图标同源。

### 底图组（四选一）

| 底图 | 图层 | 说明 |
|------|------|------|
| 卫星影像 | 天地图 `img_w` | 默认档 |
| 矢量地图 | 天地图 `vec_w` | 未配置 key 时该按钮置灰 |
| 地形晕染 | 天地图 `ter_w` | 同上 |
| Esri 影像 | Esri World Imagery | 免 key 公开源，**始终可点** |

未配置天地图 key 时，前三个按钮置灰，底图组只剩 Esri 影像可选。

同一可见的天地图源连续 3 次瓦片加载失败时，页面会显示提示条，切换至 Esri 影像。道路标注走独立的 OpenFreeMap 矢量源，不随天地图降级关闭。可手动重新选择底图。地点搜索、行政区划和地理编码仍须配置天地图域名白名单。

### 图层级：道路标注永远在最上面

道路标注用 [OpenFreeMap](https://openfreemap.org/) 的 MVT 矢量瓦片（`transportation_name` 图层），
免 key、无请求次数限制、允许商用，数据来自 OSM。MapLibre `symbol` 图层在屏幕空间渲染文字：

| 属性 | 值 | 作用 |
|------|----|------|
| `symbol-placement` | `line` | 路名沿道路走向排布 |
| `text-rotation-alignment` | `map` | 在地图上跟随道路方向 |
| `text-pitch-alignment` | `viewport` | **倾斜视角下文字仍朝向屏幕，不会趴在地面上** |
| `text-keep-upright` | `true` | 旋转地图时文字不会倒过来 |

图层在 MapLibre style 数组里排在最后（`lib/map/basemaps.ts` 的 `buildStyle`），
因此「道路标注」始终压在 卫星影像 / 矢量地图 / 地形晕染 / Esri 影像 之上，
不会被地形晕染盖住。路名颜色随底图切换：影像底图白字深描边，矢量 / 地形底图深字白描边。

**天地图原始栅格注记（`cia` / `cva`）保留但未启用**：旧方案把路名烤进 PNG 瓦片，
倾斜视角下方向固定，与矢量路名叠加还会在同一条路上出现两套字。
`lib/map/basemaps.ts` 的 `LEGACY_TIANDITU_ANNOTATION` 改为 `true` 即可恢复旧行为
（同时把 `buildStyle` 里两套注记图层的初始 `visibility` 改回 `visible`）。

> 注意：OpenFreeMap 的 glyphs / 瓦片走境外 CDN，偶发失败只写控制台告警，
> 不会误报「地图加载失败」，也不触发天地图降级。中文路名覆盖取决于 OSM 本地数据
> （缺少 `name:zh` 时会回退到 `name`，小城市 / 新开发区可能没有路名）。

> 图层可见性统一由 `components/map/basemap-layers.tsx` 一处处理 ——
> 「底图切换」和「图层开关」两个组件都去 `setLayoutProperty` 同一批图层会互相覆盖。

### 地形夸张（1 ~ 10 倍）

「3D 地形」决定**开不开**地形，拖动条决定**地形有多夸张**：
倍率是垂直方向的高程放大倍数，1 倍 = DEM 原始高程，10 倍 = 同样的山拉高十倍。

| 项 | 值 | 说明 |
|----|----|------|
| 区间 | 1 ~ 10 | 下限 1 倍不做任何拉伸，上限 10 倍再高就把平原微起伏也拉成丘陵 |
| 步长 | 0.1 | 够细腻，也能精确落在默认的 3 倍上 |
| 默认 | 3 倍 | 山体轮廓一眼能看出来，又不至于把平原微起伏拉成丘陵；线性轨道上落在约 22% 处 |
| 入口 | 「3D 地形」行的展开区，紧贴开关左侧 | 「3D 地形」关着 / 地图没加载完时整条置灰 |
| 读数 | 滑块右侧 `3.0×` | 等宽数字，拖动时不会把滑块挤得左右晃 |

实现要点集中在 `lib/map/terrain.ts`（DEM source、区间常量、`setTerrainExaggeration()`），
开关与滑块共用这一份口径，避免两处各写一个 source id 而慢慢跑偏。

拖动交互有两个容易踩的点，都在 `terrain-exaggeration-slider.tsx` 里处理了：

1. **UI 逐帧跟手，只节流地图写入。**
   `map.setTerrain()` 每次调用都会**整体重建地形渲染管线**
   （销毁 FBO / 深度纹理 / 网格缓存 / RTT 瓦片再重建），单次几十到上百毫秒。
   但节流必须放在「写地图」这一侧：如果把节流加在受控 `onChange` 上，
   React 会用旧值把 thumb 拽回去，快速拖动时滑块会「一顿一顿」地挣脱手指。
   所以 `onChange` 每次都更新（读数与 thumb 立刻跟手），
   `onApply` 才按 `TERRAIN_APPLY_INTERVAL`（90ms）合并写入，松手时补最终值。
2. **拖动期间整行不收起。**
   桌面端鼠标一离开就回缩整行，拖着滑块拖到行外再松手的话滑块会当场消失。
   `CollapsibleRow` 增加 `pinOpen`：拖动开始冻结回缩，结束（含拖出窗口松手，
   靠 window 上的 `pointerup` 兜底）再放开。

倍率只影响视觉：比例尺、逆地理编码等按真实高程算的东西不受影响。

## 昼夜模式（跟随系统时间）

界面配色**跟随浏览器所在时区的本地时间**自动切换：

| 时间 | 模式 | 表现 |
|------|------|------|
| 06:00 ~ 18:00 | 白天模式 | 浅色面板 / 白底卡片 / 深色文字 / `color-scheme: light` |
| 18:00 ~ 次日 06:00 | 黑夜模式 | 原来的深色配色 |

判定规则只看 `getHours()`，**不依赖 `prefers-color-scheme`**，也不看服务器时间；
换时区 / 夏令时都自动跟随。阈值在 `lib/theme/day-night.ts` 的
`DAY_START_HOUR` / `DAY_END_HOUR` 两个常量里。

### 实现要点

| 环节 | 做法 |
|------|------|
| 判定逻辑 | `lib/theme/day-night.ts` 纯函数（`resolveTheme` / `msUntilNextSwitch`） |
| 换肤 | `<html data-theme="day\|night">` + `app/globals.css` 里的 CSS 变量覆盖，结构完全复用 |
| 首屏不闪 | `app/layout.tsx` 内联脚本在 React 水合之前就写好 `data-theme` |
| 到点自动切 | `components/theme-provider.tsx` 用定时器在下一个 06:00 / 18:00 触发，页面回前台 / 设备唤醒时也会重新核对 |
| 地图底色 | 地图背景层（瓦片未加载时的底色）跟着换：`buildStyle()` 接受底色，运行时用 `setPaintProperty` 更新 |
| 地址栏 | 运行时同步 `<meta name="theme-color">`（iOS Safari 地址栏 / 状态栏） |

界面上**不提供任何切换入口**：没有按钮、没有开关、没有徽标，
纯粹按系统时间自动适配，避免多一个无意义的控件占地方。

### 几个容易踩的坑

- **hydration 不一致**：内联脚本给 `<html>` 加了 `data-theme`，服务端渲染的 `<html>` 上没有，
  React 会报属性不一致告警。在 `<html>` 上加 `suppressHydrationWarning` 静音
  （React 不会去改这个属性，脚本写的值会保留）。
- **硬编码的颜色要抽成变量**：错误提示、台风标记、版权控件、移动端不透明底色原本写死了深色值，
  已统一抽成 `--danger-soft-bg` / `--danger-text` / `--attrib-bg` / `--panel-solid` 等，
  两套主题各给一份。
- **切换要渐变**：整屏瞬间反色很刺眼，主要表面统一走 0.45s 的背景 / 文字 / 边框渐变。

## 移动端适配（iPhone / iPad）

移动端不是「把桌面版缩小」，而是按 iOS 的操作逻辑重做了一遍。两套断点各管各的：

| 断点 | 作用范围 | 做的事 |
|------|---------|--------|
| `@media (max-width: 768px)` | 手机竖屏 | 面板变**底部抽屉**；右上折叠工具条整体收进「视图」抽屉，右下两枚按钮收进**三格**底栏 |
| `@media (pointer: coarse)` | 所有触摸设备（含 iPad 横屏） | 可点区域放大到 40px、输入框字号 16px |

### 面板外壳与头部契约

业务面板与移动端「视图」抽屉共用一套外壳
`components/map/panel-frame.tsx`，头部是**统一的三段式**（规范 §5.1）：

```
┌────────────────────────────────────────┐
│ 城市天气                    🗑  ⟳  ✕    │  ← 标题 15px/600 + 操作组
│ 3 个城市 · 数据 10 分钟前更新            │  ← 摘要行 12px/--ink-3
├────────────────────────────────────────┤  ← 1px 发丝线
│  （面板主体，可滚动）                    │
└────────────────────────────────────────┘
```

| 元素 | 规则 |
|------|------|
| 操作组顺序 | 从左至右为清除、刷新、调整高度（仅手机）、关闭 |
| 能力缺省 | 无对应能力的面板不传该按钮（天气没有清除、天地图服务没有刷新） |
| 摘要行 | 面板级上下文都收进这一行（计数、更新时间、状态），不再另设摘要卡 |
| 骨架 | `variant="card"` 桌面左上卡片 / `variant="sheet"` 移动底部抽屉，**按断点条件渲染** |

- 窄屏下面板**贴底**而不是贴左上角 —— 贴左上会占满整行，把地图整个盖住
- 顶部有**拖拽把手**，向下拖过 64px 直接关闭（iOS 上最顺手的「关掉浮层」手势）
- 抽屉初次打开时由内容决定高度，至少保留三分之一屏给地图。点标题栏箭头可在预览、半屏和最大高度之间切换。
- 键盘可用 Tab 进入工具栏选项和倍率滑块，左右方向键切换天地图页签，Esc 关闭面板或宫格。
- 收起面板后保留限飞区和台风路径，可点击地图查看详情；面板头部可清除图层

### 面板内容元素契约

业务面板的列表行、摘要行、错误条、空态、加载态全部统一（规范 §5.2 / §5.3）：

| 元素 | 规格 |
|------|------|
| 列表行 | 两行式：主标题 14px/500 + 副标题 12.5px/--ink-3；次信息行 12px，语义色点在最前；行高 44px；行间 1px 发丝线，最后一行无线 |
| 选中行 | 整行 `--accent-tint` 底 + 左侧 2px `--accent` 竖条（`::before`，不是阴影） |
| 语义色点 | 8px 实心圆，**唯一允许的彩色元素**；台风与限飞区共用 `.status-dot` |
| 状态徽标 | 11px/600 / `--accent-tint` 底 + `--accent` 字（如「进行中」） |
| 页签 | 下划线式，`role="tablist"` + `role="tab"` + `aria-selected` |
| 摘要行 | 一行 12.5px，关键数字 `<b>` 提到 `--ink`，底部 1px 发丝线 |
| 错误条 | 13px `--danger`，左侧 2px 竖条 + `--danger-tint` 底，**不用红底红框块** |
| 空态 | 13px `--ink-3`，前置 14px 短横线，文案要指出下一步动作 |
| 加载 | 按钮内旋转图标 + 文案变「查询中…」；列表级用 `.busy` 一行 |

统一列表行组件见 `components/map/list-row.tsx`。

### 地图定位与缩放

`components/map/camera.ts` 根据桌面面板宽度或移动抽屉和底栏的实际高度计算可见范围。单点定位到可见区域中央，多个搜索结果或行政区轮廓在可见区域内留出 48px 边距。打开限飞区面板时保留原视角，手动查询时定位到检索范围中心。重绘台风路径时保留原视角。

| 场景 | 动作 | 缩放 | 时长 |
|------|------|------|------|
| 搜索结果（POI） | `flyTo` | zoom 14 | 1200ms |
| 天气城市 | `flyTo` | zoom 6.5 | 1200ms |
| 限飞区单条 | `flyTo` | zoom 13 | 1200ms |
| 行政区划 | `fitBounds` | padding 48 | 900ms |
| 台风路径（重绘） | **不动视角** | — | — |
| 限飞区检索框 | `flyTo` + 画虚线框 | zoom 12 | 1200ms |
| 「按当前位置」 | `flyTo` | zoom 12 | 1200ms |

### 触摸目标与 iOS 细节

- **可点区域 ≥ 40px**（图标按钮 40×40、关闭按钮 36×36、列表行 44px 高），
  按 Apple HIG 的 44pt 下限做，兼顾 HIG 与信息密度
- **输入框字号 16px**：iOS Safari 对小于 16px 的输入框会在聚焦时自动放大整个页面
- **安全区**：`viewport-fit: cover` + `env(safe-area-inset-*)`，刘海屏 / home 指示条不再遮挡
- **全程不用毛玻璃**：新设计稿是近实底 + 发丝线，`backdrop-filter` 一处都没有 ——
  中低端手机的滚动与地图交互不再掉帧
- **禁掉下拉回弹**：`overscroll-behavior: none` 干掉页面级 pull-to-refresh，
  面板内滚动用 `overscroll-behavior: contain` 隔断，滚到底不会带着地图一起晃
- **`touch-action: manipulation`** 去掉 300ms 点击延迟，`-webkit-tap-highlight-color: transparent` 去掉点击高亮方块
- **滚动条**：桌面端做成细窄发丝条；触摸设备直接隐藏（滚动靠惯性，一条灰杠反而碍眼）
- **尊重「减弱动态效果」**：`@media (prefers-reduced-motion: reduce)` 把动画时长压到 0
- **焦点环**：`outline: 2px solid var(--accent); outline-offset: 2px`，不用 `outline: none`

### PWA / 图标

- `app/icon.svg` —— 深海水蓝背景、亮红色渐变地图与黑色边界的**中国轮廓**，Albers 等积圆锥投影（φ1=25°、φ2=47°、φ0=35°、λ0=105°）绘制，
  投影后宽高比 1.189，比墨卡托更接近方形，适合圆角方形图标
- `app/apple-icon.png` —— 180×180 不透明方图（iOS 自己加圆角遮罩，不要预先裁圆角）
- `app/favicon.ico` —— 16 / 32 / 48 三档（PNG 压缩，Vista+ 规范）
- `app/layout.tsx` 里配了 `theme-color`、`apple-mobile-web-app-capable`、`formatDetection`，
  加到主屏后是全屏的深色 Web App，没有 Safari 地址栏

### 底部抽屉与版权信息的层级

- 比例尺和版权按钮常驻地图左下角。点 ⓘ 展开当前底图和高程数据的版权信息。
- 移动端两项控件紧跟抽屉高度上移，与抽屉留出 12px 间距。桌面端为这组控件预留底部空间。

## 图标系统

全应用图标来自 **[Tabler Icons](https://tabler.io/icons) v3.58.0**（MIT，24×24 网格，2px 描边）。
原先用的 `lucide-react` 已移除 —— 它的台风图标是龙卷风（`Tornado`）、3D 地形是立方体（`Box`），
而且缺「倾斜投影」「3D 球面」这类表达地图投影的图标。

### 唯一入口：`lib/icons.tsx`

**所有组件都从 `@/lib/icons` 取图标，不要在组件里直接 import 图标包。**
将来要再换库，只改这一个文件。

```tsx
// 正确
import { IconWhirl } from "@/lib/icons";

// 错误：绕过统一入口，换库时漏改
import IconWhirl from "@tabler/icons-react/icons/IconWhirl";
```

`lib/icons.tsx` 里全部走**单图标子路径导入**：

```tsx
import IconWhirl from "@tabler/icons-react/icons/IconWhirl";
```

Tabler 的 `package.json` 标了 `sideEffects: false`，加上单图标子路径导出，
只有真正用到的几十个图标会进包，不会把七千多个全拖进来。

### 统一规格

| 项 | 值 |
|----|-----|
| 网格 / 描边 | 24×24 / **2**（Tabler 原生） |
| 颜色 | `currentColor`，由 CSS 决定 |
| 尺寸 | 工具栏与图标按钮 16px，面板标题栏 18px，移动端 18–20px |

**不要逐个覆写 `strokeWidth`。** 旧代码里 `Plus` / `X` 是 2、其余是 1.75，同屏笔画粗细不一；
现在统一用库的原生态。

### 几处语义纠错

| 位置 | 原来 | 现在 | 原因 |
|------|------|------|------|
| 台风路径 | `Tornado`（龙卷风） | `IconWhirl`（双涡旋） | 台风是热带气旋，双涡旋正是风圈符号的形态 |
| 限飞区查询 | `Plane`（飞机） | `IconDrone`（无人机） | 限飞区本就是无人机地理围栏 |
| 3D 地形 | `Box`（立方体） | `IconMountainFilled`（实心山体） | 与底图「地形晕染」的线稿 `IconMountain` 形成实 / 线对照 |
| 天气「多云」 | `CloudSun`（晴间少云） | `IconCloud` | 原来把「多云」画成了「晴间少云」，反了 |
| 天气「阴」 | `Cloud`（线稿） | `IconCloudFilled`（实心） | 实心 = 阴天 |

完整映射表见 [`doc/ui-design-spec.md` §5.5](doc/ui-design-spec.md)。

---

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
│   ├── layout.tsx                # 根布局（MapLibre CSS，无导航栏）+ viewport / PWA 元信息 + 昼夜首屏脚本
│   ├── page.tsx                  # 主页面（两端骨架分派 + 地形落地 + 面板/抽屉状态）
│   ├── globals.css               # 全局样式（纸感设计令牌 + 昼夜两套变量 + 桌面/移动骨架）
│   ├── icon.svg                  # favicon：中国轮廓（Albers 投影）
│   ├── apple-icon.png            # iOS 主屏图标 180×180
│   └── favicon.ico               # 多尺寸浏览器图标
│   └── api/
│       ├── nfz/route.ts          # 大疆限飞区代理（CORS + 1000km 限制 + 大陆裁剪）
│       ├── typhoon/               # 台风接口代理（剥离 JSONP）
│       │   ├── list/route.ts
│       │   └── detail/route.ts
│       └── wttr/route.ts         # wttr.in 代理（HTTP/2 下浏览器不能直连）
├── components/
│   ├── theme-provider.tsx         # 昼夜主题 Provider（判定 + 定时切换 + data-theme / theme-color 同步）
│   └── map/
│       ├── map-view.tsx           # Map 实例创建、worker 注入、点击交互
│       ├── map-context.ts         # MapContext + useMap()
│       ├── panel-kinds.ts         # 全应用唯一的入口表：PanelKind / FeatureGroup / FEATURE_GROUPS（5 域 10 项）
│       ├── toolbar.tsx            # 桌面右上角折叠式工具栏（投影 / 底图 / 道路标注 / 3D 地形）
│       ├── collapsible-row.tsx    # 折叠行（hover 展开 / 触摸点按展开 / 单开关行）
│       ├── projection-switch.tsx  # 投影控制器及桌面投影行
│       ├── camera.ts              # 按面板和抽屉占用空间定位单点或缩放至范围
│       ├── use-overlay.ts         # 浮层焦点、Esc、点击外部和把手拖动
│       ├── basemap-switch.tsx     # 底图四选一（卫星影像 / 矢量地图 / 地形晕染 / Esri）
│       ├── basemap-layers.tsx      # 底图 + 注记图层的可见性统一管理
│       ├── layer-switch.tsx        # 道路标注 / 3D 地形 两行独立开关 + 地形夸张拖动条
│       ├── terrain-controller.tsx  # 地形与夸张倍率落地（无 UI，两端共用一条路径）
│       ├── terrain-exaggeration-slider.tsx  # 地形夸张 1~10 倍拖动条（节流 + 跟手，inline / block 两种布局）
│       ├── service-panel.tsx      # 天地图服务面板（搜索 / 行政区划 两个页签）
│       ├── panel-frame.tsx        # 五个面板共用的外壳（三段式头部 + 桌面卡片 / 移动抽屉）
│       ├── list-row.tsx           # 统一两行式列表行（业务面板共用）
│       ├── weather-panel.tsx      # 城市天气面板（检索 / 缓存 / 预报）
│       ├── typhoon-panel.tsx      # 台风路径面板
│       ├── nfz-panel.tsx          # 限飞区查询面板
│       ├── feature-menu.tsx       # 入口宫格（按域分组；桌面 popover / 移动 sheet 共用一棵树）
│       ├── mobile-tabbar.tsx      # 移动端底部工具栏（固定 3 格：视图 / 定位 / 全部）
│       ├── view-drawer.tsx        # 移动端「视图」抽屉（投影 / 底图 / 标注 / 地形）
│       ├── copyright-toggle.tsx   # 左下角版权 ⓘ（点击展开 / 再点收起）
│       └── locate-button.tsx      # 定位按钮（variant: floating 桌面 / tab 底栏格，逻辑同一套）
├── lib/
│   ├── icons.tsx                  # 图标唯一入口（Tabler 单图标子路径导入 + 自绘 IconCloudSun）
│   ├── hooks/
│   │   ├── use-media-query.ts     # 断点 / hover 能力（按条件渲染，不用 CSS 藏可聚焦元素）
│   │   └── use-basemap-availability.ts  # 底图可用性（桌面折叠行与移动抽屉共用）
│   ├── api/
│   │   ├── weather.ts            # open-meteo 客户端 + WMO 天气码映射
│   │   ├── wttr.ts               # wttr.in 客户端 + WWO→WMO 天气码折算
│   │   ├── city-search.ts        # 城市在线检索（天地图 → wttr.in 兜底）
│   │   ├── typhoon.ts            # 台风列表 / 详情客户端
│   │   ├── nfz.ts                # 限飞区客户端（查询参数 + 响应类型）
│   │   └── geolocation.ts        # 浏览器定位封装（错误码 → 中文提示）
│   ├── data/china-cities.ts      # 主要城市坐标与检索
│   ├── nmc/                      # 中国气象局台风网
│   │   ├── nmc-config.ts         # 请求 URL / 超时 / 请求头
│   │   ├── typhoon-parser.ts     # JSONP + 数组格式解析
│   │   └── types.ts              # 台风类型与强度等级配色
│   ├── nfz/types.ts              # 限飞区类型、等级配色、区域类型中文名
│   ├── weather-cache.ts          # localStorage 城市列表（上限 5）与天气缓存
│   ├── theme/day-night.ts        # 昼夜判定纯函数（跟随系统本地时间 06:00 / 18:00）
│   └── map/
│       ├── basemaps.ts           # 天地图 WMTS 源、Esri 影像、底图 style 构造
│       ├── map-config.ts         # 默认视角、投影档位常量
│       ├── terrain.ts            # 3D 地形 DEM 源 + 夸张倍率常量 + setTerrainExaggeration()
│       ├── layers.ts             # 业务图层（点位 / 行政区划）GeoJSON 工具
│       ├── typhoon-layers.ts     # 台风路径图层（逐段着色）
│       ├── nfz-layers.ts         # 限飞区图层（几何解析 + 分级着色）
│       ├── wkt.ts                # WKT → GeoJSON（行政区划轮廓）
│       └── tianditu/
│           ├── api.ts            # 天地图 Web 服务客户端
│           └── types.ts          # 接口类型定义
├── scripts/
│   └── copy-maplibre-assets.js   # postinstall 拷贝 MapLibre worker
├── public/maplibre/              # MapLibre worker（自动生成，gitignore）
├── doc/
│   ├── 天地图-api.md              # 天地图 WEB 服务 API 参考资料
│   ├── ui-prototype.html          # UI 交互式原型（自包含单文件，浏览器直接打开）
│   └── ui-design-spec.md          # UI 设计规范（令牌 / 组件契约 / 图标映射表）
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

### 可点击的业务图层

图层如果有自己的点击交互（弹自己的气泡），要用 `useMap()` 里的
`registerInteractiveLayer(layerId)` 注册一下：

```tsx
const { map, ready, registerInteractiveLayer, unregisterInteractiveLayer } = useMap();

useEffect(() => {
  if (open) registerInteractiveLayer(MY_LAYER_ID);
  return () => unregisterInteractiveLayer(MY_LAYER_ID);
}, [open, registerInteractiveLayer, unregisterInteractiveLayer]);
```

注册过的图层被点到时，地图**不再**弹逆地理编码地址气泡 ——
否则两个气泡会叠在一起（限飞区、台风面板都踩过这个坑）。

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
