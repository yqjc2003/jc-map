import type { FeatureCollection, Geometry, Position } from "geojson";

// OGC WKB 类型编号与坐标嵌套层数。集合的子项自带类型。
const types = ["Point", "LineString", "Polygon", "MultiPoint", "MultiLineString", "MultiPolygon", "GeometryCollection"] as const;
const depths = [0, 1, 2, 1, 2, 3];

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("格式有误");
}

function readWkt(text: string) {
  let index = 0;
  function take(pattern: RegExp) {
    pattern.lastIndex = index;
    const match = pattern.exec(text);
    if (!match) return "";
    index = pattern.lastIndex;
    return match[0].trim().toUpperCase();
  }
  function group(read: () => unknown) {
    check(take(/\s*\(/y));
    const items = [read()];
    while (take(/\s*,/y)) items.push(read());
    check(take(/\s*\)/y));
    return items;
  }
  function geometry(inherited = ""): unknown {
    const name = take(/\s*[a-z]+/iy);
    const id = types.findIndex(t => t.toUpperCase() === name);
    check(id >= 0);
    const dim = take(/\s*(?:ZM|Z|M)/iy) || inherited;
    const size = dim.length + 2;
    const type = types[id];
    if (type === "GeometryCollection") return { type, geometries: group(() => geometry(dim)) };
    function point() {
      const values = [];
      for (let i = 0; i < size; i++) {
        if (i) check(/\s/.test(text[index]));
        const n = take(/\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy);
        check(n);
        values.push(Number(n));
      }
      // M 是量测值，不是离地高度。
      if (dim.includes("M")) values.pop();
      return values;
    }
    function coords(level: number): unknown {
      return level ? group(() => coords(level - 1)) : point();
    }
    if (type === "Point") {
      const points = group(point);
      check(points.length === 1);
      return { type, coordinates: points[0] };
    }
    if (type === "MultiPoint") {
      const coordinates = group(() => {
        if (!take(/\s*\(/y)) return point();
        const p = point();
        check(take(/\s*\)/y));
        return p;
      });
      return { type, coordinates };
    }
    return { type, coordinates: coords(depths[id]) };
  }
  const result = geometry();
  check(index === text.length);
  return result;
}

function readWkb(text: string): Geometry {
  const hex = text.replace(/^(?:0x|\\x)/i, "").replace(/\s/g, "");
  check(hex.length % 2 === 0 && /^[0-9a-f]+$/i.test(hex));
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  const view = new DataView(bytes.buffer);
  let offset = 0;
  function geometry(expected?: number): Geometry {
    const order = view.getUint8(offset++);
    check(order <= 1);
    function uint() {
      const value = view.getUint32(offset, order === 1);
      offset += 4;
      return value;
    }
    function ordinate() {
      const value = view.getFloat64(offset, order === 1);
      offset += 8;
      return value;
    }
    // EWKB 用高位标记 Z/M/SRID，ISO WKB 用类型编号的千位标记维度。
    const header = uint();
    const code = header & 0x1fffffff;
    const id = code % 1000;
    check(id >= 1 && id <= 7 && code < 4000 && (!expected || id === expected));
    if (header & 0x20000000) check(uint() === 4326);
    const extra = Math.floor(code / 1000);
    const z = extra === 1 || extra === 3 || !!(header & 0x80000000);
    const m = extra >= 2 || !!(header & 0x40000000);
    function list<T>(read: () => T) {
      const count = uint();
      const items: T[] = [];
      for (let i = 0; i < count; i++) items.push(read());
      return items;
    }
    const point = () => {
      const coordinates = Array.from({ length: 2 + Number(z) }, ordinate);
      if (m) ordinate();
      return coordinates;
    };
    const type = types[id - 1];
    switch (type) {
      case "Point": return { type, coordinates: point() };
      case "LineString": return { type, coordinates: list(point) };
      case "Polygon": return { type, coordinates: list(() => list(point)) };
      case "GeometryCollection": return { type, geometries: list(() => geometry()) };
      default: return { type, coordinates: list(() => {
        const child = geometry(id - 3);
        check(child.type !== "GeometryCollection");
        return child.coordinates;
      }) } as Geometry;
    }
  }
  const result = geometry();
  check(offset === bytes.length);
  return result;
}

// 只在同一行配对，换行用于分隔不同的导入项。
const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
function readCoordinate(text: string) {
  if (!/^[+.\d-]/.test(text)) return null;
  const parts = text.split(/[ \t]*(?:[,，/\\]|\\t)[ \t]*|[ \t]+/);
  if (parts.length < 2 || parts.length > 3 || !parts.every(s => decimal.test(s))) return null;
  return { type: "Point", coordinates: parts.map(Number) };
}

