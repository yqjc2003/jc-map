"use client";

/**
 * 统一列表行（ListRow）
 *
 * 四个面板共用同一套两行式契约（规范 §5.2）：
 *
 *   ┌────────────────────────────────────────┐
 *   │ 主标题  副标题(弱化)          [状态徽标] │  ← 14px / 500
 *   │ ● 等级 · 类型 · 生效期                  │  ← 12px / --ink-3
 *   └────────────────────────────────────────┘
 *
 * 为什么要有这个组件：现状四个面板各写各的列表行 ——
 * 服务是「名称 + 地址」，天气建议是「名称 + 省/英文名」，
 * 台风是「名称 + 色点 + 徽标 + 选中态」，限飞区是「名称 + 色点 + 等级类型生效期」，
 * 行高、内边距、悬停色、选中态全都不一样。收敛成一处之后，
 * 四个面板的列表行外观由这一个文件决定。
 *
 * 行内不放按钮（删除等次级操作放面板头部或卡片右上角）。
 */

import type { CSSProperties, ReactNode } from "react";

export interface ListRowProps {
  /** 主标题（14px / 500 / --ink） */
  title: ReactNode;
  /** 副标题，跟在主标题后用空格分隔（不加分隔符） */
  sub?: ReactNode;
  /** 状态徽标，如「进行中」 */
  badge?: ReactNode;
  /** 次信息行最前面的语义色点（唯一允许的彩色元素），传颜色值 */
  dot?: string;
  /** 次信息行内容（等级 · 类型 · 生效期） */
  meta?: ReactNode;
  /** 是否为当前选中项（整行 accent-tint 底 + 左侧 2px 竖条） */
  active?: boolean;
  /** 点击回调；不传则渲染成不可点的静态行 */
  onClick?: () => void;
  /** 行标题的 title 提示 */
  hint?: string;
}

export function ListRow({
  title,
  sub,
  badge,
  dot,
  meta,
  active = false,
  onClick,
  hint,
}: ListRowProps) {
  const content = (
    <span className="row-main">
      <span className="row-title">
        {title}
        {sub ? <span className="sub">{sub}</span> : null}
        {badge ? <span className="badge">{badge}</span> : null}
      </span>
      {meta ? (
        <span className="row-meta">
          {dot ? (
            <i
              className="status-dot"
              style={{ "--c": dot } as CSSProperties}
              aria-hidden="true"
            />
          ) : null}
          {meta}
        </span>
      ) : null}
    </span>
  );

  return (
    <li>
      {onClick ? (
        <button
          type="button"
          className={active ? "row is-on" : "row"}
          onClick={onClick}
          title={hint}
          aria-current={active ? "true" : undefined}
        >
          {content}
        </button>
      ) : (
        <div className={active ? "row is-on" : "row"}>{content}</div>
      )}
    </li>
  );
}
