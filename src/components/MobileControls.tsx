import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Bomb,
  Crosshair,
  Flame,
  Hand,
  HeartPulse,
  RefreshCw,
  Repeat,
  ShoppingBag,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import { THROWABLE_DEFS } from '../game/catalog';
import { CustomHudLayout, createDefaultHudLayout, sanitizeHudLayout } from '../game/settings';
import { HudControlId, InteractPrompt, ThrowableId } from '../game/types';

interface MobileControlsProps {
  visible: boolean;
  isAiming: boolean;
  isSprinting: boolean;
  torchOn: boolean;
  medkits: number;
  adrenalineShots: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  throwables: Record<ThrowableId, number>;
  equippedThrowable: ThrowableId;
  interactPrompt: InteractPrompt | null;
  hudLayout?: CustomHudLayout;
  joystickSensitivity?: number;
  highContrast?: boolean;
  onJoystick: (x: number, y: number) => void;
  onAction: (action: 'fire' | 'aim' | 'sprint', active: boolean) => void;
  onJump: () => void;
  onReload: () => void;
  onSwitchWeapon: () => void;
  onToggleTorch: () => void;
  onInteract: () => void;
  onMedkit: () => void;
  onAdrenaline: () => void;
  onDash: () => void;
  onThrowGadget: () => void;
  onCycleThrowable: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  isAiming,
  isSprinting,
  torchOn,
  medkits,
  adrenalineShots,
  dashCooldown,
  dashMaxCooldown,
  throwables,
  equippedThrowable,
  interactPrompt,
  hudLayout,
  joystickSensitivity = 1.0,
  highContrast = false,
  onJoystick,
  onAction,
  onJump,
  onReload,
  onSwitchWeapon,
  onToggleTorch,
  onInteract,
  onMedkit,
  onAdrenaline,
  onDash,
  onThrowGadget,
  onCycleThrowable,
}) => {
  const [joyState, setJoyState] = useState<{
    active: boolean;
    originX: number;
    originY: number;
    knobX: number;
    knobY: number;
  }>({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });

  const joyPointerId = useRef<number | null>(null);
  const maxRadius = 46;
  const deadZone = 0.11;

  if (!visible) return null;

  const layout = hudLayout ? sanitizeHudLayout(hudLayout) : createDefaultHudLayout();
  const slotStyle = (id: HudControlId): React.CSSProperties => {
    const s = layout[id];
    return {
      left: `${s.xPct}%`,
      top: `${s.yPct}%`,
      opacity: s.opacity,
      transform: `translate(-50%, -50%) scale(${s.scale})`,
      touchAction: 'none',
    };
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    setJoyState({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
    });
    onJoystick(0, 0);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    const dx = e.clientX - joyState.originX;
    const dy = e.clientY - joyState.originY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    setJoyState((prev) => ({ ...prev, knobX: kx, knobY: ky }));

    const norm = clamped / maxRadius;
    if (norm < deadZone) {
      onJoystick(0, 0);
    } else {
      const baseScaled = (norm - deadZone) / (1 - deadZone);
      const sensScaled = Math.min(1, baseScaled * joystickSensitivity);
      onJoystick(Math.cos(angle) * sensScaled, Math.sin(angle) * sensScaled);
    }
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyState({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    onJoystick(0, 0);
  };

  const interactLabel =
    interactPrompt?.kind === 'shop'
      ? 'SHOP'
      : interactPrompt?.kind === 'upgrades'
      ? 'WORKBENCH'
      : interactPrompt?.kind === 'ammo_press'
      ? 'AMMO PRESS'
      : interactPrompt?.kind === 'garden'
      ? 'HARVEST'
      : interactPrompt?.kind === 'bike'
      ? 'DIRT BIKE'
      : interactPrompt?.kind === 'gas_pump'
      ? 'REFUEL'
      : interactPrompt?.kind === 'merchant'
      ? 'TRADE'
      : interactPrompt?.kind === 'stranded'
      ? 'RESCUE'
      : interactPrompt?.kind === 'event_bunker_lock'
      ? 'UNLOCK'
      : interactPrompt?.kind === 'rare_cache'
      ? 'OPEN CACHE'
      : 'INTERACT';

  const gadgetDef = THROWABLE_DEFS[equippedThrowable] ?? THROWABLE_DEFS.grenade;
  const gadgetCount = throwables?.[equippedThrowable] ?? 0;
  const dashOnCd = dashCooldown > 0.05;
  const dashRatio = dashMaxCooldown > 0 ? Math.min(1, dashCooldown / dashMaxCooldown) : 0;

  const baseBtnClass = highContrast
    ? 'border-2 border-zinc-200 bg-[#0b0e13]/96'
    : 'border border-[#34404e] bg-[#141920]/92';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* LEFT-SIDE FLOATING JOYSTICK TOUCH ZONE */}
      <div
        className="pointer-events-auto absolute bottom-0 left-0 top-20 w-[38%]"
        style={{ touchAction: 'none' }}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
      />

      {/* Idle Floating Joystick Indicator anchored per custom layout */}
      {!joyState.active && (
        <div
          data-hud-control="joystick"
          style={slotStyle('joystick')}
          className={`pointer-events-none fixed z-20 flex h-20 w-20 items-center justify-center rounded-full border ${
            highContrast ? 'border-amber-300 bg-[#0c1016]/85' : 'border-zinc-400/45 bg-[#12161b]/55'
          }`}
        >
          <div className="h-8 w-8 rounded-full border border-amber-400/70 bg-zinc-700/70" />
        </div>
      )}

      {/* Active Floating Joystick at exact touch origin */}
      {joyState.active && (
        <div
          data-hud-control="joystick"
          className="pointer-events-none fixed z-30 flex items-center justify-center rounded-full border-2 border-amber-400/85 bg-[#12161b]/80"
          style={{
            width: maxRadius * 2 + 12,
            height: maxRadius * 2 + 12,
            left: joyState.originX - (maxRadius + 6),
            top: joyState.originY - (maxRadius + 6),
          }}
        >
          <div
            className="h-10 w-10 rounded-full border border-amber-200 bg-amber-500/85 shadow-lg"
            style={{
              transform: `translate(${joyState.knobX}px, ${joyState.knobY}px)`,
            }}
          />
        </div>
      )}

      {/* INDIVIDUAL CUSTOM-ANCHORED RIGHT-SIDE ACTION CONTROLS */}
      {adrenalineShots > 0 && (
        <button
          type="button"
          data-hud-control="adrenaline"
          style={slotStyle('adrenaline')}
          onClick={onAdrenaline}
          className="pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl border border-amber-500/75 bg-[#1a1812]/92 text-amber-300 shadow-md active:scale-95"
          title="Adrenaline (F)"
        >
          <Sparkles className="h-4 w-4" />
          <span className="text-[9px] font-bold tabular-nums leading-none">{adrenalineShots}</span>
        </button>
      )}

      <button
        type="button"
        data-hud-control="medkit"
        style={slotStyle('medkit')}
        onClick={onMedkit}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl text-emerald-400 shadow-md active:scale-95 ${baseBtnClass}`}
        title="Medkit (H)"
      >
        <HeartPulse className="h-4 w-4" />
        <span className="text-[9px] font-bold tabular-nums leading-none">{medkits}</span>
      </button>

      <button
        type="button"
        data-hud-control="switch_weapon"
        style={slotStyle('switch_weapon')}
        onClick={onSwitchWeapon}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl text-zinc-200 shadow-md active:scale-95 ${baseBtnClass}`}
        title="Switch Weapon (Q)"
      >
        <Repeat className="h-4 w-4" />
        <span className="text-[8px] font-bold uppercase leading-tight text-zinc-400">Swap</span>
      </button>

      <button
        type="button"
        data-hud-control="torch"
        style={slotStyle('torch')}
        onClick={onToggleTorch}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl border shadow-md active:scale-95 ${
          torchOn
            ? 'border-amber-400 bg-amber-500/25 text-amber-300'
            : `${baseBtnClass} text-zinc-400`
        }`}
        title="Torch (T)"
      >
        <Flame className="h-4 w-4" />
        <span className="text-[8px] font-bold uppercase leading-tight">Torch</span>
      </button>

      <button
        type="button"
        data-hud-control="sprint"
        style={slotStyle('sprint')}
        onPointerDown={() => onAction('sprint', !isSprinting)}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl border shadow-md active:scale-95 ${
          isSprinting
            ? 'border-amber-400 bg-amber-500/25 text-amber-300'
            : `${baseBtnClass} text-zinc-300`
        }`}
        title="Sprint"
      >
        <Zap className="h-4 w-4" />
        <span className="text-[8px] font-bold uppercase leading-tight">Sprint</span>
      </button>

      <button
        type="button"
        data-hud-control="aim"
        style={slotStyle('aim')}
        onPointerDown={() => onAction('aim', !isAiming)}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl border shadow-md active:scale-95 ${
          isAiming
            ? 'border-sky-400 bg-sky-500/25 text-sky-300'
            : `${baseBtnClass} text-zinc-300`
        }`}
        title="Aim"
      >
        <Crosshair className="h-4 w-4" />
        <span className="text-[8px] font-bold uppercase leading-tight">Aim</span>
      </button>

      <button
        type="button"
        data-hud-control="reload"
        style={slotStyle('reload')}
        onClick={onReload}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl text-sky-400 shadow-md active:scale-95 ${baseBtnClass}`}
        title="Reload"
      >
        <RefreshCw className="h-4 w-4" />
        <span className="text-[8px] font-bold uppercase leading-tight text-sky-300">Reload</span>
      </button>

      <button
        type="button"
        data-hud-control="jump"
        style={slotStyle('jump')}
        onClick={onJump}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center rounded-xl text-zinc-100 shadow-md active:scale-95 active:border-amber-400 ${baseBtnClass}`}
        title="Jump"
      >
        <ArrowUp className="h-4 w-4" />
        <span className="text-[8px] font-bold uppercase leading-tight">Jump</span>
      </button>

      <button
        type="button"
        data-hud-control="dash"
        style={slotStyle('dash')}
        onClick={onDash}
        className={`pointer-events-auto fixed z-20 flex h-11 w-11 flex-col items-center justify-center overflow-hidden rounded-xl shadow-md active:scale-95 ${
          dashOnCd
            ? 'border border-zinc-600 bg-[#10141a]/90 text-zinc-400'
            : `${baseBtnClass} border-cyan-400/70 text-cyan-300`
        }`}
        title="Dodge Dash (C)"
      >
        {dashOnCd && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-cyan-500/20"
            style={{ height: `${Math.round(dashRatio * 100)}%` }}
          />
        )}
        <Wind className="relative h-4 w-4" />
        <span className="relative text-[8px] font-bold uppercase leading-tight tabular-nums">
          {dashOnCd ? `${dashCooldown.toFixed(1)}s` : 'Dash'}
        </span>
      </button>

      <div
        data-hud-control="throwable"
        style={slotStyle('throwable')}
        className="pointer-events-auto fixed z-20 flex h-11 w-11 items-center justify-center"
      >
        <button
          type="button"
          onClick={onThrowGadget}
          className={`flex h-11 w-11 flex-col items-center justify-center rounded-xl shadow-md active:scale-95 ${baseBtnClass}`}
          style={{
            borderColor: gadgetCount > 0 ? gadgetDef.colorHex : undefined,
            color: gadgetCount > 0 ? gadgetDef.colorHex : '#71717a',
          }}
          title={`Throw ${gadgetDef.name} (G)`}
        >
          <Bomb className="h-4 w-4" />
          <span className="text-[8px] font-bold uppercase leading-tight tabular-nums">
            {gadgetDef.shortLabel} {gadgetCount}
          </span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCycleThrowable();
          }}
          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#3a4656] bg-[#161c24] text-zinc-200 shadow hover:border-amber-400"
          title="Cycle Gadget (B)"
        >
          <Repeat className="h-2.5 w-2.5" />
        </button>
      </div>

      {interactPrompt && (
        <button
          type="button"
          data-hud-control="interact"
          style={slotStyle('interact')}
          onClick={onInteract}
          className={`pointer-events-auto fixed z-20 flex h-10 min-w-[84px] items-center justify-center gap-1.5 rounded-xl border px-3 text-[10px] font-black uppercase tracking-wider whitespace-nowrap shadow-lg active:scale-95 ${
            interactPrompt.kind === 'shop' || interactPrompt.kind === 'event_bunker_lock' || interactPrompt.kind === 'rare_cache'
              ? 'border-sky-300 bg-sky-400 text-zinc-950'
              : 'border-amber-300 bg-amber-500 text-zinc-950'
          }`}
        >
          {interactPrompt.kind === 'shop' ? (
            <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Hand className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{interactLabel}</span>
        </button>
      )}

      <button
        type="button"
        data-hud-control="fire"
        style={slotStyle('fire')}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          onAction('fire', true);
        }}
        onPointerUp={() => onAction('fire', false)}
        onPointerCancel={() => onAction('fire', false)}
        className={`pointer-events-auto fixed z-20 flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border-2 border-amber-400 bg-[#1a2029]/95 text-amber-400 shadow-xl active:scale-95 active:bg-amber-500 active:text-zinc-950 ${
          highContrast ? 'ring-2 ring-white/40' : ''
        }`}
        title="Attack / Fire"
      >
        <Crosshair className="h-8 w-8" />
        <span className="mt-0.5 text-[10px] font-black uppercase tracking-widest">Fire</span>
      </button>
    </div>
  );
};

