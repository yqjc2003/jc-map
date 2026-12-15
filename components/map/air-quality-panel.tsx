"use client";

import { useEffect, useMemo, useState } from "react";
import { CHINA_CITIES } from "@/lib/data/china-cities";
import { airColor, airBands, gridSize, gridStep, type AirReport } from "@/lib/api/air-quality";
import { airGrid } from "@/lib/map/air-grid";
import { fitMapBounds } from "./camera";
import { useMap } from "./map-context";
import { FeedPanel, localTime, OverviewButton, Results, SwitchRow, useFeed, type FeedProps } from "./feed-panel";
import { useObservations } from "./use-observations";
import { ListRow } from "./list-row";

const cityGroups = [...new Set(CHINA_CITIES.map(c => c.province))]
  .sort((a, b) => a.localeCompare(b, "zh-CN"))
  .map(province => ({
    province,
    cities: CHINA_CITIES.filter(c => c.province === province).sort((a, b) => a.name.localeCompare(b.name, "zh-CN")),
  }));

export function AirQualityPanel(props: FeedProps) {
  const { map } = useMap();
  const [city, setCity] = useState("");
  const [heat, setHeat] = useState(true);
  const feed = useFeed<AirReport>("/api/air-quality" + (city ? "?city=" + city : ""), 600000);
  const { data } = feed;
  const points = useMemo(() => (data?.samples ?? []).map(s => ({
    ...s, title: s.name, color: airColor(s.us), radius: data?.center ? 4 : 6,
    lines: ["AQI (US) " + (s.us ?? "—") + " · AQI (EU) " + (s.eu ?? "—"),
      "PM2.5 " + (s.pm ?? "—") + " μg/m³ · " + localTime(s.time, true)],
  })).sort((a, b) => (b.us ?? -1) - (a.us ?? -1)), [data]);
  const { selected, focus } = useObservations("air", points, 9);
  useEffect(() => {
    if (!map || !city) return;
    const c = CHINA_CITIES.find(c => c.id === city)!;
    const r = gridStep * (gridSize - 1) / 2;
    fitMapBounds(map, [[c.lon-r, c.lat-r], [c.lon+r, c.lat+r]]);
  }, [map, city]);

  useEffect(() => {
    if (!map || !data?.center || !heat) return;
    const id = "jc-air-grid";
    map.addSource(id, { type: "geojson", data: airGrid(data.samples) });
    map.addLayer({ id, type: "fill", source: id,
      paint: { "fill-opacity": ["get", "opacity"], "fill-color": ["get", "color"], "fill-antialias": false } }, "jc-air-points");
    return () => {
      if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(id)) map.removeSource(id);
    };
  }, [map, heat, data]);

  return <FeedPanel {...props} feed={feed} title="空气质量 AQI"
    meta={data ? localTime(data.fetched) + " 获取 · " + points.length + (city ? " 个网格点" : " 个城市") : "Open-Meteo · 每 10 分钟更新"}>
    <div className="sec">
      <select className="field" aria-label="空气质量范围" value={city} onChange={e => setCity(e.target.value)}>
        <option value="">全国主要城市</option>
        {cityGroups.map(({ province, cities }) => <optgroup key={province} label={province}>
          {cities.map(c => <option key={c.id} value={c.id}>{c.name}周边</option>)}
        </optgroup>)}
      </select>
      {city && <SwitchRow label="显示网格插值热力面" value={heat} onChange={setHeat} />}
      <div className="air-bands">{airBands.map(([, color, text]) =>
        <span key={text}><i style={{ background: color }} />{text}</span>)}</div>
      <p className="hint">按美国 AQI 分级，灰色表示缺测。{city ? "网格插值仅表示区域趋势，缺测区域留空。" : "选择城市可查看周边热力面。"}数据为模型估算。</p>
      <p className="hint feed-links">
        <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer">Open-Meteo</a> · <a
          href="https://confluence.ecmwf.int/display/CKB/CAMS%2BRegional%3A%2BEuropean%2Bair%2Bquality%2Banalysis%2Band%2Bforecast%2Bdata%2Bdocumentation/" target="_blank" rel="noreferrer">CAMS ENSEMBLE</a> · <a
          href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      </p>
    </div>
    {data && <div className="sec">
      <div className="sumline">美国 AQI 降序{!city && <OverviewButton />}<span>北京时间</span></div>
      <Results key={city} items={points} empty="暂无空气质量数据。" render={p =>
        <ListRow key={p.id} title={p.title} badge={"AQI " + (p.us ?? "—")} dot={p.color}
          meta={"PM2.5 " + (p.pm ?? "—") + " μg/m³ · EU " + (p.eu ?? "—") + " · " + localTime(p.time)}
          active={selected === p.id} onClick={() => focus(p.id)} />} />
    </div>}
  </FeedPanel>;
}
