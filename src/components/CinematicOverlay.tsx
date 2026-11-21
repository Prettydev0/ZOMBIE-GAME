import React from 'react';
import { FastForward } from 'lucide-react';

interface CinematicOverlayProps {
  visible: boolean;
  caption: string;
  onSkip: () => void;
}

export const CinematicOverlay: React.FC<CinematicOverlayProps> = ({
  visible,
  caption,
  onSkip,
}) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between select-none">
      {/* Top letterbox bar */}
      <div className="flex h-12 sm:h-14 items-center justify-between border-b border-amber-500/20 bg-black/95 px-5 pt-[env(safe-area-inset-top)]">
        <span className="text-[10px] font-black uppercase tracking-[0.28em] text-amber-400">
          Outbreak Chronicle · Day 14
        </span>
        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto flex items-center gap-1.5 rounded-md border border-amber-400/70 bg-[#1a1812] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 shadow-lg hover:bg-amber-500 hover:text-zinc-950 active:scale-95"
        >
          <FastForward className="h-3.5 w-3.5" />
          <span>Skip Intro</span>
        </button>
      </div>

      {/* Bottom letterbox bar with atmospheric subtitle */}
      <div className="flex min-h-16 sm:min-h-20 items-center justify-center border-t border-amber-500/20 bg-black/95 px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="max-w-2xl text-center text-xs sm:text-sm font-medium tracking-wide text-zinc-100">
          {caption}
        </p>
      </div>
    </div>
  );
};
