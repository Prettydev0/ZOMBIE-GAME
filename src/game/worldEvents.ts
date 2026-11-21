import {
  ActiveWorldEventState,
  NextWorldEventInfo,
  ResourceKey,
  WorldEventBannerInfo,
  WorldEventHudInfo,
  WorldEventId,
  WorldEventsSaveState,
} from './types';

export interface WorldEventDef {
  id: WorldEventId;
  title: string;
  subtitle: string;
  discoveryHint: string;
  intervalSeconds: number;
  durationSeconds: number;
  cooldownSeconds: number;
  accentHex: string;
  isSpatial: boolean;
  defaultGoal: number;
  discoveryRadius: number;
  rewards: {
    coins: number;
    xp: number;
    ammo: number;
    resources: Partial<Record<ResourceKey, number>>;
  };
}

export const WORLD_EVENT_ORDER: WorldEventId[] = [
  'airplane_crash',
  'toxic_fog',
  'blood_moon',
  'secret_bunker',
  'mutant_hunt',
  'zombie_king',
];

export const WORLD_EVENT_CLEARINGS: readonly { x: number; z: number; name: string }[] = [
  { x: 40, z: -6, name: 'East Valley Clearing' },
  { x: -28, z: -42, name: 'Northwest Ridge' },
  { x: -24, z: 42, name: 'South Basin' },
  { x: -44, z: -8, name: 'West Timberland' },
  { x: 2, z: -46, name: 'Northern Plateau' },
  { x: 38, z: -42, name: 'Northeast Outskirts' },
];

export const WORLD_EVENT_DEFS: Record<WorldEventId, WorldEventDef> = {
  airplane_crash: {
    id: 'airplane_crash',
    title: 'Cargo Plane Crash',
    subtitle: 'Wreckage smoking in the outskirts — recover emergency supply crates!',
    discoveryHint: 'Smoldering fuselage spotted nearby! Search the Crash Crates.',
    intervalSeconds: 30 * 60, // Every 30 minutes
    durationSeconds: 420,
    cooldownSeconds: 60,
    accentHex: '#f59e0b',
    isSpatial: true,
    defaultGoal: 3,
    discoveryRadius: 17,
    rewards: {
      coins: 320,
      xp: 1200,
      ammo: 45,
      resources: { scrap: 6, worldCrystals: 3 },
    },
  },
  toxic_fog: {
    id: 'toxic_fog',
    title: 'Toxic Spore Fog',
    subtitle: 'Dense green bio-mist rolling over a sector — harvest rare Bio Samples!',
    discoveryHint: 'You entered a Toxic Fog pocket! Harvest Mutagen Nodes before dispersion.',
    intervalSeconds: 45 * 60, // Every 45 minutes
    durationSeconds: 360,
    cooldownSeconds: 60,
    accentHex: '#4ade80',
    isSpatial: true,
    defaultGoal: 4,
    discoveryRadius: 16,
    rewards: {
      coins: 380,
      xp: 1650,
      ammo: 30,
      resources: { bioEssence: 2, herbs: 5, worldCrystals: 3 },
    },
  },
  blood_moon: {
    id: 'blood_moon',
    title: 'Blood Moon Rising',
    subtitle: 'A crimson moon stains the sky! Slay empowered Blood Moon infected.',
    discoveryHint: 'The sky turns blood-red as feral hordes surge across the valley!',
    intervalSeconds: 60 * 60, // Every 60 minutes
    durationSeconds: 300,
    cooldownSeconds: 60,
    accentHex: '#ef4444',
    isSpatial: false,
    defaultGoal: 8,
    discoveryRadius: 999,
    rewards: {
      coins: 520,
      xp: 2600,
      ammo: 60,
      resources: { worldCrystals: 5, zombieCore: 4 },
    },
  },
  secret_bunker: {
    id: 'secret_bunker',
    title: 'Secret Survival Bunker',
    subtitle: 'Hidden concrete bunker unsealed! Unlock the blast door and loot its vault.',
    discoveryHint: 'Discovered a hidden reinforced Bunker entrance! Override the lock terminal.',
    intervalSeconds: 90 * 60, // Every 90 minutes
    durationSeconds: 480,
    cooldownSeconds: 60,
    accentHex: '#38bdf8',
    isSpatial: true,
    defaultGoal: 3,
    discoveryRadius: 17,
    rewards: {
      coins: 720,
      xp: 3600,
      ammo: 80,
      resources: { scrap: 8, manaCrystals: 3, bigCrystals: 1 },
    },
  },
  mutant_hunt: {
    id: 'mutant_hunt',
    title: 'Apex Mutant Hunt',
    subtitle: 'A mutated juggernaut stalks the sector! Hunt down the Apex Mutant.',
    discoveryHint: 'Seismic bio-signatures detected! Confront the Apex Mutant.',
    intervalSeconds: 120 * 60, // Every 120 minutes
    durationSeconds: 420,
    cooldownSeconds: 60,
    accentHex: '#a3e635',
    isSpatial: true,
    defaultGoal: 1,
    discoveryRadius: 18,
    rewards: {
      coins: 1100,
      xp: 5500,
      ammo: 90,
      resources: { zombieCore: 6, bigCrystals: 2, bioEssence: 2 },
    },
  },
  zombie_king: {
    id: 'zombie_king',
    title: 'The Zombie King',
    subtitle: 'An armored sovereign undead warlord & royal guard have marched out!',
    discoveryHint: 'The crowned Zombie King approaches with his undead retinue!',
    intervalSeconds: 180 * 60, // Every 180 minutes
    durationSeconds: 480,
    cooldownSeconds: 60,
    accentHex: '#c084fc',
    isSpatial: true,
    defaultGoal: 1,
    discoveryRadius: 19,
    rewards: {
      coins: 1850,
      xp: 9500,
      ammo: 120,
      resources: { bigCrystals: 3, manaCrystals: 5, demonSkulls: 2 },
    },
  },
};

