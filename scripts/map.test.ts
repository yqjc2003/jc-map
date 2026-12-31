import assert from "node:assert/strict";
import test from "node:test";
import { gisBounds, parseCoordinateTable, parseGisBatch, parseGisText } from "@/lib/map/gis-text";
import { gisLayerData } from "@/lib/map/gis-layers";
import { gridSize, gridStep } from "@/lib/api/air-quality";
import { airGrid } from "@/lib/map/air-grid";
import {
  DEFAULT_ROAD_LABELS,
  LAYER_IDS,
  SOURCE_IDS,
  applyBasemap,
  buildStyle,
  getBasemaps,
  resolveRoadLabelKind,
  tileFailureMonitor,
} from "@/lib/map/basemaps";

// 只给模拟的 fetch 使用测试值，真实网络不可参与回归测试。
process.env.NEXT_PUBLIC_TIANDITU_KEY = "test";
const alarms = import("@/lib/api/alarm-location");

test("地点搜索在没有 POI 时直接使用行政区代表点", async () => {
  const { searchPoints } = await import("@/lib/map/tianditu/api");
  const area = { name: "庐江县", lonlat: "117.29,31.26" };
  assert.deepEqual(searchPoints({ area }), [{ ...area, address: "行政区中心" }]);
  assert.deepEqual(searchPoints({ area: [area], pois: [] }), searchPoints({ area }));
  const station = { name: "合肥南站", lonlat: "117.29,31.80" };
  assert.deepEqual(searchPoints({ area, pois: [station] }), [station]);
});

test("超出行政区范围的毕节坐标不落图，改用正向地理编码", async t => {
  const { searchPoints } = await import("@/lib/map/tianditu/api");
  const { locateMissingAlarms } = await alarms;
  const area = { name: "毕节市", bound: "103.6,26.36,106.72,27.78", lonlat: "104.422445,33.189265" };
  const location = { lon: "105.280911", lat: "27.306043", level: "区县及以上级行政区划" };
  assert.deepEqual(searchPoints({ area }), []);
  const fetch = t.mock.method(globalThis, "fetch", async (url: string) =>
    Response.json(new URL(url).pathname === "/geocoder" ? { location } : { area }));
  const hits = await locateMissingAlarms(["毕节市"], new AbortController().signal);
  assert.equal(hits.get("毕节市")?.lat, 27.306043);
  assert.equal(fetch.mock.callCount(), 2);
});

test("解析完整行政区，保留县级市、自治县与旗", async () => {
  const { parseAdminRegion } = await alarms;
  for (const [input, province, city, county] of [
    ["安徽省合肥市庐江县", "安徽", "合肥市", "庐江县"],
    ["广西壮族自治区桂林市龙胜各族自治县", "广西", "桂林市", "龙胜各族自治县"],
    ["新疆维吾尔自治区阿克苏地区库车市", "新疆", "阿克苏地区", "库车市"],
    ["内蒙古自治区锡林郭勒盟正蓝旗", "内蒙古", "锡林郭勒盟", "正蓝旗"],
    ["云南省大理白族自治州大理市", "云南", "大理白族自治州", "大理市"],
    ["香港特别行政区中西区", "香港", "", "中西区"],
    ["北京市海淀区", "北京", "北京", "海淀区"],
    ["吉林市船营区", "", "吉林市", "船营区"],
  ]) assert.deepEqual(parseAdminRegion(input), { province, city, county });
});

test("只用同省城市，区分城市中心与省会示意，本地定位零请求", async t => {
  const { locateMissingAlarms, localAlarmPosition } = await alarms;
  const fetch = t.mock.method(globalThis, "fetch", () => { throw Error(); });
  const cases = [
    ["安徽省合肥市庐江县", "合肥", "城市中心"],
    ["安徽省芜湖市湾沚区", "芜湖", "城市中心"],
    ["广东深圳市南山区", "深圳", "城市中心"],
    ["江苏省苏州市昆山市", "苏州", "城市中心"],
    ["山西省阳泉市平定县", "太原", "省会示意"],
    ["安徽省苏州市", "合肥", "省会示意"],
    ["宁夏回族自治区", "银川", "省会示意"],
    ["重庆市沙坪坝区", "重庆", "城市中心"],
    ["柳州市", "柳州", "城市中心"],
  ];
  const points = await locateMissingAlarms(cases.map(c => c[0]), new AbortController().signal);
  for (const [input, name, note] of cases) {
    assert.equal(points.get(input)?.name, name);
    assert.equal(points.get(input)?.note, note);
  }
  assert.equal(localAlarmPosition("未知县"), null);
  assert.equal(fetch.mock.callCount(), 0);
});

