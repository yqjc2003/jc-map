# JC Map - 中国地理数据融合可视化

基于 Next.js + Cesium.js 的三维地球可视化应用，融合中国范围内的温度、台风、地震等多维地理数据。

## 功能概览

- **三维地球可视化** — 基于 Cesium.js 的 WebGL 三维地球，默认聚焦中国区域
- **温度数据** — 中国 36 个主要城市的实时/历史温度，彩色圆点标注
- **台风路径** — 台风移动轨迹折线图，按强度等级着色，含观测点风速标注
- **地震记录** — 中国区域地震点位，圆点大小映射震级，外圈颜色映射深度
- **图层控制** — 可独立开关各数据图层，支持数据刷新
- **数据表格** — 每类数据提供独立详情页面，支持服务端渲染

## 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Next.js | 15.x | 应用框架（App Router） |
| React | 18.x | UI 库 |
| Cesium.js | 1.14x | 三维地球可视化引擎 |
| TypeScript | 5.x | 类型安全 |

## 快速开始

```bash
# 安装依赖（会自动执行 postinstall 拷贝 Cesium 静态资源）
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 启动生产服务器
npm run start
```

开发服务器启动后访问 http://localhost:3000

## 项目结构

```
jc-map/
├── app/                          # Next.js App Router
│   ├── layout.tsx                # 根布局（导航栏 + Cesium CSS）
│   ├── page.tsx                  # 主页面（综合可视化）
│   ├── globals.css               # 全局样式（深色主题）
│   ├── earthquake/page.tsx       # 地震数据表格页（SSR）
│   ├── temperature/page.tsx      # 温度数据表格页（SSR）
│   ├── typhoon/page.tsx           # 台风数据表格页（SSR，动态渲染）
│   └── api/                       # Next.js Route Handler（API 代理）
│       └── typhoon/
│           ├── list/route.ts      # 台风列表代理（NMC JSONP → JSON）
│           └── detail/route.ts    # 台风详情代理（NMC JSONP → JSON）
├── components/
│   ├── cesium/
│   │   ├── globe-scene.tsx        # 三维场景入口（dynamic ssr:false）
│   │   ├── cesium-viewer.tsx      # Cesium Viewer 封装
│   │   └── layers/
│   │       ├── temperature-layer.tsx   # 温度图层
│   │       ├── typhoon-layer.tsx        # 台风图层
│   │       └── earthquake-layer.tsx     # 地震图层
│   └── ui/
│       ├── control-panel.tsx      # 图层控制面板
│       ├── legend.tsx             # 颜色图例
│       └── loading.tsx            # 加载指示器
├── lib/
│   ├── cesium-context.ts          # Cesium React Context
│   ├── cesium-config.ts           # Cesium 配置常量
│   ├── types/index.ts             # TypeScript 类型定义
│   ├── utils.ts                   # 工具函数（颜色映射等）
│   ├── data/china-cities.ts       # 中国主要城市坐标
│   ├── nmc/                       # 中国气象局台风网数据层
│   │   ├── nmc-config.ts          # NMC API 端点配置
│   │   └── typhoon-parser.ts      # JSONP 剥离 + 格式转换
│   └── api/
│       ├── earthquake.ts          # 地震数据 API（USGS）
│       ├── temperature.ts         # 温度数据 API（Open-Meteo）
│       └── typhoon.ts             # 台风数据 API（NMC 真实数据）
├── scripts/
│   └── copy-cesium-assets.js     # Cesium 资源拷贝脚本
├── public/cesium/                # Cesium 静态资源（自动生成，gitignore）
├── types/
│   └── global.d.ts                # 全局类型声明
├── next.config.ts
├── package.json
├── tsconfig.json
├── vercel.json
└── .env.local.example
```

## 数据源

