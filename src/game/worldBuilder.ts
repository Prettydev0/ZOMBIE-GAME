import * as THREE from 'three';
import { RESOURCES } from './catalog';
import {
  createBarbedWireModel,
  createBlastMineModel,
  createBossTrophyMesh,
  createChestModel,
  createDirtBikeModel,
  createRareWeaponCacheModel,
  createShockPylonModel,
  DirtBikeModel,
} from './models';
import { ProceduralTextureSet } from './textures';
import {
  BaseTrapsState,
  BaseUpgrades,
  ChestTier,
  EnemyCategory,
  GraphicsQuality,
  InteractPrompt,
  ResourceKey,
  ZoneId,
} from './types';
import { WORLD_EVENT_CLEARINGS } from './worldEvents';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractiveNode {
  id: string;
  kind: InteractPrompt['kind'];
  x: number;
  z: number;
  radius: number;
  label: string;
  sublabel: string;
  mesh: THREE.Object3D;
  chestLid?: THREE.Object3D;
  chestTier?: ChestTier;
  resourceKey?: ResourceKey;
  consumed: boolean;
  respawnTimer: number;
}

export interface SpawnPoint {
  x: number;
  z: number;
  category: EnemyCategory;
  respawnDelay: number;
  guardRadius?: number;
}

export interface WorldZoneResult {
  group: THREE.Group;
  walkRadius: number;
  playerStart: THREE.Vector3;
  circleColliders: CircleCollider[];
  boxColliders: BoxCollider[];
  interactives: InteractiveNode[];
  spawns: SpawnPoint[];
  turretHead?: THREE.Group;
  turretPos?: THREE.Vector3;
  marcusBaseSpot?: THREE.Vector3;
  marcusCageBars?: THREE.Group;
  milestoneZoneCenter?: { x: number; z: number; radius: number };
  animatedMeshes: { mesh: THREE.Object3D; speed: number; axis: 'y' | 'bob'; baseY: number }[];
  cameraOccluders: THREE.Object3D[];
  groundMesh: THREE.Mesh;
  bikeMesh?: DirtBikeModel;
  shockPylons?: { x: number; z: number; orb: THREE.Object3D }[];
  barbedWires?: { x: number; z: number }[];
  mines?: { id: string; x: number; z: number; mesh: THREE.Object3D; armed: boolean }[];
  dispose: () => void;
}

