import dungeonCrystalsImg from '../assets/images/dungeon_crystals_1795207487464.jpg';
import dungeonUnderworldImg from '../assets/images/dungeon_underworld_1795207487619.jpg';
import dungeonHellImg from '../assets/images/dungeon_hell_1795207488304.jpg';
import dungeonFrostImg from '../assets/images/dungeon_frost_1795207487498.jpg';
import dungeonForestImg from '../assets/images/dungeon_forest_1795207488536.jpg';
import dungeonBiovaultImg from '../assets/images/dungeon_biovault_1795207487653.jpg';
import dungeonTombImg from '../assets/images/dungeon_tomb_1795207487213.jpg';
import dungeonStormfallImg from '../assets/images/dungeon_stormfall_1795207487191.jpg';
import dungeonVoidImg from '../assets/images/dungeon_void_1795207487020.jpg';
import dungeonSanctuaryImg from '../assets/images/dungeon_sanctuary_1795207488433.jpg';

import upgradeWallsImg from '../assets/images/upgrade_walls_1795207502071.jpg';
import upgradeStorageImg from '../assets/images/upgrade_storage_1795207505728.jpg';
import upgradeShelterImg from '../assets/images/upgrade_shelter_1795207508934.jpg';
import upgradeMedicalImg from '../assets/images/upgrade_medical_1795207505660.jpg';
import upgradeGardenImg from '../assets/images/upgrade_garden_1795207505690.jpg';
import upgradeWorkshopImg from '../assets/images/upgrade_workshop_1795207505511.jpg';
import upgradeQuartersImg from '../assets/images/upgrade_quarters_1795207505551.jpg';
import upgradeTurretImg from '../assets/images/upgrade_turret_1795207505210.jpg';
import upgradeShopImg from '../assets/images/upgrade_shop_1795207505704.jpg';

import type { BaseUpgradeKey, ZoneId } from './types';

export const DUNGEON_IMAGES: Partial<Record<ZoneId, string>> = {
  dungeon_crystals: dungeonCrystalsImg,
  dungeon_underworld: dungeonUnderworldImg,
  dungeon_hell: dungeonHellImg,
  dungeon_frost: dungeonFrostImg,
  dungeon_forest: dungeonForestImg,
  dungeon_biovault: dungeonBiovaultImg,
  dungeon_tomb: dungeonTombImg,
  dungeon_stormfall: dungeonStormfallImg,
  dungeon_void: dungeonVoidImg,
  dungeon_sanctuary: dungeonSanctuaryImg,
};

export const UPGRADE_IMAGES: Record<BaseUpgradeKey, string> = {
  walls: upgradeWallsImg,
  storage: upgradeStorageImg,
  shelter: upgradeShelterImg,
  medical: upgradeMedicalImg,
  garden: upgradeGardenImg,
  workshop: upgradeWorkshopImg,
  quarters: upgradeQuartersImg,
  turret: upgradeTurretImg,
  shop: upgradeShopImg,
};
