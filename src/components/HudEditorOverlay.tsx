import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Bomb,
  Check,
  Crosshair,
  Flame,
  Hand,
  HeartPulse,
  Move,
  RefreshCw,
  Repeat,
  RotateCcw,
  Sparkles,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  CustomHudLayout,
  HUD_CONTROL_META,
  createDefaultHudLayout,
  detectLayoutOverlaps,
  sanitizeHudLayout,
} from '../game/settings';
import { HudControlId } from '../game/types';

interface HudEditorOverlayProps {
  visible: boolean;
  initialLayout: CustomHudLayout;
  onSave: (next: CustomHudLayout) => void;
  onCancel: () => void;
}

const CONTROL_ICONS: Record<HudControlId, React.ReactNode> = {
  joystick: <Move className="h-5 w-5" />,
  fire: <Crosshair className="h-6 w-6" />,
  aim: <Crosshair className="h-4 w-4" />,
  reload: <RefreshCw className="h-4 w-4" />,
  jump: <ArrowUp className="h-4 w-4" />,
  sprint: <Zap className="h-4 w-4" />,
  switch_weapon: <Repeat className="h-4 w-4" />,
  torch: <Flame className="h-4 w-4" />,
  medkit: <HeartPulse className="h-4 w-4" />,
  adrenaline: <Sparkles className="h-4 w-4" />,
  interact: <Hand className="h-4 w-4" />,
  dash: <Wind className="h-4 w-4" />,
  throwable: <Bomb className="h-4 w-4" />,
};

