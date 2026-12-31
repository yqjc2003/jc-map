"use client";

import { useEffect, useRef, useState, type ClipboardEvent } from "react";
import { MercatorCoordinate, type GeoJSONSource, type Map as MapLibreMap } from "maplibre-gl";
import { IconTrash } from "@/lib/icons";
import { gisLayerData } from "@/lib/map/gis-layers";
import { drawRaisedPoints } from "./gis-altitudes";
import { gisBounds, parseCoordinateTable, parseGisBatch, type GisEntry } from "@/lib/map/gis-text";
import { fitMapBounds, flyToPoint } from "./camera";
import { useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";

const source = "jc-gis-text";
const colors = ["#ed581c", "#007bea", "#009779", "#a142da", "#e62f72", "#ce9400"];

interface Props {
  globe: boolean;
  open: boolean;
  variant: "card" | "sheet";
  onClose: () => void;
  entries: GisEntry[];
  onChange: (entries: GisEntry[]) => void;
}

function locate(map: MapLibreMap, entries: GisEntry[], globe: boolean) {
  const bounds = gisBounds(entries);
  const [sw, ne] = bounds;
  const height = globe ? entries.reduce((max, entry) => Math.max(max, entry.maxPointHeight), 0) : 0;
  const pitch = height > 0 && map.getPitch() < 1 ? 50 : undefined;
  // 只调相机缩放，让单点的高度在当前视口里容易辨认，不放大实际离地距离。
  const scale = MercatorCoordinate.fromLngLat(sw).meterInMercatorCoordinateUnits();
  const zoom = height > 0 ? Math.min(19, Math.log2(80 / (512 * scale * height))) : 14;
  if (sw[0] === ne[0] && sw[1] === ne[1]) flyToPoint(map, sw, zoom, 1200, pitch);
  else fitMapBounds(map, bounds, pitch, Math.min(14, zoom));
}

export function GisPanel({ open, variant, onClose, entries, onChange, globe }: Props) {
  const { map } = useMap();
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const fitAfterLoad = useRef(false);
  const wasGlobe = useRef(false);
  const hasEntries = entries.length > 0;

  useEffect(() => {
    if (!map || !hasEntries) return;
    map.addSource(source, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({ id: source + "-fill", source, type: "fill",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": ["get", "color"], "fill-opacity": 0.25 } });
    map.addLayer({ id: source + "-line", source, type: "line",
      filter: ["!=", ["geometry-type"], "Point"],
      paint: { "line-color": ["get", "color"], "line-width": 3 } });
    map.addLayer({ id: source + "-point", source, type: "circle",
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-color": ["get", "color"], "circle-radius": 6,
        "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });

    return () => {
      for (const suffix of ["-point", "-line", "-fill"]) {
        if (map.getLayer(source + suffix)) map.removeLayer(source + suffix);
      }
      if (map.getSource(source)) map.removeSource(source);
    };
  }, [map, hasEntries]);

  useEffect(() => {
    const enteringGlobe = globe && !wasGlobe.current;
    wasGlobe.current = globe;
    if (!map || !entries.length) return;
    const geo = map.getSource(source) as GeoJSONSource;
    const { ground, raised } = gisLayerData(entries, globe);
    void geo.setData(ground);
    if (fitAfterLoad.current) {
      fitAfterLoad.current = false;
      locate(map, entries, globe);
    } else if (enteringGlobe && raised.length) {
      map.easeTo({ pitch: 50, duration: 700 });
    }
    if (raised.length) return drawRaisedPoints(map, raised);
  }, [map, entries, globe]);

  if (!open) return null;

  function append(batch: ReturnType<typeof parseGisBatch>) {
    const lastId = entries.reduce((max, entry) => Math.max(max, entry.id), 0);
    const added = batch.map((item, index) => {
      const id = lastId + index + 1;
      return { ...item, color: colors[(id - 1) % colors.length], id };
    });
    fitAfterLoad.current = true;
    onChange([...added, ...entries]);
    setText("");
    setInvalid(false);
  }

  function load() {
    try {
      append(parseGisBatch(text));
    } catch {
      setInvalid(true);
    }
  }

  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const { selectionStart, selectionEnd } = event.currentTarget;
    if (!map || selectionEnd - selectionStart !== text.length) return;
    const input = event.clipboardData.getData("text/plain");
    try {
      const table = parseCoordinateTable(input);
      if (!table) return;
      event.preventDefault();
      append(table);
    } catch {
      event.preventDefault();
      setText(input);
      setInvalid(true);
    }
  }

  return (
    <PanelFrame title="文本导入" variant={variant} onClose={onClose}
      meta={hasEntries ? `已加载 ${entries.length} 条 · 刷新页面后清空` : "WGS84 · 经度在前，纬度在后"}
      clearLabel="清除文本和全部导入数据" clearDisabled={!text && !hasEntries && !invalid}
      onClear={() => { setText(""); onChange([]); setInvalid(false); }}>
      <div className="sec">
        <label className="hint" htmlFor="gis-text">粘贴经纬度、GeoJSON、WKT 或十六进制 WKB</label>
        <textarea id="gis-text" className="field gis-text" spellCheck={false} onPaste={paste}
          placeholder={"120.375152 27.381007 35.6\n经度、纬度、高度（可选）"} value={text}
          aria-invalid={invalid} aria-describedby={invalid ? "gis-error" : undefined}
          onChange={e => { setText(e.target.value); setInvalid(false); }} />
        <p className="hint">CSV / TSV 粘贴即导入，经度在前。3D 模式下高度按离地米数显示。</p>
        {invalid && <p className="err" role="alert" id="gis-error">格式有误，请检查文本和经纬度坐标。</p>}
        <button type="button" className="btn btn--primary" disabled={!map} onClick={load}>
          {hasEntries ? "追加到地图" : "加载到地图"}
        </button>
      </div>
      {hasEntries && <div className="sec">
        <div className="field-row">
          <span className="sec-label" style={{ flex: 1 }}>已导入 · 点击定位</span>
          {entries.length > 1 && <button type="button" className="btn" disabled={!map}
            onClick={() => map && locate(map, entries, globe)}>查看全部</button>}
        </div>
        <ul>
          {entries.map(entry => (
            <li className="gis-row" key={entry.id}>
              <button type="button" className="gis-locate" disabled={!map} title={entry.text}
                onClick={() => map && locate(map, [entry], globe)}>
                <i style={{ backgroundColor: entry.color }} />
                <span>
                  {entry.format} · {entry.format === "经纬度" ? `点 ${entry.id}` : `${entry.data.features.length} 个要素`}
                  {entry.height !== undefined && ` · 高度 ${entry.height}`}
                  <small>{entry.text}</small>
                </span>
              </button>
              <button type="button" className="ibtn ibtn--ghost" aria-label={`移除第 ${entry.id} 条导入数据`}
                onClick={() => onChange(entries.filter(item => item.id !== entry.id))}>
                <IconTrash size={15} />
              </button>
            </li>
          ))}
        </ul>
      </div>}
    </PanelFrame>
  );
}
