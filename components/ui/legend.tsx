"use client";

/**
 * 图例组件
 * 根据已启用的图层显示对应的颜色说明
 */

import type { LayerState } from "@/lib/types";

interface LegendProps {
  layers: LayerState[];
}

const TEMPERATURE_SCALE = [
  { color: "#1e3a8a", label: "≤ -20°C" },
  { color: "#2563eb", label: "-20~-10°C" },
  { color: "#06b6d4", label: "-10~0°C" },
  { color: "#10b981", label: "0~10°C" },
  { color: "#84cc16", label: "10~20°C" },
  { color: "#eab308", label: "20~28°C" },
  { color: "#f97316", label: "28~35°C" },
  { color: "#dc2626", label: "≥ 35°C" },
];

const EARTHQUAKE_SCALE = [
  { color: "#84cc16", label: "M < 3" },
  { color: "#eab308", label: "M 3~5" },
  { color: "#f97316", label: "M 5~6" },
  { color: "#ea580c", label: "M 6~7" },
  { color: "#dc2626", label: "M ≥ 7" },
];

const TYPHOON_SCALE = [
  { color: "#64748b", label: "热带低压" },
  { color: "#06b6d4", label: "热带风暴" },
  { color: "#10b981", label: "强热带风暴" },
  { color: "#eab308", label: "台风" },
  { color: "#f97316", label: "强台风" },
  { color: "#dc2626", label: "超强台风" },
];

export function Legend({ layers }: LegendProps) {
  const enabledLayers = layers.filter((l) => l.enabled);
  if (enabledLayers.length === 0) return null;

  return (
    <div className="legend">
      {enabledLayers.map((layer) => {
        let scale: { color: string; label: string }[] = [];
        let title = "";

        switch (layer.type) {
          case "temperature":
            scale = TEMPERATURE_SCALE;
            title = "温度 (°C)";
            break;
          case "earthquake":
            scale = EARTHQUAKE_SCALE;
            title = "震级 (M)";
            break;
          case "typhoon":
            scale = TYPHOON_SCALE;
            title = "台风等级";
            break;
        }

        return (
          <div key={layer.type} className="legend-section">
            <h4>{title}</h4>
            <div className="legend-items">
              {scale.map((item) => (
                <div key={item.label} className="legend-item">
                  <span
                    className="legend-color"
                    style={{ background: item.color }}
                  />
                  <span className="legend-label">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
