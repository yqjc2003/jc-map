"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Popup, type GeoJSONSource, type MapLayerMouseEvent } from "maplibre-gl";
import type { Location } from "@/lib/api/observations";
import { useMap } from "./map-context";
import { flyToPoint } from "./camera";

export interface Observation extends Location {
  id: string;
  title: string;
  color: string;
  radius?: number;
  lines: string[];
  link?: string;
}

function details(point: Observation) {
  const root = document.createElement("div");
  root.className = "map-popup";
  const title = document.createElement("strong");
  title.textContent = point.title;
  root.append(title);
  for (const line of point.lines) {
    const row = document.createElement("span");
    row.textContent = line;
    root.append(row);
  }
  if (point.link?.startsWith("https://")) {
    const a = document.createElement("a");
    a.href = point.link;
    a.textContent = "查看原文";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    root.append(a);
  }
  return root;
}

/** 地图点击与面板列表共用同一份选中状态，图层中只保留绘制所需字段。 */
export function useObservations(name: string, points: Observation[], zoom: number) {
  const { map, registerInteractiveLayer, unregisterInteractiveLayer } = useMap();
  const source = "jc-" + name;
  const layer = source + "-points";
  const [selected, setSelected] = useState("");
  const index = useMemo(() => new Map(points.map(p => [p.id, p])), [points]);

  useEffect(() => {
    if (!map) return;
    map.addSource(source, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({
      id: layer, type: "circle", source, metadata: { observation: true },
      paint: {
        "circle-color": ["get", "color"],
        "circle-radius": ["get", "radius"],
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 1.3,
        "circle-opacity": 0.94,
      },
    });
    registerInteractiveLayer(layer);
    return () => {
      unregisterInteractiveLayer(layer);
      if (map.getLayer(layer)) map.removeLayer(layer);
      if (map.getSource(source)) map.removeSource(source);
    };
  }, [map, source, layer, registerInteractiveLayer, unregisterInteractiveLayer]);

  useEffect(() => {
    if (!map) return;
    const geo = map.getSource(source) as GeoJSONSource;
    void geo.setData({
      type: "FeatureCollection",
      features: points.map(p => ({
        type: "Feature", geometry: { type: "Point", coordinates: [p.lon, p.lat] },
        properties: { id: p.id, color: p.color, radius: p.radius ?? 6 },
      })),
    });
    const click = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id;
      if (id) setSelected(String(id));
    };
    map.on("click", layer, click);
    return () => { map.off("click", layer, click); };
  }, [map, points, source, layer]);

  useEffect(() => {
    if (!map) return;
    const p = index.get(selected);
    if (!p && selected) setSelected("");
    map.setPaintProperty(layer, "circle-stroke-width", ["case", ["==", ["get", "id"], selected], 3, 1.3]);
    if (!p) return;
    const next = new Popup({ maxWidth: "264px", offset: 9, focusAfterOpen: false })
      .setLngLat([p.lon, p.lat]).setDOMContent(details(p)).addTo(map);
    const dismiss = () => setSelected("");
    next.on("close", dismiss);
    return () => {
      next.off("close", dismiss);
      next.remove();
    };
  }, [map, layer, index, selected]);

  const focus = useCallback((id: string) => {
    const point = index.get(id);
    if (!map || !point) return;
    flyToPoint(map, [point.lon, point.lat], zoom);
    setSelected(id);
  }, [index, map, zoom]);
  return { selected, focus };
}
