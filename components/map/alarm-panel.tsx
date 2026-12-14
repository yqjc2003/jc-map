"use client";

import { useEffect, useMemo, useState } from "react";
import { locateAlarm } from "@/lib/api/alarm-location";
import { signals, type Severity, type Alarms, type Alarm } from "@/lib/api/observations";
import { FeedPanel, localTime, OverviewButton, SwitchRow, useFeed, type FeedProps } from "./feed-panel";
import { useObservations } from "./use-observations";
import { ListRow } from "./list-row";

const levels = Object.keys(signals) as Severity[];
const colors = { r: "#df3a39", o: "#ed8028", y: "#f0c225", b: "#2385de" };
const tiers = { province: "省级", city: "市级", county: "县级" };
const pageSize = 10;
const color = (a: Alarm) => a.level ? colors[a.level] : "#9098a1";

function useLocations(rows: Alarm[]) {
  const [positions, setPositions] = useState<Record<string, Awaited<ReturnType<typeof locateAlarm>>>>({});
  useEffect(() => {
    const regions = [...new Set(rows.map(a => a.region))];
    let stopped = false;
    // 输入防抖，串行解析，切页即停止队列。
    const timer = setTimeout(async () => {
      for (const region of regions) {
        if (stopped) break;
        const point = await locateAlarm(region);
        if (stopped) break;
        setPositions(prev => ({ ...prev, [region]: point }));
        await new Promise(done => setTimeout(done, 120));
      }
    }, 300);
    return () => { stopped = true; clearTimeout(timer); };
  }, [rows]);

  const points = useMemo(() => rows.flatMap(a => {
    const p = positions[a.region];
    return p ? [{ ...p, id: a.id, color: color(a), title: a.title, link: a.url,
      lines: [a.time + " 北京时间", p.note + " · 非预警范围"] }] : [];
  }), [positions, rows]);
  return { positions, points };
}

export function AlarmPanel(props: FeedProps) {
  const feed = useFeed<Alarms>("/api/alarms", 120000);
  const { data } = feed;
  const [level, setLevel] = useState<Severity | "">("");
  const [province, setProvince] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const items = useMemo(() => ((province ? data?.provinces : data?.items) ?? [])
    .filter(a => (!level || a.level === level) && a.title.includes(keyword.trim())), [data, keyword, level, province]);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const index = Math.min(page, pages - 1);
  const rows = useMemo(() => items.slice(index * pageSize, (index + 1) * pageSize), [items, index]);
  const { positions, points } = useLocations(rows);
  const { selected, focus } = useObservations("alarms", points, 8);

  return <FeedPanel {...props} feed={feed} title="灾害预警信号"
    meta={data ? "中央气象台 · 全国 " + data.count + " 条 · " + localTime(data.fetched) : "中央气象台 · 每 2 分钟更新"}>
    {data?.stale && <p className="err">上游暂不可用，当前为缓存快照。</p>}
    {data && <div className="sec">
      <table className="alarm-stats" aria-label="全国预警等级统计">
        <thead><tr><th scope="col">全国</th>{levels.map(l => <th key={l} scope="col">
          <i style={{ background: colors[l] }} />{signals[l]}</th>)}</tr></thead>
        <tbody>{(Object.keys(tiers) as (keyof typeof tiers)[]).map(t =>
          <tr key={t}><th scope="row">{tiers[t]}</th>{levels.map(l => <td key={l}>{data.stats[t][l] ?? "—"}</td>)}</tr>
        )}</tbody>
      </table>
      <div className="field-row">
        <input className="field" aria-label="筛选预警" placeholder="地区或灾种" value={keyword}
          onChange={e => { setKeyword(e.target.value); setPage(0); }} />
        <select className="field" aria-label="预警等级" value={level}
          onChange={e => { setLevel(e.target.value as Severity | ""); setPage(0); }}>
          <option value="">全部等级</option>
          {levels.map(l => <option key={l} value={l}>{signals[l]}</option>)}
        </select>
      </div>
      <SwitchRow label="只看省级预警" value={province} onChange={v => { setProvince(v); setPage(0); }} />
    </div>}
    <p className="hint feed-links">仅标注本页可定位的行政区，点位不代表影响范围。时间为北京时间，请以
      <a href="https://www.nmc.cn/publish/alarm.html" target="_blank" rel="noreferrer">中央气象台原文</a>为准。
      {data && data.items.length < data.count && "已获取前 " + data.items.length + " 条。"}
    </p>
    {data && (rows.length ? <div className="sec">
      <div className="sumline"><b>{items.length}</b> 条<OverviewButton /><span>本页定位 {points.length} / {rows.length}</span></div>
      <div className="feed-pager">
        <button className="btn" disabled={!index} onClick={() => setPage(index - 1)}>上一页</button>
        <span>{index + 1} / {pages}</span>
        <button className="btn" disabled={index + 1 === pages} onClick={() => setPage(index + 1)}>下一页</button>
      </div>
      <ul className="list alarm-list">{rows.map(a => {
        const p = positions[a.region];
        return <ListRow key={a.id} title={a.title} hint={a.title} dot={color(a)}
          active={a.id === selected} onClick={p ? () => focus(a.id) : undefined}
          meta={<>{a.time.slice(5)} · {p ? p.note : p === null ? "未定位" : "定位中…"}{!p &&
            <a href={a.url} target="_blank" rel="noreferrer">查看原文</a>}</>} />;
      })}</ul>
    </div> : <p className="empty">没有匹配的预警。</p>)}
  </FeedPanel>;
}
