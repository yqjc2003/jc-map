import { NextRequest } from "next/server";
import type { RadarFrame } from "@/lib/api/observations";
import { cached, failure, result, upstream } from "@/lib/server/feed";

const catalogs = cached<RadarFrame[]>(120000, 2, 900000);
const pngs = cached<ArrayBuffer>(1800000, 22);

async function national() {
  const html = await (await upstream("https://www.nmc.cn/publish/radar/chinaall.html")).text();
  const frames = new Map<number, RadarFrame>();
  // 文件名为 UTC，网页 data-time 为北京时间。仅接受全国组合反射率产品。
  for (const hit of html.matchAll(/ECREF_ACHN_L88_PI_(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)00000\.PNG/gi)) {
    const [year, month, day, hour, minute] = hit.slice(1).map(Number);
    const time = Date.UTC(year, month - 1, day, hour, minute);
    frames.set(time, { time, path: "/api/radar?frame=" + hit.slice(1).join("") });
  }
  if (!frames.size) throw new Error();
  return [...frames.values()].sort((a, b) => a.time - b.time).slice(-21);
}

async function rainviewer() {
  const data = await (await upstream("https://api.rainviewer.com/public/weather-maps.json")).json();
  const frames: RadarFrame[] = [];
  for (const item of data.radar.past) {
    if (/^\/v2\/radar\/[a-z0-9]+$/i.test(item.path) && Number.isFinite(item.time)) {
      frames.push({ time: item.time * 1000, path: "https://tilecache.rainviewer.com" + item.path });
    }
  }
  if (!frames.length) throw new Error();
  return frames.slice(-13);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const frame = params.get("frame");
  if (frame !== null) {
    if (!/^\d{12}$/.test(frame)) return failure("无效的雷达时间。", 400);
    try {
      const catalog = await catalogs("nmc", national);
      if (!catalog.value.some(f => f.path.endsWith("=" + frame))) return failure("该帧已过期，请刷新时间轴。", 404);
      const { value } = await pngs(frame, async () => {
        const date = [frame.slice(0, 4), frame.slice(4, 6), frame.slice(6, 8)].join("/");
        const url = "https://image.nmc.cn/product/" + date +
          "/RDCP/medium/SEVP_AOC_RDCP_SLDAS3_ECREF_ACHN_L88_PI_" + frame + "00000.PNG";
        const bytes = await (await upstream(url)).arrayBuffer();
        if (new DataView(bytes).getUint32(0) !== 0x89504e47) throw new Error();
        return bytes;
      });
      return new Response(value, { headers: {
        "Content-Type": "image/png", "Cache-Control": "public, max-age=7200, immutable",
      } });
    } catch { return failure("雷达图片暂时不可用。"); }
  }
  const provider = params.get("provider") ?? "nmc";
  if (provider !== "nmc" && provider !== "rainviewer") return failure("未知雷达来源。", 400);
  try {
    const { value, stale } = await catalogs(provider, provider === "nmc" ? national : rainviewer);
    return result({ frames: value, provider, stale }, 60);
  } catch {
    return failure("雷达时间轴加载失败，请重试或切换来源。");
  }
}
