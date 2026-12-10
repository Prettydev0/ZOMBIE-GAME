import type { CustomHudLayout, GameSettings, HudControlId } from './settings';
export type { CustomHudLayout, GameSettings, HudControlId } from './settings';

export type ZoneId =
  | 'overworld'
  | 'dungeon_crystals'
  | 'dungeon_underworld'
  | 'dungeon_hell'
  | 'dungeon_frost'
  | 'dungeon_forest'
  | 'dungeon_biovault'
  | 'dungeon_tomb'
  | 'dungeon_stormfall'
  | 'dungeon_void'
  | 'dungeon_sanctuary'
  | 'arena';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type ItemRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'good'
  | 'legendary'
  | 'mythical'
  | 'cosmic'
  | 'masters';

export type WeaponCategory =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'sniper'
  | 'heavy'
  | 'launcher'
  | 'tool';

export type WeaponId = string;

export type ArmourId = string;

export type EnemyCategory = 'normal' | 'intelligent' | 'giant' | 'boss';

export type ChestTier = 'common' | 'rare' | 'epic' | 'legendary';

export type ResourceKey =
  | 'scrap'
  | 'wood'
  | 'herbs'
  | 'zombieCore'
  | 'worldCrystals'
  | 'bigCrystals'
  | 'manaCrystals'
  | 'demonSkulls'
  | 'darkEssence'
  | 'hellCrystals'
  | 'frostShards'
  | 'natureEssence'
  | 'bioEssence'
  | 'ancientRelics'
  | 'stormEssence'
  | 'voidCrystals'
  | 'lifeEssence';

export type AllyCommandMode = 'follow' | 'guard';

export type ScreenMode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'dead'
  | 'ending';

export type ActiveModal =
  | 'none'
  | 'inventory'
  | 'shop'
  | 'base_upgrades'
  | 'dungeons'
  | 'quests'
  | 'settings';

export type ShopBuyKind =
  | 'weapon'
  | 'armour'
  | 'ammo'
  | 'ammo_heavy'
  | 'medkit'
  | 'medkit_pack'
  | 'repair'
  | 'scrap'
  | 'wood'
  | 'torch_lens'
  | 'bandolier'
  | 'boots'
  | 'adrenaline'
  | 'crystal_crate';

export type PetTier = 'starter' | 'advanced' | 'mythical';

export type PetRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythical';

export type PetSpecies =
  | 'dog'
  | 'cat'
  | 'rabbit'
  | 'fox'
  | 'wolf'
  | 'lion'
  | 'snake'
  | 'cobra'
  | 'bear'
  | 'cyber_wolf'
  | 'phoenix'
  | 'cerberus'
  | 'yeti'
  | 'mammoth'
  | 'ghoul';

export type PetId = string;

export type PetFoodId = 'kibble' | 'steak' | 'treat' | 'elixir_feast';

export type SpinRewardKind =
  | 'coins'
  | 'supplies'
  | 'health_boost'
  | 'pet_food'
  | 'crystals'
  | 'weapon_or_coins';

export interface SpinWheelSegment {
  id: string;
  label: string;
  shortLabel: string;
  rewardKind: SpinRewardKind;
  amount: number;
  secondaryAmount?: number;
  weight: number;
  colorHex: string;
  textHex: string;
  description: string;
}

export interface PendingCashDrop {
  dropId: string;
  source: string;
  createdAt: number;
  unlockedByAd: boolean;
  claimed: boolean;
}

export interface SpinWheelClaimResult {
  dropId: string;
  segmentId: string;
  label: string;
  summary: string;
  unlockedWeaponId?: WeaponId;
  unlockedWeaponName?: string;
}

export interface ActivePetHudInfo {
  id: PetId;
  name: string;
  title: string;
  species: PetSpecies;
  tier: PetTier;
  rarity: PetRarity;
  level: number;
  xp: number;
  xpToNext: number;
  hunger: number;
  energy: number;
  resting: boolean;
  careStatus: 'peak' | 'hungry' | 'tired' | 'exhausted' | 'resting';
  damageBonus: number;
  luckBonus: number;
  hpBonus: number;
  accentHex: string;
  abilityName: string;
  abilityDesc: string;
}

export interface PetsHudState {
  ownedPets: {
    id: PetId;
    level: number;
    xp: number;
    hunger: number;
    energy: number;
    resting: boolean;
  }[];
  equippedPetId: PetId | null;
  petFood: Record<PetFoodId, number>;
  activePet: ActivePetHudInfo | null;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  rarity: ItemRarity;
  description: string;
  damage: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number; // seconds
  range: number;
  spread: number; // radians
  pellets: number;
  projectileSpeed: number;
  isMelee?: boolean;
  isPickaxe?: boolean;
  ammoCostPerShot: number;
  shopPrice: number;
  minShopLevel: number;
  minPlayerLevel: number;
  colorHex: string;
  spriteIndex: number; // index into weapon preset sheet (0..45)
  muzzleScale?: number;
}

