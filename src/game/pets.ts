import { ItemRarity, PetFoodId, PetId, PetRarity, PetSpecies, PetTier, SpinWheelSegment } from './types';

export interface PetFoodDef {
  id: PetFoodId;
  name: string;
  description: string;
  price: number;
  hungerRestore: number;
  energyRestore: number;
  accentHex: string;
}

export interface PetDef {
  id: PetId;
  name: string;
  species: PetSpecies;
  title: string;
  tier: PetTier;
  rarity: PetRarity;
  itemRarity: ItemRarity;
  requiredLevel: number;
  price: number;
  baseDamageBonus: number;
  baseLuckBonus: number; // % luck (0-100)
  baseHpBonus: number;
  attackRange: number;
  attackCooldown: number;
  attackStyle: 'melee' | 'projectile';
  projectileHex: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  scale: number;
  abilityName: string;
  abilityDesc: string;
  description: string;
  passiveHealPerSec?: number;
  slowTargetSec?: number;
  xpBonusPct?: number;
}

export const PET_TIER_META: Record<PetTier, { label: string; color: string; bg: string }> = {
  starter: { label: 'Starter', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.14)' },
  advanced: { label: 'Advanced', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)' },
  mythical: { label: 'Mythical', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)' },
};

export const PET_RARITY_META: Record<PetRarity, { label: string; color: string; border: string; bg: string }> = {
  common: { label: 'Common', color: '#cbd5e1', border: 'rgba(203, 213, 225, 0.45)', bg: 'rgba(148, 163, 184, 0.16)' },
  uncommon: { label: 'Uncommon', color: '#4ade80', border: 'rgba(74, 222, 128, 0.55)', bg: 'rgba(74, 222, 128, 0.16)' },
  rare: { label: 'Rare', color: '#38bdf8', border: 'rgba(56, 189, 248, 0.6)', bg: 'rgba(56, 189, 248, 0.18)' },
  epic: { label: 'Epic', color: '#c084fc', border: 'rgba(192, 132, 252, 0.65)', bg: 'rgba(192, 132, 252, 0.18)' },
  legendary: { label: 'Legendary', color: '#fbbf24', border: 'rgba(251, 191, 36, 0.72)', bg: 'rgba(251, 191, 36, 0.18)' },
  mythical: { label: 'Mythical', color: '#fb7185', border: 'rgba(251, 113, 133, 0.8)', bg: 'rgba(251, 113, 133, 0.2)' },
};

export const PET_FOOD_LIST: PetFoodDef[] = [
  {
    id: 'kibble',
    name: 'Survival Kibble',
    description: 'Crunchy ration pellets that satisfy hunger cleanly on patrol.',
    price: 45,
    hungerRestore: 38,
    energyRestore: 12,
    accentHex: '#a3e635',
  },
  {
    id: 'steak',
    name: 'Prime Ration Steak',
    description: 'High-protein camp cut that restores big hunger and stamina.',
    price: 95,
    hungerRestore: 72,
    energyRestore: 28,
    accentHex: '#f97316',
  },
  {
    id: 'treat',
    name: 'Vitality Biscuit',
    description: 'Electrolyte chew that perks up tired companions rapidly.',
    price: 125,
    hungerRestore: 40,
    energyRestore: 65,
    accentHex: '#38bdf8',
  },
  {
    id: 'elixir_feast',
    name: 'Mythic Companion Feast',
    description: 'Gourmet tactical feast restoring 100% Hunger and 100% Energy instantly.',
    price: 220,
    hungerRestore: 100,
    energyRestore: 100,
    accentHex: '#fbbf24',
  },
];

export const PET_FOOD_MAP: Record<PetFoodId, PetFoodDef> = Object.fromEntries(
  PET_FOOD_LIST.map((f) => [f.id, f]),
) as Record<PetFoodId, PetFoodDef>;

