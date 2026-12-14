import { cached, failure, result, upstream } from "@/lib/server/feed";
import { signals, type Alarm, type Alarms, type Severity } from "@/lib/api/observations";

export const dynamic = "force-dynamic";
const snapshot = cached<Omit<Alarms, "stale">>(120000, 1, 1800000);

function normalize(items: Record<string, string>[]) {
  const alarms: Alarm[] = [];
  for (const row of items) {
    if (!row.title || !row.alertid || !row.issuetime) continue;
    const level = (Object.keys(signals) as Severity[]).find(k => row.title.includes(signals[k]));
    const region = row.title.split(/气象台|气象局|气象站|预警信息发布中心|发布/)[0].trim();
    alarms.push({
      id: row.alertid, region, title: row.title, level: level ?? null,
      // NMC 已经返回北京时间，不经 Date 隐式解析。
      time: row.issuetime,
      url: "https://www.nmc.cn/publish/alarm/" + encodeURIComponent(row.alertid) + ".html",
    });
  }
  return alarms;
}

export async function GET() {
  try {
    const { value, stale } = await snapshot("nmc", async () => {
      const url = "https://www.nmc.cn/rest/findAlarm?pageNo=1&pageSize=3000&signaltype=&signallevel=&province=";
      const { data } = await (await upstream(url)).json();
      if (!Array.isArray(data?.page?.list) || !data.stat?.province || !data.stat?.city || !data.stat?.county) throw new Error();
      const items = normalize(data.page.list);
      if (data.page.count && !items.length) throw new Error();
      return { count: data.page.count, items, provinces: normalize(data.provinceAlarms ?? []),
        stats: data.stat, fetched: Date.now() };
    });
    return result({ ...value, stale }, stale ? 15 : 90);
  } catch {
    return failure("中央气象台预警数据暂不可用，可稍后刷新或查看原站。");
  }
}