export const HudEditorOverlay: React.FC<HudEditorOverlayProps> = ({
  visible,
  initialLayout,
  onSave,
  onCancel,
}) => {
  const [draft, setDraft] = useState<CustomHudLayout>(() => sanitizeHudLayout(initialLayout));
  const [selected, setSelected] = useState<HudControlId>('fire');
  const dragState = useRef<{
    id: HudControlId | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ id: null, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (visible) {
      setDraft(sanitizeHudLayout(initialLayout));
    }
  }, [visible, initialLayout]);

  const overlaps = useMemo(() => detectLayoutOverlaps(draft), [draft]);
  const overlappingIds = useMemo(() => {
    const s = new Set<HudControlId>();
    overlaps.forEach(([a, b]) => {
      s.add(a);
      s.add(b);
    });
    return s;
  }, [overlaps]);

  if (!visible) return null;

  const selectedMeta = HUD_CONTROL_META.find((m) => m.id === selected)!;
  const selectedSlot = draft[selected];

  const handlePointerDown = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(id);
    dragState.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origX: draft[id].xPct,
      origY: draft[id].yPct,
    };
  };

  const handlePointerMove = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current.id !== id) return;
    const vw = window.innerWidth || 960;
    const vh = window.innerHeight || 540;
    const dxPct = ((e.clientX - dragState.current.startX) / vw) * 100;
    const dyPct = ((e.clientY - dragState.current.startY) / vh) * 100;
    setDraft((prev) =>
      sanitizeHudLayout({
        ...prev,
        [id]: {
          ...prev[id],
          xPct: dragState.current.origX + dxPct,
          yPct: dragState.current.origY + dyPct,
        },
      }),
    );
  };

  const handlePointerUp = (id: HudControlId) => {
    if (dragState.current.id === id) {
      dragState.current.id = null;
    }
  };

  const updateSelectedProp = (prop: 'scale' | 'opacity', val: number) => {
    setDraft((prev) =>
      sanitizeHudLayout({
        ...prev,
        [selected]: {
          ...prev[selected],
          [prop]: val,
        },
      }),
    );
  };

  return (
    <div className="fixed inset-0 z-50 select-none bg-[#0a0d12]/80">
      {/* Subtle layout placement grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, #38bdf8 1px, transparent 1px), linear-gradient(to bottom, #38bdf8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Toolbar */}
      <div className="relative z-20 mx-auto mt-[max(0.5rem,env(safe-area-inset-top))] flex max-w-4xl flex-wrap items-center justify-between gap-2 rounded-xl border border-[#34404e] bg-[#12161d] px-3 py-2 shadow-2xl">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-amber-400">
              Custom HUD Layout Editor
            </div>
            <div className="text-[10px] text-zinc-400">
              Drag controls directly · Selected: <strong className="text-zinc-200">{selectedMeta.label}</strong>
            </div>
          </div>

          {overlaps.length > 0 && (
            <div className="flex items-center gap-1 rounded border border-red-500/70 bg-red-950/70 px-2 py-1 text-[10px] font-bold text-red-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{overlaps.length} overlap warning{overlaps.length > 1 ? 's' : ''}</span>
            </div>
          )}
        </div>

        {/* Scale & Opacity Controls for Selected Item */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-300">
          <label className="flex items-center gap-1.5">
            <span>Scale</span>
            <input
              type="range"
              min={0.75}
              max={1.45}
              step={0.05}
              value={selectedSlot.scale}
              onChange={(e) => updateSelectedProp('scale', parseFloat(e.target.value))}
              className="w-20 accent-amber-500"
            />
            <span className="w-9 text-right font-mono tabular-nums text-amber-300">
              {selectedSlot.scale.toFixed(2)}x
            </span>
          </label>
          <label className="flex items-center gap-1.5">
            <span>Opacity</span>
            <input
              type="range"
              min={0.35}
              max={1}
              step={0.05}
              value={selectedSlot.opacity}
              onChange={(e) => updateSelectedProp('opacity', parseFloat(e.target.value))}
              className="w-20 accent-sky-400"
            />
            <span className="w-9 text-right font-mono tabular-nums text-sky-300">
              {Math.round(selectedSlot.opacity * 100)}%
            </span>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDraft(createDefaultHudLayout())}
            className="flex items-center gap-1 rounded-lg border border-[#34404e] bg-[#181e27] px-2.5 py-1.5 text-[11px] font-bold text-zinc-200 hover:border-sky-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Default Layout</span>
          </button>
          <button
            type="button"
            onClick={() => setDraft(sanitizeHudLayout(initialLayout))}
            className="rounded-lg border border-[#34404e] bg-[#181e27] px-2.5 py-1.5 text-[11px] font-bold text-zinc-300 hover:border-zinc-400"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-1 rounded-lg border border-[#34404e] bg-[#1b1f26] px-2.5 py-1.5 text-[11px] font-bold text-zinc-300 hover:border-red-400"
          >
            <X className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(sanitizeHudLayout(draft))}
            className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black uppercase text-zinc-950 hover:bg-amber-400"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Save Layout</span>
          </button>
        </div>
      </div>

      {/* Draggable HUD Elements */}
      {HUD_CONTROL_META.map((meta) => {
        const slot = draft[meta.id];
        const isSel = selected === meta.id;
        const isWarn = overlappingIds.has(meta.id);
        const sizePx = meta.baseSize;
        const widthPx = meta.id === 'interact' ? 88 : sizePx;
        const heightPx = meta.id === 'interact' ? 42 : sizePx;

        return (
          <div
            key={meta.id}
            onPointerDown={(e) => handlePointerDown(meta.id, e)}
            onPointerMove={(e) => handlePointerMove(meta.id, e)}
            onPointerUp={() => handlePointerUp(meta.id)}
            onPointerCancel={() => handlePointerUp(meta.id)}
            style={{
              left: `${slot.xPct}%`,
              top: `${slot.yPct}%`,
              width: widthPx,
              height: heightPx,
              opacity: slot.opacity,
              transform: `translate(-50%, -50%) scale(${slot.scale})`,
              touchAction: 'none',
            }}
            className={`absolute z-10 flex cursor-grab flex-col items-center justify-center border-2 shadow-xl active:cursor-grabbing ${
              meta.id === 'joystick' || meta.id === 'fire' ? 'rounded-full' : 'rounded-xl'
            } ${
              isWarn
                ? 'border-red-500 bg-red-950/80 text-red-200'
                : isSel
                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                : 'border-[#3b4757] bg-[#141920]/90 text-zinc-200'
            }`}
          >
            {CONTROL_ICONS[meta.id]}
            <span className="mt-0.5 text-[8px] font-black uppercase tracking-tight">
              {meta.shortLabel}
            </span>
          </div>
        );
      })}
    </div>
  );
};
