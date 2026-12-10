import * as THREE from 'three';
import { createContactShadow } from './models';
import { PetDef } from './pets';
import { ProceduralTextureSet } from './textures';

export interface PetModel3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group | null;
  leftWing: THREE.Group | null;
  rightWing: THREE.Group | null;
  limbs: THREE.Object3D[];
  haloMesh: THREE.Mesh | null;
  animTime: number;
  attackAnimTimer: number;
  species: PetDef['species'];
  baseYOffset: number;
}

function parseHex(hex: string, fallback = 0xfbbf24): number {
  const num = parseInt(hex.replace('#', ''), 16);
  return Number.isFinite(num) ? num : fallback;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

export function createPetModel3D(def: PetDef, textures: ProceduralTextureSet): PetModel3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  let tailGroup: THREE.Group | null = new THREE.Group();
  let leftWing: THREE.Group | null = null;
  let rightWing: THREE.Group | null = null;
  const limbs: THREE.Object3D[] = [];
  let haloMesh: THREE.Mesh | null = null;

  const primaryCol = parseHex(def.primaryHex, 0x8b5a2b);
  const secondaryCol = parseHex(def.secondaryHex, 0xd4a373);
  const accentCol = parseHex(def.accentHex, 0xf59e0b);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryCol,
    roughness: def.species === 'cyber_wolf' ? 0.3 : 0.72,
    metalness: def.species === 'cyber_wolf' ? 0.65 : 0.08,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryCol,
    roughness: 0.68,
    metalness: def.species === 'cyber_wolf' ? 0.45 : 0.06,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: accentCol,
    emissive: accentCol,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.45,
    metalness: 0.25,
  });

  const s = def.scale;
  const contact = createContactShadow(textures, 0.48 * s);
  root.add(contact);
  root.add(bodyGroup);

  let baseYOffset = 0;

  if (def.species === 'snake' || def.species === 'cobra') {
    const isCobra = def.species === 'cobra';
    // Coiled segmented spine + raised neck & hood
    const segCount = 6;
    for (let i = 0; i < segCount; i++) {
      const ang = i * 0.85;
      const rad = 0.26 - i * 0.025;
      const seg = addPart(
        bodyGroup,
        new THREE.SphereGeometry(0.11 - i * 0.008, 10, 8),
        i % 2 === 0 ? primaryMat : secondaryMat,
        Math.cos(ang) * rad,
        0.1 + i * 0.03,
        Math.sin(ang) * rad,
      );
      limbs.push(seg);
    }

    // Erect neck
    addPart(bodyGroup, new THREE.CylinderGeometry(0.075, 0.1, 0.44, 10), primaryMat, 0, 0.36, 0.08, -0.22);
    headGroup.position.set(0, 0.58, 0.14);
    bodyGroup.add(headGroup);

    if (isCobra) {
      // Iconic flared hood
      addPart(headGroup, new THREE.BoxGeometry(0.42, 0.3, 0.06), primaryMat, 0, -0.05, -0.05, 0.12);
      addPart(headGroup, new THREE.BoxGeometry(0.3, 0.2, 0.07), secondaryMat, 0, -0.05, -0.03, 0.12);
    }
    addPart(headGroup, new THREE.BoxGeometry(0.2, 0.14, 0.28), primaryMat, 0, 0.04, 0.08);
    addPart(headGroup, new THREE.SphereGeometry(0.028, 8, 6), eyeMat, -0.075, 0.07, 0.18);
    addPart(headGroup, new THREE.SphereGeometry(0.028, 8, 6), eyeMat, 0.075, 0.07, 0.18);
    addPart(headGroup, new THREE.ConeGeometry(0.015, 0.12, 4), eyeMat, 0, 0.01, 0.26, Math.PI / 2);
    tailGroup = null;
  } else if (def.species === 'phoenix') {
    baseYOffset = 0.72;
    bodyGroup.position.y = baseYOffset;

    const glowFeatherMat = new THREE.MeshStandardMaterial({
      color: accentCol,
      emissive: primaryCol,
      emissiveIntensity: 1.15,
      roughness: 0.35,
      metalness: 0.2,
    });

    // Sleek avian body + golden breast
    addPart(bodyGroup, new THREE.SphereGeometry(0.22, 12, 10), primaryMat, 0, 0, 0);
    addPart(bodyGroup, new THREE.ConeGeometry(0.16, 0.32, 10), secondaryMat, 0, -0.04, 0.1, Math.PI / 2);

    // Head & crown crest
    headGroup.position.set(0, 0.18, 0.2);
    bodyGroup.add(headGroup);
    addPart(headGroup, new THREE.SphereGeometry(0.12, 10, 8), primaryMat, 0, 0, 0);
    addPart(headGroup, new THREE.ConeGeometry(0.055, 0.18, 6), secondaryMat, 0, -0.02, 0.15, Math.PI / 2);
    addPart(headGroup, new THREE.ConeGeometry(0.04, 0.22, 6), glowFeatherMat, 0, 0.14, -0.05, -0.4);
    addPart(headGroup, new THREE.SphereGeometry(0.026, 8, 6), eyeMat, -0.06, 0.03, 0.08);
    addPart(headGroup, new THREE.SphereGeometry(0.026, 8, 6), eyeMat, 0.06, 0.03, 0.08);

    // Left & Right sweeping wings
    leftWing = new THREE.Group();
    leftWing.position.set(-0.18, 0.05, 0.02);
    addPart(leftWing, new THREE.BoxGeometry(0.55, 0.04, 0.24), primaryMat, -0.26, 0, -0.02, 0, 0, 0.15);
    addPart(leftWing, new THREE.BoxGeometry(0.45, 0.035, 0.16), glowFeatherMat, -0.34, 0.02, -0.1, 0, 0.2, 0.15);
    bodyGroup.add(leftWing);

    rightWing = new THREE.Group();
    rightWing.position.set(0.18, 0.05, 0.02);
    addPart(rightWing, new THREE.BoxGeometry(0.55, 0.04, 0.24), primaryMat, 0.26, 0, -0.02, 0, 0, -0.15);
    addPart(rightWing, new THREE.BoxGeometry(0.45, 0.035, 0.16), glowFeatherMat, 0.34, 0.02, -0.1, 0, -0.2, -0.15);
    bodyGroup.add(rightWing);

    // Flame tail plumes
    tailGroup.position.set(0, -0.02, -0.2);
    addPart(tailGroup, new THREE.ConeGeometry(0.09, 0.48, 7), glowFeatherMat, 0, -0.05, -0.2, -Math.PI / 2 - 0.15);
    addPart(tailGroup, new THREE.ConeGeometry(0.06, 0.38, 6), secondaryMat, -0.09, 0.02, -0.18, -Math.PI / 2 - 0.1, 0, 0.25);
    addPart(tailGroup, new THREE.ConeGeometry(0.06, 0.38, 6), secondaryMat, 0.09, 0.02, -0.18, -Math.PI / 2 - 0.1, 0, -0.25);
    bodyGroup.add(tailGroup);
  } else if (def.species === 'ghoul' || def.species === 'yeti') {
    const isGhoul = def.species === 'ghoul';
    baseYOffset = isGhoul ? 0.35 : 0;
    bodyGroup.position.y = baseYOffset;

    const torso = addPart(
      bodyGroup,
      isGhoul ? new THREE.ConeGeometry(0.28, 0.72, 10) : new THREE.BoxGeometry(0.52, 0.56, 0.36),
      primaryMat,
      0,
      isGhoul ? 0.45 : 0.62,
      0,
    );
    torso.castShadow = true;

    if (!isGhoul) {
      // Yeti muscular chest & legs
      addPart(bodyGroup, new THREE.BoxGeometry(0.38, 0.3, 0.26), secondaryMat, 0, 0.58, 0.09);
      const lLeg = addPart(bodyGroup, new THREE.CylinderGeometry(0.11, 0.12, 0.38, 8), primaryMat, -0.16, 0.19, 0);
      const rLeg = addPart(bodyGroup, new THREE.CylinderGeometry(0.11, 0.12, 0.38, 8), primaryMat, 0.16, 0.19, 0);
      limbs.push(lLeg, rLeg);
    } else {
      // Ghoul hovering spectral aura ring
      haloMesh = addPart(
        bodyGroup,
        new THREE.TorusGeometry(0.32, 0.025, 6, 18),
        eyeMat,
        0,
        0.12,
        0,
        Math.PI / 2,
      );
    }

    const lArm = addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.42, 0.14), secondaryMat, -0.34, 0.58, 0.08, -0.45);
    const rArm = addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.42, 0.14), secondaryMat, 0.34, 0.58, 0.08, -0.45);
    limbs.push(lArm, rArm);

    headGroup.position.set(0, isGhoul ? 0.88 : 0.98, 0.05);
    bodyGroup.add(headGroup);
    addPart(headGroup, new THREE.SphereGeometry(isGhoul ? 0.19 : 0.22, 10, 8), primaryMat, 0, 0, 0);
    addPart(headGroup, new THREE.SphereGeometry(0.036, 8, 6), eyeMat, -0.075, 0.03, 0.17);
    addPart(headGroup, new THREE.SphereGeometry(0.036, 8, 6), eyeMat, 0.075, 0.03, 0.17);
    if (!isGhoul) {
      addPart(headGroup, new THREE.ConeGeometry(0.05, 0.18, 6), secondaryMat, -0.15, 0.16, 0, 0, 0, 0.35);
      addPart(headGroup, new THREE.ConeGeometry(0.05, 0.18, 6), secondaryMat, 0.15, 0.16, 0, 0, 0, -0.35);
    }
    tailGroup = null;
  } else {
    // Quadruped family: dog, cat, rabbit, fox, wolf, lion, bear, cyber_wolf, mammoth, cerberus
    const isRabbit = def.species === 'rabbit';
    const isMammoth = def.species === 'mammoth';
    const isCerberus = def.species === 'cerberus';
    const isLion = def.species === 'lion';
    const isBear = def.species === 'bear';
    const isCyber = def.species === 'cyber_wolf';

    const bodyW = isMammoth ? 0.54 : isBear || isLion ? 0.4 : isRabbit ? 0.28 : 0.32;
    const bodyH = isMammoth ? 0.48 : isBear ? 0.38 : isRabbit ? 0.26 : 0.28;
    const bodyL = isMammoth ? 0.78 : isRabbit ? 0.42 : 0.62;
    const legH = isMammoth ? 0.36 : isRabbit ? 0.18 : 0.26;
    const bodyY = legH + bodyH * 0.48;

    // Torso & chest highlight
    addPart(bodyGroup, new THREE.BoxGeometry(bodyW, bodyH, bodyL), primaryMat, 0, bodyY, 0);
    addPart(bodyGroup, new THREE.BoxGeometry(bodyW * 0.8, bodyH * 0.72, bodyL * 0.38), secondaryMat, 0, bodyY - 0.02, bodyL * 0.25);

    if (isCyber) {
      // Glowing spine core & armor plates
      addPart(bodyGroup, new THREE.BoxGeometry(bodyW * 0.45, 0.06, bodyL * 0.7), eyeMat, 0, bodyY + bodyH * 0.52, -0.02);
      addPart(bodyGroup, new THREE.BoxGeometry(bodyW + 0.06, 0.16, 0.22), secondaryMat, 0, bodyY + 0.06, bodyL * 0.18);
    } else if (isBear) {
      // Armored shoulder plates
      addPart(bodyGroup, new THREE.BoxGeometry(bodyW + 0.08, 0.14, 0.24), secondaryMat, 0, bodyY + 0.08, bodyL * 0.2);
    } else {
      // Tactical collar
      addPart(bodyGroup, new THREE.TorusGeometry(bodyW * 0.42, 0.03, 6, 12), eyeMat, 0, bodyY + 0.04, bodyL * 0.44);
    }

    // Four legs
    const lx = bodyW * 0.34;
    const lz = bodyL * 0.34;
    const legGeo = new THREE.BoxGeometry(isMammoth ? 0.14 : 0.095, legH, isMammoth ? 0.14 : 0.095);
    limbs.push(
      addPart(bodyGroup, legGeo, primaryMat, -lx, legH * 0.5, lz),
      addPart(bodyGroup, legGeo, primaryMat, lx, legH * 0.5, lz),
      addPart(bodyGroup, legGeo, primaryMat, -lx, legH * 0.5, -lz),
      addPart(bodyGroup, legGeo, primaryMat, lx, legH * 0.5, -lz),
    );

    // Head(s)
    headGroup.position.set(0, bodyY + bodyH * 0.38, bodyL * 0.48);
    bodyGroup.add(headGroup);

    const buildCanineHead = (hx: number, hz: number, headScale = 1.0) => {
      const hg = new THREE.Group();
      hg.position.set(hx, 0, hz);
      hg.scale.setScalar(headScale);
      headGroup.add(hg);

      addPart(hg, new THREE.BoxGeometry(0.24, 0.22, 0.24), primaryMat, 0, 0, 0);
      addPart(hg, new THREE.BoxGeometry(0.14, 0.11, 0.18), secondaryMat, 0, -0.04, 0.16);
      addPart(hg, new THREE.BoxGeometry(0.06, 0.05, 0.04), darkMat, 0, -0.01, 0.25);
      addPart(hg, new THREE.SphereGeometry(0.028, 8, 6), eyeMat, -0.065, 0.035, 0.125);
      addPart(hg, new THREE.SphereGeometry(0.028, 8, 6), eyeMat, 0.065, 0.035, 0.125);

      if (isRabbit) {
        addPart(hg, new THREE.BoxGeometry(0.055, 0.28, 0.04), primaryMat, -0.065, 0.22, -0.02, -0.1, 0, 0.12);
        addPart(hg, new THREE.BoxGeometry(0.055, 0.28, 0.04), primaryMat, 0.065, 0.22, -0.02, -0.1, 0, -0.12);
      } else if (isLion) {
        addPart(hg, new THREE.TorusGeometry(0.17, 0.075, 8, 12), secondaryMat, 0, 0, -0.05);
        addPart(hg, new THREE.SphereGeometry(0.045, 6, 6), primaryMat, -0.09, 0.12, -0.02);
        addPart(hg, new THREE.SphereGeometry(0.045, 6, 6), primaryMat, 0.09, 0.12, -0.02);
      } else if (isMammoth) {
        // Trunk & curved ivory tusks
        addPart(hg, new THREE.CylinderGeometry(0.05, 0.03, 0.34, 8), primaryMat, 0, -0.14, 0.2, 0.35);
        addPart(hg, new THREE.ConeGeometry(0.045, 0.42, 8), secondaryMat, -0.12, -0.1, 0.22, 1.15, 0, 0.22);
        addPart(hg, new THREE.ConeGeometry(0.045, 0.42, 8), secondaryMat, 0.12, -0.1, 0.22, 1.15, 0, -0.22);
      } else {
        // Pointed ears (dog / cat / fox / wolf / bear)
        const earH = isBear ? 0.07 : 0.13;
        addPart(hg, new THREE.ConeGeometry(0.055, earH, 5), isCerberus ? secondaryMat : primaryMat, -0.08, 0.14, -0.02, 0, 0, 0.18);
        addPart(hg, new THREE.ConeGeometry(0.055, earH, 5), isCerberus ? secondaryMat : primaryMat, 0.08, 0.14, -0.02, 0, 0, -0.18);
      }
    };

    if (isCerberus) {
      buildCanineHead(0, 0.06, 0.95);
      buildCanineHead(-0.2, -0.02, 0.78);
      buildCanineHead(0.2, -0.02, 0.78);
    } else {
      buildCanineHead(0, 0, isMammoth ? 1.25 : 1.0);
    }

    // Tail
    tailGroup.position.set(0, bodyY + bodyH * 0.2, -bodyL * 0.5);
    addPart(
      tailGroup,
      isRabbit ? new THREE.SphereGeometry(0.08, 8, 6) : new THREE.ConeGeometry(0.06, isMammoth ? 0.26 : 0.34, 6),
      secondaryMat,
      0,
      0.08,
      -0.12,
      -0.75,
    );
    bodyGroup.add(tailGroup);
  }

  root.scale.setScalar(s);

  return {
    root,
    bodyGroup,
    headGroup,
    tailGroup,
    leftWing,
    rightWing,
    limbs,
    haloMesh,
    animTime: Math.random() * 6,
    attackAnimTimer: 0,
    species: def.species,
    baseYOffset,
  };
}

