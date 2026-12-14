export interface Location {
  lon: number;
  lat: number;
}

export interface Flight extends Location {
  hex: string;
  flight?: string;
  t?: string;
  alt_baro?: number | "ground";
  gs?: number;
  track?: number;
  squawk?: string;
  emergency?: string;
  seen_pos?: number;
}

export interface Flights {
  source: string;
  now: number;
  radius: number;
  limited: boolean;
  center: Location;
  aircraft: Flight[];
}

export const quakeLevels = ["significant", "4.5", "2.5", "1.0", "all"];
export const quakePeriods = ["hour", "day", "week", "month"];

export interface Quake extends Location {
  id: string;
  mag: number | null;
  place: string;
  time: number;
  depth: number | null;
  alert: string | null;
  url: string;
  tsunami: number;
  mmi: number | null;
}

export interface Quakes {
  generated: number;
  events: Quake[];
}

export const signals = { r: "红色", o: "橙色", y: "黄色", b: "蓝色" };
export type Severity = keyof typeof signals;
export type Alarm = {
  id: string;
  title: string;
  region: string;
  time: string;
  url: string;
  level: Severity | null;
};
export interface Alarms {
  count: number;
  items: Alarm[];
  provinces: Alarm[];
  stats: Record<"province" | "city" | "county", Record<Severity, number>>;
  fetched: number;
  stale: boolean;
}

export interface RadarFrame {
  time: number;
  path: string;
}
export interface RadarSeries {
  provider: "nmc" | "rainviewer";
  frames: RadarFrame[];
  stale: boolean;
}
