import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { ActiveWorldEventState } from './types';
import { BoxCollider, CircleCollider, InteractiveNode } from './worldBuilder';

export interface WorldEventSceneHandle {
  group: THREE.Group;
  interactives: InteractiveNode[];
  circleColliders: CircleCollider[];
  boxColliders: BoxCollider[];
  cameraOccluders: THREE.Object3D[];
  animatedMeshes: { mesh: THREE.Object3D; speed: number; axis: 'y' | 'bob'; baseY: number }[];
  fogCenter?: { x: number; z: number; radius: number };
  toxicCloudSprites: { sprite: THREE.Sprite; baseX: number; baseZ: number; phase: number; orbitR: number }[];
  moonMesh?: THREE.Group;
  bunkerDoor?: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the dedicated 3D physical scene objects, colliders, interactives, and VFX
 * for the currently active World Event without touching permanent base/world geometry.
 */
export function buildWorldEventScene(
  event: ActiveWorldEventState,
  textures: ProceduralTextureSet,
): WorldEventSceneHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const interactives: InteractiveNode[] = [];
  const circleColliders: CircleCollider[] = [];
  const boxColliders: BoxCollider[] = [];
  const cameraOccluders: THREE.Object3D[] = [];
  const animatedMeshes: { mesh: THREE.Object3D; speed: number; axis: 'y' | 'bob'; baseY: number }[] = [];
  const toxicCloudSprites: {
    sprite: THREE.Sprite;
    baseX: number;
    baseZ: number;
    phase: number;
    orbitR: number;
  }[] = [];

  let fogCenter: { x: number; z: number; radius: number } | undefined;
  let moonMesh: THREE.Group | undefined;
  let bunkerDoor: THREE.Mesh | undefined;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const ex = event.x;
  const ez = event.z;

