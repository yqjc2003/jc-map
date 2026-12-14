import { addProtocol, removeProtocol, type Coordinates } from "maplibre-gl";

const west = 72, east = 136, north = 55, south = 15;
export const radarCorners: Coordinates = [[west, north], [east, north], [east, south], [west, south]];
export const echoPalette = ["#419df1","#64e7eb","#6dfa3d","#00d800","#019000","#ffff00","#e7c000",
  "#ff9000","#ff0000","#d60000","#c00000","#ff00f0","#9600b4","#ad90f0"];
const width = 1024, height = 816;
let lookup: Int32Array | undefined;

// 从目标 Web Mercator 像素反查全国 825×739 产品的像素。用图上 22 个城市
// 控制点拟合球面 Lambert 参数，残差约 3 个源像素，不能作精确降水定位。
function buildLookup() {
  const index = new Int32Array(width * height).fill(-1);
  const rad = Math.PI / 180;
  const n = 0.61546683126, f = 1994.778466, lon0 = 109.77424845;
  const mercator = (lat: number) => Math.asinh(Math.tan(lat * rad));
  const top = mercator(north), step = (mercator(south) - top) / height;
  const columns = Array.from({ length: width }, (_, i) => {
    const theta = n * (west + (east - west) * (i + 0.5) / width - lon0) * rad;
    return { sin: Math.sin(theta), cos: Math.cos(theta) };
  });
  for (let j = 0; j < height; j++) {
    const radius = f * Math.exp(-n * (top + step * (j + 0.5)));
    for (let i = 0; i < width; i++) {
      const x = Math.round(505.159584 + radius * columns[i].sin);
      const y = Math.round(-975.936846 + radius * columns[i].cos);
      if (x < 1 || x >= 824 || y < 1 || y >= 665 || (x < 160 && y >= 461)) continue;
      index[j * width + i] = y * 825 + x;
    }
  }
  return index;
}

export async function radarImage(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error("图片已过期或暂时不可用，请刷新时间轴。");
  const image = await createImageBitmap(await response.blob());
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  try {
    if (!ctx || image.width !== 825 || image.height !== 739) throw new Error("雷达底图规格已变更，已停止叠加。");
    canvas.width = image.width;
    canvas.height = image.height;
    ctx.drawImage(image, 0, 0);
  } finally { image.close(); }
  const pixels = ctx.getImageData(0, 0, 825, 739).data;
  const output = new ImageData(width, height);
  const from = new Uint32Array(pixels.buffer), to = new Uint32Array(output.data.buffer);
  lookup ??= buildLookup();
  for (let i = 0; i < lookup.length; i++) {
    const idx = lookup[i];
    if (idx < 0) continue;
    const r = pixels[idx*4], g = pixels[idx*4+1], b = pixels[idx*4+2];
    // 去掉灰度地形、浅蓝海面与抗锯齿的蓝色水系线。保留回波原色。
    if (Math.max(r, g, b) - Math.min(r, g, b) < 84) continue;
    if (b > r && g > r && g >= 170 && !(g > 200 && g >= b - 24)) continue;
    to[i] = from[idx];
  }
  return output;
}

// RainViewer 仅在用户选择后启用。以当前页面为单位滚动计数，切换面板不会清零。
const requests: number[] = [];
const tiles = new Map<string, ArrayBuffer>();
export function registerRainTiles(onError: (message: string) => void) {
  addProtocol("jcrain", async ({ url }, controller) => {
    const key = url.replace(/^jcrain:/, "https:");
    if (!key.startsWith("https://tilecache.rainviewer.com/v2/radar/")) throw new Error("雷达瓦片地址无效");
    const prior = tiles.get(key);
    if (prior) return { data: prior.slice(0) };
    const now = Date.now();
    while (requests.length && requests[0] <= now - 60000) requests.shift();
    if (requests.length >= 90) {
      const message = "本页已达瓦片请求上限，请稍候一分钟再刷新。";
      onError(message);
      throw new Error(message);
    }
    requests.push(now);
    try {
      const res = await fetch(key, { signal: controller.signal });
      if (!res.ok) throw new Error("瓦片不可用");
      const bytes = await res.arrayBuffer();
      tiles.set(key, bytes.slice(0));
      if (tiles.size > 100) tiles.delete(tiles.keys().next().value!);
      return { data: bytes };
    } catch (err) {
      if (!controller.signal.aborted) onError("RainViewer 瓦片获取失败，请稍后重试。");
      throw err;
    }
  });
  return () => removeProtocol("jcrain");
}