export const PET_LIST: PetDef[] = [
  // ---------- STARTER PETS ----------
  {
    id: 'dog_rusty',
    name: 'Rusty',
    species: 'dog',
    title: 'Shepherd Hound',
    tier: 'starter',
    rarity: 'common',
    itemRarity: 'common',
    requiredLevel: 1,
    price: 95,
    baseDamageBonus: 12,
    baseLuckBonus: 6,
    baseHpBonus: 20,
    attackRange: 6.5,
    attackCooldown: 1.05,
    attackStyle: 'melee',
    projectileHex: '#fbbf24',
    primaryHex: '#92582c',
    secondaryHex: '#d9a468',
    accentHex: '#f59e0b',
    scale: 1.0,
    abilityName: 'Loyal Bite',
    abilityDesc: 'Charges nearby zombies and boosts coin & supply scavenging luck.',
    description: 'A fearless wasteland shepherd trained to guard scouts and sniff out loot.',
  },
  {
    id: 'cat_whisper',
    name: 'Whisper',
    species: 'cat',
    title: 'Alley Lynx',
    tier: 'starter',
    rarity: 'common',
    itemRarity: 'common',
    requiredLevel: 3,
    price: 145,
    baseDamageBonus: 11,
    baseLuckBonus: 12,
    baseHpBonus: 16,
    attackRange: 7.0,
    attackCooldown: 0.9,
    attackStyle: 'melee',
    projectileHex: '#94a3b8',
    primaryHex: '#475569',
    secondaryHex: '#cbd5e1',
    accentHex: '#38bdf8',
    scale: 0.88,
    abilityName: 'Night Prowl',
    abilityDesc: 'Quick slashes + higher critical drop chance from defeated zombies.',
    description: 'Sharp-eyed feline tracker that spots valuable crystals before anyone else.',
  },
  {
    id: 'rabbit_clover',
    name: 'Clover',
    species: 'rabbit',
    title: 'Scout Hare',
    tier: 'starter',
    rarity: 'uncommon',
    itemRarity: 'uncommon',
    requiredLevel: 6,
    price: 220,
    baseDamageBonus: 9,
    baseLuckBonus: 18,
    baseHpBonus: 28,
    attackRange: 8.5,
    attackCooldown: 1.1,
    attackStyle: 'projectile',
    projectileHex: '#4ade80',
    primaryHex: '#e2e8f0',
    secondaryHex: '#fbcfe8',
    accentHex: '#4ade80',
    scale: 0.85,
    abilityName: 'Lucky Foot',
    abilityDesc: 'High Luck boost increasing Cash Drop, crystal, and crit odds.',
    description: 'Fleet-footed outpost hare rigged with a tactical luck charm collar.',
  },
  {
    id: 'fox_ember',
    name: 'Ember',
    species: 'fox',
    title: 'Crimson Fox',
    tier: 'starter',
    rarity: 'uncommon',
    itemRarity: 'uncommon',
    requiredLevel: 10,
    price: 340,
    baseDamageBonus: 19,
    baseLuckBonus: 15,
    baseHpBonus: 26,
    attackRange: 8.0,
    attackCooldown: 0.95,
    attackStyle: 'melee',
    projectileHex: '#fb923c',
    primaryHex: '#ea580c',
    secondaryHex: '#fef3c7',
    accentHex: '#fb923c',
    scale: 0.95,
    abilityName: 'Cinder Dash',
    abilityDesc: 'Fast lunging strikes that chip infected armor and boost hunter damage.',
    description: 'Nimble crimson fox with blazing reflexes across ruined highways.',
  },
  {
    id: 'wolf_fenrir',
    name: 'Fenrir',
    species: 'wolf',
    title: 'Timber Wolf',
    tier: 'starter',
    rarity: 'rare',
    itemRarity: 'rare',
    requiredLevel: 16,
    price: 560,
    baseDamageBonus: 29,
    baseLuckBonus: 14,
    baseHpBonus: 48,
    attackRange: 8.5,
    attackCooldown: 0.95,
    attackStyle: 'melee',
    projectileHex: '#60a5fa',
    primaryHex: '#64748b',
    secondaryHex: '#e2e8f0',
    accentHex: '#38bdf8',
    scale: 1.12,
    abilityName: 'Pack Fang',
    abilityDesc: 'Fierce wolf fangs deal heavy bite damage & bolster max HP.',
    description: 'Alpha wasteland timber wolf bred for relentless frontline defense.',
  },

  // ---------- ADVANCED PETS ----------
  {
    id: 'snake_viper',
    name: 'Viper',
    species: 'snake',
    title: 'Desert Adder',
    tier: 'advanced',
    rarity: 'rare',
    itemRarity: 'rare',
    requiredLevel: 32,
    price: 980,
    baseDamageBonus: 38,
    baseLuckBonus: 20,
    baseHpBonus: 44,
    attackRange: 13.5,
    attackCooldown: 1.1,
    attackStyle: 'projectile',
    projectileHex: '#84cc16',
    primaryHex: '#4d7c0f',
    secondaryHex: '#bef264',
    accentHex: '#a3e635',
    scale: 1.0,
    slowTargetSec: 2.4,
    abilityName: 'Venom Spit',
    abilityDesc: 'Launches corrosive venom bolts that slow zombies for 2.4s.',
    description: 'Coiled desert predator firing razor-accurate acidic darts at encroaching hordes.',
  },
  {
    id: 'lion_solaris',
    name: 'Solaris',
    species: 'lion',
    title: 'Savanna Mane',
    tier: 'advanced',
    rarity: 'epic',
    itemRarity: 'good',
    requiredLevel: 52,
    price: 1650,
    baseDamageBonus: 56,
    baseLuckBonus: 18,
    baseHpBonus: 80,
    attackRange: 9.0,
    attackCooldown: 0.92,
    attackStyle: 'melee',
    projectileHex: '#fbbf24',
    primaryHex: '#d97706',
    secondaryHex: '#78350f',
    accentHex: '#fde047',
    scale: 1.22,
    abilityName: 'Apex Roar',
    abilityDesc: 'High attack synergy and ferocious pounce damage against elites.',
    description: 'Armored golden-maned guardian capable of tearing through infected brutes.',
  },
  {
    id: 'cobra_venomfang',
    name: 'Venomfang',
    species: 'cobra',
    title: 'King Cobra',
    tier: 'advanced',
    rarity: 'epic',
    itemRarity: 'good',
    requiredLevel: 78,
    price: 2450,
    baseDamageBonus: 70,
    baseLuckBonus: 25,
    baseHpBonus: 72,
    attackRange: 15.0,
    attackCooldown: 1.0,
    attackStyle: 'projectile',
    projectileHex: '#22d3ee',
    primaryHex: '#1e1b4b',
    secondaryHex: '#c084fc',
    accentHex: '#22d3ee',
    scale: 1.15,
    slowTargetSec: 3.0,
    abilityName: 'Toxic Hood',
    abilityDesc: 'Fires twin-potency bio-venom blasts & elevates Cash Drop luck.',
    description: 'Hooded king cobra mutated into a loyal bio-tactical hunter.',
  },
  {
    id: 'bear_kodiak',
    name: 'Kodiak',
    species: 'bear',
    title: 'Armored Grizzly',
    tier: 'advanced',
    rarity: 'epic',
    itemRarity: 'good',
    requiredLevel: 105,
    price: 3350,
    baseDamageBonus: 78,
    baseLuckBonus: 17,
    baseHpBonus: 145,
    attackRange: 8.5,
    attackCooldown: 1.12,
    attackStyle: 'melee',
    projectileHex: '#f59e0b',
    primaryHex: '#573b26',
    secondaryHex: '#475569',
    accentHex: '#f59e0b',
    scale: 1.32,
    abilityName: 'Iron Hide',
    abilityDesc: 'Massive survivor Max HP fortification and heavy paw smash.',
    description: 'Plated combat grizzly fitted with salvaged titanium shoulder guards.',
  },
  {
    id: 'wolf_cyber',
    name: 'Volt',
    species: 'cyber_wolf',
    title: 'Cyber Warhound',
    tier: 'advanced',
    rarity: 'legendary',
    itemRarity: 'legendary',
    requiredLevel: 140,
    price: 4700,
    baseDamageBonus: 102,
    baseLuckBonus: 28,
    baseHpBonus: 120,
    attackRange: 16.5,
    attackCooldown: 0.85,
    attackStyle: 'projectile',
    projectileHex: '#38bdf8',
    primaryHex: '#1e293b',
    secondaryHex: '#64748b',
    accentHex: '#38bdf8',
    scale: 1.18,
    abilityName: 'Arc Pulse',
    abilityDesc: 'Fires high-velocity plasma bolts rapidly at dungeon threats.',
    description: 'Military-grade cybernetic hound powered by salvaged storm cells.',
  },

  // ---------- MYTHICAL & LEGENDARY PETS ----------
  {
    id: 'ghoul_specter',
    name: 'Specter',
    species: 'ghoul',
    title: 'Bound Crypt Ghoul',
    tier: 'mythical',
    rarity: 'legendary',
    itemRarity: 'legendary',
    requiredLevel: 190,
    price: 6500,
    baseDamageBonus: 128,
    baseLuckBonus: 32,
    baseHpBonus: 150,
    attackRange: 17.5,
    attackCooldown: 0.88,
    attackStyle: 'projectile',
    projectileHex: '#a855f7',
    primaryHex: '#3b0764',
    secondaryHex: '#a855f7',
    accentHex: '#e879f9',
    scale: 1.12,
    xpBonusPct: 14,
    abilityName: 'Soul Siphon',
    abilityDesc: 'Launches spectral bolts and grants +14% bonus XP from defeated enemies.',
    description: 'A tame underworld spirit tethered to a survivor seal, hungry for undead.',
  },
  {
    id: 'yeti_frostmaw',
    name: 'Frostmaw',
    species: 'yeti',
    title: 'Glacial Yeti',
    tier: 'mythical',
    rarity: 'legendary',
    itemRarity: 'legendary',
    requiredLevel: 260,
    price: 9200,
    baseDamageBonus: 152,
    baseLuckBonus: 26,
    baseHpBonus: 250,
    attackRange: 16.0,
    attackCooldown: 1.0,
    attackStyle: 'projectile',
    projectileHex: '#7dd3fc',
    primaryHex: '#e0f2fe',
    secondaryHex: '#0284c7',
    accentHex: '#38bdf8',
    scale: 1.38,
    slowTargetSec: 3.5,
    abilityName: 'Permafrost Shard',
    abilityDesc: 'Hurls giant ice lances that chill & slow targets while boosting Max HP.',
    description: 'Colossal frostbound guardian from Dungeon 4 tundra caverns.',
  },
  {
    id: 'mammoth_tusk',
    name: 'Tusk',
    species: 'mammoth',
    title: 'Ancient Mammoth',
    tier: 'mythical',
    rarity: 'legendary',
    itemRarity: 'legendary',
    requiredLevel: 350,
    price: 12800,
    baseDamageBonus: 180,
    baseLuckBonus: 30,
    baseHpBonus: 340,
    attackRange: 11.0,
    attackCooldown: 1.08,
    attackStyle: 'melee',
    projectileHex: '#f59e0b',
    primaryHex: '#6b4423',
    secondaryHex: '#fef3c7',
    accentHex: '#fbbf24',
    scale: 1.48,
    abilityName: 'Tectonic Bastion',
    abilityDesc: 'Unmatched survivor HP fortress (+340 base HP) & crushing charge.',
    description: 'Prehistoric armored titan revived with primal ancient relics.',
  },
  {
    id: 'phoenix_ignis',
    name: 'Ignis',
    species: 'phoenix',
    title: 'Ember Phoenix',
    tier: 'mythical',
    rarity: 'mythical',
    itemRarity: 'mythical',
    requiredLevel: 450,
    price: 17800,
    baseDamageBonus: 230,
    baseLuckBonus: 40,
    baseHpBonus: 270,
    attackRange: 20.0,
    attackCooldown: 0.78,
    attackStyle: 'projectile',
    projectileHex: '#f97316',
    primaryHex: '#dc2626',
    secondaryHex: '#fbbf24',
    accentHex: '#fde047',
    scale: 1.24,
    passiveHealPerSec: 2.2,
    abilityName: 'Solar Rebirth',
    abilityDesc: 'Fires searing sunbolts & passively regenerates survivor HP in battle.',
    description: 'Immortal celestial firebird illuminating dark sectors with solar flames.',
  },
  {
    id: 'cerberus_trihound',
    name: 'Cerberus',
    species: 'cerberus',
    title: 'Underworld Tri-Hound',
    tier: 'mythical',
    rarity: 'mythical',
    itemRarity: 'mythical',
    requiredLevel: 560,
    price: 24500,
    baseDamageBonus: 305,
    baseLuckBonus: 45,
    baseHpBonus: 360,
    attackRange: 19.5,
    attackCooldown: 0.72,
    attackStyle: 'projectile',
    projectileHex: '#ef4444',
    primaryHex: '#18181b',
    secondaryHex: '#991b1b',
    accentHex: '#f97316',
    scale: 1.42,
    xpBonusPct: 20,
    abilityName: 'Hellfire Trio',
    abilityDesc: 'Three-headed infernal barrage + massive Damage, HP, Luck & +20% XP.',
    description: 'Apex mythic guardian of the deepest abyss, sworn to obliterate hordes.',
  },
];