export function createInitialWorldEventsState(): WorldEventsSaveState {
  return {
    timers: {
      airplane_crash: 0,
      toxic_fog: 0,
      blood_moon: 0,
      secret_bunker: 0,
      mutant_hunt: 0,
      zombie_king: 0,
    },
    cooldowns: {
      airplane_crash: 0,
      toxic_fog: 0,
      blood_moon: 0,
      secret_bunker: 0,
      mutant_hunt: 0,
      zombie_king: 0,
    },
    activeEvent: null,
    pendingQueue: [],
    completedCounts: {
      airplane_crash: 0,
      toxic_fog: 0,
      blood_moon: 0,
      secret_bunker: 0,
      mutant_hunt: 0,
      zombie_king: 0,
    },
    interEventCooldown: 0,
  };
}

export function sanitizeWorldEventsState(raw?: Partial<WorldEventsSaveState> | null): WorldEventsSaveState {
  const base = createInitialWorldEventsState();
  if (!raw || typeof raw !== 'object') return base;

  const timers = { ...base.timers };
  const cooldowns = { ...base.cooldowns };
  const completedCounts = { ...base.completedCounts };

  for (const id of WORLD_EVENT_ORDER) {
    const t = raw.timers?.[id];
    if (typeof t === 'number' && Number.isFinite(t) && t >= 0) {
      timers[id] = Math.min(t, WORLD_EVENT_DEFS[id].intervalSeconds);
    }
    const cd = raw.cooldowns?.[id];
    if (typeof cd === 'number' && Number.isFinite(cd) && cd >= 0) {
      cooldowns[id] = cd;
    }
    const cc = raw.completedCounts?.[id];
    if (typeof cc === 'number' && Number.isFinite(cc) && cc >= 0) {
      completedCounts[id] = Math.floor(cc);
    }
  }

  let activeEvent: ActiveWorldEventState | null = null;
  if (raw.activeEvent && WORLD_EVENT_ORDER.includes(raw.activeEvent.id)) {
    const a = raw.activeEvent;
    const def = WORLD_EVENT_DEFS[a.id];
    activeEvent = {
      id: a.id,
      remaining:
        typeof a.remaining === 'number' && Number.isFinite(a.remaining) && a.remaining > 0
          ? Math.min(a.remaining, def.durationSeconds)
          : def.durationSeconds,
      maxDuration: def.durationSeconds,
      discovered: Boolean(a.discovered),
      progress: typeof a.progress === 'number' && Number.isFinite(a.progress) ? Math.max(0, a.progress) : 0,
      goal: typeof a.goal === 'number' && a.goal > 0 ? a.goal : def.defaultGoal,
      x: typeof a.x === 'number' && Number.isFinite(a.x) ? a.x : WORLD_EVENT_CLEARINGS[0].x,
      z: typeof a.z === 'number' && Number.isFinite(a.z) ? a.z : WORLD_EVENT_CLEARINGS[0].z,
      seed: typeof a.seed === 'number' && Number.isFinite(a.seed) ? a.seed : 1,
      lootedIds: Array.isArray(a.lootedIds) ? [...a.lootedIds] : [],
      bunkerUnlocked: Boolean(a.bunkerUnlocked),
      bossDefeated: Boolean(a.bossDefeated),
      rewardsClaimed: Boolean(a.rewardsClaimed),
    };
  }

  const seen = new Set<WorldEventId>();
  const pendingQueue: WorldEventId[] = [];
  if (Array.isArray(raw.pendingQueue)) {
    for (const id of raw.pendingQueue) {
      if (WORLD_EVENT_ORDER.includes(id) && activeEvent?.id !== id && !seen.has(id)) {
        seen.add(id);
        pendingQueue.push(id);
      }
    }
  }

  return {
    timers,
    cooldowns,
    activeEvent,
    pendingQueue,
    completedCounts,
    interEventCooldown:
      typeof raw.interEventCooldown === 'number' && Number.isFinite(raw.interEventCooldown) && raw.interEventCooldown >= 0
        ? raw.interEventCooldown
        : 0,
  };
}

