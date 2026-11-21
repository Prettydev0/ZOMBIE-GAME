import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { BossWarningInfo } from '../game/types';

interface BossWarningProps {
  warning: BossWarningInfo | null;
  onDismiss?: () => void;
  compact?: boolean;
}

export const BossWarning: React.FC<BossWarningProps> = ({
  warning,
  onDismiss,
  compact = false,
}) => {
  if (!warning) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`pointer-events-auto relative w-full overflow-hidden rounded-lg border bg-[#170b0e]/95 shadow-2xl transition-all duration-200 motion-reduce:transition-none ${
        compact ? 'max-w-xs' : 'max-w-md'
      }`}
      style={{
        borderColor: warning.accentHex || '#ef4444',
        boxShadow: `0 12px 32px rgba(0, 0, 0, 0.7), 0 0 18px ${warning.accentHex || '#ef4444'}33`,
      }}
    >
      {/* Top diagonal caution stripe */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full"
        style={{
          backgroundImage: `repeating-linear-gradient(-45deg, ${warning.accentHex || '#ef4444'} 0 8px, #1f1115 8px 16px)`,
        }}
      />

      <div className={`flex items-start gap-3 ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
        <div
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-[#261015]"
          style={{ borderColor: `${warning.accentHex || '#ef4444'}80` }}
        >
          <AlertTriangle
            className="h-5 w-5"
            style={{ color: warning.accentHex || '#f59e0b' }}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-amber-300 tabular-nums">
            <span>Level {warning.milestoneLevel} Milestone</span>
            <span aria-hidden="true" className="text-zinc-500">·</span>
            <span style={{ color: warning.accentHex || '#f87171' }}>
              {warning.tierLabel}
            </span>
            {typeof warning.distanceMeters === 'number' && (
              <>
                <span aria-hidden="true" className="text-zinc-500">·</span>
                <span className="text-zinc-300">{warning.distanceMeters}m away</span>
              </>
            )}
          </div>

          <h3 className={`mt-0.5 font-extrabold tracking-tight text-zinc-50 ${compact ? 'text-sm' : 'text-base'}`}>
            {warning.headline}: <span style={{ color: warning.accentHex || '#fca5a5' }}>{warning.bossName}</span>
          </h3>

          <p className={`mt-0.5 leading-snug text-zinc-300 ${compact ? 'text-[11px]' : 'text-xs'}`}>
            {warning.message}
          </p>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss boss warning"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-black/30 text-zinc-400 transition-colors hover:border-red-400/60 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Bottom diagonal caution stripe */}
      <div
        aria-hidden="true"
        className="h-1 w-full opacity-80"
        style={{
          backgroundImage: `repeating-linear-gradient(-45deg, ${warning.accentHex || '#ef4444'} 0 8px, #1f1115 8px 16px)`,
        }}
      />
    </div>
  );
};
