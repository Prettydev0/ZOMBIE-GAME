import * as THREE from 'three';
import { ARMOURS, WEAPONS } from './catalog';
import { ProceduralTextureSet } from './textures';
import { ArmourId, EnemyCategory, WeaponCategory, WeaponId, ZoneId } from './types';

export interface ArticulatedHumanoid {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  weaponSocket: THREE.Group;
  armourPlate?: THREE.Group;
  armourPlateMesh?: THREE.Mesh;
  torchGroup?: THREE.Group;
  torchLight?: THREE.PointLight;
  torchFlame?: THREE.Mesh;
  hitFlashMeshes: THREE.Mesh[];
  animTime: number;
  shootRecoil: number;
  hitTimer: number;
  collectTimer: number;
  reloadTimer: number;
  victoryTimer: number;
  jumpLandSquash: number;
  wasGrounded: boolean;
  smoothedSpeed?: number;
  turnRate?: number;
  dashTimer?: number;
  equipTimer?: number;
  staggerTimer?: number;
  recoverTimer?: number;
  attackTimer?: number;
  attackDuration?: number;
  attackVariant?: number;
  variantSeed?: number;
  isZombie?: boolean;
  zombieSubtype?: 'normal' | 'big' | 'fat' | 'boss';
  bossSpinTimer?: number;
  bossCastTimer?: number;
  leanX?: number;
  leanZ?: number;
  deathTimer?: number;
  eyeMaterial?: THREE.MeshStandardMaterial;
  eyeHalos?: THREE.Sprite[];
  eyeBaseHex?: number;
}

export function createContactShadow(textures: ProceduralTextureSet, radius = 0.75): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  mesh.name = 'shadow';
  return mesh;
}

export function createWeaponMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const def = WEAPONS[weaponId] ?? WEAPONS.pistol;
  const accentCol = parseInt(def.colorHex.replace('#', ''), 16);
  const isMasters = def.rarity === 'masters';
  const isGlowing =
    def.rarity === 'legendary' ||
    def.rarity === 'mythical' ||
    def.rarity === 'cosmic' ||
    def.rarity === 'masters';

  const darkMetal = new THREE.MeshStandardMaterial({
    color: isMasters ? 0x3b2f12 : 0x20252d,
    metalness: isMasters ? 0.9 : 0.78,
    roughness: isMasters ? 0.18 : 0.32,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: accentCol,
    metalness: isMasters ? 0.94 : 0.65,
    roughness: isMasters ? 0.14 : 0.35,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentCol,
    emissive: accentCol,
    emissiveIntensity: isGlowing ? 1.5 : 0.15,
    roughness: 0.25,
    metalness: 0.4,
  });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x241d17, roughness: 0.85, metalness: 0.05 });

  if (def.isPickaxe) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.78, 10), gripMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.02, 0.28);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.065, 0.08), glowMat);
    head.position.set(0, 0.02, 0.6);
    const tipL = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.16, 6), glowMat);
    tipL.rotation.z = Math.PI / 2;
    tipL.position.set(-0.34, 0.02, 0.6);
    const tipR = tipL.clone();
    tipR.rotation.z = -Math.PI / 2;
    tipR.position.x = 0.34;
    g.add(handle, head, tipL, tipR);
  } else if (def.category === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.32), bodyMat);
    slide.position.set(0, 0.045, 0.13);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.04, 0.28), darkMetal);
    frame.position.set(0, 0.0, 0.11);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.16, 8), gripMat);
    grip.position.set(0, -0.06, 0.02);
    grip.rotation.x = 0.22;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), glowMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.31);
    g.add(slide, frame, grip, barrel);
  } else if (def.category === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.38), bodyMat);
    body.position.set(0, 0.04, 0.18);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.22, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.44);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.22, 0.065), darkMetal);
    mag.position.set(0, -0.09, 0.22);
    mag.rotation.x = -0.15;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.08), glowMat);
    sight.position.set(0, 0.115, 0.16);
    g.add(body, barrel, mag, sight);
  } else if (def.category === 'shotgun') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.36), bodyMat);
    receiver.position.set(0, 0.035, 0.15);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.46);
    const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 10), glowMat);
    underTube.rotation.x = Math.PI / 2;
    underTube.position.set(0, 0.015, 0.42);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.26), gripMat);
    stock.position.set(0, -0.01, -0.11);
    stock.rotation.x = 0.12;
    g.add(receiver, barrel, underTube, stock);
  } else if (def.category === 'sniper') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.52), bodyMat);
    body.position.set(0, 0.04, 0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.68);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 12), glowMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.135, 0.2);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.28), gripMat);
    stock.position.set(0, 0.01, -0.16);
    g.add(body, barrel, scope, stock);
  } else if (def.category === 'heavy' || def.category === 'launcher') {
    const scale = isMasters ? 1.22 : 1.08;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.16 * scale, 0.54 * scale), bodyMat);
    hull.position.set(0, 0.04, 0.22);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 0.16 * scale, 12), darkMetal);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, -0.06, 0.25);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(def.category === 'launcher' ? 0.065 : 0.036, 0.04, 0.52 * scale, 12),
      glowMat,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.62);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.24), gripMat);
    stock.position.set(0, 0.01, -0.14);
    g.add(hull, drum, barrel, stock);
  } else {
    // Rifle
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.11, 0.48), bodyMat);
    upper.position.set(0, 0.04, 0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.42, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.56);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.19, 0.08), darkMetal);
    mag.position.set(0, -0.08, 0.22);
    mag.rotation.x = -0.18;
    const accentRail = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.03, 0.34), glowMat);
    accentRail.position.set(0, 0.085, 0.24);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.11, 0.24), gripMat);
    stock.position.set(0, 0.02, -0.14);
    g.add(upper, barrel, mag, accentRail, stock);
  }

  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });
  return g;
}

/**
 * High-craft sculpted 3D athletic, handsome lightly-muscular adult male hero
 * with V-taper physique, sculpted pectoral/ab contours, modern swept hair,
 * defined facial features, open survival jacket, utility gloves & tactical gear.
 */
export function createSurvivorModel(textures: ProceduralTextureSet, withTorchLight = true): ArticulatedHumanoid {
  const root = new THREE.Group();
  root.add(createContactShadow(textures, 0.66));

  const hitFlashMeshes: THREE.Mesh[] = [];

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd5a17a, roughness: 0.6, metalness: 0.02 });
  const muscleSkinMat = new THREE.MeshStandardMaterial({ color: 0xce9872, roughness: 0.56, metalness: 0.03 });
  const stubbleMat = new THREE.MeshStandardMaterial({ color: 0x6a5343, roughness: 0.85, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x221a15, roughness: 0.78, metalness: 0.08 });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x2e4a3e,
    map: textures.fabricGrain,
    roughness: 0.76,
    metalness: 0.08,
  });
  const teeMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3c9,
    map: textures.fabricGrain,
    roughness: 0.82,
    metalness: 0.03,
  });
  const cargoMat = new THREE.MeshStandardMaterial({
    color: 0x333c48,
    map: textures.fabricGrain,
    roughness: 0.8,
    metalness: 0.06,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x201c19, roughness: 0.5, metalness: 0.22 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1d, roughness: 0.45, metalness: 0.2 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.65, metalness: 0.15 });
  const accentAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35 });

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  // Athletic slim waist / pelvis & tactical holster belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.172, 0.18, 12), cargoMat);
  pelvis.scale.set(1.12, 1, 0.72);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.06, 12), leatherMat);
  belt.scale.set(1.13, 1, 0.74);
  belt.position.y = 0.075;
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.052, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xe2b75b, metalness: 0.85, roughness: 0.22 }),
  );
  buckle.position.set(0, 0.075, 0.148);
  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.095, 0.06), leatherMat);
  pouchL.position.set(-0.2, 0.055, 0.02);
  const pouchR = pouchL.clone();
  pouchR.position.x = 0.2;
  hips.add(pelvis, belt, buckle, pouchL, pouchR);
  hitFlashMeshes.push(pelvis);

  // Sculpted Athletic V-Taper Torso
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);

  // Inner fitted athletic tee showing V-taper waist & subtly defined chest/abs
  const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.172, 0.54, 14), teeMat);
  innerCore.scale.set(1.06, 1, 0.68);
  innerCore.position.y = 0.28;

  // Subtle sculpted pectorals & upper abs relief under fitted tee
  const pecL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), teeMat);
  pecL.scale.set(1.08, 0.72, 0.56);
  pecL.position.set(-0.082, 0.415, 0.115);
  const pecR = pecL.clone();
  pecR.position.x = 0.082;

  const abBlock = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.18, 0.055), teeMat);
  abBlock.position.set(0, 0.24, 0.115);

  // Open tactical field jacket halves framing athletic tee
  const jacketLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.19, 0.52, 12, 1, false, Math.PI * 0.16, Math.PI * 0.84), jacketMat);
  jacketLeft.scale.set(1.1, 1, 0.72);
  jacketLeft.position.y = 0.275;
  const jacketRight = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.19, 0.52, 12, 1, false, Math.PI, Math.PI * 0.84), jacketMat);
  jacketRight.scale.set(1.1, 1, 0.72);
  jacketRight.position.y = 0.275;

  // Jacket lapel collars & shoulder epaulets
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.045), jacketMat);
  collarL.position.set(-0.09, 0.52, 0.125);
  collarL.rotation.z = -0.26;
  collarL.rotation.y = 0.25;
  const collarR = collarL.clone();
  collarR.position.x = 0.09;
  collarR.rotation.z = 0.26;
  collarR.rotation.y = -0.25;

  // Rounded athletic deltoid caps
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), jacketMat);
  shoulderL.scale.set(1.04, 0.96, 1.0);
  shoulderL.position.set(-0.245, 0.49, 0);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 0.245;

  // Bright amber chest patch for visual pop
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.038, 0.02), accentAmberMat);
  patch.position.set(-0.145, 0.42, 0.155);
  patch.rotation.y = -0.25;

  torso.add(innerCore, pecL, pecR, abBlock, jacketLeft, jacketRight, collarL, collarR, shoulderL, shoulderR, patch);
  hitFlashMeshes.push(innerCore, shoulderL, shoulderR);

  // Streamlined modern tactical daypack (compact so V-taper silhouette stays athletic)
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x3b4238,
    map: textures.fabricGrain,
    roughness: 0.8,
    metalness: 0.1,
  });
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.13), packMat);
  backpack.position.set(0, 0.31, -0.18);
  const packAccent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.02), accentAmberMat);
  packAccent.position.set(0, 0.41, -0.25);
  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.28, 10),
    leatherMat,
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.49, -0.185);
  torso.add(backpack, packAccent, bedroll);

  // Armour chest overlay group (scales & tints for all 12 armour tiers)
  const armourPlate = new THREE.Group();
  const armourPlateMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.256, 0.2, 0.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.38 }),
  );
  armourPlateMesh.scale.set(1.11, 1, 0.74);
  armourPlateMesh.position.y = 0.31;
  const plateStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.25), leatherMat);
  plateStrapL.position.set(-0.15, 0.5, 0);
  const plateStrapR = plateStrapL.clone();
  plateStrapR.position.x = 0.15;
  armourPlate.add(armourPlateMesh, plateStrapL, plateStrapR);
  armourPlate.visible = false;
  torso.add(armourPlate);

  // Handsome Sculpted Male Head + Defined Jawline + Expressive Eyes + Modern Swept Hair
  const head = new THREE.Group();
  head.position.y = 0.6;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.086, 0.125, 10), muscleSkinMat);
  neck.position.y = 0.03;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 12), skinMat);
  cranium.scale.set(0.9, 1.05, 0.96);
  cranium.position.y = 0.205;

  // Defined square-chiseled male jawline & chin + subtle light stubble shade
  const jawMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.076, 0.105, 10), skinMat);
  jawMesh.scale.set(0.98, 1, 0.96);
  jawMesh.position.set(0, 0.115, 0.022);

  const chinMesh = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.055), stubbleMat);
  chinMesh.position.set(0, 0.082, 0.095);

  const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), skinMat);
  cheekL.position.set(-0.078, 0.168, 0.092);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.078;

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), skinMat);
  earL.scale.set(0.45, 1.15, 0.75);
  earL.position.set(-0.126, 0.19, -0.005);
  const earR = earL.clone();
  earR.position.x = 0.126;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.062, 6), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.185, 0.136);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.22 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.018, 0.028), hairMat);
  browL.position.set(-0.048, 0.232, 0.126);
  browL.rotation.z = 0.08;
  const browR = browL.clone();
  browR.position.x = 0.048;
  browR.rotation.z = -0.08;

  const eyeWhiteL = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), scleraMat);
  eyeWhiteL.scale.set(1.25, 0.78, 0.55);
  eyeWhiteL.position.set(-0.046, 0.205, 0.121);
  const eyeWhiteR = eyeWhiteL.clone();
  eyeWhiteR.position.x = 0.046;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), eyeMat);
  eyeL.position.set(-0.046, 0.205, 0.13);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.046;
  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), pupilMat);
  pupilL.position.set(-0.046, 0.205, 0.139);
  const pupilR = pupilL.clone();
  pupilR.position.x = 0.046;

  head.add(neck, cranium, jawMesh, chinMesh, cheekL, cheekR, earL, earR, nose, browL, browR, eyeWhiteL, eyeWhiteR, eyeL, eyeR, pupilL, pupilR);
  hitFlashMeshes.push(cranium, jawMesh);

  // Modern layered short-to-medium hero hairstyle (clean silhouette, swept front volume, sideburns)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.scale.set(0.96, 1.06, 1.02);
  hairCap.position.set(0, 0.228, -0.01);
  const crownSweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.14, 5, 8), hairMat);
  crownSweep.rotation.x = Math.PI * 0.44;
  crownSweep.rotation.z = -0.22;
  crownSweep.position.set(0.015, 0.325, 0.045);
  const frontLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.1, 4, 8), hairMat);
  frontLock.rotation.z = Math.PI * 0.42;
  frontLock.rotation.y = 0.3;
  frontLock.position.set(-0.03, 0.295, 0.1);
  const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.15, 10), hairMat);
  hairBack.scale.set(0.95, 1, 0.56);
  hairBack.position.set(0, 0.175, -0.095);
  const sideBurnL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.085, 0.048), hairMat);
  sideBurnL.position.set(-0.118, 0.21, 0.035);
  const sideBurnR = sideBurnL.clone();
  sideBurnR.position.x = 0.118;
  head.add(hairCap, crownSweep, frontLock, hairBack, sideBurnL, sideBurnR);

  // Sculpted athletic muscular arms (rolled sleeves + defined biceps + forearms + fingerless gloves)
  function makeArm(side: -1 | 1): [THREE.Group, THREE.Group] {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.295, 0.49, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.23, 10), jacketMat);
    upper.position.y = -0.115;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.068, 0.045, 10), teeMat);
    cuff.position.y = -0.22;
    const bicep = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), muscleSkinMat);
    bicep.scale.set(0.92, 1.15, 0.96);
    bicep.position.y = -0.245;
    armGroup.add(upper, cuff, bicep);

    const forearm = new THREE.Group();
    forearm.position.y = -0.27;
    armGroup.add(forearm);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.054, 8, 8), muscleSkinMat);
    const foreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.23, 10), muscleSkinMat);
    foreMesh.position.y = -0.115;
    if (side === -1) {
      const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.038, 10), leatherMat);
      watchBand.position.y = -0.195;
      const watchDial = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.032, 0.025),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75 }),
      );
      watchDial.position.set(-0.042, -0.195, 0.01);
      forearm.add(watchBand, watchDial);
    }
    // Tactical fingerless glove hand
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.092), gloveMat);
    palm.position.set(0, -0.255, 0.01);
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.032, 0.075), skinMat);
    fingers.position.set(0, -0.292, 0.018);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.032, 4, 6), skinMat);
    thumb.position.set(-side * 0.038, -0.25, 0.035);
    thumb.rotation.z = side * 0.4;
    forearm.add(elbow, foreMesh, palm, fingers, thumb);

    hitFlashMeshes.push(upper, foreMesh);
    return [armGroup, forearm];
  }

  const [leftArm, leftForearm] = makeArm(-1);
  const [rightArm, rightForearm] = makeArm(1);
  torso.add(leftArm, rightArm);

  // Weapon socket attached to right hand (EMPTY by default until drawn/equipped)
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.27, 0.04);
  weaponSocket.rotation.x = Math.PI / 2;
  rightForearm.add(weaponSocket);

  // Functional Torch mounted to left hand
  const torchGroup = new THREE.Group();
  torchGroup.position.set(0, -0.27, 0.05);
  torchGroup.rotation.x = Math.PI / 2;
  const torchBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.024, 0.28, 8),
    leatherMat,
  );
  torchBody.rotation.x = Math.PI / 2;
  torchBody.position.z = 0.08;
  const torchFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  torchFlame.position.z = 0.24;
  torchGroup.add(torchBody, torchFlame);
  torchGroup.visible = false;
  leftForearm.add(torchGroup);

  let torchLight: THREE.PointLight | undefined;
  if (withTorchLight) {
    torchLight = new THREE.PointLight(0xffbe5c, 0, 18, 1.4);
    torchLight.position.set(0, 1.5, 0.85);
    root.add(torchLight);
  }

  // Tapered Athletic Legs (Cargo Trousers + Knee Pads + Combat Boots)
  function makeLeg(side: -1 | 1): [THREE.Group, THREE.Group] {
    const leg = new THREE.Group();
    leg.position.set(side * 0.115, -0.05, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.074, 0.42, 10), cargoMat);
    thigh.position.y = -0.21;
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.15, 0.115), cargoMat);
    pocket.position.set(side * 0.082, -0.22, 0.01);

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.42;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), bootMat);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.34, 10), cargoMat);
    shin.position.y = -0.17;
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.066, 0.14, 10), bootMat);
    bootShaft.position.set(0, -0.36, 0.01);
    const bootToe = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.11, 4, 8), bootMat);
    bootToe.rotation.x = Math.PI / 2;
    bootToe.position.set(0, -0.44, 0.055);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.035, 0.225), leatherMat);
    bootSole.position.set(0, -0.495, 0.045);
    shinGrp.add(knee, shin, bootShaft, bootToe, bootSole);

    leg.add(thigh, pocket, shinGrp);
    hitFlashMeshes.push(thigh, shin);
    return [leg, shinGrp];
  }

  const [leftLeg, leftShin] = makeLeg(-1);
  const [rightLeg, rightShin] = makeLeg(1);
  hips.add(leftLeg, rightLeg);

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name !== 'shadow') {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    weaponSocket,
    armourPlate,
    armourPlateMesh,
    torchGroup,
    torchLight,
    torchFlame,
    hitFlashMeshes,
    animTime: 0,
    shootRecoil: 0,
    hitTimer: 0,
    collectTimer: 0,
    reloadTimer: 0,
    victoryTimer: 0,
    jumpLandSquash: 0,
    wasGrounded: true,
    smoothedSpeed: 0,
    turnRate: 0,
    dashTimer: 0,
    equipTimer: 0,
    deathTimer: 0,
  };
}

