"use client";

import { useEffect, useState } from "react";
import type { ImageSource } from "maplibre-gl";
import { IconPlayerPlay, IconPlayerPause, IconPlayerSkipBack, IconPlayerSkipForward } from "@/lib/icons";
import { GEO_LAYER_IDS } from "@/lib/map/layers";
import { echoPalette, radarCorners, radarImage, registerRainTiles } from "@/lib/map/radar";
import type { RadarFrame, RadarSeries } from "@/lib/api/observations";
import { FeedPanel, localTime, OverviewButton, useFeed, type FeedProps } from "./feed-panel";
import { useMap } from "./map-context";

const id = "jc-radar";
function useRadar(frame: RadarFrame | undefined, opacity: number) {
  const { map } = useMap();
  const [loaded, setLoaded] = useState("");
  const [error, setError] = useState("");
  const path = frame?.path;
  const national = path?.startsWith("/api/radar?");
  // 全国拼图复用同一纹理。境外瓦片每帧单独挂载，以便及时中止上一帧的请求。
  const layer = national ? "nmc" : path;
  useEffect(() => {
    if (!map || !layer) return;
    let cleanup: (() => void) | undefined;
    if (layer === "nmc") {
      map.addSource(id, { type: "image", coordinates: radarCorners });
    } else {
      cleanup = registerRainTiles(setError);
      map.addSource(id, { type: "raster", tileSize: 512, maxzoom: 7,
        tiles: [layer.replace("https:", "jcrain:") + "/512/{z}/{x}/{y}/2/1_1.png"] });
    }
    const before = map.getLayer(GEO_LAYER_IDS.pointsHalo) ? GEO_LAYER_IDS.pointsHalo : undefined;
    map.addLayer({ id, type: "raster", source: id, paint: { "raster-fade-duration": 0, "raster-opacity-transition": { duration: 0, delay: 0 } } }, before);
    return () => {
      if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(id)) map.removeSource(id);
      cleanup?.();
    };
  }, [map, layer]);

  useEffect(() => {
    setLoaded("");
    setError("");
    if (!map || !path) return;
    if (!national) {
      const timer = window.setInterval(() => {
        if (map.isSourceLoaded(id)) {
          setLoaded(path);
          clearInterval(timer);
        }
      }, 250);
      return () => clearInterval(timer);
    }
    const controller = new AbortController();
    radarImage(path, controller.signal).then(image => {
      if (controller.signal.aborted) return;
      (map.getSource(id) as ImageSource).updateImage({ image });
      setLoaded(path);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message || "雷达图片加载失败。");
    });
    return () => controller.abort();
  }, [map, path, national, frame]);

  const ready = loaded === path && !error;
  useEffect(() => {
    if (!map || !layer) return;
    map.setPaintProperty(id, "raster-opacity", error ? 0 : opacity / 100);
  }, [map, layer, opacity, error]);
  return { ready, error };
}

export function RadarPanel(props: FeedProps) {
  const [provider, setProvider] = useState<RadarSeries["provider"]>("nmc");
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [opacity, setOpacity] = useState(80);
  const feed = useFeed<RadarSeries>("/api/radar?provider=" + provider);
  const data = feed.data?.provider === provider ? feed.data : undefined;
  const frames = data?.frames ?? [];
  const last = frames.length - 1;
  const current = index < 0 || index > last ? last : index;
  const frame = frames[current];
  const nmc = provider === "nmc";
  const { ready, error } = useRadar(frame, opacity);

  useEffect(() => {
    if (!frame || error || feed.error) setPlaying(false);
    if (!playing || !frame || !ready) return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) setIndex((current + 1) % (last + 1));
      else setPlaying(false);
    }, nmc ? 900 : 3000);
    return () => clearTimeout(timer);
  }, [current, last, playing, ready, nmc, frame, error, feed.error]);

  function seek(i: number) {
    setPlaying(false);
    setIndex(i);
  }

  return <FeedPanel {...props} title="雷达回波拼图"
    meta={(nmc ? "中央气象台" : "RainViewer") + (frame ? " · " + frames.length + " 帧 · 北京时间" : " · 历史回放")}
    feed={{ ...feed, refresh: () => { seek(-1); return feed.refresh(); }, clear: () => { seek(-1); feed.clear(); } }}>
    <div className="sec">
      <div className="radar-sources">
        <button className="chip" aria-pressed={nmc} onClick={() => { seek(-1); setProvider("nmc"); }}>全国拼图</button>
        <button className="chip" aria-pressed={!nmc} onClick={() => { seek(-1); setProvider("rainviewer"); }}>境外 / 备用</button>
      </div>
      {data?.stale && <p className="err">时间轴来自缓存，请核对帧时间。</p>}
      {error && <p className="err" role="alert">{error}</p>}
      {frame && <>
        <div className="sumline"><b>{localTime(frame.time, true)}</b>
          {nmc && <OverviewButton />}
          <span>{!ready && !error ? "载入中…" : (current + 1) + " / " + frames.length}</span>
        </div>
        <input className="radar-range" type="range" min={0} max={last} value={current}
          aria-label="雷达时间轴" aria-valuetext={localTime(frame.time, true)} onChange={e => seek(Number(e.target.value))} />
        <div className="radar-times"><span>{localTime(frames[0].time)}</span><span>{localTime(frames[last].time)}</span></div>
        <div className="radar-player">
          <button className="btn" aria-label="上一帧" disabled={current === 0} onClick={() => seek(current - 1)}><IconPlayerSkipBack /></button>
          <button className="btn btn--primary" disabled={!last || !!error || !!feed.error}
            onClick={() => setPlaying(!playing)}>{playing ? <IconPlayerPause /> : <IconPlayerPlay />}{playing ? "暂停" : "播放"}</button>
          <button className="btn" aria-label="下一帧" disabled={current === last} onClick={() => seek(current + 1)}><IconPlayerSkipForward /></button>
          <button className="btn" disabled={current === last && !playing} onClick={() => seek(-1)}>最新</button>
        </div>
        <label className="radar-opacity">不透明度
          <input className="radar-range" type="range" aria-label="不透明度" min="0" max="100" value={opacity}
            onChange={e => setOpacity(Number(e.target.value))} />
          <span>{opacity}%</span>
        </label>
      </>}
    </div>
    {nmc ? <div className="sec">
      <div className="radar-legend" aria-hidden="true">{echoPalette.map(color => <i key={color} style={{ background: color }} />)}</div>
      <div className="radar-times"><span>5 dBZ</span><span>组合反射率</span><span>70 dBZ</span></div>
      <p className="hint feed-links">来自<a href="https://www.nmc.cn/publish/radar/chinaall.html" target="_blank" rel="noreferrer">中央气象台全国拼图</a>，约 6 分钟一帧。回波由图像提取，地理配准有偏差，仅供区域参考。无回波或未覆盖处透明。</p>
    </div> : <p className="hint feed-links">
      <a href="https://www.rainviewer.com/" target="_blank" rel="noreferrer">Weather data by RainViewer</a>
      <br />仅限个人和教育用途。仅回放历史雷达，蓝色系，最高 7 级，覆盖因地区而异。
    </p>}
  </FeedPanel>;
}
