"use client";

/**
 * 定位按钮
 *
 * 调用浏览器 Geolocation API 拿到设备当前位置，
 * 然后把地图移到该位置并打一个标记点。
 *
 * 同一套行为，两种骨架（规范 §5.4 / §6.3）：
 * - `variant="floating"`：桌面右下角那枚 34px 图标按钮
 *   （由 app/page.tsx 的 `.map-bottom-right` 容器安排，在「全部功能」按钮下方）
 * - `variant="tab"`：移动端底栏中间那一格（图标 + 「定位」文字）
 *
 * 骨架不同，行为一样：定位中图标转圈、失败在按钮旁弹提示、成功飞过去并打点。
 * 提示用绝对定位，不挤动旁边的按钮。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { IconCurrentLocation } from "@/lib/icons";
import { Marker } from "maplibre-gl";
import { flyToPoint } from "./camera";
import { useMap } from "./map-context";
import { getCurrentPosition } from "@/lib/api/geolocation";

/** 定位成功后的缩放级别 */
const LOCATE_ZOOM = 15;

/** 错误提示自动消失的时间（毫秒） */
const ERROR_TIMEOUT = 5000;

interface LocateButtonProps {
  /** 骨架：桌面浮层按钮 / 移动底栏的一格 */
  variant?: "floating" | "tab";
}

export function LocateButton({ variant = "floating" }: LocateButtonProps) {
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

      flyToPoint(map, [position.lng, position.lat], LOCATE_ZOOM);
    } catch (err) {
      showError(err instanceof Error ? err.message : "定位失败，请稍后重试");
    } finally {
      setLocating(false);
    }
  }, [map, ready, locating, showError]);

  const alert = error ? (
    <div className="map-locate-error" role="alert">
      {error}
    </div>
  ) : null;

  if (variant === "tab") {
    return (
      <div className="locate-slot">
        {alert}
        <button
          type="button"
          onClick={() => void handleLocate()}
          disabled={!ready || locating}
          title="定位到当前位置"
          aria-label="定位到当前位置"
        >
          <IconCurrentLocation
            size={19}
            className={locating ? "is-busy" : undefined}
          />
          <span>{locating ? "定位中" : "定位"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="map-locate">
      {alert}
      <button
        type="button"
        className="ibtn"
        onClick={() => void handleLocate()}
        disabled={!ready || locating}
        title="定位到当前位置"
        aria-label="定位到当前位置"
      >
        <IconCurrentLocation size={16} className={locating ? "icon-spin" : undefined} />
      </button>
    </div>
  );
}
