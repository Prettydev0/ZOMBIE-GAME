import { ItemRarity, WeaponDef } from './types';

const RARITY_PALETTES: Record<
  ItemRarity,
  { bodyDark: string; bodyMid: string; accent: string; highlight: string; grip: string; glow: string }
> = {
  common: {
    bodyDark: '#272c35',
    bodyMid: '#525b68',
    accent: '#9ca3af',
    highlight: '#d1d5db',
    grip: '#1e2229',
    glow: '#6b7280',
  },
  uncommon: {
    bodyDark: '#143322',
    bodyMid: '#1f5c3a',
    accent: '#4ade80',
    highlight: '#bbf7d0',
    grip: '#1a241e',
    glow: '#22c55e',
  },
  rare: {
    bodyDark: '#0c2742',
    bodyMid: '#164e7a',
    accent: '#38bdf8',
    highlight: '#bae6fd',
    grip: '#122030',
    glow: '#0ea5e9',
  },
  good: {
    bodyDark: '#3f1230',
    bodyMid: '#7c205b',
    accent: '#f472b6',
    highlight: '#fbcfe8',
    grip: '#261322',
    glow: '#ec4899',
  },
  legendary: {
    bodyDark: '#3d2c08',
    bodyMid: '#856011',
    accent: '#facc15',
    highlight: '#fef08a',
    grip: '#261d0a',
    glow: '#eab308',
  },
  mythical: {
    bodyDark: '#3d1014',
    bodyMid: '#8a1e24',
    accent: '#f87171',
    highlight: '#fecaca',
    grip: '#241114',
    glow: '#ef4444',
  },
  cosmic: {
    bodyDark: '#241042',
    bodyMid: '#5b21b6',
    accent: '#c084fc',
    highlight: '#e9d5ff',
    grip: '#180d29',
    glow: '#a855f7',
  },
  masters: {
    bodyDark: '#422d04',
    bodyMid: '#b47808',
    accent: '#fde047',
    highlight: '#fffbeb',
    grip: '#2b1e06',
    glow: '#f59e0b',
  },
};

const weaponSvgCache = new Map<string, string>();