  // --------------------------------------------------------------------------
  // 1. AIRPLANE CRASH (Every 30 min) — Wreckage + Smoke/Fire + 3 Supply Crates
  // --------------------------------------------------------------------------
  if (event.id === 'airplane_crash') {
    const hullMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        map: textures.corrugatedMetal,
        normalMap: textures.metalNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        metalness: 0.72,
        roughness: 0.42,
      }),
    );
    const scorchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.94 }));
    const wingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        map: textures.hazardStripe,
        metalness: 0.65,
        roughness: 0.48,
      }),
    );
    const fireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      }),
    );
    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        map: textures.hazardStripe,
        metalness: 0.35,
        roughness: 0.55,
      }),
    );

    // Scorch trench on ground
    const trench = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(7.2, 24)), scorchMat);
    trench.rotation.x = -Math.PI / 2;
    trench.position.set(ex, 0.03, ez);
    trench.scale.set(1.3, 0.75, 1);
    trench.receiveShadow = true;
    group.add(trench);

    // Tilted Cargo Fuselage
    const fuselageGrp = new THREE.Group();
    fuselageGrp.position.set(ex, 0.95, ez);
    fuselageGrp.rotation.set(0.14, 0.45, -0.22);

    const fuselage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.35, 1.2, 7.6, 14)), hullMat);
    fuselage.rotation.z = Math.PI / 2;
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;

    const cockpit = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.32, 2.2, 12)), hullMat);
    cockpit.rotation.z = -Math.PI / 2;
    cockpit.position.set(4.8, -0.05, 0);

    const glass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.95, 0.48, 1.35)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.9, roughness: 0.15 })),
    );
    glass.position.set(4.1, 0.55, 0);

    const wingL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.18, 5.4)), wingMat);
    wingL.position.set(0.4, 0.1, -3.2);
    wingL.rotation.x = -0.18;
    const wingR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.18, 3.6)), wingMat);
    wingR.position.set(-0.2, -0.25, 2.6);
    wingR.rotation.x = 0.28;

    const tailFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 2.0, 0.22)), wingMat);
    tailFin.position.set(-3.3, 1.65, 0);
    tailFin.rotation.z = 0.25;

    fuselageGrp.add(fuselage, cockpit, glass, wingL, wingR, tailFin);
    group.add(fuselageGrp);
    circleColliders.push({ x: ex, z: ez, radius: 2.3 });
    circleColliders.push({ x: ex + 2.8, z: ez - 1.2, radius: 1.5 });
    circleColliders.push({ x: ex - 2.6, z: ez + 1.1, radius: 1.5 });

    // Engine Fire + Glowing Flame Cone
    const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.55, 1.5, 7)), fireMat);
    flame.position.set(ex + 1.5, 0.85, ez + 2.1);
    group.add(flame);
    animatedMeshes.push({ mesh: flame, speed: 7, axis: 'bob', baseY: 0.85 });

    const crashLight = new THREE.PointLight(0xff7b24, 5.5, 22, 1.4);
    crashLight.position.set(ex + 1.5, 2.5, ez + 2.1);
    group.add(crashLight);

    // Drifting smoke plumes above wreckage
    for (let s = 0; s < 5; s++) {
      const spMat = trackMat(
        new THREE.SpriteMaterial({
          map: textures.fogPlume,
          color: 0x3f3f46,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      );
      const sp = new THREE.Sprite(spMat);
      sp.position.set(ex + (s - 2) * 1.1, 2.2 + s * 0.9, ez + Math.sin(s) * 1.3);
      sp.scale.setScalar(3.4 + s * 0.55);
      group.add(sp);
      toxicCloudSprites.push({
        sprite: sp,
        baseX: sp.position.x,
        baseZ: sp.position.z,
        phase: s * 1.3,
        orbitR: 0.55,
      });
    }

    // 3 Emergency Supply Crates scattered around crash site
    const crateOffsets: [string, number, number][] = [
      ['ev_crash_1', -4.2, -3.5],
      ['ev_crash_2', 4.6, 3.2],
      ['ev_crash_3', -1.8, 5.2],
    ];
    crateOffsets.forEach(([cid, ox, oz], idx) => {
      if (event.lootedIds.includes(cid)) return;
      const cx = ex + ox;
      const cz = ez + oz;
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.85, 0.95)), crateMat);
      box.position.set(cx, 0.425, cz);
      box.rotation.y = idx * 0.7;
      box.castShadow = true;
      const beacon = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), fireMat);
      beacon.position.set(cx, 1.25, cz);
      group.add(box, beacon);
      animatedMeshes.push({ mesh: beacon, speed: 2.5, axis: 'bob', baseY: 1.25 });
      circleColliders.push({ x: cx, z: cz, radius: 0.68 });
      interactives.push({
        id: cid,
        kind: 'event_crate',
        x: cx,
        z: cz,
        radius: 2.8,
        label: 'Loot Crash Supply Crate',
        sublabel: `Cargo Crash Event · Crate ${idx + 1}/3`,
        mesh: box,
        consumed: false,
        respawnTimer: 0,
      });
    });
  }

  // --------------------------------------------------------------------------
  // 2. SECRET SURVIVAL BUNKER (Every 90 min) — Walkable Interior + Lock + Vault
  // --------------------------------------------------------------------------
  else if (event.id === 'secret_bunker') {
    const concreteMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.bunkerConcrete,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.82,
        metalness: 0.14,
      }),
    );
    const doorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        map: textures.hazardStripe,
        normalMap: textures.metalNormal,
        metalness: 0.75,
        roughness: 0.35,
      }),
    );
    const termMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      }),
    );
    const vaultCrateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
        metalness: 0.7,
        roughness: 0.28,
      }),
    );

    const addBunkerWall = (wx: number, wy: number, wz: number, w: number, h: number, d: number, collide = true) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), concreteMat);
      m.position.set(wx, wy, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      cameraOccluders.push(m);
      if (collide) {
        boxColliders.push({ minX: wx - w / 2, maxX: wx + w / 2, minZ: wz - d / 2, maxZ: wz + d / 2 });
      }
      return m;
    };

    // Concrete Floor Pad (12m x 11m)
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.16, 11.2)), concreteMat);
    pad.position.set(ex, 0.08, ez);
    pad.receiveShadow = true;
    group.add(pad);

    // Open-ceiling fortified bunker rooms (north back wall, east/west walls, south walls with 3.4m wide doorway!)
    addBunkerWall(ex, 1.5, ez - 5.2, 12.0, 3.0, 0.65); // Back N wall
    addBunkerWall(ex - 5.7, 1.5, ez, 0.65, 3.0, 10.6); // West wall
    addBunkerWall(ex + 5.7, 1.5, ez, 0.65, 3.0, 10.6); // East wall
    addBunkerWall(ex - 3.7, 1.5, ez + 5.2, 4.6, 3.0, 0.65); // South-left wall
    addBunkerWall(ex + 3.7, 1.5, ez + 5.2, 4.6, 3.0, 0.65); // South-right wall
    // Interior partition dividing Vault Alcove
    addBunkerWall(ex - 1.2, 1.35, ez - 1.0, 0.45, 2.7, 4.6);

    // Overhead partial lintel beams for dramatic bunker silhouette (still keeps isometric view open!)
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.55, 0.85)), doorMat);
    lintel.position.set(ex, 3.0, ez + 5.2);
    group.add(lintel);

    // Interior tactical lighting
    const intLight = new THREE.PointLight(0x38bdf8, 5.4, 18, 1.3);
    intLight.position.set(ex, 2.8, ez - 1.5);
    group.add(intLight);

    // Blast Door blocking entrance until bunkerUnlocked === true
    bunkerDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.0, 2.75, 0.38)), doorMat);
    bunkerDoor.position.set(ex, event.bunkerUnlocked ? -2.0 : 1.4, ez + 5.2);
    bunkerDoor.visible = !event.bunkerUnlocked;
    group.add(bunkerDoor);
    if (!event.bunkerUnlocked) {
      boxColliders.push({
        minX: ex - 1.5,
        maxX: ex + 1.5,
        minZ: ez + 4.95,
        maxZ: ez + 5.45,
      });
    }

    // Exterior Keycard Security Console
    const termPed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 1.25, 0.7)), concreteMat);
    termPed.position.set(ex + 2.6, 0.625, ez + 6.1);
    const termScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.52, 0.08)), termMat);
    termScreen.position.set(ex + 2.6, 1.45, ez + 6.1);
    group.add(termPed, termScreen);
    circleColliders.push({ x: ex + 2.6, z: ez + 6.1, radius: 0.6 });

    if (!event.bunkerUnlocked) {
      interactives.push({
        id: 'ev_bunker_lock',
        kind: 'event_bunker_lock',
        x: ex + 2.6,
        z: ez + 6.1,
        radius: 3.0,
        label: 'Override Bunker Blast Door',
        sublabel: 'Secret Bunker Event · Unlock Military Vault',
        mesh: termPed,
        consumed: false,
        respawnTimer: 0,
      });
    }

    // 3 Military Vault Lockers inside bunker
    const vaultOffsets: [string, number, number][] = [
      ['ev_bunker_1', -3.5, -3.2],
      ['ev_bunker_2', 3.4, -3.2],
      ['ev_bunker_3', 3.4, 1.8],
    ];
    vaultOffsets.forEach(([vid, ox, oz], idx) => {
      if (event.lootedIds.includes(vid)) return;
      const vx = ex + ox;
      const vz = ez + oz;
      const locker = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 1.5, 0.9)), vaultCrateMat);
      locker.position.set(vx, 0.75, vz);
      locker.castShadow = true;
      const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), termMat);
      core.position.set(vx, 1.85, vz);
      group.add(locker, core);
      animatedMeshes.push({ mesh: core, speed: 2.2, axis: 'bob', baseY: 1.85 });
      circleColliders.push({ x: vx, z: vz, radius: 0.78 });
      interactives.push({
        id: vid,
        kind: 'event_crate',
        x: vx,
        z: vz,
        radius: 2.8,
        label: `Open Vault Locker ${idx + 1}/3`,
        sublabel: 'Secret Bunker Cache · High-Tier Supplies',
        mesh: locker,
        consumed: false,
        respawnTimer: 0,
      });
    });
  }

  // --------------------------------------------------------------------------
  // 3. TOXIC SPORE FOG (Every 45 min) — Localized Mist Pocket + 4 Mutagen Nodes
  // --------------------------------------------------------------------------
  else if (event.id === 'toxic_fog') {
    fogCenter = { x: ex, z: ez, radius: 15.5 };

    const bioRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x16a34a,
        emissiveIntensity: 1.15,
        transparent: true,
        opacity: 0.35,
        roughness: 0.4,
      }),
    );
    const hazardRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(13.8, 14.6, 36)), bioRingMat);
    hazardRing.rotation.x = -Math.PI / 2;
    hazardRing.position.set(ex, 0.06, ez);
    group.add(hazardRing);

    const toxicLight = new THREE.PointLight(0x4ade80, 4.8, 24, 1.3);
    toxicLight.position.set(ex, 3.2, ez);
    group.add(toxicLight);

    // Layered volumetric-look semi-transparent fog plumes (never blocks combat visibility)
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const rad = i < 4 ? 2.5 + i : 5.5 + (i % 5) * 1.9;
      const sx = ex + Math.cos(ang) * rad;
      const sz = ez + Math.sin(ang) * rad;
      const mat = trackMat(
        new THREE.SpriteMaterial({
          map: textures.fogPlume,
          color: i % 2 === 0 ? 0x4ade80 : 0x22c55e,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        }),
      );
      const sp = new THREE.Sprite(mat);
      sp.position.set(sx, 1.6 + (i % 3) * 0.6, sz);
      sp.scale.setScalar(5.8 + (i % 3) * 1.4);
      group.add(sp);
      toxicCloudSprites.push({
        sprite: sp,
        baseX: sx,
        baseZ: sz,
        phase: i * 0.9,
        orbitR: 0.85,
      });
    }

    const podMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x16a34a,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      }),
    );
    const canisterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x14532d,
        map: textures.hazardStripe,
        roughness: 0.55,
      }),
    );
    const sporeOffsets: [string, number, number][] = [
      ['ev_spore_1', -5.5, -4.5],
      ['ev_spore_2', 5.8, -4.0],
      ['ev_spore_3', -4.8, 5.5],
      ['ev_spore_4', 5.2, 5.2],
    ];
    sporeOffsets.forEach(([sid, ox, oz], idx) => {
      if (event.lootedIds.includes(sid)) return;
      const nx = ex + ox;
      const nz = ez + oz;
      const podGrp = new THREE.Group();
      podGrp.position.set(nx, 0, nz);
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.68, 0.9, 10)), canisterMat);
      base.position.y = 0.45;
      const bulb = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.42, 0)), podMat);
      bulb.position.y = 1.25;
      podGrp.add(base, bulb);
      group.add(podGrp);
      animatedMeshes.push({ mesh: bulb, speed: 2.3, axis: 'bob', baseY: 1.25 });
      circleColliders.push({ x: nx, z: nz, radius: 0.7 });
      interactives.push({
        id: sid,
        kind: 'event_spore',
        x: nx,
        z: nz,
        radius: 2.9,
        label: `Harvest Mutagen Node ${idx + 1}/4`,
        sublabel: 'Toxic Fog Event · Collect Bio Essence & Herbs',
        mesh: podGrp,
        consumed: false,
        respawnTimer: 0,
      });
    });
  }

  // --------------------------------------------------------------------------
  // 4. BLOOD MOON (Every 60 min) — Crimson Moon Orb in Sky
  // --------------------------------------------------------------------------
  else if (event.id === 'blood_moon') {
    moonMesh = new THREE.Group();
    const moonSphere = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(5.5, 20, 16)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff2e2e,
          fog: false,
        }),
      ),
    );
    const halo = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(6.1, 8.2, 32)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          fog: false,
        }),
      ),
    );
    moonMesh.add(moonSphere, halo);
    moonMesh.position.set(-28, 38, -56);
    group.add(moonMesh);
  }

  // --------------------------------------------------------------------------
  // 5 & 6. MUTANT HUNT (120m) & ZOMBIE KING (180m) — Boss Arena Marker Shrine
  // --------------------------------------------------------------------------
  else if (event.id === 'mutant_hunt' || event.id === 'zombie_king') {
    const colHex = event.id === 'zombie_king' ? 0xc084fc : 0xa3e635;
    const auraMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: colHex,
        emissive: colHex,
        emissiveIntensity: 1.45,
        transparent: true,
        opacity: 0.55,
      }),
    );
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.2, 4.8, 32)), auraMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ex, 0.08, ez);
    const beacon = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.45, 0)), auraMat);
    beacon.position.set(ex, 2.4, ez);
    group.add(ring, beacon);
    animatedMeshes.push({ mesh: beacon, speed: 1.9, axis: 'y', baseY: 2.4 });
  }

  return {
    group,
    interactives,
    circleColliders,
    boxColliders,
    cameraOccluders,
    animatedMeshes,
    fogCenter,
    toxicCloudSprites,
    moonMesh,
    bunkerDoor,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
