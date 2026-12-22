/**
 * 图标总入口
 *
 * 全应用只从这里取图标，不在组件里直接 import 图标包。
 *
 * **为什么换成 Tabler Icons**
 *
 * 原来的 lucide-react 有两个硬伤：
 *
 * 1. **语义对不上** —— 台风用的是 `Tornado`（龙卷风），
 *    台风是热带气旋，两者在中国人的认知里完全不是一回事；
 *    「3D 地形」用的是 `Box`（立方体），也看不出是山体。
 * 2. **地理 / 三维类图标缺口大** —— lucide 没有「透视」「3D 球面」
 *    这类表达地图投影的图标，只能拿 Square / Diamond / Globe 凑数。
 *
 * Tabler 在这几个关键位上刚好都有对应物（详见各处的注释）：
 * `IconPerspective`（倾斜投影）、`IconCube3dSphere`（3D 球面）、
 * `IconDrone` / `IconDroneOff`（限飞区，本就是无人机地理围栏）、
 * `IconWhirl`（双涡旋，正是台风风圈符号的形态）、
 * `IconRoadSign`（路牌）、`IconSatellite`。
 *
 * 另外 Tabler 的 `package.json` 标了 `sideEffects: false`，
 * 并且提供 `@tabler/icons-react/icons/<名字>` 的单图标子路径导出，
 * 下面全部走子路径导入 —— 只打进用到的十几个图标，不会把七千多个图标拖进包。
 *
 * **统一规格**
 *
 * - 24×24 网格、2px 描边（Tabler 原生参数），全部用默认描边，不逐个微调
 * - 尺寸：工具栏与按钮 16px，面板内 14–18px，移动端 18–20px
 * - 颜色：继承 `currentColor`，由 CSS 决定
 */

import { forwardRef } from "react";
import type { IconProps, TablerIcon } from "@tabler/icons-react";

/* ===== Tabler（单图标子路径导入，保证 tree-shaking） ===== */

import IconActivity from "@tabler/icons-react/icons/IconActivity";
import IconVector from "@tabler/icons-react/icons/IconVector";
import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import IconApps from "@tabler/icons-react/icons/IconApps";
import IconArrowsVertical from "@tabler/icons-react/icons/IconArrowsVertical";
import IconChevronDown from "@tabler/icons-react/icons/IconChevronDown";
import IconChevronUp from "@tabler/icons-react/icons/IconChevronUp";
import IconCloud from "@tabler/icons-react/icons/IconCloud";
import IconCloudFilled from "@tabler/icons-react/icons/IconCloudFilled";
import IconCloudFog from "@tabler/icons-react/icons/IconCloudFog";
import IconCloudRain from "@tabler/icons-react/icons/IconCloudRain";
import IconCloudSnow from "@tabler/icons-react/icons/IconCloudSnow";
import IconCloudStorm from "@tabler/icons-react/icons/IconCloudStorm";
import IconCube3dSphere from "@tabler/icons-react/icons/IconCube3dSphere";
import IconCurrentLocation from "@tabler/icons-react/icons/IconCurrentLocation";
import IconDrone from "@tabler/icons-react/icons/IconDrone";
import IconInfoCircle from "@tabler/icons-react/icons/IconInfoCircle";
import IconLoader2 from "@tabler/icons-react/icons/IconLoader2";
import IconMap2 from "@tabler/icons-react/icons/IconMap2";
import IconMapPin from "@tabler/icons-react/icons/IconMapPin";
import IconMapSearch from "@tabler/icons-react/icons/IconMapSearch";
import IconMountain from "@tabler/icons-react/icons/IconMountain";
import IconMountainFilled from "@tabler/icons-react/icons/IconMountainFilled";
import IconPerspective from "@tabler/icons-react/icons/IconPerspective";
import IconPlane from "@tabler/icons-react/icons/IconPlane";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconRadar2 from "@tabler/icons-react/icons/IconRadar2";
import IconPlayerPlay from "@tabler/icons-react/icons/IconPlayerPlay";
import IconPlayerPause from "@tabler/icons-react/icons/IconPlayerPause";
import IconPlayerSkipBack from "@tabler/icons-react/icons/IconPlayerSkipBack";
import IconPlayerSkipForward from "@tabler/icons-react/icons/IconPlayerSkipForward";
import IconRefresh from "@tabler/icons-react/icons/IconRefresh";
import IconRoadOff from "@tabler/icons-react/icons/IconRoadOff";
import IconRoadSign from "@tabler/icons-react/icons/IconRoadSign";
import IconSatellite from "@tabler/icons-react/icons/IconSatellite";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import IconSnowflake from "@tabler/icons-react/icons/IconSnowflake";
import IconSquareDashed from "@tabler/icons-react/icons/IconSquareDashed";
import IconStack2 from "@tabler/icons-react/icons/IconStack2";
import IconSun from "@tabler/icons-react/icons/IconSun";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import IconWhirl from "@tabler/icons-react/icons/IconWhirl";
import IconWind from "@tabler/icons-react/icons/IconWind";
import IconWorld from "@tabler/icons-react/icons/IconWorld";
import IconX from "@tabler/icons-react/icons/IconX";