export function triggerEquipAnimation(model: ArticulatedHumanoid): void {
  model.equipTimer = 0.28;
}

export function triggerDashAnimation(model: ArticulatedHumanoid): void {
  model.dashTimer = 0.24;
}

export function triggerZombieAttackAnimation(
  model: ArticulatedHumanoid,
  duration: number,
  variant?: number,
): void {
  model.attackDuration = Math.max(0.2, duration);
  model.attackTimer = model.attackDuration;
  model.attackVariant = variant !== undefined ? variant : Math.floor(Math.random() * 3);
}

export function applyArmourVisual(model: ArticulatedHumanoid, armourId: ArmourId): void {
  if (!model.armourPlate || !model.armourPlateMesh) return;
  if (armourId === 'basic_vest') {
    model.armourPlate.visible = false;
    return;
  }
  const def = ARMOURS[armourId];
  model.armourPlate.visible = true;
  const mat = model.armourPlateMesh.material as THREE.MeshStandardMaterial;
  const hex = def ? parseInt(def.tintHex.replace('#', ''), 16) : 0x334155;
  mat.color.setHex(hex);
  const isHigh = def && (def.rarity === 'legendary' || def.rarity === 'mythical' || def.rarity === 'cosmic' || def.rarity === 'masters');
  mat.metalness = isHigh ? 0.85 : 0.45;
  mat.roughness = isHigh ? 0.22 : 0.52;
  mat.emissive.setHex(isHigh ? hex : 0x000000);
  mat.emissiveIntensity = def?.rarity === 'masters' ? 0.38 : isHigh ? 0.2 : 0;
}

export function setHumanoidTorch(model: ArticulatedHumanoid, on: boolean): void {
  if (model.torchGroup) model.torchGroup.visible = on;
  if (model.torchLight) model.torchLight.intensity = on ? 4.8 : 0;
}

export function animateHumanoid(
  model: ArticulatedHumanoid,
  dt: number,
  actualSpeed: number, // world units per second -> prevents sliding!
  isGrounded: boolean,
  isAiming: boolean,
  hasWeapon: boolean,
  torchActive = false,
  verticalVel = 0,
  weaponCategory?: WeaponCategory,
  turnRate = 0,
  injuredSlump = false,
  isDead = false,
): void {
  if (isDead) {
    model.deathTimer = (model.deathTimer ?? 0) + dt;
    const p = THREE.MathUtils.clamp(model.deathTimer / 0.62, 0, 1);
    const fallK = 1 - Math.pow(1 - p, 2.2);
    const dampD = 1 - Math.exp(-14 * dt);
    model.hips.position.y = THREE.MathUtils.lerp(model.hips.position.y, 0.94 - fallK * 0.72, dampD);
    model.hips.rotation.x = THREE.MathUtils.lerp(model.hips.rotation.x, -fallK * 1.42, dampD);
    model.hips.rotation.z = THREE.MathUtils.lerp(model.hips.rotation.z, fallK * 0.22, dampD);
    model.torso.rotation.x = THREE.MathUtils.lerp(model.torso.rotation.x, fallK * 0.25, dampD);
    model.head.rotation.x = THREE.MathUtils.lerp(model.head.rotation.x, -fallK * 0.35, dampD);
    model.leftArm.rotation.x = THREE.MathUtils.lerp(model.leftArm.rotation.x, -0.35 * fallK, dampD);
    model.rightArm.rotation.x = THREE.MathUtils.lerp(model.rightArm.rotation.x, -0.25 * fallK, dampD);
    model.leftArm.rotation.z = THREE.MathUtils.lerp(model.leftArm.rotation.z, 0.55 * fallK, dampD);
    model.rightArm.rotation.z = THREE.MathUtils.lerp(model.rightArm.rotation.z, -0.62 * fallK, dampD);
    model.leftLeg.rotation.x = THREE.MathUtils.lerp(model.leftLeg.rotation.x, 0.15 * fallK, dampD);
    model.rightLeg.rotation.x = THREE.MathUtils.lerp(model.rightLeg.rotation.x, -0.18 * fallK, dampD);
    model.leftShin.rotation.x = THREE.MathUtils.lerp(model.leftShin.rotation.x, 0.3 * fallK, dampD);
    model.rightShin.rotation.x = THREE.MathUtils.lerp(model.rightShin.rotation.x, 0.15 * fallK, dampD);
    return;
  }
  model.deathTimer = 0;
  model.hips.rotation.x = THREE.MathUtils.lerp(model.hips.rotation.x, 0, 1 - Math.exp(-16 * dt));

  // Detect landing impact for crisp jump-to-ground animation compression
  if (!model.wasGrounded && isGrounded) {
    model.jumpLandSquash = 0.24;
  }
  model.wasGrounded = isGrounded;
  model.jumpLandSquash = Math.max(0, model.jumpLandSquash - dt);

  // Smooth acceleration / deceleration momentum + rotational turn banking
  const prevSmoothed = model.smoothedSpeed ?? actualSpeed;
  const accelBlend = 1 - Math.exp(-(actualSpeed > prevSmoothed ? 14 : 11) * dt);
  const spd = THREE.MathUtils.lerp(prevSmoothed, actualSpeed, accelBlend);
  model.smoothedSpeed = spd;

  const clampedTurn = THREE.MathUtils.clamp(turnRate, -8, 8);
  model.turnRate = THREE.MathUtils.lerp(model.turnRate ?? 0, clampedTurn, 1 - Math.exp(-12 * dt));

  // Sync stride cadence directly to real ground speed so character never slides!
  const cycleSpeed = spd > 0.2 ? Math.max(1.8, spd * 1.48) : 1.45;
  model.animTime += dt * cycleSpeed;

  model.shootRecoil = Math.max(0, model.shootRecoil - dt * 6);
  model.hitTimer = Math.max(0, model.hitTimer - dt);
  model.collectTimer = Math.max(0, model.collectTimer - dt);
  model.reloadTimer = Math.max(0, model.reloadTimer - dt);
  model.victoryTimer = Math.max(0, model.victoryTimer - dt);
  model.dashTimer = Math.max(0, (model.dashTimer ?? 0) - dt);
  model.equipTimer = Math.max(0, (model.equipTimer ?? 0) - dt);

  const damp = 1 - Math.exp(-16 * dt);
  const t = model.animTime;

  let lLegX = 0;
  let rLegX = 0;
  let lShinX = 0;
  let rShinX = 0;
  let lArmX = 0;
  let rArmX = 0;
  let lArmZ = 0.06;
  let rArmZ = -0.06;
  let lForeX = -0.16;
  let rForeX = -0.16;
  let torsoX = 0;
  let torsoY = 0;
  let torsoZ = -(model.turnRate ?? 0) * THREE.MathUtils.clamp(spd / 9, 0.25, 1.0) * 0.032;
  let hipsY = 0.94;
  let hipsZ = torsoZ * 0.5;
  let headX = 0;
  let headY = THREE.MathUtils.clamp((model.turnRate ?? 0) * 0.055, -0.28, 0.28);

  if (injuredSlump && spd < 0.35) {
    // Injured / Weakened idle posture for caged or recovering Marcus
    const breath = Math.sin(t * 1.4);
    hipsY = 0.78 + breath * 0.015;
    lLegX = -0.52;
    rLegX = -0.44;
    lShinX = 0.88;
    rShinX = 0.78;
    torsoX = 0.26 + breath * 0.04;
    headX = 0.32 + breath * 0.05;
    headY = Math.sin(t * 0.45) * 0.14;
    lArmX = -0.58;
    rArmX = -0.68;
    lForeX = -1.05;
    rForeX = -0.95;
    lArmZ = -0.18;
    rArmZ = 0.18;
  } else if ((model.dashTimer ?? 0) > 0) {
    // Aerodynamic Dash / Lunge pose with smooth recovery into stride
    const dp = (model.dashTimer ?? 0) / 0.24;
    hipsY = 0.94 - dp * 0.16;
    torsoX = 0.34 * dp + 0.14;
    lLegX = 0.65 * dp;
    rLegX = -0.78 * dp;
    lShinX = 0.55 * dp;
    rShinX = 0.25 * dp;
    lArmX = 0.55 * dp;
    rArmX = hasWeapon ? -0.45 : 0.48 * dp;
    lArmZ = 0.24;
    rArmZ = -0.24;
  } else if (!isGrounded) {
    // Multi-stage dynamic Jump Animation (takeoff stretch -> apex tuck -> falling brace)
    const rising = verticalVel > 1.2;
    const apex = Math.abs(verticalVel) <= 1.2;
    lLegX = rising ? -0.58 : apex ? -0.44 : -0.22;
    rLegX = rising ? 0.34 : apex ? 0.12 : -0.16;
    lShinX = rising ? 0.95 : apex ? 0.78 : 0.42;
    rShinX = rising ? 0.38 : apex ? 0.56 : 0.34;
    lArmX = rising ? -1.02 : -0.68;
    rArmX = hasWeapon && isAiming ? -1.2 : rising ? -0.82 : -0.55;
    lArmZ = 0.28;
    rArmZ = -0.22;
    torsoX = rising ? -0.08 : apex ? 0.04 : 0.16;
    hipsY = 0.98;
  } else if (model.jumpLandSquash > 0) {
    const k = model.jumpLandSquash / 0.24;
    hipsY = 0.94 - k * 0.16;
    lLegX = -k * 0.42;
    rLegX = -k * 0.38;
    lShinX = k * 0.75;
    rShinX = k * 0.72;
    torsoX = k * 0.24;
    lArmZ = 0.18 * k;
    rArmZ = -0.18 * k;
  } else if (spd > 0.3) {
    const moveBlend = THREE.MathUtils.clamp((spd - 0.3) / 2.4, 0, 1);
    const isSprint = spd > 6.8;
    const sprintBlend = THREE.MathUtils.clamp((spd - 5.8) / 3.4, 0, 1);
    const stride = THREE.MathUtils.lerp(0.52, 0.86, sprintBlend) * moveBlend;
    const s = Math.sin(t);
    const c = Math.cos(t);
    lLegX = s * stride;
    rLegX = -s * stride;
    // Knee flex + push-off lift synced cleanly to ground speed
    const kneeFactor = THREE.MathUtils.lerp(0.48, 0.9, sprintBlend);
    lShinX = (Math.max(0, -s) + Math.max(0, -c) * 0.25) * kneeFactor * moveBlend;
    rShinX = (Math.max(0, s) + Math.max(0, c) * 0.25) * kneeFactor * moveBlend;
    lArmX = -s * stride * 0.74;
    rArmX = s * stride * 0.74;
    lForeX = -0.24 - Math.max(0, s) * 0.32 * moveBlend - (isSprint ? 0.22 : 0);
    rForeX = -0.24 - Math.max(0, -s) * 0.32 * moveBlend - (isSprint ? 0.22 : 0);
    hipsY = 0.94 + Math.abs(c) * THREE.MathUtils.lerp(0.028, 0.068, sprintBlend) * moveBlend;
    torsoX = THREE.MathUtils.lerp(0.06, 0.21, sprintBlend) * moveBlend;
    torsoY = s * THREE.MathUtils.lerp(0.07, 0.12, sprintBlend) * moveBlend;
    headX = -torsoX * 0.45;
  } else {
    // Natural grounded idle breathing + subtle micro weight shift
    hipsY = 0.94 + Math.sin(t) * 0.011;
    lArmX = Math.sin(t) * 0.032;
    rArmX = -Math.sin(t) * 0.032;
    lForeX = -0.22 + Math.sin(t + 0.6) * 0.03;
    rForeX = -0.22 - Math.sin(t + 0.6) * 0.03;
    headX = Math.sin(t * 0.7) * 0.04;
    torsoZ += Math.sin(t * 0.5) * 0.015;
  }

  // Torch holding pose on left arm
  if (torchActive && !injuredSlump) {
    lArmX = -1.05;
    lForeX = -0.35;
    lArmZ = 0.08;
  }

  // Aim / Shoot override with distinct weapon-category stances
  if (hasWeapon && (isAiming || model.shootRecoil > 0.01)) {
    const isHeavy = weaponCategory === 'heavy' || weaponCategory === 'launcher';
    const isPistol = weaponCategory === 'pistol';
    const isTool = weaponCategory === 'tool';
    const recoilKick = isHeavy ? 0.34 : weaponCategory === 'shotgun' || weaponCategory === 'sniper' ? 0.32 : 0.22;
    rArmX = (isTool ? -1.1 : isHeavy ? -1.28 : -1.48) + model.shootRecoil * recoilKick;
    rForeX = (isHeavy ? -0.25 : -0.12) - model.shootRecoil * 0.16;
    rArmZ = isPistol ? -0.04 : -0.14;
    if (!torchActive && !isPistol && !isTool) {
      lArmX = isHeavy ? -1.02 : -1.18;
      lForeX = isHeavy ? -0.78 : -0.64;
      lArmZ = 0.24;
    } else if (!torchActive && isPistol) {
      lArmX = -1.25;
      lForeX = -0.38;
      lArmZ = 0.22;
    }
    torsoY = isPistol ? 0.08 : 0.18;
  } else if (hasWeapon && !torchActive && weaponCategory && weaponCategory !== 'pistol' && weaponCategory !== 'tool') {
    // Low-ready tactical rifle/shotgun/heavy carry pose when weapon drawn
    const isHeavy = weaponCategory === 'heavy' || weaponCategory === 'launcher';
    rArmX = THREE.MathUtils.lerp(rArmX, isHeavy ? -0.45 : -0.58, 0.8);
    rForeX = isHeavy ? -0.72 : -0.6;
    lArmX = THREE.MathUtils.lerp(lArmX, -0.46, 0.55);
    lForeX = -0.66;
    lArmZ = 0.18;
  }

  // Holster / Draw transition arc when swapping weapons
  if ((model.equipTimer ?? 0) > 0) {
    const ep = Math.sin(((model.equipTimer ?? 0) / 0.28) * Math.PI);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.15, ep * 0.75);
    rForeX = THREE.MathUtils.lerp(rForeX, -1.05, ep * 0.85);
    torsoY -= ep * 0.16;
  }

  // Reload magazine-swap motion
  if (model.reloadTimer > 0) {
    const magCycle = Math.sin(model.reloadTimer * 10) * 0.18;
    rArmX = -0.88 + magCycle * 0.4;
    rForeX = -0.78;
    if (!torchActive) {
      lArmX = -1.05 - magCycle;
      lForeX = -0.95 + magCycle * 0.5;
      lArmZ = 0.22;
    }
    headX = 0.24;
  }

  // Collect / Mine / Interact / Melee swing animation
  if (model.collectTimer > 0) {
    const swing = Math.sin(model.collectTimer * 18);
    rArmX = -1.2 + swing * 0.9;
    rForeX = -0.25 + swing * 0.2;
    torsoX = 0.34;
    torsoY = swing * 0.18;
  }

  // Hit flinch
  if (model.hitTimer > 0) {
    torsoX -= 0.26;
    headX -= 0.2;
  }

  // Victory celebration
  if (model.victoryTimer > 0) {
    lArmX = -2.35;
    rArmX = -2.45;
    lArmZ = 0.35;
    rArmZ = -0.35;
  }

  model.hips.position.y = THREE.MathUtils.lerp(model.hips.position.y, hipsY, damp);
  model.hips.rotation.z = THREE.MathUtils.lerp(model.hips.rotation.z, hipsZ, damp);
  model.leftLeg.rotation.x = THREE.MathUtils.lerp(model.leftLeg.rotation.x, lLegX, damp);
  model.rightLeg.rotation.x = THREE.MathUtils.lerp(model.rightLeg.rotation.x, rLegX, damp);
  model.leftShin.rotation.x = THREE.MathUtils.lerp(model.leftShin.rotation.x, lShinX, damp);
  model.rightShin.rotation.x = THREE.MathUtils.lerp(model.rightShin.rotation.x, rShinX, damp);
  model.leftArm.rotation.x = THREE.MathUtils.lerp(model.leftArm.rotation.x, lArmX, damp);
  model.rightArm.rotation.x = THREE.MathUtils.lerp(model.rightArm.rotation.x, rArmX, damp);
  model.leftArm.rotation.z = THREE.MathUtils.lerp(model.leftArm.rotation.z, lArmZ, damp);
  model.rightArm.rotation.z = THREE.MathUtils.lerp(model.rightArm.rotation.z, rArmZ, damp);
  model.leftForearm.rotation.x = THREE.MathUtils.lerp(model.leftForearm.rotation.x, lForeX, damp);
  model.rightForearm.rotation.x = THREE.MathUtils.lerp(model.rightForearm.rotation.x, rForeX, damp);
  model.torso.rotation.x = THREE.MathUtils.lerp(model.torso.rotation.x, torsoX, damp);
  model.torso.rotation.y = THREE.MathUtils.lerp(model.torso.rotation.y, torsoY, damp);
  model.torso.rotation.z = THREE.MathUtils.lerp(model.torso.rotation.z, torsoZ, damp);
  model.head.rotation.x = THREE.MathUtils.lerp(model.head.rotation.x, headX, damp);
  model.head.rotation.y = THREE.MathUtils.lerp(model.head.rotation.y, headY, damp);
}