export function buildWorldZone(
  zone: ZoneId,
  textures: ProceduralTextureSet,
  baseUpgrades: BaseUpgrades,
  openedChestIds: string[],
  storyFlags: {
    friendRescued: boolean;
    hasHellPotion: boolean;
    friendHealed: boolean;
    hasElixirOfLife: boolean;
    worldCured: boolean;
  },
  graphicsQuality: GraphicsQuality,
  foliageDensity: 'low' | 'medium' | 'high' = 'high',
  firstRareWeaponCollected = false,
  extras?: {
    baseTraps?: BaseTrapsState;
    bikeRepaired?: boolean;
    trophyColors?: number[];
  },
): WorldZoneResult {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const circleColliders: CircleCollider[] = [];
  const boxColliders: BoxCollider[] = [];
  const interactives: InteractiveNode[] = [];
  const spawns: SpawnPoint[] = [];
  const animatedMeshes: { mesh: THREE.Object3D; speed: number; axis: 'y' | 'bob'; baseY: number }[] = [];
  const cameraOccluders: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  let walkRadius = 66;
  const playerStart = new THREE.Vector3(0, 0, 3.2);
  let turretHead: THREE.Group | undefined;
  let turretPos: THREE.Vector3 | undefined;
  let marcusBaseSpot: THREE.Vector3 | undefined;
  let marcusCageBars: THREE.Group | undefined;
  let milestoneZoneCenter: { x: number; z: number; radius: number } | undefined;
  let groundMesh!: THREE.Mesh;
  let bikeMesh: DirtBikeModel | undefined;
  const shockPylons: { x: number; z: number; orb: THREE.Object3D }[] = [];
  const barbedWires: { x: number; z: number }[] = [];
  const mines: { id: string; x: number; z: number; mesh: THREE.Object3D; armed: boolean }[] = [];

  const addBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    collide = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = h >= 0.7 && w >= 0.35;
    m.receiveShadow = true;
    group.add(m);
    if (h >= 1.5) {
      cameraOccluders.push(m);
    }
    if (collide) {
      boxColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    }
    return m;
  };

  const addChest = (id: string, tier: ChestTier, x: number, z: number, rotY = 0) => {
    const { group: chestGrp, lid } = createChestModel(tier);
    chestGrp.position.set(x, 0, z);
    chestGrp.rotation.y = rotY;
    const isOpened = openedChestIds.includes(id);
    if (isOpened) {
      lid.rotation.x = -1.1;
    }
    group.add(chestGrp);
    circleColliders.push({ x, z, radius: 0.75 });
    interactives.push({
      id,
      kind: 'chest',
      x,
      z,
      radius: 2.4,
      label: `Open ${tier.toUpperCase()} Chest`,
      sublabel: isOpened ? 'Already Looted' : 'Contains Coins, Supplies & Gear',
      mesh: chestGrp,
      chestLid: lid,
      chestTier: tier,
      consumed: isOpened,
      respawnTimer: 0,
    });
  };

  const addExitPortal = (id: string, x: number, z: number, ringMat: THREE.Material, subtitle: string) => {
    const exitGrp = new THREE.Group();
    exitGrp.position.set(x, 0, z);
    const exitRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.75, 0.16, 8, 24)), ringMat);
    exitRing.position.y = 2.0;
    const exitPad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(2.1, 2.3, 0.16, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })),
    );
    exitPad.position.y = 0.08;
    exitGrp.add(exitPad, exitRing);
    animatedMeshes.push({ mesh: exitRing, speed: 1.2, axis: 'y', baseY: 2.0 });
    group.add(exitGrp);
    interactives.push({
      id,
      kind: 'exit_dungeon',
      x,
      z,
      radius: 3.3,
      label: 'Return to Survival Base',
      sublabel: subtitle,
      mesh: exitGrp,
      consumed: false,
      respawnTimer: 0,
    });
  };

  const addResourceNode = (id: string, key: ResourceKey, x: number, z: number) => {
    const nodeGrp = new THREE.Group();
    nodeGrp.position.set(x, 0, z);
    const resDef = RESOURCES[key];
    const colHex = parseInt((resDef?.colorHex || '#fbbf24').replace('#', ''), 16);

    if (key === 'wood') {
      const logMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4028, map: textures.woodPlank, roughness: 0.9 }));
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 1.3, 8)), logMat);
        log.rotation.z = Math.PI / 2;
        log.position.set(0, i === 2 ? 0.36 : 0.18, i === 2 ? 0 : (i - 0.5) * 0.36);
        log.castShadow = true;
        nodeGrp.add(log);
      }
    } else if (key === 'scrap') {
      const metalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.42 }));
      const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.22, 0.45)), metalMat);
      beam.position.y = 0.11;
      const gear = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 10)), metalMat);
      gear.position.set(0.2, 0.28, 0.1);
      gear.castShadow = true;
      nodeGrp.add(beam, gear);
    } else if (key === 'herbs') {
      const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.75 }));
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.55, 5)), leafMat);
        leaf.position.set(Math.cos(i * 1.25) * 0.25, 0.26, Math.sin(i * 1.25) * 0.25);
        leaf.rotation.z = (Math.random() - 0.5) * 0.3;
        nodeGrp.add(leaf);
      }
    } else if (key === 'demonSkulls') {
      const skullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.55 }));
      const glowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 1.4 }));
      const ped = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 0.7, 6)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x2a1f36, roughness: 0.7 })),
      );
      ped.position.y = 0.35;
      const skull = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.28, 0)), skullMat);
      skull.position.y = 0.92;
      const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.22)), glowMat);
      eye.position.set(0, 0.95, 0.12);
      nodeGrp.add(ped, skull, eye);
      animatedMeshes.push({ mesh: skull, speed: 1.5, axis: 'bob', baseY: 0.95 });
    } else {
      // Glowing Collectible Pedestal / Crystal Cluster (worldCrystals, manaCrystals, darkEssence, hellCrystals, frostShards, natureEssence, bioEssence, ancientRelics, stormEssence, voidCrystals, lifeEssence)
      const pedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e242d, metalness: 0.5, roughness: 0.55, bumpMap: textures.stoneBump, bumpScale: 0.04 }));
      const gemMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: colHex,
          emissive: colHex,
          emissiveIntensity: 1.6,
          metalness: 0.35,
          roughness: 0.18,
        }),
      );
      const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 0.65, 8)), pedMat);
      ped.position.y = 0.325;
      const geo =
        key === 'ancientRelics'
          ? trackGeo(new THREE.TorusGeometry(0.32, 0.11, 8, 12))
          : key === 'bioEssence' || key === 'natureEssence' || key === 'darkEssence' || key === 'stormEssence' || key === 'lifeEssence'
          ? trackGeo(new THREE.IcosahedronGeometry(0.34, 0))
          : trackGeo(new THREE.OctahedronGeometry(0.36, 0));
      const relic = new THREE.Mesh(geo, gemMat);
      relic.position.y = 1.05;
      nodeGrp.add(ped, relic);
      animatedMeshes.push({ mesh: relic, speed: 1.8, axis: 'y', baseY: 1.05 });
    }

    group.add(nodeGrp);
    interactives.push({
      id,
      kind: 'resource',
      x,
      z,
      radius: 2.35,
      label: `Collect ${resDef?.name ?? key}`,
      sublabel: 'Backpack Resource · Usable or Sellable',
      mesh: nodeGrp,
      resourceKey: key,
      consumed: false,
      respawnTimer: 0,
    });
  };

  // ============================================================================
  // ZONE 0: OVERWORLD + SURVIVAL BASE
  // ============================================================================
  if (zone === 'overworld') {
    walkRadius = 64;
    const groundMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: storyFlags.worldCured ? textures.curedGround : textures.overworldGround,
        normalMap: textures.groundNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(110, 64)), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const roadMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.asphalt,
        normalMap: textures.groundNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.78,
      }),
    );
    const curbMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.bunkerConcrete,
        color: 0xb6bec8,
        roughness: 0.82,
      }),
    );
    const roadNS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.5, 110)), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(22, 0.02, -5);
    roadNS.receiveShadow = true;
    const curbLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.08, 110)), curbMat);
    curbLeft.position.set(18.05, 0.03, -5);
    curbLeft.receiveShadow = true;
    const curbRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.08, 110)), curbMat);
    curbRight.position.set(25.95, 0.03, -5);
    curbRight.receiveShadow = true;

    const roadEW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(55, 6.5)), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(36, 0.025, -24);
    roadEW.receiveShadow = true;
    const curbEWTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(55, 0.08, 0.42)), curbMat);
    curbEWTop.position.set(36, 0.03, -27.45);
    curbEWTop.receiveShadow = true;
    const curbEWBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(55, 0.08, 0.42)), curbMat);
    curbEWBot.position.set(36, 0.03, -20.55);
    curbEWBot.receiveShadow = true;
    group.add(roadNS, curbLeft, curbRight, roadEW, curbEWTop, curbEWBot);

    const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.08, 22)), curbMat);
    slab.position.set(0, 0.02, 0);
    slab.receiveShadow = true;
    group.add(slab);

    const woodMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.woodPlank,
        normalMap: textures.woodNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.78,
      }),
    );
    const metalMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.corrugatedMetal,
        normalMap: textures.metalNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: textures.metalRoughness,
        roughness: 0.46,
        metalness: 0.62,
      }),
    );
    const sandbagMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b8c6b, roughness: 0.92 }));
    const steelWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b5563,
        normalMap: textures.metalNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: textures.metalRoughness,
        metalness: 0.68,
        roughness: 0.34,
      }),
    );

    const laneMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.roadLane,
        normalMap: textures.groundNormal,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 0.86,
      }),
    );
    roadNS.material = laneMat;

    const brickMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.brickWall,
        normalMap: textures.brickNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.88,
      }),
    );
    const plasterMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.plasterWall,
        normalMap: textures.plasterNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.86,
      }),
    );
    const concreteMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.bunkerConcrete,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.85,
      }),
    );
    const windowGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.1,
      }),
    );

    // 1. Detailed 3D Survival Base House (concrete foundation, brick+plaster walls, framed door & windows, cutaway pitched roof)
    // Raised concrete foundation slab + front doorstep
    addBox(-5.8, 0.14, -5.0, 7.2, 0.28, 6.0, concreteMat);
    addBox(-5.6, 0.08, -1.85, 1.8, 0.16, 0.7, concreteMat);
    const cabinFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.7, 0.08, 5.5)), woodMat);
    cabinFloor.position.set(-5.8, 0.3, -5.0);
    cabinFloor.receiveShadow = true;
    group.add(cabinFloor);

    const upperWallMat = baseUpgrades.shelter >= 2 ? steelWallMat : plasterMat;
    const lowerWallMat = baseUpgrades.shelter >= 2 ? steelWallMat : brickMat;

    // Corner concrete pilasters
    [[-9.15, -7.75], [-2.45, -7.75], [-9.15, -2.25], [-2.45, -2.25]].forEach(([px, pz]) => {
      addBox(px, 1.35, pz, 0.42, 2.5, 0.42, concreteMat, true);
    });

    // North back wall (brick base + plaster upper + boarded/glazed window)
    addBox(-5.8, 0.74, -7.75, 6.6, 0.95, 0.34, lowerWallMat, true);
    addBox(-5.8, 1.82, -7.75, 6.6, 1.22, 0.32, upperWallMat, true);

    // West side wall (brick lower + plaster upper + paned window)
    addBox(-9.15, 0.74, -5.0, 0.34, 0.95, 5.5, lowerWallMat, true);
    addBox(-9.15, 1.82, -5.0, 0.32, 1.22, 5.5, upperWallMat, true);
    // Exterior west window frame + glass + timber shutters
    addBox(-9.34, 1.68, -5.0, 0.08, 0.95, 1.45, woodMat);
    addBox(-9.36, 1.68, -5.0, 0.05, 0.78, 1.2, windowGlowMat);
    addBox(-9.36, 1.68, -5.85, 0.06, 0.92, 0.22, woodMat);
    addBox(-9.36, 1.68, -4.15, 0.06, 0.92, 0.22, woodMat);

    // East wall (front-right flank leaving doorway open toward camp)
    addBox(-2.45, 0.74, -5.7, 0.34, 0.95, 4.1, lowerWallMat, true);
    addBox(-2.45, 1.82, -5.7, 0.32, 1.22, 4.1, upperWallMat, true);
    addBox(-2.26, 1.68, -5.6, 0.08, 0.95, 1.35, woodMat);
    addBox(-2.24, 1.68, -5.6, 0.05, 0.78, 1.12, windowGlowMat);

    // South entryway wall sections flanking open reinforced doorway (x around -5.6)
    addBox(-7.75, 1.35, -2.25, 2.6, 2.35, 0.32, lowerWallMat, true);
    addBox(-3.55, 1.35, -2.25, 2.2, 2.35, 0.32, lowerWallMat, true);
    addBox(-5.6, 2.35, -2.25, 1.9, 0.38, 0.36, concreteMat); // doorway lintel
    // Door frame jambs + ajar reinforced door
    addBox(-6.45, 1.28, -2.25, 0.14, 2.0, 0.42, woodMat);
    addBox(-4.75, 1.28, -2.25, 0.14, 2.0, 0.42, woodMat);
    const doorMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 1.95, 0.12)), woodMat);
    doorMesh.position.set(-4.35, 1.3, -1.7);
    doorMesh.rotation.y = -0.82;
    doorMesh.castShadow = true;
    group.add(doorMesh);

    // Architectural Cutaway Pitched Roof (covers rear half + ridge rafters so isometric interior stays visible)
    for (let r = -8.6; r <= -2.8; r += 1.45) {
      const rafter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.16, 4.4)), woodMat);
      rafter.position.set(r, 2.62, -5.85);
      rafter.rotation.x = 0.24;
      group.add(rafter);
    }
    const roofRear = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.7, 0.16, 3.85)), metalMat);
    roofRear.position.set(-5.8, 2.86, -6.25);
    roofRear.rotation.x = -0.26;
    roofRear.castShadow = true;
    roofRear.receiveShadow = true;
    const roofRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.85, 0.18, 0.32)), steelWallMat);
    roofRidge.position.set(-5.8, 3.35, -4.45);
    group.add(roofRear, roofRidge);

    // Interior furniture: Survival cot, gunsmith bench, Ammo Press & Boss Trophy Wall
    addBox(-7.4, 0.52, -6.4, 2.0, 0.4, 1.0, trackMat(new THREE.MeshStandardMaterial({ color: 0x3f4e3c, roughness: 0.85 })));
    addBox(-7.9, 0.78, -6.4, 0.55, 0.16, 0.72, trackMat(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9 })));
    const benchMesh = addBox(-4.2, 0.62, -6.9, 1.9, 0.72, 0.75, woodMat);
    const pressLever = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.52, 8)), metalMat);
    pressLever.position.set(-4.65, 1.24, -6.9);
    group.add(pressLever);

    // Progressive Workshop Upgrade Visuals (Lv 1..3)
    const workshopLv = baseUpgrades.workshop ?? 0;
    if (workshopLv >= 1) {
      // Steel bench vise + rear pegboard tool rack
      addBox(-3.55, 1.08, -6.72, 0.28, 0.24, 0.28, metalMat);
      addBox(-4.2, 1.48, -7.42, 1.65, 0.65, 0.08, concreteMat);
      addBox(-4.55, 1.48, -7.36, 0.12, 0.42, 0.04, steelWallMat);
      addBox(-4.2, 1.5, -7.36, 0.14, 0.38, 0.04, steelWallMat);
    }
    if (workshopLv >= 2) {
      // Bench grinder & warm amber task lamp
      addBox(-3.15, 0.62, -6.9, 0.55, 0.72, 0.55, steelWallMat);
      const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.8 }));
      const wheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12)), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(-3.15, 1.12, -6.9);
      const lampBulb = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.09, 8, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.8 })),
      );
      lampBulb.position.set(-4.15, 1.68, -6.9);
      group.add(wheel, lampBulb);
    }
    if (workshopLv >= 3) {
      // Master Gunsmith CNC / Plasma Forge Unit + glowing cobalt core
      addBox(-2.95, 1.05, -7.3, 0.72, 1.15, 0.42, steelWallMat);
      const coreMesh = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.14, 0)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0 })),
      );
      coreMesh.position.set(-2.95, 1.78, -7.25);
      group.add(coreMesh);
      animatedMeshes.push({ mesh: coreMesh, speed: 2.4, axis: 'y', baseY: 1.78 });
    }

    interactives.push({
      id: 'base_ammo_press',
      kind: 'ammo_press',
      x: -4.2,
      z: -6.9,
      radius: 3.1,
      label: workshopLv > 0 ? `Gunsmith Workshop Lv ${workshopLv}` : 'Gunsmith Ammo Press',
      sublabel:
        workshopLv > 0
          ? `Craft Ammo (${[32, 40, 50, 64][Math.min(3, workshopLv)]}) · -${[0, 12, 24, 35][Math.min(3, workshopLv)]}% Mod & Trap Cost`
          : 'Craft Ammo & Throwables · Install Weapon Mods',
      mesh: benchMesh,
      consumed: false,
      respawnTimer: 0,
    });
    if (baseUpgrades.shelter >= 1 && workshopLv === 0) {
      addBox(-4.2, 1.15, -7.45, 1.7, 0.85, 0.14, metalMat);
    }

    // Boss Trophy Display Wall along north interior cabin wall
    const trophyColors = extras?.trophyColors ?? [];
    if (trophyColors.length > 0) {
      const shownTrophies = trophyColors.slice(0, 6);
      shownTrophies.forEach((colHex, idx) => {
        const trophy = createBossTrophyMesh(colHex);
        trophy.position.set(-8.1 + idx * 0.82, 1.85, -7.52);
        group.add(trophy);
      });
    }

    // 2. Living Survivor Herb Garden (Upgrades Lv 0..3 -> Cold-Frame & Apothecary Canopy)
    const gardenLv = baseUpgrades.garden ?? 0;
    const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x38281c, roughness: 0.95 }));
    const cropMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: gardenLv >= 2 ? 0x22c55e : 0x4d8b31,
        roughness: 0.68,
        emissive: gardenLv >= 3 ? 0x15803d : 0x000000,
        emissiveIntensity: gardenLv >= 3 ? 0.35 : 0,
      }),
    );
    const blossomMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: gardenLv >= 3 ? 0xfef08a : 0x86efac,
        emissive: gardenLv >= 3 ? 0xfacc15 : 0x22c55e,
        emissiveIntensity: gardenLv >= 2 ? 0.65 : 0.18,
        roughness: 0.4,
      }),
    );
    let gardenBedMesh: THREE.Object3D = group;
    for (let g = 0; g < 2; g++) {
      const gz = 3.8 + g * 2.4;
      const bed = addBox(-6.6, 0.18, gz, 3.6, 0.32, 1.5, woodMat, true);
      if (g === 0) gardenBedMesh = bed;
      addBox(-6.6, 0.32, gz, 3.2, 0.1, 1.2, soilMat);
      for (let c = -1; c <= 1; c++) {
        const plant = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.28 + gardenLv * 0.035, 0)), cropMat);
        plant.position.set(-6.6 + c * 0.95, 0.52 + gardenLv * 0.04, gz);
        plant.castShadow = true;
        group.add(plant);
        if (gardenLv >= 1) {
          const bud = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), blossomMat);
          bud.position.set(-6.6 + c * 0.95, 0.78 + gardenLv * 0.05, gz);
          group.add(bud);
        }
      }
    }
    if (gardenLv >= 1) {
      // Rainwater collection barrel + irrigation pipe beside beds
      const barrelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.35, roughness: 0.55 }));
      const wBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.38, 0.95, 12)), barrelMat);
      wBarrel.position.set(-8.85, 0.48, 5.0);
      wBarrel.castShadow = true;
      group.add(wBarrel);
      circleColliders.push({ x: -8.85, z: 5.0, radius: 0.42 });
    }
    if (gardenLv >= 2) {
      // Timber Greenhouse Frame & Translucent Glass Canopy
      const glassMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xbaf3e8,
          transparent: true,
          opacity: 0.28,
          roughness: 0.15,
          metalness: 0.2,
          side: THREE.DoubleSide,
        }),
      );
      [[-8.3, 3.15], [-4.9, 3.15], [-8.3, 6.85], [-4.9, 6.85]].forEach(([px, pz]) => {
        addBox(px, 1.1, pz, 0.12, 2.2, 0.12, woodMat);
      });
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.06, 4.1)), glassMat);
      canopy.position.set(-6.6, 2.22, 5.0);
      group.add(canopy);
    }
    if (gardenLv >= 3) {
      // Apothecary Hanging Grow-Lanterns
      const lanternOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), blossomMat);
      lanternOrb.position.set(-6.6, 2.02, 5.0);
      group.add(lanternOrb);
      animatedMeshes.push({ mesh: lanternOrb, speed: 2.2, axis: 'bob', baseY: 2.02 });
    }
    interactives.push({
      id: 'base_garden',
      kind: 'garden',
      x: -6.6,
      z: 5.0,
      radius: 3.1,
      label: gardenLv > 0 ? `Harvest Herb Garden (Lv ${gardenLv})` : 'Harvest Herb Garden',
      sublabel: `+${2 + gardenLv} Herbs · +${15 + gardenLv * 12} HP · Regrows in ${[75, 58, 42, 28][Math.min(3, gardenLv)]}s`,
      mesh: gardenBedMesh,
      consumed: false,
      respawnTimer: 0,
    });

    // 3. Storage Area
    const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c6e4c, roughness: 0.74 }));
    const drumMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2492d, metalness: 0.42, roughness: 0.46 }));
    addBox(5.5, 0.45, -6.8, 1.5, 0.9, 1.2, crateMat, true);
    addBox(7.2, 0.35, -6.5, 1.1, 0.7, 1.1, woodMat, true);
    const drumCount = 1 + baseUpgrades.storage;
    for (let d = 0; d < drumCount; d++) {
      const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 12)), drumMat);
      drum.position.set(4.2 + d * 0.85, 0.53, -5.2);
      drum.castShadow = true;
      group.add(drum);
      circleColliders.push({ x: 4.2 + d * 0.85, z: -5.2, radius: 0.42 });
    }

    // 4. Online Shop Computer Station ("ENTER SHOP" Terminal!)
    const shopDesk = addBox(6.4, 0.48, 0.6, 1.9, 0.9, 1.05, metalMat, true);
    shopDesk.castShadow = true;
    const monitorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      }),
    );
    const monitor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.64, 0.08)), monitorMat);
    monitor.position.set(6.4, 1.28, 0.6);
    const keyboard = addBox(6.4, 0.96, 0.92, 0.68, 0.04, 0.25, steelWallMat);
    keyboard.castShadow = false;
    const antenna = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 2.2 + baseUpgrades.shop * 0.5, 8)),
      steelWallMat,
    );
    antenna.position.set(7.15, 1.8, 0.3);
    const beaconShop = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), monitorMat);
    beaconShop.position.set(7.15, 2.9 + baseUpgrades.shop * 0.25, 0.3);
    group.add(monitor, antenna, beaconShop);
    animatedMeshes.push({ mesh: beaconShop, speed: 3.5, axis: 'bob', baseY: 2.9 + baseUpgrades.shop * 0.25 });
    interactives.push({
      id: 'base_shop',
      kind: 'shop',
      x: 6.4,
      z: 0.6,
      radius: 3.2,
      label: 'ENTER SHOP',
      sublabel: `Online Survival Shop · Terminal Lv ${baseUpgrades.shop}`,
      mesh: shopDesk,
      consumed: false,
      respawnTimer: 0,
    });

    // 5. Base Upgrade & Survivor Quarters Terminal (separate from Shop!)
    const upgDesk = addBox(-0.6, 0.5, -7.2, 2.0, 0.95, 0.9, woodMat, true);
    const boardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.1,
        roughness: 0.3,
      }),
    );
    const bp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.65, 0.08)), boardMat);
    bp.position.set(-0.6, 1.32, -7.2);
    group.add(bp);
    interactives.push({
      id: 'base_upgrades',
      kind: 'upgrades',
      x: -0.6,
      z: -7.2,
      radius: 3.0,
      label: 'Base Command & Crew',
      sublabel: 'Upgrade Base Modules & Hire AI Survivors',
      mesh: upgDesk,
      consumed: false,
      respawnTimer: 0,
    });

    // 6. Medical Supply Area
    const medFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.5 }));
    addBox(4.3, 1.15, 4.3, 0.16, 2.3, 0.16, medFrameMat);
    addBox(7.8, 1.15, 4.3, 0.16, 2.3, 0.16, medFrameMat);
    addBox(4.3, 1.15, 7.6, 0.16, 2.3, 0.16, medFrameMat);
    addBox(7.8, 1.15, 7.6, 0.16, 2.3, 0.16, medFrameMat);
    const medCrate = addBox(6.1, 0.4, 5.9, 1.3, 0.75, 0.9, medFrameMat, true);
    const crossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.6 }));
    addBox(6.1, 0.8, 5.9, 0.55, 0.06, 0.18, crossMat);
    addBox(6.1, 0.8, 5.9, 0.18, 0.06, 0.55, crossMat);
    if (baseUpgrades.medical >= 1) {
      addBox(7.0, 0.35, 6.8, 1.1, 0.65, 1.8, trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })));
    }
    interactives.push({
      id: 'base_medbay',
      kind: 'medbay',
      x: 6.1,
      z: 5.9,
      radius: 2.9,
      label:
        storyFlags.friendRescued && !storyFlags.friendHealed && storyFlags.hasHellPotion
          ? 'Give Hell Potion to Marcus'
          : 'Medical Supply Station',
      sublabel:
        storyFlags.friendRescued && !storyFlags.friendHealed
          ? 'Marcus needs the Hell Potion from Dungeon 3'
          : 'Restore Health & Treat Injuries',
      mesh: medCrate,
      consumed: false,
      respawnTimer: 0,
    });
    marcusBaseSpot = new THREE.Vector3(4.9, 0, 6.4);

    // 7. Central Campfire
    const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.9 }));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.22, 0)), stoneMat);
      stone.position.set(Math.cos(ang) * 0.65, 0.14, 0.5 + Math.sin(ang) * 0.65);
      group.add(stone);
    }
    const flameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.2,
        roughness: 0.3,
      }),
    );
    const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.68, 6)), flameMat);
    flame.position.set(0, 0.4, 0.5);
    group.add(flame);
    animatedMeshes.push({ mesh: flame, speed: 5, axis: 'bob', baseY: 0.4 });
    circleColliders.push({ x: 0, z: 0.5, radius: 0.78 });

    const fireLight = new THREE.PointLight(0xff8c2b, 5.2, 20, 1.4);
    fireLight.position.set(0, 1.7, 0.5);
    group.add(fireLight);

    // 8. Perimeter Defensive Walls
    const wallHeight = 0.85 + baseUpgrades.walls * 0.42;
    const pWallMat = baseUpgrades.walls >= 2 ? steelWallMat : baseUpgrades.walls === 1 ? sandbagMat : woodMat;
    const segs: [number, number, number, number][] = [
      [-6.8, -11.2, 8.6, 0.6],
      [6.8, -11.2, 8.6, 0.6],
      [-6.8, 11.2, 8.6, 0.6],
      [6.8, 11.2, 8.6, 0.6],
      [-11.2, -6.8, 0.6, 8.6],
      [-11.2, 6.8, 0.6, 8.6],
      [11.2, -6.8, 0.6, 8.6],
      [11.2, 6.8, 0.6, 8.6],
    ];
    for (const [wx, wz, ww, wd] of segs) {
      addBox(wx, wallHeight / 2, wz, ww, wallHeight, wd, pWallMat, true);
    }

    // Perimeter Warm Gate Lanterns for rich night/day contrast
    const lanternGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      }),
    );
    [[-2.4, 11.1], [2.4, 11.1], [-2.4, -11.1], [2.4, -11.1]].forEach(([lx, lz]) => {
      addBox(lx, 1.35, lz, 0.16, 2.7, 0.16, steelWallMat);
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), lanternGlassMat);
      bulb.position.set(lx, 2.75, lz);
      group.add(bulb);
    });

    // 9. Automated Sentry Turret
    if (baseUpgrades.turret >= 1) {
      turretPos = new THREE.Vector3(3.2, 0, 10.6);
      const basePed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.65, 1.1, 10)), steelWallMat);
      basePed.position.set(turretPos.x, 0.55, turretPos.z);
      basePed.castShadow = true;
      group.add(basePed);
      circleColliders.push({ x: turretPos.x, z: turretPos.z, radius: 0.7 });

      turretHead = new THREE.Group();
      turretHead.position.set(turretPos.x, 1.25, turretPos.z);
      const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.35, 0.7)), steelWallMat);
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 8)), metalMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0, 0.5);
      const beacon = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.09, 8, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8 })),
      );
      beacon.position.y = 0.25;
      turretHead.add(housing, barrel, beacon);
      group.add(turretHead);
    }

    // 10. Dungeon Portal Nexus (South Courtyard at 0, 0, 26)
    const portalGrp = new THREE.Group();
    portalGrp.position.set(0, 0, 26);
    const pStone = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.75, metalness: 0.3 }));
    const pGlow = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.6, roughness: 0.2 }),
    );
    const pBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.6, 0.35, 12)), pStone);
    pBase.position.y = 0.175;
    const pRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.1, 0.22, 10, 28)), pStone);
    pRing.position.y = 2.4;
    const pCore = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.75, 0.07, 8, 28)), pGlow);
    pCore.position.y = 2.4;
    portalGrp.add(pBase, pRing, pCore);
    animatedMeshes.push({ mesh: pCore, speed: 1.4, axis: 'y', baseY: 2.4 });
    group.add(portalGrp);
    interactives.push({
      id: 'dungeon_nexus_portal',
      kind: 'portal',
      x: 0,
      z: 26,
      radius: 3.8,
      label: 'Dungeon Rift Gate',
      sublabel: 'Enter 10 Progressive Dungeons (Lv 250 – Lv 2000)',
      mesh: portalGrp,
      consumed: false,
      respawnTimer: 0,
    });

    // 11. Upgraded Ruined Gas Station & Abandoned Roadside Vehicles
    const ruinMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.brickWall,
        normalMap: textures.brickNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.9,
      }),
    );
    // Concrete forecourt pad + station building walls + pitched canopy overhang
    addBox(27.5, 0.08, -26.5, 14.5, 0.16, 11.5, concreteMat);
    addBox(31.2, 1.45, -30.5, 7.6, 2.8, 0.4, ruinMat, true);
    addBox(34.8, 1.45, -26.5, 0.4, 2.8, 8.2, ruinMat, true);
    addBox(27.6, 1.45, -28.4, 0.4, 2.8, 4.2, ruinMat, true);
    addBox(31.2, 2.95, -26.6, 7.8, 0.26, 8.4, metalMat);
    // Forecourt station canopy + fascia trim + pillars + twin fuel dispensers
    addBox(25.0, 3.65, -26.0, 5.8, 0.35, 7.6, steelWallMat);
    addBox(25.0, 3.88, -26.0, 6.0, 0.18, 7.8, drumMat);
    addBox(22.8, 1.8, -22.8, 0.36, 3.6, 0.36, steelWallMat, true);
    addBox(22.8, 1.8, -29.2, 0.36, 3.6, 0.36, steelWallMat, true);
    addBox(27.0, 1.8, -22.8, 0.36, 3.6, 0.36, steelWallMat, true);
    const fuelPumpBox = addBox(24.9, 0.72, -24.5, 0.75, 1.45, 0.6, drumMat, true);
    addBox(24.9, 0.72, -27.5, 0.75, 1.45, 0.6, drumMat, true);
    addBox(24.9, 1.15, -24.5, 0.45, 0.35, 0.64, windowGlowMat);
    addBox(24.9, 1.15, -27.5, 0.45, 0.35, 0.64, windowGlowMat);

    // Interactive Fuel Pump for Scavenger Dirt Bike
    interactives.push({
      id: 'gas_pump_refuel',
      kind: 'gas_pump',
      x: 24.9,
      z: -24.5,
      radius: 2.9,
      label: 'Refuel Scavenger Dirt Bike',
      sublabel: 'Top up Fuel Tank (25 Coins)',
      mesh: fuelPumpBox,
      consumed: false,
      respawnTimer: 0,
    });

    // Scavenger Dirt Bike parked beside Gas Station forecourt
    bikeMesh = createDirtBikeModel(textures, extras?.bikeRepaired ?? false);
    bikeMesh.group.position.set(21.5, 0, -24.5);
    bikeMesh.group.rotation.y = Math.PI * 0.85;
    group.add(bikeMesh.group);
    interactives.push({
      id: 'scavenger_bike',
      kind: 'bike',
      x: 21.5,
      z: -24.5,
      radius: 2.8,
      label: extras?.bikeRepaired ? 'Ride Scavenger Dirt Bike' : 'Repair Dirt Bike (8 Scrap + 120 Coins)',
      sublabel: extras?.bikeRepaired ? 'High-Speed Wasteland Traversal (17 m/s)' : 'Needs Scrap & Coins at Gas Station',
      mesh: bikeMesh.group,
      consumed: false,
      respawnTimer: 0,
    });

    // Craftable Perimeter Traps (Barbed Wire, Shock Pylons, Blast Mines)
    const trapCfg = extras?.baseTraps;
    const wireSpots: [number, number][] = [[-4.2, 12.6], [4.2, 12.6], [-4.2, -12.6], [4.2, -12.6]];
    for (let w = 0; w < Math.min(wireSpots.length, trapCfg?.barbedWire ?? 0); w++) {
      const [wx, wz] = wireSpots[w];
      const wire = createBarbedWireModel();
      wire.position.set(wx, 0, wz);
      group.add(wire);
      barbedWires.push({ x: wx, z: wz });
    }
    const pylonSpots: [number, number][] = [[-9.6, 12.4], [9.6, 12.4]];
    for (let p = 0; p < Math.min(pylonSpots.length, trapCfg?.shockPylons ?? 0); p++) {
      const [px, pz] = pylonSpots[p];
      const { group: pg, orb } = createShockPylonModel();
      pg.position.set(px, 0, pz);
      group.add(pg);
      circleColliders.push({ x: px, z: pz, radius: 0.65 });
      shockPylons.push({ x: px, z: pz, orb });
      animatedMeshes.push({ mesh: orb, speed: 2.8, axis: 'y', baseY: 2.68 });
    }
    const mineSpots: [number, number][] = [[-2.2, 13.8], [2.2, 13.8], [13.2, -2.5], [-13.2, 2.5]];
    for (let m = 0; m < Math.min(mineSpots.length, trapCfg?.mines ?? 0); m++) {
      const [mx, mz] = mineSpots[m];
      const mine = createBlastMineModel();
      mine.position.set(mx, 0, mz);
      group.add(mine);
      mines.push({ id: `base_mine_${m}`, x: mx, z: mz, mesh: mine, armed: true });
    }

    // Multi-part Wrecked Vehicles along road & ruin perimeter
    const addWreckedVehicle = (vx: number, vz: number, rotY: number, paintHex: number, isPickup: boolean) => {
      const carGrp = new THREE.Group();
      carGrp.position.set(vx, 0, vz);
      carGrp.rotation.y = rotY;
      const paintMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: paintHex,
          map: textures.corrugatedMetal,
          metalness: 0.48,
          roughness: 0.66,
        }),
      );
      const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 }));
      const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.18 }));

      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.56, isPickup ? 4.3 : 3.9)), paintMat);
      chassis.position.y = 0.55;
      chassis.castShadow = true;
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.56, isPickup ? 1.5 : 1.9)), paintMat);
      cabin.position.set(0, 1.05, isPickup ? 0.35 : -0.15);
      cabin.castShadow = true;
      const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.42, isPickup ? 1.56 : 1.96)), glassMat);
      windshield.position.set(0, 1.05, isPickup ? 0.35 : -0.15);
      const bumperF = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.18, 0.18)), steelWallMat);
      bumperF.position.set(0, 0.36, isPickup ? 2.18 : 1.98);
      carGrp.add(chassis, cabin, windshield, bumperF);

      [[-0.88, 1.25], [0.88, 1.25], [-0.88, -1.25], [0.88, -1.25]].forEach(([wx, wz]) => {
        const wheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12)), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.36, wz);
        wheel.castShadow = true;
        carGrp.add(wheel);
      });
      group.add(carGrp);
      circleColliders.push({ x: vx, z: vz, radius: 1.95 });
    };

    addWreckedVehicle(20.6, -11.5, 0.32, 0x7c3a2d, true);
    addWreckedVehicle(23.8, 11.2, -0.44, 0x3b4d5e, false);
    addWreckedVehicle(31.5, -22.2, 1.22, 0x5c5346, true);

    // Hidden Rare Weapon Cache (Valkyrie Recon Carbine) tucked behind the gas station ruins
    if (!firstRareWeaponCollected) {
      const { group: cacheGrp, floatingRifle } = createRareWeaponCacheModel(textures);
      cacheGrp.position.set(34.5, 0, -18.5);
      cacheGrp.rotation.y = -0.5;
      group.add(cacheGrp);
      circleColliders.push({ x: 34.5, z: -18.5, radius: 0.9 });
      animatedMeshes.push({ mesh: floatingRifle, speed: 1.6, axis: 'y', baseY: 0.92 });
      interactives.push({
        id: 'ow_rare_weapon_cache',
        kind: 'rare_cache',
        x: 34.5,
        z: -18.5,
        radius: 2.7,
        label: 'Open Military Weapons Cache',
        sublabel: 'Rare Weapon Stash · Valkyrie Carbine',
        mesh: cacheGrp,
        consumed: false,
        respawnTimer: 0,
      });
    }

    // 12. Natural Outer Forest & Rocks (Two-Tier Pine Foliage + Bark + Event Clearing Guard)
    const isNearClearing = (x: number, z: number) =>
      WORLD_EVENT_CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < 10.5) ||
      Math.hypot(x + 40, z - 18) < 12;

    const baseTreeCount =
      graphicsQuality === 'low' ? 75 : graphicsQuality === 'medium' ? 120 : graphicsQuality === 'ultra' ? 220 : 170;
    const foliageMult = foliageDensity === 'low' ? 0.55 : foliageDensity === 'medium' ? 0.82 : 1.12;
    const treeCount = Math.max(40, Math.round(baseTreeCount * foliageMult));
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.4, 2.8, 8));
    const trunkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.barkDiffuse,
        normalMap: textures.woodNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.92,
      }),
    );
    const foliageLowerGeo = trackGeo(new THREE.ConeGeometry(1.85, 3.1, 7));
    const foliageUpperGeo = trackGeo(new THREE.ConeGeometry(1.3, 2.8, 7));
    const foliageMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: storyFlags.worldCured ? 0x45a349 : 0x3b6e35,
        roughness: 0.8,
      }),
    );
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crownsLower = new THREE.InstancedMesh(foliageLowerGeo, foliageMat, treeCount);
    const crownsUpper = new THREE.InstancedMesh(foliageUpperGeo, foliageMat, treeCount);
    trunks.castShadow = graphicsQuality !== 'low';
    crownsLower.castShadow = graphicsQuality === 'high' || graphicsQuality === 'ultra';
    crownsUpper.castShadow = graphicsQuality === 'ultra';
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < treeCount; i++) {
      const ring = i < treeCount * 0.55 ? 64 + (i % 18) : 22 + ((i * 13) % 38);
      const angle = (i * 2.39996) % (Math.PI * 2);
      let tx = Math.cos(angle) * ring;
      let tz = Math.sin(angle) * ring;
      if (Math.abs(tx - 22) < 6 || (Math.abs(tz + 24) < 6 && tx > 10)) tx += 9;
      if (Math.hypot(tx, tz) < 17) tx += 22;
      if (isNearClearing(tx, tz)) {
        // Push obstructed tree smoothly into outer forest perimeter
        const outA = Math.atan2(tz, tx);
        tx = Math.cos(outA) * 66;
        tz = Math.sin(outA) * 66;
      }
      const sc = 0.84 + ((i * 17) % 36) / 100;
      dummy.position.set(tx, 1.4 * sc, tz);
      dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 2.95 * sc, tz);
      dummy.updateMatrix();
      crownsLower.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 4.45 * sc, tz);
      dummy.updateMatrix();
      crownsUpper.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.29 + ((i % 7) - 3) * 0.015, storyFlags.worldCured ? 0.56 : 0.42, 0.36 + (i % 4) * 0.05);
      crownsLower.setColorAt(i, tint);
      crownsUpper.setColorAt(i, tint);
      if (Math.hypot(tx, tz) < 63.5) circleColliders.push({ x: tx, z: tz, radius: 0.65 * sc });
    }
    trunks.instanceMatrix.needsUpdate = true;
    crownsLower.instanceMatrix.needsUpdate = true;
    crownsUpper.instanceMatrix.needsUpdate = true;
    if (crownsLower.instanceColor) crownsLower.instanceColor.needsUpdate = true;
    if (crownsUpper.instanceColor) crownsUpper.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crownsLower.computeBoundingSphere();
    crownsUpper.computeBoundingSphere();
    group.add(trunks, crownsLower, crownsUpper);

    const baseRockCount = graphicsQuality === 'low' ? 35 : graphicsQuality === 'ultra' ? 75 : 55;
    const rockCount = Math.max(24, Math.round(baseRockCount * foliageMult));
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.5, 0));
    const rockMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b727d,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.84,
      }),
    );
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = graphicsQuality !== 'low';
    rocks.receiveShadow = true;
    for (let i = 0; i < rockCount; i++) {
      const ang = (i / rockCount) * Math.PI * 2;
      let dist = i < 30 ? 66 + (i % 5) * 1.5 : 26 + ((i * 11) % 32);
      let rx = Math.cos(ang) * dist;
      let rz = Math.sin(ang) * dist;
      if (isNearClearing(rx, rz)) {
        dist = 67;
        rx = Math.cos(ang) * dist;
        rz = Math.sin(ang) * dist;
      }
      const sc = i < 30 ? 1.8 + (i % 3) * 0.7 : 0.75 + (i % 3) * 0.25;
      dummy.position.set(rx, sc * 0.55, rz);
      dummy.rotation.set(i * 0.4, i * 0.9, 0);
      dummy.scale.set(sc * 1.2, sc * 0.85, sc);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      if (dist < 63) circleColliders.push({ x: rx, z: rz, radius: sc * 1.15 });
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);

    // Instanced Wild Grass & Scrub Tufts (1 GPU draw call for atmospheric depth)
    const rawGrassCount =
      graphicsQuality === 'low' ? 48 : graphicsQuality === 'medium' ? 110 : graphicsQuality === 'ultra' ? 280 : 210;
    const grassCount = Math.max(36, Math.round(rawGrassCount * foliageMult));
    const grassGeo = trackGeo(new THREE.ConeGeometry(0.26, 0.68, 4));
    const grassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: storyFlags.worldCured ? 0x56eb8f : 0x6ea843,
        roughness: 0.8,
      }),
    );
    const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    for (let i = 0; i < grassCount; i++) {
      const ang = (i * 2.39996 + 0.5) % (Math.PI * 2);
      const dist = 15 + ((i * 19) % 45);
      let gx = Math.cos(ang) * dist;
      let gz = Math.sin(ang) * dist;
      if (Math.abs(gx - 22) < 5.2 || (Math.abs(gz + 24) < 5 && gx > 12)) gx += 7;
      const sc = 0.78 + (i % 5) * 0.14;
      dummy.position.set(gx, 0.27 * sc, gz);
      dummy.rotation.set((i % 3 - 1) * 0.14, i * 0.8, ((i + 1) % 3 - 1) * 0.14);
      dummy.scale.set(sc * (0.9 + (i % 3) * 0.12), sc * (0.95 + (i % 4) * 0.12), sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    grassInst.computeBoundingSphere();
    group.add(grassInst);

    // Colorful Wildflower & Clover Clusters (1 GPU draw call, enriches Overworld color palette)
    const bloomCount = graphicsQuality === 'low' ? 32 : Math.round(88 * foliageMult);
    const bloomGeo = trackGeo(new THREE.OctahedronGeometry(0.21, 0));
    const bloomMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x166534,
        emissiveIntensity: storyFlags.worldCured ? 0.65 : 0.42,
        roughness: 0.4,
      }),
    );
    const bloomsInst = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomCount);
    const bloomTint = new THREE.Color();
    const bloomPalette = [0xfcd34d, 0x38bdf8, 0xfb7185, 0x4ade80, 0xe879f9];
    for (let i = 0; i < bloomCount; i++) {
      const ang = (i * 2.39996 + 1.3) % (Math.PI * 2);
      const dist = 16 + ((i * 23) % 44);
      let bx = Math.cos(ang) * dist;
      let bz = Math.sin(ang) * dist;
      if (Math.abs(bx) < 4.5 || Math.abs(bz) < 4.5) bx += 6.5;
      const sc = 0.8 + (i % 4) * 0.16;
      dummy.position.set(bx, 0.22 * sc, bz);
      dummy.rotation.set(i * 0.4, i * 0.9, 0);
      dummy.scale.set(sc * 1.15, sc * 0.72, sc * 1.15);
      dummy.updateMatrix();
      bloomsInst.setMatrixAt(i, dummy.matrix);
      bloomTint.setHex(bloomPalette[i % bloomPalette.length]);
      bloomsInst.setColorAt(i, bloomTint);
    }
    bloomsInst.instanceMatrix.needsUpdate = true;
    if (bloomsInst.instanceColor) bloomsInst.instanceColor.needsUpdate = true;
    bloomsInst.computeBoundingSphere();
    group.add(bloomsInst);

    addChest('ow_chest_1', 'common', 17, 14, -0.5);
    addChest('ow_chest_2', 'common', -18, 12, 0.8);
    addChest('ow_chest_3', 'rare', 31, -28, -0.4);
    addChest('ow_chest_4', 'epic', -36, -30, 0.5);
    addChest('ow_chest_5', 'legendary', 42, 34, -0.8);

    addResourceNode('ow_wood_1', 'wood', -17, -14);
    addResourceNode('ow_wood_2', 'wood', -26, 20);
    addResourceNode('ow_wood_3', 'wood', 18, 32);
    addResourceNode('ow_scrap_1', 'scrap', 20, -14);
    addResourceNode('ow_scrap_2', 'scrap', 27, -21);
    addResourceNode('ow_scrap_3', 'scrap', 36, 10);
    addResourceNode('ow_herb_1', 'herbs', -24, -4);
    addResourceNode('ow_herb_2', 'herbs', -12, 30);
    addResourceNode('ow_wc_1', 'worldCrystals', 32, 16);
    addResourceNode('ow_wc_2', 'worldCrystals', -28, -22);
    addResourceNode('ow_wc_3', 'worldCrystals', 14, -36);

    const owNormal: [number, number][] = [
      [18, 12], [-20, 14], [19, -18], [-22, -16], [28, 6], [-28, 4], [12, 34], [-14, -34],
    ];
    owNormal.forEach(([sx, sz]) => spawns.push({ x: sx, z: sz, category: 'normal', respawnDelay: 18 }));

    const owIntel: [number, number][] = [
      [27, -25], [34, -22], [32, -32], [-32, -26], [38, 22],
    ];
    owIntel.forEach(([sx, sz]) => spawns.push({ x: sx, z: sz, category: 'intelligent', respawnDelay: 22 }));

    spawns.push({ x: -38, z: -34, category: 'giant', respawnDelay: 35 });
    spawns.push({ x: 42, z: 30, category: 'giant', respawnDelay: 35 });

    // 13. Level 25-Milestone Boss Arena Zone (Southwest clearing at -40, 18)
    const mx = -40;
    const mz = 18;
    milestoneZoneCenter = { x: mx, z: mz, radius: 17 };
    const arenaFloorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x261d22, roughness: 0.88 }));
    const arenaPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.5, 9.2, 0.14, 24)), arenaFloorMat);
    arenaPad.position.set(mx, 0.06, mz);
    arenaPad.receiveShadow = true;
    const hazardRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.35,
        roughness: 0.3,
      }),
    );
    const hazardRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(7.9, 8.45, 32)), hazardRingMat);
    hazardRing.rotation.x = -Math.PI / 2;
    hazardRing.position.set(mx, 0.15, mz);
    group.add(arenaPad, hazardRing);

    const monolithMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x332b30, roughness: 0.82 }));
    for (let p = 0; p < 6; p++) {
      const ang = (p / 6) * Math.PI * 2;
      const px = mx + Math.cos(ang) * 8.4;
      const pz = mz + Math.sin(ang) * 8.4;
      addBox(px, 1.5, pz, 0.9, 3.0, 0.9, monolithMat, true);
      const cap = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.26, 0)), hazardRingMat);
      cap.position.set(px, 3.25, pz);
      group.add(cap);
      animatedMeshes.push({ mesh: cap, speed: 2.2, axis: 'bob', baseY: 3.25 });
    }
    const centerOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.55, 0)), hazardRingMat);
    centerOrb.position.set(mx, 1.65, mz);
    group.add(centerOrb);
    animatedMeshes.push({ mesh: centerOrb, speed: 1.6, axis: 'y', baseY: 1.65 });
  }

  // ============================================================================
  // DUNGEON 1: DUNGEON OF CRYSTALS (Lv 250)
  // ============================================================================
  else if (zone === 'dungeon_crystals') {
    walkRadius = 42;
    playerStart.set(0, 0, 32);

    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.obsidianFloor,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.62,
        metalness: 0.28,
      }),
    );
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(56, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const obsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x222c3d, roughness: 0.72, metalness: 0.22 }));
    const crystalMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.3 }),
    );

    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const px = Math.cos(ang) * 44;
      const pz = Math.sin(ang) * 44;
      const h = 7 + (i % 4) * 2;
      addBox(px, h / 2, pz, 4.8, h, 4.8, obsMat);
      if (i % 2 === 0) {
        const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.8, 3.4, 5)), crystalMat);
        spire.position.set(px * 0.88, 1.7, pz * 0.88);
        spire.rotation.z = ((i % 3) - 1) * 0.2;
        group.add(spire);
      }
    }

    [[-12, 10], [12, 10], [-14, -8], [14, -8]].forEach(([px, pz]) => addBox(px, 2.2, pz, 2.8, 4.4, 2.8, obsMat, true));

    const crystalSpots: [number, number][] = [
      [-18, 18], [18, 18], [-22, -2], [22, -2], [-14, -22], [14, -22],
    ];
    crystalSpots.forEach(([cx, cz], idx) => {
      const cGrp = new THREE.Group();
      cGrp.position.set(cx, 0, cz);
      for (let k = 0; k < 3; k++) {
        const shard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42 - k * 0.08, 1.9 - k * 0.3, 5)), crystalMat);
        shard.position.set((k - 1) * 0.4, 0.85, (k % 2) * 0.25);
        shard.rotation.z = (k - 1) * 0.28;
        cGrp.add(shard);
      }
      group.add(cGrp);
      circleColliders.push({ x: cx, z: cz, radius: 0.9 });
      interactives.push({
        id: `d1_crystal_${idx}`,
        kind: 'crystal',
        x: cx,
        z: cz,
        radius: 2.8,
        label: 'Mine Mana Crystal Vein',
        sublabel: 'Requires Lv 250 Pickaxe',
        mesh: cGrp,
        resourceKey: 'manaCrystals',
        consumed: false,
        respawnTimer: 0,
      });
    });

    addChest('d1_chest_1', 'rare', -26, 8, 0.7);
    addChest('d1_chest_2', 'epic', 26, -12, -0.7);
    addChest('d1_chest_3', 'legendary', 0, -34, 0);
    addExitPortal('d1_exit', 0, 36, crystalMat, 'Exit Dungeon of Crystals');

    spawns.push({ x: -10, z: 16, category: 'normal', respawnDelay: 25 });
    spawns.push({ x: 10, z: 16, category: 'normal', respawnDelay: 25 });
    spawns.push({ x: -16, z: 0, category: 'intelligent', respawnDelay: 28 });
    spawns.push({ x: 16, z: 0, category: 'intelligent', respawnDelay: 28 });
    spawns.push({ x: 0, z: -8, category: 'giant', respawnDelay: 40 });
    spawns.push({ x: 0, z: -26, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 2: DUNGEON OF UNDERWORLD (Lv 400) — Rescue Marcus
  // ============================================================================
  else if (zone === 'dungeon_underworld') {
    walkRadius = 44;
    playerStart.set(0, 0, 34);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.underworldFloor, bumpMap: textures.stoneBump, bumpScale: 0.05, roughness: 0.72, metalness: 0.2 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(58, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const demonStone = trackMat(new THREE.MeshStandardMaterial({ color: 0x342442, roughness: 0.75 }));
    const runeGlow = trackMat(new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.6 }));

    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      addBox(Math.cos(ang) * 45, 4, Math.sin(ang) * 45, 5, 8, 5, demonStone);
    }
    [[-10, 12], [10, 12], [-10, -4], [10, -4], [-10, -18], [10, -18]].forEach(([px, pz], idx) => {
      addBox(px, 2.5, pz, 2.2, 5, 2.2, demonStone, true);
      const brazier = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.36, 0)), runeGlow);
      brazier.position.set(px, 5.25, pz);
      group.add(brazier);
      animatedMeshes.push({ mesh: brazier, speed: 1.8 + idx * 0.15, axis: 'bob', baseY: 5.25 });
    });

    addResourceNode('d2_skull_1', 'demonSkulls', -22, 18);
    addResourceNode('d2_skull_2', 'demonSkulls', 22, 18);
    addResourceNode('d2_essence_1', 'darkEssence', -24, -10);
    addResourceNode('d2_essence_2', 'darkEssence', 24, -10);
    addResourceNode('d2_skull_3', 'demonSkulls', 0, -12);

    const cageBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.2, 2.4, 0.2, 10)), demonStone);
    cageBase.position.set(0, 0.1, -35);
    group.add(cageBase);

    if (!storyFlags.friendRescued) {
      const cageGrp = new THREE.Group();
      cageGrp.position.set(0, 0, -35);
      const barMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.85, roughness: 0.25 }));
      for (let b = 0; b < 10; b++) {
        const ang = (b / 10) * Math.PI * 2;
        const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6)), barMat);
        bar.position.set(Math.cos(ang) * 1.65, 1.4, Math.sin(ang) * 1.65);
        cageGrp.add(bar);
      }
      marcusCageBars = cageGrp;
      group.add(cageGrp);
      interactives.push({
        id: 'd2_rescue_marcus',
        kind: 'rescue_friend',
        x: 0,
        z: -35,
        radius: 3.5,
        label: 'Unlock Demon Cage & Rescue Marcus',
        sublabel: 'Story Objective · Defeat Underworld King first!',
        mesh: cageGrp,
        consumed: false,
        respawnTimer: 0,
      });
    }

    addChest('d2_chest_1', 'epic', -28, 2, 0.6);
    addChest('d2_chest_2', 'legendary', 28, -22, -0.6);
    addExitPortal('d2_exit', 0, 38, runeGlow, 'Exit Dungeon of Underworld');

    spawns.push({ x: -12, z: 20, category: 'normal', respawnDelay: 25 });
    spawns.push({ x: 12, z: 20, category: 'intelligent', respawnDelay: 25 });
    spawns.push({ x: -18, z: -2, category: 'intelligent', respawnDelay: 28 });
    spawns.push({ x: 18, z: -2, category: 'giant', respawnDelay: 38 });
    spawns.push({ x: 0, z: -24, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 3: DUNGEON OF HELL (Lv 600) — Molten Lava & Hell Potion
  // ============================================================================
  else if (zone === 'dungeon_hell') {
    walkRadius = 42;
    playerStart.set(0, 0, 33);

    const lavaMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.lavaFlow,
        emissive: 0xea580c,
        emissiveMap: textures.lavaFlow,
        emissiveIntensity: 1.5,
        roughness: 0.4,
      }),
    );
    const lavaSea = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(72, 48)), lavaMat);
    lavaSea.rotation.x = -Math.PI / 2;
    lavaSea.position.y = -0.55;
    group.add(lavaSea);

    const hellMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.hellFloor, bumpMap: textures.stoneBump, bumpScale: 0.06, roughness: 0.85 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(43, 40)), hellMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const basaltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x34201f, roughness: 0.85 }));
    const fireGlow = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 2.0 }));
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const px = Math.cos(ang) * 44;
      const pz = Math.sin(ang) * 44;
      addBox(px, 3.5, pz, 4.2, 7, 4.2, basaltMat);
      if (i % 3 === 0) {
        const ember = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.65, 1.5, 6)), fireGlow);
        ember.position.set(px * 0.9, 1.2, pz * 0.9);
        group.add(ember);
      }
    }

    [[-12, 8], [12, 8], [-14, -12], [14, -12]].forEach(([px, pz]) => addBox(px, 2.2, pz, 2.5, 4.4, 2.5, basaltMat, true));

    addResourceNode('d3_hell_1', 'hellCrystals', -22, 16);
    addResourceNode('d3_hell_2', 'hellCrystals', 22, 16);
    addResourceNode('d3_hell_3', 'hellCrystals', -20, -14);
    addResourceNode('d3_hell_4', 'hellCrystals', 20, -14);

    if (!storyFlags.hasHellPotion) {
      const pedGrp = new THREE.Group();
      pedGrp.position.set(0, 0, -34);
      const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.95, 1.0, 8)), basaltMat);
      ped.position.y = 0.5;
      const flask = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.42, 0)), fireGlow);
      flask.position.y = 1.45;
      pedGrp.add(ped, flask);
      animatedMeshes.push({ mesh: flask, speed: 2.2, axis: 'y', baseY: 1.45 });
      group.add(pedGrp);
      interactives.push({
        id: 'd3_hell_potion',
        kind: 'hell_potion',
        x: 0,
        z: -34,
        radius: 3.0,
        label: 'Collect Hell Potion',
        sublabel: 'Antidote to cure Marcus at Main Base',
        mesh: pedGrp,
        consumed: false,
        respawnTimer: 0,
      });
    }

    addChest('d3_chest_1', 'epic', -24, 14, 0.4);
    addChest('d3_chest_2', 'legendary', 24, -18, -0.4);
    addExitPortal('d3_exit', 0, 37, fireGlow, 'Exit Dungeon of Hell');

    spawns.push({ x: -12, z: 18, category: 'intelligent', respawnDelay: 24 });
    spawns.push({ x: 12, z: 18, category: 'intelligent', respawnDelay: 24 });
    spawns.push({ x: -16, z: -2, category: 'giant', respawnDelay: 35 });
    spawns.push({ x: 16, z: -2, category: 'giant', respawnDelay: 35 });
    spawns.push({ x: 0, z: -24, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 4: FROZEN ABYSS (Lv 800) — Glacial Ice Spires & Frozen Lake
  // ============================================================================
  else if (zone === 'dungeon_frost') {
    walkRadius = 44;
    playerStart.set(0, 0, 34);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.frostFloor, bumpMap: textures.stoneBump, bumpScale: 0.03, roughness: 0.25, metalness: 0.2 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(58, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const glacierMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x356480, roughness: 0.3, metalness: 0.15 }));
    const iceGlow = trackMat(new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 1.5, roughness: 0.15 }));

    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const dist = 44 + (i % 2) * 2.5;
      const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.2, 10 + (i % 4) * 2.5, 6)), glacierMat);
      spire.position.set(Math.cos(ang) * dist, 5, Math.sin(ang) * dist);
      spire.rotation.z = Math.cos(ang) * 0.12;
      group.add(spire);
    }

    [[-13, 12], [13, 12], [-15, -8], [15, -8], [0, 4]].forEach(([ix, iz], idx) => {
      const col = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.7, 5.2 + (idx % 2) * 1.4, 5)), iceGlow);
      col.position.set(ix, 2.6, iz);
      group.add(col);
      circleColliders.push({ x: ix, z: iz, radius: 1.5 });
    });

    addResourceNode('d4_frost_1', 'frostShards', -24, 16);
    addResourceNode('d4_frost_2', 'frostShards', 24, 16);
    addResourceNode('d4_frost_3', 'frostShards', -22, -16);
    addResourceNode('d4_frost_4', 'frostShards', 22, -16);

    addChest('d4_chest_1', 'epic', -26, 2, 0.4);
    addChest('d4_chest_2', 'legendary', 26, -22, -0.4);
    addExitPortal('d4_exit', 0, 38, iceGlow, 'Exit Frozen Abyss');

    spawns.push({ x: -12, z: 20, category: 'intelligent', respawnDelay: 24 });
    spawns.push({ x: 12, z: 20, category: 'intelligent', respawnDelay: 24 });
    spawns.push({ x: -18, z: -2, category: 'giant', respawnDelay: 34 });
    spawns.push({ x: 18, z: -2, category: 'giant', respawnDelay: 34 });
    spawns.push({ x: 0, z: -26, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 5: DUNGEON OF THE LOST FOREST (Lv 1000) — Giant Roots & Poison Mist
  // ============================================================================
  else if (zone === 'dungeon_forest') {
    walkRadius = 45;
    playerStart.set(0, 0, 35);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.forestFloor, bumpMap: textures.groundBump, bumpScale: 0.07, roughness: 0.9 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(60, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const barkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f2e22, bumpMap: textures.woodBump, bumpScale: 0.06, roughness: 0.9 }));
    const sporeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x16a34a, emissiveIntensity: 1.5, transparent: true, opacity: 0.85 }));

    // Haunted gnarled perimeter trees & giant roots
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const px = Math.cos(ang) * 45;
      const pz = Math.sin(ang) * 45;
      const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 2.2, 11, 7)), barkMat);
      trunk.position.set(px, 5.5, pz);
      trunk.rotation.z = Math.sin(i) * 0.14;
      group.add(trunk);
      if (i % 3 === 0) {
        const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.1, 1.4, 7)), sporeMat);
        cap.position.set(px * 0.86, 0.7, pz * 0.86);
        group.add(cap);
      }
    }

    // Interior colossal roots, Elven Rune Obelisks, arcane wisps & mist pools
    const elfRuneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x10b981, emissiveIntensity: 1.75, roughness: 0.2 }));
    [[-13, 12], [13, 12], [-15, -8], [15, -8]].forEach(([rx, rz], idx) => {
      const rootPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.0, 1.8, 5.5, 8)), barkMat);
      rootPillar.position.set(rx, 2.75, rz);
      rootPillar.castShadow = graphicsQuality !== 'low';
      const runeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.22, 0.1, 6, 16)), elfRuneMat);
      runeRing.rotation.x = Math.PI / 2;
      runeRing.position.set(rx, 3.2, rz);
      const wisp = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.45, 0)), sporeMat);
      wisp.position.set(rx, 6.2, rz);
      group.add(rootPillar, runeRing, wisp);
      animatedMeshes.push({ mesh: wisp, speed: 2.0 + idx * 0.25, axis: 'bob', baseY: 6.2 });
      circleColliders.push({ x: rx, z: rz, radius: 1.55 });
    });

    const mistPoolL = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.5, 20)), sporeMat);
    mistPoolL.rotation.x = -Math.PI / 2;
    mistPoolL.position.set(-20, 0.04, 2);
    const mistPoolR = mistPoolL.clone();
    mistPoolR.position.x = 20;
    group.add(mistPoolL, mistPoolR);

    addResourceNode('d5_nature_1', 'natureEssence', -24, 16);
    addResourceNode('d5_nature_2', 'natureEssence', 24, 16);
    addResourceNode('d5_nature_3', 'natureEssence', -22, -16);
    addResourceNode('d5_nature_4', 'natureEssence', 22, -16);

    addChest('d5_chest_1', 'epic', -28, 0, 0.5);
    addChest('d5_chest_2', 'legendary', 28, -22, -0.5);
    addExitPortal('d5_exit', 0, 39, sporeMat, 'Exit Lost Forest');

    spawns.push({ x: -12, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: 12, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: -18, z: -2, category: 'giant', respawnDelay: 32 });
    spawns.push({ x: 18, z: -2, category: 'giant', respawnDelay: 32 });
    spawns.push({ x: 0, z: -27, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 6: BIOHAZARD LABORATORY (Lv 1200) — Containment Tanks & Catwalks
  // ============================================================================
  else if (zone === 'dungeon_biovault') {
    walkRadius = 44;
    playerStart.set(0, 0, 34);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.biovaultFloor, roughnessMap: textures.metalRoughness, roughness: 0.38, metalness: 0.35 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(58, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x283e45, metalness: 0.68, roughness: 0.32 }));
    const bioGlow = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0d9488, emissiveIntensity: 1.5, transparent: true, opacity: 0.85 }),
    );
    const waterMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f3b3b, emissive: 0x0d9488, emissiveIntensity: 0.25, roughness: 0.12, metalness: 0.4 }),
    );

    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      addBox(Math.cos(ang) * 45, 3.8, Math.sin(ang) * 45, 5.2, 7.6, 4.4, steelMat);
    }

    const poolL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 0.08, 46)), waterMat);
    poolL.position.set(-14, 0.03, 0);
    const poolR = poolL.clone();
    poolR.position.x = 14;
    group.add(poolL, poolR);
    addBox(0, 0.12, 0, 8.5, 0.24, 58, steelMat);

    [[-8, 14], [8, 14], [-8, 0], [8, 0], [-8, -14], [8, -14]].forEach(([tx, tz], idx) => {
      const capB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.25, 0.6, 12)), steelMat);
      capB.position.set(tx, 0.3, tz);
      const glass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 3.4, 12)), bioGlow);
      glass.position.set(tx, 2.3, tz);
      const capT = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.2, 1.15, 0.5, 12)), steelMat);
      capT.position.set(tx, 4.2, tz);
      group.add(capB, glass, capT);
      circleColliders.push({ x: tx, z: tz, radius: 1.25 });
      if (idx % 2 === 0) {
        const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 16, 8)), steelMat);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(0, 4.3, tz);
        group.add(pipe);
      }
    });

    addResourceNode('d6_bio_1', 'bioEssence', -24, 16);
    addResourceNode('d6_bio_2', 'bioEssence', 24, 16);
    addResourceNode('d6_bio_3', 'bioEssence', -24, -14);
    addResourceNode('d6_bio_4', 'bioEssence', 24, -14);

    addChest('d6_chest_1', 'epic', -26, 2, 0.5);
    addChest('d6_chest_2', 'legendary', 26, -24, -0.5);
    addExitPortal('d6_exit', 0, 38, bioGlow, 'Exit Biohazard Laboratory');

    spawns.push({ x: -12, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: 12, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: -18, z: -4, category: 'giant', respawnDelay: 32 });
    spawns.push({ x: 18, z: -4, category: 'giant', respawnDelay: 32 });
    spawns.push({ x: 0, z: -27, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 7: TOMB OF THE FORGOTTEN (Lv 1400) — Gilded Sandstone Ruins
  // ============================================================================
  else if (zone === 'dungeon_tomb') {
    walkRadius = 45;
    playerStart.set(0, 0, 35);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.tombFloor, bumpMap: textures.stoneBump, bumpScale: 0.05, roughness: 0.78 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(60, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const sandstoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x57452e, bumpMap: textures.stoneBump, bumpScale: 0.04, roughness: 0.8 }));
    const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.85, metalness: 0.85, roughness: 0.22 }));

    [-20, -6, 8, 22].forEach((cz) => {
      addBox(-9.5, 3.8, cz, 1.8, 7.6, 1.8, sandstoneMat, true);
      addBox(9.5, 3.8, cz, 1.8, 7.6, 1.8, sandstoneMat, true);
      const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.5, 0.8, 1.1)), sandstoneMat);
      beam.position.set(0, 7.2, cz);
      group.add(beam);
      const brazier = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.35, 0)), goldMat);
      brazier.position.set(0, 6.4, cz);
      group.add(brazier);
    });

    [[-16, 12], [16, 12], [-16, -2], [16, -2], [-16, -16], [16, -16]].forEach(([bx, bz]) => {
      addBox(bx, 0.55, bz, 4.4, 1.1, 1.4, sandstoneMat, true);
      addBox(bx, 1.15, bz, 3.8, 0.15, 1.0, goldMat);
    });

    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      addBox(Math.cos(ang) * 47, 4.5, Math.sin(ang) * 47, 5, 9, 5, sandstoneMat);
    }

    addResourceNode('d7_relic_1', 'ancientRelics', -24, 16);
    addResourceNode('d7_relic_2', 'ancientRelics', 24, 16);
    addResourceNode('d7_relic_3', 'ancientRelics', -22, -14);
    addResourceNode('d7_relic_4', 'ancientRelics', 22, -14);

    addChest('d7_chest_1', 'legendary', -26, 2, 0.5);
    addChest('d7_chest_2', 'legendary', 26, -24, -0.5);
    addExitPortal('d7_exit', 0, 39, goldMat, 'Exit Tomb of the Forgotten');

    spawns.push({ x: -12, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: 12, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: -16, z: -6, category: 'giant', respawnDelay: 32 });
    spawns.push({ x: 16, z: -6, category: 'giant', respawnDelay: 32 });
    spawns.push({ x: 0, z: -27, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 8: STORMFALL DUNGEON (Lv 1600) — Floating Ruins & Lightning Obelisks
  // ============================================================================
  else if (zone === 'dungeon_stormfall') {
    walkRadius = 46;
    playerStart.set(0, 0, 36);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stormfallFloor, bumpMap: textures.stoneBump, bumpScale: 0.04, roughness: 0.55, metalness: 0.35 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(60, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const slateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x26354f, roughness: 0.65 }));
    const stormGlow = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.9 }));

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const px = Math.cos(ang) * 47;
      const pz = Math.sin(ang) * 47;
      const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 9.5, 3.0)), slateMat);
      slab.position.set(px, 4.75 + (i % 3) * 0.7, pz);
      slab.rotation.set(((i % 3) - 1) * 0.14, ang, 0);
      group.add(slab);
    }

    [[-14, 14], [14, 14], [-18, -6], [18, -6], [0, 2]].forEach(([rx, rz], idx) => {
      addBox(rx, 2.0, rz, 2.4, 4.0, 2.4, slateMat, true);
      const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.68, 0)), stormGlow);
      orb.position.set(rx, 5.0, rz);
      group.add(orb);
      animatedMeshes.push({ mesh: orb, speed: 2.2 + idx * 0.2, axis: 'bob', baseY: 5.0 });
    });

    addResourceNode('d8_storm_1', 'stormEssence', -25, 18);
    addResourceNode('d8_storm_2', 'stormEssence', 25, 18);
    addResourceNode('d8_storm_3', 'stormEssence', -24, -14);
    addResourceNode('d8_storm_4', 'stormEssence', 24, -14);

    addChest('d8_chest_1', 'legendary', -28, 0, 0.5);
    addChest('d8_chest_2', 'legendary', 28, -22, -0.5);
    addExitPortal('d8_exit', 0, 40, stormGlow, 'Exit Stormfall Dungeon');

    spawns.push({ x: -14, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: 14, z: 20, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: -18, z: -2, category: 'giant', respawnDelay: 30 });
    spawns.push({ x: 18, z: -2, category: 'giant', respawnDelay: 30 });
    spawns.push({ x: 0, z: -28, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 9: COSMIC VOID (Lv 1800) — Alien Dimension & Nebula Rings
  // ============================================================================
  else if (zone === 'dungeon_void') {
    walkRadius = 46;
    playerStart.set(0, 0, 36);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.voidFloor, roughness: 0.4, metalness: 0.5 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(60, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const voidStone = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b1e4d, metalness: 0.65, roughness: 0.28 }));
    const voidGlow = trackMat(new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 1.9 }));

    const ring1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(15, 0.28, 8, 36)), voidGlow);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.set(0, 8.8, -8);
    group.add(ring1);
    animatedMeshes.push({ mesh: ring1, speed: 0.7, axis: 'y', baseY: 8.8 });

    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      addBox(Math.cos(ang) * 46, 5, Math.sin(ang) * 46, 4.2, 10, 4.2, voidStone);
    }

    [[-13, 12], [13, 12], [-13, -12], [13, -12]].forEach(([fx, fz]) => {
      addBox(fx, 2.8, fz, 2.5, 5.6, 2.5, voidStone, true);
      const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.75, 0)), voidGlow);
      crystal.position.set(fx, 6.4, fz);
      group.add(crystal);
      animatedMeshes.push({ mesh: crystal, speed: 1.8, axis: 'y', baseY: 6.4 });
    });

    addResourceNode('d9_void_1', 'voidCrystals', -24, 16);
    addResourceNode('d9_void_2', 'voidCrystals', 24, 16);
    addResourceNode('d9_void_3', 'voidCrystals', -24, -18);
    addResourceNode('d9_void_4', 'voidCrystals', 24, -18);

    addChest('d9_chest_1', 'legendary', -28, 0, 0.5);
    addChest('d9_chest_2', 'legendary', 28, -24, -0.5);
    addExitPortal('d9_exit', 0, 40, voidGlow, 'Exit Cosmic Void');

    spawns.push({ x: -14, z: 22, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: 14, z: 22, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: -18, z: -2, category: 'giant', respawnDelay: 30 });
    spawns.push({ x: 18, z: -2, category: 'giant', respawnDelay: 30 });
    spawns.push({ x: 0, z: -28, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // DUNGEON 10: ETERNAL LIFE SANCTUARY (Lv 2000) — Final Story Dungeon & Elixir Cure
  // ============================================================================
  else if (zone === 'dungeon_sanctuary') {
    walkRadius = 48;
    playerStart.set(0, 0, 38);

    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.sanctuaryFloor, roughness: 0.36, metalness: 0.52 }));
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(64, 56)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const sanctuaryMarble = trackMat(new THREE.MeshStandardMaterial({ color: 0x24342e, roughness: 0.28, metalness: 0.42 }));
    const elixirMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.9, roughness: 0.15 }));
    const mastersGold = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xd97706, emissiveIntensity: 0.85, metalness: 0.92, roughness: 0.16 }),
    );

    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const px = Math.cos(ang) * 50;
      const pz = Math.sin(ang) * 50;
      addBox(px, 5.5, pz, 4.5, 11, 4.5, sanctuaryMarble);
      if (i % 2 === 0) {
        const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 9, 0.4)), elixirMat);
        strip.position.set(px * 0.94, 4.5, pz * 0.94);
        group.add(strip);
      }
    }

    [-20, -6, 8, 22].forEach((cz) => {
      [-12, 12].forEach((cx) => {
        const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 8.2, 12)), sanctuaryMarble);
        col.position.set(cx, 4.1, cz);
        const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.5, 2.4)), mastersGold);
        cap.position.set(cx, 8.2, cz);
        group.add(col, cap);
        circleColliders.push({ x: cx, z: cz, radius: 1.25 });
      });
    });

    if (!storyFlags.hasElixirOfLife) {
      const canGrp = new THREE.Group();
      canGrp.position.set(0, 0, -16);
      const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.9, 1.1, 0.8, 12)), sanctuaryMarble);
      ped.position.y = 0.4;
      const gasOrb = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.65, 1)), elixirMat);
      gasOrb.position.y = 1.55;
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.95, 0.06, 8, 24)), mastersGold);
      ring.position.y = 1.55;
      canGrp.add(ped, gasOrb, ring);
      animatedMeshes.push({ mesh: gasOrb, speed: 1.8, axis: 'y', baseY: 1.55 });
      animatedMeshes.push({ mesh: ring, speed: -2.2, axis: 'y', baseY: 1.55 });
      group.add(canGrp);
      interactives.push({
        id: 'd10_elixir_gas',
        kind: 'elixir_gas',
        x: 0,
        z: -16,
        radius: 3.2,
        label: 'Collect Elixir of Life (Gas)',
        sublabel: 'Defeat Eternal Guardian & release Elixir at Core',
        mesh: canGrp,
        consumed: false,
        respawnTimer: 0,
      });
    }

    const coreGrp = new THREE.Group();
    coreGrp.position.set(0, 0, -37);
    const coreBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.0, 0.6, 16)), sanctuaryMarble);
    coreBase.position.y = 0.3;
    const corePillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.7, 0.9, 5.2, 16)), elixirMat);
    corePillar.position.y = 2.9;
    const coreHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.1, 0.14, 10, 32)), mastersGold);
    coreHalo.rotation.x = Math.PI / 2;
    coreHalo.position.y = 3.2;
    coreGrp.add(coreBase, corePillar, coreHalo);
    animatedMeshes.push({ mesh: coreHalo, speed: 1.4, axis: 'y', baseY: 3.2 });
    group.add(coreGrp);
    interactives.push({
      id: 'd10_elixir_core',
      kind: 'elixir_core',
      x: 0,
      z: -37,
      radius: 4.0,
      label: 'Release Elixir Into World Atmosphere',
      sublabel: 'Requires Elixir of Life & Eternal Guardian Defeated',
      mesh: coreGrp,
      consumed: storyFlags.worldCured,
      respawnTimer: 0,
    });

    addResourceNode('d10_life_1', 'lifeEssence', -25, 18);
    addResourceNode('d10_life_2', 'lifeEssence', 25, 18);
    addResourceNode('d10_life_3', 'lifeEssence', -25, -18);
    addResourceNode('d10_life_4', 'lifeEssence', 25, -18);

    addChest('d10_chest_1', 'legendary', -28, 2, 0.5);
    addChest('d10_chest_2', 'legendary', 28, -24, -0.5);
    addExitPortal('d10_exit', 0, 42, mastersGold, 'Exit Eternal Life Sanctuary');

    spawns.push({ x: -15, z: 22, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: 15, z: 22, category: 'intelligent', respawnDelay: 22 });
    spawns.push({ x: -18, z: -2, category: 'giant', respawnDelay: 30 });
    spawns.push({ x: 18, z: -2, category: 'giant', respawnDelay: 30 });
    spawns.push({ x: 0, z: -28, category: 'boss', respawnDelay: 9999 });
  }

  // ============================================================================
  // ENDLESS SURVIVAL: LAST STAND ARENA
  // ============================================================================
  else if (zone === 'arena') {
    walkRadius = 38;
    playerStart.set(0, 0, 12);

    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.asphalt,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.78,
        metalness: 0.18,
      }),
    );
    groundMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(52, 48)), floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const steelWall = trackMat(new THREE.MeshStandardMaterial({ color: 0x333c4b, metalness: 0.66, roughness: 0.34 }));
    const arenaGlow = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.7 }));

    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      addBox(Math.cos(ang) * 40, 3.2, Math.sin(ang) * 40, 4.8, 6.4, 3.2, steelWall);
    }
    const centerRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(5.5, 6.1, 32)), arenaGlow);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.04;
    group.add(centerRing);

    [[-11, 10], [11, 10], [-14, -4], [14, -4], [-10, -16], [10, -16]].forEach(([px, pz]) => {
      addBox(px, 1.5, pz, 2.2, 3.0, 2.2, steelWall, true);
      const torchOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 0)), arenaGlow);
      torchOrb.position.set(px, 3.4, pz);
      group.add(torchOrb);
      animatedMeshes.push({ mesh: torchOrb, speed: 2.0, axis: 'bob', baseY: 3.4 });
    });

    addExitPortal('arena_exit', 0, 32, arenaGlow, 'Return to Base & Keep Arena Loot');
  }

  return {
    group,
    walkRadius,
    playerStart,
    circleColliders,
    boxColliders,
    interactives,
    spawns,
    turretHead,
    turretPos,
    marcusBaseSpot,
    marcusCageBars,
    milestoneZoneCenter,
    animatedMeshes,
    cameraOccluders,
    groundMesh,
    bikeMesh,
    shockPylons,
    barbedWires,
    mines,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
