import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  CheckCircle2,
  Coins,
  Eye,
  Flame,
  Hammer,
  HeartPulse,
  Lock,
  Minus,
  Plus,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  AMMO_MOD_DEFS,
  ARMOURS,
  BARREL_MOD_DEFS,
  BASE_UPGRADES,
  DUNGEONS,
  MAG_MOD_DEFS,
  QUESTS,
  RARITY_META,
  RARITY_ORDER,
  RESOURCES,
  THROWABLE_DEFS,
  TRAP_DEFS,
  WEAPONS,
} from '../game/catalog';
import {
  CustomHudLayout,
  GRAPHICS_PRESET_DETAILS,
  GameSettings,
  SettingsSection,
  applyGraphicsPreset,
  createDefaultGameSettings,
  resetSettingsSection,
} from '../game/settings';
import { LoadedSpriteBank } from '../game/spriteAssets';
import { DUNGEON_IMAGES, UPGRADE_IMAGES } from '../game/upgradeDungeonImages';
import { resolveWeaponThumb } from '../game/weaponImages';
import { WORLD_EVENT_DEFS } from '../game/worldEvents';
import {
  PET_FOOD_LIST,
  PET_LIST,
  PET_RARITY_META,
  PET_TIER_META,
  PETS,
  PetDef,
  computePetBonuses,
  getPetXpToNext,
} from '../game/pets';
import { PetFoodSvg, PetPortraitSvg } from './PetArtwork';
import type { AdServiceState } from '../ads/adMobService';
import {
  ActiveModal,
  ArmourId,
  AudioSettings,
  BaseUpgradeKey,
  GraphicsQuality,
  HudSnapshot,
  ItemRarity,
  PetFoodId,
  PetId,
  PetTier,
  ResourceKey,
  ShopBuyKind,
  ThrowableId,
  WeaponCategory,
  WeaponDef,
  WeaponId,
  WorldEventId,
  ZoneId,
} from '../game/types';

interface ModalsProps {
  modal: ActiveModal;
  hud: HudSnapshot;
  sprites: LoadedSpriteBank;
  audio: AudioSettings;
  graphics: GraphicsQuality;
  touchControlsEnabled: boolean;
  settings: GameSettings;
  hudLayout: CustomHudLayout;
  onClose: () => void;
  onSwitchModal?: (m: ActiveModal) => void;
  onEquipWeapon: (id: WeaponId) => void;
  onEquipArmour: (id: ArmourId) => void;
  onUseMedkit: () => void;
  onUseAdrenaline: () => void;
  onBuyShop: (kind: ShopBuyKind, id?: string) => void;
  onBuyThrowable: (id: ThrowableId) => void;
  onCraftAmmoPress: (kind: 'ammo' | ThrowableId) => void;
  onInstallWeaponMod: (weaponId: WeaponId, slot: 'barrel' | 'mag' | 'ammo', modId: string) => void;
  onCraftTrap: (trapKey: 'barbedWire' | 'shockPylons' | 'mines') => void;
  onToggleNightmareMode: () => void;
  onEnterArena: () => void;
  onSellResource: (key: ResourceKey, qty: number) => void;
  onUpgradeBase: (key: BaseUpgradeKey) => void;
  onHireAlly: (id: string) => void;
  onToggleAllyMode: (id: string) => void;
  onEnterZone: (zone: ZoneId) => void;
  onClaimQuest: (id: string) => void;
  onUpdateAudio: (next: AudioSettings) => void;
  onUpdateGraphics: (q: GraphicsQuality) => void;
  onToggleTouchControls: (v: boolean) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenHudEditor: () => void;
  onResetHudLayout: () => void;
  onReplayIntro: () => void;
  onReplayTutorial: () => void;
  onDevTriggerWorldEvent?: (id: WorldEventId) => void;
  onDevFastForwardEvents?: (seconds: number) => void;
  adState?: AdServiceState;
  adActionBusy?: boolean;
  onWatchRewardedSupplyDrop?: () => Promise<boolean>;
  onWatchRewardedHealthBoost?: () => Promise<boolean>;
  onWatchRewardedBonusCoins?: () => Promise<boolean>;
  onWatchRewardedWeaponBonus?: () => Promise<boolean>;
  onOpenPrivacyConsent?: () => Promise<{ opened: boolean; message: string }>;
  onBuyPet?: (petId: PetId) => void;
  onEquipPet?: (petId: PetId | null) => void;
  onBuyPetFood?: (foodId: PetFoodId, qty?: number) => void;
  onFeedPet?: (petId: PetId, foodId: PetFoodId) => void;
  onTogglePetRest?: (petId: PetId) => void;
}

const WEAPON_CATEGORIES: { id: 'all' | WeaponCategory; label: string }[] = [
  { id: 'all', label: 'All Types' },
  { id: 'pistol', label: 'Pistols' },
  { id: 'smg', label: 'SMGs' },
  { id: 'shotgun', label: 'Shotguns' },
  { id: 'rifle', label: 'Rifles' },
  { id: 'sniper', label: 'Snipers' },
  { id: 'heavy', label: 'Heavy' },
  { id: 'launcher', label: 'Launchers' },
];

const UPGRADE_CARD_THEMES: Record<
  BaseUpgradeKey,
  {
    category: string;
    border: string;
    surfaceBg: string;
    badgeCls: string;
    titleCls: string;
    btnCls: string;
    pipActive: string;
  }
> = {
  garden: {
    category: 'Eco & Sustenance',
    border: '#22c55e',
    surfaceBg: 'linear-gradient(160deg, #132a20 0%, #16212c 70%)',
    badgeCls: 'border-emerald-400/75 bg-emerald-950/90 text-emerald-300',
    titleCls: 'text-emerald-300',
    btnCls: 'from-emerald-500 via-green-400 to-lime-400 text-zinc-950 shadow-[0_4px_14px_rgba(34,197,94,0.35)]',
    pipActive: 'bg-emerald-400',
  },
  medical: {
    category: 'Medical & Recovery',
    border: '#10b981',
    surfaceBg: 'linear-gradient(160deg, #112922 0%, #16212c 70%)',
    badgeCls: 'border-emerald-400/75 bg-emerald-950/90 text-emerald-300',
    titleCls: 'text-emerald-300',
    btnCls: 'from-emerald-500 via-teal-400 to-green-400 text-zinc-950 shadow-[0_4px_14px_rgba(16,185,129,0.35)]',
    pipActive: 'bg-emerald-400',
  },
  quarters: {
    category: 'Squad Quarters',
    border: '#34d399',
    surfaceBg: 'linear-gradient(160deg, #132a23 0%, #16212c 70%)',
    badgeCls: 'border-teal-400/75 bg-teal-950/90 text-teal-200',
    titleCls: 'text-teal-300',
    btnCls: 'from-teal-400 via-emerald-400 to-green-400 text-zinc-950 shadow-[0_4px_14px_rgba(52,211,153,0.35)]',
    pipActive: 'bg-teal-400',
  },
  shelter: {
    category: 'Core Shelter',
    border: '#f59e0b',
    surfaceBg: 'linear-gradient(160deg, #2d2210 0%, #18212c 70%)',
    badgeCls: 'border-amber-400/80 bg-amber-950/90 text-amber-200',
    titleCls: 'text-amber-300',
    btnCls: 'from-amber-400 via-yellow-400 to-orange-400 text-zinc-950 shadow-[0_4px_14px_rgba(245,158,11,0.35)]',
    pipActive: 'bg-amber-400',
  },
  shop: {
    category: 'Trade Terminal',
    border: '#eab308',
    surfaceBg: 'linear-gradient(160deg, #2b230f 0%, #18212c 70%)',
    badgeCls: 'border-yellow-400/80 bg-yellow-950/90 text-yellow-200',
    titleCls: 'text-yellow-300',
    btnCls: 'from-yellow-400 via-amber-400 to-orange-400 text-zinc-950 shadow-[0_4px_14px_rgba(234,179,8,0.35)]',
    pipActive: 'bg-yellow-400',
  },
  storage: {
    category: 'Supply Logistics',
    border: '#38bdf8',
    surfaceBg: 'linear-gradient(160deg, #122638 0%, #18212c 70%)',
    badgeCls: 'border-sky-400/80 bg-sky-950/90 text-sky-200',
    titleCls: 'text-sky-300',
    btnCls: 'from-sky-400 via-cyan-400 to-blue-400 text-zinc-950 shadow-[0_4px_14px_rgba(56,189,248,0.35)]',
    pipActive: 'bg-sky-400',
  },
  workshop: {
    category: 'Armory Engineering',
    border: '#0ea5e9',
    surfaceBg: 'linear-gradient(160deg, #11253a 0%, #18212c 70%)',
    badgeCls: 'border-cyan-400/80 bg-cyan-950/90 text-cyan-200',
    titleCls: 'text-cyan-300',
    btnCls: 'from-cyan-400 via-sky-400 to-blue-400 text-zinc-950 shadow-[0_4px_14px_rgba(14,165,233,0.35)]',
    pipActive: 'bg-cyan-400',
  },
  turret: {
    category: 'Automated Defense',
    border: '#f97316',
    surfaceBg: 'linear-gradient(160deg, #301912 0%, #18212c 70%)',
    badgeCls: 'border-orange-400/80 bg-orange-950/90 text-orange-200',
    titleCls: 'text-orange-300',
    btnCls: 'from-orange-500 via-red-400 to-amber-400 text-zinc-950 shadow-[0_4px_14px_rgba(249,115,22,0.35)]',
    pipActive: 'bg-orange-400',
  },
  walls: {
    category: 'Perimeter Defense',
    border: '#ef4444',
    surfaceBg: 'linear-gradient(160deg, #2e1518 0%, #18212c 70%)',
    badgeCls: 'border-rose-400/80 bg-rose-950/90 text-rose-200',
    titleCls: 'text-rose-300',
    btnCls: 'from-rose-500 via-orange-400 to-amber-400 text-zinc-950 shadow-[0_4px_14px_rgba(239,68,68,0.35)]',
    pipActive: 'bg-rose-400',
  },
};

const DungeonsCrestSvg: React.FC<{ className?: string }> = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="dgnPortalGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#f43f5e" />
        <stop offset="55%" stopColor="#9333ea" />
        <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx="24" cy="24" r="21" fill="url(#dgnPortalGlow)" opacity="0.7" />
    <path
      d="M11 39V22a13 13 0 0 1 26 0v17H11z"
      fill="#140924"
      stroke="#f59e0b"
      strokeWidth="2.4"
    />
    <path
      d="M15 38V23a9 9 0 0 1 18 0v15"
      fill="#3b0764"
      stroke="#fb7185"
      strokeWidth="1.6"
    />
    <path d="M19 20l2.8 2.2-2.2 2.2M29 20l-2.8 2.2 2.2 2.2" stroke="#fde047" strokeWidth="2.1" strokeLinecap="round" fill="none" />
    <path d="M18 30h12M20 30v4M24 30v5M28 30v4" stroke="#fca5a5" strokeWidth="1.8" strokeLinecap="round" />
    <rect x="8" y="38" width="32" height="4" rx="1.5" fill="#d97706" stroke="#fde68a" strokeWidth="1" />
  </svg>
);

