"use client";

/**
 * 定位按钮（右下角）
 *
 * 调用浏览器 Geolocation API 拿到设备当前位置，
 * 然后把地图移到该位置并打一个标记点。
 *
 * - 定位中：按钮显示 loading 状态
 * - 定位失败：按钮上方弹出提示（权限被拒 / 超时 / 不支持）
 * - 定位成功：地图飞到当前位置，并显示当前位置标记
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import { Marker } from "maplibre-gl";
import { useMap } from "./map-context";
import { getCurrentPosition } from "@/lib/api/geolocation";

/** 定位成功后的缩放级别 */
const LOCATE_ZOOM = 15;

/** 错误提示自动消失的时间（毫秒） */
const ERROR_TIMEOUT = 5000;

export function LocateButton() {
  const { map, ready } = useMap();

  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const markerRef = useRef<Marker | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showError = useCallback((message: string) => {
    setError(message);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setError(null), ERROR_TIMEOUT);
  }, []);

  /** 清理标记点与定时器 */
  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      markerRef.current?.remove();
      markerRef.current = null;
    };
  }, []);

  const handleLocate = useCallback(async () => {
    if (!map || !ready || locating) return;

    setLocating(true);
    setError(null);

    try {
      const position = await getCurrentPosition();

      // 移除上一次的标记
      markerRef.current?.remove();

      const el = document.createElement("div");
      el.className = "map-locate-marker";

      const marker = new Marker({ element: el })
        .setLngLat([position.lng, position.lat])
        .addTo(map);
      markerRef.current = marker;

      map.flyTo({
        center: [position.lng, position.lat],
        zoom: LOCATE_ZOOM,
        duration: 1200,
      });
    } catch (err) {
      showError(err instanceof Error ? err.message : "定位失败，请稍后重试");
    } finally {
      setLocating(false);
    }
  }, [map, ready, locating, showError]);

  return (
    <div className="map-locate">
      {error && (
        <div className="map-locate-error" role="alert">
          {error}
        </div>
      )}
      <button
        type="button"
        className={locating ? "map-locate-btn busy" : "map-locate-btn"}
        onClick={() => void handleLocate()}
        disabled={!ready || locating}
        title="定位到当前位置"
        aria-label="定位到当前位置"
      >
        <LocateFixed size={18} strokeWidth={1.75} />
      </button>
    </div>
  );
}