test("403 不再请求地理编码，三次后跳过剩余地区，未命中也缓存", async t => {
  const { locateMissingAlarms, lookupAlarm } = await alarms;
  let active = 0, peak = 0;
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    peak = Math.max(peak, ++active);
    await new Promise(done => setTimeout(done, 5));
    active--;
    return Response.json({ code: 301007 }, { status: 403 });
  });
  const names = Array.from({length: 10}, (_, i) => "未知" + i + "县");
  const results = await locateMissingAlarms(names, new AbortController().signal);
  assert.equal(results.size, names.length);
  assert.ok([...results.values()].every(v => v === null));
  assert.equal(peak, 3);
  assert.equal(fetch.mock.callCount(), 3);
  assert.equal(lookupAlarm(names[0]), null);
  assert.equal(lookupAlarm(names[9]), undefined);
});

test("网络候选可命中中间市名，优先区县，重复地区合并", async t => {
  const { locateMissingAlarms } = await alarms;
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ area: [
    { name: "阳泉市", lonlat: "113,38" }, { name: "平定县", lonlat: "114,37" },
  ] }));
  const results = await locateMissingAlarms(["阳泉市郊区", "阳泉市郊区", "阳泉市平定县"], new AbortController().signal);
  assert.equal(results.get("阳泉市郊区")?.lon, 113);
  assert.equal(results.get("阳泉市平定县")?.lon, 114);
  assert.equal(fetch.mock.callCount(), 2);
});

test("切页取消时不再查询或写入失败缓存", async t => {
  const { locateMissingAlarms, lookupAlarm } = await alarms;
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    controller.abort();
    return Response.json({});
  });
  await locateMissingAlarms(["待定位县", "下一县"], controller.signal);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(lookupAlarm("待定位县"), undefined);
});

test("只统计可见天地图同源连续失败，成功重置，忽略 Esri 和业务层", () => {
  const record = tileFailureMonitor();
  const visible = () => true;
  for (const id of ["jc-radar", SOURCE_IDS.esri]) {
    for (let i = 0; i < 4; i++) assert.equal(record(id, false, visible), false);
  }
  const id = SOURCE_IDS.imagery;
  assert.equal(record(id, false, visible), false);
  assert.equal(record(id, false, visible), false);
  assert.equal(record(id, true, visible), false);
  assert.equal(record(id, false, visible), false);
  assert.equal(record(id, false, () => false), false);
  assert.equal(record(id, false, visible), false);
  assert.equal(record(SOURCE_IDS.imageryAnnotation, true, visible), false);
  assert.equal(record(id, false, visible), false);
  assert.equal(record(id, false, visible), true);
});

test("道路标注走 OpenFreeMap 矢量源，天地图栅格注记图层保留在 style 里", () => {
  const style = buildStyle(getBasemaps(), "#0a0e17", "imagery", "openfreemap");
  const source = (style.sources as Record<string, { type: string; url: string }>)[
    SOURCE_IDS.openFreeMap
  ];
  assert.equal(source.type, "vector");
  assert.equal(source.url, "https://tiles.openfreemap.org/planet");
  assert.ok(style.glyphs, "symbol 图层必须有 glyphs 端点");
  assert.ok(style.sprite);

  const layer = style.layers.find(l => l.id === LAYER_IDS.roadLabels) as {
    type: string;
    "source-layer": string;
    layout: Record<string, unknown>;
    paint: Record<string, unknown>;
  };
  assert.equal(layer.type, "symbol");
  assert.equal(layer["source-layer"], "transportation_name");
  assert.equal(layer.layout["symbol-placement"], "line");
  assert.equal(layer.layout["text-pitch-alignment"], "viewport");
  assert.equal(layer.layout["text-keep-upright"], true);
  assert.equal(layer.paint["text-halo-width"], 1.4);

  // 选了 OpenFreeMap 时，栅格注记图层即便存在也不可见（两套字会重叠）
  for (const id of [LAYER_IDS.imageryAnnotation, LAYER_IDS.vectorAnnotation]) {
    const legacy = style.layers.find(l => l.id === id) as {
      layout: { visibility: string };
    } | undefined;
    // 未配置天地图 key 时这些图层根本不会创建
    if (legacy) assert.equal(legacy.layout.visibility, "none");
  }
});