const DungeonLogoSvg: React.FC<{ zoneId: ZoneId; color: string }> = ({ zoneId, color }) => {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-12 w-12 shrink-0 rounded-lg border border-white/20 bg-[#0b0813]/95 p-1 shadow-[0_0_14px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="21" fill={color} fillOpacity="0.14" stroke={color} strokeOpacity="0.45" strokeWidth="1.2" />
      {zoneId === 'dungeon_crystals' && (
        <>
          <polygon points="24,4 35,14 38,31 24,43 10,31 13,14" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="2" />
          <polygon points="24,8 30,17 27,36 21,36 18,17" fill="#67e8f9" fillOpacity="0.55" stroke="#cffafe" strokeWidth="1.4" />
          <polygon points="15,21 21,23 19,27" fill="#fef08a" />
          <polygon points="33,21 27,23 29,27" fill="#fef08a" />
          <path d="M18 32l3-2 3 2 3-2 3 2" stroke="#e0f2fe" strokeWidth="1.6" fill="none" />
        </>
      )}
      {zoneId === 'dungeon_underworld' && (
        <>
          <path d="M12 16l4-7 4 4 4-6 4 6 4-4 4 7H12z" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.4" />
          <path d="M14 17c-2 7 1 13 5 16v8h10v-8c4-3 7-9 5-16H14z" fill={color} fillOpacity="0.26" stroke="#e9d5ff" strokeWidth="1.8" />
          <circle cx="19.5" cy="24.5" r="2.6" fill="#c084fc" />
          <circle cx="28.5" cy="24.5" r="2.6" fill="#c084fc" />
          <path d="M20 34h8M22 32v6M26 32v6" stroke="#f3e8ff" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {zoneId === 'dungeon_hell' && (
        <>
          <path d="M13 8c-4 5-4 12 2 15l4-5c-3-2-4-6-3-10h-3zM35 8c4 5 4 12-2 15l-4-5c3-2 4-6 3-10h3z" fill="#fb923c" stroke="#fed7aa" strokeWidth="1.3" />
          <path d="M14 21c0-6 5-10 10-10s10 4 10 10c0 9-4 17-10 20-6-3-10-11-10-20z" fill="#991b1b" fillOpacity="0.6" stroke={color} strokeWidth="2" />
          <polygon points="17,22 22,25 18,26" fill="#fde047" />
          <polygon points="31,22 26,25 30,26" fill="#fde047" />
          <path d="M19 32l2.5 3L24 32l2.5 3L29 32" stroke="#fdba74" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </>
      )}
      {zoneId === 'dungeon_frost' && (
        <>
          <path d="M14 14l4-7 6 4 6-4 4 7" fill="#38bdf8" fillOpacity="0.4" stroke="#bae6fd" strokeWidth="1.6" />
          <polygon points="24,11 35,19 32,36 24,42 16,36 13,19" fill={color} fillOpacity="0.3" stroke="#7dd3fc" strokeWidth="2" />
          <polygon points="17,22 22,24 19,27" fill="#e0f2fe" />
          <polygon points="31,22 26,24 29,27" fill="#e0f2fe" />
          <path d="M24 27l-2 4h4z" fill="#bae6fd" />
          <path d="M18 34h12" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {zoneId === 'dungeon_forest' && (
        <>
          <path d="M9 17l7 4-2-7zM39 17l-7 4 2-7z" fill="#86efac" stroke="#16a34a" strokeWidth="1.3" />
          <path d="M16 14c2-4 5-6 8-6s6 2 8 6v14c0 6-4 11-8 13-4-2-8-7-8-13V14z" fill={color} fillOpacity="0.28" stroke="#4ade80" strokeWidth="1.9" />
          <path d="M18 14c3 3 9 3 12 0" stroke="#fde047" strokeWidth="1.7" fill="none" />
          <circle cx="20.5" cy="23" r="2.2" fill="#bef264" />
          <circle cx="27.5" cy="23" r="2.2" fill="#bef264" />
          <circle cx="38" cy="11" r="3.4" fill="#a7f3d0" stroke="#10b981" strokeWidth="1.3" />
          <path d="M38 15v23" stroke="#a16207" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {zoneId === 'dungeon_biovault' && (
        <>
          <circle cx="24" cy="23" r="14" fill="#14532d" fillOpacity="0.55" stroke={color} strokeWidth="2" />
          <path d="M16 19l5 3-4 4zM32 19l-5 3 4 4z" fill="#a3e635" />
          <circle cx="24" cy="31" r="5" fill="#1a2e05" stroke="#bef264" strokeWidth="1.6" />
          <circle cx="24" cy="31" r="2" fill="#84cc16" />
          <path d="M24 9v5M11 33l4-3M37 33l-4-3" stroke="#a3e635" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {zoneId === 'dungeon_tomb' && (
        <>
          <path d="M11 36L16 12c2-4 5-5 8-5s6 1 8 5l5 24h-7l-2-8H20l-2 8h-7z" fill="#b45309" fillOpacity="0.45" stroke="#fbbf24" strokeWidth="1.8" />
          <path d="M18 16c0-4 3-6 6-6s6 2 6 6v9c0 4-3 8-6 9-3-1-6-5-6-9v-9z" fill="#292524" stroke="#fde68a" strokeWidth="1.6" />
          <circle cx="21.5" cy="20" r="1.8" fill="#fbbf24" />
          <circle cx="26.5" cy="20" r="1.8" fill="#fbbf24" />
          <path d="M24 6v4M22 8h4" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {zoneId === 'dungeon_stormfall' && (
        <>
          <polygon points="24,5 38,16 34,37 24,43 14,37 10,16" fill="#0f172a" stroke={color} strokeWidth="2" />
          <path d="M27 9l-8 14h6l-4 15 11-18h-7z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.3" />
          <circle cx="17" cy="20" r="2" fill="#7dd3fc" />
          <circle cx="31" cy="20" r="2" fill="#7dd3fc" />
        </>
      )}
      {zoneId === 'dungeon_void' && (
        <>
          <circle cx="24" cy="24" r="15" fill="#1e0b36" stroke={color} strokeWidth="2" strokeDasharray="4 2.5" />
          <path d="M11 24c4-7 9-10 13-10s9 3 13 10c-4 7-9 10-13 10s-9-3-13-10z" fill="#3b0764" stroke="#e879f9" strokeWidth="1.8" />
          <ellipse cx="24" cy="24" rx="3.2" ry="6.5" fill="#f43f5e" stroke="#fdf4ff" strokeWidth="1.2" />
          <path d="M13 11l4 4M35 11l-4 4M13 37l4-4M35 37l-4-4" stroke="#c084fc" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {zoneId === 'dungeon_sanctuary' && (
        <>
          <path d="M7 22c4-5 9-7 13-3M41 22c-4-5-9-7-13-3" stroke="#fde047" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M13 16l5-6 6 5 6-5 5 6-3 17-8 6-8-6-3-17z" fill={color} fillOpacity="0.3" stroke="#fef08a" strokeWidth="2" />
          <circle cx="24" cy="23" r="5" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1.5" />
          <path d="M24 14v18M15 23h18" stroke="#fef9c3" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

const EquipmentIconSvg: React.FC<{ kind: ShopBuyKind }> = ({ kind }) => (
  <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0 rounded-lg border border-white/15 bg-[#0f141b] p-1.5" aria-hidden="true">
    {kind === 'torch_lens' && (
      <>
        <polygon points="24,14 43,6 43,26" fill="#fde047" fillOpacity="0.3" />
        <rect x="7" y="20" width="18" height="8" rx="2" fill="#64748b" stroke="#cbd5e1" strokeWidth="1.6" />
        <polygon points="25,18 32,14 32,34 25,30" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.6" />
        <line x1="12" y1="24" x2="18" y2="24" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
      </>
    )}
    {kind === 'bandolier' && (
      <>
        <path d="M10 38L36 10l4 4L14 42z" fill="#78350f" stroke="#d97706" strokeWidth="1.7" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${14 + i * 5.2}, ${30 - i * 5.2}) rotate(-45)`}>
            <rect x="0" y="0" width="3.5" height="9" rx="1" fill="#fbbf24" stroke="#fef08a" strokeWidth="0.9" />
            <rect x="0.4" y="-2.5" width="2.7" height="3" rx="1" fill="#ef4444" />
          </g>
        ))}
      </>
    )}
    {kind === 'boots' && (
      <>
        <path d="M14 10h12v16l10 4v7H12V10h2z" fill="#1e293b" stroke="#34d399" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="12" y="34" width="24" height="4" rx="1" fill="#059669" />
        <path d="M17 17h7M17 22h7" stroke="#6ee7b7" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M35 16l4-3M37 22l5-1" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" />
      </>
    )}
  </svg>
);

const TrapIconSvg: React.FC<{ trapKey: 'barbedWire' | 'shockPylons' | 'mines' }> = ({ trapKey }) => (
  <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0 rounded-lg border border-emerald-500/35 bg-[#0c1412] p-1.5" aria-hidden="true">
    {trapKey === 'barbedWire' && (
      <>
        <path d="M6 28c6-12 12 12 18 0s12 12 18 0" fill="none" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M6 21c6 12 12-12 18 0s12-12 18 0" fill="none" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
        <path d="M13 17l4 14M24 16v16M35 17l-4 14" stroke="#f87171" strokeWidth="1.8" strokeLinecap="round" />
      </>
    )}
    {trapKey === 'shockPylons' && (
      <>
        <rect x="20" y="18" width="8" height="22" rx="1.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.7" />
        <circle cx="24" cy="13" r="5" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.8" />
        <path d="M9 14l7-2-3 6M39 14l-7-2 3 6M24 4v4" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <rect x="14" y="38" width="20" height="4" rx="1" fill="#475569" />
      </>
    )}
    {trapKey === 'mines' && (
      <>
        <ellipse cx="24" cy="31" rx="15" ry="8" fill="#334155" stroke="#94a3b8" strokeWidth="1.8" />
        <ellipse cx="24" cy="27" rx="9" ry="4" fill="#ef4444" stroke="#fca5a5" strokeWidth="1.5" />
        <circle cx="24" cy="26" r="2.2" fill="#fef08a" />
        <path d="M14 14l3 4M24 10v6M34 14l-3 4" stroke="#fb923c" strokeWidth="2" strokeLinecap="round" />
      </>
    )}
  </svg>
);

const AmmoBenchIconSvg: React.FC<{ kind: 'ammo' | ThrowableId }> = ({ kind }) => (
  <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0 rounded-lg border border-amber-500/35 bg-[#12161d] p-1" aria-hidden="true">
    {kind === 'ammo' && (
      <>
        {[12, 20, 28].map((x) => (
          <g key={x}>
            <rect x={x} y="16" width="7" height="22" rx="1.2" fill="#d97706" stroke="#fde68a" strokeWidth="1.2" />
            <path d={`M${x} 16l3.5-8 3.5 8z`} fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.1" />
          </g>
        ))}
      </>
    )}
    {kind === 'grenade' && (
      <>
        <rect x="20" y="9" width="8" height="5" rx="1" fill="#94a3b8" />
        <path d="M27 11c5 0 7 4 6 9" fill="none" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="24" cy="27" rx="10" ry="12" fill="#15803d" stroke="#86efac" strokeWidth="1.8" />
        <path d="M15 23h18M15 30h18M24 15v24" stroke="#052e16" strokeWidth="1.6" />
      </>
    )}
    {kind === 'molotov' && (
      <>
        <path d="M20 12h8l2 9 4 5v14H14V26l4-5z" fill="#7c2d12" fillOpacity="0.85" stroke="#fdba74" strokeWidth="1.7" />
        <rect x="16" y="29" width="16" height="9" fill="#f97316" fillOpacity="0.7" />
        <path d="M24 4c3 3 4 6 1 9-3-1-4-5-1-9z" fill="#fde047" stroke="#fb923c" strokeWidth="1.2" />
      </>
    )}
    {kind === 'decoy' && (
      <>
        <rect x="19" y="16" width="10" height="24" rx="2" fill="#dc2626" stroke="#fca5a5" strokeWidth="1.6" />
        <path d="M24 6l2.5 5 5.5-2-3 5 4 4-9-2-9 2 4-4-3-5 5.5 2z" fill="#f472b6" stroke="#fdf2f8" strokeWidth="1.1" />
      </>
    )}
  </svg>
);

const SquadAvatarSvg: React.FC<{ role: string }> = ({ role }) => {
  const lower = role.toLowerCase();
  const accent = lower.includes('heavy')
    ? '#f97316'
    : lower.includes('marksman') || lower.includes('sniper')
    ? '#a855f7'
    : lower.includes('medic')
    ? '#10b981'
    : '#38bdf8';
  return (
    <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0 rounded-lg border border-white/15 bg-[#0e141c] p-1" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill={accent} fillOpacity="0.16" stroke={accent} strokeOpacity="0.5" strokeWidth="1.4" />
      <path d="M11 41c1-8 6-12 13-12s12 4 13 12" fill="#1e293b" stroke={accent} strokeWidth="1.8" />
      <circle cx="24" cy="19" r="7.5" fill="#e2c7a8" stroke="#0f172a" strokeWidth="1.4" />
      <path d="M15.5 18c1-5 4-8 8.5-8s7.5 3 8.5 8H15.5z" fill="#334155" stroke={accent} strokeWidth="1.5" />
      <rect x="18" y="18" width="12" height="3.6" rx="1.2" fill={accent} fillOpacity="0.85" />
    </svg>
  );
};

export const Modals: React.FC<ModalsProps> = ({
  modal,
  hud,
  sprites,
  audio,
  graphics,
  touchControlsEnabled,
  settings,
  onClose,
  onSwitchModal,
  onEquipWeapon,
  onEquipArmour,
  onUseMedkit,
  onUseAdrenaline,
  onBuyShop,
  onBuyThrowable,
  onCraftAmmoPress,
  onInstallWeaponMod,
  onCraftTrap,
  onToggleNightmareMode,
  onEnterArena,
  onSellResource,
  onUpgradeBase,
  onHireAlly,
  onToggleAllyMode,
  onEnterZone,
  onClaimQuest,
  onUpdateAudio,
  onUpdateGraphics,
  onToggleTouchControls,
  onUpdateSettings,
  onOpenHudEditor,
  onResetHudLayout,
  onReplayIntro,
  onReplayTutorial,
  onDevTriggerWorldEvent,
  onDevFastForwardEvents,
  adState,
  adActionBusy = false,
  onWatchRewardedSupplyDrop,
  onWatchRewardedHealthBoost,
  onWatchRewardedBonusCoins,
  onWatchRewardedWeaponBonus,
  onOpenPrivacyConsent,
  onBuyPet,
  onEquipPet,
  onBuyPetFood,
  onFeedPet,
  onTogglePetRest,
}) => {
  const [baseTab, setBaseTab] = useState<'upgrades' | 'allies' | 'mods' | 'defenses'>('upgrades');
  const [modWeaponId, setModWeaponId] = useState<WeaponId>('pistol');
  const [shopTab, setShopTab] = useState<'guns' | 'armour' | 'ammo' | 'medical' | 'equipment' | 'special' | 'pet_shop'>('guns');
  const [petTierFilter, setPetTierFilter] = useState<'all' | PetTier>('all');
  const [inspectedPet, setInspectedPet] = useState<PetDef | null>(null);
  const [invTab, setInvTab] = useState<'resources' | 'weapons' | 'armour'>('resources');
  const [settingsTab, setSettingsTab] = useState<SettingsSection>('controls');
  const [rarityFilter, setRarityFilter] = useState<'all' | ItemRarity>('all');
  const [catFilter, setCatFilter] = useState<'all' | WeaponCategory>('all');
  const [inspectedWeapon, setInspectedWeapon] = useState<WeaponDef | null>(null);
  const [sellQtys, setSellQtys] = useState<Partial<Record<ResourceKey, number>>>({});
  const [pendingRareSell, setPendingRareSell] = useState<{ key: ResourceKey; qty: number; coins: number } | null>(null);
  const [pendingUpgradeKey, setPendingUpgradeKey] = useState<BaseUpgradeKey | null>(null);
  const [privacyStatusMsg, setPrivacyStatusMsg] = useState<string | null>(null);
  const [privacyBusy, setPrivacyBusy] = useState<boolean>(false);
  const [devUnlocked, setDevUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('dev') === '1';
  });
  const devTapCount = React.useRef(0);
  const devTapTimer = React.useRef<number>(0);

  const handleSettingsHeaderTap = () => {
    if (modal !== 'settings') return;
    devTapCount.current += 1;
    window.clearTimeout(devTapTimer.current);
    if (devTapCount.current >= 7) {
      devTapCount.current = 0;
      setDevUnlocked((v) => !v);
    } else {
      devTapTimer.current = window.setTimeout(() => {
        devTapCount.current = 0;
      }, 2000);
    }
  };

  const allFirearms = useMemo(
    () => (Object.values(WEAPONS) as WeaponDef[]).filter((w) => w.shopPrice > 0),
    [],
  );

  const filteredFirearms = useMemo(
    () =>
      allFirearms.filter(
        (w) =>
          (rarityFilter === 'all' || w.rarity === rarityFilter) &&
          (catFilter === 'all' || w.category === catFilter),
      ),
    [allFirearms, rarityFilter, catFilter],
  );

  if (modal === 'none') return null;

  const discount = hud.baseUpgrades.shop >= 3 ? 0.85 : 1.0;
  const priceOf = (p: number) => Math.round(p * discount);
  const sellBonus = hud.baseUpgrades.storage >= 3 ? 1.25 : 1.0;
  const sellUnitPrice = (key: ResourceKey) => Math.round(RESOURCES[key].sellPrice * sellBonus);
  const workshopLevel = Math.min(3, Math.max(0, hud.baseUpgrades.workshop ?? 0));
  const workshopDisc = [1.0, 0.88, 0.76, 0.65][workshopLevel] ?? 1.0;
  const workshopAmmoYield = [32, 40, 50, 64][workshopLevel] ?? 32;
  const pendingUpgradeDef = pendingUpgradeKey ? BASE_UPGRADES.find((u) => u.key === pendingUpgradeKey) ?? null : null;

  const getShelfIconForResource = (key: ResourceKey): string | null => {
    const idx = RESOURCES[key].cardIndex;
    if (idx === 0 && sprites.shelfItems.heart) return sprites.shelfItems.heart;
    if (idx === 1 && sprites.shelfItems.crystal) return sprites.shelfItems.crystal;
    if (idx === 2 && sprites.shelfItems.goldBar) return sprites.shelfItems.goldBar;
    if (idx === 3 && sprites.shelfItems.wood) return sprites.shelfItems.wood;
    if (idx === 4 && sprites.shelfItems.ore) return sprites.shelfItems.ore;
    return null;
  };

  const handleRequestSell = (key: ResourceKey, qty: number) => {
    const owned = hud.inventory.resources[key] ?? 0;
    const count = Math.max(1, Math.min(owned, qty));
    if (count <= 0) return;
    const def = RESOURCES[key];
    const payout = sellUnitPrice(key) * count;
    if (def.isRareConfirm) {
      setPendingRareSell({ key, qty: count, coins: payout });
    } else {
      onSellResource(key, count);
      setSellQtys((prev) => ({ ...prev, [key]: 1 }));
    }
  };

  const isUpgradesTheme = modal === 'base_upgrades' && baseTab === 'upgrades';
  const isDungeonTheme = modal === 'dungeons';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div
        className={`relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border text-zinc-100 ${
          isDungeonTheme
            ? 'border-purple-400/80 bg-[#0d0719] shadow-[0_0_55px_rgba(168,85,247,0.42)]'
            : isUpgradesTheme
            ? 'border-emerald-400/65 bg-[#121c26] shadow-[0_0_45px_rgba(34,197,94,0.24)]'
            : 'border-[#45566c] bg-[#18212d] shadow-2xl'
        }`}
      >
        {/* Modal Header */}
        <div
          className={`flex items-center justify-between border-b px-4 py-3 sm:px-5 ${
            isDungeonTheme
              ? 'border-purple-500/45 bg-[#160b29]'
              : isUpgradesTheme
              ? 'border-emerald-500/35 bg-[#16262f]'
              : 'border-[#324154] bg-[#1f2a38]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {modal === 'inventory' && <Backpack className="h-5 w-5 shrink-0 text-amber-400" />}
            {modal === 'shop' &&
              (sprites.shopCartIcon ? (
                <img
                  src={sprites.shopCartIcon}
                  alt="Shop"
                  className="h-7 w-7 shrink-0 rounded object-contain bg-sky-950/70 p-0.5 border border-sky-400/40"
                />
              ) : (
                <ShoppingBag className="h-5 w-5 shrink-0 text-sky-400" />
              ))}
            {modal === 'base_upgrades' && (
              <Hammer className={`h-5 w-5 shrink-0 ${isUpgradesTheme ? 'text-emerald-400' : 'text-amber-400'}`} />
            )}
            {modal === 'dungeons' && <DungeonsCrestSvg className="h-7 w-7 shrink-0" />}
            {modal === 'quests' && <Sparkles className="h-5 w-5 shrink-0 text-amber-400" />}
            {modal === 'settings' && <Wrench className="h-5 w-5 shrink-0 text-sky-300" />}
            <h2
              onClick={handleSettingsHeaderTap}
              className={`truncate text-sm sm:text-base font-bold uppercase tracking-wider select-none ${
                isDungeonTheme
                  ? 'bg-gradient-to-r from-amber-300 via-rose-400 to-purple-300 bg-clip-text text-transparent font-black tracking-[0.16em] drop-shadow-[0_0_10px_rgba(244,63,94,0.65)]'
                  : isUpgradesTheme
                  ? 'text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.45)]'
                  : 'text-zinc-50'
              }`}
            >
              {modal === 'inventory' && 'Backpack, Loadout & Sell Station'}
              {modal === 'shop' && `Online Survival Shop · Terminal Lv ${hud.baseUpgrades.shop}`}
              {modal === 'base_upgrades' && 'Survival Base & Upgrades'}
              {modal === 'dungeons' && 'DUNGEONS'}
              {modal === 'quests' && 'Campaign Missions & Bounties'}
              {modal === 'settings' && 'Game Settings & Optimization'}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-[#131a23] px-2.5 py-1 text-xs font-black text-amber-300 tabular-nums">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span>{hud.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setInspectedWeapon(null);
                setInspectedPet(null);
                setPendingRareSell(null);
                setPendingUpgradeKey(null);
                onClose();
              }}
              className="rounded-lg border border-[#445468] bg-[#222d3c] p-1.5 text-zinc-200 hover:border-amber-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5">
          {/* ---------------- BACKPACK & SELL STATION ---------------- */}
          {modal === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-[#272f3a] pb-3">
                {[
                  { id: 'resources' as const, label: 'Resources & Sell' },
                  { id: 'weapons' as const, label: `Weapons (${hud.inventory.ownedWeapons.length})` },
                  { id: 'armour' as const, label: `Armour & Quest (${hud.inventory.ownedArmour.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInvTab(t.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                      invTab === t.id ? 'bg-amber-500 text-zinc-950' : 'bg-[#1e252e] text-zinc-300 hover:bg-[#262f3b]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {invTab === 'resources' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2a323d] bg-[#181d24] px-3 py-2 text-xs">
                    <span className="text-zinc-300">
                      Sell enemy drops, dungeon relics & harvested materials for Coins.
                      {hud.baseUpgrades.storage >= 3 && (
                        <span className="ml-1.5 font-bold text-emerald-400">(+25% Quartermaster Bonus Active!)</span>
                      )}
                    </span>
                    <span className="font-mono font-bold text-amber-400">Ammo: {hud.ammoReserve}</span>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {(Object.keys(RESOURCES) as ResourceKey[]).map((key) => {
                      const def = RESOURCES[key];
                      const meta = RARITY_META[def.rarity];
                      const owned = hud.inventory.resources[key] ?? 0;
                      const unitPrice = sellUnitPrice(key);
                      const qty = Math.max(1, Math.min(Math.max(1, owned), sellQtys[key] ?? 1));
                      const shelfImg = getShelfIconForResource(key);

                      return (
                        <div
                          key={key}
                          className="flex flex-col justify-between rounded-xl border p-3 shadow-md"
                          style={{
                            borderColor: owned > 0 ? meta.border : '#354254',
                            background: owned > 0
                              ? `linear-gradient(155deg, ${meta.color}1c 0%, #1c2633 65%)`
                              : '#1b2430',
                          }}
                        >
                          <div>
                            <div className="flex items-start gap-2.5">
                              <div
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#121a24] p-1"
                                style={{ boxShadow: owned > 0 ? `inset 0 0 12px ${def.colorHex}33` : undefined }}
                              >
                                {shelfImg ? (
                                  <img src={shelfImg} alt={def.name} className="max-h-full max-w-full object-contain rounded" />
                                ) : (
                                  <Sparkles className="h-5 w-5" style={{ color: def.colorHex }} />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate text-xs font-bold text-zinc-50">{def.name}</span>
                                  <span
                                    className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                                    style={{ color: meta.color, backgroundColor: meta.bg }}
                                  >
                                    {meta.label}
                                  </span>
                                </div>
                                <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums">
                                  <span className="text-zinc-300">Owned: <strong className="text-white">{owned}</strong></span>
                                  <span className="text-amber-300 font-bold">{unitPrice}c each</span>
                                </div>
                              </div>
                            </div>
                            <p className="mt-1.5 text-[11px] text-zinc-300 leading-snug">{def.description}</p>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={owned <= 0 || qty <= 1}
                                onClick={() => setSellQtys((p) => ({ ...p, [key]: Math.max(1, qty - 1) }))}
                                className="flex h-7 w-7 items-center justify-center rounded border border-[#425266] bg-[#131b24] text-zinc-200 disabled:opacity-40"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-7 text-center text-xs font-bold tabular-nums">{owned > 0 ? qty : 0}</span>
                              <button
                                type="button"
                                disabled={owned <= 0 || qty >= owned}
                                onClick={() => setSellQtys((p) => ({ ...p, [key]: Math.min(owned, qty + 1) }))}
                                className="flex h-7 w-7 items-center justify-center rounded border border-[#425266] bg-[#131b24] text-zinc-200 disabled:opacity-40"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={owned <= 0}
                                onClick={() => setSellQtys((p) => ({ ...p, [key]: owned }))}
                                className="rounded border border-[#425266] bg-[#131b24] px-1.5 py-1 text-[10px] font-bold text-zinc-200 hover:border-amber-400 disabled:opacity-40"
                              >
                                Max
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={owned <= 0}
                              onClick={() => handleRequestSell(key, qty)}
                              className="flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-400 to-yellow-400 px-2.5 py-1 text-[11px] font-black text-zinc-950 hover:brightness-110 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                            >
                              {sprites.woodIcons.sellDollar ? (
                                <img src={sprites.woodIcons.sellDollar} alt="" className="h-3.5 w-3.5 object-contain" />
                              ) : (
                                <Coins className="h-3 w-3" />
                              )}
                              <span>+{owned > 0 ? (unitPrice * qty).toLocaleString() : 0}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {invTab === 'weapons' && (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {hud.inventory.ownedWeapons.map((wId) => {
                    const w = WEAPONS[wId];
                    if (!w) return null;
                    const meta = RARITY_META[w.rarity];
                    const equipped = hud.equippedWeapon === wId;
                    const thumb = resolveWeaponThumb(w, sprites.weapons);
                    return (
                      <div
                        key={wId}
                        className="flex flex-col justify-between rounded-xl border p-3 shadow-md"
                        style={{
                          borderColor: equipped ? '#fbbf24' : meta.border,
                          background: `linear-gradient(155deg, ${meta.color}1e 0%, #1c2633 70%)`,
                        }}
                      >
                        <div>
                          <div
                            className="mb-2 flex h-24 items-center justify-center rounded-lg border border-white/10 p-2"
                            style={{
                              background: `radial-gradient(circle at 50% 50%, ${meta.color}2b, #121923 85%)`,
                            }}
                          >
                            {thumb.src ? (
                              <img
                                src={thumb.src}
                                alt={w.name}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <span className="text-xs text-zinc-400">{w.category.toUpperCase()}</span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-sm font-bold text-zinc-50">{w.name}</span>
                            <span
                              className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                              style={{ color: meta.color, backgroundColor: meta.bg }}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-zinc-300">{w.description}</p>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs">
                          <span className="tabular-nums text-[11px] font-semibold text-zinc-200">
                            DMG {w.damage}{w.pellets > 1 ? `×${w.pellets}` : ''} · {w.fireRate}/s
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectedWeapon(w)}
                              className="rounded border border-sky-400/50 bg-sky-500/15 p-1.5 text-sky-200 hover:border-sky-300"
                              title="Inspect Gun"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipWeapon(wId)}
                              className={`rounded-md px-3 py-1 font-bold ${
                                equipped
                                  ? 'bg-gradient-to-r from-amber-400 to-yellow-400 text-zinc-950'
                                  : 'bg-[#2a3849] text-zinc-100 hover:bg-amber-400 hover:text-zinc-950'
                              }`}
                            >
                              {equipped ? 'Equipped' : 'Equip'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {invTab === 'armour' && (
                <div className="space-y-4">
                  {/* Medkits, Adrenaline & Tactical Equipment Levels */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2a323d] bg-[#181d24] p-3">
                      <div className="flex items-center gap-3">
                        {sprites.shelfItems.heart ? (
                          <img src={sprites.shelfItems.heart} alt="Medkit" className="h-9 w-9 rounded object-contain" />
                        ) : (
                          <HeartPulse className="h-6 w-6 text-emerald-400" />
                        )}
                        <div>
                          <div className="text-sm font-bold">Medical Kits: {hud.medkits}</div>
                          <div className="text-xs text-zinc-400">
                            Restores {hud.baseUpgrades.medical >= 3 ? '100%' : hud.baseUpgrades.medical >= 2 ? '75%' : '55%'} HP
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={hud.medkits <= 0 || hud.playerHp >= hud.playerMaxHp}
                        onClick={onUseMedkit}
                        className="rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                      >
                        Use Medkit
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2a323d] bg-[#181d24] p-3">
                      <div className="flex items-center gap-3">
                        <Sparkles className="h-7 w-7 text-amber-400" />
                        <div>
                          <div className="text-sm font-bold">Adrenaline Shots: {hud.adrenalineShots}</div>
                          <div className="text-xs text-zinc-400">
                            +30% Speed & +25% Damage for 15s (Key F)
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={hud.adrenalineShots <= 0}
                        onClick={onUseAdrenaline}
                        className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 disabled:opacity-40"
                      >
                        Inject Now
                      </button>
                    </div>
                  </div>

                  {/* Equipped Tactical Gear Levels */}
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-lg border border-[#2a323d] bg-[#181d24] px-3 py-2 text-xs">
                      <div className="font-bold text-amber-300">Torch Lens · Lv {hud.equipment.torchLevel}/3</div>
                      <div className="text-[11px] text-zinc-400">+{hud.equipment.torchLevel * 35}% brightness & range</div>
                    </div>
                    <div className="rounded-lg border border-[#2a323d] bg-[#181d24] px-3 py-2 text-xs">
                      <div className="font-bold text-sky-300">Bandolier · Lv {hud.equipment.bandolierLevel}/3</div>
                      <div className="text-[11px] text-zinc-400">-{hud.equipment.bandolierLevel * 12}% reload duration</div>
                    </div>
                    <div className="rounded-lg border border-[#2a323d] bg-[#181d24] px-3 py-2 text-xs">
                      <div className="font-bold text-emerald-300">Combat Boots · Lv {hud.equipment.bootsLevel}/3</div>
                      <div className="text-[11px] text-zinc-400">+{hud.equipment.bootsLevel * 7}% speed & +{hud.equipment.bootsLevel * 20}% stamina regen</div>
                    </div>
                  </div>

                  {/* Quest Items (Non-Sellable) */}
                  {(hud.story.hasHellPotion || hud.story.hasElixirOfLife || hud.story.worldCured) && (
                    <div className="rounded-lg border border-amber-500/40 bg-[#1a1815] p-3">
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        Quest Items · Cannot Be Sold
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {hud.story.hasHellPotion && (
                          <div className="flex items-center gap-2 rounded border border-orange-500/60 bg-orange-500/10 px-3 py-1.5 text-xs font-bold text-orange-300">
                            {sprites.shelfItems.redPotion && (
                              <img src={sprites.shelfItems.redPotion} alt="" className="h-6 w-6 rounded object-contain" />
                            )}
                            <span>Hell Potion (Deliver to Marcus at Medbay)</span>
                          </div>
                        )}
                        {hud.story.hasElixirOfLife && (
                          <div className="flex items-center gap-2 rounded border border-emerald-500/60 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300">
                            {sprites.shelfItems.elixirCanister && (
                              <img src={sprites.shelfItems.elixirCanister} alt="" className="h-6 w-6 rounded object-contain" />
                            )}
                            <span>Elixir of Life (Atmospheric Dispersal Gas)</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Owned Armours */}
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {hud.inventory.ownedArmour.map((aId) => {
                      const a = ARMOURS[aId];
                      if (!a) return null;
                      const meta = RARITY_META[a.rarity];
                      const equipped = hud.equippedArmour === aId;
                      const thumb = sprites.armours[a.spriteIndex];
                      return (
                        <div
                          key={aId}
                          className="flex flex-col justify-between rounded-lg border bg-[#181d24] p-3"
                          style={{ borderColor: equipped ? '#38bdf8' : meta.border }}
                        >
                          <div>
                            <div
                              className="mb-2 flex h-20 items-center justify-center rounded-md p-2"
                              style={{ backgroundColor: `${a.tintHex}18` }}
                            >
                              {thumb ? (
                                <img src={thumb} alt={a.name} className="max-h-full max-w-full object-contain" />
                              ) : (
                                <Shield className="h-8 w-8" style={{ color: a.tintHex }} />
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-sm font-bold text-zinc-100">{a.name}</span>
                              <span className="shrink-0 text-xs font-bold text-sky-400 tabular-nums">
                                {Math.round(a.protection * 100)}% DEF
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-zinc-400">{a.description}</p>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-[#28303b] pt-2 text-xs">
                            <span className="tabular-nums text-[11px] text-zinc-300">
                              Cond: {equipped ? `${hud.armourCondition}/${a.maxCondition}` : `${a.maxCondition}/${a.maxCondition}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => onEquipArmour(aId)}
                              className={`rounded px-3 py-1 font-bold ${
                                equipped
                                  ? 'bg-sky-500 text-zinc-950'
                                  : 'bg-[#262f3b] text-zinc-200 hover:bg-sky-500 hover:text-zinc-950'
                              }`}
                            >
                              {equipped ? 'Equipped' : 'Equip'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------------- ONLINE SURVIVAL SHOP ---------------- */}
          {modal === 'shop' && (
            <div className="space-y-4">
              {/* Prominent Dedicated Base Upgrades Portal Card (kept strictly separate from Shop items) */}
              {onSwitchModal && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-[#1f5c34] bg-[#080f0a] px-3.5 py-2.5 shadow-[0_0_22px_rgba(34,197,94,0.16)]">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/60 bg-emerald-500/15">
                      <Hammer className="h-4 w-4 text-emerald-400" />
                    </div>
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider text-emerald-300 drop-shadow-[0_0_6px_rgba(52,211,153,0.45)]">
                        Base Construction, Workshop, Garden &amp; Squad
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Build fortified modules, craft weapon mods, deploy perimeter traps, or recruit allies.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBaseTab('upgrades');
                      onSwitchModal('base_upgrades');
                    }}
                    className="rounded-md bg-gradient-to-r from-emerald-600 via-green-500 to-emerald-400 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-zinc-950 shadow-[0_0_14px_rgba(34,197,94,0.45)] hover:brightness-110"
                  >
                    Open UPGRADES
                  </button>
                </div>
              )}

              {hud.baseUpgrades.shop >= 3 && (
                <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                  Black-Ops Uplink Active: 15% discount applied to all purchases!
                </div>
              )}

              {/* 7 Shop Categories (Weapons, Armour, Ammo, Medical, Equipment, Special & PET SHOP) */}
              <div className="flex flex-wrap gap-1.5 sm:gap-2 border-b border-[#272f3a] pb-3">
                {[
                  { id: 'guns' as const, label: `Guns (${allFirearms.length})`, activeCls: 'bg-sky-500 text-zinc-950' },
                  {
                    id: 'armour' as const,
                    label: `Armour & Vests (${Object.values(ARMOURS).filter((a) => a.shopPrice > 0).length})`,
                    activeCls: 'bg-sky-500 text-zinc-950',
                  },
                  { id: 'ammo' as const, label: 'Ammunition', activeCls: 'bg-amber-500 text-zinc-950' },
                  { id: 'medical' as const, label: 'Medical Supplies', activeCls: 'bg-emerald-500 text-zinc-950' },
                  { id: 'equipment' as const, label: 'Equipment', activeCls: 'bg-amber-500 text-zinc-950' },
                  { id: 'special' as const, label: 'Special Items', activeCls: 'bg-purple-500 text-zinc-950' },
                  {
                    id: 'pet_shop' as const,
                    label: `PET SHOP (${hud.pets?.ownedPets.length ?? 0}/${PET_LIST.length})`,
                    activeCls: 'bg-gradient-to-r from-amber-400 to-orange-400 text-zinc-950 shadow-[0_0_12px_rgba(251,191,36,0.4)]',
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setShopTab(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                      shopTab === tab.id ? tab.activeCls : 'bg-[#1e252e] text-zinc-300 hover:bg-[#262f3b]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab 1: Guns across 8 Rarity Tiers */}
              {shopTab === 'guns' && (
                <div className="space-y-3">
                  {/* Rarity Filter Strip */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRarityFilter('all')}
                      className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                        rarityFilter === 'all' ? 'bg-zinc-100 text-zinc-950' : 'bg-[#1d242e] text-zinc-300'
                      }`}
                    >
                      All Tiers
                    </button>
                    {RARITY_ORDER.map((r) => {
                      const meta = RARITY_META[r];
                      const active = rarityFilter === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRarityFilter(r)}
                          className="rounded border px-2.5 py-1 text-[11px] font-bold transition-colors"
                          style={{
                            borderColor: active ? meta.color : '#2d3642',
                            backgroundColor: active ? meta.bg : '#151920',
                            color: meta.color,
                          }}
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Category Filter Strip */}
                  <div className="flex flex-wrap gap-1.5">
                    {WEAPON_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCatFilter(c.id)}
                        className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${
                          catFilter === c.id ? 'bg-amber-500 text-zinc-950' : 'bg-[#1b212a] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>

                  {/* Optional Rewarded Ad: Weapon Bonus Overdrive */}
                  {adState?.isNativeAndroid && adState.canRequestAds && onWatchRewardedWeaponBonus && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-400/50 bg-gradient-to-r from-[#23140f] to-[#161c24] p-3">
                      <div>
                        <div className="font-display text-sm font-bold uppercase tracking-wide text-orange-300">
                          Weapon Bonus Overdrive (+80 Ammo &amp; +30% DMG for 3m)
                        </div>
                        <div className="text-xs text-zinc-300">
                          Optional — Watch a short video ad to supercharge weapon damage &amp; reload ammo.
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={adActionBusy || (adState.cooldownsSec?.weapon_bonus ?? 0) > 0}
                        onClick={() => void onWatchRewardedWeaponBonus()}
                        className="min-h-[40px] rounded-lg border border-orange-300/70 bg-gradient-to-r from-orange-500 to-amber-400 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-950 hover:brightness-110 disabled:border-zinc-700 disabled:bg-none disabled:bg-zinc-800 disabled:text-zinc-400"
                      >
                        {(adState.cooldownsSec?.weapon_bonus ?? 0) > 0
                          ? `Cooldown ${adState.cooldownsSec.weapon_bonus}s`
                          : adActionBusy
                          ? 'Preparing Ad...'
                          : 'Watch Ad · Weapon Bonus'}
                      </button>
                    </div>
                  )}

                  {/* Weapons Grid */}
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredFirearms.map((w) => {
                      const meta = RARITY_META[w.rarity];
                      const owned = hud.inventory.ownedWeapons.includes(w.id);
                      const cost = priceOf(w.shopPrice);
                      const lockedShop = hud.baseUpgrades.shop < w.minShopLevel;
                      const lockedLevel = hud.playerLevel < w.minPlayerLevel;
                      const afford = hud.coins >= cost;
                      const thumb = resolveWeaponThumb(w, sprites.weapons);

                      return (
                        <div
                          key={w.id}
                          className="flex flex-col justify-between rounded-xl border p-3 shadow-md"
                          style={{
                            borderColor: meta.border,
                            background: `linear-gradient(155deg, ${meta.color}1e 0%, #1c2633 70%)`,
                          }}
                        >
                          <div>
                            <div
                              className="mb-2 flex h-24 items-center justify-center rounded-lg border border-white/10 p-2"
                              style={{
                                background: `radial-gradient(circle at 50% 50%, ${meta.color}2d, #121a24 85%)`,
                              }}
                            >
                              {thumb.src ? (
                                <img
                                  src={thumb.src}
                                  alt={w.name}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <span className="text-xs font-bold uppercase" style={{ color: meta.color }}>
                                  {w.category}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-sm font-bold text-zinc-50">{w.name}</span>
                              <span
                                className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                                style={{ color: meta.color, backgroundColor: meta.bg }}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <div className="mt-1 text-[11px] font-medium text-zinc-200 tabular-nums">
                              DMG {w.damage}{w.pellets > 1 ? `×${w.pellets}` : ''} · Rate {w.fireRate}/s · Mag {w.magSize}
                            </div>
                            <div className="text-[10px] text-zinc-300 tabular-nums">
                              Range {w.range}m · Req Lv {w.minPlayerLevel} · Terminal Lv {w.minShopLevel}
                            </div>
                          </div>

                          <div className="mt-3 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectedWeapon(w)}
                              className="flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:border-sky-300"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Inspect</span>
                            </button>

                            {owned ? (
                              <button
                                type="button"
                                onClick={() => onEquipWeapon(w.id)}
                                className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold ${
                                  hud.equippedWeapon === w.id
                                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                                    : 'bg-[#2a3849] text-zinc-100 hover:bg-amber-400 hover:text-zinc-950'
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{hud.equippedWeapon === w.id ? 'Equipped' : 'Equip'}</span>
                              </button>
                            ) : lockedShop ? (
                              <div className="flex-1 rounded-md bg-rose-950/75 border border-rose-500/40 py-1.5 text-center text-[10px] font-bold text-rose-300">
                                Req Shop Lv {w.minShopLevel}
                              </div>
                            ) : lockedLevel ? (
                              <div className="flex-1 rounded-md bg-rose-950/75 border border-rose-500/40 py-1.5 text-center text-[10px] font-bold text-rose-300">
                                Req Player Lv {w.minPlayerLevel}
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={!afford}
                                onClick={() => onBuyShop('weapon', w.id)}
                                className="flex flex-1 items-center justify-center gap-1 rounded-md bg-gradient-to-r from-sky-400 to-cyan-300 py-1.5 text-xs font-black text-zinc-950 hover:brightness-110 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                              >
                                <Coins className="h-3.5 w-3.5" />
                                <span>{cost.toLocaleString()}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 2: Expanded Armour & Vests */}
              {shopTab === 'armour' && (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {(Object.values(ARMOURS) as typeof ARMOURS[ArmourId][])
                    .filter((a) => a.shopPrice > 0)
                    .map((a) => {
                      const meta = RARITY_META[a.rarity];
                      const owned = hud.inventory.ownedArmour.includes(a.id);
                      const cost = priceOf(a.shopPrice);
                      const lockedShop = hud.baseUpgrades.shop < a.minShopLevel;
                      const lockedLevel = hud.playerLevel < a.minPlayerLevel;
                      const afford = hud.coins >= cost;
                      const thumb = sprites.armours[a.spriteIndex];
                      return (
                        <div
                          key={a.id}
                          className="flex flex-col justify-between rounded-lg border bg-[#181d24] p-3"
                          style={{ borderColor: meta.border }}
                        >
                          <div>
                            <div
                              className="mb-2 flex h-24 items-center justify-center rounded-md p-2"
                              style={{ backgroundColor: `${a.tintHex}18` }}
                            >
                              {thumb ? (
                                <img src={thumb} alt={a.name} className="max-h-full max-w-full object-contain" />
                              ) : (
                                <Shield className="h-9 w-9" style={{ color: a.tintHex }} />
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate font-bold text-zinc-100 text-sm">{a.name}</span>
                              <span
                                className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                                style={{ color: meta.color, backgroundColor: meta.bg }}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs font-bold text-sky-400 tabular-nums">
                              {Math.round(a.protection * 100)}% Protection · {a.maxCondition} Durability
                            </div>
                            <p className="mt-1 text-[11px] text-zinc-400">{a.description}</p>
                            <div className="mt-1 text-[10px] text-zinc-500 tabular-nums">
                              Req Lv {a.minPlayerLevel} · Shop Terminal Lv {a.minShopLevel}
                            </div>
                          </div>
                          <div className="mt-3">
                            {owned ? (
                              <button
                                type="button"
                                onClick={() => onEquipArmour(a.id)}
                                className={`flex w-full items-center justify-center gap-1 rounded py-1.5 text-xs font-bold ${
                                  hud.equippedArmour === a.id
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-[#262f3b] text-zinc-100 hover:bg-sky-500 hover:text-zinc-950'
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{hud.equippedArmour === a.id ? 'Equipped' : 'Equip'}</span>
                              </button>
                            ) : lockedShop ? (
                              <div className="rounded bg-[#22181c] py-1.5 text-center text-xs font-semibold text-red-400">
                                Requires Shop Terminal Lv {a.minShopLevel}
                              </div>
                            ) : lockedLevel ? (
                              <div className="rounded bg-[#22181c] py-1.5 text-center text-xs font-semibold text-red-400">
                                Requires Level {a.minPlayerLevel}
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={!afford}
                                onClick={() => onBuyShop('armour', a.id)}
                                className="flex w-full items-center justify-center gap-1.5 rounded bg-sky-500 py-1.5 text-xs font-bold text-zinc-950 hover:bg-sky-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                              >
                                <Coins className="h-3.5 w-3.5" />
                                <span>Purchase · {cost.toLocaleString()}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}

              {/* Tab 3: Ammunition & Throwable Gadgets */}
              {shopTab === 'ammo' && (
                <div className="space-y-4">
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {[
                      {
                        kind: 'ammo' as ShopBuyKind,
                        name: `Ammo Crate (+${Math.round(45 * (1 + hud.baseUpgrades.storage * 0.35))})`,
                        desc: 'Standard tactical ammunition box scaled by Storage Depot upgrades.',
                        cost: priceOf(45),
                      },
                      {
                        kind: 'ammo_heavy' as ShopBuyKind,
                        name: `Heavy Ammo Supply (+${Math.round(140 * (1 + hud.baseUpgrades.storage * 0.35))})`,
                        desc: 'Bulk combat munitions crate for dungeon raids and milestone boss hunts.',
                        cost: priceOf(130),
                      },
                      {
                        kind: 'repair' as ShopBuyKind,
                        name: 'Armour Plate Repair',
                        desc: 'Restores equipped armour plate condition back to 100%.',
                        cost: priceOf(55),
                      },
                    ].map((s) => {
                      const afford = hud.coins >= s.cost;
                      return (
                        <div key={s.kind} className="flex flex-col justify-between rounded-lg border border-[#2a323d] bg-[#181d24] p-3">
                          <div>
                            <div className="font-bold text-zinc-100 text-sm">{s.name}</div>
                            <p className="mt-1 text-xs text-zinc-400">{s.desc}</p>
                          </div>
                          <button
                            type="button"
                            disabled={!afford}
                            onClick={() => onBuyShop(s.kind)}
                            className="mt-3 flex items-center justify-center gap-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                          >
                            <Coins className="h-3.5 w-3.5" />
                            <span>Buy · {s.cost}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                        Tactical Throwable Gadgets (Press G · Swap B)
                      </h3>
                      {hud.baseUpgrades.storage >= 1 && (
                        <span className="text-[11px] font-semibold text-emerald-400">
                          Storage Lv {hud.baseUpgrades.storage}: 10% Gadget Discount Active
                        </span>
                      )}
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {(Object.values(THROWABLE_DEFS) as typeof THROWABLE_DEFS[ThrowableId][]).map((g) => {
                        const owned = hud.throwables?.[g.id] ?? 0;
                        const full = owned >= g.maxCarry;
                        const cost = Math.round(g.cost * (hud.baseUpgrades.storage >= 1 ? 0.9 : 1.0));
                        const afford = hud.coins >= cost && !full;
                        return (
                          <div
                            key={g.id}
                            className="flex flex-col justify-between rounded-lg border border-[#2a323d] bg-[#181d24] p-3"
                            style={{ borderColor: `${g.colorHex}55` }}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-sm" style={{ color: g.colorHex }}>
                                  {g.name}
                                </span>
                                <span className="rounded bg-[#10141a] px-2 py-0.5 text-[10px] font-bold tabular-nums text-zinc-200">
                                  {owned} / {g.maxCarry}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-zinc-400">{g.description}</p>
                            </div>
                            <button
                              type="button"
                              disabled={!afford}
                              onClick={() => onBuyThrowable(g.id)}
                              className="mt-3 flex items-center justify-center gap-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                            >
                              {full ? (
                                <span>Carry Cap Full</span>
                              ) : (
                                <>
                                  <Coins className="h-3.5 w-3.5" />
                                  <span>Buy · {cost}</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 4: Medical Supplies */}
              {shopTab === 'medical' && (
                <div className="space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {[
                      {
                        kind: 'medkit' as ShopBuyKind,
                        name: 'Field Medical Kit (+1)',
                        desc: 'Portable trauma pack for instant mid-combat healing.',
                        cost: priceOf(60),
                        img: sprites.shelfItems.heart,
                      },
                      {
                        kind: 'medkit_pack' as ShopBuyKind,
                        name: 'Trauma Medkit Bundle (+3)',
                        desc: 'Three discounted trauma kits for multi-wave dungeon clears.',
                        cost: priceOf(160),
                        img: sprites.shelfItems.heart,
                      },
                      {
                        kind: 'adrenaline' as ShopBuyKind,
                        name: 'Adrenaline Injector (+1)',
                        desc: 'Grants +30% Move Speed, full stamina & +25% Weapon Damage for 15s.',
                        cost: priceOf(140),
                        img: sprites.shelfItems.redPotion,
                      },
                    ].map((s) => {
                      const afford = hud.coins >= s.cost;
                      return (
                        <div key={s.kind} className="flex flex-col justify-between rounded-lg border border-[#2a323d] bg-[#181d24] p-3">
                          <div className="flex items-start gap-2.5">
                            {s.img && (
                              <img src={s.img} alt={s.name} className="h-11 w-11 shrink-0 rounded object-contain bg-[#101419] p-1" />
                            )}
                            <div>
                              <div className="font-bold text-zinc-100 text-sm">{s.name}</div>
                              <p className="mt-1 text-xs text-zinc-400">{s.desc}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!afford}
                            onClick={() => onBuyShop(s.kind)}
                            className="mt-3 flex items-center justify-center gap-1.5 rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                          >
                            <Coins className="h-3.5 w-3.5" />
                            <span>Buy · {s.cost}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {adState?.isNativeAndroid && adState.canRequestAds && (onWatchRewardedHealthBoost || onWatchRewardedSupplyDrop) && (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {onWatchRewardedHealthBoost && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/55 bg-gradient-to-r from-[#10261c] to-[#151e26] p-3.5">
                          <div>
                            <div className="font-display text-sm font-bold uppercase tracking-wide text-emerald-300">
                              Field Health Boost (Full HP &amp; +2 Medkits)
                            </div>
                            <div className="text-xs text-zinc-300">
                              Optional — Restore 100% HP &amp; receive 2 trauma kits after watching an ad.
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={adActionBusy || (adState.cooldownsSec?.health_boost ?? 0) > 0}
                            onClick={() => void onWatchRewardedHealthBoost()}
                            className="min-h-[40px] rounded-lg bg-gradient-to-r from-emerald-500 to-lime-400 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-950 hover:brightness-110 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                          >
                            {(adState.cooldownsSec?.health_boost ?? 0) > 0
                              ? `Cooldown ${adState.cooldownsSec.health_boost}s`
                              : adActionBusy
                              ? 'Preparing Ad...'
                              : 'Watch Ad · Health Boost'}
                          </button>
                        </div>
                      )}

                      {onWatchRewardedSupplyDrop && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/45 bg-gradient-to-r from-[#11202c] to-[#161d24] p-3.5">
                          <div>
                            <div className="font-display text-sm font-bold uppercase tracking-wide text-sky-300">
                              Emergency Supply Drop (+60 Ammo &amp; +1 Medkit)
                            </div>
                            <div className="text-xs text-zinc-300">
                              Optional emergency crate delivered after watching a short video ad.
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={adActionBusy || adState.supplyDropCooldownSec > 0}
                            onClick={() => void onWatchRewardedSupplyDrop()}
                            className="min-h-[40px] rounded-lg bg-gradient-to-r from-sky-400 to-cyan-300 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-950 hover:brightness-110 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                          >
                            {adState.supplyDropCooldownSec > 0
                              ? `Cooldown ${adState.supplyDropCooldownSec}s`
                              : adActionBusy
                              ? 'Preparing Ad...'
                              : 'Watch Ad · Supply Drop'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 5: Tactical Equipment Upgrades */}
              {shopTab === 'equipment' && (
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      kind: 'torch_lens' as ShopBuyKind,
                      lv: hud.equipment.torchLevel,
                      costs: [180, 420, 880],
                      name: 'Tactical Torch Lens',
                      desc: 'Expands handheld torch radius & light intensity (+35% per level) in Night & Dungeons.',
                    },
                    {
                      kind: 'bandolier' as ShopBuyKind,
                      lv: hud.equipment.bandolierLevel,
                      costs: [220, 520, 1050],
                      name: 'Quick-Draw Bandolier',
                      desc: 'Speeds up firearm magazine reloads by 12% per level (up to -36%).',
                    },
                    {
                      kind: 'boots' as ShopBuyKind,
                      lv: hud.equipment.bootsLevel,
                      costs: [200, 480, 960],
                      name: 'Reinforced Survival Boots',
                      desc: 'Increases base sprint & walk speed (+7%/lv) and stamina recovery (+20%/lv).',
                    },
                  ].map((eq) => {
                    const maxed = eq.lv >= 3;
                    const cost = maxed ? 0 : priceOf(eq.costs[eq.lv]);
                    const afford = !maxed && hud.coins >= cost;
                    return (
                      <div key={eq.kind} className="flex flex-col justify-between rounded-lg border border-[#2a323d] bg-[#181d24] p-3">
                        <div className="flex items-start gap-2.5">
                          <EquipmentIconSvg kind={eq.kind} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-zinc-100 text-sm">{eq.name}</span>
                              <span className="shrink-0 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
                                Lv {eq.lv}/3
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-zinc-400">{eq.desc}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={maxed || !afford}
                          onClick={() => onBuyShop(eq.kind)}
                          className="mt-3 flex items-center justify-center gap-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                        >
                          {maxed ? (
                            <span>MAX LEVEL</span>
                          ) : (
                            <>
                              <Coins className="h-3.5 w-3.5" />
                              <span>Upgrade to Lv {eq.lv + 1} · {cost}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tab 6: Special Items, Bonus Coins & Base Materials */}
              {shopTab === 'special' && (
                <div className="space-y-3">
                  {adState?.isNativeAndroid && adState.canRequestAds && onWatchRewardedBonusCoins && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/55 bg-gradient-to-r from-[#241c0d] to-[#171d24] p-3.5">
                      <div>
                        <div className="font-display text-sm font-bold uppercase tracking-wide text-amber-300">
                          Bonus Supply Credit (+{(300 + Math.min(2000, hud.playerLevel * 12)).toLocaleString()} Coins)
                        </div>
                        <div className="text-xs text-zinc-300">
                          Optional — Watch a rewarded video ad to earn scaled bonus survival coins.
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={adActionBusy || (adState.cooldownsSec?.bonus_coins ?? 0) > 0}
                        onClick={() => void onWatchRewardedBonusCoins()}
                        className="min-h-[40px] rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-950 hover:brightness-110 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                      >
                        {(adState.cooldownsSec?.bonus_coins ?? 0) > 0
                          ? `Cooldown ${adState.cooldownsSec.bonus_coins}s`
                          : adActionBusy
                          ? 'Preparing Ad...'
                          : 'Watch Ad · Bonus Coins'}
                      </button>
                    </div>
                  )}

                  <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      kind: 'scrap' as ShopBuyKind,
                      name: 'Scrap Metal Bundle (+5)',
                      desc: 'Used for perimeter walls, automated turrets & shelter upgrades.',
                      cost: priceOf(80),
                      img: sprites.shelfItems.ore,
                    },
                    {
                      kind: 'wood' as ShopBuyKind,
                      name: 'Timber Planks (+6)',
                      desc: 'Used for shelter & survivor quarters construction.',
                      cost: priceOf(70),
                      img: sprites.shelfItems.wood,
                    },
                    {
                      kind: 'crystal_crate' as ShopBuyKind,
                      name: 'World Crystal Crate (+8)',
                      desc: 'Refined radiant crystals useful for reserve trading and storage bonuses.',
                      cost: priceOf(220),
                      img: sprites.shelfItems.crystal,
                    },
                  ].map((s) => {
                    const afford = hud.coins >= s.cost;
                    return (
                      <div key={s.kind} className="flex flex-col justify-between rounded-lg border border-[#2a323d] bg-[#181d24] p-3">
                        <div className="flex items-start gap-2.5">
                          {s.img && (
                            <img src={s.img} alt={s.name} className="h-11 w-11 shrink-0 rounded object-contain bg-[#101419] p-1" />
                          )}
                          <div>
                            <div className="font-bold text-zinc-100 text-sm">{s.name}</div>
                            <p className="mt-1 text-xs text-zinc-400">{s.desc}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!afford}
                          onClick={() => onBuyShop(s.kind)}
                          className="mt-3 flex items-center justify-center gap-1.5 rounded bg-purple-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-purple-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                        >
                          <Coins className="h-3.5 w-3.5" />
                          <span>Buy · {s.cost}</span>
                        </button>
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}

              {/* Tab 7: PET SHOP (Companions, Care, Feeding, Rest & Progression) */}
              {shopTab === 'pet_shop' && (() => {
                const petsState = hud.pets;
                const ownedPets = petsState?.ownedPets ?? [];
                const equippedId = petsState?.equippedPetId ?? null;
                const petFoodInv = petsState?.petFood ?? { kibble: 0, steak: 0, treat: 0, elixir_feast: 0 };
                const activeOwned = equippedId ? ownedPets.find((p) => p.id === equippedId) ?? null : null;
                const activeDef = equippedId ? PETS[equippedId] ?? null : null;
                const activeBonuses = computePetBonuses(activeDef, activeOwned);
                const visiblePets = PET_LIST.filter((p) => petTierFilter === 'all' || p.tier === petTierFilter);

                return (
                  <div className="space-y-4">
                    {/* Active Equipped Pet Care Station */}
                    {activeDef && activeOwned ? (
                      <div
                        className="rounded-xl border p-3.5 shadow-lg"
                        style={{
                          borderColor: PET_RARITY_META[activeDef.rarity].border,
                          background: `linear-gradient(145deg, ${activeDef.accentHex}1c 0%, #141c27 72%)`,
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <PetPortraitSvg
                              species={activeDef.species}
                              primaryHex={activeDef.primaryHex}
                              secondaryHex={activeDef.secondaryHex}
                              accentHex={activeDef.accentHex}
                              className="h-14 w-14 shrink-0"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-display text-base font-bold text-zinc-50">
                                  {activeDef.name}
                                </span>
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                                  Equipped · Lv {activeOwned.level}
                                </span>
                                <span
                                  className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                                  style={{
                                    color: PET_RARITY_META[activeDef.rarity].color,
                                    backgroundColor: PET_RARITY_META[activeDef.rarity].bg,
                                  }}
                                >
                                  {PET_RARITY_META[activeDef.rarity].label}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] font-semibold text-zinc-200 tabular-nums">
                                +{activeBonuses.damageBonus} DMG · +{activeBonuses.luckBonus}% LUCK · +{activeBonuses.hpBonus} HP
                                {activeBonuses.careMultiplier < 1 && (
                                  <span className="ml-2 text-amber-300">
                                    ({Math.round(activeBonuses.careMultiplier * 100)}% output — {activeOwned.resting ? 'Resting' : 'Needs Care'})
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-[10px] text-zinc-400 tabular-nums">
                                XP {activeOwned.xp} / {getPetXpToNext(activeOwned.level)} · {activeDef.abilityName}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onTogglePetRest?.(activeOwned.id)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                                activeOwned.resting
                                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                                  : 'border-sky-400/60 bg-sky-500/15 text-sky-200 hover:border-sky-300'
                              }`}
                            >
                              {activeOwned.resting ? 'Wake Up' : 'Rest Pet'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipPet?.(null)}
                              className="rounded-lg border border-white/15 bg-[#1b2430] px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-amber-400"
                            >
                              Unequip
                            </button>
                          </div>
                        </div>

                        {/* Hunger & Energy Meters + Quick Feed */}
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <div className="mb-1 flex justify-between text-[11px] font-bold tabular-nums">
                              <span className={activeOwned.hunger >= 25 ? 'text-lime-300' : 'text-red-300'}>
                                HUNGER
                              </span>
                              <span>{Math.round(activeOwned.hunger)}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                              <div
                                className={`h-full transition-all ${
                                  activeOwned.hunger >= 25 ? 'bg-lime-400' : 'bg-red-500'
                                }`}
                                style={{ width: `${Math.max(2, activeOwned.hunger)}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="mb-1 flex justify-between text-[11px] font-bold tabular-nums">
                              <span className={activeOwned.energy >= 20 ? 'text-sky-300' : 'text-amber-300'}>
                                ENERGY
                              </span>
                              <span>{Math.round(activeOwned.energy)}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                              <div
                                className={`h-full transition-all ${
                                  activeOwned.energy >= 20 ? 'bg-sky-400' : 'bg-amber-500'
                                }`}
                                style={{ width: `${Math.max(2, activeOwned.energy)}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Feed Now:
                          </span>
                          {PET_FOOD_LIST.map((food) => {
                            const count = petFoodInv[food.id] ?? 0;
                            return (
                              <button
                                key={food.id}
                                type="button"
                                disabled={count <= 0}
                                onClick={() => onFeedPet?.(activeOwned.id, food.id)}
                                className="flex items-center gap-1.5 rounded-md border border-white/15 bg-[#10161e] px-2.5 py-1 text-[11px] font-bold text-zinc-100 hover:border-amber-400 disabled:opacity-45"
                              >
                                <PetFoodSvg foodId={food.id} className="h-4 w-4" />
                                <span>{food.name}</span>
                                <span className="text-amber-300 tabular-nums">×{count}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-400/35 bg-[#141b25] p-3 text-xs text-zinc-300">
                        <strong className="text-amber-300">No Companion Equipped:</strong> Adopt a loyal survival pet below or select one from your roster. Companions fight zombies alongside you, boost Damage, Luck &amp; Max HP, and never permanently die.
                      </div>
                    )}

                    {/* Pet Food Supply Shelf */}
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                          Companion Food &amp; Rations
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          Feeding restores Hunger &amp; Energy for full stat output
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {PET_FOOD_LIST.map((food) => {
                          const cost = priceOf(food.price);
                          const count = petFoodInv[food.id] ?? 0;
                          const afford = hud.coins >= cost;
                          return (
                            <div
                              key={food.id}
                              className="flex flex-col justify-between rounded-lg border border-[#2c3847] bg-[#161e29] p-2.5"
                            >
                              <div className="flex items-start gap-2.5">
                                <PetFoodSvg foodId={food.id} className="h-9 w-9 shrink-0" />
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-zinc-100">{food.name}</div>
                                  <div className="text-[10px] font-semibold text-lime-300 tabular-nums">
                                    +{food.hungerRestore}% Hunger · +{food.energyRestore}% Energy
                                  </div>
                                  <div className="text-[10px] text-zinc-400 tabular-nums">Owned: {count}</div>
                                </div>
                              </div>
                              <div className="mt-2 flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={!afford}
                                  onClick={() => onBuyPetFood?.(food.id, 1)}
                                  className="flex flex-1 items-center justify-center gap-1 rounded bg-amber-400 py-1 text-[11px] font-black text-zinc-950 hover:bg-amber-300 disabled:bg-zinc-700 disabled:text-zinc-400"
                                >
                                  <Coins className="h-3 w-3" />
                                  <span>Buy · {cost}</span>
                                </button>
                                {activeOwned && count > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onFeedPet?.(activeOwned.id, food.id)}
                                    className="rounded border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500 hover:text-zinc-950"
                                  >
                                    Feed
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Pet Tier Filter Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#272f3a] pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { id: 'all' as const, label: `All Companions (${PET_LIST.length})` },
                          { id: 'starter' as const, label: 'Starter' },
                          { id: 'advanced' as const, label: 'Advanced' },
                          { id: 'mythical' as const, label: 'Mythical & Legendary' },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setPetTierFilter(t.id)}
                            className={`rounded-md px-3 py-1 text-xs font-bold ${
                              petTierFilter === t.id
                                ? 'bg-amber-400 text-zinc-950'
                                : 'bg-[#1d2530] text-zinc-300 hover:bg-[#263140]'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">
                        Hunter Lv {hud.playerLevel}
                      </span>
                    </div>

                    {/* Pet Catalog Grid */}
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {visiblePets.map((pet) => {
                        const rMeta = PET_RARITY_META[pet.rarity];
                        const tMeta = PET_TIER_META[pet.tier];
                        const ownedState = ownedPets.find((o) => o.id === pet.id) ?? null;
                        const isEquipped = equippedId === pet.id;
                        const locked = !ownedState && hud.playerLevel < pet.requiredLevel;
                        const cost = priceOf(pet.price);
                        const afford = hud.coins >= cost;

                        return (
                          <div
                            key={pet.id}
                            className="flex flex-col justify-between rounded-xl border p-3 shadow-md"
                            style={{
                              borderColor: locked ? '#323a46' : rMeta.border,
                              background: locked
                                ? '#141921'
                                : `linear-gradient(155deg, ${pet.accentHex}18 0%, #19222f 75%)`,
                            }}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="relative shrink-0">
                                    <PetPortraitSvg
                                      species={pet.species}
                                      primaryHex={pet.primaryHex}
                                      secondaryHex={pet.secondaryHex}
                                      accentHex={pet.accentHex}
                                      className={`h-14 w-14 ${locked ? 'opacity-45 grayscale' : ''}`}
                                    />
                                    {locked && (
                                      <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55">
                                        <Lock className="h-5 w-5 text-red-400" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="truncate font-display text-sm font-bold text-zinc-50">
                                      {pet.name}
                                    </div>
                                    <div className="truncate text-[11px] font-medium text-zinc-300">
                                      {pet.title}
                                    </div>
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      <span
                                        className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                                        style={{ color: rMeta.color, backgroundColor: rMeta.bg }}
                                      >
                                        {rMeta.label}
                                      </span>
                                      <span
                                        className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                                        style={{ color: tMeta.color, backgroundColor: tMeta.bg }}
                                      >
                                        {tMeta.label}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#10161f] px-2 py-1.5 text-center text-[10px] font-bold tabular-nums">
                                <div>
                                  <div className="text-zinc-400">DMG</div>
                                  <div className="text-amber-300">+{pet.baseDamageBonus}</div>
                                </div>
                                <div>
                                  <div className="text-zinc-400">LUCK</div>
                                  <div className="text-emerald-300">+{pet.baseLuckBonus}%</div>
                                </div>
                                <div>
                                  <div className="text-zinc-400">HP</div>
                                  <div className="text-sky-300">+{pet.baseHpBonus}</div>
                                </div>
                              </div>

                              <div className="mt-1.5 text-[10px] text-zinc-300">
                                <span className="font-bold text-amber-300">{pet.abilityName}:</span>{' '}
                                {pet.abilityDesc}
                              </div>
                            </div>

                            <div className="mt-3 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInspectedPet(pet)}
                                className="flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:border-sky-300"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Details</span>
                              </button>

                              {ownedState ? (
                                <button
                                  type="button"
                                  onClick={() => onEquipPet?.(isEquipped ? null : pet.id)}
                                  className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold ${
                                    isEquipped
                                      ? 'border border-emerald-400/60 bg-emerald-500/25 text-emerald-200'
                                      : 'bg-[#2a3849] text-zinc-100 hover:bg-amber-400 hover:text-zinc-950'
                                  }`}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>{isEquipped ? 'Equipped' : `Equip (Lv ${ownedState.level})`}</span>
                                </button>
                              ) : locked ? (
                                <div className="flex-1 rounded-md border border-rose-500/40 bg-rose-950/75 py-1.5 text-center text-[10px] font-bold text-rose-300 tabular-nums">
                                  LOCKED · Lv {pet.requiredLevel}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!afford}
                                  onClick={() => onBuyPet?.(pet.id)}
                                  className="flex flex-1 items-center justify-center gap-1 rounded-md bg-gradient-to-r from-amber-400 to-yellow-300 py-1.5 text-xs font-black text-zinc-950 hover:brightness-110 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                                >
                                  <Coins className="h-3.5 w-3.5" />
                                  <span>BUY · {cost.toLocaleString()}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* ---------------- BASE UPGRADES, WEAPON MODS, DEFENSES & AI SQUAD ---------------- */}
          {modal === 'base_upgrades' && (
            <div className="space-y-4">
              <div className={`flex flex-wrap gap-2 border-b pb-3 ${isUpgradesTheme ? 'border-[#1b4d2b]' : 'border-[#272f3a]'}`}>
                <button
                  type="button"
                  onClick={() => setBaseTab('upgrades')}
                  className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold ${
                    baseTab === 'upgrades'
                      ? 'bg-gradient-to-r from-emerald-600 to-emerald-400 text-zinc-950 shadow-[0_0_12px_rgba(34,197,94,0.4)]'
                      : 'bg-[#1a221c] text-zinc-300 hover:bg-[#232f26]'
                  }`}
                >
                  <Hammer className="h-3.5 w-3.5" /> Base Modules
                </button>
                <button
                  type="button"
                  onClick={() => setBaseTab('mods')}
                  className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold ${
                    baseTab === 'mods' ? 'bg-amber-500 text-zinc-950' : 'bg-[#1e252e] text-zinc-300'
                  }`}
                >
                  <Wrench className="h-3.5 w-3.5" /> Weapon Mods
                </button>
                <button
                  type="button"
                  onClick={() => setBaseTab('defenses')}
                  className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold ${
                    baseTab === 'defenses' ? 'bg-emerald-500 text-zinc-950' : 'bg-[#1e252e] text-zinc-300'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" /> Defenses &amp; Ammo Press
                </button>
                <button
                  type="button"
                  onClick={() => setBaseTab('allies')}
                  className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold ${
                    baseTab === 'allies' ? 'bg-sky-500 text-zinc-950' : 'bg-[#1e252e] text-zinc-300'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" /> AI Survivor Squad ({hud.allies.filter((a) => a.hired).length}/
                  {hud.baseUpgrades.quarters >= 2 ? 3 : hud.baseUpgrades.quarters >= 1 ? 2 : 1})
                </button>
              </div>

              {baseTab === 'upgrades' && (
                <div className="relative overflow-hidden rounded-xl border border-emerald-500/40 bg-[#14202b] p-3 sm:p-4">
                  {/* Resource Strip & Construction Header */}
                  <div className="relative z-10 mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-[#1a2936] px-3 py-2 text-xs tabular-nums shadow">
                    <span className="font-bold text-emerald-300">
                      Fortify Your Compound · Color-coded Survival, Trade, Tech &amp; Defense Modules
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5 font-bold text-[11px]">
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-300">Coins: {hud.coins.toLocaleString()}</span>
                      <span className="rounded bg-slate-500/20 px-2 py-0.5 text-slate-200">Scrap: {hud.inventory.resources.scrap}</span>
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">Wood: {hud.inventory.resources.wood}</span>
                      <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">Mana Crystals: {hud.inventory.resources.manaCrystals}</span>
                    </div>
                  </div>

                  <div className="relative z-10 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {BASE_UPGRADES.map((def) => {
                      const lv = hud.baseUpgrades[def.key] ?? 0;
                      const maxed = lv >= def.maxLevel;
                      const nextTier = !maxed ? def.levels[lv] : null;
                      const currentTier = lv > 0 ? def.levels[lv - 1] : null;
                      const hasCoins = !nextTier || hud.coins >= nextTier.coins;
                      const hasScrap = !nextTier || hud.inventory.resources.scrap >= nextTier.scrap;
                      const hasWood = !nextTier || hud.inventory.resources.wood >= nextTier.wood;
                      const hasMana =
                        !nextTier?.manaCrystals || hud.inventory.resources.manaCrystals >= nextTier.manaCrystals;
                      const canAfford = Boolean(nextTier && hasCoins && hasScrap && hasWood && hasMana);
                      const imgSrc = UPGRADE_IMAGES[def.key];
                      const theme = UPGRADE_CARD_THEMES[def.key];

                      return (
                        <div
                          key={def.key}
                          className="flex flex-col justify-between overflow-hidden rounded-xl border-2 shadow-lg transition-transform duration-150 hover:scale-[1.01]"
                          style={{
                            borderColor: theme.border,
                            background: theme.surfaceBg,
                          }}
                        >
                          <div>
                            {/* Bright Module Illustration Header */}
                            <div className="relative h-28 w-full overflow-hidden border-b border-white/15 bg-[#121a24]">
                              <img
                                src={imgSrc}
                                alt={def.name}
                                className="h-full w-full object-cover brightness-115 contrast-105 saturate-115"
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#16212c]/90 via-transparent to-black/20" />
                              <span
                                className="absolute left-2 top-2 rounded-md border border-white/20 bg-black/65 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-zinc-100"
                              >
                                {theme.category}
                              </span>
                              <span
                                className={`absolute right-2 top-2 rounded-md border px-2 py-0.5 text-[10px] font-black tabular-nums shadow ${theme.badgeCls}`}
                              >
                                LV {lv} / {def.maxLevel}
                              </span>
                            </div>

                            <div className="p-3">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className={`text-sm font-black tracking-wide ${theme.titleCls}`}>
                                  {def.name}
                                </h3>
                                {/* Tier Progress Pips */}
                                <div className="flex items-center gap-1">
                                  {Array.from({ length: def.maxLevel }).map((_, i) => (
                                    <span
                                      key={i}
                                      className={`h-2 w-4 rounded-full ${
                                        i < lv ? theme.pipActive : 'bg-white/15'
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>
                              <p className="mt-1 text-[11px] leading-snug text-zinc-200">{def.description}</p>

                              {/* Current vs Next Comparison */}
                              <div className="mt-2 rounded-lg border border-white/10 bg-[#101821]/85 p-2 text-[11px]">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                  Current Status
                                </div>
                                <div className="font-medium text-zinc-100">
                                  {currentTier ? `Lv ${lv}: ${currentTier.effect}` : 'Not constructed yet (Lv 0)'}
                                </div>
                              </div>

                              {nextTier && (
                                <div
                                  className="mt-2 rounded-lg border bg-[#0f1720]/90 p-2 text-[11px]"
                                  style={{ borderColor: `${theme.border}66` }}
                                >
                                  <div className={`font-bold ${theme.titleCls}`}>
                                    Next · Lv {lv + 1}: {nextTier.title}
                                  </div>
                                  <div className="mt-0.5 text-zinc-200">{nextTier.effect}</div>
                                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold tabular-nums">
                                    <span
                                      className={`rounded px-1.5 py-0.5 ${
                                        hasCoins ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                      }`}
                                    >
                                      Coins {hud.coins}/{nextTier.coins}
                                    </span>
                                    {nextTier.scrap > 0 && (
                                      <span
                                        className={`rounded px-1.5 py-0.5 ${
                                          hasScrap ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                        }`}
                                      >
                                        Scrap {hud.inventory.resources.scrap}/{nextTier.scrap}
                                      </span>
                                    )}
                                    {nextTier.wood > 0 && (
                                      <span
                                        className={`rounded px-1.5 py-0.5 ${
                                          hasWood ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                        }`}
                                      >
                                        Wood {hud.inventory.resources.wood}/{nextTier.wood}
                                      </span>
                                    )}
                                    {nextTier.manaCrystals && (
                                      <span
                                        className={`rounded px-1.5 py-0.5 ${
                                          hasMana ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                        }`}
                                      >
                                        Mana {hud.inventory.resources.manaCrystals}/{nextTier.manaCrystals}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="px-3 pb-3">
                            <button
                              type="button"
                              disabled={maxed || !canAfford}
                              onClick={() => setPendingUpgradeKey(def.key)}
                              className={`w-full rounded-lg bg-gradient-to-r py-2 text-xs font-black uppercase tracking-wider hover:brightness-110 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400 disabled:shadow-none ${theme.btnCls}`}
                            >
                              {maxed ? 'MAX LEVEL' : canAfford ? `Upgrade to Lv ${lv + 1}` : 'Insufficient Resources'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {baseTab === 'mods' && (() => {
                const ownedGuns = hud.inventory.ownedWeapons.filter((id) => !WEAPONS[id]?.isMelee);
                const selectedGunId = ownedGuns.includes(modWeaponId) ? modWeaponId : (ownedGuns[0] ?? 'pistol');
                const selectedGun = WEAPONS[selectedGunId];
                const curMods = hud.weaponMods?.[selectedGunId] ?? {
                  barrel: 'none' as const,
                  mag: 'none' as const,
                  ammo: 'standard' as const,
                };
                const selectedThumb = selectedGun ? resolveWeaponThumb(selectedGun, sprites.weapons) : null;
                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-[#1b2735] px-3 py-2 text-xs">
                      <span className="text-zinc-200">
                        Select an owned firearm to attach Barrel, Magazine, and Special Ammo modifications.
                        {workshopLevel > 0 && (
                          <strong className="ml-1.5 text-emerald-300">
                            (Workshop Lv {workshopLevel}: -{Math.round((1 - workshopDisc) * 100)}% Cost)
                          </strong>
                        )}
                      </span>
                      <span className="font-bold text-amber-300 tabular-nums">
                        Scrap: {hud.inventory.resources.scrap} · Coins: {hud.coins.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedGun && selectedThumb?.src && (
                        <div className="flex h-12 w-24 items-center justify-center rounded-lg border border-white/15 bg-[#131b24] p-1.5">
                          <img src={selectedThumb.src} alt={selectedGun.name} className="h-full w-full object-contain" />
                        </div>
                      )}
                      {ownedGuns.map((wId) => {
                        const gun = WEAPONS[wId];
                        if (!gun) return null;
                        const active = selectedGunId === wId;
                        return (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => setModWeaponId(wId)}
                            className={`rounded-md border px-3 py-1.5 text-xs font-bold ${
                              active
                                ? 'border-amber-400 bg-amber-400 text-zinc-950'
                                : 'border-[#3b4a5d] bg-[#1e2937] text-zinc-200 hover:border-amber-400/60'
                            }`}
                          >
                            {gun.name}
                          </button>
                        );
                      })}
                    </div>

                    {selectedGun && (
                      <div className="grid gap-3 md:grid-cols-3">
                        {[
                          { title: 'Barrel Slot', slot: 'barrel' as const, cur: curMods.barrel, list: BARREL_MOD_DEFS },
                          { title: 'Magazine Slot', slot: 'mag' as const, cur: curMods.mag, list: MAG_MOD_DEFS },
                          { title: 'Ammunition Core', slot: 'ammo' as const, cur: curMods.ammo, list: AMMO_MOD_DEFS },
                        ].map((col) => (
                          <div key={col.slot} className="space-y-2 rounded-lg border border-[#2d3642] bg-[#181d24] p-3">
                            <div className="text-xs font-black uppercase tracking-wider text-sky-300">
                              {col.title}
                            </div>
                            {col.list.map((mod) => {
                              const installed = col.cur === mod.id;
                              const coinCost = Math.round(mod.coins * workshopDisc);
                              const scrapCost = mod.scrap > 0 ? Math.max(1, Math.round(mod.scrap * workshopDisc)) : 0;
                              const afford =
                                hud.coins >= coinCost && hud.inventory.resources.scrap >= scrapCost;
                              return (
                                <div
                                  key={mod.id}
                                  className={`rounded-md border p-2.5 ${
                                    installed
                                      ? 'border-amber-400 bg-amber-500/10'
                                      : 'border-[#29313d] bg-[#12161c]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-zinc-100">{mod.name}</span>
                                    {installed && (
                                      <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-black text-zinc-950">
                                        FITTED
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 text-[11px] text-zinc-400 leading-snug">{mod.effect}</p>
                                  {!installed && (
                                    <button
                                      type="button"
                                      disabled={!afford}
                                      onClick={() => onInstallWeaponMod(selectedGunId, col.slot, mod.id)}
                                      className="mt-2 w-full rounded bg-sky-500 py-1 text-[11px] font-bold text-zinc-950 hover:bg-sky-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                                    >
                                      {mod.coins === 0 && mod.scrap === 0
                                        ? 'Restore Factory'
                                        : `Fit · ${coinCost}c · ${scrapCost} Scrap`}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {baseTab === 'defenses' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2a323d] bg-[#181d24] px-3 py-2 text-xs tabular-nums">
                    <span className="text-zinc-300">
                      Perimeter Traps auto-engage zombies attacking your base; Shock Pylons gain +35% power in Rain!
                    </span>
                    <span className="font-bold text-amber-300">
                      Scrap {hud.inventory.resources.scrap} · Wood {hud.inventory.resources.wood} · Herbs {hud.inventory.resources.herbs} · Crystals {hud.inventory.resources.worldCrystals}
                    </span>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Craftable Base Perimeter Traps
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {Object.values(TRAP_DEFS).map((t) => {
                        const count = hud.baseTraps?.[t.key] ?? 0;
                        const maxed = count >= t.maxCount;
                        const coinCost = Math.round(t.coins * workshopDisc);
                        const scrapCost = t.scrap > 0 ? Math.max(1, Math.round(t.scrap * workshopDisc)) : 0;
                        const woodCost = t.wood > 0 ? Math.max(1, Math.round(t.wood * workshopDisc)) : 0;
                        const afford =
                          !maxed &&
                          hud.coins >= coinCost &&
                          hud.inventory.resources.scrap >= scrapCost &&
                          hud.inventory.resources.wood >= woodCost &&
                          (!t.worldCrystals || hud.inventory.resources.worldCrystals >= t.worldCrystals);
                        return (
                          <div key={t.key} className="flex flex-col justify-between rounded-lg border border-[#2d3642] bg-[#181d24] p-3">
                            <div>
                              <div className="flex items-start gap-2.5">
                                <TrapIconSvg trapKey={t.key} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-sm font-bold text-zinc-100">{t.name}</span>
                                    <span className="shrink-0 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold tabular-nums text-emerald-300">
                                      {count} / {t.maxCount}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs text-zinc-400">{t.effect}</p>
                                </div>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold text-amber-300 tabular-nums">
                                <span>{coinCost}c</span>
                                <span>· {scrapCost} Scrap</span>
                                <span>· {woodCost} Wood</span>
                                {t.worldCrystals && <span>· {t.worldCrystals} Surface Crystals</span>}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!afford}
                              onClick={() => onCraftTrap(t.key)}
                              className="mt-3 w-full rounded bg-emerald-500 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                            >
                              {maxed ? 'MAX DEPLOYED' : afford ? 'Deploy Trap' : 'Insufficient Resources'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                      Ammo Press Crafting Bench
                    </h3>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        {
                          kind: 'ammo' as const,
                          title: `+${workshopAmmoYield} Reserve Ammo`,
                          costLabel: '15c · 2 Scrap',
                          disabled: hud.coins < 15 || hud.inventory.resources.scrap < 2,
                        },
                        {
                          kind: 'grenade' as const,
                          title: '+1 Frag Grenade',
                          costLabel: '35c · 2 Scrap',
                          disabled:
                            (hud.throwables?.grenade ?? 0) >= THROWABLE_DEFS.grenade.maxCarry ||
                            hud.coins < 35 ||
                            hud.inventory.resources.scrap < 2,
                        },
                        {
                          kind: 'molotov' as const,
                          title: '+1 Molotov Cocktail',
                          costLabel: '30c · 2 Herbs · 1 Wood',
                          disabled:
                            (hud.throwables?.molotov ?? 0) >= THROWABLE_DEFS.molotov.maxCarry ||
                            hud.coins < 30 ||
                            hud.inventory.resources.herbs < 2 ||
                            hud.inventory.resources.wood < 1,
                        },
                        {
                          kind: 'decoy' as const,
                          title: '+1 Decoy Flare',
                          costLabel: '25c · 1 Scrap',
                          disabled:
                            (hud.throwables?.decoy ?? 0) >= THROWABLE_DEFS.decoy.maxCarry ||
                            hud.coins < 25 ||
                            hud.inventory.resources.scrap < 1,
                        },
                      ].map((c) => (
                        <div key={c.kind} className="flex flex-col justify-between rounded-lg border border-[#2d3642] bg-[#181d24] p-3">
                          <div className="flex items-start gap-2.5">
                            <AmmoBenchIconSvg kind={c.kind} />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-zinc-100">{c.title}</div>
                              <div className="mt-1 text-[11px] font-semibold text-amber-300 tabular-nums">
                                {c.costLabel}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={c.disabled}
                            onClick={() => onCraftAmmoPress(c.kind)}
                            className="mt-2.5 w-full rounded bg-amber-500 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-400"
                          >
                            Craft
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {baseTab === 'allies' && (
                <div className="space-y-3">
                  <p className="text-xs text-zinc-400">
                    Hire AI shooter teammates to follow you in combat or guard your base against zombie raids. Upgrade
                    <span className="font-semibold text-amber-300"> Survivor Quarters </span>
                    to expand squad capacity up to 3.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {hud.allies.map((ally) => {
                      const maxSlots = hud.baseUpgrades.quarters >= 2 ? 3 : hud.baseUpgrades.quarters >= 1 ? 2 : 1;
                      const hiredCount = hud.allies.filter((a) => a.hired).length;
                      const slotsFull = hiredCount >= maxSlots;

                      return (
                        <div key={ally.id} className="flex flex-col justify-between rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                          <div className="flex items-start gap-3">
                            <SquadAvatarSvg role={ally.role} />
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-zinc-100">{ally.name}</div>
                              <div className="text-xs text-sky-400">{ally.role}</div>
                              <div className="mt-1.5 text-xs text-zinc-300 tabular-nums">
                                HP {ally.maxHp} · Rifle DMG {ally.damage}
                              </div>
                            </div>
                          </div>
                          <div className="mt-3">
                            {ally.hired ? (
                              <button
                                type="button"
                                onClick={() => onToggleAllyMode(ally.id)}
                                className={`w-full rounded py-1.5 text-xs font-bold ${
                                  ally.mode === 'follow'
                                    ? 'bg-sky-500 text-zinc-950'
                                    : 'border border-amber-500/70 bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {ally.mode === 'follow' ? 'Mode: Following You' : 'Mode: Guarding Base'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={slotsFull || hud.coins < ally.hireCost}
                                onClick={() => onHireAlly(ally.id)}
                                className="flex w-full items-center justify-center gap-1.5 rounded bg-amber-500 py-1.5 text-xs font-bold text-zinc-950 disabled:bg-zinc-700 disabled:text-zinc-400"
                              >
                                <Coins className="h-3.5 w-3.5" />
                                <span>{slotsFull ? 'Upgrade Quarters' : `Hire · ${ally.hireCost}`}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------------- 10-DUNGEON RIFT GATE & LAST STAND ARENA ---------------- */}
          {modal === 'dungeons' && (
            <div className="relative space-y-3.5 overflow-hidden rounded-xl border border-purple-500/50 bg-[#050309] p-3 sm:p-4">
              {/* Centered Pink / Magenta Spotlight Glow */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 28%, rgba(236,72,153,0.18), rgba(147,51,234,0.1) 42%, transparent 74%)',
                }}
              />

              {/* Subtle Purple & Pink Floating Rift Particles */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {[
                  { left: '10%', top: '72%', delay: '0s', cls: 'bg-purple-400/75 shadow-[0_0_8px_rgba(192,132,252,0.9)] h-1.5 w-1.5' },
                  { left: '28%', top: '86%', delay: '1.4s', cls: 'bg-pink-400/75 shadow-[0_0_8px_rgba(244,114,182,0.9)] h-2 w-2' },
                  { left: '52%', top: '65%', delay: '0.7s', cls: 'bg-purple-300/70 shadow-[0_0_8px_rgba(216,180,254,0.85)] h-1.5 w-1.5' },
                  { left: '74%', top: '82%', delay: '2.1s', cls: 'bg-pink-400/75 shadow-[0_0_8px_rgba(244,114,182,0.9)] h-2 w-2' },
                  { left: '90%', top: '58%', delay: '1.1s', cls: 'bg-purple-400/75 shadow-[0_0_8px_rgba(192,132,252,0.9)] h-1.5 w-1.5' },
                ].map((p, idx) => (
                  <span
                    key={idx}
                    className={`ambient-particle absolute rounded-full ${p.cls}`}
                    style={{ left: p.left, top: p.top, animationDelay: p.delay }}
                  />
                ))}
              </div>

              {/* Stylized DUNGEONS Portal Crest + Milestone Bosses Trophy Bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/45 bg-gradient-to-r from-[#16081d]/95 via-[#0f0818]/95 to-[#1b0a18]/95 px-3 py-2.5 text-xs shadow-[0_0_24px_rgba(244,63,94,0.18)]">
                <div className="flex items-center gap-2.5">
                  <DungeonsCrestSvg className="h-8 w-8 shrink-0" />
                  <div>
                    <div className="text-sm font-black uppercase tracking-[0.2em] bg-gradient-to-r from-amber-300 via-rose-400 to-purple-300 bg-clip-text text-transparent">
                      DUNGEONS · 10-TIER RIFT
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-pink-300">
                      <Trophy className="h-3.5 w-3.5 text-amber-400" />
                      <span>25-Level Milestone Bosses Defeated: {hud.defeatedMilestoneBosses.length}</span>
                    </div>
                  </div>
                </div>
                <span className="rounded border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 tabular-nums">
                  Next Milestone: Lv {Math.max(25, (Math.floor(hud.playerLevel / 25) + 1) * 25)}
                </span>
              </div>

              {/* Nightmare Mode Toggle + Last Stand Endless Arena */}
              <div className="relative z-10 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onToggleNightmareMode}
                  className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                    hud.nightmareMode
                      ? 'border-red-500 bg-[#220a12] shadow-[0_0_18px_rgba(239,68,68,0.28)]'
                      : 'border-purple-500/40 bg-[#0b0714] hover:border-red-400/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-red-400 drop-shadow-[0_0_6px_rgba(248,113,113,0.5)]">
                      <Flame className="h-4 w-4 text-red-400" />
                      <span>Nightmare Dungeon Mode</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      +120% Enemy HP, +65% DMG, ×2.2 XP &amp; Double Loot Drops.
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2.5 py-1 text-[10px] font-black ${
                      hud.nightmareMode ? 'bg-red-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {hud.nightmareMode ? 'ACTIVE' : 'OFF'}
                  </span>
                </button>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-purple-500/50 bg-[#10081c] p-3 shadow-[0_0_16px_rgba(168,85,247,0.2)]">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-red-400 drop-shadow-[0_0_6px_rgba(248,113,113,0.45)]">
                      <Skull className="h-4 w-4 text-pink-400" />
                      <span>Last Stand Arena</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-300 tabular-nums">
                      Endless waves · Best Wave: <strong className="text-amber-300">{hud.bestArenaWave}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={hud.zone === 'arena'}
                    onClick={() => {
                      onEnterArena();
                      onClose();
                    }}
                    className="shrink-0 rounded bg-gradient-to-r from-purple-600 to-pink-500 px-3 py-1.5 text-xs font-black uppercase text-white shadow-[0_0_14px_rgba(236,72,153,0.45)] hover:brightness-110 disabled:bg-none disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    {hud.zone === 'arena' ? 'Inside' : 'Enter Arena'}
                  </button>
                </div>
              </div>

              {hud.zone !== 'overworld' && (
                <div className="relative z-10 flex items-center justify-between gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3">
                  <span className="text-xs font-semibold text-amber-200">
                    Currently inside {hud.zoneName}. Return safely to your Survival Base anytime.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onEnterZone('overworld');
                      onClose();
                    }}
                    className="shrink-0 rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950"
                  >
                    Return to Base
                  </button>
                </div>
              )}

              <div className="relative z-10 grid gap-3.5 sm:grid-cols-2">
                {DUNGEONS.map((d) => {
                  const unlocked = hud.playerLevel >= d.requiredLevel;
                  const bossDone = hud.story.bossesDefeated[d.id];
                  const collectible = RESOURCES[d.collectibleKey];
                  const bannerImg = DUNGEON_IMAGES[d.id];
                  const diffLabel =
                    d.number <= 2
                      ? 'Standard Rift'
                      : d.number <= 5
                      ? 'Hardened'
                      : d.number <= 8
                      ? 'Nightmare Tier'
                      : 'Apex End-Game';
                  return (
                    <div
                      key={d.id}
                      className={`flex flex-col justify-between overflow-hidden rounded-xl border-2 bg-[#080510]/95 transition-transform duration-150 ${
                        unlocked
                          ? 'border-purple-500/75 shadow-[0_0_24px_rgba(168,85,247,0.28)] hover:border-pink-400/80'
                          : 'border-purple-900/50 opacity-85'
                      }`}
                    >
                      <div>
                        {/* 16:9 Bespoke Dungeon Art Banner */}
                        <div className="relative aspect-video w-full overflow-hidden border-b border-purple-500/40 bg-[#0d0717]">
                          <img
                            src={bannerImg}
                            alt={d.name}
                            className={`h-full w-full object-cover ${unlocked ? '' : 'grayscale-[45%] brightness-75'}`}
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080510] via-black/25 to-transparent" />
                          <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                            <span className="rounded border border-purple-400/60 bg-[#090412]/90 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-pink-300">
                              Tier {d.number} · {diffLabel}
                            </span>
                          </div>
                          <span
                            className={`absolute right-2.5 top-2.5 rounded px-2 py-0.5 text-[10px] font-black tabular-nums ${
                              unlocked
                                ? 'border border-emerald-400/60 bg-emerald-950/90 text-emerald-300'
                                : 'border border-red-400/60 bg-red-950/90 text-red-300'
                            }`}
                          >
                            {unlocked ? `UNLOCKED · LV ${d.requiredLevel}+` : `LOCKED · LV ${d.requiredLevel}`}
                          </span>
                          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <DungeonLogoSvg zoneId={d.id} color={d.accentColor} />
                              <div className="min-w-0">
                                <h3 className="truncate text-sm sm:text-base font-black tracking-wide text-red-400 drop-shadow-[0_0_10px_rgba(248,113,113,0.7)]">
                                  D{d.number}. {d.name}
                                </h3>
                                <div className="truncate text-[11px] font-bold text-purple-200">{d.subtitle}</div>
                              </div>
                            </div>
                            {bossDone && (
                              <span className="shrink-0 rounded border border-emerald-400/60 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                                BOSS CLEARED ✓
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-pink-300">
                              Boss: <strong className="text-red-300">{d.bossName}</strong>
                            </span>
                            <span className="rounded border border-purple-500/35 bg-[#120a1f] px-2 py-0.5 text-[10px] font-semibold text-purple-200">
                              Resource: {collectible?.name}
                            </span>
                          </div>

                          <p className="mt-2 text-xs leading-relaxed text-zinc-300">{d.description}</p>
                          <div className="mt-2 rounded border border-purple-500/30 bg-[#0d0816] px-2.5 py-1.5 text-[11px] text-zinc-200">
                            <span className="font-bold text-amber-300">Objective:</span> {d.objectiveText}
                          </div>
                          <div className="mt-1.5 text-[11px] font-medium text-sky-300">
                            <span className="font-bold text-pink-300">Rewards:</span> {d.rewardsSummary}
                          </div>
                        </div>
                      </div>

                      <div className="px-3.5 pb-3.5">
                        <button
                          type="button"
                          disabled={!unlocked || hud.zone === d.id}
                          onClick={() => {
                            onEnterZone(d.id);
                            onClose();
                          }}
                          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 py-2 text-xs font-black uppercase tracking-wider text-white shadow-[0_0_16px_rgba(168,85,247,0.45)] hover:brightness-110 disabled:bg-none disabled:bg-zinc-800 disabled:text-zinc-500 disabled:shadow-none"
                        >
                          {!unlocked ? (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              <span>Requires Level {d.requiredLevel} (Current: {hud.playerLevel})</span>
                            </>
                          ) : hud.zone === d.id ? (
                            <span>Currently Inside</span>
                          ) : (
                            <span>Enter Dungeon {d.number}</span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------------- QUESTS ---------------- */}
          {modal === 'quests' && (
            <div className="space-y-2.5">
              {QUESTS.map((q) => {
                const st = hud.quests.find((s) => s.id === q.id);
                if (!st) return null;
                if (q.unlockAfterQuestId) {
                  const pre = hud.quests.find((s) => s.id === q.unlockAfterQuestId);
                  if (!pre?.completed && !st.completed && st.progress === 0) return null;
                }
                const pct = Math.min(100, (st.progress / q.objective.target) * 100);
                return (
                  <div
                    key={q.id}
                    className={`flex flex-col justify-between gap-2 rounded-lg border p-3.5 sm:flex-row sm:items-center ${
                      st.claimed
                        ? 'border-[#252b34] bg-[#14181e] opacity-60'
                        : st.completed
                        ? 'border-emerald-500/70 bg-[#14221c]'
                        : 'border-[#2d3642] bg-[#181d24]'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            q.isStory ? 'bg-amber-500/20 text-amber-300' : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {q.isStory ? 'Story' : 'Bounty'}
                        </span>
                        <span className="font-bold text-sm text-zinc-100">{q.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">{q.description}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-1.5 w-40 overflow-hidden rounded bg-zinc-800">
                          <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-zinc-300">
                          {st.progress} / {q.objective.target}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <div className="text-[11px] font-semibold text-amber-300 tabular-nums">
                        +{q.rewards.xp.toLocaleString()} XP · +{q.rewards.coins.toLocaleString()} Coins
                      </div>
                      {st.claimed ? (
                        <span className="text-xs font-bold text-emerald-400">Claimed ✓</span>
                      ) : st.completed ? (
                        <button
                          type="button"
                          onClick={() => onClaimQuest(q.id)}
                          className="rounded bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                        >
                          Claim Reward
                        </button>
                      ) : (
                        <span className="text-xs text-zinc-500">In Progress</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ---------------- SETTINGS (7-TAB SUITE) ---------------- */}
          {modal === 'settings' && (
            <div className="space-y-4">
              {/* Top Section Tabs + Reset Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#272f3a] pb-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'controls', label: 'Controls' },
                      { id: 'graphics', label: 'Graphics' },
                      { id: 'performance', label: 'Frame Rate' },
                      { id: 'audio', label: 'Audio' },
                      { id: 'gameplay', label: 'Gameplay' },
                      { id: 'accessibility', label: 'Accessibility' },
                      { id: 'privacy', label: 'Privacy & Ad Consent' },
                    ] as { id: SettingsSection; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSettingsTab(t.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                        settingsTab === t.id
                          ? 'bg-amber-500 text-zinc-950'
                          : t.id === 'privacy'
                          ? 'border border-sky-500/40 bg-[#152230] text-sky-200 hover:bg-[#1b2d40]'
                          : 'bg-[#1e252e] text-zinc-300 hover:bg-[#262f3b]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {settingsTab !== 'privacy' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings(resetSettingsSection(settings, settingsTab))}
                      className="rounded border border-[#34404e] bg-[#181e27] px-2.5 py-1 text-[11px] font-bold text-zinc-300 hover:border-amber-400"
                    >
                      Reset Tab
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const def = createDefaultGameSettings('medium', true);
                      onToggleTouchControls(true);
                      onUpdateSettings(def);
                      onResetHudLayout();
                    }}
                    className="rounded border border-red-500/40 bg-[#241618] px-2.5 py-1 text-[11px] font-bold text-red-300 hover:border-red-400"
                  >
                    Reset All
                  </button>
                </div>
              </div>

              {/* 1. CONTROLS TAB */}
              {settingsTab === 'controls' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div>
                      <div className="text-sm font-bold text-zinc-100">Mobile Touch Joystick & Action Pad</div>
                      <div className="text-xs text-zinc-400">
                        Floating virtual movement joystick on left, customizable combat buttons on right.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !touchControlsEnabled;
                        onToggleTouchControls(next);
                        onUpdateSettings({
                          ...settings,
                          controls: { ...settings.controls, touchControlsEnabled: next },
                        });
                      }}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-bold shrink-0 ${
                        touchControlsEnabled ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-700 text-zinc-200'
                      }`}
                    >
                      {touchControlsEnabled ? 'ENABLED' : 'HIDDEN'}
                    </button>
                  </div>

                  {/* Sliders */}
                  <div className="space-y-3 rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="w-44 text-xs font-semibold text-zinc-200">Joystick Sensitivity</span>
                      <input
                        type="range"
                        min={0.6}
                        max={1.6}
                        step={0.05}
                        value={settings.controls.joystickSensitivity}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            controls: { ...settings.controls, joystickSensitivity: parseFloat(e.target.value) },
                          })
                        }
                        className="flex-1 accent-amber-500"
                      />
                      <span className="w-12 text-right font-mono text-xs tabular-nums text-amber-300">
                        {settings.controls.joystickSensitivity.toFixed(2)}x
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="w-44 text-xs font-semibold text-zinc-200">Camera Pan Sensitivity</span>
                      <input
                        type="range"
                        min={0.6}
                        max={1.6}
                        step={0.05}
                        value={settings.controls.cameraSensitivity}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            controls: { ...settings.controls, cameraSensitivity: parseFloat(e.target.value) },
                          })
                        }
                        className="flex-1 accent-sky-400"
                      />
                      <span className="w-12 text-right font-mono text-xs tabular-nums text-sky-300">
                        {settings.controls.cameraSensitivity.toFixed(2)}x
                      </span>
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {[
                      {
                        key: 'aimAssist' as const,
                        label: 'Smart Aim Assist',
                        desc: 'Auto-orient toward nearest hostile when aiming or firing.',
                      },
                      {
                        key: 'vibration' as const,
                        label: 'Haptic Vibration',
                        desc: 'Subtle mobile pulse on incoming hits.',
                      },
                      {
                        key: 'invertCamera' as const,
                        label: 'Invert Camera Offset',
                        desc: 'Mirror lateral isometric lead offset.',
                      },
                    ].map((opt) => {
                      const on = settings.controls[opt.key];
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              controls: { ...settings.controls, [opt.key]: !on },
                            })
                          }
                          className={`flex flex-col items-start justify-between rounded-lg border p-3 text-left ${
                            on
                              ? 'border-amber-400/70 bg-amber-500/10'
                              : 'border-[#2d3642] bg-[#181d24]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-xs font-bold text-zinc-100">{opt.label}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                                on ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-700 text-zinc-300'
                              }`}
                            >
                              {on ? 'ON' : 'OFF'}
                            </span>
                          </div>
                          <span className="mt-1 text-[11px] text-zinc-400">{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* HUD Layout Editor Launch */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-500/40 bg-[#121b24] p-3.5">
                    <div>
                      <div className="text-sm font-bold text-sky-300">Custom HUD Button Placement</div>
                      <div className="text-xs text-zinc-400">
                        Reposition joystick, fire, aim, jump, reload, and utility buttons freely.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onResetHudLayout}
                        className="rounded-lg border border-[#34404e] bg-[#181e27] px-3 py-2 text-xs font-bold text-zinc-300 hover:border-amber-400"
                      >
                        Default HUD
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenHudEditor();
                        }}
                        className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 hover:bg-sky-300"
                      >
                        Edit HUD Layout
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. GRAPHICS TAB */}
              {settingsTab === 'graphics' && (
                <div className="space-y-3">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Quality Presets
                      </h3>
                      {settings.graphicsPreset === 'custom' && (
                        <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                          Custom Active
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => {
                        const info = GRAPHICS_PRESET_DETAILS[q];
                        const active = settings.graphicsPreset === q || (settings.graphicsPreset !== 'custom' && graphics === q);
                        return (
                          <button
                            key={q}
                            type="button"
                            onClick={() => {
                              onUpdateGraphics(q);
                              onUpdateSettings(applyGraphicsPreset(settings, q));
                            }}
                            className={`rounded-lg border p-2.5 text-left ${
                              active
                                ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                : 'border-[#2d3642] bg-[#181d24] text-zinc-300 hover:border-zinc-500'
                            }`}
                          >
                            <div className="text-xs font-black uppercase">{info.label}</div>
                            <div className="mt-0.5 text-[10px] text-zinc-400 leading-snug">{info.summary}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Graphics Controls */}
                  <div className="space-y-3 rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="w-40 text-xs font-semibold text-zinc-200">Resolution Scale</span>
                      <input
                        type="range"
                        min={0.75}
                        max={1.25}
                        step={0.05}
                        value={settings.graphicsDetail.resolutionScale}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            graphicsPreset: 'custom',
                            graphicsDetail: {
                              ...settings.graphicsDetail,
                              resolutionScale: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="flex-1 accent-amber-500"
                      />
                      <span className="w-12 text-right font-mono text-xs tabular-nums text-amber-300">
                        {Math.round(settings.graphicsDetail.resolutionScale * 100)}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="w-40 text-xs font-semibold text-zinc-200">Particle Density</span>
                      <input
                        type="range"
                        min={0.3}
                        max={1.25}
                        step={0.05}
                        value={settings.graphicsDetail.particleDensity}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            graphicsPreset: 'custom',
                            graphicsDetail: {
                              ...settings.graphicsDetail,
                              particleDensity: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="flex-1 accent-sky-400"
                      />
                      <span className="w-12 text-right font-mono text-xs tabular-nums text-sky-300">
                        {Math.round(settings.graphicsDetail.particleDensity * 100)}%
                      </span>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3 pt-1">
                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">Texture Detail</div>
                        <div className="grid grid-cols-3 gap-1">
                          {(['low', 'medium', 'high'] as const).map((td) => (
                            <button
                              key={td}
                              type="button"
                              onClick={() =>
                                onUpdateSettings({
                                  ...settings,
                                  graphicsPreset: 'custom',
                                  graphicsDetail: { ...settings.graphicsDetail, textureDetail: td },
                                })
                              }
                              className={`rounded py-1.5 text-[10px] font-bold uppercase ${
                                settings.graphicsDetail.textureDetail === td
                                  ? 'bg-amber-500 text-zinc-950'
                                  : 'bg-[#12161b] text-zinc-300'
                              }`}
                            >
                              {td}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">Shadow Resolution</div>
                        <div className="grid grid-cols-3 gap-1">
                          {([512, 1024, 2048] as const).map((sr) => (
                            <button
                              key={sr}
                              type="button"
                              onClick={() =>
                                onUpdateSettings({
                                  ...settings,
                                  graphicsPreset: 'custom',
                                  graphicsDetail: { ...settings.graphicsDetail, shadowResolution: sr },
                                })
                              }
                              className={`rounded py-1.5 text-[10px] font-bold ${
                                settings.graphicsDetail.shadowResolution === sr
                                  ? 'bg-amber-500 text-zinc-950'
                                  : 'bg-[#12161b] text-zinc-300'
                              }`}
                            >
                              {sr}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">Foliage Density</div>
                        <div className="grid grid-cols-3 gap-1">
                          {(['low', 'medium', 'high'] as const).map((fd) => (
                            <button
                              key={fd}
                              type="button"
                              onClick={() =>
                                onUpdateSettings({
                                  ...settings,
                                  graphicsPreset: 'custom',
                                  graphicsDetail: { ...settings.graphicsDetail, foliageDensity: fd },
                                })
                              }
                              className={`rounded py-1.5 text-[10px] font-bold uppercase ${
                                settings.graphicsDetail.foliageDensity === fd
                                  ? 'bg-amber-500 text-zinc-950'
                                  : 'bg-[#12161b] text-zinc-300'
                              }`}
                            >
                              {fd}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { key: 'shadows' as const, label: 'Dynamic Shadows' },
                      { key: 'bloom' as const, label: 'HDR Bloom Glow' },
                      { key: 'fogAtmosphere' as const, label: 'Atmospheric Fog' },
                      { key: 'antiAliasing' as const, label: 'Anti-Aliasing*' },
                    ].map((t) => {
                      const on = settings.graphicsDetail[t.key];
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              graphicsPreset: 'custom',
                              graphicsDetail: { ...settings.graphicsDetail, [t.key]: !on },
                            })
                          }
                          className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-bold ${
                            on
                              ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                              : 'border-[#2d3642] bg-[#181d24] text-zinc-300'
                          }`}
                        >
                          <span>{t.label}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                              on ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-700 text-zinc-300'
                            }`}
                          >
                            {on ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    *Anti-aliasing changes take full effect on next page reload / WebGL context initialization.
                  </p>
                </div>
              )}

              {/* 3. FRAME RATE & PERFORMANCE TAB */}
              {settingsTab === 'performance' && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Power & Thermal Profile
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(
                        [
                          { id: 'battery', label: 'Battery Saver', desc: 'Lower pixel scale & cooler mobile run.' },
                          { id: 'balanced', label: 'Balanced', desc: 'Recommended stability for landscape play.' },
                          { id: 'high', label: 'High Performance', desc: 'Crisp resolution & fastest response.' },
                        ] as const
                      ).map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              performance: { ...settings.performance, fpsMode: pm.id },
                            })
                          }
                          className={`rounded-lg border p-3 text-left ${
                            settings.performance.fpsMode === pm.id
                              ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                              : 'border-[#2d3642] bg-[#12161b] text-zinc-300'
                          }`}
                        >
                          <div className="text-xs font-black uppercase">{pm.label}</div>
                          <div className="mt-0.5 text-[11px] text-zinc-400">{pm.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Frame Rate Limit
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {([0, 30, 45, 60] as const).map((cap) => (
                        <button
                          key={cap}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              performance: { ...settings.performance, fpsLimit: cap },
                            })
                          }
                          className={`rounded-lg border py-2 text-xs font-bold ${
                            settings.performance.fpsLimit === cap
                              ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                              : 'border-[#2d3642] bg-[#12161b] text-zinc-300'
                          }`}
                        >
                          {cap === 0 ? 'Uncapped' : `${cap} FPS`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        performance: {
                          ...settings.performance,
                          showFps: !settings.performance.showFps,
                        },
                      })
                    }
                    className="flex w-full items-center justify-between rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5 text-left"
                  >
                    <div>
                      <div className="text-sm font-bold text-zinc-100">Show Live FPS Counter</div>
                      <div className="text-xs text-zinc-400">
                        Displays a compact framerate pill in the top-right corner of the HUD.
                      </div>
                    </div>
                    <span
                      className={`rounded px-3 py-1 text-xs font-black ${
                        settings.performance.showFps
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-zinc-700 text-zinc-300'
                      }`}
                    >
                      {settings.performance.showFps ? 'VISIBLE' : 'HIDDEN'}
                    </span>
                  </button>
                </div>
              )}

              {/* 4. AUDIO TAB */}
              {settingsTab === 'audio' && (
                <div className="space-y-3 rounded-lg border border-[#2d3642] bg-[#181d24] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                      Audio Mixer
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateAudio({ ...audio, muted: !audio.muted })}
                      className="flex items-center gap-1.5 rounded border border-[#323b47] bg-[#12161b] px-2.5 py-1 text-xs font-semibold"
                    >
                      {audio.muted ? (
                        <VolumeX className="h-3.5 w-3.5 text-red-400" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      {audio.muted ? 'Muted' : 'Audio On'}
                    </button>
                  </div>

                  {[
                    { key: 'masterVolume' as const, label: 'Master Volume', fallback: 1.0 },
                    { key: 'menuMusicVolume' as const, label: 'Main Menu Music', fallback: 0.62 },
                    { key: 'musicVolume' as const, label: 'Combat & World Score', fallback: 0.45 },
                    { key: 'narrationVolume' as const, label: 'Cinematic Narration', fallback: 0.95 },
                    { key: 'sfxVolume' as const, label: 'Effects Volume', fallback: 0.72 },
                    { key: 'weaponVolume' as const, label: 'Weapon Fire Volume', fallback: 0.85 },
                    { key: 'zombieVolume' as const, label: 'Zombie Sounds', fallback: 0.82 },
                    { key: 'ambienceVolume' as const, label: 'Weather & Ambience', fallback: 0.48 },
                    { key: 'bassLevel' as const, label: 'Bass Punch & Sub EQ', fallback: 0.78 },
                  ].map((sl) => {
                    const val = audio[sl.key] ?? sl.fallback;
                    return (
                      <div key={sl.key} className="flex items-center justify-between gap-4">
                        <span className="w-40 text-xs text-zinc-300">{sl.label}</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={val}
                          onChange={(e) => onUpdateAudio({ ...audio, [sl.key]: parseFloat(e.target.value) })}
                          className="flex-1 accent-amber-500"
                        />
                        <span className="w-10 text-right text-xs tabular-nums text-zinc-400">
                          {Math.round(val * 100)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 5. GAMEPLAY TAB */}
              {settingsTab === 'gameplay' && (
                <div className="space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {[
                      {
                        key: 'autoPickupLoot' as const,
                        label: 'Magnetic Loot Auto-Pickup',
                        desc: 'Pull nearby crystals & scrap drops toward you automatically.',
                      },
                      {
                        key: 'damageNumbers' as const,
                        label: 'Floating Damage Popups',
                        desc: 'Show floating hit & critical numbers above zombies.',
                      },
                      {
                        key: 'directionArrows' as const,
                        label: 'World Direction Arrows',
                        desc: 'Show distance pointers toward events, cache, and tutorial steps.',
                      },
                      {
                        key: 'cameraShake' as const,
                        label: 'Impact Camera Shake',
                        desc: 'Dynamic recoil & boss slam screen vibration.',
                      },
                      {
                        key: 'showMinimap' as const,
                        label: 'Tactical Radar Minimap',
                        desc: 'Display top-right circular radar with hostiles and events.',
                      },
                      {
                        key: 'tutorialGuidance' as const,
                        label: 'Interactive Tutorial Tips',
                        desc: 'Enable step-by-step camp training overlays.',
                      },
                    ].map((opt) => {
                      const on = settings.gameplay[opt.key];
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              gameplay: { ...settings.gameplay, [opt.key]: !on },
                            })
                          }
                          className={`flex items-start justify-between gap-2 rounded-lg border p-3 text-left ${
                            on
                              ? 'border-amber-400/65 bg-amber-500/10'
                              : 'border-[#2d3642] bg-[#181d24]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold text-zinc-100">{opt.label}</div>
                            <div className="mt-0.5 text-[11px] text-zinc-400">{opt.desc}</div>
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-black ${
                              on ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-700 text-zinc-300'
                            }`}
                          >
                            {on ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Story & Onboarding Replay */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                        Opening Cinematic & Camp Training
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Replay the outbreak introduction or interactive combat/base tutorial anytime.
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onReplayIntro();
                        }}
                        className="rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500 hover:text-zinc-950"
                      >
                        Replay Opening Intro
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onReplayTutorial();
                        }}
                        className="rounded-lg border border-sky-400/60 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-sky-400 hover:text-zinc-950"
                      >
                        Replay Tutorial
                      </button>
                    </div>
                  </div>

                  {/* SECRET DEVELOPER WORLD EVENT TESTING (ONLY UNLOCKED VIA ?dev=1 OR 7-TAP HEADER) */}
                  {devUnlocked && onDevTriggerWorldEvent && (
                    <div className="rounded-lg border border-purple-500/60 bg-[#181224] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-purple-300">
                          Developer Event Tester
                        </span>
                        {onDevFastForwardEvents && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => onDevFastForwardEvents(60)}
                              className="rounded border border-purple-400/50 bg-[#231936] px-2 py-0.5 text-[10px] font-bold text-purple-200"
                            >
                              +60s Cooldowns
                            </button>
                            <button
                              type="button"
                              onClick={() => onDevFastForwardEvents(300)}
                              className="rounded border border-purple-400/50 bg-[#231936] px-2 py-0.5 text-[10px] font-bold text-purple-200"
                            >
                              +5m Cooldowns
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(WORLD_EVENT_DEFS) as WorldEventId[]).map((evId) => (
                          <button
                            key={evId}
                            type="button"
                            onClick={() => {
                              onClose();
                              onDevTriggerWorldEvent(evId);
                            }}
                            className="rounded border border-purple-400/40 bg-[#120e1b] px-2.5 py-1 text-[10px] font-bold text-zinc-200 hover:border-purple-300"
                          >
                            {WORLD_EVENT_DEFS[evId].title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 6. ACCESSIBILITY TAB */}
              {settingsTab === 'accessibility' && (
                <div className="space-y-3">
                  <div className="space-y-3 rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="w-40 text-xs font-semibold text-zinc-200">HUD Scale</span>
                      <input
                        type="range"
                        min={0.85}
                        max={1.25}
                        step={0.05}
                        value={settings.accessibility.hudScale}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            accessibility: {
                              ...settings.accessibility,
                              hudScale: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="flex-1 accent-amber-500"
                      />
                      <span className="w-12 text-right font-mono text-xs tabular-nums text-amber-300">
                        {Math.round(settings.accessibility.hudScale * 100)}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="w-40 text-xs font-semibold text-zinc-200">UI Panel Opacity</span>
                      <input
                        type="range"
                        min={0.6}
                        max={1}
                        step={0.05}
                        value={settings.accessibility.uiOpacity}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            accessibility: {
                              ...settings.accessibility,
                              uiOpacity: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="flex-1 accent-sky-400"
                      />
                      <span className="w-12 text-right font-mono text-xs tabular-nums text-sky-300">
                        {Math.round(settings.accessibility.uiOpacity * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                      HUD Text Size
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['small', 'normal', 'large'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              accessibility: { ...settings.accessibility, textSize: sz },
                            })
                          }
                          className={`rounded-lg border py-2 text-xs font-bold uppercase ${
                            settings.accessibility.textSize === sz
                              ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                              : 'border-[#2d3642] bg-[#12161b] text-zinc-300'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        accessibility: {
                          ...settings.accessibility,
                          highContrast: !settings.accessibility.highContrast,
                        },
                      })
                    }
                    className="flex w-full items-center justify-between rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5 text-left"
                  >
                    <div>
                      <div className="text-sm font-bold text-zinc-100">High Contrast HUD Outlines</div>
                      <div className="text-xs text-zinc-400">
                        Boosts border brightness and background contrast on touch controls and status cards.
                      </div>
                    </div>
                    <span
                      className={`rounded px-3 py-1 text-xs font-black ${
                        settings.accessibility.highContrast
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-zinc-700 text-zinc-300'
                      }`}
                    >
                      {settings.accessibility.highContrast ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              )}

              {/* 7. PRIVACY & AD CONSENT TAB */}
              {settingsTab === 'privacy' && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-sky-500/35 bg-[#141a22] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-lg">
                        <div className="text-xs font-black uppercase tracking-wider text-sky-300">
                          Privacy &amp; Ad Consent (Google UMP)
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                          {adState?.isNativeAndroid
                            ? `Android AdMob UMP Status: ${adState.consentStatus}${adState.canRequestAds ? ' · Ads Permitted' : ' · Waiting / Restricted'}${adState.privacyOptionsRequired ? ' · Privacy Form Required' : ''}`
                            : 'Browser Preview Mode — Native AdMob ads and Google UMP consent dialogs are disabled on web preview and run only on Android builds.'}
                        </p>
                      </div>
                      {onOpenPrivacyConsent && (
                        <button
                          type="button"
                          disabled={privacyBusy}
                          onClick={async () => {
                            setPrivacyBusy(true);
                            try {
                              const res = await onOpenPrivacyConsent();
                              setPrivacyStatusMsg(res.message);
                            } finally {
                              setPrivacyBusy(false);
                            }
                          }}
                          className="rounded-lg border border-sky-400/70 bg-sky-500/20 px-4 py-2 text-xs font-bold text-sky-200 hover:bg-sky-400 hover:text-zinc-950 disabled:opacity-50"
                        >
                          {privacyBusy ? 'Opening...' : 'Manage Privacy & Ad Consent'}
                        </button>
                      )}
                    </div>
                    {privacyStatusMsg && (
                      <div className="mt-2.5 rounded border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                        {privacyStatusMsg}
                      </div>
                    )}
                  </div>

                  {adState?.isNativeAndroid && (
                    <div className="rounded-lg border border-[#2d3642] bg-[#12171f] p-3.5 text-xs text-zinc-300 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold uppercase tracking-wider text-emerald-300">
                          AdMob SDK &amp; Load Diagnostics
                        </span>
                        <span className="rounded border border-white/10 bg-[#0d1117] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
                          {adState.adUnitMode === 'production'
                            ? 'Production Units'
                            : adState.adUnitMode === 'mixed'
                            ? 'Mixed Unit Config'
                            : 'Google Test Mode'}
                        </span>
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2 text-[11px]">
                        <div className="rounded border border-white/5 bg-[#0d1117] px-2.5 py-1.5">
                          <span className="text-zinc-400">SDK Init:</span>{' '}
                          <span className={adState.initialized ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
                            {adState.initialized ? 'Initialized' : 'Not Initialized'}
                          </span>
                          {adState.lastInitError && (
                            <div className="mt-0.5 text-[10px] text-red-300 break-words">
                              Init Error ({adState.lastInitError.code ?? '?'} · {adState.lastInitError.reason}): {adState.lastInitError.message}
                            </div>
                          )}
                        </div>
                        <div className="rounded border border-white/5 bg-[#0d1117] px-2.5 py-1.5">
                          <span className="text-zinc-400">Consent / Permission:</span>{' '}
                          <span className={adState.canRequestAds ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
                            {adState.consentStatus} · {adState.canRequestAds ? 'canRequestAds=true' : 'canRequestAds=false'}
                          </span>
                        </div>
                        <div className="rounded border border-white/5 bg-[#0d1117] px-2.5 py-1.5">
                          <div>
                            <span className="text-zinc-400">Rewarded:</span>{' '}
                            <span className={adState.rewardedReady ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
                              {adState.rewardedReady
                                ? 'Ready'
                                : adState.rewardedLoading
                                ? 'Loading...'
                                : 'Not Loaded'}
                            </span>{' '}
                            <span className="text-[10px] text-zinc-500">
                              ({adState.rewardedLoadAttempts} req / {adState.rewardedLoadFailures} fail)
                            </span>
                          </div>
                          {adState.lastRewardedError && (
                            <div className="mt-0.5 text-[10px] text-red-300 break-words">
                              Error {adState.lastRewardedError.code ?? '?'} ({adState.lastRewardedError.reason}) [{adState.lastRewardedError.stage}]: {adState.lastRewardedError.message}
                            </div>
                          )}
                        </div>
                        <div className="rounded border border-white/5 bg-[#0d1117] px-2.5 py-1.5">
                          <div>
                            <span className="text-zinc-400">Interstitial:</span>{' '}
                            <span className={adState.interstitialReady ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
                              {adState.interstitialReady
                                ? 'Ready'
                                : adState.interstitialLoading
                                ? 'Loading...'
                                : 'Not Loaded'}
                            </span>{' '}
                            <span className="text-[10px] text-zinc-500">
                              ({adState.interstitialLoadAttempts} req / {adState.interstitialLoadFailures} fail)
                            </span>
                          </div>
                          {adState.lastInterstitialError && (
                            <div className="mt-0.5 text-[10px] text-red-300 break-words">
                              Error {adState.lastInterstitialError.code ?? '?'} ({adState.lastInterstitialError.reason}) [{adState.lastInterstitialError.stage}]: {adState.lastInterstitialError.message}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="rounded-lg border border-[#2d3642] bg-[#181d24] p-3.5 text-xs text-zinc-400 space-y-1.5">
                    <div className="font-bold text-zinc-200">UNDEAD HUNTZ · Advertising &amp; Consent Safeguards</div>
                    <p>
                      • Optional full-screen ads on Android appear only at natural breaks (completed missions/arena stages, cleared dungeon exits, or eligible Game Over recoveries) and never interrupt active combat.
                    </p>
                    <p>
                      • Rewarded ads (Field Revive, Health Boost, Bonus Coins, Weapon Overdrive &amp; Emergency Supply Drop) are strictly opt-in, grant rewards only after Google verifies completion, and include a 3-second combat resume countdown. No banner ads are used.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* INSPECT GUN DETAIL DRAWER / OVERLAY */}
        {inspectedWeapon && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4">
            <div
              className="max-h-full w-full max-w-lg overflow-y-auto rounded-xl border-2 bg-[#1a2330] p-4 sm:p-5 shadow-2xl"
              style={{ borderColor: RARITY_META[inspectedWeapon.rarity].border }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className="rounded px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                    style={{
                      color: RARITY_META[inspectedWeapon.rarity].color,
                      backgroundColor: RARITY_META[inspectedWeapon.rarity].bg,
                    }}
                  >
                    {RARITY_META[inspectedWeapon.rarity].label} · {inspectedWeapon.category.toUpperCase()}
                  </span>
                  <h3 className="mt-1.5 text-lg font-black text-zinc-50">{inspectedWeapon.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedWeapon(null)}
                  className="rounded border border-[#445468] bg-[#222d3c] p-1.5 text-zinc-200 hover:border-amber-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div
                className="my-2.5 flex h-28 sm:h-36 items-center justify-center rounded-xl border border-white/15 p-3"
                style={{
                  background: `radial-gradient(circle at 50% 50%, ${RARITY_META[inspectedWeapon.rarity].color}33, #121a24 85%)`,
                }}
              >
                {(() => {
                  const thumb = resolveWeaponThumb(inspectedWeapon, sprites.weapons);
                  return thumb.src ? (
                    <img
                      src={thumb.src}
                      alt={inspectedWeapon.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Skull className="h-10 w-10 text-zinc-400" />
                  );
                })()}
              </div>

              <p className="text-xs text-zinc-200 leading-relaxed">{inspectedWeapon.description}</p>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                {[
                  {
                    label: 'Damage',
                    val: `${inspectedWeapon.damage}${inspectedWeapon.pellets > 1 ? ` × ${inspectedWeapon.pellets}` : ''}`,
                  },
                  { label: 'Fire Rate', val: `${inspectedWeapon.fireRate} /s` },
                  { label: 'Magazine', val: `${inspectedWeapon.magSize}` },
                  { label: 'Reload', val: `${inspectedWeapon.reloadTime}s` },
                  { label: 'Range', val: `${inspectedWeapon.range}m` },
                  { label: 'Spread', val: `${inspectedWeapon.spread.toFixed(3)} rad` },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-white/10 bg-[#141c27] p-2">
                    <div className="text-[10px] uppercase text-zinc-400">{stat.label}</div>
                    <div className="font-bold tabular-nums text-zinc-50">{stat.val}</div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <div className="text-xs text-zinc-300 tabular-nums">
                  Req Lv {inspectedWeapon.minPlayerLevel} · Terminal Lv {inspectedWeapon.minShopLevel}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectedWeapon(null)}
                    className="rounded-lg border border-[#445468] bg-[#222d3c] px-4 py-2 text-xs font-bold text-zinc-100"
                  >
                    Close
                  </button>
                  {hud.inventory.ownedWeapons.includes(inspectedWeapon.id) ? (
                    <button
                      type="button"
                      onClick={() => {
                        onEquipWeapon(inspectedWeapon.id);
                        setInspectedWeapon(null);
                      }}
                      className="rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 px-4 py-2 text-xs font-black text-zinc-950"
                    >
                      Equip Now
                    </button>
                  ) : inspectedWeapon.shopPrice > 0 ? (
                    <button
                      type="button"
                      disabled={
                        hud.coins < priceOf(inspectedWeapon.shopPrice) ||
                        hud.playerLevel < inspectedWeapon.minPlayerLevel ||
                        hud.baseUpgrades.shop < inspectedWeapon.minShopLevel
                      }
                      onClick={() => {
                        onBuyShop('weapon', inspectedWeapon.id);
                        setInspectedWeapon(null);
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-400 to-cyan-300 px-4 py-2 text-xs font-black text-zinc-950 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      <span>Purchase · {priceOf(inspectedWeapon.shopPrice).toLocaleString()}</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PET DETAILS INSPECTION DIALOG */}
        {inspectedPet && (() => {
          const rMeta = PET_RARITY_META[inspectedPet.rarity];
          const tMeta = PET_TIER_META[inspectedPet.tier];
          const ownedState = hud.pets?.ownedPets.find((o) => o.id === inspectedPet.id) ?? null;
          const isEquipped = hud.pets?.equippedPetId === inspectedPet.id;
          const locked = !ownedState && hud.playerLevel < inspectedPet.requiredLevel;
          const cost = priceOf(inspectedPet.price);
          const afford = hud.coins >= cost;
          const scaled = computePetBonuses(
            inspectedPet,
            ownedState ?? { id: inspectedPet.id, level: 1, xp: 0, hunger: 100, energy: 100, resting: false },
          );

          return (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-4">
              <div
                className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border-2 bg-[#141c27] p-4 sm:p-5 shadow-2xl"
                style={{ borderColor: rMeta.border }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <PetPortraitSvg
                      species={inspectedPet.species}
                      primaryHex={inspectedPet.primaryHex}
                      secondaryHex={inspectedPet.secondaryHex}
                      accentHex={inspectedPet.accentHex}
                      className="h-16 w-16 shrink-0"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{ color: rMeta.color, backgroundColor: rMeta.bg }}
                        >
                          {rMeta.label}
                        </span>
                        <span
                          className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{ color: tMeta.color, backgroundColor: tMeta.bg }}
                        >
                          {tMeta.label} Tier
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-xl font-bold text-zinc-50">
                        {inspectedPet.name}{' '}
                        <span className="text-sm font-medium text-zinc-400">· {inspectedPet.title}</span>
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedPet(null)}
                    className="rounded-lg border border-white/15 bg-[#1e2734] p-1.5 text-zinc-200 hover:border-amber-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-zinc-300">{inspectedPet.description}</p>

                <div className="mt-3 rounded-xl border border-amber-400/35 bg-[#10161e] p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Companion Perk: {inspectedPet.abilityName}
                  </div>
                  <div className="mt-1 text-xs text-zinc-200">{inspectedPet.abilityDesc}</div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-lg border border-white/10 bg-[#10161f] p-2.5">
                    <div className="text-[10px] text-zinc-400">Hunter Damage Bonus</div>
                    <div className="font-bold text-amber-300">+{scaled.damageBonus} DMG</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#10161f] p-2.5">
                    <div className="text-[10px] text-zinc-400">Scavenge &amp; Crit Luck</div>
                    <div className="font-bold text-emerald-300">+{scaled.luckBonus}% LUCK</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#10161f] p-2.5">
                    <div className="text-[10px] text-zinc-400">Survivor Max HP Boost</div>
                    <div className="font-bold text-sky-300">+{scaled.hpBonus} HP</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#10161f] p-2.5">
                    <div className="text-[10px] text-zinc-400">Combat Strike Style</div>
                    <div className="font-bold text-zinc-100">
                      {inspectedPet.attackStyle === 'projectile' ? 'Ranged Bolt' : 'Melee Dash'} ({inspectedPet.attackRange}m)
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <div className="text-xs text-zinc-300 tabular-nums">
                    Required Hunter Level: <strong className={locked ? 'text-red-400' : 'text-emerald-300'}>Lv {inspectedPet.requiredLevel}</strong>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectedPet(null)}
                      className="rounded-lg border border-[#445468] bg-[#222d3c] px-4 py-2 text-xs font-bold text-zinc-100"
                    >
                      Close
                    </button>
                    {ownedState ? (
                      <button
                        type="button"
                        onClick={() => {
                          onEquipPet?.(isEquipped ? null : inspectedPet.id);
                          setInspectedPet(null);
                        }}
                        className="rounded-lg bg-gradient-to-r from-emerald-400 to-lime-400 px-4 py-2 text-xs font-black text-zinc-950"
                      >
                        {isEquipped ? 'Unequip Pet' : 'Equip Pet'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={locked || !afford}
                        onClick={() => {
                          onBuyPet?.(inspectedPet.id);
                          setInspectedPet(null);
                        }}
                        className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-xs font-black text-zinc-950 disabled:bg-none disabled:bg-zinc-700 disabled:text-zinc-400"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        <span>{locked ? `Requires Lv ${inspectedPet.requiredLevel}` : `Adopt · ${cost.toLocaleString()}`}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* BASE UPGRADE CONFIRMATION DIALOG */}
        {pendingUpgradeDef && (() => {
          const curLv = hud.baseUpgrades[pendingUpgradeDef.key] ?? 0;
          const nextTier = pendingUpgradeDef.levels[curLv];
          if (!nextTier) return null;
          const previewImg = UPGRADE_IMAGES[pendingUpgradeDef.key];
          const theme = UPGRADE_CARD_THEMES[pendingUpgradeDef.key];
          return (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/78 p-2 sm:p-4">
              <div
                className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border-2 p-4 sm:p-5 shadow-2xl"
                style={{ borderColor: theme.border, background: theme.surfaceBg }}
              >
                <div className="relative mb-3 h-28 w-full overflow-hidden rounded-lg border border-white/15 bg-[#121a24]">
                  <img
                    src={previewImg}
                    alt={pendingUpgradeDef.name}
                    className="h-full w-full object-cover brightness-115 contrast-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className={`absolute bottom-2 left-2.5 rounded border px-2 py-0.5 text-[10px] font-black tabular-nums ${theme.badgeCls}`}>
                    LV {curLv} → LV {curLv + 1}
                  </span>
                </div>

                <h3 className={`text-base font-black uppercase tracking-wider ${theme.titleCls}`}>
                  Confirm {pendingUpgradeDef.name} Upgrade
                </h3>
                <p className="mt-1 text-xs font-semibold text-zinc-100">{nextTier.title}</p>
                <p className="mt-1 text-xs text-zinc-200 leading-relaxed">{nextTier.effect}</p>

                <div className="mt-3 rounded-lg border border-white/15 bg-[#111923] p-2.5 text-[11px] font-bold tabular-nums">
                  <div className="mb-1 text-[10px] uppercase tracking-wider text-sky-300">Resource Deduction</div>
                  <div className="flex flex-wrap gap-2 text-amber-300">
                    <span>-{nextTier.coins} Coins</span>
                    {nextTier.scrap > 0 && <span>· -{nextTier.scrap} Scrap</span>}
                    {nextTier.wood > 0 && <span>· -{nextTier.wood} Wood</span>}
                    {nextTier.manaCrystals && <span>· -{nextTier.manaCrystals} Mana Crystals</span>}
                  </div>
                </div>

                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingUpgradeKey(null)}
                    className="rounded-lg border border-[#445468] bg-[#202b38] px-4 py-1.5 text-xs font-bold text-zinc-100 hover:border-zinc-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpgradeBase(pendingUpgradeDef.key);
                      setPendingUpgradeKey(null);
                    }}
                    className={`rounded-lg bg-gradient-to-r px-4 py-1.5 text-xs font-black uppercase hover:brightness-110 ${theme.btnCls}`}
                  >
                    Confirm Upgrade
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* RARE ITEM SELL CONFIRMATION DIALOG */}
        {pendingRareSell && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
            <div className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-amber-500/70 bg-[#171b22] p-4 sm:p-5 shadow-2xl">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-sm font-black uppercase tracking-wider">Confirm Rare Resource Sale</h3>
              </div>
              <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
                Sell <strong>{pendingRareSell.qty}× {RESOURCES[pendingRareSell.key].name}</strong> for{' '}
                <strong className="text-amber-300">{pendingRareSell.coins.toLocaleString()} Coins</strong>?
                Rare dungeon materials are valuable and may also be needed for high-tier base upgrades.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingRareSell(null)}
                  className="rounded border border-[#323b47] bg-[#1e252e] px-4 py-1.5 text-xs font-bold text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSellResource(pendingRareSell.key, pendingRareSell.qty);
                    setSellQtys((p) => ({ ...p, [pendingRareSell.key]: 1 }));
                    setPendingRareSell(null);
                  }}
                  className="rounded bg-amber-500 px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                >
                  Confirm Sell
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
