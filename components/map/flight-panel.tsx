"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { Flight, Flights } from "@/lib/api/observations";
import { headings } from "@/lib/map/flight-layers";
import { coveredSpace } from "./camera";
import { useMap } from "./map-context";
import { FeedPanel, localTime, Results, SwitchRow, useFeed, type FeedProps } from "./feed-panel";
import { useObservations } from "./use-observations";
import { ListRow } from "./list-row";

function viewport(map: MapLibreMap) {
  const { left, bottom } = coveredSpace(map);
  const { clientWidth: w, clientHeight: h } = map.getContainer();
  const b = map.getBounds();
  let west = b.getWest(), south = b.getSouth(), east = b.getEast(), north = b.getNorth();
  // 底部抽屉可能遮住大半张地图。用露出的区域计算查询中心，避免半径刚好落在抽屉后方。
  // 球体边缘和大倾角的地平线上没有可靠的四角反投影，沿用 MapLibre 的包围框。
  if (map.getProjection().type === "mercator" && map.getPitch() < 45 && w > left && h > bottom) {
    const corners = [map.unproject([left, 0]), map.unproject([w, 0]),
      map.unproject([w, h - bottom]), map.unproject([left, h - bottom])];
    const xs = corners.map(p => p.lng), ys = corners.map(p => p.lat);
    west = Math.min(...xs);
    east = Math.max(...xs);
    north = Math.max(...ys);
    south = Math.min(...ys);
  }
  const wrap = (n: number) => ((n + 180) % 360 + 360) % 360 - 180;
  const world = east - west >= 360;
  const box = [world ? -180 : wrap(west), Math.max(-90, south),
    world ? 180 : wrap(east), Math.min(90, north)];
  return "/api/adsb?bounds=" + box.map(n => n.toFixed(6)).join(",");
}

function flightPoint(a: Flight) {
  const altitude = a.alt_baro === "ground" ? "地面" : a.alt_baro == null ? "高度未知" : a.alt_baro + " ft";
  const speed = a.gs == null ? "速度未知" : Math.round(a.gs) + " kt";
  const heading = a.track == null ? "航向未知" : Math.round(a.track) % 360 + "°";
  const emergency = a.emergency && a.emergency !== "none" ? a.emergency : "";
  return { ...a, id: a.hex, title: a.flight || a.hex.toUpperCase(), radius: 5,
    color: emergency ? "#d63b33" : a.alt_baro === "ground" ? "#687887" : "#087eae",
    lines: [altitude + " · " + speed + " · " + heading,
      [a.t, a.hex.toUpperCase(), a.squawk && "应答码 " + a.squawk].filter(Boolean).join(" · "),
      ...(emergency ? ["紧急状态 " + emergency] : [])],
    emergency,
  };
}

export function FlightPanel(props: FeedProps) {
  const { map } = useMap();
  const url = useCallback(() => viewport(map!), [map]);
  const [auto, setAuto] = useState(true);
  const [filter, setFilter] = useState("");
  const feed = useFeed<Flights>(map ? url : null, auto ? 20000 : 0);
  const { data } = feed;
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    setExpired(false);
    if (!data) return;
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, data.now + 90000 - Date.now()));
    return () => clearTimeout(timer);
  }, [data]);

  const points = useMemo(() => {
    const key = filter.trim().toLowerCase();
    return (data?.aircraft ?? []).filter(a => [a.flight, a.hex, a.t].some(s => s?.toLowerCase().includes(key)))
      .map(flightPoint).sort((a, b) => a.title.localeCompare(b.title));
  }, [data, filter]);

  const { selected, focus } = useObservations("flights", points, 9);
  useEffect(() => {
    if (!map) return;
    const id = "jc-flight-headings";
    map.addSource(id, { type: "geojson", data: headings(points, map.getZoom()) });
    map.addLayer({ id, type: "line", source: id,
      paint: { "line-width": 2.5, "line-color": "#1cb6eb" } }, "jc-flights-points");
    const update = () => { void (map.getSource(id) as GeoJSONSource).setData(headings(points, map.getZoom())); };
    map.on("zoomend", update);
    return () => {
      map.off("zoomend", update);
      if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(id)) map.removeSource(id);
    };
  }, [map, points]);

  return <FeedPanel {...props} title="实时航班态势"
    meta={data ? data.source + " · " + localTime(data.now) + " · 半径 " + data.radius + " 海里" : "ADS-B · 当前视野"}
    feed={feed}>
    <div className="sec">
      <button className="btn btn--primary" onClick={feed.refresh} disabled={feed.loading || !map}>查询当前视野</button>
      <SwitchRow label="每 20 秒更新" value={auto} onChange={setAuto} />
      <p className="hint">接收站覆盖有限，西部和海上尤其稀疏。无记录不代表没有飞机。仅供参考，请勿用于飞行决策。</p>
      {expired && data && <p className="err">快照已超过 90 秒，请刷新后查看最新位置。</p>}
      {data?.limited && <p className="hint warn">仅查询中心 250 海里，请放大地图查看局部。</p>}
      <input className="field" aria-label="筛选航班" placeholder="航班号、机型或 ICAO 地址"
        value={filter} onChange={e => setFilter(e.target.value)} />
    </div>
    {data && <div className="sec">
      <div className="sumline"><b>{points.length}</b> 架<span>气压高度 · 地速 · 航向</span></div>
      <Results items={points} empty="没有匹配记录，请移动地图或调整筛选。" render={p =>
        <ListRow key={p.id} title={p.title} sub={p.t} dot={p.color} badge={p.emergency}
          meta={p.lines[0]} active={selected === p.id} onClick={() => focus(p.id)} />} />
    </div>}
  </FeedPanel>;
}
