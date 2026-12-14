"use client";

/**
 * 台风路径面板
 *
 * - 默认关闭；打开时才调用台风路径接口（中国气象局台风网）
 * - 列出当年台风，活跃台风排在最前；选中后在地图上绘制其路径，
 *   点击地图上的观测点查看详情
 *
 * **为什么选中台风不动视角**（规范 §7.1）：
 * 台风路径是一组对象（整条轨迹 + 一串观测点），点它属于「重绘已选对象」，
 * 只换地图上的图形，不把用户从当前浏览的位置拽走 —— 路径经常跨越几个纬度，
 * 强行 fitBounds 会让用户丢失自己原来的视野参照。
 *
 * **为什么摘要并进头部**（规范 §5.1 / §2.2 第 10 条）：
 * 旧版在列表上方另起一个 `.typhoon-summary` 独立 div（带左边框），
 * 与头部摘要行说的是同一件事却占了两处。现在「数据源 / 当前选中台风的最强
 * 强度 / 路径点数」统一收进 `PanelFrame` 的 meta 一行，主体只留列表。
 *
 * 列表、空态、加载态、错误条全部走共用契约（`ListRow` / `.err` / `.empty` / `.busy`），
 * 面板自己不再拼按钮组 —— 头部的「清除 → 刷新 → 关闭」由 `PanelFrame` 统一渲染。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { IconLoader2 } from "@/lib/icons";
import { Popup, type MapLayerMouseEvent } from "maplibre-gl";
import { hitsObservation, useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";
import { ListRow } from "./list-row";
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

export interface TyphoonPanelProps {
  /** 是否显示面板 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
  /** 骨架：桌面卡片 / 移动抽屉，由 app/page.tsx 传入 */
  variant: "card" | "sheet";
}

export function TyphoonPanel({ open, onClose, variant }: TyphoonPanelProps) {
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
      popupRef.current?.remove();
      if (list.length === 0) {
        setRecords([]);
        setSelectedId(null);
        return;
      }
      setRecords(list);
      // 默认选中活跃台风，没有活跃台风则选中最近的一个
      // 注意：这里只画路径，不动地图视角 —— 打开面板不应该把用户
      // 从当前浏览的位置拽走
      const active = list.find((r) => r.active);
      const target = active ?? list[0];
      setSelectedId((prev) => list.some((r) => r.id === prev) ? prev : target.id);
    } catch {
      if (version !== requestVersion.current) return;
      setError("台风数据加载失败，请稍后刷新。");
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
    if (!map || !ready) return;

    const handleClick = (event: MapLayerMouseEvent) => {
      if (hitsObservation(event)) return;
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
            ` · ${escapeHtml(levelLabel)}</strong>` +
            `<span class="reading">${escapeHtml(formatTime(time))}</span>` +
            (Number.isFinite(pressure)
              ? `<span class="reading">气压 ${escapeHtml(String(Math.round(pressure)))} hPa</span>`
              : "") +
            (Number.isFinite(windSpeed)
              ? `<span class="reading">风速 ${escapeHtml(String(Math.round(windSpeed)))} m/s</span>`
              : "") +
            `</div>`
        )
        .addTo(map);
    };

    const layers = [TYPHOON_LAYER_IDS.points, TYPHOON_LAYER_IDS.current];
    map.on("click", layers, handleClick);
    return () => {
      map.off("click", layers, handleClick);
    };
  }, [map, ready]);

  /* ---------------- 选中台风（只切换路径，不动视角） ---------------- */

  const handleSelect = (record: TyphoonRecord) => {
    popupRef.current?.remove();
    setSelectedId(record.id);
  };

  /**
   * 头部摘要行
   *
   * 没选台风时只说数据源与用法；选中且有路径时补上「最强强度 + 路径点数」——
   * 这两条原来挤在列表上方的独立摘要条里。
   */
  const meta = (() => {
    const base = "中国气象局台风网 · 点击查看路径";
    if (!selected || selected.track.length === 0) return base;

    const info = LEVEL_INFO[peakLevel(selected.track)];
    // 与列表行标题同一写法：编号与台风名之间留空格
    const number = selected.number ? `${selected.number} ` : "";
    return `${number}${selected.name} · 峰值 ${info.label} · ${selected.track.length} 个观测点`;
  })();

  if (!open) return null;

  return (
    <PanelFrame
      title="台风路径"
      meta={meta}
      onClose={onClose}
      onClear={clearResults}
      clearDisabled={!selectedId && !loading}
      clearLabel="清除台风路径"
      onRefresh={() => void load()}
      refreshing={loading}
      refreshDisabled={!ready}
      refreshLabel="重新查询"
      variant={variant}
    >
      {error ? <p className="err" role="alert">{error}</p> : null}

      <div className="sec">
        <p className="hint">
          选择台风查看路径，点击地图上的观测点查看气压和风速。
        </p>

        {loading ? (
          <p className="busy" role="status">
            <IconLoader2 size={12} />
            正在查询台风信息…
          </p>
        ) : null}

        {/* 空态：列表真的没东西时也要说明「现在没情况，可以再刷新」，
            而不是留一片空白（规范 §2.2 第 6 条） */}
        {!loading && records.length === 0 && !error ? (
          <p className="empty" role="status">今年还没有台风记录，稍后再刷新试试。</p>
        ) : null}

        {records.length > 0 ? (
          <ul className="list">
            {records.map((record) => {
              const last = record.track[record.track.length - 1];
              const info = last && LEVEL_INFO[last.level];

              return (
                <ListRow
                  key={record.id}
                  title={`${record.number ? `${record.number} ` : ""}${record.name}`}
                  badge={record.active ? "进行中" : undefined}
                  dot={info?.color}
                  meta={last ? (
                    <span>{info.label} · <time dateTime={last.time}>{formatTime(last.time)}</time></span>
                  ) : "暂无观测点，请稍后刷新。"}
                  active={selectedId === record.id}
                  onClick={() => handleSelect(record)}
                  hint="点击查看路径"
                />
              );
            })}
          </ul>
        ) : null}
      </div>
    </PanelFrame>
  );
}
