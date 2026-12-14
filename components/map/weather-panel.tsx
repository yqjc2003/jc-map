"use client";

/**
 * 天气面板
 *
 * - 按城市名检索：本地内置列表（70 多个主要城市）+ 天地图 / wttr.in 在线检索
 * - 选中后加入本地缓存（最多 5 个）
 * - 展示实况（温度 / 体感 / 湿度 / 风速 / 气压）+ 3 日预报
 * - 点击卡片让地图飞到该城市
 *
 * 数据源：open-meteo（见 lib/api/weather.ts），检索走 lib/api/city-search.ts
 *
 * **UI 层按新设计稿（doc/ui-design-spec.md）重写**
 *
 * 面板外壳交给 `PanelFrame`（标题 + 摘要行 + 操作组统一渲染），
 * 列表行交给 `ListRow`（两行式统一契约），本文件只负责天气面板自己的内容。
 *
 * 三个跟旧版不一样的地方，都是为了对齐规范：
 *
 * 1. **摘要行**（规范 §5.1）：计数与数据新鲜度收进头部一行，
 *    不再在内容区另起摘要块。数据新鲜度取「已加载天气里最新的 fetchedAt」——
 *    用最新而不是最旧，是因为刷新全部时各城市是串行拉的，
 *    取最新才不会让刚刷过的城市被最早的那条拖住。
 * 2. **主按钮「添加」**（规范 §2.2 第 7 条）：旧版只能点建议行，
 *    键盘用户还得先 Tab 到列表里。现在输入框右侧就是主操作，回车走同一条路径。
 * 3. **温度不再按温度着色**：新设计稿里 `.wtemp` 是纯 ink 色，
 *    层级靠字号与等宽数字表达，不靠色块（规范 §3.2 原则 2）。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconLoader2, IconMapPin, IconPlus, IconTrash } from "@/lib/icons";
import { flyToPoint } from "./camera";
import { useMap } from "./map-context";
import { PanelFrame } from "./panel-frame";
import { ListRow } from "./list-row";
import { searchCities, isSameCity, type CityInfo } from "@/lib/data/china-cities";
import {
  describeWeather,
  fetchCityWeather,
  windDirectionText,
  type CityWeather,
} from "@/lib/api/weather";
import {
  searchCitiesOnline,
  type CityCandidate,
} from "@/lib/api/city-search";
import {
  MAX_WEATHER_CITIES,
  addCity,
  loadCachedWeather,
  loadCities,
  removeCity,
  saveWeather,
  type StoredCity,
} from "@/lib/weather-cache";

/** 在线检索的防抖间隔（毫秒） */
const SEARCH_DEBOUNCE_MS = 550;

/** 触发在线检索的最少字符数 */
const MIN_SEARCH_LENGTH = 2;

/** 摘要行里「x 分钟前更新」的刷新间隔（毫秒） */
const META_TICK_MS = 60_000;

/** 候选城市（本地列表项 + 在线候选，带区县信息） */
type Suggestion = CityInfo & { district?: string };

/** 缓存城市的天气状态 */
interface CityState {
  weather: CityWeather | null;
  loading: boolean;
  error?: string;
}

export interface WeatherPanelProps {
  /** 是否展开 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
  /** 骨架：桌面卡片 / 移动抽屉，由 app/page.tsx 传入 */
  variant: "card" | "sheet";
}

