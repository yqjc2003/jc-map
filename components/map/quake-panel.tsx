"use client";

import { useMemo, useState } from "react";
import { quakeLevels, quakePeriods, type Quakes } from "@/lib/api/observations";
import { FeedPanel, localTime, OverviewButton, Results, useFeed, type FeedProps } from "./feed-panel";
import { useObservations } from "./use-observations";
import { ListRow } from "./list-row";

const alerts: Record<string, [string, string]> = {
  green: ["绿色", "#209858"], yellow: ["黄色", "#e4b023"],
  orange: ["橙色", "#ec742b"], red: ["红色", "#d73f37"],
};

export function QuakePanel(props: FeedProps) {
  const [level, setLevel] = useState("2.5");
  const [period, setPeriod] = useState("day");
  const [filter, setFilter] = useState("");
  const url = "/api/earthquakes?level=" + level + "&period=" + period;
  const feed = useFeed<Quakes>(url, 60000);
  const points = useMemo(() => {
    const key = filter.trim().toLowerCase();
    return (feed.data?.events ?? []).filter(q => q.place.toLowerCase().includes(key)).map(q => {
      const [label, color] = alerts[q.alert ?? ""] ?? ["无评级", "#427bac"];
      const magnitude = "M " + (q.mag?.toFixed(1) ?? "—");
      const lines = [localTime(q.time, true) + " · 深度 " + (q.depth?.toFixed(1) ?? "—") + " km",
        "PAGER " + label + (q.mmi == null ? "" : " · MMI " + q.mmi.toFixed(1))];
      return { ...q, color, magnitude, label, title: magnitude + " · " + q.place, link: q.url,
        radius: Math.max(3, Math.min(19, 2 + (q.mag ?? 0) ** 2 * 0.32)), lines };
    }).sort((a, b) => (a.mag ?? -10) - (b.mag ?? -10));
  }, [feed.data, filter]);
  const latest = useMemo(() => [...points].sort((a, b) => b.time - a.time), [points]);
  const { selected, focus } = useObservations("quakes", points, 6);

  return <FeedPanel {...props} feed={feed} title="地震目录"
    meta={feed.data ? "USGS · " + localTime(feed.data.generated, true) + " 更新" : "USGS · 全球地震"}>
    <div className="sec">
      <div className="field-row">
        <select className="field" aria-label="震级" value={level} onChange={e => setLevel(e.target.value)}>
          {quakeLevels.map(l => <option key={l} value={l}>{l === "all" ? "全部震级" : l === "significant" ? "重大事件" : "M ≥ " + l}</option>)}
        </select>
        <select className="field" aria-label="时间范围" value={period} onChange={e => setPeriod(e.target.value)}>
          {quakePeriods.map((p, i) => <option key={p} value={p}>过去{["1 小时","24 小时","7 天","30 天"][i]}</option>)}
        </select>
      </div>
      <input className="field" aria-label="筛选震中" placeholder="英文地名，如 China" value={filter}
        onChange={e => setFilter(e.target.value)} />
      <p className="hint">圆越大震级越高，颜色表示 PAGER 影响评级，蓝色为无评级。北京时间，每分钟更新。中国境内小震收录有限，请以中国地震台网为准。</p>
    </div>
    {feed.data && <div className="sec">
      <div className="sumline"><b>{latest.length}</b> 条<OverviewButton global /><span>按发生时间倒序</span></div>
      <Results key={url} items={latest} empty="当前筛选没有地震记录。" render={p =>
        <ListRow key={p.id} title={<><b>{p.magnitude}</b><span className="quake-place">{p.place}</span></>} hint={p.title} dot={p.color}
          meta={p.lines[0] + " · " + p.label} active={selected === p.id} onClick={() => focus(p.id)} />} />
    </div>}
  </FeedPanel>;
}
