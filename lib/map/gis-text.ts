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
  function geometry(inherited = 2): unknown {
    const name = take(/\s*[a-z]+/iy);
    const id = types.findIndex(t => t.toUpperCase() === name);
    check(id >= 0);
    const dim = take(/\s*(?:ZM|Z|M)/iy);
    const size = dim ? dim.length + 2 : inherited;
    const type = types[id];
    if (type === "GeometryCollection") return { type, geometries: group(() => geometry(size)) };
    function point() {
      const values = [];
      for (let i = 0; i < size; i++) {
        if (i) check(/\s/.test(text[index]));
        const n = take(/\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy);
        check(n);
        values.push(Number(n));
      }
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
    const point = () => Array.from({ length: 2 + Number(z) + Number(m) }, ordinate);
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

export function parseGisText(input: string) {
  const text = input.trim();
  const format = text.startsWith("{") ? "GeoJSON" : /^(?:0|\\x)/i.test(text) ? "WKB" : "WKT";
  const raw = format === "GeoJSON" ? JSON.parse(text) : format === "WKB" ? readWkb(text)
    : readWkt(text.replace(/^SRID\s*=\s*4326\s*;\s*/i, ""));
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
  function validate(g: Geometry) {
    switch (g.type) {
      case "Point": return position(g.coordinates);
      case "MultiPoint": return each(g.coordinates, position);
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
  return { format, data, bounds };
}