export type ZombieAnimState = 'idle' | 'walk' | 'run' | 'attack' | 'hit' | 'stagger' | 'recover';

/**
 * Dedicated natural articulated animation system for infected zombies, mutants & bosses.
 * Eliminates box-like sliding with asymmetrical limb reach, heavy weight shift,
 * speed-matched stride cadence, smooth turn banking, multi-variant attacks, and stagger/recovery.
 */
export function animateZombie(
  model: ArticulatedHumanoid,
  dt: number,
  actualSpeed: number,
  state: ZombieAnimState,
  turnRate = 0,
  category: EnemyCategory = 'normal',
): void {
  const seed = model.variantSeed ?? 0;
  const baseHipsY = model.hips.position.y > 1.2 ? model.hips.position.y : category === 'boss' ? 2.08 : category === 'giant' ? 1.56 : 0.92;
  const prevSpd = model.smoothedSpeed ?? actualSpeed;
  const spd = THREE.MathUtils.lerp(prevSpd, actualSpeed, 1 - Math.exp(-10 * dt));
  model.smoothedSpeed = spd;

  model.turnRate = THREE.MathUtils.lerp(
    model.turnRate ?? 0,
    THREE.MathUtils.clamp(turnRate, -6, 6),
    1 - Math.exp(-10 * dt),
  );

  // Sync leg phase to true world velocity & body scale so feet never skate on ground
  const subtype = model.zombieSubtype ?? (category === 'boss' ? 'boss' : category === 'giant' ? 'big' : 'normal');
  const sizeScale = category === 'boss' ? 1.9 : subtype === 'fat' ? 1.38 : category === 'giant' ? 1.52 : 1.0;
  const cycleSpeed = spd > 0.25 ? Math.max(1.6, (spd / sizeScale) * 1.62) : 1.55 + (seed % 0.45);
  model.animTime += dt * cycleSpeed;
  model.hitTimer = Math.max(0, model.hitTimer - dt);
  if ((model.attackTimer ?? 0) > 0) {
    model.attackTimer = Math.max(0, (model.attackTimer ?? 0) - dt);
  }
  if ((model.bossSpinTimer ?? 0) > 0) {
    model.bossSpinTimer = Math.max(0, (model.bossSpinTimer ?? 0) - dt);
  }
  if ((model.bossCastTimer ?? 0) > 0) {
    model.bossCastTimer = Math.max(0, (model.bossCastTimer ?? 0) - dt);
  }

  const t = model.animTime;
  const damp = 1 - Math.exp(-(state === 'hit' || state === 'attack' ? 18 : 11) * dt);

  let lLegX = 0;
  let rLegX = 0;
  let lShinX = 0.08;
  let rShinX = 0.08;
  let lArmX = -1.05;
  let rArmX = -1.05;
  let lArmZ = subtype === 'fat' ? 0.34 : 0.14;
  let rArmZ = subtype === 'fat' ? -0.34 : -0.14;
  let lForeX = -0.38;
  let rForeX = -0.38;
  let torsoX = category === 'intelligent' ? 0.24 : subtype === 'fat' ? 0.1 : 0.16;
  let torsoY = 0;
  let torsoZ = -(model.turnRate ?? 0) * 0.042;
  let hipsY = baseHipsY;
  let hipsZ = 0;
  let headX = 0.1;
  let headY = THREE.MathUtils.clamp((model.turnRate ?? 0) * 0.075, -0.34, 0.34);
  let headZ = Math.sin(seed * 2.1) * 0.12;

  if ((model.bossSpinTimer ?? 0) > 0) {
    // 360° whirlwind greatsword/axe spin pose
    const sp = (model.bossSpinTimer ?? 0) * 18;
    hipsY = baseHipsY * 0.94;
    torsoX = 0.22;
    torsoY = sp;
    rArmX = -1.42;
    rArmZ = -1.1;
    rForeX = -0.08;
    lArmX = -1.1;
    lArmZ = 0.65;
    lLegX = Math.sin(sp) * 0.35;
    rLegX = -Math.sin(sp) * 0.35;
  } else if ((model.bossCastTimer ?? 0) > 0) {
    // Raised Arcane Staff / Spellcasting pose
    const cp = Math.sin(Math.min(1, (model.bossCastTimer ?? 0) * 2.2) * Math.PI * 0.5);
    torsoX = -0.14 * cp;
    rArmX = -2.25 * cp - 0.3;
    rForeX = -0.15;
    rArmZ = -0.25;
    lArmX = -1.48 * cp;
    lForeX = -0.45;
    lArmZ = 0.38;
    headX = -0.22 * cp;
  } else if (state === 'stagger') {
    // Off-balance stumble backwards/sideways after heavy impact
    const wobble = Math.sin(t * 2.3 + seed);
    torsoX = -0.34 + wobble * 0.12;
    torsoZ = wobble * 0.26;
    hipsZ = -wobble * 0.14;
    hipsY = baseHipsY * 0.92;
    lLegX = -0.36;
    rLegX = 0.24;
    lShinX = 0.55;
    rShinX = 0.32;
    lArmX = -0.55 + wobble * 0.35;
    rArmX = -0.75 - wobble * 0.35;
    lArmZ = 0.42;
    rArmZ = -0.42;
    headX = -0.28;
    headZ = wobble * 0.28;
  } else if (state === 'recover') {
    // Re-anchoring stance back to aggressive hunt posture
    torsoX = 0.34;
    hipsY = baseHipsY * 0.95;
    lLegX = -0.22;
    rLegX = 0.18;
    lShinX = 0.42;
    rShinX = 0.36;
    lArmX = -1.18;
    rArmX = -1.12;
    lArmZ = 0.22;
    rArmZ = -0.22;
    headX = -0.14;
  } else if (state === 'attack') {
    const dur = Math.max(0.25, model.attackDuration ?? 0.45);
    const prog = THREE.MathUtils.clamp(1 - (model.attackTimer ?? 0) / dur, 0, 1);
    const variant = (model.attackVariant ?? 0) % 3;
    const windup = prog < 0.55 ? prog / 0.55 : 0;
    const strike = prog >= 0.55 ? (prog - 0.55) / 0.45 : 0;

    if (variant === 0) {
      rArmX = prog < 0.55 ? -2.15 * windup - 0.5 : -2.65 + strike * 2.25;
      rArmZ = prog < 0.55 ? -0.48 : -0.05 + strike * 0.28;
      rForeX = prog < 0.55 ? -0.95 : -0.22;
      lArmX = -0.85 + strike * 0.35;
      torsoX = prog < 0.55 ? -0.12 : 0.44 * strike;
      torsoY = prog < 0.55 ? -0.35 * windup : 0.48 * strike;
      headX = prog < 0.55 ? -0.18 : 0.24;
    } else if (variant === 1) {
      const raise = prog < 0.58 ? prog / 0.58 : 1 - (prog - 0.58) / 0.42;
      lArmX = -0.8 - raise * 1.85 + strike * 2.1;
      rArmX = -0.8 - raise * 1.85 + strike * 2.1;
      lArmZ = 0.22;
      rArmZ = -0.22;
      lForeX = -0.45 + strike * 0.28;
      rForeX = -0.45 + strike * 0.28;
      torsoX = prog < 0.58 ? -0.22 * windup : 0.52 * strike;
      hipsY = baseHipsY * (prog < 0.58 ? 1.02 : 0.91);
      lShinX = strike * 0.48;
      rShinX = strike * 0.42;
    } else {
      torsoX = prog < 0.5 ? -0.08 : 0.54 * strike;
      lArmX = prog < 0.5 ? -0.55 : -1.65 * strike;
      rArmX = prog < 0.5 ? -0.55 : -1.65 * strike;
      lArmZ = 0.28 - strike * 0.2;
      rArmZ = -0.28 + strike * 0.2;
      lLegX = -0.35 * strike;
      rLegX = 0.45 * strike;
      headX = prog < 0.5 ? -0.22 : 0.35;
    }
  } else if (spd > 0.25) {
    const isChase = state === 'run' || spd > 4.2;
    const isHeavy = category === 'giant' || category === 'boss';
    const asym = 0.88 + (seed % 0.24);
    const stride = isChase ? (subtype === 'fat' ? 0.58 : isHeavy ? 0.72 : 0.86) : 0.54;
    const s = Math.sin(t);
    const c = Math.cos(t);

    lLegX = s * stride;
    rLegX = -s * stride * asym;
    lShinX = Math.max(0, -s) * (isChase ? 0.92 : 0.56) + 0.12;
    rShinX = Math.max(0, s) * (isChase ? 0.92 : 0.56) + 0.12;

    hipsY = baseHipsY * (1 - Math.abs(s) * (isChase ? 0.055 : 0.032));
    hipsZ = c * (subtype === 'fat' ? 0.145 : isHeavy ? 0.095 : 0.062);
    torsoZ += -c * (subtype === 'fat' ? 0.155 : isHeavy ? 0.11 : 0.075);
    torsoY = s * (isChase ? 0.19 : 0.11);

    if (subtype === 'fat') {
      // Big Fat Zombie rolling gut-heavy waddle + out-splayed clumsy arms
      torsoX = isChase ? 0.22 : 0.14;
      lArmX = -0.68 - s * 0.36;
      rArmX = -0.68 + s * 0.36;
      lArmZ = 0.42 + Math.abs(c) * 0.08;
      rArmZ = -0.42 - Math.abs(c) * 0.08;
      lForeX = -0.48;
      rForeX = -0.48;
      headX = 0.12 + Math.sin(t * 2) * 0.06;
    } else if (category === 'intelligent') {
      torsoX = isChase ? 0.44 : 0.26;
      lArmX = -1.25 - s * 0.34;
      rArmX = -1.25 + s * 0.34;
      lForeX = -0.78 - Math.max(0, s) * 0.25;
      rForeX = -0.78 - Math.max(0, -s) * 0.25;
      headX = -0.24 + Math.sin(t * 2) * 0.06;
    } else if (isHeavy) {
      torsoX = isChase ? 0.28 : 0.18;
      lArmX = -0.78 - s * 0.42;
      rArmX = -0.82 + s * 0.42;
      lArmZ = 0.24;
      rArmZ = -0.24;
      lForeX = -0.52;
      rForeX = -0.52;
      headX = 0.08 + Math.sin(t * 2) * 0.05;
    } else {
      torsoX = isChase ? 0.34 : 0.18 + Math.max(0, s) * 0.06;
      lArmX = (isChase ? -1.42 : -1.08) + Math.sin(t + seed) * 0.22;
      rArmX = (isChase ? -1.48 : -1.16) - Math.sin(t + seed) * 0.22;
      lArmZ = 0.14 + Math.cos(t) * 0.08;
      rArmZ = -0.14 - Math.cos(t) * 0.08;
      lForeX = -0.35 + Math.sin(t * 0.5) * 0.14;
      rForeX = -0.32 - Math.sin(t * 0.5) * 0.14;
      headX = Math.sin(t * 1.5 + seed) * 0.09 + 0.08;
      headZ += Math.cos(t + seed) * 0.08;
    }
  } else {
    const breath = Math.sin(t + seed);
    const twitch = Math.pow(Math.max(0, Math.sin(t * 1.7 + seed * 3)), 6) * 0.22;
    hipsY = baseHipsY * (1 + breath * 0.014);
    torsoX = (category === 'intelligent' ? 0.22 : 0.14) + breath * 0.035;
    torsoZ += Math.sin(t * 0.5 + seed) * 0.03;
    lArmX = -0.52 + breath * 0.08;
    rArmX = -0.58 - breath * 0.08;
    lArmZ = subtype === 'fat' ? 0.38 : 0.14;
    rArmZ = subtype === 'fat' ? -0.38 : -0.14;
    lForeX = -0.42;
    rForeX = -0.38;
    headX = 0.14 + breath * 0.06 + twitch * 0.4;
    headY += Math.sin(t * 0.65 + seed) * 0.18 + twitch;
    headZ += twitch * 0.5;
  }

  if (state === 'hit' || model.hitTimer > 0) {
    const hk = Math.min(1, model.hitTimer / 0.18 + (state === 'hit' ? 0.65 : 0));
    torsoX -= 0.34 * hk;
    headX -= 0.32 * hk;
    lArmX += 0.25 * hk;
    rArmX += 0.25 * hk;
  }

  model.hips.position.y = THREE.MathUtils.lerp(model.hips.position.y, hipsY, damp);
  model.hips.rotation.z = THREE.MathUtils.lerp(model.hips.rotation.z, hipsZ, damp);
  model.leftLeg.rotation.x = THREE.MathUtils.lerp(model.leftLeg.rotation.x, lLegX, damp);
  model.rightLeg.rotation.x = THREE.MathUtils.lerp(model.rightLeg.rotation.x, rLegX, damp);
  model.leftShin.rotation.x = THREE.MathUtils.lerp(model.leftShin.rotation.x, lShinX, damp);
  model.rightShin.rotation.x = THREE.MathUtils.lerp(model.rightShin.rotation.x, rShinX, damp);
  model.leftArm.rotation.x = THREE.MathUtils.lerp(model.leftArm.rotation.x, lArmX, damp);
  model.rightArm.rotation.x = THREE.MathUtils.lerp(model.rightArm.rotation.x, rArmX, damp);
  model.leftArm.rotation.z = THREE.MathUtils.lerp(model.leftArm.rotation.z, lArmZ, damp);
  model.rightArm.rotation.z = THREE.MathUtils.lerp(model.rightArm.rotation.z, rArmZ, damp);
  model.leftForearm.rotation.x = THREE.MathUtils.lerp(model.leftForearm.rotation.x, lForeX, damp);
  model.rightForearm.rotation.x = THREE.MathUtils.lerp(model.rightForearm.rotation.x, rForeX, damp);
  model.torso.rotation.x = THREE.MathUtils.lerp(model.torso.rotation.x, torsoX, damp);
  model.torso.rotation.y = THREE.MathUtils.lerp(model.torso.rotation.y, torsoY, damp);
  model.torso.rotation.z = THREE.MathUtils.lerp(model.torso.rotation.z, torsoZ, damp);
  model.head.rotation.x = THREE.MathUtils.lerp(model.head.rotation.x, headX, damp);
  model.head.rotation.y = THREE.MathUtils.lerp(model.head.rotation.y, headY, damp);
  model.head.rotation.z = THREE.MathUtils.lerp(model.head.rotation.z, headZ, damp);
}

