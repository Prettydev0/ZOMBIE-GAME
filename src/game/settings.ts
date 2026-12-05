import { GraphicsQuality } from './types';

export type GraphicsPreset = GraphicsQuality | 'custom';
export type FpsLimitOption = 0 | 30 | 45 | 60;
export type FpsMode = 'battery' | 'balanced' | 'high';
export type TextSizeOption = 'small' | 'normal' | 'large';
export type DetailLevelOption = 'low' | 'medium' | 'high';

export interface GraphicsDetailSettings {
  resolutionScale: number; // 0.6..1.25 DPR factor
  shadows: boolean;
  shadowResolution: 512 | 1024 | 2048;
  textureDetail: DetailLevelOption; // controls anisotropy 1 / 4 / 8
  particleDensity: number; // 0.3..1.25
  foliageDensity: DetailLevelOption; // controls tree/rock count in worldBuilder
  fogAtmosphere: boolean;
  bloom: boolean; // hardware WebGL EffectComposer bloom
  antiAliasing: boolean; // requires context rebuild/reload to apply on WebGLRenderer
}

export interface GraphicsPresetInfo extends GraphicsDetailSettings {
  label: string;
  summary: string;
}

export interface ControlsSettings {
  aimSensitivity: number; // 0.5..2.0
  cameraSensitivity: number; // 0.5..2.0
  adsSensitivity: number; // 0.4..1.5
  joystickSensitivity: number; // 0.5..2.0
  aimAcceleration: boolean;
  touchControlsEnabled: boolean;
  aimAssist: boolean;
  vibration: boolean;
  invertCamera: boolean;
}

export interface PerformanceSettings {
  fpsLimit: FpsLimitOption;
  fpsMode: FpsMode;
  showFps: boolean;
}

export interface GameplaySettings {
  cameraShake: boolean;
  damageNumbers: boolean;
  combatHitIndicators: boolean;
  showMinimap: boolean;
  tutorialGuidance: boolean;
  directionArrows: boolean;
  worldEventNotifications: boolean;
  autoPickupLoot: boolean;
}

export interface AccessibilitySettings {
  hudScale: number; // 0.85..1.25
  uiOpacity: number; // 0.6..1.0
  textSize: TextSizeOption;
  highContrast: boolean;
}

export interface GameSettings {
  controls: ControlsSettings;
  graphicsPreset: GraphicsPreset;
  graphicsDetail: GraphicsDetailSettings;
  performance: PerformanceSettings;
  gameplay: GameplaySettings;
  accessibility: AccessibilitySettings;
}

export type HudControlId =
  | 'joystick'
  | 'fire'
  | 'interact'
  | 'jump'
  | 'reload'
  | 'aim'
  | 'sprint'
  | 'switch_weapon'
  | 'torch'
  | 'medkit'
  | 'adrenaline'
  | 'dash'
  | 'throwable';

export interface HudControlConfig {
  xPct: number; // 5..95 center X %
  yPct: number; // 18..93 center Y %
  scale: number; // 0.7..1.45
  opacity: number; // 0.35..1.0
}

export type CustomHudLayout = Record<HudControlId, HudControlConfig>;

export interface HudControlMetaItem {
  id: HudControlId;
  label: string;
  shortLabel: string;
  baseSize: number;
}

export const HUD_CONTROL_META: HudControlMetaItem[] = [
  { id: 'joystick', label: 'Movement Joystick', shortLabel: 'Move', baseSize: 88 },
  { id: 'fire', label: 'Fire / Attack', shortLabel: 'Fire', baseSize: 78 },
  { id: 'interact', label: 'Interact / Action', shortLabel: 'Use', baseSize: 54 },
  { id: 'jump', label: 'Jump', shortLabel: 'Jump', baseSize: 46 },
  { id: 'reload', label: 'Reload', shortLabel: 'Reload', baseSize: 46 },
  { id: 'aim', label: 'Aim Down Sight', shortLabel: 'Aim', baseSize: 46 },
  { id: 'sprint', label: 'Sprint', shortLabel: 'Sprint', baseSize: 46 },
  { id: 'switch_weapon', label: 'Switch Weapon', shortLabel: 'Swap', baseSize: 46 },
  { id: 'torch', label: 'Flashlight / Torch', shortLabel: 'Torch', baseSize: 46 },
  { id: 'medkit', label: 'Medkit Heal', shortLabel: 'Heal', baseSize: 46 },
  { id: 'adrenaline', label: 'Adrenaline Shot', shortLabel: 'Boost', baseSize: 46 },
  { id: 'dash', label: 'Dodge Dash', shortLabel: 'Dash', baseSize: 46 },
  { id: 'throwable', label: 'Throw Gadget', shortLabel: 'Frag', baseSize: 46 },
];

