import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Gift, Lock, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { AdServiceState } from '../ads/adMobService';
import { SPIN_WHEEL_SEGMENTS, rollWeightedSpinSegment } from '../game/pets';
import { PendingCashDrop, SpinWheelClaimResult } from '../game/types';

interface SpinWheelModalProps {
  pendingDrop: PendingCashDrop | null;
  adState: AdServiceState;
  adActionBusy: boolean;
  onWatchRewardedAd: (dropId: string) => Promise<boolean>;
  onClaimSpinReward: (dropId: string, segmentId: string) => Promise<SpinWheelClaimResult | null>;
  onDismiss: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcWedge(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', cx, cy, 'L', start.x, start.y, 'A', r, r, 0, largeArc, 0, end.x, end.y, 'Z'].join(' ');
}

export const SpinWheelModal: React.FC<SpinWheelModalProps> = ({
  pendingDrop,
  adState,
  adActionBusy,
  onWatchRewardedAd,
  onClaimSpinReward,
  onDismiss,
}) => {
  const [phase, setPhase] = useState<'locked' | 'spinning' | 'won'>('locked');
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [claimResult, setClaimResult] = useState<SpinWheelClaimResult | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const claimLockRef = useRef<boolean>(false);

  const segmentAngle = 360 / SPIN_WHEEL_SEGMENTS.length;

  useEffect(() => {
    setPhase('locked');
    setRotationDeg(0);
    setErrorMsg(null);
    setClaimResult(null);
    claimLockRef.current = false;
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
    };
  }, [pendingDrop?.dropId]);

  const wheelPaths = useMemo(() => {
    return SPIN_WHEEL_SEGMENTS.map((seg, idx) => {
      const startDeg = idx * segmentAngle;
      const endDeg = startDeg + segmentAngle;
      const midDeg = startDeg + segmentAngle / 2;
      const labelPos = polarToCartesian(150, 150, 96, midDeg);
      return {
        seg,
        idx,
        path: describeArcWedge(150, 150, 140, startDeg, endDeg),
        midDeg,
        labelPos,
      };
    });
  }, [segmentAngle]);

  if (!pendingDrop) return null;

  const startSpinSequence = (dropId: string) => {
    if (claimLockRef.current) return;
    setErrorMsg(null);
    setPhase('spinning');
    const { segment, index } = rollWeightedSpinSegment();
    // Center of segment index starts at (index + 0.5) * segmentAngle clockwise from 12 o'clock.
    // Rotating wheel clockwise by (360 - centerAngle) aligns that segment under the top 12 o'clock pointer.
    const centerDeg = (index + 0.5) * segmentAngle;
    const jitter = (Math.random() - 0.5) * (segmentAngle * 0.45);
    const targetDeg = 360 * 6 + (360 - centerDeg) + jitter;
    setRotationDeg(targetDeg);

    spinTimerRef.current = window.setTimeout(async () => {
      spinTimerRef.current = null;
      if (claimLockRef.current) return;
      claimLockRef.current = true;
      const res = await onClaimSpinReward(dropId, segment.id);
      if (res) {
        setClaimResult(res);
        setPhase('won');
      } else {
        claimLockRef.current = false;
        setErrorMsg('Spin reward validation failed or already claimed.');
        setPhase('locked');
      }
    }, 4300);
  };