export interface RagdollCorpse {
  model: ArticulatedHumanoid;
  vx: number;
  vy: number;
  vz: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  rotX: number;
  rotZ: number;
  groundY: number;
  timer: number;
  maxTimer: number;
  fallDir: number;
  settled: boolean;
}

function attachEyeGlow(
  parent: THREE.Object3D,
  eyeMat: THREE.MeshStandardMaterial,
  eyeMesh: THREE.Mesh,
  scale: number,
  textures: ProceduralTextureSet,
  halosOut: THREE.Sprite[],
  haloScale = 0.2,
  zOffset = 0.01,
): void {
  const spMat = new THREE.SpriteMaterial({
    map: textures.softParticle,
    color: eyeMat.color.clone(),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    fog: false,
  });
  const halo = new THREE.Sprite(spMat);
  halo.position.copy(eyeMesh.position);
  halo.position.z += zOffset * scale;
  halo.scale.setScalar(haloScale * scale);
  halo.renderOrder = 3;
  parent.add(halo);
  halosOut.push(halo);
}

export function updateHumanoidEyeGlow(
  model: ArticulatedHumanoid,
  nightFactor: number,
  pulseTime = 0,
): void {
  const clamped = THREE.MathUtils.clamp(nightFactor, 0, 1);
  const pulse = 0.92 + Math.sin(pulseTime * 3.8 + (model.variantSeed ?? 0)) * 0.08;
  if (model.eyeMaterial) {
    model.eyeMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.45, 3.6, clamped) * pulse;
  }
  if (model.eyeHalos && model.eyeHalos.length > 0) {
    const haloAlpha = clamped <= 0.18 ? 0 : ((clamped - 0.18) / 0.82) * 0.72 * pulse;
    for (const halo of model.eyeHalos) {
      halo.visible = haloAlpha > 0.015;
      if (halo.visible) {
        (halo.material as THREE.SpriteMaterial).opacity = haloAlpha;
      }
    }
  }
}

/**
 * Lightweight articulated ragdoll death collapse:
 * blends initial directional impact momentum, gravity bounce, progressive knee/limb buckling,
 * head snap-back, and ground rest settlement without heavy external physics engine overhead.
 */
export function stepZombieRagdoll(d: RagdollCorpse, dt: number): boolean {
  d.timer -= dt;
  if (d.timer <= 0) return false;
  updateHumanoidEyeGlow(d.model, Math.max(0, d.timer / d.maxTimer) * 0.35);

  const age = d.maxTimer - d.timer;
  const collapse = THREE.MathUtils.clamp(age / 0.42, 0, 1);

  if (!d.settled) {
    d.vy -= 18.5 * dt;
    d.model.root.position.x += d.vx * dt;
    d.model.root.position.z += d.vz * dt;
    d.model.root.position.y += d.vy * dt;

    d.rotX += d.angVelX * dt;
    d.rotZ += d.angVelZ * dt;
    d.model.root.rotation.y += d.angVelY * dt;

    // Limit body pitch & roll to ground resting angles (~86 degrees)
    d.rotX = THREE.MathUtils.clamp(d.rotX, -1.5, 1.5);
    d.rotZ = THREE.MathUtils.clamp(d.rotZ, -0.52, 0.52);

    // Drop contact center so supine torso rests naturally on terrain rather than floating
    const settleSink = collapse * 0.62;
    const minY = d.groundY - settleSink;
    if (d.model.root.position.y <= minY) {
      d.model.root.position.y = minY;
      if (Math.abs(d.vy) > 1.8) {
        d.vy = -d.vy * 0.24;
        d.vx *= 0.48;
        d.vz *= 0.48;
        d.angVelX *= 0.52;
        d.angVelZ *= 0.52;
      } else {
        d.vy = 0;
        d.vx *= Math.exp(-8 * dt);
        d.vz *= Math.exp(-8 * dt);
        if (Math.abs(d.vx) < 0.08 && Math.abs(d.vz) < 0.08 && Math.abs(d.rotX) > 1.32) {
          d.settled = true;
        }
      }
    }

    d.angVelX *= Math.exp(-2.8 * dt);
    d.angVelY *= Math.exp(-4.5 * dt);
    d.angVelZ *= Math.exp(-3.4 * dt);
  }

  // Progressive sinking fade at very end of corpse lifetime
  let sinkY = 0;
  if (d.timer < 0.45) {
    sinkY = -((0.45 - d.timer) / 0.45) * 0.55;
  }

  d.model.root.rotation.x = d.rotX;
  d.model.root.rotation.z = d.rotZ;
  if (sinkY < 0) {
    d.model.root.position.y += sinkY * dt * 2.2;
  }

  // Articulated limb splay & knee buckle during fall
  const limbDamp = 1 - Math.exp(-12 * dt);
  const splay = collapse;
  d.model.leftLeg.rotation.x = THREE.MathUtils.lerp(d.model.leftLeg.rotation.x, -0.25 * splay * d.fallDir, limbDamp);
  d.model.rightLeg.rotation.x = THREE.MathUtils.lerp(d.model.rightLeg.rotation.x, 0.22 * splay * d.fallDir, limbDamp);
  d.model.leftShin.rotation.x = THREE.MathUtils.lerp(d.model.leftShin.rotation.x, 0.72 * splay, limbDamp);
  d.model.rightShin.rotation.x = THREE.MathUtils.lerp(d.model.rightShin.rotation.x, 0.48 * splay, limbDamp);
  d.model.leftArm.rotation.x = THREE.MathUtils.lerp(d.model.leftArm.rotation.x, -0.35 + d.fallDir * 0.3, limbDamp);
  d.model.rightArm.rotation.x = THREE.MathUtils.lerp(d.model.rightArm.rotation.x, -0.18 - d.fallDir * 0.25, limbDamp);
  d.model.leftArm.rotation.z = THREE.MathUtils.lerp(d.model.leftArm.rotation.z, 0.68 * splay, limbDamp);
  d.model.rightArm.rotation.z = THREE.MathUtils.lerp(d.model.rightArm.rotation.z, -0.74 * splay, limbDamp);
  d.model.leftForearm.rotation.x = THREE.MathUtils.lerp(d.model.leftForearm.rotation.x, -0.45 * splay, limbDamp);
  d.model.rightForearm.rotation.x = THREE.MathUtils.lerp(d.model.rightForearm.rotation.x, -0.32 * splay, limbDamp);
  d.model.head.rotation.x = THREE.MathUtils.lerp(d.model.head.rotation.x, -0.45 * d.fallDir * splay, limbDamp);
  d.model.head.rotation.z = THREE.MathUtils.lerp(d.model.head.rotation.z, 0.35 * d.fallDir * splay, limbDamp);

  return true;
}

export function createAllyModel(
  textures: ProceduralTextureSet,
  appearanceIndex: number,
  isMarcus = false,
): ArticulatedHumanoid {
  const model = createSurvivorModel(textures, isMarcus);
  const vestColors = [0x2d4a5e, 0x5c3c2e, 0x3b4d3b];
  const shirtColor = isMarcus ? 0x0284c7 : vestColors[appearanceIndex % vestColors.length];
  model.torso.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.MeshStandardMaterial).color?.getHex() === 0x2e4a3e) {
      m.material = (m.material as THREE.MeshStandardMaterial).clone();
      (m.material as THREE.MeshStandardMaterial).color.setHex(shirtColor);
    }
  });

  if (isMarcus) {
    // Give Marcus a distinct handsome medic identity from the Player hero:
    // chestnut/amber hair, warmer skin tone, clean jawline, bright medic armband & chest badge
    model.head.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const col = (m.material as THREE.MeshStandardMaterial).color?.getHex();
      if (col === 0x221a15) {
        m.material = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.76, metalness: 0.06 });
      } else if (col === 0xd5a17a || col === 0xce9872) {
        m.material = new THREE.MeshStandardMaterial({ color: 0xdfb18c, roughness: 0.6 });
      }
    });
    const medBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.07, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.5 }),
    );
    medBand.position.y = -0.14;
    model.leftArm.add(medBand);
    const medCross = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.045, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 }),
    );
    medCross.position.set(-0.07, -0.14, 0);
    model.leftArm.add(medCross);
    const chestBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.06, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5 }),
    );
    chestBadge.position.set(-0.11, 0.42, 0.16);
    model.torso.add(chestBadge);
  }

  const rifle = createWeaponMesh(isMarcus ? 'rifle' : appearanceIndex === 2 ? 'marksman' : 'rifle');
  model.weaponSocket.add(rifle);
  return model;
}