export function animatePetModel3D(
  model: PetModel3D,
  dt: number,
  moveSpeed: number,
): void {
  model.animTime += dt * (moveSpeed > 0.5 ? 8.5 : 3.2);
  if (model.attackAnimTimer > 0) {
    model.attackAnimTimer = Math.max(0, model.attackAnimTimer - dt);
  }

  const t = model.animTime;
  const lunge = model.attackAnimTimer > 0 ? Math.sin((model.attackAnimTimer / 0.28) * Math.PI) * 0.22 : 0;

  if (model.species === 'phoenix' || model.species === 'ghoul') {
    model.bodyGroup.position.y = model.baseYOffset + Math.sin(t * 1.4) * 0.14;
    model.bodyGroup.position.z = lunge;
    if (model.leftWing && model.rightWing) {
      const flap = Math.sin(t * 2.4) * 0.48;
      model.leftWing.rotation.z = flap;
      model.rightWing.rotation.z = -flap;
    }
    if (model.haloMesh) {
      model.haloMesh.rotation.z += dt * 2.2;
    }
  } else if (model.species === 'snake' || model.species === 'cobra') {
    model.bodyGroup.position.z = lunge;
    model.headGroup.rotation.y = Math.sin(t * 0.9) * 0.18;
    model.limbs.forEach((seg, idx) => {
      seg.position.x += Math.sin(t * 1.8 + idx) * 0.002;
    });
  } else {
    const stride = moveSpeed > 0.5 ? Math.sin(t * 1.8) * 0.45 : Math.sin(t * 0.7) * 0.04;
    model.bodyGroup.position.y = model.baseYOffset + (moveSpeed > 0.5 ? Math.abs(Math.sin(t * 1.8)) * 0.06 : Math.sin(t) * 0.02);
    model.bodyGroup.position.z = lunge;
    model.limbs.forEach((leg, idx) => {
      const sign = idx % 2 === 0 ? 1 : -1;
      leg.rotation.x = stride * sign;
    });
  }

  if (model.tailGroup) {
    model.tailGroup.rotation.y = Math.sin(t * 2.2) * 0.32;
  }
  model.headGroup.rotation.x = Math.sin(t * 0.8) * 0.06;
}

export function createCashDropMesh(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();

  const shadow = createContactShadow(textures, 0.58);
  g.add(shadow);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    metalness: 0.78,
    roughness: 0.22,
  });
  const cashMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.65,
    roughness: 0.4,
    metalness: 0.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.35,
    metalness: 0.6,
  });

  // Glowing golden armored briefcase
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.26), goldMat);
  body.position.set(0, 0.46, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), trimMat);
  handle.position.set(0, 0.72, 0);
  const latchL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.29), trimMat);
  latchL.position.set(-0.2, 0.52, 0);
  const latchR = latchL.clone();
  latchR.position.x = 0.2;
  const cashBand = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.12, 0.28), cashMat);
  cashBand.position.set(0, 0.46, 0);
  const beaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.032, 6, 20),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.72 }),
  );
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.08;

  g.add(body, handle, latchL, latchR, cashBand, beaconRing);
  return g;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}