export interface WorldEventTickResult {
  started: WorldEventId | null;
  expired: WorldEventId | null;
  queued: WorldEventId[];
}

export interface ClearingCoord {
  x: number;
  z: number;
}

export function pickEventClearing(seed: number, playerX = 0, playerZ = 0): ClearingCoord {
  const candidates = WORLD_EVENT_CLEARINGS.filter(
    (c) => Math.hypot(c.x - playerX, c.z - playerZ) >= 16,
  );
  const pool = candidates.length > 0 ? candidates : WORLD_EVENT_CLEARINGS;
  const idx = Math.abs(Math.floor(seed)) % pool.length;
  return { x: pool[idx].x, z: pool[idx].z };
}

export function createActiveEventState(
  id: WorldEventId,
  seed: number,
  playerX = 0,
  playerZ = 0,
): ActiveWorldEventState {
  const def = WORLD_EVENT_DEFS[id];
  const clearing = def.isSpatial ? pickEventClearing(seed, playerX, playerZ) : { x: 0, z: 0 };
  return {
    id,
    remaining: def.durationSeconds,
    maxDuration: def.durationSeconds,
    discovered: !def.isSpatial, // Global events like Blood Moon are immediately visible to everyone
    progress: 0,
    goal: def.defaultGoal,
    x: clearing.x,
    z: clearing.z,
    seed,
    lootedIds: [],
    bunkerUnlocked: false,
    bossDefeated: false,
    rewardsClaimed: false,
  };
}

/**
 * Pure deterministic scheduler tick for all 6 world events.
 * Enforces strict single-active-event mutex, duplicate-free FIFO queue,
 * independent interval timers, and cooldown handling across scenes.
 */
export function tickWorldEvents(
  state: WorldEventsSaveState,
  dt: number,
  options?: { playerX?: number; playerZ?: number; seedBase?: number },
): WorldEventTickResult {
  const res: WorldEventTickResult = {
    started: null,
    expired: null,
    queued: [],
  };

  if (dt <= 0) return res;

  if (state.interEventCooldown > 0) {
    state.interEventCooldown = Math.max(0, state.interEventCooldown - dt);
  }

  for (const id of WORLD_EVENT_ORDER) {
    if (state.cooldowns[id] > 0) {
      state.cooldowns[id] = Math.max(0, state.cooldowns[id] - dt);
    }
  }

  // Advance active event countdown
  if (state.activeEvent) {
    state.activeEvent.remaining -= dt;
    if (state.activeEvent.remaining <= 0) {
      const endedId = state.activeEvent.id;
      state.activeEvent = null;
      state.cooldowns[endedId] = WORLD_EVENT_DEFS[endedId].cooldownSeconds;
      state.interEventCooldown = 8;
      res.expired = endedId;
    }
  }

  // Advance all 6 independent timers (do not advance timer for the currently active event)
  for (const id of WORLD_EVENT_ORDER) {
    if (state.activeEvent?.id === id) continue;
    state.timers[id] += dt;
    const interval = WORLD_EVENT_DEFS[id].intervalSeconds;
    if (state.timers[id] >= interval) {
      state.timers[id] -= interval;
      if (!state.pendingQueue.includes(id)) {
        state.pendingQueue.push(id);
        res.queued.push(id);
      }
    }
  }

  // If no event is active and global cooldown elapsed, pop next eligible event from FIFO queue
  if (!state.activeEvent && state.interEventCooldown <= 0 && state.pendingQueue.length > 0) {
    const readyIdx = state.pendingQueue.findIndex((id) => state.cooldowns[id] <= 0);
    if (readyIdx !== -1) {
      const [nextId] = state.pendingQueue.splice(readyIdx, 1);
      const seed = (options?.seedBase ?? Math.floor(Date.now() % 100000)) + state.completedCounts[nextId] * 37 + WORLD_EVENT_ORDER.indexOf(nextId);
      state.activeEvent = createActiveEventState(
        nextId,
        seed,
        options?.playerX ?? 0,
        options?.playerZ ?? 0,
      );
      res.started = nextId;
    }
  }

  return res;
}