export const PETS: Record<PetId, PetDef> = Object.fromEntries(
  PET_LIST.map((p) => [p.id, p]),
) as Record<PetId, PetDef>;

export interface OwnedPetState {
  id: PetId;
  level: number;
  xp: number;
  hunger: number; // 0..100
  energy: number; // 0..100
  resting: boolean;
}

export function getPetXpToNext(level: number): number {
  return Math.round(90 * Math.pow(Math.max(1, level), 1.38));
}

export function getPetCareMultiplier(owned: OwnedPetState | null | undefined): number {
  if (!owned) return 1;
  if (owned.resting) return 0.65;
  if (owned.hunger < 15 && owned.energy < 15) return 0.55;
  if (owned.hunger < 25 || owned.energy < 20) return 0.75;
  return 1.0;
}

export type PetCareStatus = 'peak' | 'hungry' | 'tired' | 'exhausted' | 'resting';

export function getPetCareStatus(owned: OwnedPetState | null | undefined): PetCareStatus {
  if (!owned) return 'peak';
  if (owned.resting) return 'resting';
  if (owned.hunger < 20 && owned.energy < 20) return 'exhausted';
  if (owned.hunger < 25) return 'hungry';
  if (owned.energy < 20) return 'tired';
  return 'peak';
}

export interface EffectivePetBonuses {
  damageBonus: number;
  luckBonus: number; // %
  hpBonus: number;
  combatAttackDamage: number;
  careMultiplier: number;
  careStatus: PetCareStatus;
}