const HUD_CONTROL_SIZE_BY_ID: Record<HudControlId, number> = HUD_CONTROL_META.reduce(
  (acc, item) => {
    acc[item.id] = item.baseSize;
    return acc;
  },
  {} as Record<HudControlId, number>,
);

export const GRAPHICS_PRESET_DETAILS: Record<GraphicsQuality, GraphicsPresetInfo> = {
  low: {
    label: 'Low',
    summary: 'Max battery & smoothest 60 FPS on compact phones.',
    resolutionScale: 0.75,
    shadows: false,
    shadowResolution: 512,
    textureDetail: 'low',
    particleDensity: 0.4,
    foliageDensity: 'low',
    fogAtmosphere: true,
    bloom: false,
    antiAliasing: false,
  },
  medium: {
    label: 'Medium',
    summary: 'Balanced 3D shadows, sharp materials & stable FPS.',
    resolutionScale: 0.9,
    shadows: true,
    shadowResolution: 1024,
    textureDetail: 'medium',
    particleDensity: 0.75,
    foliageDensity: 'medium',
    fogAtmosphere: true,
    bloom: false,
    antiAliasing: true,
  },
  high: {
    label: 'High',
    summary: 'Crisp PBR shadows, atmospheric bloom glow & rich foliage.',
    resolutionScale: 1.05,
    shadows: true,
    shadowResolution: 1024,
    textureDetail: 'high',
    particleDensity: 1.0,
    foliageDensity: 'high',
    fogAtmosphere: true,
    bloom: true,
    antiAliasing: true,
  },
  ultra: {
    label: 'Ultra',
    summary: '2048px soft shadows, peak PBR clarity, HDR bloom & full weather.',
    resolutionScale: 1.25,
    shadows: true,
    shadowResolution: 2048,
    textureDetail: 'high',
    particleDensity: 1.25,
    foliageDensity: 'high',
    fogAtmosphere: true,
    bloom: true,
    antiAliasing: true,
  },
};

function extractGraphicsDetail(info: GraphicsPresetInfo): GraphicsDetailSettings {
  return {
    resolutionScale: info.resolutionScale,
    shadows: info.shadows,
    shadowResolution: info.shadowResolution,
    textureDetail: info.textureDetail,
    particleDensity: info.particleDensity,
    foliageDensity: info.foliageDensity,
    fogAtmosphere: info.fogAtmosphere,
    bloom: info.bloom,
    antiAliasing: info.antiAliasing,
  };
}

export function applyGraphicsPreset(
  current: GameSettings,
  quality: GraphicsQuality,
): GameSettings {
  return {
    ...current,
    graphicsPreset: quality,
    graphicsDetail: extractGraphicsDetail(GRAPHICS_PRESET_DETAILS[quality]),
  };
}

