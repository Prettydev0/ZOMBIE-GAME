import { WeatherType, WorldEventId, ZoneId } from './types';

export type AmbientZoneKind =
  | 'base_camp'
  | 'forest_wind'
  | 'city_echoes'
  | 'rift_hum'
  | 'cavern_echo'
  | 'hell_magma'
  | 'frost_blizzard'
  | 'biovault_hum'
  | 'arena_crowd';

export interface LocalizedAmbienceMix {
  primaryZone: AmbientZoneKind;
  label: string;
  wind: number;
  cityEcho: number;
  campfire: number;
  rift: number;
  cavern: number;
  stormRain: number;
  shelterDampen: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothFalloff(dist: number, inner: number, outer: number): number {
  if (dist <= inner) return 1;
  if (dist >= outer) return 0;
  const t = (dist - inner) / (outer - inner);
  return 1 - t * t * (3 - 2 * t);
}

export function evaluateLocalizedAmbience(
  zone: ZoneId,
  x: number,
  z: number,
  weather: WeatherType,
  isNight: boolean,
  activeEventId: WorldEventId | null,
): LocalizedAmbienceMix {
  if (zone !== 'overworld') {
    if (zone === 'dungeon_crystals' || zone === 'dungeon_void' || zone === 'dungeon_sanctuary') {
      return {
        primaryZone: 'rift_hum',
        label:
          zone === 'dungeon_crystals'
            ? 'Crystal Cavern Echoes'
            : zone === 'dungeon_void'
            ? 'Void Harmonic Rift'
            : 'Sanctuary Resonance',
        wind: 0.12,
        cityEcho: 0,
        campfire: 0,
        rift: 0.92,
        cavern: 0.72,
        stormRain: 0,
        shelterDampen: 0.85,
      };
    }
    if (zone === 'dungeon_forest') {
      return {
        primaryZone: 'forest_wind',
        label: 'Blighted Forest Canopy',
        wind: 0.82,
        cityEcho: 0,
        campfire: 0,
        rift: 0.25,
        cavern: 0.35,
        stormRain: 0,
        shelterDampen: 0.35,
      };
    }
    if (zone === 'dungeon_frost') {
      return {
        primaryZone: 'frost_blizzard',
        label: 'Frostbite Howling Gale',
        wind: 0.96,
        cityEcho: 0,
        campfire: 0,
        rift: 0.2,
        cavern: 0.48,
        stormRain: 0,
        shelterDampen: 0.2,
      };
    }
    if (zone === 'dungeon_stormfall') {
      return {
        primaryZone: 'rift_hum',
        label: 'Stormfall Tempest',
        wind: 0.86,
        cityEcho: 0,
        campfire: 0,
        rift: 0.48,
        cavern: 0.25,
        stormRain: 1.0,
        shelterDampen: 0,
      };
    }
    if (zone === 'dungeon_hell') {
      return {
        primaryZone: 'hell_magma',
        label: 'Hellfire Magma Cavern',
        wind: 0.2,
        cityEcho: 0.15,
        campfire: 0.72,
        rift: 0.35,
        cavern: 0.8,
        stormRain: 0,
        shelterDampen: 0.8,
      };
    }
    if (zone === 'dungeon_biovault') {
      return {
        primaryZone: 'biovault_hum',
        label: 'Bio-Vault Ventilation',
        wind: 0.08,
        cityEcho: 0.68,
        campfire: 0,
        rift: 0.32,
        cavern: 0.54,
        stormRain: 0,
        shelterDampen: 0.9,
      };
    }
    if (zone === 'arena') {
      return {
        primaryZone: 'arena_crowd',
        label: 'Last Stand Arena',
        wind: 0.45,
        cityEcho: 0.76,
        campfire: 0,
        rift: 0.25,
        cavern: 0.3,
        stormRain: 0,
        shelterDampen: 0.15,
      };
    }
    return {
      primaryZone: 'cavern_echo',
      label: 'Subterranean Vault Echo',
      wind: 0.1,
      cityEcho: 0.2,
      campfire: 0,
      rift: 0.22,
      cavern: 0.96,
      stormRain: 0,
      shelterDampen: 0.9,
    };
  }

  // Overworld spatial zones matching worldBuilder.ts geography:
  // 1) Survival Base & Cabin Shelter centered near (0, 0) within walls [-11.2..11.2]
  const distBase = Math.hypot(x, z);
  const insideCabin = x >= -9.4 && x <= -2.3 && z >= -8.0 && z <= -2.1;
  const shelterDampen = insideCabin ? 0.74 : smoothFalloff(distBase, 6.5, 14.5) * 0.56;
  const distFire = Math.hypot(x, z - 0.5);
  const campfire = smoothFalloff(distFire, 2.2, 12.2);

  // 2) Abandoned Highway (x = 22) + Ruined Gas Station forecourt (27.5, -26.5) + E-W Spur (z = -24, x > 10)
  const distHighwayNS = Math.abs(x - 22);
  const distHighwayEW = x > 10 && x < 64 ? Math.abs(z + 24) : 99;
  const distGasStation = Math.hypot(x - 27.5, z + 26.5);
  const highwayProx = smoothFalloff(Math.min(distHighwayNS, distHighwayEW), 4.0, 18.0);
  const stationProx = smoothFalloff(distGasStation, 5.5, 19.0);
  const cityEcho = clamp01(Math.max(highwayProx * 0.78, stationProx * 0.96));

  // 3) Rift Gate (0, 26) & Milestone Boss Monolith (-40, 18)
  const distRiftGate = Math.hypot(x, z - 26);
  const distBossMonolith = Math.hypot(x + 40, z - 18);
  const rift = clamp01(
    Math.max(
      smoothFalloff(distRiftGate, 3.5, 15.0) * 0.92,
      smoothFalloff(distBossMonolith, 4.5, 19.0) * 0.96,
    ),
  );

  // 4) Pine Forest Ring (outer forest beyond base walls and clear of paved highway)
  const forestOutward = 1 - smoothFalloff(distBase, 11.5, 29.0);
  const baseForest = clamp01(forestOutward * (1 - cityEcho * 0.62));
  const weatherWindBoost = weather === 'sandstorm' ? 0.52 : weather === 'rain' ? 0.25 : 0;
  const nightWindBoost = isNight ? 0.14 : 0;
  const wind = clamp01(
    (baseForest * 0.85 + 0.12 + weatherWindBoost + nightWindBoost) * (1 - shelterDampen * 0.52),
  );

  // 5) Heavy Storm Rain (peaks outdoors during rain or blood moon storms, muted inside shelter)
  const baseStorm =
    weather === 'rain' ? (activeEventId === 'blood_moon' ? 1.0 : 0.9) : activeEventId === 'blood_moon' ? 0.22 : 0;
  const stormRain = clamp01(baseStorm * (1 - shelterDampen * 0.55));

  // Resolve primary acoustic zone & descriptive label
  let primaryZone: AmbientZoneKind = 'forest_wind';
  let label = isNight ? 'Nocturnal Pine Wind' : 'Pine Forest Wind';

  if (campfire >= 0.45) {
    primaryZone = 'base_camp';
    label =
      weather === 'rain'
        ? 'Sheltered Campfire'
        : weather === 'sandstorm'
        ? 'Fortified Shelter'
        : 'Survival Camp & Hearth';
  } else if (rift >= 0.44) {
    primaryZone = 'rift_hum';
    label = distRiftGate < distBossMonolith ? 'Rift Gate Resonance' : 'Boss Monolith Hum';
  } else if (cityEcho >= 0.42) {
    primaryZone = 'city_echoes';
    label = weather === 'rain' ? 'Rain-Swept Highway' : 'Ruined Highway Echoes';
  } else if (weather === 'rain') {
    primaryZone = 'forest_wind';
    label = 'Heavy Storm Rain';
  } else if (weather === 'sandstorm') {
    primaryZone = 'forest_wind';
    label = 'Sandstorm Gale';
  } else if (wind < 0.36) {
    label = 'Wasteland Outskirts';
  }

  return {
    primaryZone,
    label,
    wind,
    cityEcho,
    campfire,
    rift,
    cavern: 0,
    stormRain,
    shelterDampen,
  };
}
