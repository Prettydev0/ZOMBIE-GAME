import { QUESTS, createInitialSaveData } from './catalog';
import { sanitizePetsState } from './pets';
import { resolveEffectiveGraphicsQuality, sanitizeGameSettings, sanitizeHudLayout } from './settings';
import { ResourceKey, SaveData, ZoneId } from './types';
import { sanitizeWeatherState } from './weather';
import { sanitizeWorldEventsState } from './worldEvents';

const SAVE_KEY = 'survivors_adventure_save_v1';
const SAVE_BACKUP_KEY = 'survivors_adventure_save_v1_bak';

const ZONE_MIGRATION: Record<string, ZoneId> = {
  overworld: 'overworld',
  dungeon_crystals: 'dungeon_crystals',
  dungeon_underworld: 'dungeon_underworld',
  dungeon_hell: 'dungeon_hell',
  dungeon_frost: 'dungeon_frost',
  dungeon_forest: 'dungeon_forest',
  dungeon_biovault: 'dungeon_biovault',
  dungeon_tomb: 'dungeon_tomb',
  dungeon_cathedral: 'dungeon_tomb',
  dungeon_stormfall: 'dungeon_stormfall',
  dungeon_rift: 'dungeon_stormfall',
  dungeon_void: 'dungeon_void',
  dungeon_astral: 'dungeon_void',
  dungeon_sanctuary: 'dungeon_sanctuary',
  dungeon_final: 'dungeon_sanctuary',
  dungeon_eternity: 'dungeon_sanctuary',
};

const RESOURCE_MIGRATION: Record<string, ResourceKey> = {
  bioCores: 'bioEssence',
  relicShards: 'ancientRelics',
  hellEmbers: 'hellCrystals',
  cryoEssence: 'frostShards',
  riftShards: 'stormEssence',
  astralCores: 'voidCrystals',
  eternalCrowns: 'lifeEssence',
};

const QUEST_MIGRATION: Record<string, string> = {
  q5b_biovault: 'q12_biovault',
  q7b_cathedral: 'q13_tomb',
  q11_final_unlock: 'q16_sanctuary_cure',
  q12_elixir_cure: 'q16_sanctuary_cure',
  q13_rift: 'q14_stormfall',
  q14_astral: 'q15_void',
  q15_eternity: 'q16_sanctuary_cure',
};

function isValidSave(data: unknown): data is SaveData {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<SaveData>;
  return (
    typeof d.version === 'number' &&
    typeof d.playerLevel === 'number' &&
    typeof d.coins === 'number' &&
    !!d.inventory &&
    !!d.baseUpgrades &&
    Array.isArray(d.allies) &&
    Array.isArray(d.quests) &&
    !!d.story
  );
}