export function WeatherPanel({ open, onClose, variant }: WeatherPanelProps) {
  const { map } = useMap();

  const [cities, setCities] = useState<StoredCity[]>([]);
  const [states, setStates] = useState<Record<string, CityState>>({});
  const [keyword, setKeyword] = useState("");
  const [onlineCandidates, setOnlineCandidates] = useState<CityCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 摘要行里的时钟
   *
   * 「x 分钟前更新」得自己走，否则面板开着不动就一直是同一个数字。
   * 初值 0 表示「还没走过点」，渲染时回落到 Date.now()——
   * 这样首帧（城市列表还是空的）不会用到它，也就不会和 SSR 撞出 hydration 差异。
   */
  const [nowTick, setNowTick] = useState(0);

  /** 防止重复初始化 */
  const loadedRef = useRef(false);

  /* ---------------- 拉取单个城市的天气 ---------------- */

  const loadWeather = useCallback(async (city: CityInfo) => {
    setStates((prev) => ({
      ...prev,
      [city.id]: { weather: prev[city.id]?.weather ?? null, loading: true },
    }));

    try {
      const weather = await fetchCityWeather(city);
      saveWeather(weather);
      setStates((prev) => ({
        ...prev,
        [city.id]: { weather, loading: false },
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStates((prev) => ({
        ...prev,
        [city.id]: { weather: prev[city.id]?.weather ?? null, loading: false, error: message },
      }));
    }
  }, []);

  /* ---------------- 初始化：读取本地缓存 ---------------- */

  useEffect(() => {
    if (!open || loadedRef.current) return;
    loadedRef.current = true;

    const stored = loadCities();
    setCities(stored);

    // 缓存里已有的天气直接用，不重新请求
    const initial: Record<string, CityState> = {};
    for (const city of stored) {
      initial[city.id] = { weather: loadCachedWeather(city), loading: false };
    }
    setStates(initial);

    // 没有缓存的城市才去请求
    for (const city of stored) {
      if (!initial[city.id].weather) {
        void loadWeather(city);
      }
    }
  }, [open, loadWeather]);

  /* ---------------- 摘要行的时钟 ---------------- */

  useEffect(() => {
    if (!open) return;

    setNowTick(Date.now());
    const timer = window.setInterval(() => setNowTick(Date.now()), META_TICK_MS);
    return () => window.clearInterval(timer);
  }, [open]);

  /* ---------------- 检索与添加 ---------------- */

  /**
   * 在线检索（防抖）
   *
   * 本地内置列表只覆盖 70 多个主要城市，「阳泉市」这类地级市要靠
   * 天地图行政区划搜索 + 逆地理编码才能查到（见 lib/api/city-search.ts）。
   */
  useEffect(() => {
    const key = keyword.trim();

    if (!open || key.length < MIN_SEARCH_LENGTH) {
      setOnlineCandidates([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    setOnlineCandidates([]);
    const timer = setTimeout(async () => {
      try {
        const list = await searchCitiesOnline(key);
        if (!cancelled) setOnlineCandidates(list);
      } catch {
        // 在线检索失败不影响本地匹配，静默忽略
        if (!cancelled) setOnlineCandidates([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, keyword]);

  /** 匹配结果：本地列表 + 在线检索，已添加的城市剔除 */
  const suggestions = useMemo(() => {
    const key = keyword.trim();
    if (!key) return [];

    const added = new Set(cities.map((c) => c.id));
    const merged: Suggestion[] = searchCities(key, 8).filter(
      (city) => !added.has(city.id) && !cities.some((item) => isSameCity(item, city))
    );

    for (const candidate of onlineCandidates) {
      if (added.has(candidate.id) || cities.some((city) => isSameCity(city, candidate))) continue;
      // 与本地结果指向同一个地方时不重复展示
      // 坐标接近（同一个点）或者归一化后是同一个名字（「北京」/「北京市」）
      const duplicated = merged.some(
        (item) =>
          (Math.abs(item.lon - candidate.lon) < 0.05 &&
            Math.abs(item.lat - candidate.lat) < 0.05) ||
          isSameCity(item, candidate)
      );
      if (!duplicated) merged.push(candidate);
    }

    return merged.slice(0, 10);
  }, [keyword, cities, onlineCandidates]);

  /** 主按钮可用：有词、有候选、没到上限、不在忙 */
  const canAdd =
    keyword.trim().length > 0 &&
    suggestions.length > 0 &&
    cities.length < MAX_WEATHER_CITIES &&
    !busy;

  const handleAdd = async (city: CityInfo) => {
    if (cities.length >= MAX_WEATHER_CITIES) {
      setError(`最多只能添加 ${MAX_WEATHER_CITIES} 个城市，请先移除一个`);
      return;
    }

    setError(null);
    const next = addCity(city);
    setCities(next);
    setKeyword("");
    setOnlineCandidates([]);

    await loadWeather(city);
  };

  const handleRemove = (cityId: string) => {
    setError(null);
    const next = removeCity(cityId);
    setCities(next);
    setStates((prev) => {
      const copy = { ...prev };
      delete copy[cityId];
      return copy;
    });
  };

  /** 点击卡片 → 地图飞到该城市（规范 §7.1：zoom 6.5 / 1200ms） */
  const handleLocate = (city: CityInfo) => {
    if (!map) return;
    flyToPoint(map, [city.lon, city.lat], 6.5);
  };

  /** 刷新全部 */
  const handleRefresh = async () => {
    setBusy(true);
    await Promise.all(cities.map(loadWeather));
    setBusy(false);
    setNowTick(Date.now());
  };

  /* ---------------- 头部摘要行 ---------------- */

  const meta = useMemo(() => {
    if (cities.length === 0) return "还没有添加城市";

    // 以最近一次成功更新为准。
    let latest = 0;
    for (const city of cities) {
      const fetchedAt = states[city.id]?.weather?.fetchedAt ?? 0;
      if (fetchedAt > latest) latest = fetchedAt;
    }

    const count = cities.length;
    if (cities.some((city) => states[city.id]?.loading)) return `${count} 个城市 · 正在获取…`;
    if (cities.some((city) => states[city.id]?.error)) return `${count} 个城市 · 更新失败，请刷新`;

    const now = nowTick || Date.now();
    // 面板开着不动时也要能走字，所以这里用的是 nowTick 而不是 fetchedAt
    const minutes = Math.max(0, Math.floor((now - latest) / 60_000));

    return minutes ? `${count} 个城市 · 数据 ${minutes} 分钟前更新` : `${count} 个城市 · 刚刚更新`;
  }, [cities, states, nowTick]);

  if (!open) return null;

  return (
    <PanelFrame
      title="城市天气"
      meta={meta}
      onClose={onClose}
      onRefresh={() => void handleRefresh()}
      refreshing={busy}
      refreshDisabled={cities.length === 0 || cities.some((city) => states[city.id]?.loading)}
      refreshLabel="刷新全部"
      variant={variant}
    >
      {error ? <p className="err" role="alert">{error}</p> : null}

      {/* ---------- 检索 ---------- */}
      <div className="sec">
        <div className="sec-label">检索</div>

        <div className="field-row">
          <input
            className="field"
            type="search"
            value={keyword}
            disabled={busy}
            placeholder="北京市 / Beijing"
            aria-label="检索城市"
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              // 回车与主按钮走同一条路径
              const first = suggestions[0];
              if (canAdd && first) void handleAdd(first);
            }}
          />
          <button
            type="button"
            className="btn btn--primary"
            disabled={!canAdd}
            onClick={() => {
              const first = suggestions[0];
              if (first) void handleAdd(first);
            }}
          >
            <IconPlus size={14} aria-hidden />
            添加
          </button>
        </div>

        <p className="hint">
          支持中文名与拼音，最多缓存 {MAX_WEATHER_CITIES} 个城市（保存在本机浏览器）
        </p>

        {searching ? (
          <p className="busy" role="status">
            <IconLoader2 size={12} />
            正在检索城市…
          </p>
        ) : null}

        {!busy && suggestions.length > 0 ? (
          <ul className="list">
            {suggestions.map((city) => (
              <ListRow
                key={city.id}
                title={city.name}
                sub={[city.province, city.nameEn || city.district]
                  .filter(Boolean)
                  .join(" · ")}
                hint={`添加${city.name}`}
                onClick={() => void handleAdd(city)}
              />
            ))}
          </ul>
        ) : null}

        {keyword.trim() && !searching && suggestions.length === 0 ? (
          <p className="empty" role="status">没有匹配的城市，换个中文名或拼音试试。</p>
        ) : null}
      </div>

      {/* ---------- 已添加城市 ---------- */}
      <div className="sec">
        <div className="sec-label">已添加城市</div>

        {cities.length === 0 ? (
          <p className="empty" role="status">还没有添加城市，先在上面搜索一个。</p>
        ) : (
          <div className="wlist">
            {cities.map((city) => {
              const state = states[city.id];
              const weather = state?.weather ?? null;
              const info = weather
                ? describeWeather(weather.current.weatherCode)
                : null;
              const Icon = info?.icon;

              return (
                <article key={city.id} className="wcard">
                  <div className="wcard-head">
                    <button
                      type="button"
                      className="wcity"
                      title="在地图上定位"
                      onClick={() => handleLocate(city)}
                    >
                      <IconMapPin size={13} />
                      {city.name}
                      {city.province && city.province !== city.name ? (
                        <span className="wprov">{city.province}</span>
                      ) : null}
                    </button>

                    <button
                      type="button"
                      className="ibtn ibtn--ghost"
                      aria-label={`移除${city.name}`}
                      title={`移除${city.name}`}
                      disabled={state?.loading}
                  onClick={() => handleRemove(city.id)}
                    >
                      <IconTrash size={15} />
                    </button>
                  </div>

                  {state?.loading ? (
                    <p className="busy" role="status">
                      <IconLoader2 size={12} />
                      正在获取天气…
                    </p>
                  ) : null}

                  {state?.error ? <p className="err" role="alert">天气获取失败，请稍后刷新。</p> : null}

                  {weather ? (
                    <>
                      <div className="wnow">
                        <span className="wtemp">
                          {Math.round(weather.current.temperature)}
                          <span>°C</span>
                        </span>
                        <span className="wdesc">
                          {Icon && <Icon size={18} />}
                          {info?.text}
                        </span>
                      </div>

                      <dl className="wmetrics">
                        <div className="wmetric">
                          <dt>体感</dt>
                          <dd>{Math.round(weather.current.feelsLike)}°C</dd>
                        </div>
                        <div className="wmetric">
                          <dt>湿度</dt>
                          <dd>{weather.current.humidity}%</dd>
                        </div>
                        <div className="wmetric">
                          <dt>风</dt>
                          <dd>
                            {windDirectionText(weather.current.windDirection)}{" "}
                            {Math.round(weather.current.windSpeed)} km/h
                          </dd>
                        </div>
                        <div className="wmetric">
                          <dt>气压</dt>
                          <dd>{Math.round(weather.current.pressure)} hPa</dd>
                        </div>
                      </dl>

                      {weather.daily.length > 0 ? (
                        <ul className="wforecast">
                          {weather.daily.slice(0, 3).map((day) => {
                            const DayIcon = describeWeather(day.weatherCode).icon;
                            return (
                              <li key={day.date}>
                                <span className="d">
                                  {day.date.slice(5).replace("-", "/")}
                                </span>
                                {DayIcon && <DayIcon size={14} />}
                                <span className="t">
                                  {Math.round(day.tempMin)}° ~{" "}
                                  {Math.round(day.tempMax)}°
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PanelFrame>
  );
}