export function computePetBonuses(
  def: PetDef | null | undefined,
  owned: OwnedPetState | null | undefined,
): EffectivePetBonuses {
  if (!def || !owned) {
    return {
      damageBonus: 0,
      luckBonus: 0,
      hpBonus: 0,
      combatAttackDamage: 0,
      careMultiplier: 1,
      careStatus: 'peak',
    };
  }
  const lvMult = 1 + Math.max(0, owned.level - 1) * 0.14;
  const careMult = getPetCareMultiplier(owned);
  const damageBonus = Math.max(1, Math.round(def.baseDamageBonus * lvMult * careMult));
  const luckBonus = Math.min(85, Math.round((def.baseLuckBonus * (1 + Math.max(0, owned.level - 1) * 0.04)) * careMult));
  const hpBonus = Math.max(4, Math.round(def.baseHpBonus * lvMult * (owned.resting ? 1 : careMult)));
  const combatAttackDamage = Math.max(
    8,
    Math.round((def.baseDamageBonus * 1.45 + 10) * lvMult * (owned.resting ? 0.45 : careMult)),
  );
  return {
    damageBonus,
    luckBonus,
    hpBonus,
    combatAttackDamage,
    careMultiplier: careMult,
    careStatus: getPetCareStatus(owned),
  };
}

