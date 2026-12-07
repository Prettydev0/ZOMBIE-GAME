import React, { useRef, useState } from 'react';
import { Repeat } from 'lucide-react';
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

/**
 * Illustrated mobile-game tactical SVGs shared between MobileControls & HudEditorOverlay.
 */
export const JumpActionSvg: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="jumpGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#4ade80" />
        <stop offset="100%" stopColor="#38bdf8" />
      </linearGradient>
    </defs>
    {/* Rising chevrons */}
    <path d="M11 11.5L18 5.5L25 11.5" fill="none" stroke="url(#jumpGrad)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M13 15.5L18 11.2L23 15.5" fill="none" stroke="#86efac" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />
    {/* Leaping tactical survivor silhouette */}
    <circle cx="18.5" cy="17.5" r="2.6" fill="#f8fafc" />
    <path
      d="M12.5 22.5L17.5 20.5L21 22.8L25 20M17.5 20.5L16.5 26L12 30.5M18 25L22.5 28.5L24.5 32"
      fill="none"
      stroke="url(#jumpGrad)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Ground spring arc */}
    <path d="M8 32.5Q18 29.5 28 32.5" fill="none" stroke="#22c55e" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
  </svg>
);

export const FireTriggerSvg: React.FC<{ className?: string }> = ({ className = 'h-9 w-9' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="fireCore" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fde047" />
        <stop offset="55%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#ef4444" />
      </radialGradient>
    </defs>
    <circle cx="20" cy="20" r="14.5" fill="none" stroke="url(#fireCore)" strokeWidth="2" strokeDasharray="6 3.5" />
    <circle cx="20" cy="20" r="8.5" fill="none" stroke="#fca5a5" strokeWidth="1.8" />
    <path d="M20 3.5V10M20 30V36.5M3.5 20H10M30 20H36.5" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
    {/* Muzzle flash diamond */}
    <path d="M20 13.5L22 18L26.5 20L22 22L20 26.5L18 22L13.5 20L18 18Z" fill="url(#fireCore)" />
    <circle cx="20" cy="20" r="2.2" fill="#fffbeb" />
  </svg>
);

export const ReloadMagSvg: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M24.5 11A10 10 0 0 0 7.5 11M7.5 21A10 10 0 0 0 24.5 21" fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M22 6.5L25.5 11.2L20.5 12" fill="none" stroke="#bae6fd" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M10 25.5L6.5 20.8L11.5 20" fill="none" stroke="#bae6fd" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="13" y="10" width="6" height="12" rx="1.2" transform="rotate(-12 16 16)" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.4" />
    <path d="M13.5 13H18.5" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const SwapGunSvg: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    {/* Upper rifle silhouette */}
    <path d="M5 11H23L26 9.5V12.5H19L17 15H13L12 13H7L5 15Z" fill="#e2e8f0" stroke="#f59e0b" strokeWidth="1.2" strokeLinejoin="round" />
    {/* Swap arrows */}
    <path d="M7 18.5H24M21 16L24.5 18.5L21 21" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M25 25H8M11 22.5L7.5 25L11 27.5" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const AimScopeSvg: React.FC<{ active?: boolean; className?: string }> = ({ active, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="10.5" fill="none" stroke={active ? '#38bdf8' : '#7dd3fc'} strokeWidth="2.2" />
    <circle cx="16" cy="16" r="4.5" fill="none" stroke={active ? '#fde047' : '#bae6fd'} strokeWidth="1.6" />
    <path d="M16 3V8M16 24V29M3 16H8M24 16H29" stroke={active ? '#38bdf8' : '#e0f2fe'} strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="16" cy="16" r="1.8" fill="#ef4444" />
  </svg>
);

