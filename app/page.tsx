"use client";

/**
 * 主页面 - 综合可视化
 *
 * 集成温度、台风、地震三大数据图层，
 * 提供图层开关、数据刷新、图例等交互功能。
 * 温度图层支持"点标注"和"热力图"两种显示模式。
 * 台风图层区分活跃/历史数据，默认隐藏历史台风。
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import GlobeScene from "@/components/cesium/globe-scene";
import { TemperatureLayer } from "@/components/cesium/layers/temperature-layer";
import { TemperatureHeatmapLayer } from "@/components/cesium/layers/temperature-heatmap-layer";
import { TyphoonLayer } from "@/components/cesium/layers/typhoon-layer";
import { EarthquakeLayer } from "@/components/cesium/layers/earthquake-layer";
import { ControlPanel } from "@/components/ui/control-panel";
import { Legend } from "@/components/ui/legend";
import { fetchRealtimeTemperatures } from "@/lib/api/temperature";
import { fetchTyphoons } from "@/lib/api/typhoon";
import { fetchEarthquakes } from "@/lib/api/earthquake";
import type {
  LayerState,
  LayerType,
  TemperaturePoint,
  TyphoonRecord,
  EarthquakeRecord,
} from "@/lib/types";

/** 温度显示模式 */
type TempDisplayMode = "points" | "heatmap";

const DEFAULT_LAYERS: LayerState[] = [
  { type: "temperature", enabled: true, label: "温度数据" },
  { type: "typhoon", enabled: true, label: "台风路径" },
  { type: "earthquake", enabled: true, label: "地震记录" },
];

export default function HomePage() {
  const [layers, setLayers] = useState<LayerState[]>(DEFAULT_LAYERS);
  const [tempData, setTempData] = useState<TemperaturePoint[]>([]);
  const [typhoonData, setTyphoonData] = useState<TyphoonRecord[]>([]);
  const [eqData, setEqData] = useState<EarthquakeRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tempMode, setTempMode] = useState<TempDisplayMode>("heatmap");
  const [showHistoricalTyphoons, setShowHistoricalTyphoons] = useState(false);
  const [showHistoricalEarthquakes, setShowHistoricalEarthquakes] = useState(false);

  const loadAllData = useCallback(async () => {
    const [temps, typhoons, earthquakes] = await Promise.all([
      fetchRealtimeTemperatures(),
      fetchTyphoons(),
      fetchEarthquakes({ minMagnitude: 3.0 }),
    ]);
    setTempData(temps);
    setTyphoonData(typhoons);
    setEqData(earthquakes);
  }, []);

  useEffect(() => {
    loadAllData()
      .catch(console.error)
      .finally(() => setDataLoading(false));
  }, [loadAllData]);

  const handleToggle = useCallback((type: LayerType) => {
    setLayers((prev) =>
      prev.map((l) => (l.type === type ? { ...l, enabled: !l.enabled } : l))
    );
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadAllData();
    } finally {
      setRefreshing(false);
    }
  }, [loadAllData]);

  const tempEnabled = layers.find((l) => l.type === "temperature")?.enabled;
  const typhoonEnabled = layers.find((l) => l.type === "typhoon")?.enabled;
  const eqEnabled = layers.find((l) => l.type === "earthquake")?.enabled;

  // 统计活跃/历史台风数量
  const activeTyphoonCount = useMemo(
    () => typhoonData.filter((t) => t.active).length,
    [typhoonData]
  );
  const historicalTyphoonCount = typhoonData.length - activeTyphoonCount;

  // 统计近期/历史地震数量（7 天为界）
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  const recentEqCount = useMemo(
    () =>
      eqData.filter(
        (e) => Date.now() - new Date(e.time).getTime() <= SEVEN_DAYS_MS
      ).length,
    [eqData]
  );
  const historicalEqCount = eqData.length - recentEqCount;

  return (
    <main className="page-main">
      <GlobeScene>
        {tempEnabled && tempMode === "points" && (
          <TemperatureLayer data={tempData} />
        )}
        {tempEnabled && tempMode === "heatmap" && (
          <TemperatureHeatmapLayer data={tempData} opacity={0.6} />
        )}
        {typhoonEnabled && (
          <TyphoonLayer
            data={typhoonData}
            showHistorical={showHistoricalTyphoons}
          />
        )}
        {eqEnabled && (
          <EarthquakeLayer
            data={eqData}
            showHistorical={showHistoricalEarthquakes}
          />
        )}
      </GlobeScene>

      <ControlPanel
        layers={layers}
        onToggle={handleToggle}
        onRefresh={handleRefresh}
        refreshing={refreshing}
        layerExtras={
          {
            ...(typhoonEnabled && {
              typhoon: (
                <label className="layer-sub-toggle">
                  <input
                    type="checkbox"
                    checked={showHistoricalTyphoons}
                    onChange={(e) =>
                      setShowHistoricalTyphoons(e.target.checked)
                    }
                  />
                  <span>显示历史台风</span>
                  {historicalTyphoonCount > 0 && (
                    <span className="layer-sub-count">
                      ({historicalTyphoonCount})
                    </span>
                  )}
                </label>
              ),
            }),
            ...(eqEnabled && {
              earthquake: (
                <label className="layer-sub-toggle">
                  <input
                    type="checkbox"
                    checked={showHistoricalEarthquakes}
                    onChange={(e) =>
                      setShowHistoricalEarthquakes(e.target.checked)
                    }
                  />
                  <span>显示历史地震</span>
                  {historicalEqCount > 0 && (
                    <span className="layer-sub-count">
                      ({historicalEqCount})
                    </span>
                  )}
                </label>
              ),
            }),
          }
        }
      />

      {/* 温度显示模式切换 */}
      {tempEnabled && (
        <div className="temp-mode-switch">
          <button
            className={`temp-mode-btn ${tempMode === "heatmap" ? "active" : ""}`}
            onClick={() => setTempMode("heatmap")}
          >
            热力图
          </button>
          <button
            className={`temp-mode-btn ${tempMode === "points" ? "active" : ""}`}
            onClick={() => setTempMode("points")}
          >
            点标注
          </button>
        </div>
      )}

      <Legend layers={layers} />

      {dataLoading && (
        <div className="data-loading">
          正在加载温度、台风、地震数据…
        </div>
      )}

      {!dataLoading && (
        <div className="data-loading" style={{ opacity: 0.7 }}>
          温度 {tempData.length} 城市 | 台风 活跃 {activeTyphoonCount}
          {showHistoricalTyphoons && ` / 历史 ${historicalTyphoonCount}`} |
          地震 近期 {recentEqCount}
          {showHistoricalEarthquakes && ` / 历史 ${historicalEqCount}`}
        </div>
      )}
    </main>
  );
}