export function computeExpectedPlayerMaxHp(
  playerLevel: number,
  wallUpgradeLevel: number,
  petHpBonus = 0,
): number {
  const hpBonuses = [0, 25, 60, 110];
  const wallBonus = hpBonuses[Math.min(3, Math.max(0, wallUpgradeLevel))] ?? 0;
  return 120 + wallBonus + Math.min(280, Math.floor(Math.max(1, playerLevel) / 4)) + Math.max(0, Math.round(petHpBonus));
}

export interface PetsSaveState {
  ownedPets: OwnedPetState[];
  equippedPetId: PetId | null;
  petFood: Record<PetFoodId, number>;
}

export function createInitialPetsState(): PetsSaveState {
  return {
    ownedPets: [],
    equippedPetId: null,
    petFood: {
      kibble: 2,
      steak: 0,
      treat: 0,
      elixir_feast: 0,
    },
  };
}

export function sanitizePetsState(raw: unknown): PetsSaveState {
  const base = createInitialPetsState();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Partial<PetsSaveState>;

  const seenIds = new Set<string>();
  const ownedPets: OwnedPetState[] = [];
  if (Array.isArray(src.ownedPets)) {
    for (const item of src.ownedPets) {
      if (!item || typeof item !== 'object') continue;
      const id = String((item as OwnedPetState).id) as PetId;
      if (!PETS[id] || seenIds.has(id)) continue;
      seenIds.add(id);
      ownedPets.push({
        id,
        level: Math.max(1, Math.floor(Number((item as OwnedPetState).level) || 1)),
        xp: Math.max(0, Math.floor(Number((item as OwnedPetState).xp) || 0)),
        hunger: Math.max(0, Math.min(100, Number((item as OwnedPetState).hunger ?? 100))),
        energy: Math.max(0, Math.min(100, Number((item as OwnedPetState).energy ?? 100))),
        resting: Boolean((item as OwnedPetState).resting),
      });
    }
  }

  const equippedPetId =
    src.equippedPetId && seenIds.has(src.equippedPetId) ? (src.equippedPetId as PetId) : null;

  const rawFood = (src.petFood ?? {}) as Record<string, unknown>;
  const petFood: Record<PetFoodId, number> = {
    kibble: Math.max(0, Math.floor(Number(rawFood.kibble ?? base.petFood.kibble) || 0)),
    steak: Math.max(0, Math.floor(Number(rawFood.steak ?? 0) || 0)),
    treat: Math.max(0, Math.floor(Number(rawFood.treat ?? 0) || 0)),
    elixir_feast: Math.max(0, Math.floor(Number(rawFood.elixir_feast ?? 0) || 0)),
  };

  return {
    ownedPets,
    equippedPetId,
    petFood,
  };
}

