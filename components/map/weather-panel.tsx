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
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, MapPin, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useMap } from "./map-context";
import { searchCities, isSameCity, type CityInfo } from "@/lib/data/china-cities";
import {
  describeWeather,
  fetchCityWeather,
  temperatureColor,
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

/** 候选城市（本地列表项 + 在线候选，带区县信息） */
type Suggestion = CityInfo & { district?: string };

/** 缓存城市的天气状态 */
interface CityState {
  weather: CityWeather | null;
  loading: boolean;
  error?: string;
}

interface WeatherPanelProps {
  /** 是否展开 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
}

export function WeatherPanel({ open, onClose }: WeatherPanelProps) {
  const { map } = useMap();

  const [cities, setCities] = useState<StoredCity[]>([]);
  const [states, setStates] = useState<Record<string, CityState>>({});
  const [keyword, setKeyword] = useState("");
  const [onlineCandidates, setOnlineCandidates] = useState<CityCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    if (loadedRef.current) return;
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
  }, [loadWeather]);

  /* ---------------- 检索与添加 ---------------- */

  /**
   * 在线检索（防抖）
   *
   * 本地内置列表只覆盖 70 多个主要城市，「阳泉市」这类地级市要靠
   * 天地图行政区划搜索 + 逆地理编码才能查到（见 lib/api/city-search.ts）。
   */
  useEffect(() => {
    const key = keyword.trim();

    if (key.length < MIN_SEARCH_LENGTH) {
      setOnlineCandidates([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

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
  }, [keyword]);

  /** 匹配结果：本地列表 + 在线检索，已添加的城市剔除 */
  const suggestions = useMemo(() => {
    const key = keyword.trim();
    if (!key) return [];

    const added = new Set(cities.map((c) => c.id));
    const merged: Suggestion[] = searchCities(key, 8).filter(
      (city) => !added.has(city.id)
    );

    for (const candidate of onlineCandidates) {
      if (added.has(candidate.id)) continue;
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

  const handleAdd = async (city: CityInfo) => {
    if (cities.length >= MAX_WEATHER_CITIES) {
      setError(`最多只能添加 ${MAX_WEATHER_CITIES} 个城市，请先移除一个`);
      return;
    }

    setError(null);
    setBusy(true);

    const next = addCity(city);
    setCities(next);
    setKeyword("");
    setOnlineCandidates([]);

    await loadWeather(city);
    setBusy(false);
  };

  const handleRemove = (cityId: string) => {
    const next = removeCity(cityId);
    setCities(next);
    setStates((prev) => {
      const copy = { ...prev };
      delete copy[cityId];
      return copy;
    });
  };

  /** 点击卡片 → 地图飞到该城市 */
  const handleLocate = (city: CityInfo) => {
    if (!map) return;
    map.flyTo({ center: [city.lon, city.lat], zoom: 6.5, duration: 900 });
  };

  /** 刷新全部 */
  const handleRefresh = async () => {
    setBusy(true);
    for (const city of cities) {
      await loadWeather(city);
    }
    setBusy(false);
  };

  if (!open) return null;

  return (
    <aside className="service-panel" aria-label="天气">
      <header className="service-panel-header">
        <h3>城市天气</h3>
        <div className="panel-header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={handleRefresh}
            disabled={busy || cities.length === 0}
            title="刷新全部"
            aria-label="刷新全部"
          >
            {busy ? (
              <Loader2 size={15} strokeWidth={1.75} className="icon-spin" />
            ) : (
              <RefreshCw size={15} strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="关闭面板"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {error && <div className="service-error">{error}</div>}

      <div className="service-panel-body">
        <section className="service-section">
          <p className="service-hint">
            按城市名检索（支持中文名 / 拼音），最多可缓存{" "}
            {MAX_WEATHER_CITIES} 个城市（保存在浏览器本地）
          </p>

          <div className="service-row">
            <input
              className="service-input"
              value={keyword}
              placeholder="如： 北京市 / Beijing"
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && suggestions.length > 0) {
                  void handleAdd(suggestions[0]);
                }
              }}
            />
          </div>

          {suggestions.length > 0 && (
            <ul className="service-list">
              {suggestions.map((city) => {
                const detail = [city.province, city.nameEn || city.district]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <li key={city.id}>
                    <button
                      type="button"
                      className="service-list-item"
                      onClick={() => void handleAdd(city)}
                    >
                      <strong>
                        {city.name} <Plus size={12} strokeWidth={2} />
                      </strong>
                      {detail && <span>{detail}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {searching && (
            <p className="service-hint">
              <Loader2
                size={12}
                strokeWidth={1.75}
                className="icon-spin"
                style={{ verticalAlign: "-2px", marginRight: 4 }}
              />
              正在在线检索…
            </p>
          )}

          {keyword.trim() &&
            !searching &&
            suggestions.length === 0 && (
              <p className="service-hint">
                没有匹配的城市（支持中文名 / 拼音，如「北京市」「Beijing」）
              </p>
            )}
        </section>

        <section className="service-section">
          {cities.length === 0 && (
            <p className="service-hint">还没有添加城市，先在上面搜索一个。</p>
          )}

          <div className="weather-list">
            {cities.map((city) => {
              const state = states[city.id];
              const weather = state?.weather;
              const info = weather
                ? describeWeather(weather.current.weatherCode)
              : null;
              const Icon = info?.icon;

              return (
                <article key={city.id} className="weather-card">
                  <header className="weather-card-head">
                    <button
                      type="button"
                      className="weather-card-name"
                      onClick={() => handleLocate(city)}
                      title="在地图上定位"
                    >
                      <MapPin size={13} strokeWidth={1.75} />
                      {city.name}
                      {city.province && city.province !== city.name && (
                        <span className="weather-card-province">{city.province}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleRemove(city.id)}
                      title="移除该城市"
                      aria-label={`移除 ${city.name}`}
                    >
                      <Trash2 size={14} strokeWidth={1.75} />
                    </button>
                  </header>

                  {state?.loading && !weather && (
                    <div className="weather-loading">
                      <Loader2 size={14} strokeWidth={1.75} className="icon-spin" />
                      加载中…
                    </div>
                  )}

                  {state?.error && (
                    <p className="weather-error">{state.error}</p>
                  )}

                  {weather && (
                    <>
                      <div className="weather-now">
                        <div
                          className="weather-temp"
                          style={{ color: temperatureColor(weather.current.temperature) }}
                        >
                          {Math.round(weather.current.temperature)}
                          <span className="weather-unit">°C</span>
                        </div>
                        <div className="weather-desc">
                          {Icon && <Icon size={18} strokeWidth={1.75} />}
                          <span>{info?.text}</span>
                        </div>
                      </div>

                      <dl className="weather-metrics">
                        <div>
                          <dt>体感</dt>
                          <dd>{Math.round(weather.current.feelsLike)}°C</dd>
                        </div>
                        <div>
                          <dt>湿度</dt>
                          <dd>{weather.current.humidity}%</dd>
                        </div>
                        <div>
                          <dt>风</dt>
                          <dd>
                            {windDirectionText(weather.current.windDirection)}{" "}
                            {Math.round(weather.current.windSpeed)} km/h
                          </dd>
                        </div>
                        <div>
                          <dt>气压</dt>
                          <dd>{Math.round(weather.current.pressure)} hPa</dd>
                        </div>
                      </dl>

                      {weather.daily.length > 0 && (
                        <ul className="weather-forecast">
                          {weather.daily.slice(0, 3).map((day) => {
                            const dayInfo = describeWeather(day.weatherCode);
                            const DayIcon = dayInfo.icon;
                            return (
                              <li key={day.date}>
                                <span className="weather-day">
                                  {day.date.slice(5).replace("-", "/")}
                                </span>
                                {DayIcon && <DayIcon size={14} strokeWidth={1.75} />}
                                <span className="weather-range">
                                  {Math.round(day.tempMin)}° ~ {Math.round(day.tempMax)}°
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
}