export function triggerWorldEventNow(
  state: WorldEventsSaveState,
  id: WorldEventId,
  playerX = 0,
  playerZ = 0,
): { started: boolean; queued: boolean } {
  if (state.activeEvent) {
    if (state.activeEvent.id === id || state.pendingQueue.includes(id)) {
      return { started: false, queued: false };
    }
    state.pendingQueue.push(id);
    return { started: false, queued: true };
  }
  state.pendingQueue = state.pendingQueue.filter((q) => q !== id);
  state.timers[id] = 0;
  state.interEventCooldown = 0;
  const seed = Math.floor(Date.now() % 100000) + state.completedCounts[id] * 37;
  state.activeEvent = createActiveEventState(id, seed, playerX, playerZ);
  return { started: true, queued: false };
}

export function completeActiveWorldEvent(state: WorldEventsSaveState): WorldEventId | null {
  if (!state.activeEvent) return null;
  const id = state.activeEvent.id;
  state.completedCounts[id] = (state.completedCounts[id] ?? 0) + 1;
  state.cooldowns[id] = WORLD_EVENT_DEFS[id].cooldownSeconds;
  state.interEventCooldown = 8;
  state.activeEvent = null;
  return id;
}

export function buildWorldEventHudInfo(state: WorldEventsSaveState): WorldEventHudInfo | null {
  if (!state.activeEvent) return null;
  const def = WORLD_EVENT_DEFS[state.activeEvent.id];
  return {
    id: state.activeEvent.id,
    title: def.title,
    subtitle: def.subtitle,
    accentHex: def.accentHex,
    remainingSeconds: Math.max(0, Math.ceil(state.activeEvent.remaining)),
    maxDuration: state.activeEvent.maxDuration,
    discovered: state.activeEvent.discovered,
    progress: state.activeEvent.progress,
    goal: state.activeEvent.goal,
    x: state.activeEvent.x,
    z: state.activeEvent.z,
    isSpatial: def.isSpatial,
    pendingCount: state.pendingQueue.length,
  };
}

export function buildEventBanner(
  id: WorldEventId,
  discoveredByProximity: boolean,
  nonce: number,
): WorldEventBannerInfo {
  const def = WORLD_EVENT_DEFS[id];
  return {
    id,
    title: discoveredByProximity ? `${def.title} Discovered!` : `World Event: ${def.title}`,
    subtitle: discoveredByProximity ? def.discoveryHint : def.subtitle,
    accentHex: def.accentHex,
    discoveredByProximity,
    nonce,
  };
}

export function getNextScheduledWorldEventInfo(state: WorldEventsSaveState): NextWorldEventInfo {
  if (state.pendingQueue.length > 0) {
    const nextId = state.pendingQueue[0];
    const def = WORLD_EVENT_DEFS[nextId];
    const remaining = state.activeEvent
      ? Math.max(0, state.activeEvent.remaining + Math.max(8, state.cooldowns[nextId]))
      : Math.max(state.interEventCooldown, state.cooldowns[nextId]);
    return {
      id: nextId,
      title: def.title,
      accentHex: def.accentHex,
      remainingSeconds: Math.max(0, Math.ceil(remaining)),
      queueCount: state.pendingQueue.length,
    };
  }

  let bestId: WorldEventId = WORLD_EVENT_ORDER[0];
  let bestRemaining = Infinity;
  for (const id of WORLD_EVENT_ORDER) {
    if (state.activeEvent?.id === id) continue;
    const def = WORLD_EVENT_DEFS[id];
    const rem = Math.max(0, def.intervalSeconds - (state.timers[id] ?? 0));
    if (rem < bestRemaining) {
      bestRemaining = rem;
      bestId = id;
    }
  }
  const def = WORLD_EVENT_DEFS[bestId];
  return {
    id: bestId,
    title: def.title,
    accentHex: def.accentHex,
    remainingSeconds: Math.max(0, Math.ceil(bestRemaining)),
    queueCount: state.pendingQueue.length,
  };
}

export function fastForwardWorldEventTimers(
  state: WorldEventsSaveState,
  seconds: number,
  playerX = 0,
  playerZ = 0,
): WorldEventTickResult {
  const step = Math.max(0, seconds);
  if (step <= 0) return { started: null, expired: null, queued: [] };
  return tickWorldEvents(state, step, { playerX, playerZ });
}