  const handleWatchAdAndSpin = async () => {
    if (adActionBusy || phase !== 'locked') return;
    setErrorMsg(null);

    if (pendingDrop.unlockedByAd) {
      startSpinSequence(pendingDrop.dropId);
      return;
    }

    const unlocked = await onWatchRewardedAd(pendingDrop.dropId);
    if (!unlocked) {
      setErrorMsg(
        adState.isNativeAndroid
          ? 'Rewarded video was closed or unavailable. Complete the ad to unlock your Spin!'
          : 'Rewarded video ads require the Android build. Close to resume gameplay.',
      );
      return;
    }
    startSpinSequence(pendingDrop.dropId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-5">
      <div className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-y-auto rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#171d26] via-[#10151e] to-[#0b0e14] p-4 sm:p-6 text-zinc-100 shadow-[0_0_60px_rgba(245,158,11,0.28)]">
        {/* Close button when not actively spinning */}
        {phase !== 'spinning' && (
          <button
            type="button"
            onClick={onDismiss}
            className="absolute right-3.5 top-3.5 rounded-lg border border-white/15 bg-[#1b232e] p-1.5 text-zinc-300 hover:border-amber-400 hover:text-white"
            aria-label="Close Cash Drop popup"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Header */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.26em] text-amber-400">
            <Gift className="h-4 w-4 text-amber-400" />
            <span>CASH DROP SECURED · {pendingDrop.source}</span>
          </div>
          <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold uppercase tracking-wider text-zinc-50">
            Tactical Supply <span className="text-amber-400">Spin Wheel</span>
          </h2>
          <p className="mt-1 text-xs text-zinc-300">
            {phase === 'locked'
              ? 'Watch a short Rewarded Ad to unlock 1 guaranteed spin for Coins, Supplies, Pet Feasts, or Weapons.'
              : phase === 'spinning'
              ? 'Spinning wheel — locking your reward...'
              : 'Reward verified & credited to your survivor account!'}
          </p>
        </div>

        {/* Main Responsive Wheel + Action Column */}
        <div className="mt-4 grid items-center gap-5 sm:grid-cols-[auto_1fr]">
          {/* Wheel Graphic */}
          <div className="relative mx-auto flex h-[240px] w-[240px] sm:h-[280px] sm:w-[280px] items-center justify-center">
            {/* Pointer Triangle */}
            <div className="absolute -top-2 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_4px_8px_rgba(0,0,0,0.9)]">
              <svg width="28" height="28" viewBox="0 0 28 28">
                <polygon points="14,26 4,4 24,4" fill="#fde047" stroke="#09090b" strokeWidth="2.5" />
              </svg>
            </div>

            <div
              className="h-full w-full"
              style={{
                transform: `rotate(${rotationDeg}deg)`,
                transition:
                  phase === 'spinning'
                    ? 'transform 4.2s cubic-bezier(0.12, 0.86, 0.16, 1)'
                    : 'none',
              }}
            >
              <svg viewBox="0 0 300 300" className="h-full w-full drop-shadow-[0_0_24px_rgba(245,158,11,0.3)]">
                {/* Outer Metallic Rim */}
                <circle cx="150" cy="150" r="147" fill="#1e293b" stroke="#facc15" strokeWidth="4" />
                {wheelPaths.map(({ seg, path, midDeg, labelPos }) => (
                  <g key={seg.id}>
                    <path d={path} fill={seg.colorHex} stroke="#0f172a" strokeWidth="2.2" />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill={seg.textHex}
                      fontSize="11.5"
                      fontWeight="900"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midDeg}, ${labelPos.x}, ${labelPos.y})`}
                    >
                      {seg.shortLabel}
                    </text>
                  </g>
                ))}
                {/* Center Hub */}
                <circle cx="150" cy="150" r="28" fill="#0f172a" stroke="#fde047" strokeWidth="3.5" />
                <text
                  x="150"
                  y="150"
                  fill="#fde047"
                  fontSize="10"
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  HUNTZ
                </text>
              </svg>
            </div>
          </div>

          {/* Right Status / Reward Card */}
          <div className="flex flex-col gap-3">
            {phase === 'won' && claimResult ? (
              <div className="rounded-xl border-2 border-emerald-400/75 bg-gradient-to-b from-emerald-950/70 to-[#0e151a] p-4 text-center shadow-lg">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div className="font-display text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
                  Reward Unlocked
                </div>
                <div className="mt-1 font-display text-xl font-bold text-zinc-50">
                  {claimResult.label}
                </div>
                <p className="mt-1.5 text-xs text-zinc-200">{claimResult.summary}</p>
                <button
                  type="button"
                  onClick={onDismiss}
                  className="mt-4 min-h-[44px] w-full rounded-xl bg-gradient-to-r from-emerald-400 to-lime-400 px-5 py-2.5 font-display text-xs font-black uppercase tracking-wider text-zinc-950 shadow-lg hover:brightness-110 active:scale-95"
                >
                  Collect &amp; Resume Hunt
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-amber-400/35 bg-[#141b25] p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <span>Possible Rewards</span>
                    <span className="flex items-center gap-1 text-emerald-300">
                      {pendingDrop.unlockedByAd ? (
                        <>
                          <Sparkles className="h-3.5 w-3.5" /> Unlocked
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" /> Ad Gate
                        </>
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {SPIN_WHEEL_SEGMENTS.map((seg) => (
                      <div
                        key={seg.id}
                        className="flex items-center gap-1.5 rounded-md border border-white/10 bg-[#0d1219] px-2 py-1 text-zinc-200"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: seg.colorHex }}
                        />
                        <span className="truncate font-semibold">{seg.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-lg border border-red-400/60 bg-red-950/50 px-3 py-2 text-xs font-semibold text-red-200">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={adActionBusy || phase === 'spinning'}
                  onClick={() => void handleWatchAdAndSpin()}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-2 border-amber-300 bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 px-5 py-3 font-display text-sm font-black uppercase tracking-wider text-zinc-950 shadow-[0_0_24px_rgba(251,191,36,0.35)] hover:brightness-110 active:scale-95 disabled:opacity-55"
                >
                  <Coins className="h-4 w-4" />
                  <span>
                    {phase === 'spinning'
                      ? 'Spinning Wheel...'
                      : adActionBusy
                      ? 'Preparing Rewarded Ad...'
                      : pendingDrop.unlockedByAd
                      ? 'Spin Wheel Now!'
                      : 'Watch Ad · Spin Wheel'}
                  </span>
                </button>

                {phase !== 'spinning' && (
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="min-h-[38px] w-full rounded-xl border border-[#344254] bg-[#161d27] py-2 text-xs font-bold uppercase tracking-wider text-zinc-300 hover:border-zinc-400 hover:text-white"
                  >
                    Skip &amp; Resume Hunt
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
