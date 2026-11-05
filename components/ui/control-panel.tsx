"use client";

/**
 * 图层控制面板
 * 提供温度/台风/地震图层的开关切换
 * 支持在指定图层下方渲染子级扩展内容（如台风的历史数据开关）
 */

import type { ReactNode } from "react";
import type { LayerState, LayerType } from "@/lib/types";

interface ControlPanelProps {
  layers: LayerState[];
  onToggle: (type: LayerType) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** 图层下方的扩展内容（按图层类型索引） */
  layerExtras?: Partial<Record<LayerType, ReactNode>>;
}

export function ControlPanel({
  layers,
  onToggle,
  onRefresh,
  refreshing,
  layerExtras,
}: ControlPanelProps) {
  return (
    <div className="control-panel">
      <div className="control-panel-header">
        <h3>图层控制</h3>
        {onRefresh && (
          <button
            className="btn-refresh"
            onClick={onRefresh}
            disabled={refreshing}
            title="刷新数据"
          >
            {refreshing ? "…" : "↻"}
          </button>
        )}
      </div>
      <div className="control-panel-body">
        {layers.map((layer) => {
          const extra = layerExtras?.[layer.type];
          return (
            <div key={layer.type} className="layer-toggle-group">
              <label
                className={`layer-toggle ${layer.enabled ? "" : "layer-toggle-disabled"}`}
              >
                <input
                  type="checkbox"
                  checked={layer.enabled}
                  onChange={() => onToggle(layer.type)}
                />
                <span className="layer-toggle-indicator" />
                <span className="layer-toggle-label">{layer.label}</span>
              </label>
              {extra && (
                <div className="layer-toggle-extra">{extra}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