export function createZombieModel(
  textures: ProceduralTextureSet,
  category: EnemyCategory,
  zone: ZoneId,
  customAccentHex?: number,
  zombieSubtype?: 'normal' | 'big' | 'fat',
): ArticulatedHumanoid {
  const subtype: 'normal' | 'big' | 'fat' =
    zombieSubtype ?? (category === 'giant' ? 'big' : 'normal');
  const root = new THREE.Group();
  const scale =
    category === 'boss'
      ? 2.2
      : subtype === 'fat'
      ? 1.56
      : subtype === 'big' || category === 'giant'
      ? 1.74
      : category === 'intelligent'
      ? 1.06
      : 1.0;

  root.add(createContactShadow(textures, (subtype === 'fat' ? 0.82 : 0.65) * scale));
  const hitFlashMeshes: THREE.Mesh[] = [];

  const skinHex =
    zone === 'dungeon_crystals'
      ? 0x4d6b7a
      : zone === 'dungeon_underworld'
      ? 0x594a6e
      : zone === 'dungeon_hell'
      ? 0x5c3329
      : zone === 'dungeon_frost'
      ? 0x678394
      : zone === 'dungeon_forest'
      ? 0x3b593c
      : zone === 'dungeon_biovault'
      ? 0x3f6e62
      : zone === 'dungeon_tomb'
      ? 0x6e5f46
      : zone === 'dungeon_stormfall'
      ? 0x465873
      : zone === 'dungeon_void'
      ? 0x4b3f6b
      : zone === 'dungeon_sanctuary'
      ? 0x6b603b
      : subtype === 'fat'
      ? 0x737d5e
      : subtype === 'big'
      ? 0x55644e
      : category === 'intelligent'
      ? 0x5e7459
      : 0x6c7a62;

  const clothHex =
    category === 'boss'
      ? 0x1b1820
      : subtype === 'fat'
      ? 0x4b3529
      : subtype === 'big' || category === 'giant'
      ? 0x332724
      : category === 'intelligent'
      ? 0x24313f
      : 0x444038;

  // Consistent per-archetype glowing eye colors across red, electric blue, green, and yellow/orange
  const archetypeEyeHex =
    category === 'boss'
      ? 0xff1f34
      : subtype === 'fat'
      ? 0x39ff14
      : subtype === 'big' || category === 'giant'
      ? 0xff9d00
      : category === 'intelligent'
      ? 0x00d8ff
      : 0xff2626;
  const eyeHex = customAccentHex ?? archetypeEyeHex;

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72, metalness: 0.05 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5c0, roughness: 0.58, metalness: 0.05 });
  const clothMat = new THREE.MeshStandardMaterial({
    color: clothHex,
    map: textures.fabricGrain,
    roughness: 0.86,
    metalness: 0.1,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeHex,
    emissive: eyeHex,
    emissiveIntensity: 2.3,
    roughness: 0.15,
    metalness: 0.05,
    toneMapped: false,
    fog: false,
  });
  const eyeHalos: THREE.Sprite[] = [];

  const hips = new THREE.Group();
  hips.position.y = (subtype === 'fat' ? 0.84 : 0.92) * scale;
  root.add(hips);

  const pelvisWidth = subtype === 'fat' ? 1.52 : subtype === 'big' ? 1.24 : 1.12;
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * scale, 0.17 * scale, 0.18 * scale, 10), clothMat);
  pelvis.scale.set(pelvisWidth, 1, subtype === 'fat' ? 1.15 : 0.72);
  hips.add(pelvis);

  const torso = new THREE.Group();
  torso.position.y = 0.1 * scale;
  hips.add(torso);

  if (subtype === 'fat') {
    // Big Fat Zombie: massive distended gut, wide rounded flab, stretched overall straps & thick neck jowls
    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27 * scale, 0.34 * scale, 0.56 * scale, 12),
      clothMat,
    );
    chest.scale.set(1.38, 1, 1.16);
    chest.position.y = 0.28 * scale;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36 * scale, 12, 10), skinMat);
    belly.scale.set(1.25, 0.92, 1.15);
    belly.position.set(0, 0.19 * scale, 0.16 * scale);
    const sideGutL = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 8, 8), skinMat);
    sideGutL.position.set(-0.28 * scale, 0.14 * scale, 0.05 * scale);
    const sideGutR = sideGutL.clone();
    sideGutR.position.x = 0.28 * scale;
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.09 * scale, 0.52 * scale, 0.06 * scale), clothMat);
    strapL.position.set(-0.18 * scale, 0.3 * scale, 0.33 * scale);
    const strapR = strapL.clone();
    strapR.position.x = 0.18 * scale;
    torso.add(chest, belly, sideGutL, sideGutR, strapL, strapR);
    hitFlashMeshes.push(chest, belly);
  } else {
    const widthBoost = subtype === 'big' || category === 'giant' || category === 'boss' ? 1.32 : 1.0;
    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * scale * widthBoost, 0.18 * scale * widthBoost, 0.54 * scale, 10),
      clothMat,
    );
    chest.scale.set(1.08, 1, 0.72);
    chest.position.y = 0.28 * scale;
    torso.add(chest);
    hitFlashMeshes.push(chest);

    if (subtype === 'big') {
      // Big Zombie: muscular shoulder boulders & spine bone plates
      const trapL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 * scale, 0), skinMat);
      trapL.position.set(-0.28 * scale, 0.51 * scale, 0);
      const trapR = trapL.clone();
      trapR.position.x = 0.28 * scale;
      torso.add(trapL, trapR);
      hitFlashMeshes.push(trapL, trapR);
      for (let b = 0; b < 3; b++) {
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.055 * scale, 0.22 * scale, 5), boneMat);
        ridge.position.set(0, (0.28 + b * 0.12) * scale, -0.17 * scale);
        ridge.rotation.x = -0.5;
        torso.add(ridge);
      }
    } else {
      // Normal/Stalker exposed ribcage detail
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.026 * scale, 0.04 * scale), boneMat);
        rib.position.set(0.03 * scale, (0.24 + r * 0.085) * scale, 0.155 * scale);
        rib.rotation.z = 0.08;
        torso.add(rib);
      }
    }
  }

  if (category === 'boss' || zone === 'dungeon_crystals' || zone === 'dungeon_frost') {
    const spikeMat = new THREE.MeshStandardMaterial({
      color: eyeHex,
      emissive: eyeHex,
      emissiveIntensity: category === 'boss' ? 1.2 : 0.65,
      roughness: 0.2,
      metalness: 0.4,
    });
    const spikeCount = category === 'boss' ? 5 : 2;
    for (let i = 0; i < spikeCount; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085 * scale, 0.34 * scale, 5), spikeMat);
      spike.position.set(((i - (spikeCount - 1) / 2) * 0.15) * scale, 0.56 * scale, -0.09 * scale);
      spike.rotation.x = -0.35;
      torso.add(spike);
    }
  }

  const head = new THREE.Group();
  head.position.y = (subtype === 'fat' ? 0.58 : 0.6) * scale;
  torso.add(head);

  const skull = new THREE.Mesh(
    new THREE.SphereGeometry((subtype === 'fat' ? 0.18 : 0.145) * scale, 12, 10),
    skinMat,
  );
  skull.scale.set(subtype === 'fat' ? 1.18 : 0.95, subtype === 'fat' ? 0.94 : 1.05, 0.98);
  skull.position.y = 0.18 * scale;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.029 * scale, 6, 6), eyeMat);
  eyeL.position.set(-(subtype === 'fat' ? 0.068 : 0.055) * scale, 0.2 * scale, (subtype === 'fat' ? 0.162 : 0.132) * scale);
  const eyeR = eyeL.clone();
  eyeR.position.x = (subtype === 'fat' ? 0.068 : 0.055) * scale;
  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry((subtype === 'fat' ? 0.22 : 0.16) * scale, 0.085 * scale, 0.16 * scale),
    skinMat,
  );
  jaw.position.set(0, 0.06 * scale, 0.04 * scale);
  head.add(skull, eyeL, eyeR, jaw);
  attachEyeGlow(head, eyeMat, eyeL, scale, textures, eyeHalos, 0.19, 0.008);
  attachEyeGlow(head, eyeMat, eyeR, scale, textures, eyeHalos, 0.19, 0.008);
  hitFlashMeshes.push(skull);

  if (subtype === 'big') {
    const tuskL = new THREE.Mesh(new THREE.ConeGeometry(0.022 * scale, 0.09 * scale, 5), boneMat);
    tuskL.position.set(-0.055 * scale, 0.09 * scale, 0.14 * scale);
    const tuskR = tuskL.clone();
    tuskR.position.x = 0.055 * scale;
    head.add(tuskL, tuskR);
  }

  const armSpread = subtype === 'fat' ? 0.45 : subtype === 'big' || category === 'giant' || category === 'boss' ? 0.38 : 0.28;
  const armThick = subtype === 'fat' ? 1.48 : subtype === 'big' ? 1.32 : 1.0;

  const makeArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const arm = new THREE.Group();
    arm.position.set(side * armSpread * scale, 0.48 * scale, 0);
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066 * scale * armThick, 0.056 * scale * armThick, 0.26 * scale, 8),
      clothMat,
    );
    upper.position.y = -0.13 * scale;
    const forearm = new THREE.Group();
    forearm.position.y = -0.26 * scale;
    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052 * scale * armThick, 0.044 * scale * armThick, 0.24 * scale, 8),
      skinMat,
    );
    lower.position.y = -0.12 * scale;
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.058 * scale * armThick, 7, 7), skinMat);
    fist.position.y = -0.25 * scale;
    arm.add(upper, forearm);
    forearm.add(lower, fist);
    hitFlashMeshes.push(upper, lower);
    return [arm, forearm];
  };

  const [leftArm, leftForearm] = makeArm(-1);
  const [rightArm, rightForearm] = makeArm(1);
  leftArm.rotation.x = -1.1;
  rightArm.rotation.x = -1.1;
  torso.add(leftArm, rightArm);

  const weaponSocket = new THREE.Group();
  rightForearm.add(weaponSocket);

  const legSpread = subtype === 'fat' ? 0.19 : 0.125;
  const legThick = subtype === 'fat' ? 1.45 : subtype === 'big' ? 1.24 : 1.0;
  const legLen = subtype === 'fat' ? 0.38 : 0.42;

  const makeLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const leg = new THREE.Group();
    leg.position.set(side * legSpread * scale, -0.05 * scale, 0);
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088 * scale * legThick, 0.072 * scale * legThick, legLen * scale, 8),
      clothMat,
    );
    thigh.position.y = -(legLen * 0.5) * scale;
    const shinGrp = new THREE.Group();
    shinGrp.position.y = -legLen * scale;
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * scale * legThick, 0.056 * scale * legThick, legLen * scale, 8),
      skinMat,
    );
    shin.position.y = -(legLen * 0.5) * scale;
    shinGrp.add(shin);
    leg.add(thigh, shinGrp);
    hitFlashMeshes.push(thigh);
    return [leg, shinGrp];
  };

  const [leftLeg, leftShin] = makeLeg(-1);
  const [rightLeg, rightShin] = makeLeg(1);
  hips.add(leftLeg, rightLeg);

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && o.name !== 'shadow') {
      // Only primary silhouette limbs/torso/head cast shadows; skip eyes/teeth/ribs/spikes for higher mobile FPS
      const isPrimary = hitFlashMeshes.includes(mesh);
      mesh.castShadow = isPrimary;
      mesh.receiveShadow = isPrimary;
    }
  });

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    weaponSocket,
    hitFlashMeshes,
    animTime: Math.random() * 10,
    shootRecoil: 0,
    hitTimer: 0,
    collectTimer: 0,
    reloadTimer: 0,
    victoryTimer: 0,
    jumpLandSquash: 0,
    wasGrounded: true,
    isZombie: true,
    zombieSubtype: subtype,
    variantSeed: Math.random() * Math.PI * 2,
    staggerTimer: 0,
    recoverTimer: 0,
    attackTimer: 0,
    attackDuration: 0,
    attackVariant: 0,
    eyeMaterial: eyeMat,
    eyeHalos,
    eyeBaseHex: eyeHex,
  };
}

/**
 * Unique Apex Mutant Boss model: hunched asymmetrical mutated brute with
 * glowing bio-hazard spines, bulging toxic sacs, and oversized clawed gauntlet.
 */