export const SprintBoltSvg: React.FC<{ active?: boolean; className?: string }> = ({ active, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M17.5 4L8 17.5H15L13 28L24.5 14H17Z"
      fill={active ? '#fde047' : '#fb923c'}
      stroke="#fff7ed"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path d="M4 11H8M3 20H7" stroke="#fdba74" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const TorchBeamSvg: React.FC<{ active?: boolean; className?: string }> = ({ active, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M17 11L28 5V27L17 21Z" fill={active ? '#fde047' : '#fbbf24'} opacity={active ? 0.55 : 0.25} />
    <rect x="4" y="12.5" width="11" height="7" rx="2" fill="#475569" stroke="#cbd5e1" strokeWidth="1.3" />
    <path d="M15 11.5L18.5 10V22L15 20.5Z" fill={active ? '#facc15' : '#94a3b8'} />
  </svg>
);

export const MedkitCrossSvg: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M12 8V6.5A1.5 1.5 0 0 1 13.5 5H18.5A1.5 1.5 0 0 1 20 6.5V8" fill="none" stroke="#e2e8f0" strokeWidth="2" />
    <rect x="5" y="8" width="22" height="18" rx="4" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.5" />
    <path d="M16 12V22M11 17H21" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);

export const AdrenalineSyringeSvg: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M21 5L27 11M24 8L20 12" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M11 13L19 21L23 17L15 9Z" fill="#22c55e" stroke="#ecfccb" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M11 21L6 26" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" />
    <path d="M15 13L19 17" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const DashWindSvg: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M4 11H18A3 3 0 1 0 15 8" fill="none" stroke="#22d3ee" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M3 16.5H24A3 3 0 1 1 21 19.5" fill="none" stroke="#67e8f9" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M6 22H16" fill="none" stroke="#38bdf8" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M23 13L27.5 16.5L23 20" fill="none" stroke="#ecfeff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const GadgetSvg: React.FC<{ kind: ThrowableId; colorHex: string; className?: string }> = ({
  kind,
  colorHex,
  className = 'h-5 w-5',
}) => {
  if (kind === 'molotov') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path d="M16 4C18 6.5 19 8.5 17 10.5C15 10.5 14.5 7 16 4Z" fill="#f97316" stroke="#fde047" strokeWidth="1" />
        <path d="M13 11H19L20 14L22.5 17V26A2 2 0 0 1 20.5 28H11.5A2 2 0 0 1 9.5 26V17L12 14Z" fill="#b45309" stroke="#fed7aa" strokeWidth="1.5" />
        <rect x="12" y="19" width="8" height="5" rx="1" fill="#fb923c" />
      </svg>
    );
  }
  if (kind === 'decoy') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect x="11" y="10" width="10" height="17" rx="2" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
        <path d="M16 3L18 8M11 5L14 9M21 5L18 9" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="18" r="2.6" fill="#fde047" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="13" y="5" width="6" height="4" rx="1" fill="#cbd5e1" />
      <path d="M19 6.5H23L24 10" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="16" cy="19" rx="7.5" ry="9" fill={colorHex || '#22c55e'} stroke="#dcfce7" strokeWidth="1.5" />
      <path d="M9.5 16H22.5M9.5 21H22.5M16 10.5V27.5" stroke="#052e16" strokeWidth="1.4" />
    </svg>
  );
};