export {
  IconActivity,
  IconVector,
  IconAlertTriangle,
  IconApps,
  IconArrowsVertical,
  IconChevronDown,
  IconChevronUp,
  IconCloud,
  IconCloudFilled,
  IconCloudFog,
  IconCloudRain,
  IconCloudSnow,
  IconCloudStorm,
  IconCube3dSphere,
  IconCurrentLocation,
  IconDrone,
  IconInfoCircle,
  IconLoader2,
  IconMap2,
  IconMapPin,
  IconMapSearch,
  IconMountain,
  IconMountainFilled,
  IconPerspective,
  IconPlane,
  IconPlus,
  IconRadar2,
  IconPlayerPlay,
  IconPlayerPause,
  IconPlayerSkipBack,
  IconPlayerSkipForward,
  IconRefresh,
  IconRoadOff,
  IconRoadSign,
  IconSatellite,
  IconSearch,
  IconSnowflake,
  IconSquareDashed,
  IconStack2,
  IconSun,
  IconTrash,
  IconWhirl,
  IconWind,
  IconWorld,
  IconX,
};

/* ===== 图标组件的通用参数 ===== */

export type { IconProps };

/**
 * 图标组件的统一类型
 *
 * 直接用 Tabler 自己的 `TablerIcon`，不要另写一份 `ComponentType<...>`：
 * Tabler 的 size / stroke 是 `string | number`，
 * 自定义类型一旦写成 `number` 就会和它们的 propTypes 签名对不上。
 */
export type IconComponent = TablerIcon;

/* ===== 自绘图标（Tabler 里没有对应物的那一个） ===== */

/**
 * 晴间少云（sun behind cloud）
 *
 * Tabler 有 `IconSun` 和 `IconCloud`，但没有「太阳被云遮住」的合成图标，
 * 而「晴间少云」是出现频率最高的天气状态之一，值得单独一个图形。
 *
 * 做法：云的部分是 `IconCloud` 的原始路径按 0.76 等比缩放后平移到右下，
 * 太阳重新画在左上，两者不重叠。描边宽度沿用 Tabler 的 2px，
 * 因此缩放后的云看起来和 Tabler 原生图标完全同源。
 */
export const IconCloudSun = forwardRef<SVGSVGElement, IconProps>(
  function IconCloudSun(
    { size = 24, stroke = 2, color = "currentColor", className, ...rest },
    ref,
  ) {
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={["tabler-icon", "tabler-icon-cloud-sun", className]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      >
        {/* 太阳（左上） */}
        <path d="M5.8 3.2a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 0 0 0 -4.8" />
        <path d="M5.8 1v1.2M1.4 5.6h1.2M2.6 2.4l.85.85M8.2 2.4l-.85.85" />
        {/* 云（右下，IconCloud 等比缩放 0.76 后平移） */}
        <path d="M10.66 17.98C8.7 17.98 7.12 16.45 7.12 14.57C7.12 12.69 8.7 11.17 10.66 11.17C10.96 9.83 12.02 8.73 13.45 8.3C14.88 7.86 16.46 8.15 17.59 9.06C18.72 9.96 19.23 11.34 18.93 12.68h.75C21.14 12.68 22.32 13.87 22.32 15.33C22.32 16.8 21.14 17.98 19.69 17.98h-9.03" />
      </svg>
    );
  },
);
