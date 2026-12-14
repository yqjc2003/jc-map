import type { Location } from "./observations";

export interface AirSample extends Location {
  id: string;
  name: string;
  us: number | null;
  eu: number | null;
  pm: number | null;
  time: number;
}

export interface AirReport {
  samples: AirSample[];
  center?: Location;
  fetched: number;
}

export const gridSize = 5;
export const gridStep = 0.5;
export const airBands = [
  [50, "#269356", "0–50"],
  [100, "#e7be2f", "51–100"],
  [150, "#ea8128", "101–150"],
  [200, "#dd423c", "151–200"],
  [300, "#9450ae", "201–300"],
  [Infinity, "#862854", "301+"],
] as const;

export function airColor(us: number | null) {
  return us === null ? "#8994a1" : airBands.find(([max]) => us <= max)![1];
}