export function createMutantBossModel(textures: ProceduralTextureSet): ArticulatedHumanoid {
  const root = new THREE.Group();
  const scale = 2.35;
  root.add(createContactShadow(textures, 0.85 * scale));
  const hitFlashMeshes: THREE.Mesh[] = [];

  const fleshMat = new THREE.MeshStandardMaterial({
    color: 0x43593f,
    map: textures.fabricGrain,
    roughness: 0.68,
    metalness: 0.08,
  });
  const chitinMat = new THREE.MeshStandardMaterial({
    color: 0x222923,
    roughness: 0.45,
    metalness: 0.35,
  });
  const bioGlowMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x65a30d,
    emissiveIntensity: 1.8,
    roughness: 0.22,
    metalness: 0.2,
  });
  const mutantEyeHex = 0x44ff1a;
  const eyeMat = new THREE.MeshStandardMaterial({
    color: mutantEyeHex,
    emissive: mutantEyeHex,
    emissiveIntensity: 2.5,
    roughness: 0.15,
    toneMapped: false,
    fog: false,
  });
  const eyeHalos: THREE.Sprite[] = [];

  const hips = new THREE.Group();
  hips.position.y = 0.92 * scale;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.2 * scale, 0.22 * scale, 10), chitinMat);
  pelvis.scale.set(1.2, 1, 0.82);
  hips.add(pelvis);

  const torso = new THREE.Group();
  torso.position.y = 0.1 * scale;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * scale, 0.23 * scale, 0.6 * scale, 12), fleshMat);
  chest.scale.set(1.22, 1, 0.84);
  chest.position.y = 0.32 * scale;
  chest.rotation.x = 0.12;
  torso.add(chest);
  hitFlashMeshes.push(chest);

  // Bulging mutated shoulder hump + glowing bio-sacs along spine
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 10, 10), chitinMat);
  hump.position.set(0.16 * scale, 0.56 * scale, -0.06 * scale);
  torso.add(hump);
  hitFlashMeshes.push(hump);

  for (let i = 0; i < 6; i++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.075 * scale, 0.36 * scale, 6), bioGlowMat);
    spine.position.set(((i % 2 === 0 ? -1 : 1) * 0.11) * scale, (0.26 + i * 0.08) * scale, -0.22 * scale);
    spine.rotation.x = -0.68;
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.085 * scale, 8, 8), bioGlowMat);
    sac.position.set((i - 2.5) * 0.11 * scale, 0.45 * scale, 0.16 * scale);
    torso.add(spine, sac);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.62 * scale, 0.08 * scale);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 * scale, 1), fleshMat);
  skull.scale.set(1.05, 0.92, 1.15);
  skull.position.y = 0.16 * scale;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 6, 6), eyeMat);
  eyeL.position.set(-0.072 * scale, 0.2 * scale, 0.168 * scale);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.072 * scale;
  const eyeThird = eyeL.clone();
  eyeThird.scale.setScalar(0.78);
  eyeThird.position.set(0.02 * scale, 0.265 * scale, 0.158 * scale);
  const tuskL = new THREE.Mesh(new THREE.ConeGeometry(0.025 * scale, 0.12 * scale, 5), chitinMat);
  tuskL.position.set(-0.07 * scale, 0.09 * scale, 0.18 * scale);
  tuskL.rotation.x = 0.35;
  const tuskR = tuskL.clone();
  tuskR.position.x = 0.07 * scale;
  head.add(skull, eyeL, eyeR, eyeThird, tuskL, tuskR);
  attachEyeGlow(head, eyeMat, eyeL, scale, textures, eyeHalos, 0.21, 0.008);
  attachEyeGlow(head, eyeMat, eyeR, scale, textures, eyeHalos, 0.21, 0.008);
  attachEyeGlow(head, eyeMat, eyeThird, scale, textures, eyeHalos, 0.16, 0.008);
  hitFlashMeshes.push(skull);

  const makeMutantArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const arm = new THREE.Group();
    const bulk = side === 1 ? 1.38 : 0.96; // Asymmetrical massive right smash arm
    arm.position.set(side * 0.44 * scale, 0.52 * scale, 0);
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095 * scale * bulk, 0.08 * scale * bulk, 0.3 * scale, 8),
      fleshMat,
    );
    upper.position.y = -0.15 * scale;
    const forearm = new THREE.Group();
    forearm.position.y = -0.3 * scale;
    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085 * scale * bulk, 0.07 * scale * bulk, 0.28 * scale, 8),
      chitinMat,
    );
    lower.position.y = -0.14 * scale;
    arm.add(upper, forearm);
    forearm.add(lower);

    // Razor claws
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.024 * scale * bulk, 0.16 * scale * bulk, 5), bioGlowMat);
      claw.rotation.x = Math.PI;
      claw.position.set(c * 0.045 * scale * bulk, -0.34 * scale, 0.03 * scale);
      forearm.add(claw);
    }
    hitFlashMeshes.push(upper, lower);
    return [arm, forearm];
  };

  const [leftArm, leftForearm] = makeMutantArm(-1);
  const [rightArm, rightForearm] = makeMutantArm(1);
  torso.add(leftArm, rightArm);

  const weaponSocket = new THREE.Group();
  rightForearm.add(weaponSocket);

  const makeMutantLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17 * scale, -0.04 * scale, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115 * scale, 0.095 * scale, 0.42 * scale, 8), fleshMat);
    thigh.position.y = -0.21 * scale;
    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.42 * scale;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * scale, 0.075 * scale, 0.42 * scale, 8), chitinMat);
    shin.position.y = -0.21 * scale;
    shinGrp.add(shin);
    leg.add(thigh, shinGrp);
    hitFlashMeshes.push(thigh);
    return [leg, shinGrp];
  };

  const [leftLeg, leftShin] = makeMutantLeg(-1);
  const [rightLeg, rightShin] = makeMutantLeg(1);
  hips.add(leftLeg, rightLeg);

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name !== 'shadow') {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    weaponSocket,
    hitFlashMeshes,
    animTime: Math.random() * 10,
    shootRecoil: 0,
    hitTimer: 0,
    collectTimer: 0,
    reloadTimer: 0,
    victoryTimer: 0,
    jumpLandSquash: 0,
    wasGrounded: true,
    isZombie: true,
    variantSeed: Math.random() * Math.PI * 2,
    staggerTimer: 0,
    recoverTimer: 0,
    attackTimer: 0,
    attackDuration: 0,
    attackVariant: 0,
    eyeMaterial: eyeMat,
    eyeHalos,
    eyeBaseHex: mutantEyeHex,
  };
}

/**
 * Unique Zombie King Sovereign Boss model: towering armored undead warlord with
 * spiked obsidian-and-gold crown, royal crimson cape, heavy pauldrons & runed greatsword.
 */
export function createZombieKingModel(textures: ProceduralTextureSet): ArticulatedHumanoid {
  const root = new THREE.Group();
  const scale = 2.55;
  root.add(createContactShadow(textures, 0.92 * scale));
  const hitFlashMeshes: THREE.Mesh[] = [];

  const royalSkinMat = new THREE.MeshStandardMaterial({ color: 0x3d3b4d, roughness: 0.62, metalness: 0.15 });
  const obsidianArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1b1726,
    metalness: 0.85,
    roughness: 0.26,
  });
  const crownGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.18,
  });
  const crimsonRuneMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0xa855f7,
    emissiveIntensity: 2.0,
    roughness: 0.18,
  });
  const kingEyeHex = 0xff2244;
  const eyeMat = new THREE.MeshStandardMaterial({
    color: kingEyeHex,
    emissive: kingEyeHex,
    emissiveIntensity: 2.6,
    roughness: 0.15,
    toneMapped: false,
    fog: false,
  });
  const eyeHalos: THREE.Sprite[] = [];
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x581c2b,
    map: textures.fabricGrain,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.94 * scale;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.2 * scale, 0.2 * scale, 10), obsidianArmorMat);
  pelvis.scale.set(1.2, 1, 0.78);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23 * scale, 0.23 * scale, 0.06 * scale, 10), crownGoldMat);
  belt.scale.set(1.2, 1, 0.8);
  belt.position.y = 0.07 * scale;
  hips.add(pelvis, belt);

  const torso = new THREE.Group();
  torso.position.y = 0.1 * scale;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.31 * scale, 0.22 * scale, 0.58 * scale, 12), obsidianArmorMat);
  chest.scale.set(1.16, 1, 0.78);
  chest.position.y = 0.3 * scale;
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095 * scale, 0), crimsonRuneMat);
  chestCore.position.set(0, 0.36 * scale, 0.22 * scale);

  // Heavy royal spiked pauldrons
  const pauldronL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15 * scale, 0), obsidianArmorMat);
  pauldronL.position.set(-0.34 * scale, 0.54 * scale, 0);
  const pauldronTrimL = new THREE.Mesh(new THREE.ConeGeometry(0.05 * scale, 0.24 * scale, 5), crownGoldMat);
  pauldronTrimL.position.set(-0.38 * scale, 0.68 * scale, 0);
  pauldronTrimL.rotation.z = 0.45;
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.34 * scale;
  const pauldronTrimR = pauldronTrimL.clone();
  pauldronTrimR.position.x = 0.38 * scale;
  pauldronTrimR.rotation.z = -0.45;

  // Tattered Royal Mantle / Cape
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.68 * scale, 1.08 * scale, 2, 2), capeMat);
  cape.position.set(0, 0.02 * scale, -0.22 * scale);
  cape.rotation.x = 0.12;

  torso.add(chest, chestCore, pauldronL, pauldronR, pauldronTrimL, pauldronTrimR, cape);
  hitFlashMeshes.push(chest, pauldronL, pauldronR);

  // Crowned Sovereign Skull Head
  const head = new THREE.Group();
  head.position.y = 0.62 * scale;
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155 * scale, 12, 10), royalSkinMat);
  skull.scale.set(0.95, 1.08, 1.0);
  skull.position.y = 0.18 * scale;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.03 * scale, 6, 6), eyeMat);
  eyeL.position.set(-0.056 * scale, 0.21 * scale, 0.142 * scale);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.056 * scale;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15 * scale, 0.08 * scale, 0.15 * scale), obsidianArmorMat);
  jaw.position.set(0, 0.07 * scale, 0.04 * scale);

  // Royal Spiked Gold Crown
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.32 * scale, 0);
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.165 * scale, 0.15 * scale, 0.08 * scale, 12), crownGoldMat);
  crownGroup.add(crownBand);
  for (let s = 0; s < 7; s++) {
    const ang = (s / 7) * Math.PI * 2;
    const spikeH = s === 0 ? 0.2 * scale : 0.13 * scale;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032 * scale, spikeH, 5), crownGoldMat);
    spike.position.set(Math.sin(ang) * 0.145 * scale, 0.04 * scale + spikeH * 0.4, Math.cos(ang) * 0.145 * scale);
    crownGroup.add(spike);
  }
  const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038 * scale, 0), crimsonRuneMat);
  crownGem.position.set(0, 0.04 * scale, 0.165 * scale);
  crownGroup.add(crownGem);

  head.add(skull, eyeL, eyeR, jaw, crownGroup);
  attachEyeGlow(head, eyeMat, eyeL, scale, textures, eyeHalos, 0.21, 0.008);
  attachEyeGlow(head, eyeMat, eyeR, scale, textures, eyeHalos, 0.21, 0.008);
  hitFlashMeshes.push(skull);

  const makeRoyalArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.36 * scale, 0.5 * scale, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.078 * scale, 0.068 * scale, 0.28 * scale, 8), obsidianArmorMat);
    upper.position.y = -0.14 * scale;
    const forearm = new THREE.Group();
    forearm.position.y = -0.28 * scale;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.068 * scale, 0.056 * scale, 0.26 * scale, 8), obsidianArmorMat);
    lower.position.y = -0.13 * scale;
    const gauntletTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.074 * scale, 0.068 * scale, 0.05 * scale, 8), crownGoldMat);
    gauntletTrim.position.y = -0.22 * scale;
    arm.add(upper, forearm);
    forearm.add(lower, gauntletTrim);
    hitFlashMeshes.push(upper, lower);
    return [arm, forearm];
  };

  const [leftArm, leftForearm] = makeRoyalArm(-1);
  const [rightArm, rightForearm] = makeRoyalArm(1);
  torso.add(leftArm, rightArm);

  // Royal Runed Greatsword mounted to right hand
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.26 * scale, 0.04 * scale);
  weaponSocket.rotation.x = Math.PI / 2;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.025 * scale, 0.26 * scale, 8), obsidianArmorMat);
  hilt.rotation.x = Math.PI / 2;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.045 * scale, 0.05 * scale), crownGoldMat);
  guard.position.z = 0.14 * scale;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.095 * scale, 0.028 * scale, 0.95 * scale), obsidianArmorMat);
  blade.position.z = 0.62 * scale;
  const runeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04 * scale, 0.036 * scale, 0.85 * scale), crimsonRuneMat);
  runeEdge.position.z = 0.62 * scale;
  weaponSocket.add(hilt, guard, blade, runeEdge);
  rightForearm.add(weaponSocket);

  const makeRoyalLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14 * scale, -0.05 * scale, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.096 * scale, 0.082 * scale, 0.42 * scale, 8), obsidianArmorMat);
    thigh.position.y = -0.21 * scale;
    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.42 * scale;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.065 * scale, 0.42 * scale, 8), obsidianArmorMat);
    shin.position.y = -0.21 * scale;
    const greaveTrim = new THREE.Mesh(new THREE.SphereGeometry(0.075 * scale, 8, 8), crownGoldMat);
    shinGrp.add(shin, greaveTrim);
    leg.add(thigh, shinGrp);
    hitFlashMeshes.push(thigh);
    return [leg, shinGrp];
  };

  const [leftLeg, leftShin] = makeRoyalLeg(-1);
  const [rightLeg, rightShin] = makeRoyalLeg(1);
  hips.add(leftLeg, rightLeg);

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name !== 'shadow') {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    weaponSocket,
    hitFlashMeshes,
    animTime: Math.random() * 10,
    shootRecoil: 0,
    hitTimer: 0,
    collectTimer: 0,
    reloadTimer: 0,
    victoryTimer: 0,
    jumpLandSquash: 0,
    wasGrounded: true,
    isZombie: true,
    variantSeed: Math.random() * Math.PI * 2,
    staggerTimer: 0,
    recoverTimer: 0,
    attackTimer: 0,
    attackDuration: 0,
    attackVariant: 0,
    eyeMaterial: eyeMat,
    eyeHalos,
    eyeBaseHex: kingEyeHex,
  };
}

export function createChestModel(tier: 'common' | 'rare' | 'epic' | 'legendary'): {
  group: THREE.Group;
  lid: THREE.Group;
} {
  const group = new THREE.Group();
  const baseColor =
    tier === 'legendary'
      ? 0xf59e0b
      : tier === 'epic'
      ? 0xa855f7
      : tier === 'rare'
      ? 0x38bdf8
      : 0x78553a;
  const trimColor = tier === 'common' ? 0x64748b : 0xfef08a;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    metalness: tier === 'common' ? 0.15 : 0.65,
    roughness: tier === 'common' ? 0.78 : 0.3,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    metalness: 0.85,
    roughness: 0.25,
    emissive: tier === 'common' ? 0x000000 : baseColor,
    emissiveIntensity: tier === 'common' ? 0 : 0.35,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.76), bodyMat);
  base.position.y = 0.275;
  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.8), trimMat);
  bandL.position.set(-0.36, 0.29, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.36;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.08), trimMat);
  lock.position.set(0, 0.45, 0.39);
  group.add(base, bandL, bandR, lock);

  const lid = new THREE.Group();
  lid.position.set(0, 0.55, -0.38);
  const lidBox = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.78), bodyMat);
  lidBox.position.set(0, 0.11, 0.38);
  const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.8), trimMat);
  lidTrim.position.set(0, 0.04, 0.38);
  lid.add(lidBox, lidTrim);
  group.add(lid);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { group, lid };
}

export type DropShapeKind = 'crate' | 'plank' | 'herb' | 'orb' | 'crystal' | 'bigCrystal' | 'skull' | 'essence' | 'relic';

export interface DropGeometryBank {
  geometries: Record<DropShapeKind, THREE.BufferGeometry>;
  dispose: () => void;
}

