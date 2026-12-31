import type { Map as MapLibreMap } from "maplibre-gl";

// 定位目标需要落在可见地图中心。只偏移本次定位，不改变拖动、缩放或台风重绘的视角。
export function coveredSpace(map: MapLibreMap) {
  const root = map.getContainer().parentElement;
  const card = root?.querySelector<HTMLElement>(".pn--desktop");
  const sheet = root?.querySelector<HTMLElement>(".pn-sheet, .all-menu--sheet");
  const bar = root?.querySelector<HTMLElement>(".mobile-tabbar");
  return {
    left: card ? card.offsetLeft + card.offsetWidth : 0,
    bottom: (bar?.offsetHeight ?? 0) + (sheet?.offsetHeight ?? 0),
  };
}

export function flyToPoint(map: MapLibreMap, center: [number, number], zoom: number, duration = 1200, pitch?: number) {
  const { left, bottom } = coveredSpace(map);
  map.flyTo({ center, zoom, duration, pitch, offset: [left / 2, -bottom / 2] });
}

export function fitMapBounds(map: MapLibreMap, bounds: [[number, number], [number, number]], pitch?: number, maxZoom = 14) {
  const { left, bottom } = coveredSpace(map);
  map.fitBounds(bounds, {
    padding: { top: 48, right: 48, left: left + 48, bottom: bottom + 48 },
    maxZoom,
    pitch,
    duration: 900,
  });
}