export const InteractActionSvg: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path
      d="M11 13V6.5A1.5 1.5 0 0 1 14 6.5V12M14 10.5V5.5A1.5 1.5 0 0 1 17 5.5V12M17 11.5V7.5A1.5 1.5 0 0 1 20 7.5V17.5C20 21 17.5 23.5 14 23.5H12.5C9.5 23.5 7 21 6.5 18L5.5 14.5A1.5 1.5 0 0 1 8.4 13.5L11 16Z"
      fill="#090b0f"
      stroke="#090b0f"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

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

  const gunmetalSurface = highContrast
    ? 'border-2 border-zinc-100 bg-gradient-to-b from-[#1a222d] to-[#0a0d12] shadow-[0_6px_16px_rgba(0,0,0,0.85)]'
    : 'border bg-gradient-to-b from-[#1e2633]/94 to-[#0d1118]/96 shadow-[0_6px_16px_rgba(0,0,0,0.75)]';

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
          className={`pointer-events-none fixed z-20 flex h-[86px] w-[86px] items-center justify-center rounded-full border-2 ${
            highContrast
              ? 'border-emerald-300 bg-[#0b1016]/90 shadow-[0_0_20px_rgba(34,197,94,0.35)]'
              : 'border-emerald-400/55 bg-gradient-to-b from-[#161e26]/80 to-[#0a0e13]/85 shadow-[0_0_18px_rgba(34,197,94,0.2)]'
          }`}
        >
          {/* Directional tactical arrows inside joystick base */}
          <svg viewBox="0 0 80 80" className="absolute inset-0 h-full w-full opacity-75" aria-hidden="true">
            <circle cx="40" cy="40" r="34" fill="none" stroke="#22c55e" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
            <path d="M40 9L43.5 14H36.5Z" fill="#4ade80" />
            <path d="M40 71L43.5 66H36.5Z" fill="#4ade80" />
            <path d="M9 40L14 36.5V43.5Z" fill="#4ade80" />
            <path d="M71 40L66 36.5V43.5Z" fill="#4ade80" />
          </svg>
          <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-emerald-300/80 bg-gradient-to-br from-emerald-500/80 to-zinc-800 shadow-lg">
            <div className="h-3 w-3 rounded-full bg-emerald-200/90" />
          </div>
        </div>
      )}

      {/* Active Floating Joystick at exact touch origin */}
      {joyState.active && (
        <div
          data-hud-control="joystick"
          className="pointer-events-none fixed z-30 flex items-center justify-center rounded-full border-2 border-emerald-400 bg-gradient-to-b from-[#141d24]/88 to-[#0a0d12]/90 shadow-[0_0_24px_rgba(34,197,94,0.38)]"
          style={{
            width: maxRadius * 2 + 12,
            height: maxRadius * 2 + 12,
            left: joyState.originX - (maxRadius + 6),
            top: joyState.originY - (maxRadius + 6),
          }}
        >
          <div
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-emerald-200 bg-gradient-to-br from-emerald-400 to-green-600 shadow-[0_0_16px_rgba(52,211,153,0.7)]"
            style={{
              transform: `translate(${joyState.knobX}px, ${joyState.knobY}px)`,
            }}
          >
            <div className="h-3.5 w-3.5 rounded-full bg-white/80" />
          </div>
        </div>
      )}

      {/* INDIVIDUAL ILLUSTRATED TACTICAL ACTION CONTROLS */}
      {adrenalineShots > 0 && (
        <button
          type="button"
          data-hud-control="adrenaline"
          style={slotStyle('adrenaline')}
          onClick={onAdrenaline}
          className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center rounded-2xl border-emerald-400/75 text-emerald-300 transition-transform active:scale-90 ${gunmetalSurface}`}
          title="Adrenaline (F)"
        >
          <AdrenalineSyringeSvg className="h-5 w-5" />
          <span className="font-mono-tech text-[9px] font-bold tabular-nums leading-none text-lime-300">
            {adrenalineShots}
          </span>
        </button>
      )}

      <button
        type="button"
        data-hud-control="medkit"
        style={slotStyle('medkit')}
        onClick={onMedkit}
        className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center rounded-2xl transition-transform active:scale-90 ${
          medkits > 0 ? 'border-emerald-400/70 text-emerald-300' : 'border-zinc-700 text-zinc-500'
        } ${gunmetalSurface}`}
        title="Medkit (H)"
      >
        <MedkitCrossSvg className="h-5 w-5" />
        <span className="font-mono-tech text-[9px] font-bold tabular-nums leading-none text-emerald-300">
          {medkits}
        </span>
      </button>

      <button
        type="button"
        data-hud-control="switch_weapon"
        style={slotStyle('switch_weapon')}
        onClick={onSwitchWeapon}
        className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center rounded-2xl border-amber-400/60 text-zinc-100 transition-transform active:scale-90 ${gunmetalSurface}`}
        title="Switch Weapon (Q)"
      >
        <SwapGunSvg className="h-5 w-5" />
        <span className="font-display text-[8px] font-bold uppercase leading-none text-amber-300">
          Swap
        </span>
      </button>

      <button
        type="button"
        data-hud-control="torch"
        style={slotStyle('torch')}
        onClick={onToggleTorch}
        className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center rounded-2xl transition-transform active:scale-90 ${
          torchOn
            ? 'border-2 border-amber-400 bg-gradient-to-b from-amber-500/35 to-[#1f190b]/95 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.4)]'
            : `${gunmetalSurface} border-zinc-600/80 text-zinc-300`
        }`}
        title="Torch (T)"
      >
        <TorchBeamSvg active={torchOn} className="h-5 w-5" />
        <span className="font-display text-[8px] font-bold uppercase leading-none">Torch</span>
      </button>

      <button
        type="button"
        data-hud-control="sprint"
        style={slotStyle('sprint')}
        onPointerDown={() => onAction('sprint', !isSprinting)}
        className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center rounded-2xl transition-transform active:scale-90 ${
          isSprinting
            ? 'border-2 border-orange-400 bg-gradient-to-b from-orange-500/35 to-[#26140a]/95 text-orange-200 shadow-[0_0_16px_rgba(249,115,22,0.45)]'
            : `${gunmetalSurface} border-orange-400/55 text-orange-200`
        }`}
        title="Sprint"
      >
        <SprintBoltSvg active={isSprinting} className="h-5 w-5" />
        <span className="font-display text-[8px] font-bold uppercase leading-none">Sprint</span>
      </button>

      <button
        type="button"
        data-hud-control="aim"
        style={slotStyle('aim')}
        onPointerDown={() => onAction('aim', !isAiming)}
        className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center rounded-2xl transition-transform active:scale-90 ${
          isAiming
            ? 'border-2 border-sky-400 bg-gradient-to-b from-sky-500/35 to-[#0b1b29]/95 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.45)]'
            : `${gunmetalSurface} border-sky-400/55 text-sky-200`
        }`}
        title="Aim"
      >
        <AimScopeSvg active={isAiming} className="h-5 w-5" />
        <span className="font-display text-[8px] font-bold uppercase leading-none">Aim</span>
      </button>

      <button
        type="button"
        data-hud-control="reload"
        style={slotStyle('reload')}
        onClick={onReload}
        className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center rounded-2xl border-sky-400/70 text-sky-200 transition-transform active:scale-90 active:border-sky-300 ${gunmetalSurface}`}
        title="Reload"
      >
        <ReloadMagSvg className="h-5 w-5" />
        <span className="font-display text-[8px] font-bold uppercase leading-none text-sky-300">
          Reload
        </span>
      </button>

      {/* DEDICATED ILLUSTRATED JUMP CONTROL */}
      <button
        type="button"
        data-hud-control="jump"
        style={slotStyle('jump')}
        onClick={onJump}
        className={`pointer-events-auto fixed z-20 flex h-[50px] w-[50px] flex-col items-center justify-center rounded-2xl border-emerald-400/80 text-emerald-200 transition-transform active:scale-90 active:border-lime-300 active:shadow-[0_0_18px_rgba(74,222,128,0.6)] ${gunmetalSurface}`}
        title="Jump"
      >
        <JumpActionSvg className="h-6 w-6" />
        <span className="font-display text-[8px] font-bold uppercase leading-none text-emerald-300">
          Jump
        </span>
      </button>

      <button
        type="button"
        data-hud-control="dash"
        style={slotStyle('dash')}
        onClick={onDash}
        className={`pointer-events-auto fixed z-20 flex h-12 w-12 flex-col items-center justify-center overflow-hidden rounded-2xl transition-transform active:scale-90 ${
          dashOnCd
            ? 'border border-zinc-600 bg-[#0d1118]/92 text-zinc-400'
            : `${gunmetalSurface} border-cyan-400/75 text-cyan-200`
        }`}
        title="Dodge Dash (C)"
      >
        {dashOnCd && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-cyan-500/25"
            style={{ height: `${Math.round(dashRatio * 100)}%` }}
          />
        )}
        <DashWindSvg className="relative h-5 w-5" />
        <span className="relative font-display text-[8px] font-bold uppercase leading-none tabular-nums">
          {dashOnCd ? `${dashCooldown.toFixed(1)}s` : 'Dash'}
        </span>
      </button>

      <div
        data-hud-control="throwable"
        style={slotStyle('throwable')}
        className="pointer-events-auto fixed z-20 flex h-12 w-12 items-center justify-center"
      >
        <button
          type="button"
          onClick={onThrowGadget}
          className={`flex h-12 w-12 flex-col items-center justify-center rounded-2xl transition-transform active:scale-90 ${gunmetalSurface}`}
          style={{
            borderColor: gadgetCount > 0 ? gadgetDef.colorHex : '#3f3f46',
            color: gadgetCount > 0 ? gadgetDef.colorHex : '#71717a',
          }}
          title={`Throw ${gadgetDef.name} (G)`}
        >
          <GadgetSvg kind={equippedThrowable} colorHex={gadgetDef.colorHex} className="h-5 w-5" />
          <span className="font-mono-tech text-[8px] font-bold uppercase leading-none tabular-nums">
            {gadgetDef.shortLabel} {gadgetCount}
          </span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCycleThrowable();
          }}
          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-zinc-400/70 bg-[#121720] text-zinc-100 shadow hover:border-emerald-400"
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
          className={`pointer-events-auto fixed z-20 flex h-11 min-w-[92px] items-center justify-center gap-1.5 rounded-2xl border-2 px-3.5 font-display text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shadow-[0_8px_22px_rgba(0,0,0,0.65)] transition-transform active:scale-95 ${
            interactPrompt.kind === 'shop' ||
            interactPrompt.kind === 'event_bunker_lock' ||
            interactPrompt.kind === 'rare_cache'
              ? 'border-cyan-200 bg-gradient-to-r from-sky-400 to-cyan-300 text-zinc-950'
              : 'border-emerald-200 bg-gradient-to-r from-emerald-400 to-lime-400 text-zinc-950'
          }`}
        >
          <InteractActionSvg className="h-4 w-4 shrink-0" />
          <span>{interactLabel}</span>
        </button>
      )}

      {/* HIGH-IMPACT PRIMARY FIRE / ATTACK TRIGGER */}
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
        className={`pointer-events-auto fixed z-20 flex h-[80px] w-[80px] flex-col items-center justify-center rounded-full border-2 border-red-400 bg-gradient-to-b from-[#341115]/95 via-[#1c0b0e]/95 to-[#120709]/98 text-red-300 shadow-[0_0_24px_rgba(239,68,68,0.45)] transition-transform active:scale-90 active:border-amber-300 active:from-red-600 active:to-orange-600 active:text-zinc-950 ${
          highContrast ? 'ring-2 ring-white/50' : ''
        }`}
        title="Attack / Fire"
      >
        <FireTriggerSvg className="h-9 w-9" />
        <span className="font-display text-[10px] font-bold uppercase tracking-widest text-amber-200">
          Fire
        </span>
      </button>
    </div>
  );
};