export function createDropGeometries(): DropGeometryBank {
  const crystal = new THREE.ConeGeometry(0.18, 0.56, 5);
  crystal.translate(0, 0.04, 0);

  const bigCrystal = new THREE.OctahedronGeometry(0.42, 0);
  bigCrystal.scale(0.8, 1.45, 0.8);

  const crate = new THREE.BoxGeometry(0.36, 0.28, 0.36);
  const plank = new THREE.BoxGeometry(0.48, 0.14, 0.24);
  const herb = new THREE.ConeGeometry(0.24, 0.42, 5);
  const orb = new THREE.SphereGeometry(0.24, 10, 8);
  const skull = new THREE.DodecahedronGeometry(0.25, 0);
  skull.scale(0.95, 1.08, 1.05);
  const essence = new THREE.IcosahedronGeometry(0.27, 0);
  const relic = new THREE.TorusGeometry(0.22, 0.08, 8, 14);

  const geometries: Record<DropShapeKind, THREE.BufferGeometry> = {
    crate,
    plank,
    herb,
    orb,
    crystal,
    bigCrystal,
    skull,
    essence,
    relic,
  };

  return {
    geometries,
    dispose: () => {
      Object.values(geometries).forEach((g) => g.dispose());
    },
  };
}

export type ProjectileKind = 'pistol' | 'rifle' | 'shotgun' | 'sniper' | 'heavy' | 'launcher' | 'spit';

export interface ProjectileGeometryBank {
  geometries: Record<ProjectileKind, THREE.BufferGeometry>;
  dispose: () => void;
}

function makeOgiveBulletGeo(radius: number, bodyLen: number, tipLen: number): THREE.BufferGeometry {
  const half = (bodyLen + tipLen) * 0.5;
  const pts = [
    new THREE.Vector2(0.001, -half),
    new THREE.Vector2(radius * 0.88, -half),
    new THREE.Vector2(radius, -half + bodyLen * 0.2),
    new THREE.Vector2(radius, -half + bodyLen),
    new THREE.Vector2(radius * 0.62, -half + bodyLen + tipLen * 0.55),
    new THREE.Vector2(0.001, -half + bodyLen + tipLen),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.rotateX(Math.PI / 2); // Point bullet nose strictly along +Z
  return geo;
}

export function createProjectileGeometries(): ProjectileGeometryBank {
  const pistol = makeOgiveBulletGeo(0.055, 0.22, 0.14);
  const rifle = makeOgiveBulletGeo(0.048, 0.34, 0.22);
  const shotgun = makeOgiveBulletGeo(0.052, 0.16, 0.12);
  const sniper = makeOgiveBulletGeo(0.052, 0.44, 0.28);
  const heavy = makeOgiveBulletGeo(0.072, 0.38, 0.22);

  // Tapered Rocket / Shell geometry along +Z
  const launcherPts = [
    new THREE.Vector2(0.11, -0.34),
    new THREE.Vector2(0.075, -0.26),
    new THREE.Vector2(0.095, -0.18),
    new THREE.Vector2(0.095, 0.18),
    new THREE.Vector2(0.055, 0.32),
    new THREE.Vector2(0.001, 0.42),
  ];
  const launcher = new THREE.LatheGeometry(launcherPts, 8);
  launcher.rotateX(Math.PI / 2);

  // Jagged infected bio-shard / acid bolt along +Z
  const spit = new THREE.OctahedronGeometry(0.12, 0);
  spit.scale(0.8, 0.8, 1.9);

  const geometries: Record<ProjectileKind, THREE.BufferGeometry> = {
    pistol,
    rifle,
    shotgun,
    sniper,
    heavy,
    launcher,
    spit,
  };

  return {
    geometries,
    dispose: () => {
      Object.values(geometries).forEach((g) => g.dispose());
    },
  };
}

/**
 * Unique Early Mini-Boss: The Scrapyard Enforcer (Lv-4 Scrap-Armored Riot Warden).
 * Distinct silhouette from milestone bosses & regular zombies: asymmetrical scrap pauldrons,
 * welded iron grate mask with glowing amber visor slit, and heavy iron rebar club.
 */
export function createEarlyMiniBossModel(textures: ProceduralTextureSet): ArticulatedHumanoid {
  const miniEyeHex = 0xff8c00;
  const model = createZombieModel(textures, 'giant', 'overworld', miniEyeHex, 'big');
  const scale = 1.7;

  if (model.eyeHalos) {
    for (const h of model.eyeHalos) {
      h.parent?.remove(h);
      (h.material as THREE.SpriteMaterial).dispose();
    }
  }

  const scrapMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    map: textures.corrugatedMetal,
    metalness: 0.78,
    roughness: 0.38,
  });
  const rustPlateMat = new THREE.MeshStandardMaterial({
    color: 0x7c3b22,
    metalness: 0.55,
    roughness: 0.58,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: miniEyeHex,
    emissive: miniEyeHex,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    toneMapped: false,
    fog: false,
  });

  // Scrap Riot Pauldron + Spikes
  const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.22 * scale, 0.28 * scale), rustPlateMat);
  pauldron.position.set(0.38 * scale, 0.55 * scale, 0);
  pauldron.rotation.z = -0.25;
  const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.05 * scale, 0.24 * scale, 5), scrapMat);
  spike1.position.set(0.45 * scale, 0.72 * scale, 0);
  spike1.rotation.z = -0.35;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44 * scale, 0.38 * scale, 0.08 * scale), scrapMat);
  chestPlate.position.set(0, 0.33 * scale, 0.17 * scale);
  model.torso.add(pauldron, spike1, chestPlate);
  model.hitFlashMeshes.push(pauldron, chestPlate);

  // Welded Mask + Glowing Visor Slit + Dual Glowing Eye Cores
  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.15 * scale, 0.22 * scale, 8), scrapMat);
  mask.position.set(0, 0.16 * scale, 0.03 * scale);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.04 * scale, 0.06 * scale), visorMat);
  slit.position.set(0, 0.2 * scale, 0.16 * scale);
  const visorHalos: THREE.Sprite[] = [];
  const eyeCoreL = new THREE.Mesh(new THREE.SphereGeometry(0.028 * scale, 6, 6), visorMat);
  eyeCoreL.position.set(-0.056 * scale, 0.2 * scale, 0.198 * scale);
  const eyeCoreR = eyeCoreL.clone();
  eyeCoreR.position.x = 0.056 * scale;
  model.head.add(mask, slit, eyeCoreL, eyeCoreR);
  attachEyeGlow(model.head, visorMat, eyeCoreL, scale, textures, visorHalos, 0.22, 0.01);
  attachEyeGlow(model.head, visorMat, eyeCoreR, scale, textures, visorHalos, 0.22, 0.01);
  model.eyeMaterial = visorMat;
  model.eyeHalos = visorHalos;
  model.eyeBaseHex = miniEyeHex;

  // Heavy Iron Pipe / Rebar Mace attached to right forearm
  const maceHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.038 * scale, 0.042 * scale, 0.9 * scale, 8), scrapMat);
  maceHandle.rotation.x = Math.PI / 2;
  maceHandle.position.set(0, -0.24 * scale, 0.32 * scale);
  const maceHead = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.18 * scale, 0.28 * scale), rustPlateMat);
  maceHead.position.set(0, -0.24 * scale, 0.72 * scale);
  model.rightForearm.add(maceHandle, maceHead);

  return model;
}

/**
 * Interactive Hidden Military Weapon Cache Pedestal (first rare weapon discovery).
 */
export function createRareWeaponCacheModel(textures: ProceduralTextureSet): {
  group: THREE.Group;
  floatingRifle: THREE.Object3D;
} {
  const group = new THREE.Group();
  const caseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: textures.corrugatedMetal,
    metalness: 0.7,
    roughness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.4,
    metalness: 0.4,
    roughness: 0.2,
  });

  const ped = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.95), caseMat);
  ped.position.y = 0.225;
  ped.castShadow = true;
  ped.receiveShadow = true;

  const openLid = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.92), caseMat);
  openLid.position.set(0, 0.85, -0.45);
  openLid.rotation.x = -1.15;
  openLid.castShadow = true;

  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.06), trimMat);
  strip.position.set(0, 0.34, 0.47);

  const floatingRifle = createWeaponMesh('valkyrie_carbine');
  floatingRifle.scale.setScalar(1.35);
  floatingRifle.position.set(0, 0.92, -0.15);
  floatingRifle.rotation.y = Math.PI / 2;

  group.add(ped, openLid, strip, floatingRifle);
  return { group, floatingRifle };
}

export interface DirtBikeModel {
  group: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  headlightBeam: THREE.Mesh;
}

export function createDirtBikeModel(textures: ProceduralTextureSet, repaired = false): DirtBikeModel {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: repaired ? 0xea580c : 0x57534e,
    roughness: repaired ? 0.35 : 0.78,
    metalness: 0.45,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    map: textures.corrugatedMetal,
    metalness: 0.78,
    roughness: 0.34,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.08 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.82 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: repaired ? 0xfef08a : 0x475569,
    emissive: repaired ? 0xfacc15 : 0x000000,
    emissiveIntensity: repaired ? 1.8 : 0,
  });

  const makeWheel = (zPos: number): THREE.Group => {
    const w = new THREE.Group();
    w.position.set(0, 0.36, zPos);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.095, 10, 18), tireMat);
    tire.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10), metalMat);
    hub.rotation.z = Math.PI / 2;
    w.add(tire, hub);
    return w;
  };

  const frontWheel = makeWheel(0.76);
  const rearWheel = makeWheel(-0.74);

  // Chassis + tank + seat + engine block + exhaust
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.56), metalMat);
  engine.position.set(0, 0.48, -0.04);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.55), frameMat);
  tank.position.set(0, 0.84, 0.2);
  tank.rotation.x = 0.16;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.72), seatMat);
  seat.position.set(0, 0.78, -0.34);
  seat.rotation.x = -0.08;
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.84, 8), metalMat);
  fork.position.set(0, 0.74, 0.62);
  fork.rotation.x = -0.36;
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), metalMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.12, 0.48);
  const fenderFront = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.42), frameMat);
  fenderFront.position.set(0, 0.74, 0.78);
  fenderFront.rotation.x = 0.22;
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.75, 8), metalMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.22, 0.44, -0.45);
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.12, 10), lampMat);
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.96, 0.64);
  const headlightBeam = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 4.4, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.14, depthWrite: false }),
  );
  headlightBeam.rotation.x = -Math.PI / 2;
  headlightBeam.position.set(0, 0.9, 2.85);
  headlightBeam.visible = repaired;

  group.add(frontWheel, rearWheel, engine, tank, seat, fork, handlebar, fenderFront, exhaust, headlight, headlightBeam);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== headlightBeam) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { group, frontWheel, rearWheel, headlightBeam };
}

export function createThrowableModel(kind: 'grenade' | 'molotov' | 'decoy'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'grenade') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x3f6212, metalness: 0.55, roughness: 0.45 }),
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.8 }),
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 }),
    );
    cap.position.y = 0.18;
    g.add(body, band, cap);
  } else if (kind === 'molotov') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: 0xb45309, emissive: 0x9a3412, emissiveIntensity: 0.45, roughness: 0.25 }),
    );
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.06, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.3 }),
    );
    neck.position.y = 0.22;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf97316, emissiveIntensity: 2.2 }),
    );
    flame.position.y = 0.34;
    g.add(bottle, neck, flame);
  } else {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 }),
    );
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.4 }),
    );
    beacon.position.y = 0.22;
    g.add(tube, beacon);
  }
  return g;
}

export function createBarbedWireModel(): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x57534e, metalness: 0.65, roughness: 0.45 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.3 });
  [-1.2, 0, 1.2].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.85, 6), postMat);
    post.position.set(px, 0.425, 0);
    g.add(post);
  });
  for (let i = -2; i <= 2; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 6, 12), wireMat);
    coil.position.set(i * 0.55, 0.42, 0);
    coil.rotation.y = Math.PI / 2 + (i % 2) * 0.35;
    g.add(coil);
  }
  return g;
}

export function createShockPylonModel(): { group: THREE.Group; orb: THREE.Mesh } {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.35 });
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.82, roughness: 0.28 });
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.4, 8), baseMat);
  plinth.position.y = 0.2;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.2, 10), baseMat);
  mast.position.y = 1.4;
  group.add(plinth, mast);
  for (let r = 0; r < 3; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24 - r * 0.02, 0.045, 6, 14), coilMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.65 + r * 0.28;
    group.add(ring);
  }
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), orbMat);
  orb.position.y = 2.68;
  group.add(orb);
  return { group, orb };
}

export function createBlastMineModel(): THREE.Group {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.38 }),
  );
  plate.position.y = 0.055;
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 2.3 }),
  );
  led.position.y = 0.125;
  g.add(plate, led);
  return g;
}

export function createWanderingMerchantModel(textures: ProceduralTextureSet): ArticulatedHumanoid {
  const model = createSurvivorModel(textures, false);
  const packMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, map: textures.fabricGrain, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.25 });
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.32), packMat);
  backpack.position.set(0, 0.32, -0.28);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.0,
  }));
  lantern.position.set(0.24, 0.64, -0.34);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.34), brassMat);
  trim.position.set(0, 0.52, -0.28);
  model.torso.add(backpack, trim, lantern);
  return model;
}

export function createBossTrophyMesh(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.48, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75 }),
  );
  const skull = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.14, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.55,
      metalness: 0.45,
      roughness: 0.28,
    }),
  );
  skull.position.z = 0.11;
  g.add(plaque, skull);
  return g;
}

/**
 * Dedicated factory for all 10 unique Dungeon Boss rigs (Skeleton King, Molten Lava/Axe Demon,
 * Elf Mage with Arcane Staff, Crystal Guardian, Frost Titan, Biohazard Mutant, Tomb Guardian,
 * Thunder Colossus, Void Devourer, and Eternal Guardian).
 */