export interface ArmourDef {
  id: ArmourId;
  name: string;
  rarity: ItemRarity;
  description: string;
  protection: number; // 0 to 0.80
  maxCondition: number;
  shopPrice: number;
  minShopLevel: number;
  minPlayerLevel: number;
  spriteIndex: number; // index into 20-vest armor sheet (0..19)
  tintHex: string;
}

export interface ResourceDef {
  key: ResourceKey;
  name: string;
  rarity: ItemRarity;
  sellPrice: number;
  description: string;
  colorHex: string;
  dropShape: 'crate' | 'plank' | 'herb' | 'orb' | 'crystal' | 'bigCrystal' | 'skull' | 'essence' | 'relic';
  isRareConfirm?: boolean;
  cardIndex?: number; // optional index in uploaded shop shelf card sheet
}

export interface BaseUpgrades {
  walls: number; // 0..3
  shelter: number; // 0..3
  storage: number; // 0..3
  medical: number; // 0..3
  garden: number; // 0..3
  workshop: number; // 0..3
  shop: number; // 0..3
  turret: number; // 0..3
  quarters: number; // 0..3
}

export type BaseUpgradeKey = keyof BaseUpgrades;

export interface BaseUpgradeDef {
  key: BaseUpgradeKey;
  name: string;
  maxLevel: number;
  description: string;
  levels: {
    title: string;
    effect: string;
    coins: number;
    scrap: number;
    wood: number;
    manaCrystals?: number;
  }[];
}

export interface EquipmentState {
  torchLevel: number; // 0..3 improves torch intensity & range
  bandolierLevel: number; // 0..3 improves reload speed
  bootsLevel: number; // 0..3 improves stamina recovery & move speed
}

export interface HiredSurvivorState {
  id: string;
  name: string;
  role: string;
  hp: number;
  maxHp: number;
  damage: number;
  mode: AllyCommandMode;
  hired: boolean;
  hireCost: number;
  appearanceIndex: number;
}

export interface QuestObjective {
  type:
    | 'kill_any'
    | 'kill_intelligent'
    | 'kill_giant'
    | 'collect_resource'
    | 'upgrade_base'
    | 'reach_level'
    | 'clear_dungeon_boss'
    | 'rescue_friend'
    | 'collect_hell_potion'
    | 'heal_friend'
    | 'release_elixir';
  target: number;
  resourceKey?: ResourceKey;
  zoneId?: ZoneId;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  isStory: boolean;
  objective: QuestObjective;
  rewards: {
    xp: number;
    coins: number;
    medkits?: number;
    ammo?: number;
    weaponId?: WeaponId;
  };
  unlockAfterQuestId?: string;
}