export function parseGisText(input: string) {
  const text = input.trim();
  const point = readCoordinate(text);
  const format = point ? "经纬度" : text.startsWith("{") ? "GeoJSON" : /^(?:0|\\x)/i.test(text) ? "WKB" : "WKT";
  const raw = point ?? (format === "GeoJSON" ? JSON.parse(text) : format === "WKB" ? readWkb(text)
    : readWkt(text.replace(/^SRID\s*=\s*4326\s*;\s*/i, "")));
  const data: FeatureCollection = { type: "FeatureCollection", features: [] };
  const bounds: [[number, number], [number, number]] = [[Infinity, Infinity], [-Infinity, -Infinity]];
  const [sw, ne] = bounds;
  function position(p: Position) {
    check(Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite));
    const [x, y] = p;
    check(Math.abs(x) <= 180 && Math.abs(y) <= 90);
    sw[0] = Math.min(sw[0], x);
    sw[1] = Math.min(sw[1], y);
    ne[0] = Math.max(ne[0], x);
    ne[1] = Math.max(ne[1], y);
  }
  function each<T>(items: T[], visit: (item: T) => void, min = 1) {
    check(Array.isArray(items) && items.length >= min);
    items.forEach(visit);
  }
  const line = (points: Position[]) => each(points, position, 2);
  const polygon = (rings: Position[][]) => each(rings, ring => {
    each(ring, position, 4);
    const last = ring[ring.length - 1];
    check(last.length === ring[0].length && last.every((v, i) => v === ring[0][i]));
  });
  let maxPointHeight = 0;
  function validatePoint(p: Position) {
    position(p);
    maxPointHeight = Math.max(maxPointHeight, p[2] ?? 0);
  }
  function validate(g: Geometry) {
    switch (g.type) {
      case "Point": return validatePoint(g.coordinates);
      case "MultiPoint": return each(g.coordinates, validatePoint);
      case "LineString": return line(g.coordinates);
      case "MultiLineString": return each(g.coordinates, line);
      case "Polygon": return polygon(g.coordinates);
      case "MultiPolygon": return each(g.coordinates, polygon);
      case "GeometryCollection": return each(g.geometries, validate);
      default: throw new Error("格式有误");
    }
  }
  const features = raw.type === "FeatureCollection" ? raw.features : [
    raw.type === "Feature" ? raw : { type: "Feature", geometry: raw, properties: {} },
  ];
  check(Array.isArray(features) && features.length);
  for (const f of features) {
    check(f.type === "Feature" && (!("properties" in f) ||
      (typeof f.properties === "object" && !Array.isArray(f.properties))));
    validate(f.geometry);
    data.features.push({ type: "Feature", properties: f.properties ?? {}, geometry: f.geometry });
  }
  const single = data.features.length === 1 ? data.features[0].geometry : null;
  return { format, data, bounds, maxPointHeight, height: single?.type === "Point" ? single.coordinates[2] : undefined };
}

// 按行读取剪贴板表格，允许引号内的逗号及 CSV 转义双引号。
function cells(line: string, separator: string) {
  const values: string[] = [];
  let field = "";
  let quoted = false;
  let closed = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted && c === '"' && line[i + 1] === '"') {
      field += '"';
      i++;
    } else if (c === '"') {
      check(quoted || (!closed && !field.trim()));
      closed = quoted;
      quoted = !quoted;
    } else if (c === separator && !quoted) {
      values.push(field.trim());
      field = "";
      closed = false;
    } else {
      check(!closed || !c.trim());
      field += c;
    }
  }
  check(!quoted);
  values.push(field.trim());
  return values;
}

export function parseCoordinateTable(input: string) {
  const lines = input.split(/\r\n?|\n/).filter(line => line.trim());
  const first = lines[0] ?? "";
  const separator = first.includes("\t") ? "\t" : ",";
  if (!first.includes(separator) || /^\s*[\[{]/.test(first)) return null;
  const header = cells(first, separator);
  const lng = header.findIndex(s => /^(经度|lng|lon|long|longitude|x)$/i.test(s));
  const lat = header.findIndex(s => /^(纬度|lat|latitude|y)$/i.test(s));
  const height = header.findIndex(s => /^(高度|高程|海拔|海拔高度|alt|altitude|height|elev|elevation|z)(?:\s*(?:m|米|[(（](?:m|米)[)）]))?$/i.test(s));
  const hasHeader = lng >= 0 && lat >= 0;
  if (!hasHeader && !(decimal.test(header[0]) && decimal.test(header[1]))) return null;
  const rows = hasHeader ? lines.slice(1) : lines;
  check(rows.length);
  return rows.map(line => {
    const row = cells(line, separator);
    const x = row[hasHeader ? lng : 0];
    const y = row[hasHeader ? lat : 1];
    const z = row[hasHeader ? height : 2];
    check(hasHeader ? row.length === header.length : row.length === 2 || row.length === 3);
    check(decimal.test(x) && decimal.test(y) && (!z || decimal.test(z)));
    return { text: line.trim(), ...parseGisText([x, y, z].filter(Boolean).join(" ")) };
  });
}

export function parseGisBatch(input: string) {
  const text = input.trim();
  try {
    // 优先保留跨行的 GeoJSON、WKT 和十六进制 WKB。
    return [{ text, ...parseGisText(text) }];
  } catch (error) {
    const table = parseCoordinateTable(input);
    if (table) return table;
    const lines = text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length < 2) throw error;
    return lines.map(line => ({ text: line, ...parseGisText(line) }));
  }
}

export type GisEntry = ReturnType<typeof parseGisBatch>[number] & { id: number; color: string };

export function gisBounds(entries: Pick<GisEntry, "bounds">[]) {
  const bounds: GisEntry["bounds"] = [[Infinity, Infinity], [-Infinity, -Infinity]];
  for (const { bounds: [sw, ne] } of entries) {
    for (const axis of [0, 1]) {
      bounds[0][axis] = Math.min(bounds[0][axis], sw[axis]);
      bounds[1][axis] = Math.max(bounds[1][axis], ne[axis]);
    }
  }
  return bounds;
}