export function createDungeonBossModel(textures: ProceduralTextureSet, zone: ZoneId): ArticulatedHumanoid {
  if (zone === 'dungeon_biovault') {
    const mutant = createMutantBossModel(textures);
    mutant.zombieSubtype = 'boss';
    return mutant;
  }

  const root = new THREE.Group();
  const scale = zone === 'dungeon_forest' ? 2.15 : 2.55;
  root.add(createContactShadow(textures, 0.9 * scale));
  const hitFlashMeshes: THREE.Mesh[] = [];

  const isSkeleton = zone === 'dungeon_underworld' || zone === 'dungeon_tomb';
  const isElfMage = zone === 'dungeon_forest';
  const isLavaAxe = zone === 'dungeon_hell';
  const isFrost = zone === 'dungeon_frost';
  const isCrystal = zone === 'dungeon_crystals';
  const isStorm = zone === 'dungeon_stormfall';
  const isVoid = zone === 'dungeon_void';
  const isSanctuary = zone === 'dungeon_sanctuary';

  const primaryHex = isSkeleton
    ? zone === 'dungeon_tomb'
      ? 0xca8a04
      : 0x27193a
    : isElfMage
    ? 0x166534
    : isLavaAxe
    ? 0x1c1210
    : isFrost
    ? 0x1e3a5f
    : isCrystal
    ? 0x172554
    : isStorm
    ? 0x1e293b
    : isVoid
    ? 0x1e1035
    : 0xfef3c7;

  const glowHex = isSkeleton
    ? zone === 'dungeon_tomb'
      ? 0xfbbf24
      : 0xc084fc
    : isElfMage
    ? 0x4ade80
    : isLavaAxe
    ? 0xf97316
    : isFrost
    ? 0x67e8f9
    : isCrystal
    ? 0x38bdf8
    : isStorm
    ? 0x38bdf8
    : isVoid
    ? 0xe879f9
    : 0xfde047;

  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    map: textures.fabricGrain,
    metalness: isSkeleton || isCrystal || isFrost || isStorm || isSanctuary ? 0.72 : 0.25,
    roughness: isElfMage ? 0.65 : 0.34,
  });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8d8, roughness: 0.52, metalness: 0.1 });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isElfMage ? 0xd9ecd0 : isLavaAxe ? 0x3b1812 : 0x52525b,
    roughness: 0.58,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.35,
  });
  const bossEyeHex = isElfMage
    ? 0x39ff14
    : isCrystal || isFrost || isStorm
    ? 0x00d8ff
    : isLavaAxe || isSanctuary || zone === 'dungeon_tomb'
    ? 0xffaa00
    : 0xff2644;
  const eyeMat = new THREE.MeshStandardMaterial({
    color: bossEyeHex,
    emissive: bossEyeHex,
    emissiveIntensity: 2.6,
    roughness: 0.15,
    toneMapped: false,
    fog: false,
  });
  const eyeHalos: THREE.Sprite[] = [];
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x854d0e,
    emissiveIntensity: 0.35,
    metalness: 0.9,
    roughness: 0.2,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.94 * scale;
  root.add(hips);

  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * scale, 0.18 * scale, 0.18 * scale, 10),
    isSkeleton ? boneMat : primaryMat,
  );
  pelvis.scale.set(1.15, 1, 0.75);
  hips.add(pelvis);

  const torso = new THREE.Group();
  torso.position.y = 0.1 * scale;
  hips.add(torso);

  if (isSkeleton) {
    // Articulated Spine + Visible Ribcage Bones for Underworld King / Tomb Guardian
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.065 * scale, 0.56 * scale, 8), boneMat);
    spine.position.y = 0.29 * scale;
    torso.add(spine);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry((0.18 + r * 0.022) * scale, 0.025 * scale, 6, 12), boneMat);
      rib.rotation.x = Math.PI / 2;
      rib.scale.set(1.18, 0.75, 1);
      rib.position.y = (0.18 + r * 0.1) * scale;
      torso.add(rib);
    }
    const chestHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 * scale, 0), glowMat);
    chestHeart.position.set(0, 0.34 * scale, 0.05 * scale);
    const cape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72 * scale, 1.15 * scale),
      new THREE.MeshStandardMaterial({ color: zone === 'dungeon_tomb' ? 0x92400e : 0x4c1d95, side: THREE.DoubleSide, roughness: 0.8 }),
    );
    cape.position.set(0, 0.04 * scale, -0.22 * scale);
    cape.rotation.x = 0.12;
    torso.add(chestHeart, cape);
    hitFlashMeshes.push(spine);
  } else {
    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry((isElfMage ? 0.23 : 0.31) * scale, (isElfMage ? 0.17 : 0.22) * scale, 0.58 * scale, 12),
      primaryMat,
    );
    chest.scale.set(isElfMage ? 1.02 : 1.18, 1, 0.76);
    chest.position.y = 0.3 * scale;
    torso.add(chest);
    hitFlashMeshes.push(chest);

    if (isElfMage) {
      // Flowing woodland robes + emerald rune sash
      const robeSkirt = new THREE.Mesh(
        new THREE.ConeGeometry(0.32 * scale, 0.85 * scale, 12, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.78, side: THREE.DoubleSide }),
      );
      robeSkirt.position.set(0, -0.32 * scale, 0);
      hips.add(robeSkirt);
      const emeraldBrooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.065 * scale, 0), glowMat);
      emeraldBrooch.position.set(0, 0.44 * scale, 0.18 * scale);
      torso.add(emeraldBrooch);
    } else if (isLavaAxe) {
      // Glowing molten lava chest fissures & magma vent shoulders
      for (let f = -1; f <= 1; f++) {
        const crack = new THREE.Mesh(new THREE.BoxGeometry(0.045 * scale, 0.38 * scale, 0.05 * scale), glowMat);
        crack.position.set(f * 0.11 * scale, 0.32 * scale, 0.21 * scale);
        crack.rotation.z = f * 0.22;
        torso.add(crack);
      }
    } else if (isSanctuary) {
      // Celestial Seraph twin gold wing-blades
      for (const side of [-1, 1]) {
        for (let w = 0; w < 3; w++) {
          const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08 * scale, (0.55 - w * 0.1) * scale, 0.03 * scale), goldTrimMat);
          wingBlade.position.set(side * (0.28 + w * 0.12) * scale, (0.52 - w * 0.08) * scale, -0.18 * scale);
          wingBlade.rotation.z = -side * (0.45 + w * 0.22);
          torso.add(wingBlade);
        }
      }
    } else {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.095 * scale, 0), glowMat);
      core.position.set(0, 0.35 * scale, 0.21 * scale);
      torso.add(core);
    }
  }

  // Shoulder pauldrons / crystalline spikes / storm conduits
  if (!isElfMage) {
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145 * scale, 0), isSkeleton ? goldTrimMat : primaryMat);
      pauldron.position.set(side * 0.33 * scale, 0.54 * scale, 0);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.055 * scale, 0.26 * scale, 5), isLavaAxe || isCrystal || isFrost || isStorm ? glowMat : goldTrimMat);
      crest.position.set(side * 0.38 * scale, 0.68 * scale, 0);
      crest.rotation.z = -side * 0.45;
      torso.add(pauldron, crest);
      hitFlashMeshes.push(pauldron);
    }
  }

  const head = new THREE.Group();
  head.position.y = 0.62 * scale;
  torso.add(head);

  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(0.148 * scale, 12, 10),
    isSkeleton ? boneMat : isElfMage ? skinMat : primaryMat,
  );
  skull.scale.set(0.94, 1.08, 1.0);
  skull.position.y = 0.18 * scale;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.029 * scale, 6, 6), eyeMat);
  eyeL.position.set(-0.054 * scale, 0.2 * scale, 0.138 * scale);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.054 * scale;
  head.add(skull, eyeL, eyeR);
  attachEyeGlow(head, eyeMat, eyeL, scale, textures, eyeHalos, 0.2, 0.008);
  attachEyeGlow(head, eyeMat, eyeR, scale, textures, eyeHalos, 0.2, 0.008);
  hitFlashMeshes.push(skull);

  if (isSkeleton) {
    // Hinged skeleton jaw + spiked royal crown
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.065 * scale, 0.14 * scale), boneMat);
    jaw.position.set(0, 0.06 * scale, 0.03 * scale);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.14 * scale, 0.075 * scale, 10), goldTrimMat);
    crown.position.set(0, 0.32 * scale, 0);
    head.add(jaw, crown);
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.028 * scale, 0.14 * scale, 4), goldTrimMat);
      sp.position.set(Math.sin(ang) * 0.14 * scale, 0.39 * scale, Math.cos(ang) * 0.14 * scale);
      head.add(sp);
    }
  } else if (isElfMage) {
    // Long Pointed Elf Ears + Emerald Woodland Hood/Crown
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.032 * scale, 0.2 * scale, 5), skinMat);
    earL.position.set(-0.17 * scale, 0.2 * scale, -0.01 * scale);
    earL.rotation.z = 1.15;
    const earR = earL.clone();
    earR.position.x = 0.17 * scale;
    earR.rotation.z = -1.15;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2 * scale, 0.28 * scale, 8), primaryMat);
    hood.position.set(0, 0.31 * scale, -0.03 * scale);
    hood.rotation.x = -0.22;
    const diadem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042 * scale, 0), glowMat);
    diadem.position.set(0, 0.28 * scale, 0.14 * scale);
    head.add(earL, earR, hood, diadem);
  } else if (isLavaAxe || isVoid || isStorm) {
    // Swept Demon / Storm / Void Horns + glowing molten maw on Lava Boss
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.052 * scale, 0.34 * scale, 6), glowMat);
      horn.position.set(side * 0.14 * scale, 0.33 * scale, 0.02 * scale);
      horn.rotation.z = -side * 0.42;
      horn.rotation.x = 0.25;
      head.add(horn);
    }
    if (isLavaAxe) {
      const lavaMaw = new THREE.Mesh(new THREE.BoxGeometry(0.11 * scale, 0.048 * scale, 0.06 * scale), glowMat);
      lavaMaw.position.set(0, 0.11 * scale, 0.135 * scale);
      head.add(lavaMaw);
    }
  } else if (isSanctuary) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scale, 0.024 * scale, 8, 20), glowMat);
    halo.position.set(0, 0.42 * scale, -0.02 * scale);
    head.add(halo);
  }

  const makeArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const arm = new THREE.Group();
    arm.position.set(side * (isElfMage ? 0.29 : 0.36) * scale, 0.5 * scale, 0);
    const mat = isSkeleton ? boneMat : primaryMat;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * scale, 0.06 * scale, 0.28 * scale, 8), mat);
    upper.position.y = -0.14 * scale;
    const forearm = new THREE.Group();
    forearm.position.y = -0.28 * scale;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.048 * scale, 0.26 * scale, 8), mat);
    lower.position.y = -0.13 * scale;
    arm.add(upper, forearm);
    forearm.add(lower);
    hitFlashMeshes.push(upper, lower);
    return [arm, forearm];
  };

  const [leftArm, leftForearm] = makeArm(-1);
  const [rightArm, rightForearm] = makeArm(1);
  torso.add(leftArm, rightArm);

  // Bespoke Weapon attached to right hand
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.26 * scale, 0.04 * scale);
  weaponSocket.rotation.x = Math.PI / 2;

  if (isElfMage) {
    // Tall Gnarled Arcane Staff with glowing hovering Emerald Orb
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026 * scale, 0.032 * scale, 1.35 * scale, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 }),
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.42 * scale;
    const fork = new THREE.Mesh(new THREE.TorusGeometry(0.095 * scale, 0.022 * scale, 6, 12), glowMat);
    fork.position.z = 1.12 * scale;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.075 * scale, 1), glowMat);
    orb.position.z = 1.12 * scale;
    weaponSocket.add(shaft, fork, orb);
  } else if (isLavaAxe) {
    // Massive Double-Bit Molten Battleaxe
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.035 * scale, 1.15 * scale, 8), primaryMat);
    haft.rotation.x = Math.PI / 2;
    haft.position.z = 0.42 * scale;
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.46 * scale, 0.05 * scale, 0.34 * scale), primaryMat);
    axeHead.position.z = 0.88 * scale;
    const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.06 * scale, 0.055 * scale, 0.38 * scale), glowMat);
    edgeL.position.set(-0.24 * scale, 0, 0.88 * scale);
    const edgeR = edgeL.clone();
    edgeR.position.x = 0.24 * scale;
    weaponSocket.add(haft, axeHead, edgeL, edgeR);
  } else if (isFrost || isStorm) {
    // Glacial / Storm War-Hammer
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * scale, 0.032 * scale, 1.05 * scale, 8), primaryMat);
    haft.rotation.x = Math.PI / 2;
    haft.position.z = 0.38 * scale;
    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.38 * scale, 0.22 * scale, 0.24 * scale), glowMat);
    headBlock.position.z = 0.85 * scale;
    weaponSocket.add(haft, headBlock);
  } else {
    // Cursed Greatsword / Khopesh / Elixir Blade
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.024 * scale, 0.024 * scale, 0.26 * scale, 8), primaryMat);
    hilt.rotation.x = Math.PI / 2;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.045 * scale, 0.05 * scale), goldTrimMat);
    guard.position.z = 0.14 * scale;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.095 * scale, 0.028 * scale, 0.96 * scale), primaryMat);
    blade.position.z = 0.62 * scale;
    const runeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.045 * scale, 0.036 * scale, 0.86 * scale), glowMat);
    runeEdge.position.z = 0.62 * scale;
    weaponSocket.add(hilt, guard, blade, runeEdge);
  }
  rightForearm.add(weaponSocket);

  const makeLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14 * scale, -0.05 * scale, 0);
    const mat = isSkeleton ? boneMat : primaryMat;
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088 * scale, 0.072 * scale, 0.42 * scale, 8), mat);
    thigh.position.y = -0.21 * scale;
    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.42 * scale;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * scale, 0.058 * scale, 0.42 * scale, 8), mat);
    shin.position.y = -0.21 * scale;
    shinGrp.add(shin);
    leg.add(thigh, shinGrp);
    hitFlashMeshes.push(thigh);
    return [leg, shinGrp];
  };

  const [leftLeg, leftShin] = makeLeg(-1);
  const [rightLeg, rightShin] = makeLeg(1);
  hips.add(leftLeg, rightLeg);

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name !== 'shadow') {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    weaponSocket,
    hitFlashMeshes,
    animTime: Math.random() * 10,
    shootRecoil: 0,
    hitTimer: 0,
    collectTimer: 0,
    reloadTimer: 0,
    victoryTimer: 0,
    jumpLandSquash: 0,
    wasGrounded: true,
    isZombie: true,
    zombieSubtype: 'boss',
    variantSeed: Math.random() * Math.PI * 2,
    staggerTimer: 0,
    recoverTimer: 0,
    attackTimer: 0,
    attackDuration: 0,
    attackVariant: 0,
    eyeMaterial: eyeMat,
    eyeHalos,
    eyeBaseHex: bossEyeHex,
  };
}

export function createRootSnareMesh(): THREE.Group {
  const g = new THREE.Group();
  const rootMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    emissive: 0x22c55e,
    emissiveIntensity: 0.75,
    roughness: 0.65,
  });
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.06, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.8 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const vine = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.95, 5), rootMat);
    vine.position.set(Math.cos(ang) * 0.42, 0.42, Math.sin(ang) * 0.42);
    vine.rotation.z = Math.cos(ang) * 0.45;
    vine.rotation.x = -Math.sin(ang) * 0.45;
    g.add(vine);
  }
  return g;
}

export function createBossCrescentMesh(colorHex: number): THREE.Mesh {
  const geo = new THREE.TorusGeometry(1.15, 0.14, 6, 16, Math.PI * 0.78);
  geo.rotateX(Math.PI / 2);
  geo.rotateY(-Math.PI * 0.39);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 2.0,
    transparent: true,
    opacity: 0.92,
  });
  return new THREE.Mesh(geo, mat);
}