export function createDefaultGameSettings(
  legacyGraphics: GraphicsQuality = 'medium',
  touchEnabled = true,
): GameSettings {
  return {
    controls: {
      aimSensitivity: 1.0,
      cameraSensitivity: 1.0,
      adsSensitivity: 0.78,
      joystickSensitivity: 1.0,
      aimAcceleration: true,
      touchControlsEnabled: touchEnabled,
      aimAssist: true,
      vibration: true,
      invertCamera: false,
    },
    graphicsPreset: legacyGraphics,
    graphicsDetail: extractGraphicsDetail(GRAPHICS_PRESET_DETAILS[legacyGraphics]),
    performance: {
      fpsLimit: 0,
      fpsMode: 'balanced',
      showFps: false,
    },
    gameplay: {
      cameraShake: true,
      damageNumbers: true,
      combatHitIndicators: true,
      showMinimap: true,
      tutorialGuidance: true,
      directionArrows: true,
      worldEventNotifications: true,
      autoPickupLoot: true,
    },
    accessibility: {
      hudScale: 1.0,
      uiOpacity: 0.92,
      textSize: 'normal',
      highContrast: false,
    },
  };
}

export const DEFAULT_GAME_SETTINGS: GameSettings = createDefaultGameSettings('medium', true);

export function createDefaultHudLayout(): CustomHudLayout {
  return {
    joystick: { xPct: 12, yPct: 81, scale: 1.0, opacity: 0.88 },
    fire: { xPct: 91, yPct: 82, scale: 1.0, opacity: 0.95 },
    interact: { xPct: 91, yPct: 62, scale: 1.0, opacity: 0.96 },
    jump: { xPct: 82, yPct: 86, scale: 1.0, opacity: 0.92 },
    reload: { xPct: 75, yPct: 86, scale: 1.0, opacity: 0.92 },
    aim: { xPct: 68, yPct: 86, scale: 1.0, opacity: 0.92 },
    sprint: { xPct: 61, yPct: 86, scale: 1.0, opacity: 0.92 },
    torch: { xPct: 82, yPct: 71, scale: 1.0, opacity: 0.92 },
    switch_weapon: { xPct: 75, yPct: 71, scale: 1.0, opacity: 0.92 },
    medkit: { xPct: 68, yPct: 71, scale: 1.0, opacity: 0.92 },
    adrenaline: { xPct: 61, yPct: 71, scale: 1.0, opacity: 0.92 },
    dash: { xPct: 54, yPct: 86, scale: 1.0, opacity: 0.94 },
    throwable: { xPct: 54, yPct: 71, scale: 1.0, opacity: 0.94 },
  };
}

export const DEFAULT_HUD_LAYOUT: CustomHudLayout = createDefaultHudLayout();

const clampNum = (v: unknown, min: number, max: number, fallback: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
};

