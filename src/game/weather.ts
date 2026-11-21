import { WeatherState, WeatherType, ZoneId } from './types';

export interface WeatherDef {
  id: WeatherType;
  label: string;
  shortLabel: string;
  accentHex: string;
  minDurationSeconds: number;
  maxDurationSeconds: number;
  zombieVisibilityMult: number;
  zombieSpeedMult: number;
  announcement: string;
}

export const WEATHER_ORDER: WeatherType[] = ['clear', 'rain', 'sandstorm'];

export const WEATHER_DEFS: Record<WeatherType, WeatherDef> = {
  clear: {
    id: 'clear',
    label: 'Clear Skies',
    shortLabel: 'Clear',
    accentHex: '#fbbf24',
    minDurationSeconds: 70,
    maxDurationSeconds: 125,
    zombieVisibilityMult: 1.0,
    zombieSpeedMult: 1.0,
    announcement: 'The storm subsides — skies are clearing over the valley.',
  },
  rain: {
    id: 'rain',
    label: 'Heavy Rainstorm',
    shortLabel: 'Rain',
    accentHex: '#38bdf8',
    minDurationSeconds: 50,
    maxDurationSeconds: 90,
    zombieVisibilityMult: 0.72,
    zombieSpeedMult: 0.86,
    announcement: 'Heavy rainstorm rolling in! Zombie sight (-28%) & speed (-14%) reduced.',
  },
  sandstorm: {
    id: 'sandstorm',
    label: 'Severe Sandstorm',
    shortLabel: 'Sandstorm',
    accentHex: '#d97706',
    minDurationSeconds: 45,
    maxDurationSeconds: 80,
    zombieVisibilityMult: 0.52,
    zombieSpeedMult: 0.76,
    announcement: 'Severe sandstorm sweeping the outskirts! Zombie sight (-48%) & speed (-24%) reduced.',
  },
};

function randomDurationFor(type: WeatherType, rng: () => number): number {
  const def = WEATHER_DEFS[type];
  return def.minDurationSeconds + rng() * (def.maxDurationSeconds - def.minDurationSeconds);
}

export function createInitialWeatherState(rng: () => number = Math.random): WeatherState {
  // Start with Clear Skies for a brief opening window (35–60s) before weather starts cycling
  const initialDur = 35 + rng() * 25;
  return {
    current: 'clear',
    remaining: initialDur,
    duration: initialDur,
  };
}

export function sanitizeWeatherState(raw?: Partial<WeatherState> | null): WeatherState {
  const fallback = createInitialWeatherState();
  if (!raw || typeof raw !== 'object') return fallback;

  const current: WeatherType =
    raw.current && WEATHER_ORDER.includes(raw.current) ? raw.current : 'clear';
  const def = WEATHER_DEFS[current];
  const duration =
    typeof raw.duration === 'number' && Number.isFinite(raw.duration) && raw.duration > 0
      ? Math.min(raw.duration, def.maxDurationSeconds)
      : def.maxDurationSeconds;
  const remaining =
    typeof raw.remaining === 'number' && Number.isFinite(raw.remaining) && raw.remaining > 0
      ? Math.min(raw.remaining, duration)
      : def.minDurationSeconds;

  return { current, remaining, duration };
}

/**
 * Picks the next random weather type when a weather phase completes.
 * - From 'clear': randomly picks 'rain' (55%) or 'sandstorm' (45%).
 * - From 'rain' or 'sandstorm': usually returns to 'clear' (70%), or transitions
 *   directly to the opposite storm (30%) for dynamic open-world conditions.
 */
export function pickNextWeather(current: WeatherType, rng: () => number = Math.random): WeatherType {
  const roll = rng();
  if (current === 'clear') {
    return roll < 0.55 ? 'rain' : 'sandstorm';
  }
  if (roll < 0.7) {
    return 'clear';
  }
  return current === 'rain' ? 'sandstorm' : 'rain';
}

export function tickWeather(
  state: WeatherState,
  dt: number,
  rng: () => number = Math.random,
): { changed: boolean; prev: WeatherType; next: WeatherType } {
  if (dt <= 0) {
    return { changed: false, prev: state.current, next: state.current };
  }

  state.remaining -= dt;
  if (state.remaining > 0) {
    return { changed: false, prev: state.current, next: state.current };
  }

  const prev = state.current;
  const next = pickNextWeather(prev, rng);
  const nextDuration = randomDurationFor(next, rng);
  state.current = next;
  state.duration = nextDuration;
  state.remaining = nextDuration;

  return { changed: prev !== next, prev, next };
}

export function setWeatherImmediate(
  state: WeatherState,
  next: WeatherType,
  rng: () => number = Math.random,
): void {
  const dur = randomDurationFor(next, rng);
  state.current = next;
  state.duration = dur;
  state.remaining = dur;
}

export interface WeatherGameplayModifiers {
  effectiveWeather: WeatherType;
  visibilityMult: number;
  speedMult: number;
  isStormActive: boolean;
}

/**
 * Weather only affects open-world zones ('overworld'); enclosed dungeons
 * keep standard visibility and movement speeds.
 */
export function getWeatherGameplayModifiers(
  weather: WeatherType,
  zone: ZoneId,
): WeatherGameplayModifiers {
  if (zone !== 'overworld') {
    return {
      effectiveWeather: 'clear',
      visibilityMult: 1.0,
      speedMult: 1.0,
      isStormActive: false,
    };
  }
  const def = WEATHER_DEFS[weather] ?? WEATHER_DEFS.clear;
  return {
    effectiveWeather: def.id,
    visibilityMult: def.zombieVisibilityMult,
    speedMult: def.zombieSpeedMult,
    isStormActive: def.id !== 'clear',
  };
}