export function mergeWithDefaults(parsed: SaveData): SaveData {
  const base = createInitialSaveData();

  // Migrate quest IDs cleanly without wiping v1/v2/v3 completion
  const existingQuestMap = new Map<string, SaveData['quests'][number]>();
  for (const q of parsed.quests || []) {
    const mappedId = QUEST_MIGRATION[q.id] ?? q.id;
    const prev = existingQuestMap.get(mappedId);
    if (!prev || q.completed || q.claimed || q.progress > prev.progress) {
      existingQuestMap.set(mappedId, { ...q, id: mappedId });
    }
  }
  const mergedQuests = QUESTS.map((qDef) => {
    const prev = existingQuestMap.get(qDef.id);
    return prev ? { ...prev } : { id: qDef.id, progress: 0, completed: false, claimed: false };
  });

  // Backfill defeatedMilestoneBosses for v1 saves so past milestones don't ambush unexpectedly
  const migratedMilestones = Array.isArray(parsed.defeatedMilestoneBosses)
    ? [...parsed.defeatedMilestoneBosses]
    : [];
  if (typeof parsed.version === 'number' && parsed.version < 2 && parsed.playerLevel >= 25) {
    for (let m = 25; m < parsed.playerLevel; m += 25) {
      if (!migratedMilestones.includes(m)) migratedMilestones.push(m);
    }
  }

  // Migrate zone ID & defeated bosses map
  const migratedZone: ZoneId = ZONE_MIGRATION[String(parsed.currentZone)] ?? 'overworld';
  const migratedBosses: Partial<Record<ZoneId, boolean>> = {};
  if (parsed.story?.bossesDefeated) {
    for (const [rawKey, val] of Object.entries(parsed.story.bossesDefeated)) {
      const mapped = ZONE_MIGRATION[rawKey];
      if (mapped && val) migratedBosses[mapped] = true;
    }
  }

  // Migrate resources map (preserving old + mapped counts)
  const migratedResources = { ...base.inventory.resources };
  const rawResources = (parsed.inventory?.resources ?? {}) as Record<string, number>;
  for (const [rawKey, amt] of Object.entries(rawResources)) {
    if (typeof amt !== 'number' || !Number.isFinite(amt)) continue;
    const targetKey = RESOURCE_MIGRATION[rawKey] ?? (rawKey as ResourceKey);
    if (targetKey in migratedResources) {
      migratedResources[targetKey] = Math.max(migratedResources[targetKey], amt);
    }
  }

  const legacyGraphics = parsed.graphics || base.graphics;
  const legacyTouch =
    typeof parsed.touchControlsEnabled === 'boolean'
      ? parsed.touchControlsEnabled
      : base.touchControlsEnabled;
  const mergedSettings = sanitizeGameSettings(parsed.settings, legacyGraphics, legacyTouch);
  const effectiveGraphics = resolveEffectiveGraphicsQuality(mergedSettings);
  const isReturningProgressSave =
    (typeof parsed.killsTotal === 'number' && parsed.killsTotal > 0) ||
    (typeof parsed.playerLevel === 'number' && parsed.playerLevel > 1) ||
    (typeof parsed.version === 'number' && parsed.version < 5);

  return {
    ...base,
    ...parsed,
    version: 6,
    currentZone: migratedZone === 'arena' ? 'overworld' : migratedZone,
    worldTimeHours:
      typeof parsed.worldTimeHours === 'number' && Number.isFinite(parsed.worldTimeHours)
        ? ((parsed.worldTimeHours % 24) + 24) % 24
        : base.worldTimeHours,
    torchOn: typeof parsed.torchOn === 'boolean' ? parsed.torchOn : base.torchOn,
    defeatedMilestoneBosses: migratedMilestones,
    inventory: {
      ...base.inventory,
      ...parsed.inventory,
      adrenalineShots: typeof parsed.inventory?.adrenalineShots === 'number' ? parsed.inventory.adrenalineShots : 0,
      weaponMag: { ...base.inventory.weaponMag, ...(parsed.inventory?.weaponMag || {}) },
      resources: migratedResources,
    },
    equipment: {
      ...base.equipment,
      ...(parsed.equipment || {}),
    },
    baseUpgrades: {
      ...base.baseUpgrades,
      ...(parsed.baseUpgrades || {}),
      garden: typeof parsed.baseUpgrades?.garden === 'number' ? parsed.baseUpgrades.garden : 0,
      workshop: typeof parsed.baseUpgrades?.workshop === 'number' ? parsed.baseUpgrades.workshop : 0,
    },
    quests: mergedQuests,
    story: {
      ...base.story,
      ...parsed.story,
      bossesDefeated: migratedBosses,
    },
    audio: {
      ...base.audio,
      ...(parsed.audio || {}),
      masterVolume: typeof parsed.audio?.masterVolume === 'number' ? parsed.audio.masterVolume : 1.0,
      menuMusicVolume: typeof parsed.audio?.menuMusicVolume === 'number' ? parsed.audio.menuMusicVolume : 0.62,
      narrationVolume: typeof parsed.audio?.narrationVolume === 'number' ? parsed.audio.narrationVolume : 0.95,
      weaponVolume: typeof parsed.audio?.weaponVolume === 'number' ? parsed.audio.weaponVolume : 0.85,
      zombieVolume: typeof parsed.audio?.zombieVolume === 'number' ? parsed.audio.zombieVolume : 0.82,
      bassLevel: typeof parsed.audio?.bassLevel === 'number' ? parsed.audio.bassLevel : 0.78,
    },
    graphics: effectiveGraphics,
    touchControlsEnabled: mergedSettings.controls.touchControlsEnabled,
    worldEvents: sanitizeWorldEventsState(parsed.worldEvents),
    weather: sanitizeWeatherState(parsed.weather),
    introCompleted:
      typeof parsed.introCompleted === 'boolean' ? parsed.introCompleted : isReturningProgressSave,
    tutorialCompleted:
      typeof parsed.tutorialCompleted === 'boolean' ? parsed.tutorialCompleted : isReturningProgressSave,
    tutorialStep:
      typeof parsed.tutorialStep === 'number' && Number.isFinite(parsed.tutorialStep)
        ? Math.max(0, Math.min(6, Math.floor(parsed.tutorialStep)))
        : 0,
    firstRareWeaponCollected:
      typeof parsed.firstRareWeaponCollected === 'boolean'
        ? parsed.firstRareWeaponCollected
        : (parsed.inventory?.ownedWeapons || []).includes('valkyrie_carbine'),
    earlyMiniBossDefeated: Boolean(parsed.earlyMiniBossDefeated),
    settings: mergedSettings,
    hudLayout: sanitizeHudLayout(parsed.hudLayout),
    throwables: {
      grenade: typeof parsed.throwables?.grenade === 'number' ? Math.max(0, parsed.throwables.grenade) : (base.throwables?.grenade ?? 2),
      molotov: typeof parsed.throwables?.molotov === 'number' ? Math.max(0, parsed.throwables.molotov) : (base.throwables?.molotov ?? 1),
      decoy: typeof parsed.throwables?.decoy === 'number' ? Math.max(0, parsed.throwables.decoy) : (base.throwables?.decoy ?? 1),
    },
    equippedThrowable:
      parsed.equippedThrowable === 'molotov' || parsed.equippedThrowable === 'decoy'
        ? parsed.equippedThrowable
        : 'grenade',
    weaponMods: parsed.weaponMods && typeof parsed.weaponMods === 'object' ? { ...parsed.weaponMods } : {},
    baseTraps: {
      barbedWire: typeof parsed.baseTraps?.barbedWire === 'number' ? Math.max(0, Math.min(4, parsed.baseTraps.barbedWire)) : 0,
      shockPylons: typeof parsed.baseTraps?.shockPylons === 'number' ? Math.max(0, Math.min(2, parsed.baseTraps.shockPylons)) : 0,
      mines: typeof parsed.baseTraps?.mines === 'number' ? Math.max(0, Math.min(4, parsed.baseTraps.mines)) : 0,
    },
    bikeRepaired: Boolean(parsed.bikeRepaired),
    bikeFuel: typeof parsed.bikeFuel === 'number' && Number.isFinite(parsed.bikeFuel) ? Math.max(0, Math.min(100, parsed.bikeFuel)) : 100,
    nightmareMode: Boolean(parsed.nightmareMode),
    bestArenaWave: typeof parsed.bestArenaWave === 'number' && Number.isFinite(parsed.bestArenaWave) ? Math.max(0, Math.floor(parsed.bestArenaWave)) : 0,
    pets: sanitizePetsState(parsed.pets),
    claimedSpinTokens: Array.isArray(parsed.claimedSpinTokens)
      ? parsed.claimedSpinTokens.filter((t): t is string => typeof t === 'string').slice(-60)
      : [],
  };
}

export function hasSavedGame(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_BACKUP_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return isValidSave(parsed);
  } catch {
    return false;
  }
}

export function loadSavedGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidSave(parsed)) return mergeWithDefaults(parsed);
    }
  } catch {
    // Fall back to backup slot if primary save was corrupted/interrupted
  }
  try {
    const bak = localStorage.getItem(SAVE_BACKUP_KEY);
    if (bak) {
      const parsed = JSON.parse(bak);
      if (isValidSave(parsed)) return mergeWithDefaults(parsed);
    }
  } catch {
    // No valid save found
  }
  return null;
}

export function saveGameSafe(data: SaveData): boolean {
  try {
    const payload = JSON.stringify({
      ...data,
      version: 6,
      timestamp: Date.now(),
    });
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev && prev.length > 20) {
      localStorage.setItem(SAVE_BACKUP_KEY, prev);
    }
    localStorage.setItem(SAVE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(SAVE_BACKUP_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}