test("道路标注可在 OpenFreeMap 与天地图之间互斥切换", () => {
  const visibility = new Map<string, unknown>();
  const paint = new Map<string, unknown>();
  const layerIds = new Set<string>(Object.values(LAYER_IDS));
  const fake = {
    getLayer: (id: string) => (layerIds.has(id) ? {} : undefined),
    setLayoutProperty: (id: string, name: string, value: unknown) =>
      visibility.set(`${id}:${name}`, value),
    setPaintProperty: (id: string, name: string, value: unknown) =>
      paint.set(`${id}:${name}`, value),
  } as unknown as Parameters<typeof applyBasemap>[0];

  // 默认：矢量路名可见，两套天地图栅格注记隐藏
  applyBasemap(fake, "imagery", "openfreemap");
  assert.equal(visibility.get(`${LAYER_IDS.roadLabels}:visibility`), "visible");
  assert.equal(visibility.get(`${LAYER_IDS.imageryAnnotation}:visibility`), "none");
  assert.equal(visibility.get(`${LAYER_IDS.vectorAnnotation}:visibility`), "none");

  // 切「天地图」：影像底图配 cia，矢量路名隐藏（两套字不会叠加）
  applyBasemap(fake, "imagery", "tianditu");
  assert.equal(visibility.get(`${LAYER_IDS.roadLabels}:visibility`), "none");
  assert.equal(visibility.get(`${LAYER_IDS.imageryAnnotation}:visibility`), "visible");
  assert.equal(visibility.get(`${LAYER_IDS.vectorAnnotation}:visibility`), "none");

  // 矢量底图配 cva，不与 cia 混用
  applyBasemap(fake, "vector", "tianditu");
  assert.equal(visibility.get(`${LAYER_IDS.roadLabels}:visibility`), "none");
  assert.equal(visibility.get(`${LAYER_IDS.imageryAnnotation}:visibility`), "none");
  assert.equal(visibility.get(`${LAYER_IDS.vectorAnnotation}:visibility`), "visible");
  assert.equal(visibility.get(`${LAYER_IDS.vector}:visibility`), "visible");
  assert.equal(visibility.get(`${LAYER_IDS.imagery}:visibility`), "none");

  // 切回 OpenFreeMap：栅格注记全部隐藏，深色底字配色生效
  applyBasemap(fake, "vector", "openfreemap");
  assert.equal(visibility.get(`${LAYER_IDS.roadLabels}:visibility`), "visible");
  assert.equal(visibility.get(`${LAYER_IDS.vectorAnnotation}:visibility`), "none");
  assert.equal(paint.get(`${LAYER_IDS.roadLabels}:text-color`), "#333333");

  // 关闭：所有道路标注图层都隐藏
  applyBasemap(fake, "imagery", "off");
  assert.equal(visibility.get(`${LAYER_IDS.roadLabels}:visibility`), "none");
  assert.equal(visibility.get(`${LAYER_IDS.imageryAnnotation}:visibility`), "none");
  assert.equal(visibility.get(`${LAYER_IDS.vectorAnnotation}:visibility`), "none");
  // 底图本身不受标注开关影响
  assert.equal(visibility.get(`${LAYER_IDS.imagery}:visibility`), "visible");
});

test("道路标注默认天地图，无 key 时回落 OpenFreeMap，关闭保持关闭", () => {
  assert.equal(DEFAULT_ROAD_LABELS, "tianditu");
  assert.equal(resolveRoadLabelKind(undefined, true), "tianditu");
  assert.equal(resolveRoadLabelKind("tianditu", false), "openfreemap");
  assert.equal(resolveRoadLabelKind("off", true), "off");
  assert.equal(resolveRoadLabelKind("openfreemap", false), "openfreemap");
});