export function sanitizeGameSettings(
  raw?: Partial<GameSettings> | null,
  legacyGraphics: GraphicsQuality = 'medium',
  legacyTouch = true,
): GameSettings {
  const base = createDefaultGameSettings(legacyGraphics, legacyTouch);
  if (!raw || typeof raw !== 'object') return base;

  const preset: GraphicsPreset =
    raw.graphicsPreset &&
    (['low', 'medium', 'high', 'ultra', 'custom'] as GraphicsPreset[]).includes(raw.graphicsPreset)
      ? raw.graphicsPreset
      : legacyGraphics;

  const presetDetail =
    preset === 'custom'
      ? base.graphicsDetail
      : extractGraphicsDetail(GRAPHICS_PRESET_DETAILS[preset]);

  const gd: Partial<GraphicsDetailSettings> = raw.graphicsDetail || {};
  const shadowRes = gd.shadowResolution === 512 || gd.shadowResolution === 1024 || gd.shadowResolution === 2048
    ? gd.shadowResolution
    : presetDetail.shadowResolution;
  const texDet: DetailLevelOption =
    gd.textureDetail === 'low' || gd.textureDetail === 'medium' || gd.textureDetail === 'high'
      ? gd.textureDetail
      : presetDetail.textureDetail;
  const folDet: DetailLevelOption =
    gd.foliageDensity === 'low' || gd.foliageDensity === 'medium' || gd.foliageDensity === 'high'
      ? gd.foliageDensity
      : presetDetail.foliageDensity;

  const c: Partial<ControlsSettings> = raw.controls || {};
  const p: Partial<PerformanceSettings> = raw.performance || {};
  const gp: Partial<GameplaySettings> = raw.gameplay || {};
  const acc: Partial<AccessibilitySettings> = raw.accessibility || {};

  const rawTextSize = acc.textSize as string | undefined;
  const normalizedTextSize: TextSizeOption =
    rawTextSize === 'small' || rawTextSize === 'normal' || rawTextSize === 'large'
      ? rawTextSize
      : rawTextSize === 'medium'
      ? 'normal'
      : base.accessibility.textSize;

  const rawFpsMode = p.fpsMode as string | undefined;
  const normalizedFpsMode: FpsMode =
    rawFpsMode === 'battery' || rawFpsMode === 'balanced' || rawFpsMode === 'high'
      ? rawFpsMode
      : rawFpsMode === 'performance'
      ? 'high'
      : base.performance.fpsMode;

  return {
    controls: {
      aimSensitivity: clampNum(c.aimSensitivity, 0.5, 2.0, base.controls.aimSensitivity),
      cameraSensitivity: clampNum(c.cameraSensitivity, 0.5, 2.0, base.controls.cameraSensitivity),
      adsSensitivity: clampNum(c.adsSensitivity, 0.4, 1.5, base.controls.adsSensitivity),
      joystickSensitivity: clampNum(c.joystickSensitivity, 0.5, 2.0, base.controls.joystickSensitivity),
      aimAcceleration: typeof c.aimAcceleration === 'boolean' ? c.aimAcceleration : base.controls.aimAcceleration,
      touchControlsEnabled:
        typeof c.touchControlsEnabled === 'boolean' ? c.touchControlsEnabled : legacyTouch,
      aimAssist: typeof c.aimAssist === 'boolean' ? c.aimAssist : base.controls.aimAssist,
      vibration: typeof c.vibration === 'boolean' ? c.vibration : base.controls.vibration,
      invertCamera: typeof c.invertCamera === 'boolean' ? c.invertCamera : base.controls.invertCamera,
    },
    graphicsPreset: preset,
    graphicsDetail: {
      resolutionScale: clampNum(gd.resolutionScale, 0.6, 1.25, presetDetail.resolutionScale),
      shadows: typeof gd.shadows === 'boolean' ? gd.shadows : presetDetail.shadows,
      shadowResolution: shadowRes,
      textureDetail: texDet,
      particleDensity: clampNum(gd.particleDensity, 0.3, 1.25, presetDetail.particleDensity),
      foliageDensity: folDet,
      fogAtmosphere: typeof gd.fogAtmosphere === 'boolean' ? gd.fogAtmosphere : presetDetail.fogAtmosphere,
      bloom: typeof gd.bloom === 'boolean' ? gd.bloom : presetDetail.bloom,
      antiAliasing: typeof gd.antiAliasing === 'boolean' ? gd.antiAliasing : presetDetail.antiAliasing,
    },
    performance: {
      fpsLimit: ([0, 30, 45, 60] as FpsLimitOption[]).includes(p.fpsLimit as FpsLimitOption)
        ? (p.fpsLimit as FpsLimitOption)
        : base.performance.fpsLimit,
      fpsMode: normalizedFpsMode,
      showFps: typeof p.showFps === 'boolean' ? p.showFps : base.performance.showFps,
    },
    gameplay: {
      cameraShake: typeof gp.cameraShake === 'boolean' ? gp.cameraShake : base.gameplay.cameraShake,
      damageNumbers: typeof gp.damageNumbers === 'boolean' ? gp.damageNumbers : base.gameplay.damageNumbers,
      combatHitIndicators:
        typeof gp.combatHitIndicators === 'boolean' ? gp.combatHitIndicators : base.gameplay.combatHitIndicators,
      showMinimap: typeof gp.showMinimap === 'boolean' ? gp.showMinimap : base.gameplay.showMinimap,
      tutorialGuidance:
        typeof gp.tutorialGuidance === 'boolean' ? gp.tutorialGuidance : base.gameplay.tutorialGuidance,
      directionArrows:
        typeof gp.directionArrows === 'boolean' ? gp.directionArrows : base.gameplay.directionArrows,
      worldEventNotifications:
        typeof gp.worldEventNotifications === 'boolean'
          ? gp.worldEventNotifications
          : base.gameplay.worldEventNotifications,
      autoPickupLoot:
        typeof gp.autoPickupLoot === 'boolean' ? gp.autoPickupLoot : base.gameplay.autoPickupLoot,
    },
    accessibility: {
      hudScale: clampNum(acc.hudScale, 0.85, 1.25, base.accessibility.hudScale),
      uiOpacity: clampNum(acc.uiOpacity, 0.6, 1.0, base.accessibility.uiOpacity),
      textSize: normalizedTextSize,
      highContrast:
        typeof acc.highContrast === 'boolean' ? acc.highContrast : base.accessibility.highContrast,
    },
  };
}

