import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  CloudRain,
  Coins,
  Compass,
  Flame,
  Info,
  MapPin,
  Moon,
  Navigation,
  Radio,
  ScrollText,
  Shield,
  Sun,
  Sunrise,
  Sunset,
  Users,
  Wind,
} from 'lucide-react';
import { DUNGEONS, QUESTS, RARITY_META, WEAPONS } from '../game/catalog';
import { ActiveModal, AllyCommandMode, HudSnapshot } from '../game/types';
import { resolveWeaponThumb } from '../game/weaponImages';
import { BossWarning } from './BossWarning';

interface GameHUDProps {
  hud: HudSnapshot;
  touchControlsEnabled: boolean;
  onOpenModal: (m: ActiveModal) => void;
  onPause: () => void;
  onInteract: () => void;
  onToggleSquadMode: (mode: AllyCommandMode) => void;
  onDismissBossWarning?: () => void;
  onDismountBike?: () => void;
}

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

// Bespoke colorful gaming HUD SVG icons
const BagHudSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path d="M8 6V5a4 4 0 0 1 8 0v1" fill="none" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
    <rect x="4" y="6" width="16" height="15" rx="3.5" fill="#d97706" stroke="#fde047" strokeWidth="1.5" />
    <rect x="6.5" y="11" width="11" height="7" rx="2" fill="#92400e" stroke="#fbbf24" strokeWidth="1.1" />
    <rect x="10.5" y="9.5" width="3" height="3" rx="0.8" fill="#34d399" />
  </svg>
);

const DungeonsHudSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path d="M5 20V11a7 7 0 0 1 14 0v9H5z" fill="#3b0764" stroke="#f472b6" strokeWidth="1.7" />
    <path d="M8 20v-8a4 4 0 0 1 8 0v8" fill="#9333ea" />
    <circle cx="10" cy="11" r="1.1" fill="#fde047" />
    <circle cx="14" cy="11" r="1.1" fill="#fde047" />
    <path d="M3 20h18" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const ShopHudSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path d="M3 8l2-4h14l2 4H3z" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="1.3" strokeLinejoin="round" />
    <rect x="4" y="8" width="16" height="12" rx="2" fill="#0369a1" stroke="#38bdf8" strokeWidth="1.4" />
    <rect x="7" y="11" width="5" height="5" rx="1" fill="#fde047" />
    <rect x="14" y="11" width="3.5" height="9" rx="0.8" fill="#38bdf8" />
  </svg>
);

const UpgradesHudSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path d="M4 20h16v-8l-3-2V6h-3v2l-2-2-2 2V6H7v4l-3 2v8z" fill="#059669" stroke="#6ee7b7" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M12 11v6M9 14l3-3 3 3" fill="none" stroke="#fde047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const QuestsHudSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#b45309" stroke="#fde047" strokeWidth="1.5" />
    <path d="M8 9h7M8 13h7M8 16.5h4.5" stroke="#fef08a" strokeWidth="1.7" strokeLinecap="round" />
    <circle cx="17.5" cy="6.5" r="2.5" fill="#facc15" />
  </svg>
);

const SettingsHudSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <circle cx="12" cy="12" r="7" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
    <circle cx="12" cy="12" r="2.8" fill="#0f172a" stroke="#e0f2fe" strokeWidth="1.3" />
  </svg>
);

const PauseHudSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <rect x="6" y="5" width="4.5" height="14" rx="1.4" fill="#fb923c" stroke="#fed7aa" strokeWidth="1.2" />
    <rect x="13.5" y="5" width="4.5" height="14" rx="1.4" fill="#fb923c" stroke="#fed7aa" strokeWidth="1.2" />
  </svg>
);

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  touchControlsEnabled,
  onOpenModal,
  onPause,
  onInteract,
  onToggleSquadMode,
  onDismissBossWarning,
  onDismountBike,
}) => {
  const [intelOpen, setIntelOpen] = useState(false);

  if (hud.introActive) return null;

  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.playerXp / Math.max(1, hud.xpToNext)) * 100));
  const weapon = WEAPONS[hud.equippedWeapon] ?? WEAPONS.pistol;
  const weaponRarity = RARITY_META[weapon.rarity];
  const weaponThumb = resolveWeaponThumb(weapon, []);

  const a11y = hud.settings?.accessibility;
  const hudScale = a11y?.hudScale ?? 1.0;
  const uiOpacity = a11y?.uiOpacity ?? 0.94;
  const highContrast = a11y?.highContrast ?? false;
  const textSize = a11y?.textSize ?? 'normal';
  const showMinimap = hud.settings?.gameplay.showMinimap ?? true;
  const showFps = hud.settings?.performance.showFps ?? false;

  const panelSurface = highContrast
    ? 'border-zinc-100/85 bg-[#0a0d13]/96'
    : 'border-[#334154] bg-gradient-to-b from-[#131922]/94 to-[#0b0f15]/96';
  const baseTextClass = textSize === 'large' ? 'text-xs' : textSize === 'small' ? 'text-[9px]' : 'text-[10px]';

  const activeQuestDef =
    QUESTS.find((q) => {
      const st = hud.quests.find((s) => s.id === q.id);
      if (!st || st.claimed) return false;
      if (q.unlockAfterQuestId) {
        const pre = hud.quests.find((s) => s.id === q.unlockAfterQuestId);
        if (!pre?.completed) return false;
      }
      return true;
    }) || QUESTS[0];
  const activeQuestState = hud.quests.find((s) => s.id === activeQuestDef.id);

  const nextDungeon = DUNGEONS.find((d) => hud.playerLevel < d.requiredLevel);
  const hiredAllies = hud.allies.filter((a) => a.hired);
  const squadFollowing = hiredAllies.some((a) => a.mode === 'follow');

  const eventDistance =
    hud.worldEvent && hud.worldEvent.isSpatial && hud.zone === 'overworld'
      ? Math.round(Math.hypot(hud.worldEvent.x - hud.playerPos.x, hud.worldEvent.z - hud.playerPos.z))
      : null;

  const PhaseIcon =
    hud.dayPhase === 'Morning'
      ? Sunrise
      : hud.dayPhase === 'Daytime'
      ? Sun
      : hud.dayPhase === 'Evening' || hud.dayPhase === 'Sunset'
      ? Sunset
      : Moon;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-[max(0.55rem,env(safe-area-inset-left))] pr-[max(0.55rem,env(safe-area-inset-right))] pt-[max(0.45rem,env(safe-area-inset-top))] pb-[max(0.45rem,env(safe-area-inset-bottom))]">
      {/* WORLD-PROJECTED FLOATING DAMAGE NUMBERS */}
      {hud.damagePopups.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {hud.damagePopups.map((pop) => (
            <div
              key={pop.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-black tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
                pop.crit ? 'text-sm sm:text-base' : 'text-[11px] sm:text-xs'
              }`}
              style={{
                left: `${pop.screenX}%`,
                top: `${pop.screenY}%`,
                color: pop.color,
                opacity: pop.opacity,
              }}
            >
              -{pop.amount}
            </div>
          ))}
        </div>
      )}

      {/* LANDSCAPE TOP BAR */}
      <div className="flex items-start justify-between gap-2" style={{ opacity: uiOpacity }}>
        {/* TOP-LEFT: Health, Level, Armour, Weather & Compact Combat/Raid Alerts */}
        <div
          className="pointer-events-auto flex w-44 md:w-56 shrink-0 flex-col gap-1 origin-top-left"
          style={{ transform: `scale(${hudScale})` }}
        >
          <div className={`rounded-xl border px-2.5 py-1.5 shadow-lg ${panelSurface}`}>
            <div className="mb-1 flex items-center justify-between gap-1.5">
              <span className="font-display shrink-0 whitespace-nowrap rounded-md bg-gradient-to-r from-emerald-400 to-lime-400 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950 tabular-nums shadow">
                LV {hud.playerLevel}
              </span>
              <span className={`truncate font-display font-bold uppercase tracking-wide text-zinc-100 ${baseTextClass}`}>{hud.zoneName}</span>
            </div>

            {/* Vibrant Segmented Health Bar */}
            <div className="mb-1">
              <div className={`mb-0.5 flex justify-between font-bold text-zinc-200 tabular-nums ${baseTextClass}`}>
                <span className={hpPct > 45 ? 'text-emerald-400' : hpPct > 22 ? 'text-amber-400' : 'text-rose-400'}>
                  HEALTH
                </span>
                <span>
                  {hud.playerHp} / {hud.playerMaxHp}
                </span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-zinc-900">
                <div
                  className={`h-full transition-all duration-150 ${
                    hpPct > 45
                      ? 'bg-gradient-to-r from-emerald-400 via-green-400 to-lime-400 shadow-[0_0_8px_rgba(52,211,153,0.55)]'
                      : hpPct > 22
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                      : 'bg-gradient-to-r from-rose-600 to-red-400'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Armour, Weather & Bright Day/Night Clock Strip */}
            <div className="flex items-center justify-between border-t border-white/10 pt-1 text-[10px] tabular-nums">
              <div className="flex items-center gap-1.5 text-zinc-200">
                <span className="flex items-center gap-0.5 whitespace-nowrap font-bold text-sky-300">
                  <Shield className="h-3 w-3 text-sky-400" />
                  <span>{hud.armourProtectionPct}%</span>
                </span>
                {hud.zone === 'overworld' && hud.weather.current !== 'clear' && (
                  <span
                    className="flex items-center gap-0.5 whitespace-nowrap rounded bg-sky-500/15 px-1 py-px font-bold"
                    style={{ color: hud.weather.accentHex }}
                    title={hud.weather.label}
                  >
                    {hud.weather.current === 'rain' ? (
                      <CloudRain className="h-3 w-3" />
                    ) : (
                      <Wind className="h-3 w-3" />
                    )}
                    <span>{hud.weather.shortLabel}</span>
                  </span>
                )}
              </div>
              <div
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 font-bold whitespace-nowrap ${
                  hud.bloodMoonActive
                    ? 'bg-red-500/20 text-red-300'
                    : hud.isNight
                    ? 'bg-indigo-500/20 text-indigo-200'
                    : 'bg-amber-400/20 text-amber-200'
                }`}
              >
                <PhaseIcon
                  className={`h-3 w-3 ${
                    hud.bloodMoonActive
                      ? 'text-red-400'
                      : hud.isNight
                      ? 'text-indigo-300'
                      : hud.dayPhase === 'Sunset'
                      ? 'text-orange-400'
                      : 'text-yellow-300'
                  }`}
                />
                <span>
                  {hud.zone === 'overworld'
                    ? hud.bloodMoonActive
                      ? 'Blood Moon'
                      : formatClock(hud.worldTimeHours)
                    : 'Dungeon'}
                </span>
                {hud.torchOn && <Flame className="h-3 w-3 text-amber-400" />}
              </div>
            </div>
          </div>

          {/* Equipped Pet Companion Status Chip */}
          {hud.pets?.activePet && (() => {
            const pet = hud.pets.activePet;
            const lowCare = pet.hunger < 25 || pet.energy < 20;
            return (
              <button
                type="button"
                onClick={() => onOpenModal('shop')}
                className={`pointer-events-auto flex flex-col gap-1 rounded-xl border px-2.5 py-1.5 text-left shadow-md transition-colors hover:border-amber-400 ${panelSurface} ${
                  lowCare ? 'border-amber-400/80' : ''
                }`}
                title="Open Shop -> PET SHOP to feed or rest companion"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate font-display text-[10px] font-bold text-amber-300">
                    {pet.name} · LV {pet.level}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1 py-px text-[9px] font-black uppercase ${
                      pet.resting
                        ? 'bg-sky-500/20 text-sky-300'
                        : lowCare
                        ? 'bg-amber-500/25 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {pet.resting ? 'Rest' : lowCare ? 'Care!' : 'Active'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[9px] font-bold tabular-nums">
                  <div>
                    <div className="flex justify-between text-zinc-300">
                      <span>HNG</span>
                      <span>{pet.hunger}%</span>
                    </div>
                    <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className={`h-full ${pet.hunger >= 25 ? 'bg-lime-400' : 'bg-red-500'}`}
                        style={{ width: `${Math.max(3, pet.hunger)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-zinc-300">
                      <span>ENG</span>
                      <span>{pet.energy}%</span>
                    </div>
                    <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className={`h-full ${pet.energy >= 20 ? 'bg-sky-400' : 'bg-amber-500'}`}
                        style={{ width: `${Math.max(3, pet.energy)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })()}

          {/* Relocated Left-Side Combat & Status Badges (keeps Center Viewport Clear) */}
          {hud.comboCount >= 2 && (
            <div className="pointer-events-none flex flex-col rounded-lg border border-amber-400/80 bg-[#23190c]/92 px-2 py-1 shadow-md">
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300 tabular-nums whitespace-nowrap">
                <span>{hud.comboCount} HIT COMBO</span>
                <span className="rounded bg-amber-400 px-1 py-px text-[9px] text-zinc-950">
                  x{hud.comboMultiplier.toFixed(1)}
                </span>
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-100"
                  style={{ width: `${Math.max(4, Math.min(100, (hud.comboTimer / 4.2) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {hud.arenaActive && (
            <div className="pointer-events-none rounded-md border border-rose-500/80 bg-[#281018]/92 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-rose-300 tabular-nums shadow">
              ARENA WAVE {hud.arenaWave} · BEST {hud.bestArenaWave}
            </div>
          )}

          {hud.nightmareMode && hud.zone !== 'overworld' && (
            <div className="pointer-events-none rounded-md border border-red-500/80 bg-[#2a1115]/92 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-300 shadow">
              NIGHTMARE ×2.2
            </div>
          )}

          {hud.raidActive && (
            <div className="pointer-events-none rounded-md border border-red-500/85 bg-[#2d1216]/95 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-300 shadow">
              RAID · {hud.raidRemaining} HOSTILES
            </div>
          )}

          {hud.adrenalineRemaining > 0 && (
            <div className="pointer-events-none rounded border border-amber-500/70 bg-[#261c0e]/92 px-2 py-0.5 font-display text-[10px] font-bold text-amber-300 tabular-nums">
              ADRENALINE {hud.adrenalineRemaining}s
            </div>
          )}

          {(hud.weaponOverdriveRemaining ?? 0) > 0 && (
            <div className="pointer-events-none rounded border border-orange-400/80 bg-[#28130d]/94 px-2 py-0.5 font-display text-[10px] font-bold text-orange-300 tabular-nums shadow">
              OVERDRIVE +30% DMG · {hud.weaponOverdriveRemaining}s
            </div>
          )}

          {hud.inToxicFog && (
            <div className="pointer-events-none flex items-center gap-1 rounded border border-emerald-500/70 bg-[#0d2416]/92 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              <AlertTriangle className="h-3 w-3 shrink-0 text-emerald-400" />
              <span>IN TOXIC FOG</span>
            </div>
          )}

          {hud.playerRooted && (
            <div className="pointer-events-none flex items-center gap-1 rounded border border-emerald-400/85 bg-[#0b2613]/95 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-300 shadow-lg">
              <AlertTriangle className="h-3 w-3 shrink-0 text-emerald-400" />
              <span>ROOTED · DASH TO BREAK</span>
            </div>
          )}
        </div>

        {/* TOP-CENTER: Slim Electric XP Bar + Active Quest Chip + Optional Intel/Boss */}
        <div
          className="flex min-w-0 max-w-[240px] sm:max-w-[300px] md:max-w-[350px] flex-1 flex-col items-center gap-1 origin-top"
          style={{ transform: `scale(${hudScale})` }}
        >
          <div className={`pointer-events-auto w-full rounded-xl border px-2.5 py-1 shadow-lg ${panelSurface}`}>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center justify-between gap-2 text-[9px] font-bold tabular-nums">
                  <span className="text-cyan-300">XP {Math.floor(xpPct)}%</span>
                  <span className="truncate text-zinc-300">
                    {hud.playerXp.toLocaleString()} / {hud.xpToNext.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full border border-white/10 bg-zinc-900">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 shadow-[0_0_8px_rgba(56,189,248,0.65)] transition-all duration-150"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIntelOpen((v) => !v)}
                className={`flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                  intelOpen
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-[#334254] bg-[#18212c] text-zinc-200 hover:border-cyan-400/70'
                }`}
                title="Toggle Field Intel (Sector, Next Dungeon, World Events & Compass)"
              >
                <Info className="h-3 w-3 text-cyan-400" />
                <span className="hidden sm:inline">Intel</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${intelOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {activeQuestDef && activeQuestState && (
              <button
                type="button"
                onClick={() => onOpenModal('quests')}
                className="mt-1 flex w-full items-center justify-between gap-2 border-t border-white/10 pt-0.5 text-left hover:text-amber-300"
              >
                <span className={`flex min-w-0 items-center gap-1 truncate font-semibold text-zinc-100 ${baseTextClass}`}>
                  <ScrollText className="h-3 w-3 shrink-0 text-amber-400" />
                  <span className="truncate">{activeQuestDef.title}</span>
                </span>
                <span className="shrink-0 text-[10px] font-black tabular-nums text-amber-300">
                  {activeQuestState.progress}/{activeQuestDef.objective.target}
                </span>
              </button>
            )}
          </div>

          {intelOpen && (
            <div className={`pointer-events-auto w-full space-y-1.5 rounded-xl border px-2.5 py-2 text-[10px] shadow-xl ${panelSurface}`}>
              {hud.ambientZoneLabel && (
                <div className="flex items-center justify-between gap-2 text-sky-300">
                  <span className="text-zinc-400">Sector:</span>
                  <span className="truncate font-semibold">{hud.ambientZoneLabel}</span>
                </div>
              )}

              {nextDungeon && (
                <div className="flex items-center justify-between gap-2 text-sky-300 tabular-nums">
                  <span className="text-zinc-400">Next Dungeon:</span>
                  <span className="truncate font-semibold">
                    {nextDungeon.name} (Lv {nextDungeon.requiredLevel})
                  </span>
                </div>
              )}

              {hud.zone === 'overworld' && hud.weather.current !== 'clear' && (
                <div
                  className="flex items-center justify-between gap-2 font-semibold tabular-nums"
                  style={{ color: hud.weather.accentHex }}
                >
                  <span>{hud.weather.label}:</span>
                  <span className="text-zinc-300">
                    -{Math.round((1 - hud.weather.zombieVisibilityMult) * 100)}% Sight · -
                    {Math.round((1 - hud.weather.zombieSpeedMult) * 100)}% Spd
                  </span>
                </div>
              )}

              {!hud.worldEvent && hud.nextWorldEvent && (
                <div className="flex items-center justify-between gap-2 text-zinc-300 tabular-nums">
                  <span className="flex items-center gap-1 text-amber-400">
                    <Radio className="h-3 w-3" /> Next Event:
                  </span>
                  <span className="truncate font-semibold text-amber-300">
                    {hud.nextWorldEvent.title} ({formatCountdown(hud.nextWorldEvent.remainingSeconds)})
                  </span>
                </div>
              )}

              {hud.nearbyDungeonInfo && (
                <div className="flex items-center justify-between gap-2 rounded border border-purple-500/60 bg-[#181224] px-2 py-1 text-purple-200">
                  <span className="flex items-center gap-1 truncate font-bold">
                    <Compass className="h-3 w-3 shrink-0 text-purple-400" />
                    <span className="truncate">
                      {hud.nearbyDungeonInfo.name} · {hud.nearbyDungeonInfo.bossName}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 font-bold ${
                      hud.nearbyDungeonInfo.cleared
                        ? 'text-emerald-400'
                        : hud.nearbyDungeonInfo.unlocked
                        ? 'text-sky-300'
                        : 'text-red-300'
                    }`}
                  >
                    {hud.nearbyDungeonInfo.cleared
                      ? 'Cleared'
                      : hud.nearbyDungeonInfo.unlocked
                      ? 'Unlocked'
                      : `Lv ${hud.nearbyDungeonInfo.requiredLevel}`}
                  </span>
                </div>
              )}

              {hud.directionMarkers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {hud.directionMarkers.slice(0, 3).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-1 rounded border bg-[#11151b] px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap"
                      style={{ borderColor: `${m.colorHex}88`, color: m.colorHex }}
                    >
                      <Navigation
                        className="h-3 w-3 shrink-0"
                        style={{ transform: `rotate(${Math.round(m.angleDeg)}deg)` }}
                      />
                      <span className="text-zinc-100">{m.label}</span>
                      <span className="tabular-nums">{m.distanceMeters}m</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Slim Live World Event Strip */}
          {hud.worldEvent && (
            <div
              className="w-full rounded-lg border bg-[#131a23]/94 px-2.5 py-1 shadow-md"
              style={{ borderColor: `${hud.worldEvent.accentHex}99` }}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                <span className="flex items-center gap-1 truncate" style={{ color: hud.worldEvent.accentHex }}>
                  <Radio className="h-3 w-3 shrink-0" />
                  <span className="truncate">{hud.worldEvent.title}</span>
                </span>
                <div className="flex shrink-0 items-center gap-2 tabular-nums text-zinc-200">
                  {eventDistance !== null && <span className="text-sky-300">{eventDistance}m</span>}
                  <span className="rounded bg-zinc-800 px-1 py-0.5 text-[9px]">
                    {hud.worldEvent.progress}/{hud.worldEvent.goal}
                  </span>
                  <span className="text-zinc-300">{formatCountdown(hud.worldEvent.remainingSeconds)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Compact World Event Banner */}
          {hud.worldEventBanner && (
            <div
              key={hud.worldEventBanner.nonce}
              className="animate-event-banner w-full rounded-lg border bg-[#141a23]/95 px-2.5 py-1 text-center shadow-lg"
              style={{ borderColor: hud.worldEventBanner.accentHex }}
            >
              <div className="truncate text-[10px] font-black uppercase tracking-wider" style={{ color: hud.worldEventBanner.accentHex }}>
                {hud.worldEventBanner.title} · <span className="font-semibold text-zinc-200">{hud.worldEventBanner.subtitle}</span>
              </div>
            </div>
          )}

          <BossWarning warning={hud.bossWarning} onDismiss={onDismissBossWarning} compact />

          {hud.activeBoss && (
            <div className="w-full rounded-lg border border-red-500/75 bg-[#1a1116]/95 px-2.5 py-1 shadow-lg">
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-red-400">
                <span className="truncate">
                  {hud.activeBoss.milestoneLevel ? `LV ${hud.activeBoss.milestoneLevel} · ` : ''}
                  {hud.activeBoss.name}
                </span>
                <span className="shrink-0 tabular-nums text-zinc-200">
                  {hud.activeBoss.hp.toLocaleString()} / {hud.activeBoss.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-red-400 transition-all duration-100"
                  style={{ width: `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Coins + 7 Bespoke Action Buttons (Bag / Dungeons / Shop / Upgrades / Quests / Settings / Pause) + Radar */}
        <div
          className="pointer-events-auto flex shrink-0 flex-col items-end gap-1.5 origin-top-right"
          style={{ transform: `scale(${hudScale})` }}
        >
          <div className="flex flex-wrap max-w-[330px] lg:max-w-none items-center justify-end gap-1">
            {showFps && (
              <div className="flex h-8 sm:h-9 items-center rounded-lg border border-[#364456] bg-[#131a23]/94 px-2 text-[10px] font-bold text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
                {hud.fps} FPS
              </div>
            )}
            <div className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-amber-400/60 bg-[#1c170f]/94 px-2 text-amber-300 shadow-md whitespace-nowrap shrink-0">
              <Coins className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="text-[11px] sm:text-xs font-black tabular-nums">{hud.coins.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={() => onOpenModal('inventory')}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-amber-400/55 bg-[#20190f]/94 px-2 text-[10px] sm:text-[11px] font-extrabold text-amber-200 shadow-sm hover:border-amber-300 hover:brightness-110 whitespace-nowrap shrink-0"
              title="Backpack & Sell (I)"
            >
              <BagHudSvg />
              <span>Bag</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('dungeons')}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-fuchsia-400/60 bg-[#1d102a]/94 px-2 text-[10px] sm:text-[11px] font-extrabold text-fuchsia-200 shadow-sm hover:border-pink-400 hover:brightness-110 whitespace-nowrap shrink-0"
              title="Dungeons"
            >
              <DungeonsHudSvg />
              <span>Dungeons</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('shop')}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-sky-400/60 bg-[#0f1d2b]/94 px-2 text-[10px] sm:text-[11px] font-extrabold text-sky-200 shadow-sm hover:border-cyan-300 hover:brightness-110 whitespace-nowrap shrink-0"
              title="Survival Shop"
            >
              <ShopHudSvg />
              <span>Shop</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('base_upgrades')}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-emerald-400/60 bg-[#0e2017]/94 px-2 text-[10px] sm:text-[11px] font-extrabold text-emerald-200 shadow-sm hover:border-emerald-300 hover:brightness-110 whitespace-nowrap shrink-0"
              title="Base Upgrades, Mods & Squad"
            >
              <UpgradesHudSvg />
              <span>Upgrades</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('quests')}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-yellow-400/55 bg-[#1f1a0e]/94 px-2 text-[10px] sm:text-[11px] font-extrabold text-yellow-200 shadow-sm hover:border-yellow-300 hover:brightness-110 whitespace-nowrap shrink-0"
              title="Quests (Tab)"
            >
              <QuestsHudSvg />
              <span>Quests</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-cyan-400/55 bg-[#101c26]/94 px-2 text-[10px] sm:text-[11px] font-extrabold text-cyan-200 shadow-sm hover:border-cyan-300 hover:brightness-110 whitespace-nowrap shrink-0"
              title="Settings"
            >
              <SettingsHudSvg />
              <span className="hidden md:inline">Settings</span>
            </button>

            <button
              type="button"
              onClick={onPause}
              className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-orange-400/60 bg-[#231510]/94 px-2 text-[10px] sm:text-[11px] font-extrabold text-orange-200 shadow-sm hover:border-orange-300 hover:brightness-110 whitespace-nowrap shrink-0"
              title="Pause (Esc)"
            >
              <PauseHudSvg />
              <span className="hidden md:inline">Pause</span>
            </button>
          </div>

          <div className="flex items-start gap-1.5">
            {hiredAllies.length > 0 && (
              <button
                type="button"
                onClick={() => onToggleSquadMode(squadFollowing ? 'guard' : 'follow')}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold text-sky-300 hover:border-sky-400 whitespace-nowrap ${panelSurface}`}
              >
                <Users className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{squadFollowing ? 'Follow' : 'Guard'}</span>
              </button>
            )}

            {showMinimap && (
              <div className="relative h-[70px] w-[70px] md:h-20 md:w-20 overflow-hidden rounded-full border-2 border-[#46596e] bg-[#0e151d]/92 shadow-lg">
                {hud.zone === 'overworld' && (
                  <div
                    className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-amber-400/80"
                    style={{
                      left: `${50 + ((0 - hud.playerPos.x) / 56) * 45}%`,
                      top: `${50 + ((0 - hud.playerPos.z) / 56) * 45}%`,
                    }}
                  />
                )}
                {hud.radarBlips.map((b, i) => {
                  const dx = (b.x - hud.playerPos.x) / 56;
                  const dz = (b.z - hud.playerPos.z) / 56;
                  const distRatio = Math.hypot(dx, dz);
                  const clampFactor = b.kind === 'event' && distRatio > 0.92 ? 0.92 / distRatio : 1;
                  if (b.kind !== 'event' && distRatio > 1.05) return null;
                  const col =
                    b.kind === 'event'
                      ? 'h-2.5 w-2.5 rotate-45 rounded-none border border-white bg-amber-400'
                      : b.kind === 'boss'
                      ? 'h-2 w-2 rounded-full bg-red-500'
                      : b.kind === 'enemy'
                      ? 'h-1.5 w-1.5 rounded-full bg-red-400'
                      : b.kind === 'ally'
                      ? 'h-1.5 w-1.5 rounded-full bg-sky-400'
                      : b.kind === 'objective'
                      ? 'h-2 w-2 rounded-full bg-emerald-400'
                      : b.kind === 'portal'
                      ? 'h-2 w-2 rounded-full bg-purple-400'
                      : b.kind === 'drop'
                      ? 'h-1.5 w-1.5 rounded-full bg-cyan-300'
                      : 'h-1.5 w-1.5 rounded-full bg-amber-300';
                  return (
                    <div
                      key={i}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 ${col}`}
                      style={{
                        left: `${50 + dx * clampFactor * 45}%`,
                        top: `${50 + dz * clampFactor * 45}%`,
                      }}
                    />
                  );
                })}
                <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* LANDSCAPE BOTTOM-CENTER: Relocated Notification Toast + Weapon Readout & Desktop Prompt */}
      <div
        className="flex flex-col items-center gap-1 pb-0.5 origin-bottom"
        style={{ opacity: uiOpacity, transform: `scale(${hudScale})` }}
      >
        {hud.notification && (
          <div
            className={`pointer-events-none rounded-lg border px-3 py-1 text-[11px] font-bold shadow-lg ${
              hud.notification.tone === 'emerald'
                ? 'border-emerald-400/80 bg-[#0f261d]/95 text-emerald-200'
                : hud.notification.tone === 'blue'
                ? 'border-sky-400/80 bg-[#0e2030]/95 text-sky-200'
                : hud.notification.tone === 'red'
                ? 'border-red-400/80 bg-[#2a1216]/95 text-red-200'
                : 'border-amber-400/80 bg-[#271d0e]/95 text-amber-200'
            }`}
          >
            {hud.notification.text}
          </div>
        )}

        {!touchControlsEnabled && hud.interactPrompt && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/85 bg-[#151d27]/95 px-3.5 py-1.5 shadow-xl hover:bg-[#1e2734]"
          >
            <MapPin className="h-4 w-4 text-amber-400" />
            <div className="text-left">
              <div className="text-xs font-bold text-amber-300">[E] {hud.interactPrompt.label}</div>
              <div className="text-[10px] text-zinc-300">{hud.interactPrompt.sublabel}</div>
            </div>
          </button>
        )}

        {hud.isMountedBike && (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-sky-400/75 bg-[#101926]/94 px-3 py-1 text-[10px] shadow-lg">
            <span className="font-black uppercase tracking-wider text-sky-300 whitespace-nowrap">
              Scavenger Bike
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-zinc-300">Fuel</span>
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full ${hud.bikeFuel > 25 ? 'bg-amber-400' : 'bg-red-500'}`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.bikeFuel))}%` }}
                />
              </div>
              <span className="font-mono font-bold tabular-nums text-amber-300">
                {Math.round(hud.bikeFuel)}%
              </span>
            </div>
            {onDismountBike && (
              <button
                type="button"
                onClick={onDismountBike}
                className="rounded border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 font-bold uppercase text-amber-300 hover:bg-amber-500 hover:text-zinc-950"
              >
                Dismount
              </button>
            )}
          </div>
        )}

        <div className={`flex items-center gap-2.5 rounded-xl border px-3 py-1 text-xs shadow-lg ${panelSurface}`}>
          {weaponThumb.src && (
            <img
              src={weaponThumb.src}
              alt={weapon.name}
              className="h-6 w-12 shrink-0 object-contain"
            />
          )}
          <div className="flex items-center gap-1.5">
            <span className="font-display font-bold tracking-wide text-zinc-100 whitespace-nowrap">{weapon.name}</span>
            <span
              className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase whitespace-nowrap"
              style={{ color: weaponRarity.color, backgroundColor: weaponRarity.bg }}
            >
              {weaponRarity.label}
            </span>
          </div>
          <div className="h-3.5 w-px bg-white/15" />
          {!weapon.isMelee ? (
            <span className="font-mono-tech text-xs font-bold tabular-nums text-emerald-300 whitespace-nowrap">
              {hud.isReloading ? 'RELOAD...' : `${hud.magAmmo}/${hud.ammoReserve}`}
            </span>
          ) : (
            <span className="font-display text-[10px] font-bold text-sky-400 whitespace-nowrap">MINING</span>
          )}
        </div>

        {!touchControlsEnabled && (
          <div className="hidden lg:block rounded-md border border-[#344254]/80 bg-[#121922]/88 px-3 py-0.5 text-[10px] text-zinc-300">
            WASD Move · Click Fire · Right-Click Aim · R Reload · Q Switch · C Dash · G Gadget · B Swap · T Torch · E Interact · H Heal · F Adrenaline · Drag / Shift+Drag: Orbit Camera · Wheel Zoom
          </div>
        )}
      </div>
    </div>
  );
};