test("buildStyle 初始可见性与道路标注选项一致（天地图 / OpenFreeMap / 关闭）", () => {
  const base = getBasemaps();
  // 用一个占位栅格源模拟「配了天地图 key」时才会出现的注记图层
  const withAnnotations = {
    ...base,
    imageryAnnotation: base.esri,
    vectorAnnotation: base.esri,
  };
  const visibilityOf = (style: ReturnType<typeof buildStyle>, id: string) => {
    const layer = style.layers.find(l => l.id === id) as
      | { layout?: { visibility?: string } }
      | undefined;
    return layer?.layout?.visibility;
  };

  const tianditu = buildStyle(withAnnotations, "#0a0e17", "imagery", "tianditu");
  assert.equal(visibilityOf(tianditu, LAYER_IDS.imageryAnnotation), "visible");
  assert.equal(visibilityOf(tianditu, LAYER_IDS.vectorAnnotation), "none");
  assert.equal(visibilityOf(tianditu, LAYER_IDS.roadLabels), "none");

  const tiandituVector = buildStyle(withAnnotations, "#0a0e17", "vector", "tianditu");
  assert.equal(visibilityOf(tiandituVector, LAYER_IDS.vectorAnnotation), "visible");
  assert.equal(visibilityOf(tiandituVector, LAYER_IDS.imageryAnnotation), "none");

  const ofm = buildStyle(withAnnotations, "#0a0e17", "imagery", "openfreemap");
  assert.equal(visibilityOf(ofm, LAYER_IDS.roadLabels), "visible");
  assert.equal(visibilityOf(ofm, LAYER_IDS.imageryAnnotation), "none");
  assert.equal(visibilityOf(ofm, LAYER_IDS.vectorAnnotation), "none");

  const off = buildStyle(withAnnotations, "#0a0e17", "imagery", "off");
  assert.equal(visibilityOf(off, LAYER_IDS.roadLabels), "none");
  assert.equal(visibilityOf(off, LAYER_IDS.imageryAnnotation), "none");
  assert.equal(visibilityOf(off, LAYER_IDS.vectorAnnotation), "none");
});

test("AQI 外圈平滑衰减，中心透明度不变，缺测不插值", () => {
  const samples = Array.from({length: gridSize ** 2}, (_, i) => ({
    id: "city-" + i, name: "", lon: (i % gridSize) * gridStep, lat: Math.floor(i / gridSize) * gridStep,
    us: 70, eu: null, pm: null, time: 0,
  }));
  const { features } = airGrid(samples);
  const opacity = features.map(f => f.properties!.opacity);
  assert.equal(Math.max(...opacity), 0.48);
  assert.ok(opacity[0] < opacity[1] && opacity[1] < opacity[2]);
  assert.equal(opacity[0], opacity.at(-1));
  assert.ok(airGrid(samples.slice(1)).features.length < features.length);
});

test("文本导入汇总 GeoJSON 要素范围，保留属性", () => {
  const result = parseGisText(JSON.stringify({ type: "FeatureCollection", features: [
    { type: "Feature", properties: { name: "A" }, geometry: { type: "Point", coordinates: [110, 35] } },
    { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[111, 30], [108, 32]] } },
  ] }));
  assert.deepEqual(result.bounds, [[108, 30], [111, 35]]);
  assert.equal(result.data.features[0].properties?.name, "A");
});

test("文本导入支持集合、三维 WKT 和两种字节序的 WKB", () => {
  const wkt = "SRID=4326;GEOMETRYCOLLECTION (POINT Z(1 2 3), MULTIPOINT ((3 4),(5 6)), POLYGON ((0 0,1 0,1 1,0 0)))";
  assert.deepEqual(parseGisText(wkt).bounds, [[0, 0], [5, 6]]);
  for (const hex of ["0101000000000000000000F03F0000000000000040", "0x00000000013FF00000000000004000000000000000"]) {
    assert.deepEqual(parseGisText(hex).bounds, [[1, 2], [1, 2]]);
  }
});