| 数据类型 | 数据源 | 是否需要 Key | 说明 |
|---------|--------|-------------|------|
| 地震 | USGS FDSN API | 否 | 美国地质调查局，覆盖全球含中国区域 |
| 温度 | Open-Meteo API | 否 | 免费天气 API，支持历史和实时数据 |
| 台风 | 中国气象局台风网 (typhoon.nmc.cn) | 否 | 实时+历史台风路径数据，通过 Next.js API Route 代理 |

### 台风数据架构

台风数据来自中国气象局台风网 (typhoon.nmc.cn)，该数据源无公开 REST API，但网站内部使用 JSONP 接口。本项目通过 Next.js Route Handler 代理这些接口，剥离 JSONP 包裹后返回纯 JSON。

**调用链路:**
```
前端/SSR → /api/typhoon/list → NMC list API (获取台风列表)
前端/SSR → /api/typhoon/detail?id=xxx → NMC view API (获取单台风路径)
```

**相关文件:**
- `lib/nmc/nmc-config.ts` — NMC API 端点配置
- `lib/nmc/typhoon-parser.ts` — JSONP 剥离 + 数据格式转换
- `app/api/typhoon/list/route.ts` — 台风列表代理路由
- `app/api/typhoon/detail/route.ts` — 台风详情代理路由
- `lib/api/typhoon.ts` — 数据获取层（列表 + 详情合并）

**支持查询参数:**
- `year` — 指定年份（不传则获取当前年份）
- `activeOnly` — 仅返回活跃台风

## 配置

### 环境变量

复制 `.env.local.example` 为 `.env.local` 并填入配置：

```bash
cp .env.local.example .env.local
```

| 变量 | 说明 | 是否必须 |
|------|------|---------|
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | Cesium Ion 访问令牌 | 否（用于高级地形/影像） |

> 不配置 Ion Token 时，应用使用 OpenStreetMap 作为底图，功能完全正常。

### Cesium 资源处理

本项目采用「打包器无关」方案处理 Cesium 静态资源：

1. `npm install` 时自动执行 `scripts/copy-cesium-assets.js`
2. 将 `node_modules/cesium/Build/Cesium` 拷贝到 `public/cesium`
3. 运行时在客户端设置 `window.CESIUM_BASE_URL = "/cesium"`
4. 不依赖 webpack/turbopack 配置，兼容所有打包器

## 部署到 Vercel

1. 将代码推送到 GitHub/GitLab 仓库
2. 在 Vercel 导入项目，框架自动识别为 Next.js
3. 如有 Cesium Ion Token，在 Vercel 环境变量中配置 `NEXT_PUBLIC_CESIUM_ION_TOKEN`
4. 部署即可，无需额外配置

> Vercel 构建时会自动执行 `npm install`，postinstall 脚本会拷贝 Cesium 资源。

## 开发说明

### 添加新图层

1. 在 `lib/types/index.ts` 中定义数据类型
2. 在 `lib/api/` 中创建数据获取函数
3. 在 `components/cesium/layers/` 中创建图层组件
4. 在 `app/page.tsx` 中引入并添加到图层开关

### 图层组件模式

```tsx
"use client";
import { useEffect, useRef } from "react";
import { useCesium } from "@/lib/cesium-context";

export function MyLayer({ data }: { data: MyData[] }) {
  const { viewer, Cesium } = useCesium();
  const entityIds = useRef<string[]>([]);

  useEffect(() => {
    if (!viewer || !Cesium) return;
    // 添加实体...
    return () => {
      // 清理实体...
    };
  }, [viewer, Cesium, data]);

  return null;
}
```

### Cesium SSR 注意事项

Cesium 依赖浏览器环境（`window`、`document`），不能在服务端渲染。本项目通过以下方式处理：

- `components/cesium/globe-scene.tsx` 使用 `next/dynamic` + `ssr: false`
- `components/cesium/cesium-viewer.tsx` 在 `useEffect` 中动态 `import("cesium")`
- 图层组件仅在 Viewer 加载完成后渲染
