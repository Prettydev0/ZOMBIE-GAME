import pistolImg from '../assets/images/gun_tactical_pistol_1794990493952.jpg';
import shotgunImg from '../assets/images/gun_combat_shotgun_1794990494005.jpg';
import rifleImg from '../assets/images/gun_assault_rifle_1794990495390.jpg';
import sniperImg from '../assets/images/gun_sniper_rail_1794990495665.jpg';
import heavyImg from '../assets/images/gun_heavy_launcher_1794990496414.jpg';
import { WeaponCategory, WeaponDef } from './types';

export const GENERATED_GUN_IMAGES: Record<Exclude<WeaponCategory, 'tool'>, string> = {
  pistol: pistolImg,
  smg: rifleImg,
  shotgun: shotgunImg,
  rifle: rifleImg,
  sniper: sniperImg,
  heavy: heavyImg,
  launcher: heavyImg,
};

export function resolveWeaponThumb(
  weapon: WeaponDef,
  extractedSprites: string[],
): { src: string | null; isGeneratedSheetFallback: boolean } {
  const sheetSprite = extractedSprites[weapon.spriteIndex];
  if (sheetSprite) {
    return { src: sheetSprite, isGeneratedSheetFallback: false };
  }
  if (weapon.category !== 'tool') {
    return {
      src: GENERATED_GUN_IMAGES[weapon.category] ?? rifleImg,
      isGeneratedSheetFallback: true,
    };
  }
  return { src: null, isGeneratedSheetFallback: false };
}