test("文本导入拒绝非法格式、坐标、未闭合环与残缺或多余的字节", () => {
  for (const invalid of ["", "{}", '{"type":"Point","coordinates":["1",2]}',
    '{"type":"FeatureCollection","features":[]}', "POINT (1 2)abc", "POINT (1 xyz 2)",
    "POINT (181 0)", "POINT (1 2 3)", "LINESTRING (1 2)", "POLYGON ((0 0,1 0,1 1,0 1))",
    "01010000", "0101000000000000000000F03F000000000000004000"]) {
    assert.throws(() => parseGisText(invalid), invalid);
  }
});

test("经纬度支持常见分隔符，零经度不会被误判为 WKB", () => {
  for (const sep of [" ", "   ", "\t", ",", "，", "/", "\\", " , "]) {
    assert.deepEqual(parseGisText("120.375152" + sep + "27.381007").bounds[0], [120.375152, 27.381007]);
  }
  assert.deepEqual(parseGisText("0 -27").bounds[0], [0, -27]);
  for (const invalid of ["120,,27", "120 27 13 2", "120,91", "180.1/0", "120,27,abc"]) {
    assert.throws(() => parseGisBatch(invalid));
  }
});

test("CSV 和 TSV 按行生成独立点，支持表头、交换列顺序、引号及空行", () => {
  const csv = parseCoordinateTable('名称,纬度,经度\r\n"A,B","27","120"\r\n\r\nC,28,121\r\n');
  assert.equal(csv?.length, 2);
  assert.deepEqual(gisBounds(csv!), [[120, 27], [121, 28]]);
  for (const header of ["", "longitude\tlatitude\n", "lng\tlat\n"]) {
    const rows = parseGisBatch(header + "120\t27\n121\t28");
    assert.deepEqual(rows.map(row => row.bounds[0]), [[120, 27], [121, 28]]);
  }
  assert.throws(() => parseGisBatch("经度,纬度\n120,27\n121,abc"));
  assert.throws(() => parseGisBatch("120,27\n121,91"));
  assert.equal(parseGisBatch('{\n"type":"Point",\n"coordinates":[120,27]\n}').length, 1);
  assert.equal(parseGisBatch("POINT(1 2)\nPOINT(3 4)").length, 2);
});

test("坐标对与 CSV、TSV 保留可选高度，包含零值和负值", () => {
  for (const sep of [" ", "\t", ",", "，", "/", "\\"]) {
    const point = parseGisText(["120.375152", "27.381007", "-5.2"].join(sep));
    assert.equal(point.height, -5.2);
    assert.deepEqual(point.data.features[0].geometry, { type: "Point", coordinates: [120.375152, 27.381007, -5.2] });
  }
  const csv = parseGisBatch("高度,纬度,经度\n0,27,120\n-1.5,28,121");
  assert.deepEqual(csv.map(r => r.height), [0, -1.5]);
  const tsv = parseGisBatch("lng\tlat\taltitude\n120\t27\t12.3\n121\t28\t");
  assert.deepEqual(tsv.map(r => r.height), [12.3, undefined]);
  const mixed = parseGisBatch("120,27,35\n121,28\n122,29,0");
  assert.deepEqual(mixed.map(r => r.height), [35, undefined, 0]);
  assert.deepEqual(gisBounds(mixed), [[120, 27], [122, 29]]);
});

test("仅在球体模式悬空正高度点，贴地点、线和量测值不受影响", () => {
  const inputs = [
    "120 27 100", "121 28", "122 29 0", "123 30 -1",
    "GEOMETRYCOLLECTION (POINT M(1 2 300), POINT ZM(2 3 50 12), LINESTRING Z(1 2 60, 2 3 80))",
    '{"type":"MultiPoint","coordinates":[[3,4,60],[4,5]]}',
    "0101000080000000000000F03F00000000000000400000000000000840",
  ];
  const entries = inputs.map((text, id) => ({ ...parseGisText(text), text, id, color: "red" }));
  const { raised, ground } = gisLayerData(entries, true);
  assert.deepEqual(raised.map(p => p.height), [100, 50, 60, 3]);
  assert.deepEqual(entries.map(e => e.maxPointHeight), [100, 0, 0, 0, 50, 60, 3]);
  assert.equal(ground.features.length, 6);
  assert.equal(ground.features.filter(f => f.geometry.type === "LineString").length, 1);
  const flat = gisLayerData(entries, false);
  assert.equal(flat.raised.length, 0);
  assert.equal(flat.ground.features.length, inputs.length);
});
