import React from 'react';
import { Check, Package, Sparkles } from 'lucide-react';
import { RARITY_META, WEAPONS } from '../game/catalog';
import { LoadedSpriteBank } from '../game/spriteAssets';
import { RareWeaponDiscoveryInfo } from '../game/types';
import { resolveWeaponThumb } from '../game/weaponImages';

interface RareWeaponModalProps {
  discovery: RareWeaponDiscoveryInfo | null;
  sprites: LoadedSpriteBank;
  onDecision: (equipNow: boolean) => void;
}

export const RareWeaponModal: React.FC<RareWeaponModalProps> = ({
  discovery,
  sprites,
  onDecision,
}) => {
  if (!discovery) return null;

  const rarity = RARITY_META[discovery.rarity] ?? RARITY_META.rare;
  const weaponDef = WEAPONS[discovery.weaponId] ?? WEAPONS.valkyrie_carbine;
  const thumb = resolveWeaponThumb(weaponDef, sprites.weapons);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 select-none">
      <div
        className="w-full max-w-md rounded-2xl border-2 bg-[#12161d] p-5 shadow-2xl"
        style={{ borderColor: rarity.border }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-black uppercase tracking-widest"
            style={{ color: rarity.color, backgroundColor: rarity.bg }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{rarity.label} Military Cache Unlocked</span>
          </span>
        </div>

        <h2 className="mt-2.5 text-xl font-black text-zinc-100">{discovery.name}</h2>

        <div
          className="my-3 flex h-32 items-center justify-center rounded-xl border border-white/10 p-3"
          style={{ backgroundColor: rarity.bg }}
        >
          {thumb.src ? (
            <img
              src={thumb.src}
              alt={discovery.name}
              referrerPolicy="no-referrer"
              className={`max-h-full max-w-full object-contain ${
                thumb.isGeneratedSheetFallback ? 'rounded mix-blend-lighten' : ''
              }`}
            />
          ) : null}
        </div>

        <p className="text-xs leading-relaxed text-zinc-300">{discovery.description}</p>

        <div className="mt-3.5 grid grid-cols-4 gap-2 text-center text-xs">
          <div className="rounded-lg border border-[#2a3340] bg-[#171c24] p-2">
            <div className="text-[9px] uppercase text-zinc-400">Damage</div>
            <div className="font-black tabular-nums text-amber-300">{discovery.damage}</div>
          </div>
          <div className="rounded-lg border border-[#2a3340] bg-[#171c24] p-2">
            <div className="text-[9px] uppercase text-zinc-400">Rate</div>
            <div className="font-black tabular-nums text-sky-300">{discovery.fireRate}/s</div>
          </div>
          <div className="rounded-lg border border-[#2a3340] bg-[#171c24] p-2">
            <div className="text-[9px] uppercase text-zinc-400">Mag</div>
            <div className="font-black tabular-nums text-zinc-100">{discovery.magSize}</div>
          </div>
          <div className="rounded-lg border border-[#2a3340] bg-[#171c24] p-2">
            <div className="text-[9px] uppercase text-zinc-400">Range</div>
            <div className="font-black tabular-nums text-emerald-300">{discovery.range}m</div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onDecision(true)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-950 hover:bg-sky-300 active:scale-95"
          >
            <Check className="h-4 w-4" />
            <span>Equip Now</span>
          </button>
          <button
            type="button"
            onClick={() => onDecision(false)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#34404e] bg-[#181e27] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 hover:border-amber-400 active:scale-95"
          >
            <Package className="h-4 w-4" />
            <span>Store in Backpack</span>
          </button>
        </div>
      </div>
    </div>
  );
};
