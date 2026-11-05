/**
 * WKT（Well-Known Text）解析
 *
 * 天地图行政区划服务返回的轮廓数据是 WKT 格式：
 *   MULTIPOLYGON(((116.666886 40.976711,116.6 40.9, ...)),((...)))
 * 需要转成 GeoJSON 才能交给 MapLibre 绘制。
 *
 * 参考：doc/天地图-api.md 第 5 节「行政区划 V2.0」
 */

/** 解析出的几何类型 */
export type WktGeometry =
  | { type: "Point"; coordinates: number[] }
  | { type: "LineString"; coordinates: number[][] }
  | { type: "MultiLineString"; coordinates: number[][][] }
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

/** 取出文本中所有数字（按出现顺序） */
function extractNumbers(text: string): number[] {
  const matches = text.match(/-?\d+(?:\.\d+)?/g);
  return matches ? matches.map(Number) : [];
}

/**
 * 拆出最外层的括号分组
 *
 * "(a),(b)" → ["a", "b"]
 * "((a),(b)),((c))" → ["(a),(b)", "(c)"]
 */
function extractGroups(text: string): string[] {
  const groups: string[] = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0 && start >= 0) {
        groups.push(text.slice(start, i));
        start = -1;
      }
    }
  }

  return groups;
}

/** 把一串数字按 [lng, lat] 配对 */
function toPairs(numbers: number[]): number[][] {
  const pairs: number[][] = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    pairs.push([numbers[i], numbers[i + 1]]);
  }
  return pairs;
}

/**
 * 解析 WKT
 *
 * 支持 POINT / LINESTRING / MULTILINESTRING / POLYGON / MULTIPOLYGON，
 * 解析失败返回 null。
 */
export function parseWkt(wkt: string): WktGeometry | null {
  if (!wkt) return null;

  const text = wkt.trim();
  const match = /^([A-Za-z]+)\s*\(([\s\S]*)\)\s*$/.exec(text);
  if (!match) return null;

  const type = match[1].toUpperCase();
  const body = match[2];

  switch (type) {
    case "POINT": {
      const numbers = extractNumbers(body);
      if (numbers.length < 2) return null;
      return { type: "Point", coordinates: [numbers[0], numbers[1]] };
    }

    case "LINESTRING": {
      const pairs = toPairs(extractNumbers(body));
      if (pairs.length < 2) return null;
      return { type: "LineString", coordinates: pairs };
    }

    case "MULTILINESTRING": {
      const lines = extractGroups(body)
        .map((group) => toPairs(extractNumbers(group)))
        .filter((line) => line.length >= 2);
      if (lines.length === 0) return null;
      return { type: "MultiLineString", coordinates: lines };
    }

    case "POLYGON": {
      const rings = extractGroups(body)
        .map((group) => toPairs(extractNumbers(group)))
        .filter((ring) => ring.length >= 3);
      if (rings.length === 0) return null;
      return { type: "Polygon", coordinates: rings };
    }

    case "MULTIPOLYGON": {
      const polygons = extractGroups(body)
        .map((polyBody) =>
          extractGroups(polyBody)
            .map((group) => toPairs(extractNumbers(group)))
            .filter((ring) => ring.length >= 3)
        )
        .filter((rings) => rings.length > 0);
      if (polygons.length === 0) return null;
      return { type: "MultiPolygon", coordinates: polygons };
    }

    default:
      return null;
  }
}

/**
 * 把 WKT 几何包装成 GeoJSON FeatureCollection
 */
export function wktToFeatureCollection(wkt: string): {
  type: "FeatureCollection";
  features: unknown[];
} | null {
  const geometry = parseWkt(wkt);
  if (!geometry) return null;

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry,
        properties: {},
      },
    ],
  };
}
