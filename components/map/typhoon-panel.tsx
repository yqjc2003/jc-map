"use client";

/**
 * 台风路径面板
 *
 * - 默认关闭；打开时才调用台风路径接口（中国气象局台风网）
 * - 左侧列出当年台风，活跃台风排在最前
 * - 选中一个台风后在地图上绘制其路径，点击地图上的观测点查看详情
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Popup, type MapLayerMouseEvent } from "maplibre-gl";
import { useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";
import { fetchTyphoons } from "@/lib/api/typhoon";
import { LEVEL_INFO, type TyphoonRecord } from "@/lib/nmc/types";
import {
  TYPHOON_LAYER_IDS,
  clearTyphoonData,
  ensureTyphoonLayers,
  peakLevel,
  setTyphoonData,
} from "@/lib/map/typhoon-layers";

/** 转义 HTML，避免把服务端返回的文本直接注入 DOM */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 时间格式化（ISO → 月-日 时:分） */
function formatTime(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

interface TyphoonPanelProps {
  /** 是否显示面板 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
}

export function TyphoonPanel({ open, onClose }: TyphoonPanelProps) {
  const { map, ready, registerInteractiveLayer, unregisterInteractiveLayer } =
    useMap();

  const popupRef = useRef<Popup | null>(null);
  const initialized = useRef(false);
  const requestVersion = useRef(0);
  const [records, setRecords] = useState<TyphoonRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** 当前选中的台风 */
  const selected = records.find((r) => r.id === selectedId) ?? null;

  /* ---------------- 首次打开时加载数据 ---------------- */

  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchTyphoons();
      if (version !== requestVersion.current) return;
      if (list.length === 0) {
        setRecords([]);
        setError("未获取到台风数据（中国气象局台风网可能暂时不可用）");
        return;
      }
      setRecords(list);
      // 默认选中活跃台风，没有活跃台风则选中最近的一个
      // 注意：这里只画路径，不动地图视角 —— 打开面板不应该把用户
      // 从当前浏览的位置拽走
      const active = list.find((r) => r.active);
      const target = active ?? list[0];
      setSelectedId(target.id);
    } catch (err) {
      if (version !== requestVersion.current) return;
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!map || !ready) return;
    ensureTyphoonLayers(map);
    if (open && !initialized.current) {
      initialized.current = true;
      void load();
    }
  }, [map, ready, open, load]);

  const clearResults = () => {
    popupRef.current?.remove();
    popupRef.current = null;
    requestVersion.current += 1;
    setLoading(false);
    setSelectedId(null);
    setError(null);
    if (map) clearTyphoonData(map);
  };

  /* ---------------- 绘制选中的台风路径 ---------------- */

  useEffect(() => {
    if (!map || !ready) return;
    if (!selectedId) {
      clearTyphoonData(map);
      return;
    }
    const record = records.find((r) => r.id === selectedId);
    setTyphoonData(map, record ? [record] : []);
  }, [map, ready, records, selectedId]);

  /* ---------------- 注册业务图层（点击时不再弹地址气泡） ---------------- */

  useEffect(() => {
    const layers = [TYPHOON_LAYER_IDS.points, TYPHOON_LAYER_IDS.current];

    if (map && ready) layers.forEach(registerInteractiveLayer);

    return () => {
      layers.forEach(unregisterInteractiveLayer);
    };
  }, [map, ready, registerInteractiveLayer, unregisterInteractiveLayer]);

  /* ---------------- 点击观测点看详情 ---------------- */

  useEffect(() => {
    if (!map || !ready || !open) return;

    const handleClick = (event: MapLayerMouseEvent) => {
      const feature = event.features?.[0];
      const props = feature?.properties as Record<string, unknown> | undefined;
      if (!props) return;

      const levelLabel = String(props.level ?? "");
      const time = String(props.time ?? "");
      const pressure = Number(props.pressure);
      const windSpeed = Number(props.windSpeed);

      popupRef.current?.remove();
      popupRef.current = new Popup({ closeButton: true, maxWidth: "260px" })
        .setLngLat([event.lngLat.lng, event.lngLat.lat])
        .setHTML(
          `<div class="map-popup"><strong>${escapeHtml(String(props.name ?? ""))}` +
            `${escapeHtml(levelLabel)}</strong>` +
            `<span>${escapeHtml(formatTime(time))}</span>` +
            (Number.isFinite(pressure)
              ? `<span>气压 ${escapeHtml(String(Math.round(pressure)))} hPa</span>`
              : "") +
            (Number.isFinite(windSpeed)
              ? `<span>风速 ${escapeHtml(String(Math.round(windSpeed)))} m/s</span>`
              : "") +
            `</div>`
        )
        .addTo(map);
    };

    map.on("click", TYPHOON_LAYER_IDS.points, handleClick);
    map.on("click", TYPHOON_LAYER_IDS.current, handleClick);

    return () => {
      map.off("click", TYPHOON_LAYER_IDS.points, handleClick);
      map.off("click", TYPHOON_LAYER_IDS.current, handleClick);
    };
  }, [map, ready]);

  /* ---------------- 选中台风（只切换路径，不动视角） ---------------- */

  const handleSelect = (record: TyphoonRecord) => {
    setSelectedId(record.id);
  };

  if (!open) return null;

  return (
    <PanelFrame
      label="台风路径"
      title="台风路径"
      onClose={onClose}
      actions={
        <>
        <button type="button" className="icon-btn" onClick={clearResults} disabled={!selectedId && !loading} title="清除台风路径" aria-label="清除台风路径">
          <Trash2 size={15} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => void load()}
          disabled={loading}
          title="重新查询"
          aria-label="重新查询"
        >
          {loading ? (
            <Loader2 size={15} strokeWidth={1.75} className="icon-spin" />
          ) : (
            <RefreshCw size={15} strokeWidth={1.75} />
          )}
        </button>
        </>
      }
    >
      {error && <div className="service-error">{error}</div>}

      <div className="service-panel-body">
        <section className="service-section">
          <p className="service-hint">
            数据源：中国气象局台风网。点击台风查看其路径，颜色表示强度等级。
          </p>

          {loading && records.length === 0 && (
            <div className="service-hint">正在查询台风信息…</div>
          )}

          {selected && selected.track.length > 0 && (
            <div className="typhoon-summary">
              <span>
                最强强度{" "}
                <i
                  className="typhoon-dot"
                  style={{ background: LEVEL_INFO[peakLevel(selected.track)].color }}
                  aria-hidden
                />
                {LEVEL_INFO[peakLevel(selected.track)].label}
              </span>
              <span>路径 {selected.track.length} 个观测点</span>
            </div>
          )}

          <ul className="service-list typhoon-list">
            {records.map((record) => {
              const last = record.track[record.track.length - 1];
              const level = last?.level ?? "tropical_depression";
              const info = LEVEL_INFO[level];

              return (
                <li key={record.id}>
                  <button
                    type="button"
                    className={
                      selectedId === record.id
                        ? "service-list-item active"
                        : "service-list-item"
                    }
                    onClick={() => handleSelect(record)}
                  >
                    <strong>
                      {record.number ? `${record.number} ` : ""}
                      {record.name}
                      {record.active && (
                        <span className="typhoon-badge">进行中</span>
                      )}
                    </strong>
                    <span>
                      <i
                        className="typhoon-dot"
                        style={{ background: info.color }}
                        aria-hidden
                      />
                      {info.label}
                      {last ? ` · ${formatTime(last.time)}` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </PanelFrame>
  );
}
