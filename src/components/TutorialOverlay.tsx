import React, { useEffect, useState } from 'react';
import { Compass, SkipForward } from 'lucide-react';
import { HudControlId, TutorialHudState } from '../game/types';

interface TutorialOverlayProps {
  tutorial: TutorialHudState | null;
  onSkip: () => void;
}

interface HighlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  tutorial,
  onSkip,
}) => {
  const [box, setBox] = useState<HighlightBox | null>(null);
  const targetId: HudControlId | undefined = tutorial?.highlightControl;

  useEffect(() => {
    if (!tutorial || !targetId) {
      setBox(null);
      return;
    }

    let active = true;
    const measure = () => {
      if (!active) return;
      const el = document.querySelector(`[data-hud-control="${targetId}"]`) as HTMLElement | null;
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          setBox((prev) => {
            if (
              prev &&
              Math.abs(prev.left - r.left) < 2 &&
              Math.abs(prev.top - r.top) < 2 &&
              Math.abs(prev.width - r.width) < 2 &&
              Math.abs(prev.height - r.height) < 2
            ) {
              return prev;
            }
            return { left: r.left, top: r.top, width: r.width, height: r.height };
          });
        } else {
          setBox(null);
        }
      } else {
        setBox(null);
      }
    };

    measure();
    const timer = window.setInterval(measure, 350);
    window.addEventListener('resize', measure);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
    };
  }, [tutorial, targetId]);

  if (!tutorial) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-25 select-none">
      {/* Compact Top-Left/Center Guide Banner — never blocks combat or joystick zones */}
      <div className="pointer-events-auto mx-auto mt-[max(5.2rem,env(safe-area-inset-top))] w-[min(92vw,370px)] rounded-xl border border-amber-400/75 bg-[#12161d]/95 px-3.5 py-2.5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
              Training {tutorial.step + 1} / {tutorial.totalSteps}
            </span>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="flex items-center gap-1 rounded border border-[#364152] bg-[#1a2029] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-amber-400 hover:text-amber-300"
          >
            <SkipForward className="h-3 w-3" />
            <span>Skip Tutorial</span>
          </button>
        </div>
        <div className="mt-1 text-xs font-black text-zinc-100">{tutorial.title}</div>
        <p className="mt-0.5 text-[11px] leading-snug text-zinc-300">{tutorial.instruction}</p>
      </div>

      {/* Tracked HUD Control Callout Ring + SVG Pointer Arrow */}
      {box && (
        <div
          className="pointer-events-none fixed z-25"
          style={{
            left: box.left - 6,
            top: box.top - 6,
            width: box.width + 12,
            height: box.height + 12,
          }}
        >
          <div className="h-full w-full rounded-2xl border-2 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.6)]" />
          <svg
            viewBox="0 0 36 36"
            className="absolute -top-8 left-1/2 h-7 w-7 -translate-x-1/2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
          >
            <path
              d="M18 32L6 16h7V4h10v12h7L18 32z"
              fill="#fbbf24"
              stroke="#18181b"
              strokeWidth="2"
            />
          </svg>
        </div>
      )}
    </div>
  );
};
