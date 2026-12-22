"use client";

import { useEffect, useState } from "react";
import { parseGisText } from "@/lib/map/gis-text";
import { fitMapBounds, flyToPoint } from "./camera";
import { useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";

const source = "jc-gis-text";
const color = "#ed581c";

interface Props {
  open: boolean;
  variant: "card" | "sheet";
  onClose: () => void;
}

export function GisPanel({ open, variant, onClose }: Props) {
  const { map } = useMap();
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof parseGisText> | null>(null);

  useEffect(() => {
    if (!map || !result) return;
    map.addSource(source, { type: "geojson", data: result.data });
    map.addLayer({ id: source + "-fill", source, type: "fill",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": color, "fill-opacity": 0.25 } });
    map.addLayer({ id: source + "-line", source, type: "line",
      filter: ["!=", ["geometry-type"], "Point"],
      paint: { "line-color": color, "line-width": 3 } });
    map.addLayer({ id: source + "-point", source, type: "circle",
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-color": color, "circle-radius": 6,
        "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });

    const [sw, ne] = result.bounds;
    if (sw[0] === ne[0] && sw[1] === ne[1]) flyToPoint(map, sw, 14);
    else fitMapBounds(map, result.bounds);

    return () => {
      for (const suffix of ["-point", "-line", "-fill"]) {
        if (map.getLayer(source + suffix)) map.removeLayer(source + suffix);
      }
      if (map.getSource(source)) map.removeSource(source);
    };
  }, [map, result]);

  if (!open) return null;

  function load() {
    try {
      setResult(parseGisText(text));
      setInvalid(false);
    } catch {
      setInvalid(true);
    }
  }

  return (
    <PanelFrame title="文本导入" variant={variant} onClose={onClose}
      meta={result ? `已加载 ${result.data.features.length} 个要素 · ${result.format}` : "WGS84 · 经度在前，纬度在后"}
      clearLabel="清除文本和导入图层" clearDisabled={!text && !result && !invalid}
      onClear={() => { setText(""); setResult(null); setInvalid(false); }}>
      <div className="sec">
        <label className="hint" htmlFor="gis-text">粘贴 GeoJSON、WKT 或十六进制 WKB</label>
        <textarea id="gis-text" className="field gis-text" spellCheck={false}
          placeholder="POINT (116.397 39.908)" value={text}
          aria-invalid={invalid} aria-describedby={invalid ? "gis-error" : undefined}
          onChange={e => { setText(e.target.value); setInvalid(false); }} />
        {invalid && <p className="err" role="alert" id="gis-error">格式有误，请检查文本和经纬度坐标。</p>}
        <button type="button" className="btn btn--primary" disabled={!map} onClick={load}>
          {result ? "替换图层并定位" : "加载到地图"}
        </button>
      </div>
    </PanelFrame>
  );
}