function buildWeaponSvgMarkup(w: WeaponDef): string {
  const pal = RARITY_PALETTES[w.rarity] ?? RARITY_PALETTES.common;
  const accent = w.colorHex || pal.accent;
  const id = w.id;
  const uid = id.replace(/[^a-zA-Z0-9_-]/g, '_');

  const commonDefs = `
    <defs>
      <radialGradient id="bg_${uid}" cx="50%" cy="50%" r="54%">
        <stop offset="0%" stop-color="${pal.glow}" stop-opacity="0.28" />
        <stop offset="70%" stop-color="${pal.bodyDark}" stop-opacity="0.16" />
        <stop offset="100%" stop-color="#0a0e14" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="metal_${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${pal.highlight}" />
        <stop offset="45%" stop-color="${pal.bodyMid}" />
        <stop offset="100%" stop-color="${pal.bodyDark}" />
      </linearGradient>
      <linearGradient id="steel_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#e2e8f0" />
        <stop offset="50%" stop-color="#64748b" />
        <stop offset="100%" stop-color="#1e293b" />
      </linearGradient>
      <linearGradient id="core_${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${accent}" />
        <stop offset="50%" stop-color="${pal.highlight}" />
        <stop offset="100%" stop-color="${accent}" />
      </linearGradient>
    </defs>
    <rect x="8" y="8" width="224" height="84" rx="12" fill="url(#bg_${uid})" />
    <line x1="20" y1="84" x2="220" y2="84" stroke="${accent}" stroke-opacity="0.25" stroke-width="1.2" />
  `;

  let body = '';

  if (w.category === 'tool' || w.isPickaxe) {
    body = `
      <g transform="translate(120,50) rotate(-18) translate(-120,-50)">
        <!-- Handle -->
        <rect x="44" y="46" width="142" height="9" rx="4" fill="#78350f" stroke="#d97706" stroke-width="1.5" />
        <rect x="52" y="47" width="38" height="7" rx="2" fill="#1e293b" />
        <path d="M58 47v7M66 47v7M74 47v7M82 47v7" stroke="#38bdf8" stroke-width="1.4" />
        <!-- Crystal collar -->
        <rect x="164" y="42" width="16" height="17" rx="3" fill="url(#steel_${uid})" stroke="#7dd3fc" stroke-width="1.5" />
        <!-- Dual Crystal Pickaxe Head -->
        <path d="M168 44 Q182 18 198 14 Q186 32 178 46 Z" fill="url(#core_${uid})" stroke="#e0f2fe" stroke-width="1.5" />
        <path d="M168 57 Q182 82 198 86 Q186 68 178 55 Z" fill="url(#core_${uid})" stroke="#e0f2fe" stroke-width="1.5" />
        <circle cx="172" cy="50.5" r="4" fill="#e0f2fe" />
      </g>
    `;
  } else if (w.category === 'pistol') {
    if (id === 'rusty_revolver' || id === 'goldstrike_rev') {
      body = `
        <!-- Revolver Grip -->
        <path d="M74 56 L62 84 L82 86 L92 58 Z" fill="#5c361a" stroke="#1e293b" stroke-width="1.5" />
        <!-- Frame & Cylinder -->
        <rect x="82" y="38" width="58" height="22" rx="4" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.4" />
        <rect x="103" y="40" width="24" height="18" rx="3" fill="url(#steel_${uid})" stroke="${accent}" stroke-width="1.3" />
        <line x1="104" y1="45" x2="126" y2="45" stroke="#0f172a" stroke-width="1.2" />
        <line x1="104" y1="53" x2="126" y2="53" stroke="#0f172a" stroke-width="1.2" />
        <!-- Heavy Barrel & Rib -->
        <rect x="138" y="38" width="54" height="11" rx="2" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.4" />
        <rect x="142" y="34" width="46" height="4" rx="1" fill="url(#core_${uid})" />
        <polygon points="185,34 191,34 189,29 186,29" fill="${pal.highlight}" />
        <!-- Hammer & Trigger Guard -->
        <path d="M76 40 L84 34 L86 41 Z" fill="${pal.highlight}" />
        <path d="M90 60 Q98 72 108 60" fill="none" stroke="${pal.highlight}" stroke-width="2" />
        <path d="M97 60 L95 66" stroke="${accent}" stroke-width="2" stroke-linecap="round" />
      `;
    } else {
      const hasSuppressor = id === 'emerald_silenced' || id === 'sakura_pistol';
      body = `
        <!-- Grip & Mag base -->
        <path d="M72 52 L64 82 L84 84 L92 52 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.3" />
        <rect x="62" y="81" width="22" height="5" rx="1.5" fill="url(#core_${uid})" />
        <!-- Lower Frame & Rail -->
        <rect x="74" y="44" width="78" height="12" rx="2.5" fill="${pal.bodyDark}" stroke="${pal.highlight}" stroke-width="1" />
        <rect x="122" y="54" width="26" height="4" rx="1" fill="url(#steel_${uid})" />
        <!-- Slide -->
        <rect x="70" y="31" width="84" height="15" rx="2.5" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.3" />
        <rect x="86" y="34" width="44" height="4" rx="1" fill="url(#core_${uid})" opacity="0.85" />
        <!-- Serrations -->
        <path d="M76 34v9M80 34v9M84 34v9" stroke="#0f172a" stroke-width="1.4" />
        <!-- Sight / Mini Reflex -->
        ${hasSuppressor
          ? `<rect x="88" y="25" width="16" height="6" rx="1.5" fill="#1e293b" stroke="${accent}" stroke-width="1.2" />
             <circle cx="96" cy="28" r="1.5" fill="${pal.highlight}" />
             <rect x="154" y="33" width="46" height="11" rx="3" fill="url(#steel_${uid})" stroke="${accent}" stroke-width="1.3" />
             <line x1="164" y1="33" x2="164" y2="44" stroke="#0f172a" stroke-width="1.3" />
             <line x1="188" y1="33" x2="188" y2="44" stroke="#0f172a" stroke-width="1.3" />`
          : `<polygon points="146,31 151,31 150,27 147,27" fill="${accent}" />
             <rect x="154" y="35" width="12" height="7" rx="1" fill="url(#steel_${uid})" />`}
        <!-- Trigger guard -->
        <path d="M94 56 Q104 68 114 56" fill="none" stroke="${pal.highlight}" stroke-width="2" />
        <path d="M103 55 L100 62" stroke="${accent}" stroke-width="2" stroke-linecap="round" />
      `;
    }
  } else if (w.category === 'smg') {
    const isDrum = id === 'golden_tommy';
    const isVector = id === 'bluejay_vector' || id === 'rose_vector' || id === 'void_smg';
    body = `
      <!-- Folding / Compact Stock -->
      <path d="M36 42 L66 39 L66 51 L40 58 Z" fill="${pal.grip}" stroke="${pal.highlight}" stroke-width="1.2" />
      <!-- Receiver -->
      <rect x="64" y="34" width="96" height="20" rx="3" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.4" />
      <rect x="74" y="38" width="76" height="5" rx="1.5" fill="url(#core_${uid})" />
      <!-- Grip -->
      <path d="M74 54 L66 78 L80 80 L88 54 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.2" />
      <!-- Magazine -->
      ${isDrum
        ? `<circle cx="118" cy="68" r="16" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.8" />
           <circle cx="118" cy="68" r="6" fill="url(#core_${uid})" />`
        : `<path d="M112 54 L106 86 L120 88 L126 54 Z" fill="url(#steel_${uid})" stroke="${accent}" stroke-width="1.3" />`}
      <!-- Angled Foregrip if Vector -->
      ${isVector ? `<path d="M138 54 L144 72 L154 72 L150 54 Z" fill="${pal.bodyDark}" stroke="${accent}" stroke-width="1.2" />` : ''}
      <!-- Barrel & Shroud -->
      <rect x="160" y="38" width="38" height="10" rx="2" fill="url(#steel_${uid})" stroke="#0f172a" stroke-width="1.2" />
      <rect x="196" y="39" width="12" height="8" rx="1.5" fill="url(#core_${uid})" />
      <!-- Holo Sight -->
      <rect x="94" y="24" width="26" height="10" rx="2" fill="#0f172a" stroke="${accent}" stroke-width="1.4" />
      <circle cx="107" cy="29" r="2.2" fill="${pal.highlight}" />
    `;
  } else if (w.category === 'shotgun') {
    const isHeavy = id === 'pink_hydra' || id === 'crown_obliterator' || id === 'bloodmoon_shotgun';
    body = `
      <!-- Stock -->
      <path d="M26 46 L68 41 L74 55 L32 68 Z" fill="#3a2518" stroke="${accent}" stroke-width="1.3" />
      <rect x="24" y="45" width="7" height="24" rx="2" fill="#18181b" />
      <!-- Receiver -->
      <rect x="68" y="38" width="66" height="18" rx="3" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.4" />
      <rect x="82" y="42" width="36" height="5" rx="1.5" fill="url(#core_${uid})" />
      <!-- Barrel + Under-tube -->
      <rect x="134" y="38" width="78" height="8" rx="1.5" fill="url(#steel_${uid})" stroke="#0f172a" stroke-width="1.2" />
      <rect x="134" y="47" width="66" height="7" rx="1.5" fill="${pal.bodyDark}" stroke="${pal.highlight}" stroke-width="1" />
      <!-- Pump Forend / Drum -->
      ${isHeavy
        ? `<circle cx="108" cy="64" r="13" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.6" />
           <rect x="142" y="48" width="34" height="11" rx="2.5" fill="url(#core_${uid})" />`
        : `<rect x="140" y="47" width="38" height="10" rx="2" fill="${pal.grip}" stroke="${accent}" stroke-width="1.3" />
           <path d="M146 48v8M152 48v8M158 48v8M164 48v8" stroke="${pal.highlight}" stroke-width="1.2" />`}
      <!-- Sight -->
      <polygon points="204,38 210,38 208,33 205,33" fill="${accent}" />
      <path d="M84 56 Q92 67 100 56" fill="none" stroke="${pal.highlight}" stroke-width="1.8" />
    `;
  } else if (w.category === 'rifle') {
    const isBullpup = id === 'sunburst_aug';
    const isAK = id === 'crimson_ak';
    const isDrum = id === 'sten_drum';
    const isEnergy = id === 'crystal_rifle' || id === 'nebula_pulse' || id === 'aurelian_rifle';
    body = `
      <!-- Stock -->
      ${isBullpup
        ? `<path d="M36 37 L92 37 L92 57 L40 62 Z" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.4" />`
        : `<path d="M24 38 L70 39 L70 53 L28 60 Z" fill="${isAK ? '#7c3d1e' : pal.grip}" stroke="${pal.highlight}" stroke-width="1.2" />
           <rect x="22" y="37" width="7" height="23" rx="2" fill="#0f172a" />`}
      <!-- Main Receiver -->
      <rect x="68" y="36" width="96" height="19" rx="3" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.4" />
      <rect x="78" y="33" width="80" height="4" rx="1" fill="url(#steel_${uid})" />
      ${isEnergy
        ? `<rect x="92" y="41" width="52" height="6" rx="2" fill="url(#core_${uid})" />`
        : `<rect x="86" y="42" width="44" height="4" rx="1" fill="url(#core_${uid})" opacity="0.85" />`}
      <!-- Handguard / Barrel -->
      <rect x="164" y="38" width="48" height="9" rx="1.5" fill="url(#steel_${uid})" stroke="#0f172a" stroke-width="1.2" />
      <rect x="150" y="37" width="38" height="15" rx="2.5" fill="${pal.bodyDark}" stroke="${accent}" stroke-width="1.2" />
      <rect x="210" y="39" width="12" height="7" rx="1" fill="url(#core_${uid})" />
      <!-- Pistol Grip -->
      <path d="M84 55 L76 78 L89 80 L96 55 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.2" />
      <!-- Magazine -->
      ${isDrum
        ? `<circle cx="118" cy="68" r="15" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.6" />
           <circle cx="118" cy="68" r="5" fill="url(#core_${uid})" />`
        : isBullpup
        ? `<path d="M56 58 L50 82 L64 82 L68 58 Z" fill="url(#steel_${uid})" stroke="${accent}" stroke-width="1.3" />`
        : `<path d="M114 55 Q116 74 128 84 L141 80 Q130 68 128 55 Z" fill="url(#steel_${uid})" stroke="${accent}" stroke-width="1.3" />`}
      <!-- Optic / Scope -->
      <rect x="96" y="23" width="34" height="10" rx="2.5" fill="#0f172a" stroke="${accent}" stroke-width="1.5" />
      <circle cx="126" cy="28" r="3" fill="${pal.highlight}" />
    `;
  } else if (w.category === 'sniper') {
    const isRail = id === 'astral_rail' || id === 'sovereign_rail';
    body = `
      <!-- Precision Stock -->
      <path d="M18 42 L70 39 L70 55 L22 62 Z" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.3" />
      <rect x="28" y="45" width="22" height="7" rx="2" fill="#0a0e14" stroke="${pal.highlight}" stroke-width="1" />
      <!-- Receiver -->
      <rect x="68" y="38" width="70" height="17" rx="2.5" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.4" />
      <!-- Long Barrel or Twin Railgun Coils -->
      ${isRail
        ? `<rect x="138" y="36" width="84" height="6" rx="1.5" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.3" />
           <rect x="138" y="47" width="84" height="6" rx="1.5" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.3" />
           <rect x="140" y="42.5" width="78" height="4" rx="1" fill="url(#core_${uid})" />`
        : `<rect x="138" y="41" width="82" height="7" rx="1.5" fill="url(#steel_${uid})" stroke="#0f172a" stroke-width="1.2" />
           <rect x="216" y="39" width="10" height="11" rx="1.5" fill="url(#core_${uid})" />`}
      <!-- Grip & Mag -->
      <path d="M78 55 L70 77 L82 79 L89 55 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.2" />
      <rect x="102" y="55" width="18" height="18" rx="2" fill="url(#steel_${uid})" stroke="${accent}" stroke-width="1.2" />
      <!-- Bipod -->
      <path d="M164 53 L152 78 M168 53 L180 78" stroke="${pal.highlight}" stroke-width="2.4" stroke-linecap="round" />
      <!-- Large Long-Range Optic -->
      <rect x="86" y="21" width="48" height="11" rx="3" fill="#0f172a" stroke="${accent}" stroke-width="1.6" />
      <rect x="78" y="20" width="12" height="13" rx="2" fill="url(#steel_${uid})" />
      <rect x="128" y="19" width="14" height="15" rx="2" fill="url(#steel_${uid})" />
      <circle cx="139" cy="26.5" r="3.5" fill="${pal.highlight}" />
    `;
  } else if (w.category === 'heavy') {
    const isGatling = id === 'starfall_minigun' || id === 'imperial_gatling';
    if (isGatling) {
      body = `
        <!-- Top Carry Handle -->
        <path d="M62 28 L128 28 L136 38 L54 38 Z" fill="none" stroke="${accent}" stroke-width="3.2" stroke-linejoin="round" />
        <!-- Drum Ammo Pod -->
        <circle cx="96" cy="70" r="18" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="2" />
        <circle cx="96" cy="70" r="7" fill="url(#core_${uid})" />
        <!-- Rotary Motor Housing -->
        <rect x="46" y="36" width="84" height="26" rx="5" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.5" />
        <rect x="54" y="43" width="66" height="8" rx="2" fill="url(#core_${uid})" />
        <!-- 6-Barrel Cluster -->
        <rect x="130" y="38" width="86" height="5" rx="1.5" fill="url(#steel_${uid})" stroke="#0f172a" stroke-width="1" />
        <rect x="130" y="45" width="88" height="5" rx="1.5" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1" />
        <rect x="130" y="52" width="86" height="5" rx="1.5" fill="url(#steel_${uid})" stroke="#0f172a" stroke-width="1" />
        <!-- Barrel Clamps -->
        <rect x="162" y="36" width="8" height="23" rx="2" fill="${accent}" />
        <rect x="196" y="36" width="8" height="23" rx="2" fill="${accent}" />
      `;
    } else {
      body = `
        <!-- Heavy LMG Stock -->
        <path d="M22 40 L68 38 L68 56 L26 62 Z" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.3" />
        <!-- LMG Receiver & Box Mag -->
        <rect x="66" y="34" width="94" height="24" rx="3.5" fill="url(#metal_${uid})" stroke="#0f172a" stroke-width="1.5" />
        <rect x="98" y="58" width="32" height="24" rx="3" fill="${pal.bodyDark}" stroke="${accent}" stroke-width="1.6" />
        <rect x="104" y="64" width="20" height="6" rx="1" fill="url(#core_${uid})" />
        <!-- Barrel & Gas Block -->
        <rect x="160" y="39" width="58" height="10" rx="2" fill="url(#steel_${uid})" stroke="#0f172a" stroke-width="1.3" />
        <rect x="158" y="50" width="40" height="6" rx="1.5" fill="url(#core_${uid})" />
        <!-- Grip & Bipod -->
        <path d="M74 58 L67 79 L80 81 L86 58 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.2" />
        <path d="M182 54 L172 78 M186 54 L196 78" stroke="${pal.highlight}" stroke-width="2.2" stroke-linecap="round" />
        <!-- Top Rail Sight -->
        <rect x="88" y="24" width="28" height="10" rx="2" fill="#0f172a" stroke="${accent}" stroke-width="1.4" />
      `;
    }
  } else {
    // Launcher
    const isDrum = id === 'inferno_launcher';
    body = `
      <!-- Rear Shoulder Stock -->
      <path d="M22 39 L64 38 L64 56 L26 62 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.4" />
      <!-- Heavy Tube / Receiver -->
      <rect x="60" y="31" width="128" height="28" rx="5" fill="url(#metal_${uid})" stroke="${accent}" stroke-width="1.6" />
      ${isDrum
        ? `<circle cx="112" cy="54" r="19" fill="${pal.bodyDark}" stroke="${accent}" stroke-width="2" />
           <circle cx="112" cy="54" r="7" fill="url(#core_${uid})" />`
        : `<rect x="76" y="38" width="96" height="13" rx="3" fill="url(#core_${uid})" />`}
      <!-- Flared Cannon Muzzle -->
      <polygon points="186,28 214,24 214,66 186,62" fill="url(#steel_${uid})" stroke="${accent}" stroke-width="1.8" />
      <ellipse cx="212" cy="45" rx="4" ry="16" fill="${pal.highlight}" fill-opacity="0.7" />
      <!-- Grips -->
      <path d="M74 59 L66 82 L80 84 L86 59 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.3" />
      <path d="M148 59 L144 79 L156 79 L160 59 Z" fill="${pal.grip}" stroke="${accent}" stroke-width="1.3" />
      <!-- Launcher Optic -->
      <rect x="92" y="19" width="30" height="11" rx="2.5" fill="#0f172a" stroke="${accent}" stroke-width="1.5" />
      <circle cx="116" cy="24.5" r="3" fill="${pal.highlight}" />
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100" width="240" height="100">${commonDefs}${body}</svg>`;
}

export function getWeaponSvgDataUri(weapon: WeaponDef): string {
  const key = `${weapon.id}:${weapon.rarity}:${weapon.colorHex}`;
  const cached = weaponSvgCache.get(key);
  if (cached) return cached;
  const svg = buildWeaponSvgMarkup(weapon);
  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  weaponSvgCache.set(key, uri);
  return uri;
}

export function resolveWeaponThumb(
  weapon: WeaponDef,
  _extractedSprites: string[],
): { src: string | null; isGeneratedSheetFallback: boolean } {
  return {
    src: getWeaponSvgDataUri(weapon),
    isGeneratedSheetFallback: false,
  };
}