export function sanitizeHudLayout(raw?: Partial<CustomHudLayout> | null): CustomHudLayout {
  const def = createDefaultHudLayout();
  if (!raw || typeof raw !== 'object') return def;
  const legacyRecord = raw as Record<string, Partial<HudControlConfig> | undefined>;

  const out = { ...def };
  (Object.keys(def) as HudControlId[]).forEach((key) => {
    const item =
      raw[key] ?? (key === 'switch_weapon' ? legacyRecord.switchWeapon : undefined);
    if (!item || typeof item !== 'object') return;
    out[key] = {
      xPct: clampNum(item.xPct, 5, 95, def[key].xPct),
      yPct: clampNum(item.yPct, 18, 93, def[key].yPct),
      scale: clampNum(item.scale, 0.7, 1.45, def[key].scale),
      opacity: clampNum(item.opacity, 0.35, 1.0, def[key].opacity),
    };
  });
  return out;
}

export function detectLayoutOverlaps(
  layout: CustomHudLayout,
  viewportW = 844,
  viewportH = 390,
): [HudControlId, HudControlId][] {
  const ids = Object.keys(layout) as HudControlId[];
  const overlaps: [HudControlId, HudControlId][] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const aId = ids[i];
      const bId = ids[j];
      const a = layout[aId];
      const b = layout[bId];
      const ax = (a.xPct / 100) * viewportW;
      const ay = (a.yPct / 100) * viewportH;
      const bx = (b.xPct / 100) * viewportW;
      const by = (b.yPct / 100) * viewportH;
      const minDist =
        (HUD_CONTROL_SIZE_BY_ID[aId] * a.scale + HUD_CONTROL_SIZE_BY_ID[bId] * b.scale) * 0.44;
      if (Math.hypot(ax - bx, ay - by) < minDist) {
        overlaps.push([aId, bId]);
      }
    }
  }
  return overlaps;
}

export type SettingsSection =
  | 'controls'
  | 'graphics'
  | 'performance'
  | 'audio'
  | 'gameplay'
  | 'accessibility'
  | 'privacy';

export function resetSettingsSection(
  current: GameSettings,
  section: SettingsSection,
): GameSettings {
  const def = createDefaultGameSettings('medium', true);
  switch (section) {
    case 'controls':
      return { ...current, controls: { ...def.controls } };
    case 'graphics':
      return {
        ...current,
        graphicsPreset: def.graphicsPreset,
        graphicsDetail: { ...def.graphicsDetail },
      };
    case 'performance':
      return { ...current, performance: { ...def.performance } };
    case 'gameplay':
      return { ...current, gameplay: { ...def.gameplay } };
    case 'accessibility':
      return { ...current, accessibility: { ...def.accessibility } };
    case 'privacy':
      return current;
    default:
      return current;
  }
}

export function resolveEffectiveGraphicsQuality(settings: GameSettings): GraphicsQuality {
  if (settings.graphicsPreset !== 'custom') return settings.graphicsPreset;
  if (settings.graphicsDetail.shadowResolution >= 2048 || settings.graphicsDetail.resolutionScale >= 1.1) {
    return 'ultra';
  }
  if (!settings.graphicsDetail.shadows || settings.graphicsDetail.resolutionScale < 0.78) {
    return 'low';
  }
  if (settings.graphicsDetail.bloom || settings.graphicsDetail.foliageDensity === 'high') {
    return 'high';
  }
  return 'medium';
}
