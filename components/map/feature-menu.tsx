"use client";

/**
 * 全部功能（分组宫格）
 *
 * 底栏固定三格，业务功能全部收进这里 —— 桌面从右下「全部功能」按钮上方展开，
 * 移动从底栏向上展开（同一个组件，`variant` 决定骨架类名）。
 *
 * **为什么是宫格而不是列表**
 *
 * 入口名都是 3–5 个字（城市天气 / 台风路径 / 限飞区查询），两列足够放下，
 * 一屏能看到全部域。分组小标题承担「这是哪一类」的信息，条目本身只留
 * 图标 + 名称，不加边框和色块（规范 §3.2：靠结构与字号层级表达）。
 *
 * **规划中的条目不是按钮**
 *
 * `status: "planned"` 的条目渲染成不可交互的 `<div>` + 「规划」小标签：
 * 它们是这张表的扩展位，不是点不动的坏按钮。
 *
 * 数据来自 `panel-kinds.ts` 的 `FEATURE_GROUPS`，加功能只改那张表。
 */

import { useOverlay } from "./use-overlay";
import {
  FEATURE_COUNT,
  FEATURE_GROUPS,
  type PanelKind,
  type ServiceTab,
} from "./panel-kinds";

interface FeatureMenuProps {
  onClose: () => void;
  /** 骨架：桌面浮层 / 移动底部抽屉 */
  variant: "popover" | "sheet";
  /** 当前打开的面板（用于标出选中项） */
  activePanel: PanelKind | null;
  /** 天地图服务面板当前页签（两个入口共用同一个面板） */
  serviceTab: ServiceTab;
  /** 选中一个已实现的功能 */
  onPick: (panel: PanelKind, tab?: ServiceTab) => void;
}

export function FeatureMenu({
  variant,
  activePanel,
  serviceTab,
  onPick,
  onClose,
}: FeatureMenuProps) {
  const { ref, grip } = useOverlay(onClose, "menu", true);
  /**
   * 某一项是否正打开着
   *
   * 「地点搜索」和「行政区划」共用 services 面板，只有页签也对上才算选中 ——
   * 否则两个条目会同时高亮。
   */
  const isActive = (panel: PanelKind, tab?: ServiceTab): boolean => {
    if (activePanel !== panel) return false;
    return panel === "services" ? tab === serviceTab : true;
  };

  return (
    <div
      ref={ref}
      className={variant === "sheet" ? "all-menu all-menu--sheet" : "all-menu"}
      role="dialog"
      aria-label="全部功能"
    >
      {variant === "sheet" && <div className="pn-grab" aria-hidden {...grip}><span /></div>}
      <div className="all-head">
        <b>全部功能</b>
        <span>{FEATURE_COUNT} 项</span>
      </div>

      <div className="all-body">
        {FEATURE_GROUPS.map((group) => (
          <section className="all-group" key={group.domain}>
            <h4>{group.title}</h4>
            <div className="all-grid">
              {group.items.map((item) => {
                const Icon = item.icon;

                if (item.status !== "ready" || !item.target) {
                  return (
                    <div
                      className="all-item all-item--plan"
                      key={item.key}
                      title={`${item.label}（规划中）`}
                    >
                      <Icon size={17} aria-hidden />
                      <span className="nm">{item.label}</span>
                      <b>规划</b>
                    </div>
                  );
                }

                const { panel, tab } = item.target;

                return (
                  <button
                    key={item.key}
                    type="button"
                    className="all-item"
                    onClick={() => onPick(panel, tab)}
                    aria-pressed={isActive(panel, tab)}
                    title={item.label}
                  >
                    <Icon size={17} aria-hidden />
                    <span className="nm">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