// =========================================================================
// REWARDED SPIN WHEEL CATALOG & BALANCED PROBABILITY ENGINE
// =========================================================================

export const SPIN_WHEEL_SEGMENTS: SpinWheelSegment[] = [
  {
    id: 'coins_280',
    label: '+280 Coins',
    shortLabel: '280',
    rewardKind: 'coins',
    amount: 280,
    weight: 22,
    colorHex: '#f59e0b',
    textHex: '#fffbeb',
    description: 'Instant coin cache added to your tactical wallet.',
  },
  {
    id: 'supplies_pack',
    label: 'Ammo & Med Pack',
    shortLabel: 'Ammo+Med',
    rewardKind: 'supplies',
    amount: 65,
    secondaryAmount: 2,
    weight: 20,
    colorHex: '#0ea5e9',
    textHex: '#f0f9ff',
    description: '+65 Reserve Ammo and +2 Trauma Medkits.',
  },
  {
    id: 'health_surge',
    label: 'Full HP + Adrenaline',
    shortLabel: 'Max Heal',
    rewardKind: 'health_boost',
    amount: 100,
    secondaryAmount: 2,
    weight: 16,
    colorHex: '#10b981',
    textHex: '#ecfdf5',
    description: 'Restores 100% HP and grants +2 Adrenaline Injectors.',
  },
  {
    id: 'coins_750',
    label: '+750 Coins',
    shortLabel: '750',
    rewardKind: 'coins',
    amount: 750,
    weight: 14,
    colorHex: '#d97706',
    textHex: '#fffbeb',
    description: 'Large armored cash payout for base & gear upgrades.',
  },
  {
    id: 'pet_feast',
    label: 'Pet Feast Bundle',
    shortLabel: 'Pet Feast',
    rewardKind: 'pet_food',
    amount: 2,
    secondaryAmount: 2,
    weight: 12,
    colorHex: '#ec4899',
    textHex: '#fdf2f8',
    description: '+2 Mythic Companion Feasts and +2 Vitality Biscuits.',
  },
  {
    id: 'crystals_cache',
    label: 'Crystal Cache',
    shortLabel: 'Crystals',
    rewardKind: 'crystals',
    amount: 7,
    secondaryAmount: 2,
    weight: 8,
    colorHex: '#8b5cf6',
    textHex: '#f5f3ff',
    description: '+7 World Crystals and +2 Big Crystals for high-value trading.',
  },
  {
    id: 'weapon_crate',
    label: 'Mystery Weapon',
    shortLabel: 'Weapon',
    rewardKind: 'weapon_or_coins',
    amount: 1250,
    weight: 5,
    colorHex: '#ef4444',
    textHex: '#fef2f2',
    description: 'Unlocks an unowned tactical firearm (or +1,250 Coins if already unlocked).',
  },
  {
    id: 'jackpot_1800',
    label: 'JACKPOT +1,800',
    shortLabel: '1,800!',
    rewardKind: 'coins',
    amount: 1800,
    weight: 3,
    colorHex: '#eab308',
    textHex: '#09090b',
    description: 'Ultra-rare Golden Briefcase Jackpot payout!',
  },
];

export function rollWeightedSpinSegment(): { segment: SpinWheelSegment; index: number } {
  const totalWeight = SPIN_WHEEL_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < SPIN_WHEEL_SEGMENTS.length; i++) {
    r -= SPIN_WHEEL_SEGMENTS[i].weight;
    if (r <= 0) {
      return { segment: SPIN_WHEEL_SEGMENTS[i], index: i };
    }
  }
  return { segment: SPIN_WHEEL_SEGMENTS[0], index: 0 };
}
