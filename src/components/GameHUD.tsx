import React, { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  ChevronDown,
  CloudRain,
  Compass,
  Coins,
  Flame,
  Info,
  MapPin,
  Moon,
  Navigation,
  Pause,
  Radio,
  ScrollText,
  Settings,
  Shield,
  Sun,
  Sunrise,
  Sunset,
  Users,
  Wind,
} from 'lucide-react';
import { DUNGEONS, QUESTS, RARITY_META, WEAPONS } from '../game/catalog';
import { ActiveModal, AllyCommandMode, HudSnapshot } from '../game/types';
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

  const a11y = hud.settings?.accessibility;
  const hudScale = a11y?.hudScale ?? 1.0;
  const uiOpacity = a11y?.uiOpacity ?? 0.94;
  const highContrast = a11y?.highContrast ?? false;
  const textSize = a11y?.textSize ?? 'normal';
  const showMinimap = hud.settings?.gameplay.showMinimap ?? true;
  const showFps = hud.settings?.performance.showFps ?? false;

  const panelSurface = highContrast
    ? 'border-zinc-200/80 bg-[#090c10]/96'
    : 'border-[#2d3642] bg-[#12161b]/92';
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
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-[max(0.65rem,env(safe-area-inset-left))] pr-[max(0.65rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))]">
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
        {/* TOP-LEFT: Health, Level, Armour & Weather */}
        <div
          className="pointer-events-auto flex w-44 md:w-56 shrink-0 flex-col gap-1 origin-top-left"
          style={{ transform: `scale(${hudScale})` }}
        >
          <div className={`rounded-lg border px-2 py-1.5 shadow-lg ${panelSurface}`}>
            <div className="mb-1 flex items-center justify-between gap-1">
              <span className="shrink-0 whitespace-nowrap rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-400 tabular-nums">
                LV {hud.playerLevel}
              </span>
              <span className={`truncate font-semibold text-zinc-200 ${baseTextClass}`}>{hud.zoneName}</span>
            </div>

            {/* Health Bar */}
            <div className="mb-1">
              <div className={`mb-0.5 flex justify-between font-semibold text-zinc-300 tabular-nums ${baseTextClass}`}>
                <span className="text-emerald-400">HP</span>
                <span>
                  {hud.playerHp} / {hud.playerMaxHp}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-sm bg-zinc-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    hpPct > 45 ? 'bg-emerald-500' : hpPct > 22 ? 'bg-amber-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Armour, Weather & Clock Strip */}
            <div className="flex items-center justify-between border-t border-[#242c37] pt-1 text-[10px] tabular-nums">
              <div className="flex items-center gap-1.5 text-zinc-300">
                <span className="flex items-center gap-0.5 whitespace-nowrap">
                  <Shield className="h-3 w-3 text-sky-400" />
                  <span>{hud.armourProtectionPct}%</span>
                </span>
                {hud.zone === 'overworld' && hud.weather.current !== 'clear' && (
                  <span
                    className="flex items-center gap-0.5 whitespace-nowrap font-bold"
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
              <div className="flex items-center gap-1 font-semibold text-zinc-200 whitespace-nowrap">
                <PhaseIcon
                  className={`h-3 w-3 ${
                    hud.bloodMoonActive
                      ? 'text-red-400'
                      : hud.isNight
                      ? 'text-indigo-300'
                      : hud.dayPhase === 'Sunset'
                      ? 'text-orange-400'
                      : hud.dayPhase === 'Evening'
                      ? 'text-amber-400'
                      : 'text-amber-300'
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

          {hud.adrenalineRemaining > 0 && (
            <div className="pointer-events-none rounded border border-amber-500/60 bg-[#241c10]/92 px-2 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
              ADRENALINE {hud.adrenalineRemaining}s
            </div>
          )}

          {hud.inToxicFog && (
            <div className="pointer-events-none flex items-center gap-1 rounded border border-emerald-500/70 bg-[#0d2315]/92 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              <AlertTriangle className="h-3 w-3 shrink-0 text-emerald-400" />
              <span>IN TOXIC FOG</span>
            </div>
          )}
        </div>

        {/* TOP-CENTER: Clean Compact XP + Mission + Collapsible Intel Drawer + Critical Alerts */}
        <div
          className="flex min-w-0 max-w-[300px] md:max-w-[380px] flex-1 flex-col items-center gap-1 origin-top"
          style={{ transform: `scale(${hudScale})` }}
        >
          <div className={`pointer-events-auto w-full rounded-lg border px-2.5 py-1 shadow-lg ${panelSurface}`}>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center justify-between gap-2 text-[9px] font-semibold tabular-nums">
                  <span className="font-bold text-sky-400">XP {Math.floor(xpPct)}%</span>
                  <span className="text-zinc-400 truncate">
                    {hud.playerXp.toLocaleString()} / {hud.xpToNext.toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-zinc-800">
                  <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${xpPct}%` }} />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIntelOpen((v) => !v)}
                className={`flex shrink-0 items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                  intelOpen
                    ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                    : 'border-[#2e3846] bg-[#161b22] text-zinc-300 hover:border-sky-400/70'
                }`}
                title="Toggle Field Intel (Ambient Zone, Next Dungeon, World Events & Compass)"
              >
                <Info className="h-3 w-3 text-sky-400" />
                <span>Intel</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${intelOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {activeQuestDef && activeQuestState && (
              <button
                type="button"
                onClick={() => onOpenModal('quests')}
                className="mt-1 flex w-full items-center justify-between gap-2 border-t border-[#242c37] pt-0.5 text-left hover:text-amber-300"
              >
                <span className={`flex min-w-0 items-center gap-1 truncate font-semibold text-zinc-100 ${baseTextClass}`}>
                  <ScrollText className="h-3 w-3 shrink-0 text-amber-400" />
                  <span className="truncate">{activeQuestDef.title}</span>
                </span>
                <span className="shrink-0 text-[10px] font-bold tabular-nums text-amber-400">
                  {activeQuestState.progress}/{activeQuestDef.objective.target}
                </span>
              </button>
            )}
          </div>

          {/* Collapsible Secondary Intel Drawer (keeps combat sightlines unobstructed) */}
          {intelOpen && (
            <div className={`pointer-events-auto w-full space-y-1.5 rounded-lg border px-2.5 py-2 text-[10px] shadow-xl ${panelSurface}`}>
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

          {/* Active World Event Tracker Bar (only shown while an event is live) */}
          {hud.worldEvent && (
            <div
              className="w-full rounded-lg border bg-[#12161b]/94 px-2.5 py-1 shadow-lg"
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

          {/* Animated World Event Discovery / Launch Banner */}
          {hud.worldEventBanner && (
            <div
              key={hud.worldEventBanner.nonce}
              className="animate-event-banner w-full rounded-lg border bg-[#161a21]/95 px-3 py-1.5 text-center shadow-xl"
              style={{ borderColor: hud.worldEventBanner.accentHex }}
            >
              <div
                className="text-[11px] font-black uppercase tracking-wider"
                style={{ color: hud.worldEventBanner.accentHex }}
              >
                {hud.worldEventBanner.title}
              </div>
              <div className="text-[10px] font-medium text-zinc-200">{hud.worldEventBanner.subtitle}</div>
            </div>
          )}

          <BossWarning warning={hud.bossWarning} onDismiss={onDismissBossWarning} compact />

          {/* Kill Combo Momentum & Arena / Nightmare Badges */}
          {(hud.comboCount >= 2 || hud.arenaActive || (hud.nightmareMode && hud.zone !== 'overworld')) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {hud.comboCount >= 2 && (
                <div className="flex flex-col rounded-md border border-amber-400/80 bg-[#1f170d]/94 px-2.5 py-0.5 shadow-lg">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300 tabular-nums whitespace-nowrap">
                    <span>{hud.comboCount} HIT COMBO</span>
                    <span className="rounded bg-amber-500 px-1 py-px text-[9px] text-zinc-950">
                      x{hud.comboMultiplier.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 w-full overflow-hidden rounded-sm bg-zinc-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-100"
                      style={{ width: `${Math.max(4, Math.min(100, (hud.comboTimer / 4.2) * 100))}%` }}
                    />
                  </div>
                </div>
              )}

              {hud.arenaActive && (
                <div className="rounded-md border border-rose-500/80 bg-[#241016]/94 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-rose-300 tabular-nums whitespace-nowrap shadow-lg">
                  ARENA WAVE {hud.arenaWave} · BEST {hud.bestArenaWave}
                </div>
              )}

              {hud.nightmareMode && hud.zone !== 'overworld' && (
                <div className="rounded-md border border-red-500/80 bg-[#261114]/94 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-300 whitespace-nowrap shadow-lg">
                  NIGHTMARE ×2.2
                </div>
              )}
            </div>
          )}

          {hud.raidActive && (
            <div className="rounded-md border border-red-500/80 bg-[#2a1215]/95 px-3 py-0.5 text-center shadow-lg">
              <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                BASE UNDER ATTACK · {hud.raidRemaining} HOSTILES
              </div>
            </div>
          )}

          {hud.activeBoss && (
            <div className="w-full rounded-lg border border-red-500/70 bg-[#141216]/95 px-2.5 py-1.5 shadow-xl">
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-red-400">
                <span className="truncate">
                  {hud.activeBoss.milestoneLevel ? `LV ${hud.activeBoss.milestoneLevel} BOSS · ` : ''}
                  {hud.activeBoss.name}
                </span>
                <span className="shrink-0 tabular-nums text-zinc-200">
                  {hud.activeBoss.hp.toLocaleString()} / {hud.activeBoss.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-sm bg-zinc-800">
                <div
                  className="h-full bg-red-600 transition-all duration-100"
                  style={{ width: `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%` }}
                />
              </div>
            </div>
          )}

          {hud.notification && (
            <div
              className={`rounded-md border px-3 py-1 text-[11px] font-semibold shadow-lg ${
                hud.notification.tone === 'emerald'
                  ? 'border-emerald-500/70 bg-[#10241d]/95 text-emerald-300'
                  : hud.notification.tone === 'blue'
                  ? 'border-sky-500/70 bg-[#101e2b]/95 text-sky-300'
                  : hud.notification.tone === 'red'
                  ? 'border-red-500/70 bg-[#261214]/95 text-red-300'
                  : 'border-amber-500/70 bg-[#241c10]/95 text-amber-300'
              }`}
            >
              {hud.notification.text}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Coins + Bag / Dungeons / Quests / Settings / Pause + Optional FPS & Radar */}
        <div
          className="pointer-events-auto flex shrink-0 flex-col items-end gap-1.5 origin-top-right"
          style={{ transform: `scale(${hudScale})` }}
        >
          <div className="flex items-center gap-1">
            {showFps && (
              <div className="flex h-9 items-center rounded-md border border-[#2d3642] bg-[#12161b]/92 px-2 text-[10px] font-bold text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
                {hud.fps} FPS
              </div>
            )}
            <div className="flex h-9 items-center gap-1 rounded-md border border-amber-500/45 bg-[#12161b]/92 px-2 text-amber-400 shadow-md whitespace-nowrap shrink-0">
              <Coins className="h-3.5 w-3.5 shrink-0" />
              <span className="text-xs font-black tabular-nums">{hud.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenModal('inventory')}
              className={`flex h-9 items-center gap-1 rounded-md border px-2 text-xs font-semibold text-zinc-200 hover:border-amber-500 whitespace-nowrap shrink-0 ${panelSurface}`}
              title="Backpack & Sell (I)"
            >
              <Backpack className="h-4 w-4 text-amber-400" />
              <span className="hidden lg:inline">Bag</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('dungeons')}
              className={`flex h-9 items-center gap-1 rounded-md border px-2 text-xs font-semibold text-zinc-200 hover:border-sky-400 whitespace-nowrap shrink-0 ${panelSurface}`}
              title="Dungeons"
            >
              <Compass className="h-4 w-4 text-sky-400" />
              <span className="hidden lg:inline">Dungeons</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('quests')}
              className={`flex h-9 items-center gap-1 rounded-md border px-2 text-xs font-semibold text-zinc-200 hover:border-amber-400 whitespace-nowrap shrink-0 ${panelSurface}`}
              title="Quests (Tab)"
            >
              <ScrollText className="h-4 w-4 text-amber-300" />
              <span className="hidden lg:inline">Quests</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className={`flex h-9 w-9 items-center justify-center rounded-md border text-zinc-300 hover:border-zinc-400 shrink-0 ${panelSurface}`}
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onPause}
              className={`flex h-9 w-9 items-center justify-center rounded-md border text-zinc-300 hover:border-amber-400 shrink-0 ${panelSurface}`}
              title="Pause (Esc)"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-start gap-1.5">
            {hiredAllies.length > 0 && (
              <button
                type="button"
                onClick={() => onToggleSquadMode(squadFollowing ? 'guard' : 'follow')}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold text-sky-300 hover:border-sky-400 whitespace-nowrap ${panelSurface}`}
              >
                <Users className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{squadFollowing ? 'Follow' : 'Guard'}</span>
              </button>
            )}

            {showMinimap && (
              <div className="relative h-[72px] w-[72px] md:h-20 md:w-20 overflow-hidden rounded-full border border-[#34404e] bg-[#0d1116]/90 shadow-lg">
                {hud.zone === 'overworld' && (
                  <div
                    className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-amber-400/75"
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
                <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* LANDSCAPE BOTTOM-CENTER: Weapon Readout & Desktop Prompt */}
      <div
        className="flex flex-col items-center gap-1 pb-0.5 origin-bottom"
        style={{ opacity: uiOpacity, transform: `scale(${hudScale})` }}
      >
        {!touchControlsEnabled && hud.interactPrompt && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-500/80 bg-[#14181e]/95 px-3.5 py-1.5 shadow-xl hover:bg-[#1c222b]"
          >
            <MapPin className="h-4 w-4 text-amber-400" />
            <div className="text-left">
              <div className="text-xs font-bold text-amber-300">[E] {hud.interactPrompt.label}</div>
              <div className="text-[10px] text-zinc-400">{hud.interactPrompt.sublabel}</div>
            </div>
          </button>
        )}

        {hud.isMountedBike && (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-sky-400/75 bg-[#101822]/94 px-3 py-1 text-[10px] shadow-lg">
            <span className="font-black uppercase tracking-wider text-sky-300 whitespace-nowrap">
              Scavenger Bike
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-400 font-semibold">Fuel</span>
              <div className="h-1.5 w-16 overflow-hidden rounded-sm bg-zinc-800">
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

        <div className={`flex items-center gap-2.5 rounded-lg border px-3 py-1 text-xs shadow-lg ${panelSurface}`}>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-zinc-100 whitespace-nowrap">{weapon.name}</span>
            <span className="text-[9px] font-bold uppercase whitespace-nowrap" style={{ color: weaponRarity.color }}>
              {weaponRarity.label}
            </span>
          </div>
          <div className="h-3 w-px bg-[#2d3642]" />
          {!weapon.isMelee ? (
            <span className="font-mono text-xs font-bold tabular-nums text-amber-400 whitespace-nowrap">
              {hud.isReloading ? 'RELOAD...' : `${hud.magAmmo}/${hud.ammoReserve}`}
            </span>
          ) : (
            <span className="text-[10px] font-bold text-sky-400 whitespace-nowrap">MINING</span>
          )}
        </div>

        {!touchControlsEnabled && (
          <div className="hidden lg:block rounded-md border border-[#2d3642]/80 bg-[#12161b]/85 px-3 py-0.5 text-[10px] text-zinc-400">
            WASD Move · Click Fire · Right-Click Aim · R Reload · Q Switch · C Dash · G Gadget · B Swap Gadget · T Torch · E Interact · H Heal · F Adrenaline · I Bag
          </div>
        )}
      </div>
    </div>
  );
};