export interface QuestProgressState {
  id: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface DungeonDef {
  id: ZoneId;
  number: number;
  name: string;
  subtitle: string;
  requiredLevel: number;
  description: string;
  objectiveText: string;
  bossName: string;
  accentColor: string;
  collectibleKey: ResourceKey;
  secondaryCollectibleKey?: ResourceKey;
  rewardsSummary: string;
}

export interface AudioSettings {
  masterVolume?: number;
  menuMusicVolume?: number;
  musicVolume: number;
  narrationVolume?: number;
  sfxVolume: number;
  weaponVolume?: number;
  ambienceVolume: number;
  zombieVolume?: number;
  bassLevel?: number; // 0..1 sub-bass EQ boost
  muted: boolean;
}

export type ThrowableId = 'grenade' | 'molotov' | 'decoy';
export type BarrelModId = 'none' | 'suppressor' | 'compensator';
export type MagModId = 'none' | 'extended' | 'fast';
export type AmmoModId = 'standard' | 'incendiary' | 'cryo' | 'ap';

export interface WeaponMods {
  barrel: BarrelModId;
  mag: MagModId;
  ammo: AmmoModId;
}

export interface BaseTrapsState {
  barbedWire: number; // 0..4
  shockPylons: number; // 0..2
  mines: number; // 0..4
}

export interface StoryFlags {
  friendRescued: boolean; // Rescued Marcus in Dungeon of Underworld (Lv 400)
  hasHellPotion: boolean; // Collected Hell Potion in Dungeon of Hell (Lv 600)
  friendHealed: boolean; // Delivered Hell Potion to Marcus at Base
  hasElixirOfLife: boolean; // Collected Elixir of Life gas in Eternal Life Sanctuary (Lv 2000)
  worldCured: boolean; // Released Elixir in Eternal Life Sanctuary (Lv 2000)
  bossesDefeated: Partial<Record<ZoneId, boolean>>;
}

export interface PlayerInventoryState {
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  weaponMag: Record<WeaponId, number>;
  ammoReserve: number;
  medkits: number;
  adrenalineShots: number;
  ownedArmour: ArmourId[];
  equippedArmour: ArmourId;
  armourCondition: number;
  resources: Record<ResourceKey, number>;
  rareRelics: string[];
}

export type WorldEventId =
  | 'airplane_crash'
  | 'toxic_fog'
  | 'blood_moon'
  | 'secret_bunker'
  | 'mutant_hunt'
  | 'zombie_king';

export interface ActiveWorldEventState {
  id: WorldEventId;
  remaining: number;
  maxDuration: number;
  discovered: boolean;
  progress: number;
  goal: number;
  x: number;
  z: number;
  seed: number;
  lootedIds: string[];
  bunkerUnlocked: boolean;
  bossDefeated: boolean;
  rewardsClaimed: boolean;
}

export type WeatherType = 'clear' | 'rain' | 'sandstorm';

export interface WeatherState {
  current: WeatherType;
  remaining: number;
  duration: number;
}

export interface WeatherHudInfo {
  current: WeatherType;
  label: string;
  shortLabel: string;
  accentHex: string;
  zombieVisibilityMult: number;
  zombieSpeedMult: number;
  remainingSeconds: number;
}

export interface WorldEventsSaveState {
  timers: Record<WorldEventId, number>;
  cooldowns: Record<WorldEventId, number>;
  activeEvent: ActiveWorldEventState | null;
  pendingQueue: WorldEventId[];
  completedCounts: Record<WorldEventId, number>;
  interEventCooldown: number;
}

export interface SaveData {
  version: number;
  timestamp: number;
  playerLevel: number;
  playerXp: number;
  playerHp: number;
  playerMaxHp: number;
  coins: number;
  killsTotal: number;
  currentZone: ZoneId;
  worldTimeHours: number; // 0..24
  torchOn: boolean;
  defeatedMilestoneBosses: number[]; // e.g. [25, 50, 75, ...]
  inventory: PlayerInventoryState;
  equipment: EquipmentState;
  baseUpgrades: BaseUpgrades;
  allies: HiredSurvivorState[];
  quests: QuestProgressState[];
  story: StoryFlags;
  openedChestIds: string[];
  audio: AudioSettings;
  graphics: GraphicsQuality;
  touchControlsEnabled: boolean;
  worldEvents?: WorldEventsSaveState;
  weather?: WeatherState;
  introCompleted?: boolean;
  tutorialCompleted?: boolean;
  tutorialStep?: number;
  firstRareWeaponCollected?: boolean;
  earlyMiniBossDefeated?: boolean;
  settings?: GameSettings;
  hudLayout?: CustomHudLayout;
  throwables?: Record<ThrowableId, number>;
  equippedThrowable?: ThrowableId;
  weaponMods?: Record<WeaponId, WeaponMods>;
  baseTraps?: BaseTrapsState;
  bikeRepaired?: boolean;
  bikeFuel?: number;
  nightmareMode?: boolean;
  bestArenaWave?: number;
  pets?: {
    ownedPets: {
      id: PetId;
      level: number;
      xp: number;
      hunger: number;
      energy: number;
      resting: boolean;
    }[];
    equippedPetId: PetId | null;
    petFood: Record<PetFoodId, number>;
  };
  claimedSpinTokens?: string[];
}

export interface InteractPrompt {
  id: string;
  label: string;
  sublabel: string;
  kind:
    | 'shop'
    | 'upgrades'
    | 'medbay'
    | 'chest'
    | 'resource'
    | 'crystal'
    | 'portal'
    | 'rescue_friend'
    | 'heal_friend'
    | 'hell_potion'
    | 'elixir_gas'
    | 'elixir_core'
    | 'exit_dungeon'
    | 'event_crate'
    | 'event_bunker_lock'
    | 'event_spore'
    | 'rare_cache'
    | 'bike'
    | 'gas_pump'
    | 'garden'
    | 'ammo_press'
    | 'merchant'
    | 'stranded';
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'enemy' | 'boss' | 'ally' | 'chest' | 'portal' | 'base' | 'objective' | 'drop' | 'event';
}

export interface BossWarningInfo {
  milestoneLevel: number;
  bossName: string;
  tierLabel: string;
  headline: string;
  message: string;
  accentHex: string;
  distanceMeters?: number;
  isZoneApproach?: boolean;
}

export interface WorldEventHudInfo {
  id: WorldEventId;
  title: string;
  subtitle: string;
  accentHex: string;
  remainingSeconds: number;
  maxDuration: number;
  discovered: boolean;
  progress: number;
  goal: number;
  x: number;
  z: number;
  isSpatial: boolean;
  pendingCount: number;
}

export interface WorldEventBannerInfo {
  id: WorldEventId;
  title: string;
  subtitle: string;
  accentHex: string;
  discoveredByProximity: boolean;
  nonce: number;
}

export interface NextWorldEventInfo {
  id: WorldEventId;
  title: string;
  accentHex: string;
  remainingSeconds: number;
  queueCount: number;
}

export interface DamagePopupHud {
  id: number;
  screenX: number;
  screenY: number;
  amount: number;
  crit: boolean;
  color: string;
  opacity: number;
}

export interface DirectionMarkerHud {
  id: string;
  label: string;
  kind: 'dungeon' | 'event' | 'tutorial' | 'cache';
  angleDeg: number;
  distanceMeters: number;
  colorHex: string;
}

export interface TutorialHudState {
  active: boolean;
  step: number;
  totalSteps: number;
  title: string;
  instruction: string;
  highlightControl?: HudControlId;
  targetWorld?: { x: number; z: number };
}

export interface NearbyDungeonInfo {
  id: ZoneId;
  name: string;
  requiredLevel: number;
  bossName: string;
  unlocked: boolean;
  cleared: boolean;
}

export interface RareWeaponDiscoveryInfo {
  weaponId: WeaponId;
  name: string;
  rarity: ItemRarity;
  description: string;
  damage: number;
  fireRate: number;
  magSize: number;
  range: number;
  spriteIndex: number;
  category: WeaponCategory;
}

export interface HudSnapshot {
  screen: ScreenMode;
  zone: ZoneId;
  zoneName: string;
  worldTimeHours: number;
  dayPhase: 'Morning' | 'Daytime' | 'Evening' | 'Sunset' | 'Night';
  isNight: boolean;
  torchOn: boolean;
  adrenalineRemaining: number;
  playerLevel: number;
  playerXp: number;
  xpToNext: number;
  playerHp: number;
  playerMaxHp: number;
  playerStamina: number;
  coins: number;
  equippedWeapon: WeaponId;
  magAmmo: number;
  magSize: number;
  ammoReserve: number;
  isReloading: boolean;
  isAiming: boolean;
  isSprinting: boolean;
  medkits: number;
  adrenalineShots: number;
  equippedArmour: ArmourId;
  armourCondition: number;
  armourMaxCondition: number;
  armourProtectionPct: number;
  inventory: PlayerInventoryState;
  equipment: EquipmentState;
  baseUpgrades: BaseUpgrades;
  allies: HiredSurvivorState[];
  quests: QuestProgressState[];
  story: StoryFlags;
  defeatedMilestoneBosses: number[];
  interactPrompt: InteractPrompt | null;
  activeBoss: { name: string; hp: number; maxHp: number; milestoneLevel?: number } | null;
  bossWarning: BossWarningInfo | null;
  worldEvent: WorldEventHudInfo | null;
  worldEventBanner: WorldEventBannerInfo | null;
  nextWorldEvent: NextWorldEventInfo | null;
  bloodMoonActive: boolean;
  inToxicFog: boolean;
  weather: WeatherHudInfo;
  raidActive: boolean;
  raidRemaining: number;
  notification: { text: string; tone: 'amber' | 'blue' | 'emerald' | 'red'; id: number } | null;
  radarBlips: RadarBlip[];
  playerPos: { x: number; z: number; yaw: number };
  fps: number;
  introActive: boolean;
  introCaption: string;
  tutorial: TutorialHudState | null;
  damagePopups: DamagePopupHud[];
  directionMarkers: DirectionMarkerHud[];
  nearbyDungeonInfo: NearbyDungeonInfo | null;
  rareWeaponDiscovery: RareWeaponDiscoveryInfo | null;
  earlyMiniBossDefeated: boolean;
  settings: GameSettings;
  hudLayout: CustomHudLayout;
  audioSettings: AudioSettings;
  comboCount: number;
  comboTimer: number;
  comboMultiplier: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  throwables: Record<ThrowableId, number>;
  equippedThrowable: ThrowableId;
  weaponMods: Record<WeaponId, WeaponMods>;
  baseTraps: BaseTrapsState;
  bikeRepaired: boolean;
  bikeFuel: number;
  isMountedBike: boolean;
  gardenReady: boolean;
  nightmareMode: boolean;
  arenaActive: boolean;
  arenaWave: number;
  bestArenaWave: number;
  ambientZoneLabel?: string;
  playerRooted?: boolean;
  bossSpecialLabel?: string;
  weaponOverdriveRemaining?: number;
  pets?: PetsHudState;
  pendingCashDrop?: PendingCashDrop | null;
  claimedSpinCount?: number;
}
