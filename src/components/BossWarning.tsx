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

  const accent = warning.accentHex || '#ef4444';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`pointer-events-auto relative w-full overflow-hidden rounded-lg border bg-[#190c11]/95 shadow-xl transition-all duration-200 motion-reduce:transition-none ${
        compact ? 'max-w-sm' : 'max-w-md'
      }`}
      style={{
        borderColor: accent,
        boxShadow: `0 6px 20px rgba(0, 0, 0, 0.55), 0 0 12px ${accent}33`,
      }}
    >
      <div
        aria-hidden="true"
        className="h-1 w-full"
        style={{
          backgroundImage: `repeating-linear-gradient(-45deg, ${accent} 0 8px, #211116 8px 16px)`,
        }}
      />

      <div className={`flex items-center gap-2 ${compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'}`}>
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border bg-[#2a1218]"
          style={{ borderColor: `${accent}88` }}
        >
          <AlertTriangle className="h-4 w-4" style={{ color: accent }} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 text-[10px] font-bold text-amber-300 tabular-nums">
            <span>Lv {warning.milestoneLevel} Boss</span>
            <span aria-hidden="true" className="text-zinc-500">·</span>
            <span style={{ color: accent }}>{warning.tierLabel}</span>
            {typeof warning.distanceMeters === 'number' && (
              <>
                <span aria-hidden="true" className="text-zinc-500">·</span>
                <span className="text-zinc-200">{warning.distanceMeters}m</span>
              </>
            )}
          </div>

          <h3 className="truncate text-xs font-extrabold tracking-tight text-zinc-50">
            {warning.headline}: <span style={{ color: warning.accentHex || '#fca5a5' }}>{warning.bossName}</span>
          </h3>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss boss warning"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 bg-black/35 text-zinc-300 transition-colors hover:border-red-400/70 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
