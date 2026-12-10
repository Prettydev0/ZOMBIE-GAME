import React from 'react';
import { PetFoodId, PetSpecies } from '../game/types';

interface PetPortraitSvgProps {
  species: PetSpecies;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  className?: string;
}

export const PetPortraitSvg: React.FC<PetPortraitSvgProps> = ({
  species,
  primaryHex,
  secondaryHex,
  accentHex,
  className = 'h-16 w-16',
}) => {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`petBg_${species}`} cx="50%" cy="45%" r="52%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.34" />
          <stop offset="100%" stopColor="#0b1017" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill={`url(#petBg_${species})`} stroke={accentHex} strokeOpacity="0.45" strokeWidth="1.4" />

      {species === 'dog' && (
        <g>
          <path d="M16 20l6 12-10-2zM48 20l-6 12 10-2z" fill={secondaryHex} stroke="#1f2937" strokeWidth="1.2" />
          <ellipse cx="32" cy="34" rx="15" ry="14" fill={primaryHex} />
          <ellipse cx="32" cy="39" rx="10" ry="8" fill={secondaryHex} />
          <circle cx="26" cy="30" r="2.3" fill="#0f172a" />
          <circle cx="38" cy="30" r="2.3" fill="#0f172a" />
          <circle cx="26.6" cy="29.3" r="0.8" fill="#ffffff" />
          <circle cx="38.6" cy="29.3" r="0.8" fill="#ffffff" />
          <ellipse cx="32" cy="37" rx="3.4" ry="2.4" fill="#18181b" />
          <path d="M28 42q4 3 8 0" fill="none" stroke="#18181b" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="21" y="47" width="22" height="4.5" rx="2" fill={accentHex} />
        </g>
      )}

      {species === 'cat' && (
        <g>
          <polygon points="16,28 20,12 29,22" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.2" />
          <polygon points="48,28 44,12 35,22" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.2" />
          <ellipse cx="32" cy="35" rx="14" ry="13" fill={primaryHex} />
          <ellipse cx="32" cy="39" rx="8" ry="6" fill={secondaryHex} />
          <ellipse cx="26" cy="32" rx="2.4" ry="3" fill={accentHex} />
          <ellipse cx="38" cy="32" rx="2.4" ry="3" fill={accentHex} />
          <polygon points="30,37 34,37 32,40" fill="#f472b6" />
          <path d="M12 36h10M12 40h10M42 36h10M42 40h10" stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      )}

      {species === 'rabbit' && (
        <g>
          <ellipse cx="25" cy="18" rx="4.2" ry="12" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.5" />
          <ellipse cx="39" cy="18" rx="4.2" ry="12" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.5" />
          <ellipse cx="32" cy="39" rx="14" ry="12" fill={primaryHex} />
          <circle cx="26" cy="36" r="2.2" fill="#0f172a" />
          <circle cx="38" cy="36" r="2.2" fill="#0f172a" />
          <polygon points="30,40 34,40 32,43" fill="#fb7185" />
          <path d="M27 45q5 3 10 0" fill="none" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="32" cy="51" r="3" fill={accentHex} />
        </g>
      )}

      {(species === 'fox' || species === 'wolf' || species === 'cyber_wolf') && (
        <g>
          <polygon points="15,28 19,11 29,22" fill={primaryHex} />
          <polygon points="49,28 45,11 35,22" fill={primaryHex} />
          <polygon points="17,34 32,20 47,34 38,49 26,49" fill={primaryHex} />
          <polygon points="22,38 32,49 42,38 32,33" fill={secondaryHex} />
          <circle cx="26" cy="32" r="2.5" fill={species === 'cyber_wolf' ? '#38bdf8' : accentHex} />
          <circle cx="38" cy="32" r="2.5" fill={species === 'cyber_wolf' ? '#38bdf8' : accentHex} />
          {species === 'cyber_wolf' && (
            <path d="M22 25h20M28 44h8" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
          )}
          <polygon points="30,44 34,44 32,47" fill="#0f172a" />
        </g>
      )}

      {species === 'lion' && (
        <g>
          <circle cx="32" cy="33" r="19" fill={secondaryHex} />
          <circle cx="32" cy="33" r="13.5" fill={primaryHex} />
          <ellipse cx="32" cy="38" rx="7.5" ry="6" fill="#fde68a" />
          <circle cx="26.5" cy="30.5" r="2.3" fill="#18181b" />
          <circle cx="37.5" cy="30.5" r="2.3" fill="#18181b" />
          <polygon points="29.5,35.5 34.5,35.5 32,38.5" fill="#78350f" />
          <path d="M27 42q5 3 10 0" fill="none" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {(species === 'snake' || species === 'cobra') && (
        <g>
          {species === 'cobra' && (
            <path d="M16 32c0-11 7-17 16-17s16 6 16 17c0 8-6 13-16 13s-16-5-16-13z" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.8" />
          )}
          <path d="M20 48c3-7 21-7 24 0" fill="none" stroke={secondaryHex} strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="32" cy="27" rx="9" ry="7.5" fill={primaryHex} stroke={accentHex} strokeWidth="1.3" />
          <circle cx="28" cy="26" r="2.1" fill={accentHex} />
          <circle cx="36" cy="26" r="2.1" fill={accentHex} />
          <path d="M32 34v7l-2.5 3M32 41l2.5 3" stroke="#fb7185" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      )}

      {(species === 'bear' || species === 'yeti') && (
        <g>
          <circle cx="20" cy="20" r="6" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.6" />
          <circle cx="44" cy="20" r="6" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.6" />
          <ellipse cx="32" cy="35" rx="16" ry="15" fill={primaryHex} />
          <ellipse cx="32" cy="40" rx="9.5" ry="7.5" fill={secondaryHex} />
          <circle cx="25.5" cy="31" r="2.4" fill={species === 'yeti' ? '#38bdf8' : '#0f172a'} />
          <circle cx="38.5" cy="31" r="2.4" fill={species === 'yeti' ? '#38bdf8' : '#0f172a'} />
          <ellipse cx="32" cy="38" rx="3.8" ry="2.6" fill="#18181b" />
          {species === 'yeti' && (
            <path d="M27 44l2-2 3 2 3-2 2 2" stroke="#e0f2fe" strokeWidth="1.6" fill="none" />
          )}
        </g>
      )}

      {species === 'mammoth' && (
        <g>
          <ellipse cx="32" cy="31" rx="16" ry="15" fill={primaryHex} />
          <path d="M28 33c0 8 0 15 5 17" fill="none" stroke={primaryHex} strokeWidth="6" strokeLinecap="round" />
          <path d="M18 35c-5 8-3 15 4 17" fill="none" stroke={secondaryHex} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M46 35c5 8 3 15-4 17" fill="none" stroke={secondaryHex} strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="25" cy="28" r="2.4" fill={accentHex} />
          <circle cx="39" cy="28" r="2.4" fill={accentHex} />
        </g>
      )}

      {species === 'phoenix' && (
        <g>
          <path d="M10 26c6-6 14-5 20 3M54 26c-6-6-14-5-20 3" fill="none" stroke={accentHex} strokeWidth="5" strokeLinecap="round" />
          <path d="M13 33c7-3 13-1 17 4M51 33c-7-3-13-1-17 4" fill="none" stroke={secondaryHex} strokeWidth="4" strokeLinecap="round" />
          <path d="M32 13l4 8-4 4-4-4z" fill="#fde047" />
          <ellipse cx="32" cy="34" rx="10" ry="12" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.6" />
          <circle cx="28" cy="30" r="2.1" fill="#fde047" />
          <circle cx="36" cy="30" r="2.1" fill="#fde047" />
          <polygon points="30,33 34,33 32,38" fill="#fbbf24" />
        </g>
      )}

      {species === 'cerberus' && (
        <g>
          {/* Left & Right Infernal Heads */}
          <circle cx="17" cy="34" r="8.5" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.5" />
          <circle cx="47" cy="34" r="8.5" fill={primaryHex} stroke={secondaryHex} strokeWidth="1.5" />
          <circle cx="15" cy="33" r="1.6" fill="#f97316" />
          <circle cx="49" cy="33" r="1.6" fill="#f97316" />
          {/* Center Alpha Head */}
          <polygon points="22,22 25,11 30,20" fill={secondaryHex} />
          <polygon points="42,22 39,11 34,20" fill={secondaryHex} />
          <ellipse cx="32" cy="32" rx="11.5" ry="12" fill={primaryHex} stroke={accentHex} strokeWidth="1.6" />
          <circle cx="28" cy="29" r="2.2" fill="#fde047" />
          <circle cx="36" cy="29" r="2.2" fill="#fde047" />
          <path d="M27 38l2.5 2.5L32 38l2.5 2.5L37 38" stroke="#fca5a5" strokeWidth="1.6" fill="none" />
        </g>
      )}

      {species === 'ghoul' && (
        <g>
          <path d="M18 49V30a14 14 0 0 1 28 0v19l-5-4-4 4-5-4-5 4-4-4z" fill={primaryHex} stroke={accentHex} strokeWidth="1.6" />
          <ellipse cx="26.5" cy="31" rx="2.6" ry="3.2" fill={accentHex} />
          <ellipse cx="37.5" cy="31" rx="2.6" ry="3.2" fill={accentHex} />
          <path d="M26 40h12" stroke={secondaryHex} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};

export const PetFoodSvg: React.FC<{ foodId: PetFoodId; className?: string }> = ({
  foodId,
  className = 'h-10 w-10',
}) => {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="4" y="4" width="32" height="32" rx="8" fill="#131b26" stroke="#334155" strokeWidth="1.5" />
      {foodId === 'kibble' && (
        <g>
          <path d="M10 27c2 4 18 4 20 0l-2-6H12z" fill="#65a30d" stroke="#bef264" strokeWidth="1.3" />
          <circle cx="16" cy="19" r="2.3" fill="#a16207" />
          <circle cx="21" cy="18" r="2.3" fill="#ca8a04" />
          <circle cx="25" cy="20" r="2.2" fill="#854d0e" />
        </g>
      )}
      {foodId === 'steak' && (
        <g>
          <ellipse cx="20" cy="21" rx="11" ry="7" fill="#c2410c" stroke="#fdba74" strokeWidth="1.4" />
          <circle cx="16" cy="20" r="2.4" fill="#fef3c7" />
          <path d="M22 18l4 5M25 17l3 4" stroke="#fed7aa" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}
      {foodId === 'treat' && (
        <g>
          <rect x="12" y="16" width="16" height="8" rx="3" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1.4" />
          <circle cx="11" cy="16" r="3" fill="#38bdf8" />
          <circle cx="11" cy="24" r="3" fill="#38bdf8" />
          <circle cx="29" cy="16" r="3" fill="#38bdf8" />
          <circle cx="29" cy="24" r="3" fill="#38bdf8" />
        </g>
      )}
      {foodId === 'elixir_feast' && (
        <g>
          <polygon points="20,8 24,16 32,17 26,23 27,31 20,27 13,31 14,23 8,17 16,16" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.4" />
          <circle cx="20" cy="20" r="3.5" fill="#fffbeb" />
        </g>
      )}
    </svg>
  );
};
