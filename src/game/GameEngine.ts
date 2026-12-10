import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { evaluateLocalizedAmbience } from './ambientZones';
import { audioEngine } from './audio';
import {
  AMMO_MOD_DEFS,
  ARMOURS,
  BARREL_MOD_DEFS,
  BASE_UPGRADES,
  DUNGEONS,
  MAG_MOD_DEFS,
  QUESTS,
  RESOURCES,
  THROWABLE_DEFS,
  TRAP_DEFS,
  WEAPONS,
  createInitialSaveData,
  getMilestoneBossDef,
  getXpRequiredForLevel,
  getZoneDisplayName,
} from './catalog';
import {
  ArticulatedHumanoid,
  DropGeometryBank,
  ProjectileGeometryBank,
  ProjectileKind,
  RagdollCorpse,
  animateHumanoid,
  animateZombie,
  applyArmourVisual,
  createAllyModel,
  createBossCrescentMesh,
  createDropGeometries,
  createDungeonBossModel,
  createEarlyMiniBossModel,
  createMutantBossModel,
  createProjectileGeometries,
  createRootSnareMesh,
  createSurvivorModel,
  createThrowableModel,
  createWanderingMerchantModel,
  createWeaponMesh,
  createZombieKingModel,
  createZombieModel,
  setHumanoidTorch,
  stepZombieRagdoll,
  triggerDashAnimation,
  triggerEquipAnimation,
  triggerZombieAttackAnimation,
  updateHumanoidEyeGlow,
} from './models';
import {
  PET_FOOD_MAP,
  PETS,
  SPIN_WHEEL_SEGMENTS,
  computeExpectedPlayerMaxHp,
  computePetBonuses,
  createInitialPetsState,
  getPetXpToNext,
  sanitizePetsState,
} from './pets';
import {
  PetModel3D,
  animatePetModel3D,
  createCashDropMesh,
  createPetModel3D,
  disposeObject3D,
} from './petModels3D';
import { clearSavedGame, loadSavedGame, saveGameSafe } from './saveSystem';
import {
  CustomHudLayout,
  GameSettings,
  createDefaultGameSettings,
  createDefaultHudLayout,
  resolveEffectiveGraphicsQuality,
  sanitizeGameSettings,
  sanitizeHudLayout,
} from './settings';
import { ProceduralTextureSet, createProceduralTextures } from './textures';
import {
  ActiveModal,
  AllyCommandMode,
  AmmoModId,
  ArmourId,
  AudioSettings,
  BarrelModId,
  BaseUpgradeKey,
  BossWarningInfo,
  ChestTier,
  DamagePopupHud,
  DirectionMarkerHud,
  EnemyCategory,
  GraphicsQuality,
  HudSnapshot,
  MagModId,
  NearbyDungeonInfo,
  RadarBlip,
  RareWeaponDiscoveryInfo,
  ResourceKey,
  SaveData,
  ScreenMode,
  ShopBuyKind,
  ThrowableId,
  TutorialHudState,
  WeaponId,
  WeaponMods,
  WeatherType,
  WorldEventBannerInfo,
  WorldEventId,
  ZoneId,
  ActivePetHudInfo,
  PendingCashDrop,
  PetFoodId,
  PetId,
  PetsHudState,
  SpinWheelClaimResult,
} from './types';
import {
  WEATHER_DEFS,
  createInitialWeatherState,
  getWeatherGameplayModifiers,
  setWeatherImmediate,
  tickWeather,
} from './weather';
import { WeatherParticleSystem } from './weather3D';
import { BoxCollider, CircleCollider, InteractiveNode, WorldZoneResult, buildWorldZone } from './worldBuilder';
import {
  WORLD_EVENT_DEFS,
  buildEventBanner,
  buildWorldEventHudInfo,
  completeActiveWorldEvent,
  createInitialWorldEventsState,
  fastForwardWorldEventTimers,
  getNextScheduledWorldEventInfo,
  tickWorldEvents,
  triggerWorldEventNow,
} from './worldEvents';
import { WorldEventSceneHandle, buildWorldEventScene } from './worldEvents3D';

const _v1 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _cSky = new THREE.Color();
const _cHemiSky = new THREE.Color();
const _cHemiGround = new THREE.Color();
const _cKey = new THREE.Color();
const _cRim = new THREE.Color();
const _cLerpA = new THREE.Color();
const _cLerpB = new THREE.Color();
const _cRainDaySky = new THREE.Color(0x5d7a96);
const _cRainNightSky = new THREE.Color(0x101c2d);
const _cRainKey = new THREE.Color(0xb4cde6);
const _cRainHemi = new THREE.Color(0x90aec9);
const _cSandSky = new THREE.Color(0x7c5d3a);
const _cSandKey = new THREE.Color(0xf0b868);
const _cSandHemi = new THREE.Color(0xd29c5e);

const INTRO_LINES: readonly string[] = [
  'Days after the outbreak, the highway outside the valley fell silent...',
  'Marcus vanished inside the Underworld Vaults before the gates sealed.',
  'This fortified shelter is all that stands between the horde and the cure.',
  'Scavenge, fortify your base, and fight toward the Eternal Sanctuary.',
];

interface EnemyEntity {
  id: number;
  category: EnemyCategory;
  name: string;
  model: ArticulatedHumanoid;
  x: number;
  y: number;
  z: number;
  yaw: number;
  prevYaw?: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  defense: number;
  attackRange: number;
  attackCooldown: number;
  windupTimer: number;
  windupKind: 'none' | 'melee' | 'ranged' | 'slam';
  rangedCooldown: number;
  isRaider: boolean;
  isNightSpawn: boolean;
  isBloodMoon?: boolean;
  worldEventId?: WorldEventId;
  milestoneLevel?: number;
  isEarlyMiniBoss?: boolean;
  isTutorialEnemy?: boolean;
  isSandBurrower?: boolean;
  isArenaWave?: boolean;
  hitFlash: number;
  staggerTimer?: number;
  recoverTimer?: number;
  burnTimer?: number;
  burnTick?: number;
  chillTimer?: number;
  telegraphRing?: THREE.Mesh;
  bossKind?: ZoneId;
  specialCooldown?: number;
  specialPhaseTimer?: number;
  specialTickTimer?: number;
  specialKind?:
    | 'none'
    | 'spin'
    | 'crescent'
    | 'lava_spit'
    | 'rootbind'
    | 'frostbeam'
    | 'frost_nova'
    | 'crystal_barrage'
    | 'acid_lob'
    | 'thunder_bolt';
  specialTargetX?: number;
  specialTargetZ?: number;
  specialRing?: THREE.Mesh;
}

interface WorldDamagePopup {
  id: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  amount: number;
  crit: boolean;
  color: string;
  age: number;
}

interface AllyEntity {
  id: string;
  model: ArticulatedHumanoid;
  x: number;
  z: number;
  yaw: number;
  fireCooldown: number;
  healCooldown: number;
  isMarcus: boolean;
}

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
  ammoMod: AmmoModId;
  knockback: number;
  mesh: THREE.Mesh;
}

interface ThrownGadget {
  kind: ThrowableId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  mesh: THREE.Group;
}

interface FirePoolEntity {
  x: number;
  z: number;
  remaining: number;
  tickTimer: number;
  mesh: THREE.Mesh;
}

interface DecoyEntity {
  x: number;
  z: number;
  remaining: number;
  pulseTimer: number;
  mesh: THREE.Group;
}

interface DropEntity {
  active: boolean;
  resourceKey: ResourceKey;
  amount: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  life: number;
  spin: number;
  mesh: THREE.Mesh;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  mesh: THREE.Sprite;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private dropGeometries: DropGeometryBank;
  private projectileGeometries: ProjectileGeometryBank;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private muzzleLight: THREE.PointLight;
  private muzzleLightTimer = 0;

  private world: WorldZoneResult | null = null;
  private eventScene: WorldEventSceneHandle | null = null;
  private playerModel: ArticulatedHumanoid;
  private playerWeaponMesh: THREE.Group | null = null;
  private weaponDrawn = false;

  private marcusModel: ArticulatedHumanoid | null = null;

  private save: SaveData;
  private screen: ScreenMode = 'title';
  private onHudUpdate: (snap: HudSnapshot) => void;

  // Player physics & state
  private px = 0;
  private py = 0;
  private pz = 3.2;
  private pvy = 0;
  private pyaw = 0;
  private prevPlayerYaw = 0;
  private isGrounded = true;
  private stamina = 100;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private adrenalineTimer = 0;
  private footstepTimer = 0;
  private playerHitFlash = 0;

  // Camera state (Y-axis horizontal orbit ONLY; X pitch & Z roll locked)
  private camPos = new THREE.Vector3(0, 15, 16);
  private camShake = 0;
  private hitstopTimer = 0;
  private titleOrbitAngle = 0;
  private readonly camPitch = 0.72;
  private camYaw = 0;
  private camZoom = 1.0;
  private camDragPointerId: number | null = null;
  private camDragLastX = 0;
  private touchDragLastX: number | null = null;
  private pinchLastDist: number | null = null;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchSprint = false;
  private touchAim = false;
  private touchFire = false;
  private mouseFire = false;
  private mouseAim = false;

  // Entities & pools
  private enemies: EnemyEntity[] = [];
  private dyingEnemies: RagdollCorpse[] = [];
  private damagePopups: WorldDamagePopup[] = [];
  private nextPopupId = 1;
  private nextEnemyId = 1;
  private allies: AllyEntity[] = [];
  private projectiles: Projectile[] = [];
  private drops: DropEntity[] = [];
  private particles: Particle[] = [];
  private spawnTimers: number[] = [];

  // Pet companion & Cash Drop Spin Wheel state
  private petModel3D: PetModel3D | null = null;
  private petModelId: PetId | null = null;
  private petX = 1.6;
  private petZ = 4.6;
  private petYaw = 0;
  private petAttackCooldown = 0;
  private petHealAccum = 0;
  private cashDrops: {
    id: string;
    source: string;
    x: number;
    y: number;
    z: number;
    vy: number;
    spin: number;
    life: number;
    mesh: THREE.Group;
  }[] = [];
  private pendingCashDrop: PendingCashDrop | null = null;
  private cashDropSeq = 1;
  private killsSinceLastCashDrop = 0;

  private raidCooldown = 65;
  private raidActive = false;
  private turretCooldown = 0;
  private autoSaveTimer = 0;
  private hudEmitTimer = 0;
  private notifCounter = 1;
  private notification: HudSnapshot['notification'] = null;
  private notifTimer = 0;
  private bossWarning: BossWarningInfo | null = null;
  private bossWarningTimer = 0;
  private wasNearMilestoneZone = false;
  private warnedBossIds = new Set<number>();
  private milestoneSpawnedInSession = new Set<number>();

  // Cinematic Opening, Tutorial & Rare Weapon Modal State
  private introActive = false;
  private introTime = 0;
  private introLastLineIdx = -1;
  private introCaption = '';
  private tutorialActive = false;
  private tutorialStep = 0;
  private tutorialMoveDist = 0;
  private tutorialLastX = 0;
  private tutorialLastZ = 0;
  private tutorialAimOrFireDone = false;
  private rareWeaponDiscovery: RareWeaponDiscoveryInfo | null = null;
  private onContextLostCb?: (lost: boolean) => void;

  private eventBanner: WorldEventBannerInfo | null = null;
  private eventBannerTimer = 0;
  private eventBannerNonce = 1;
  private inToxicFog = false;
  private toxicTickTimer = 0;
  private bloodMoonWaveTimer = 0;
  private cameraOccludersList: THREE.Object3D[] = [];
  private weatherParticles: WeatherParticleSystem;
  private visualWeather: WeatherType = 'clear';
  private weatherIntensity = 0;
  private lowFpsTimer = 0;
  private dynamicDprDownshifted = false;
  private fpsAccumulator = 0;

  // FPS & Allocation Caches
  private cachedSettings!: GameSettings;
  private cachedHudLayout!: CustomHudLayout;
  private mergedCircleColliders: CircleCollider[] = [];
  private mergedBoxColliders: BoxCollider[] = [];
  private camRayTick = 0;
  private lastCamRayX = 9999;
  private lastCamRayZ = 9999;
  private lastCamPullRatio = 1.0;
  private lastLitHour = -99;
  private lastLitWeatherType: WeatherType = 'clear';
  private lastLitWeatherInt = -1;
  private lastLitBloodMoon = false;
  private lastLitCured = false;
  private keyLightOffsetX = 12;
  private keyLightOffsetY = 34;
  private keyLightOffsetZ = 14;

  // Dodge Dash, Throwables, Combo, Slow-Mo, Traps, Bike, Garden, Arena, Encounters
  private weaponOverdriveTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private readonly dashMaxCooldown = 1.45;
  private invulnTimer = 0;
  private onDungeonClearedExitCb?: (clearedZone: ZoneId) => void;
  private onSectionTransitionCb?: (reason: 'level_completed' | 'dungeon_completed' | 'section_transition') => void;
  private pausedByExternalOverlay = false;
  private pausedByConnectionLoss = false;
  private connectionBlocked = false;
  private dashDirX = 0;
  private dashDirZ = 1;
  private comboCount = 0;
  private comboTimer = 0;
  private slowMoTimer = 0;
  private thrownGadgets: ThrownGadget[] = [];
  private firePools: FirePoolEntity[] = [];
  private decoys: DecoyEntity[] = [];
  private gardenReady = true;
  private gardenRegrowTimer = 0;
  private trapZapTimer = 0;
  private isMountedBike = false;
  private bikeWorldX = 21.5;
  private bikeWorldZ = -24.5;
  private bikeWorldYaw = Math.PI * 0.85;
  private bikeRevTimer = 0;
  private bikeRamCooldown = 0;
  private encounterTimer = 38;
  private merchantEntity: { model: ArticulatedHumanoid; x: number; z: number; timer: number } | null = null;
  private strandedEntity: { model: ArticulatedHumanoid; x: number; z: number; timer: number } | null = null;
  private sandBurrowerTimer = 26;
  private ambientEvalTimer = 0;
  private ambientZoneLabel = 'Survival Camp & Hearth';
  private arenaWave = 0;
  private arenaWaveDelay = 0;
  private playerRootTimer = 0;
  private playerRootMesh: THREE.Group | null = null;
  private enemyHazardPools: {
    x: number;
    z: number;
    radius: number;
    remaining: number;
    tickTimer: number;
    damage: number;
    colorHex: number;
    mesh: THREE.Mesh;
  }[] = [];
  private enemyCrescents: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    remaining: number;
    radius: number;
    damage: number;
    mesh: THREE.Mesh;
    hitPlayer: boolean;
  }[] = [];
  private enemyBeams: {
    x: number;
    z: number;
    yaw: number;
    length: number;
    chargeTimer: number;
    activeTimer: number;
    damage: number;
    tickTimer: number;
    mesh: THREE.Mesh;
    telegraphMesh: THREE.Mesh;
  }[] = [];

  private timer = new THREE.Timer();
  private frameId = 0;
  private disposed = false;
  private fpsSamples = 60;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.timer.connect(document);

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const initialSave = loadSavedGame() ?? createInitialSaveData();
    const initSettings = sanitizeGameSettings(initialSave.settings, initialSave.graphics, initialSave.touchControlsEnabled);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initSettings.graphicsDetail.antiAliasing,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initSettings.graphicsDetail.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7ec9fb);
    this.scene.fog = new THREE.FogExp2(0x93d5fc, 0.0046);

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.2, 240);
    this.camera.position.copy(this.camPos);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xe4f4ff, 0x7a9254, 1.54);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff6e0, 3.5);
    this.keyLight.position.set(12, 34, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    this.rimLight.position.set(-16, 14, -18);
    this.scene.add(this.rimLight);

    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 10, 1.8);
    this.scene.add(this.muzzleLight);

    this.weatherParticles = new WeatherParticleSystem();
    this.scene.add(this.weatherParticles.group);

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    this.dropGeometries = createDropGeometries();
    this.projectileGeometries = createProjectileGeometries();

    this.playerModel = createSurvivorModel(this.textures, true);
    this.scene.add(this.playerModel.root);

    // Projectile Pool (uses pointed Bullet & Rocket geometries from ProjectileGeometryBank)
    const projGeo = this.projectileGeometries.geometries.pistol;
    for (let i = 0; i < 84; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const mesh = new THREE.Mesh(projGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false,
        fromPlayer: true,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vz: 0,
        damage: 0,
        life: 0,
        ammoMod: 'standard',
        knockback: 0,
        mesh,
      });
    }

    // 3D Resource Drop Pool (geometry swapped dynamically per dropShape)
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        metalness: 0.4,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(this.dropGeometries.geometries.crate, mat);
      mesh.visible = false;
      mesh.castShadow = !this.isSoftwareGl;
      this.scene.add(mesh);
      this.drops.push({
        active: false,
        resourceKey: 'scrap',
        amount: 1,
        x: 0,
        y: 0.4,
        z: 0,
        vy: 0,
        life: 0,
        spin: Math.random() * Math.PI * 2,
        mesh,
      });
    }

    // Particle Pool
    for (let i = 0; i < 96; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.softParticle,
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 0.4,
        mesh: sp,
      });
    }

    this.save = initialSave;
    this.save.pets = sanitizePetsState(this.save.pets);
    this.refreshSettingsCache();
    audioEngine.updateSettings(this.save.audio);
    audioEngine.setScreenMode(this.screen);
    this.applyGraphicsSettings();
    this.syncPlayerGearVisuals();
    this.loadZone(this.save.currentZone);
    this.syncPetCompanionModel(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private refreshSettingsCache(): void {
    this.cachedSettings = sanitizeGameSettings(this.save.settings, this.save.graphics, this.save.touchControlsEnabled);
    this.cachedHudLayout = sanitizeHudLayout(this.save.hudLayout);
    this.save.settings = this.cachedSettings;
    this.save.hudLayout = this.cachedHudLayout;
  }

  private refreshCollisionCache(): void {
    if (!this.world) {
      this.mergedCircleColliders = [];
      this.mergedBoxColliders = [];
      return;
    }
    this.mergedCircleColliders = this.eventScene
      ? [...this.world.circleColliders, ...this.eventScene.circleColliders]
      : this.world.circleColliders;
    this.mergedBoxColliders = this.eventScene
      ? [...this.world.boxColliders, ...this.eventScene.boxColliders]
      : this.world.boxColliders;
  }

  // ---------------------------------------------------------------------------
  // PUBLIC API FOR REACT UI
  // ---------------------------------------------------------------------------

  public setContextLostHandler(cb: (lost: boolean) => void): void {
    this.onContextLostCb = cb;
  }

  public setDungeonClearedExitHandler(cb: (clearedZone: ZoneId) => void): void {
    this.onDungeonClearedExitCb = cb;
  }

  public setSectionTransitionHandler(
    cb: (reason: 'level_completed' | 'dungeon_completed' | 'section_transition') => void,
  ): void {
    this.onSectionTransitionCb = cb;
  }

  public startNewGame(): void {
    if (this.connectionBlocked) return;
    audioEngine.unlock();
    audioEngine.playUiClick();
    clearSavedGame();
    const preservedSettings = this.save.settings;
    const preservedLayout = this.save.hudLayout;
    const preservedAudio = this.save.audio;
    this.milestoneSpawnedInSession.clear();
    this.warnedBossIds.clear();
    this.wasNearMilestoneZone = false;
    this.bossWarning = null;
    this.bossWarningTimer = 0;
    this.eventBanner = null;
    this.eventBannerTimer = 0;
    this.rareWeaponDiscovery = null;
    this.inToxicFog = false;
    this.visualWeather = 'clear';
    this.weatherIntensity = 0;
    this.damagePopups = [];
    this.save = createInitialSaveData();
    if (preservedSettings) {
      this.save.settings = sanitizeGameSettings(preservedSettings, preservedSettings.graphicsPreset === 'custom' ? 'medium' : preservedSettings.graphicsPreset, preservedSettings.controls.touchControlsEnabled);
      this.save.graphics = resolveEffectiveGraphicsQuality(this.save.settings);
      this.save.touchControlsEnabled = this.save.settings.controls.touchControlsEnabled;
    }
    if (preservedLayout) {
      this.save.hudLayout = sanitizeHudLayout(preservedLayout);
    }
    if (preservedAudio) {
      this.save.audio = { ...preservedAudio };
    }
    this.refreshSettingsCache();
    this.isMountedBike = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.invulnTimer = 0;
    this.slowMoTimer = 0;
    this.arenaWave = 0;
    this.gardenReady = true;
    this.gardenRegrowTimer = 0;
    this.bikeWorldX = 21.5;
    this.bikeWorldZ = -24.5;
    this.bikeWorldYaw = Math.PI * 0.85;
    this.pendingCashDrop = null;
    this.killsSinceLastCashDrop = 0;
    this.weaponDrawn = false;
    this.syncPlayerGearVisuals();
    this.loadZone('overworld');
    this.syncPetCompanionModel(true);
    this.screen = 'playing';
    audioEngine.setScreenMode('playing');

    if (!this.save.introCompleted) {
      this.introActive = true;
      this.introTime = 0;
      this.introLastLineIdx = -1;
      this.introCaption = INTRO_LINES[0];
      audioEngine.preloadIntroNarration(INTRO_LINES);
    } else {
      this.introActive = false;
      this.introLastLineIdx = -1;
      audioEngine.stopIntroNarration();
      this.notify('Welcome, Survivor. Clear the outskirts and upgrade your base.', 'amber');
    }

    saveGameSafe(this.save);
    this.emitHud();
  }

  public continueGame(): void {
    if (this.connectionBlocked) return;
    audioEngine.unlock();
    audioEngine.playUiClick();
    const loaded = loadSavedGame();
    if (loaded) {
      this.save = loaded;
    }
    this.refreshSettingsCache();
    this.introActive = false;
    this.introLastLineIdx = -1;
    audioEngine.stopIntroNarration();
    this.rareWeaponDiscovery = null;
    this.isMountedBike = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.pendingCashDrop = null;
    this.save.pets = sanitizePetsState(this.save.pets);
    this.weaponDrawn = this.save.inventory.equippedWeapon !== 'pistol';
    this.syncPlayerGearVisuals();
    this.loadZone(this.save.currentZone);
    this.syncPetCompanionModel(true);
    this.screen = 'playing';
    audioEngine.setScreenMode('playing');

    if (!this.save.tutorialCompleted && this.save.settings?.gameplay.tutorialGuidance !== false) {
      this.beginInteractiveTutorial(this.save.tutorialStep ?? 0);
    } else {
      this.tutorialActive = false;
    }

    this.notify(`Resumed at ${getZoneDisplayName(this.save.currentZone)}`, 'blue');
    this.emitHud();
  }

  public setScreen(mode: ScreenMode): void {
    this.screen = mode;
    audioEngine.setScreenMode(mode);
    if (mode === 'paused' || mode === 'title') {
      audioEngine.stopIntroNarration();
      this.clearHeldInputs();
      saveGameSafe(this.save);
    }
    this.emitHud();
  }

  public getScreen(): ScreenMode {
    return this.screen;
  }

  public respawnAtBase(): void {
    audioEngine.unlock();
    this.save.playerHp = this.save.playerMaxHp;
    this.save.currentZone = 'overworld';
    this.playerModel.deathTimer = 0;
    this.playerModel.hips.rotation.set(0, 0, 0);
    this.loadZone('overworld');
    this.screen = 'playing';
    audioEngine.setScreenMode('playing');
    this.notify('Recovered at Survival Base Medical Bay.', 'blue');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public reviveInPlace(): void {
    audioEngine.unlock();
    this.save.playerHp = this.save.playerMaxHp;
    this.playerModel.deathTimer = 0;
    this.playerModel.hips.rotation.set(0, 0, 0);
    this.invulnTimer = 2.8;
    this.clearHeldInputs();
    this.screen = 'playing';
    audioEngine.setScreenMode('playing');
    this.notify('Field Revive activated — back in action with full HP!', 'emerald');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public grantEmergencySupplyDrop(): void {
    this.save.inventory.ammoReserve += 60;
    this.save.inventory.medkits += 1;
    audioEngine.playChestOpen();
    this.notify('Emergency Supply Drop: +60 Ammo & +1 Medkit!', 'emerald');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public grantAdHealthBoost(): void {
    this.save.playerHp = this.save.playerMaxHp;
    this.save.inventory.medkits += 2;
    this.spawnBurst(this.px, 1.3, this.pz, 0x22c55e, 18);
    audioEngine.playChestOpen();
    this.notify('Ad Health Boost: Full HP Restored & +2 Trauma Medkits!', 'emerald');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public grantAdBonusCoins(): number {
    const bonus = 300 + Math.min(2000, this.save.playerLevel * 12);
    this.save.coins += bonus;
    audioEngine.playLevelUp();
    this.notify(`Bonus Supply Credit: +${bonus.toLocaleString()} Coins!`, 'amber');
    saveGameSafe(this.save);
    this.emitHud();
    return bonus;
  }

  public grantAdWeaponBonus(): void {
    this.save.inventory.ammoReserve += 80;
    this.weaponOverdriveTimer = 180;
    this.spawnBurst(this.px, 1.3, this.pz, 0xf97316, 18);
    audioEngine.playLevelUp();
    this.notify('Armory Overdrive: +80 Ammo & +30% Weapon Damage (3m)!', 'amber');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public suspendForExternalOverlay(): void {
    this.clearHeldInputs();
    audioEngine.handleVisibilityChange(true);
    if (this.screen === 'playing') {
      this.pausedByExternalOverlay = true;
      this.screen = 'paused';
      audioEngine.setScreenMode('paused');
      saveGameSafe(this.save);
      this.emitHud();
    }
  }

  public resumeFromExternalOverlay(): void {
    audioEngine.handleVisibilityChange(false);
    if (this.pausedByExternalOverlay) {
      this.pausedByExternalOverlay = false;
      if (!this.connectionBlocked && this.screen === 'paused') {
        this.screen = 'playing';
        audioEngine.setScreenMode('playing');
        this.emitHud();
      }
    }
  }

  public setConnectionBlocked(blocked: boolean): void {
    if (blocked) {
      this.suspendForConnectionLoss();
    } else {
      this.resumeFromConnectionLoss();
    }
  }

  public suspendForConnectionLoss(): void {
    this.connectionBlocked = true;
    this.clearHeldInputs();
    audioEngine.setConnectionBlocked(true);
    if (this.screen === 'playing') {
      this.pausedByConnectionLoss = true;
      this.screen = 'paused';
      audioEngine.setScreenMode('paused');
      saveGameSafe(this.save);
      this.emitHud();
    }
  }

  public resumeFromConnectionLoss(): void {
    this.connectionBlocked = false;
    audioEngine.setConnectionBlocked(false);
    if (this.pausedByConnectionLoss) {
      this.pausedByConnectionLoss = false;
      this.emitHud();
    }
  }

  public setTouchJoystick(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setTouchAction(action: 'fire' | 'aim' | 'sprint', active: boolean): void {
    if (action === 'fire') {
      this.touchFire = active;
      if (active) audioEngine.unlock();
    } else if (action === 'aim') {
      this.touchAim = active;
    } else if (action === 'sprint') {
      this.touchSprint = active;
    }
  }

  public toggleTorch(): void {
    if (this.screen !== 'playing') return;
    audioEngine.unlock();
    this.save.torchOn = !this.save.torchOn;
    setHumanoidTorch(this.playerModel, this.save.torchOn);
    audioEngine.playUiClick();
    this.notify(this.save.torchOn ? 'Torch lit — illuminating dark areas' : 'Torch extinguished', 'amber');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public dismissBossWarning(): void {
    this.bossWarning = null;
    this.bossWarningTimer = 0;
    this.emitHud();
  }

  public skipCinematicIntro(): void {
    if (!this.introActive) return;
    this.introActive = false;
    this.introLastLineIdx = -1;
    audioEngine.stopIntroNarration();
    this.save.introCompleted = true;
    this.camPos.set(this.px + 5, 14.2, this.pz + 13.5);
    if (!this.save.tutorialCompleted && this.save.settings?.gameplay.tutorialGuidance !== false) {
      this.beginInteractiveTutorial(0);
    } else {
      this.notify('Survival campaign ready. Explore and stay alive!', 'amber');
    }
    saveGameSafe(this.save);
    this.emitHud();
  }

  public replayCinematicIntro(): void {
    if (this.save.currentZone !== 'overworld') {
      this.loadZone('overworld');
    }
    this.screen = 'playing';
    audioEngine.setScreenMode('playing');
    this.introActive = true;
    this.introTime = 0;
    this.introLastLineIdx = -1;
    this.introCaption = INTRO_LINES[0];
    audioEngine.preloadIntroNarration(INTRO_LINES);
    this.emitHud();
  }

  public skipTutorial(): void {
    this.tutorialActive = false;
    this.save.tutorialCompleted = true;
    this.save.tutorialStep = 6;
    // Remove leftover tutorial dummy zombie if present
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].isTutorialEnemy) {
        const te = this.enemies[i];
        this.scene.remove(te.model.root);
        if (te.telegraphRing) this.scene.remove(te.telegraphRing);
        this.enemies.splice(i, 1);
      }
    }
    saveGameSafe(this.save);
    this.notify('Tutorial skipped. Good luck out there, Survivor!', 'blue');
    this.emitHud();
  }

  public replayTutorial(): void {
    if (this.save.currentZone !== 'overworld') {
      this.loadZone('overworld');
    }
    this.screen = 'playing';
    this.introActive = false;
    this.save.tutorialCompleted = false;
    this.save.tutorialStep = 0;
    this.beginInteractiveTutorial(0);
    saveGameSafe(this.save);
    this.emitHud();
  }

  public notifyTutorialModalOpened(modal: ActiveModal): void {
    if (!this.tutorialActive) return;
    if (this.tutorialStep === 3 && modal === 'shop') {
      this.advanceTutorialStep(4);
    } else if (this.tutorialStep === 5 && modal === 'dungeons') {
      this.advanceTutorialStep(6);
    }
  }

  public dismissRareWeaponModal(equipNow: boolean): void {
    if (this.rareWeaponDiscovery && equipNow) {
      this.equipWeapon(this.rareWeaponDiscovery.weaponId);
    }
    this.rareWeaponDiscovery = null;
    saveGameSafe(this.save);
    this.emitHud();
  }

  public updateGameSettings(next: GameSettings): void {
    const prevFoliage = this.save.settings?.graphicsDetail.foliageDensity;
    const prevFog = this.save.settings?.graphicsDetail.fogAtmosphere;
    const sanitized = sanitizeGameSettings(next, this.save.graphics, this.save.touchControlsEnabled);
    this.save.settings = sanitized;
    this.save.graphics = resolveEffectiveGraphicsQuality(sanitized);
    this.save.touchControlsEnabled = sanitized.controls.touchControlsEnabled;
    this.refreshSettingsCache();

    this.applyGraphicsSettings();
    if (
      prevFoliage !== sanitized.graphicsDetail.foliageDensity ||
      prevFog !== sanitized.graphicsDetail.fogAtmosphere
    ) {
      this.applyZoneAtmosphere(this.save.currentZone);
      this.loadZone(this.save.currentZone, new THREE.Vector3(this.px, 0, this.pz));
    }
    saveGameSafe(this.save);
    this.emitHud();
  }

  public updateHudLayout(layout: CustomHudLayout): void {
    this.save.hudLayout = sanitizeHudLayout(layout);
    this.refreshSettingsCache();
    saveGameSafe(this.save);
    this.emitHud();
  }

  public resetHudLayout(): void {
    this.save.hudLayout = createDefaultHudLayout();
    this.refreshSettingsCache();
    saveGameSafe(this.save);
    this.emitHud();
  }

  public devFastForwardEvents(seconds: number): void {
    if (!this.save.worldEvents) {
      this.save.worldEvents = createInitialWorldEventsState();
    }
    const res = fastForwardWorldEventTimers(this.save.worldEvents, seconds, this.px, this.pz);
    if (res.started) {
      this.onWorldEventStarted(res.started);
    } else {
      saveGameSafe(this.save);
      this.emitHud();
    }
  }

  public triggerWorldEvent(id: WorldEventId): void {
    if (!this.save.worldEvents) {
      this.save.worldEvents = createInitialWorldEventsState();
    }
    const res = triggerWorldEventNow(this.save.worldEvents, id, this.px, this.pz);
    if (res.started) {
      this.onWorldEventStarted(id);
    } else if (res.queued) {
      this.notify(`${WORLD_EVENT_DEFS[id].title} queued behind active event.`, 'blue');
      saveGameSafe(this.save);
      this.emitHud();
    }
  }

  public triggerWeather(type: WeatherType): void {
    if (!this.save.weather) {
      this.save.weather = createInitialWeatherState();
    }
    setWeatherImmediate(this.save.weather, type);
    const def = WEATHER_DEFS[type];
    audioEngine.setWeatherAmbience(type, this.save.currentZone === 'overworld');
    if (this.save.currentZone === 'overworld') {
      this.notify(def.announcement, type === 'clear' ? 'emerald' : type === 'rain' ? 'blue' : 'amber');
    }
    this.applyDayNightLighting();
    saveGameSafe(this.save);
    this.emitHud();
  }

  private getComboMultiplier(): number {
    if (this.comboCount >= 15) return 3.0;
    if (this.comboCount >= 8) return 2.0;
    if (this.comboCount >= 3) return 1.5;
    return 1.0;
  }

  private getWeaponModProfile(weaponId: WeaponId) {
    const base = WEAPONS[weaponId] ?? WEAPONS.pistol;
    const mods = this.save.weaponMods?.[weaponId] ?? { barrel: 'none', mag: 'none', ammo: 'standard' };
    const magSize = mods.mag === 'extended' ? Math.round(base.magSize * 1.4) : base.magSize;
    const reloadMult = (mods.mag === 'fast' ? 0.65 : 1.0) * (this.getComboMultiplier() >= 2.0 ? 0.88 : 1.0);
    const dmgMult = mods.barrel === 'compensator' ? 1.18 : 1.0;
    const spreadMult = mods.barrel === 'compensator' ? 0.72 : 1.0;
    const aggroMult = mods.barrel === 'suppressor' ? 0.45 : 1.0;
    return {
      mods,
      magSize,
      reloadTime: base.reloadTime * reloadMult,
      dmgMult,
      spreadMult,
      aggroMult,
    };
  }

  public triggerDash(): void {
    if (this.screen !== 'playing' || this.introActive || this.isMountedBike) return;
    if (this.dashCooldown > 0 || this.stamina < 22) return;
    audioEngine.unlock();

    let mx = this.joyX;
    let mz = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    const len = Math.hypot(mx, mz);
    if (len > 0.15) {
      const nx = mx / len;
      const nz = mz / len;
      const cosY = Math.cos(this.camYaw);
      const sinY = Math.sin(this.camYaw);
      this.dashDirX = nx * cosY + nz * sinY;
      this.dashDirZ = -nx * sinY + nz * cosY;
    } else {
      this.dashDirX = Math.sin(this.pyaw);
      this.dashDirZ = Math.cos(this.pyaw);
    }

    this.stamina = Math.max(0, this.stamina - 22);
    this.dashTimer = 0.21;
    this.invulnTimer = 0.36;
    this.dashCooldown = this.dashMaxCooldown;
    if (this.playerRootTimer > 0) {
      this.playerRootTimer = 0;
      if (this.playerRootMesh) {
        this.scene.remove(this.playerRootMesh);
        this.playerRootMesh = null;
      }
      this.notify('Dashed free from Rootbind!', 'emerald');
    }
    triggerDashAnimation(this.playerModel);
    this.spawnBurst(this.px, 0.4, this.pz, 0x38bdf8, 12);
    audioEngine.playDash();
    this.emitHud();
  }

  public cycleThrowable(): void {
    if (this.screen !== 'playing') return;
    const order: ThrowableId[] = ['grenade', 'molotov', 'decoy'];
    const cur = this.save.equippedThrowable ?? 'grenade';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this.save.equippedThrowable = next;
    audioEngine.playUiClick();
    this.notify(`Gadget: ${THROWABLE_DEFS[next].name} (${this.save.throwables?.[next] ?? 0})`, 'blue');
    this.emitHud();
  }

  public triggerThrowGadget(): void {
    if (this.screen !== 'playing' || this.introActive) return;
    audioEngine.unlock();
    const kind: ThrowableId = this.save.equippedThrowable ?? 'grenade';
    if (!this.save.throwables) {
      this.save.throwables = { grenade: 0, molotov: 0, decoy: 0 };
    }
    const count = this.save.throwables[kind] ?? 0;
    if (count <= 0) {
      // Auto-select another owned throwable if current is empty
      const alt = (['grenade', 'molotov', 'decoy'] as ThrowableId[]).find((k) => (this.save.throwables?.[k] ?? 0) > 0);
      if (alt) {
        this.save.equippedThrowable = alt;
        this.notify(`Switched to ${THROWABLE_DEFS[alt].name}`, 'blue');
        this.emitHud();
      } else {
        this.notify('No throwable gadgets left! Craft at Ammo Press or buy at Shop.', 'red');
      }
      return;
    }

    this.save.throwables[kind] = count - 1;
    const mesh = createThrowableModel(kind);
    const sx = this.px + Math.sin(this.pyaw) * 0.65;
    const sz = this.pz + Math.cos(this.pyaw) * 0.65;
    mesh.position.set(sx, 1.35, sz);
    this.scene.add(mesh);

    const speed = 13.5;
    this.thrownGadgets.push({
      kind,
      x: sx,
      y: 1.35,
      z: sz,
      vx: Math.sin(this.pyaw) * speed,
      vy: 5.2,
      vz: Math.cos(this.pyaw) * speed,
      mesh,
    });
    this.playerModel.collectTimer = 0.25;
    audioEngine.playGrenadeThrow();
    saveGameSafe(this.save);
    this.emitHud();
  }

  public dismountBike(): void {
    if (!this.isMountedBike) return;
    this.isMountedBike = false;
    this.bikeWorldX = this.px;
    this.bikeWorldZ = this.pz;
    this.bikeWorldYaw = this.pyaw;
    if (this.world?.bikeMesh) {
      this.world.bikeMesh.group.position.set(this.bikeWorldX, 0, this.bikeWorldZ);
      this.world.bikeMesh.group.rotation.y = this.bikeWorldYaw;
    }
    const bikeNode = this.world?.interactives.find((n) => n.kind === 'bike');
    if (bikeNode) {
      bikeNode.x = this.bikeWorldX;
      bikeNode.z = this.bikeWorldZ;
    }
    this.px += Math.cos(this.pyaw) * 1.1;
    this.pz -= Math.sin(this.pyaw) * 1.1;
    this.notify('Dismounted Scavenger Dirt Bike.', 'blue');
    this.emitHud();
  }

  public triggerJump(): void {
    if (this.screen !== 'playing' || this.isMountedBike) return;
    if (this.isGrounded) {
      this.pvy = 8.4;
      this.isGrounded = false;
    }
  }

  public triggerReload(): void {
    if (this.screen !== 'playing' || this.reloadTimer > 0) return;
    const w = WEAPONS[this.save.inventory.equippedWeapon];
    if (!w || w.isMelee) return;
    const modProf = this.getWeaponModProfile(w.id);
    const curMag = this.save.inventory.weaponMag[w.id] ?? 0;
    if (curMag >= modProf.magSize || this.save.inventory.ammoReserve <= 0) return;
    const bandolierMod = Math.max(0.55, 1 - this.save.equipment.bandolierLevel * 0.12);
    const actualReload = modProf.reloadTime * bandolierMod;
    this.reloadTimer = actualReload;
    this.playerModel.reloadTimer = actualReload;
    audioEngine.playReload();
    this.emitHud();
  }

  public triggerSwitchWeapon(): void {
    if (this.screen !== 'playing') return;
    const owned = this.save.inventory.ownedWeapons;
    if (!this.weaponDrawn) {
      this.weaponDrawn = true;
      this.syncPlayerGearVisuals();
      triggerEquipAnimation(this.playerModel);
      audioEngine.playUiClick();
      this.notify(`Equipped ${WEAPONS[this.save.inventory.equippedWeapon]?.name ?? 'Weapon'}`, 'blue');
      this.emitHud();
      return;
    }
    const idx = owned.indexOf(this.save.inventory.equippedWeapon);
    const nextIdx = (idx + 1) % owned.length;
    this.equipWeapon(owned[nextIdx]);
  }

  public holsterOrDrawWeapon(): void {
    this.weaponDrawn = !this.weaponDrawn;
    this.syncPlayerGearVisuals();
    triggerEquipAnimation(this.playerModel);
    audioEngine.playUiClick();
    this.emitHud();
  }

  public equipWeapon(weaponId: WeaponId): void {
    if (!this.save.inventory.ownedWeapons.includes(weaponId)) return;
    this.save.inventory.equippedWeapon = weaponId;
    this.weaponDrawn = true;
    this.reloadTimer = 0;
    this.syncPlayerGearVisuals();
    triggerEquipAnimation(this.playerModel);
    audioEngine.playUiClick();
    this.emitHud();
  }

  public equipArmour(armourId: ArmourId): void {
    if (!this.save.inventory.ownedArmour.includes(armourId)) return;
    this.save.inventory.equippedArmour = armourId;
    this.save.inventory.armourCondition = ARMOURS[armourId].maxCondition;
    this.syncPlayerGearVisuals();
    audioEngine.playUiClick();
    saveGameSafe(this.save);
    this.emitHud();
  }

  public useMedkit(): void {
    if (this.save.inventory.medkits <= 0 || this.save.playerHp >= this.save.playerMaxHp) return;
    this.save.inventory.medkits -= 1;
    const healPct = this.save.baseUpgrades.medical >= 3 ? 1.0 : this.save.baseUpgrades.medical >= 2 ? 0.75 : 0.55;
    const amount = Math.round(this.save.playerMaxHp * healPct);
    this.save.playerHp = Math.min(this.save.playerMaxHp, this.save.playerHp + amount);
    this.spawnBurst(this.px, 1.2, this.pz, 0x10b981, 14);
    audioEngine.playChestOpen();
    this.notify(`Medkit used (+${amount} HP)`, 'emerald');
    this.emitHud();
  }

  public useAdrenaline(): void {
    if (this.screen !== 'playing' || this.save.inventory.adrenalineShots <= 0) return;
    this.save.inventory.adrenalineShots -= 1;
    this.adrenalineTimer = 15;
    this.stamina = 100;
    this.spawnBurst(this.px, 1.3, this.pz, 0xfbbf24, 16);
    audioEngine.playLevelUp();
    this.notify('Adrenaline Active! +30% Speed & +25% Damage (15s)', 'amber');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public sellResource(key: ResourceKey, qty: number): void {
    audioEngine.unlock();
    const def = RESOURCES[key];
    if (!def) return;
    const owned = this.save.inventory.resources[key] ?? 0;
    const sellCount = Math.min(owned, Math.max(0, Math.floor(qty)));
    if (sellCount <= 0) return;

    const bonus = this.save.baseUpgrades.storage >= 3 ? 1.25 : 1.0;
    const totalCoins = Math.round(def.sellPrice * bonus) * sellCount;

    this.save.inventory.resources[key] = owned - sellCount;
    this.save.coins += totalCoins;
    audioEngine.playChestOpen();
    this.notify(`Sold ${sellCount}× ${def.name} for +${totalCoins} Coins!`, 'amber');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public buyShopItem(kind: ShopBuyKind, id?: string): void {
    audioEngine.unlock();
    const discount = this.save.baseUpgrades.shop >= 3 ? 0.85 : 1.0;
    const priceOf = (base: number) => Math.round(base * discount);

    if (kind === 'weapon' && id) {
      const w = WEAPONS[id];
      if (!w || this.save.inventory.ownedWeapons.includes(w.id)) return;
      const cost = priceOf(w.shopPrice);
      if (this.save.coins < cost || this.save.playerLevel < w.minPlayerLevel || this.save.baseUpgrades.shop < w.minShopLevel) {
        return;
      }
      this.save.coins -= cost;
      this.save.inventory.ownedWeapons.push(w.id);
      this.save.inventory.weaponMag[w.id] = w.magSize;
      this.equipWeapon(w.id);
      this.notify(`Purchased ${w.name}!`, 'amber');
    } else if (kind === 'armour' && id) {
      const a = ARMOURS[id];
      if (!a || this.save.inventory.ownedArmour.includes(a.id)) return;
      const cost = priceOf(a.shopPrice);
      if (this.save.coins < cost || this.save.playerLevel < a.minPlayerLevel || this.save.baseUpgrades.shop < a.minShopLevel) {
        return;
      }
      this.save.coins -= cost;
      this.save.inventory.ownedArmour.push(a.id);
      this.equipArmour(a.id);
      this.notify(`Equipped ${a.name}!`, 'blue');
    } else if (kind === 'ammo') {
      const cost = priceOf(45);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      const bonus = 1 + this.save.baseUpgrades.storage * 0.35;
      const amt = Math.round(45 * bonus);
      this.save.inventory.ammoReserve += amt;
      this.notify(`+${amt} Ammo Reserve`, 'amber');
    } else if (kind === 'ammo_heavy') {
      const cost = priceOf(130);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      const bonus = 1 + this.save.baseUpgrades.storage * 0.35;
      const amt = Math.round(140 * bonus);
      this.save.inventory.ammoReserve += amt;
      this.notify(`+${amt} Heavy Ammo Supply`, 'amber');
    } else if (kind === 'medkit') {
      const cost = priceOf(60);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.inventory.medkits += 1;
      this.notify('+1 Medical Kit', 'emerald');
    } else if (kind === 'medkit_pack') {
      const cost = priceOf(160);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.inventory.medkits += 3;
      this.notify('+3 Trauma Medkits', 'emerald');
    } else if (kind === 'repair') {
      const cost = priceOf(55);
      const arm = ARMOURS[this.save.inventory.equippedArmour];
      if (this.save.coins < cost || this.save.inventory.armourCondition >= arm.maxCondition) return;
      this.save.coins -= cost;
      this.save.inventory.armourCondition = arm.maxCondition;
      this.notify('Armour repaired to 100%', 'blue');
    } else if (kind === 'scrap') {
      const cost = priceOf(80);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.inventory.resources.scrap += 5;
      this.notify('+5 Scrap Metal', 'amber');
    } else if (kind === 'wood') {
      const cost = priceOf(70);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.inventory.resources.wood += 6;
      this.notify('+6 Timber Planks', 'amber');
    } else if (kind === 'torch_lens') {
      const lv = this.save.equipment.torchLevel;
      if (lv >= 3) return;
      const cost = priceOf([180, 420, 880][lv]);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.equipment.torchLevel = lv + 1;
      this.notify(`Upgraded Tactical Torch Lens to Lv ${lv + 1}!`, 'amber');
    } else if (kind === 'bandolier') {
      const lv = this.save.equipment.bandolierLevel;
      if (lv >= 3) return;
      const cost = priceOf([220, 520, 1050][lv]);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.equipment.bandolierLevel = lv + 1;
      this.notify(`Upgraded Quick-Draw Bandolier to Lv ${lv + 1}!`, 'blue');
    } else if (kind === 'boots') {
      const lv = this.save.equipment.bootsLevel;
      if (lv >= 3) return;
      const cost = priceOf([200, 480, 960][lv]);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.equipment.bootsLevel = lv + 1;
      this.notify(`Upgraded Reinforced Boots to Lv ${lv + 1}!`, 'emerald');
    } else if (kind === 'adrenaline') {
      const cost = priceOf(140);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.inventory.adrenalineShots += 1;
      this.notify('+1 Adrenaline Injector (Press F or HUD)', 'amber');
    } else if (kind === 'crystal_crate') {
      const cost = priceOf(220);
      if (this.save.coins < cost) return;
      this.save.coins -= cost;
      this.save.inventory.resources.worldCrystals += 8;
      this.notify('+8 World Crystals', 'blue');
    }
    audioEngine.playUiClick();
    saveGameSafe(this.save);
    this.emitHud();
  }

  public buyThrowable(id: ThrowableId): void {
    const def = THROWABLE_DEFS[id];
    if (!def) return;
    const discount = this.save.baseUpgrades.storage >= 1 ? 0.9 : 1.0;
    const cost = Math.round(def.cost * discount);
    if (this.save.coins < cost) return;
    if (!this.save.throwables) this.save.throwables = { grenade: 0, molotov: 0, decoy: 0 };
    if ((this.save.throwables[id] ?? 0) >= def.maxCarry) {
      this.notify(`Max ${def.name} carry limit reached (${def.maxCarry}).`, 'amber');
      return;
    }
    this.save.coins -= cost;
    this.save.throwables[id] = (this.save.throwables[id] ?? 0) + 1;
    if ((this.save.throwables[this.save.equippedThrowable ?? 'grenade'] ?? 0) === 0) {
      this.save.equippedThrowable = id;
    }
    audioEngine.playUiClick();
    this.notify(`+1 ${def.name} (Press G or Gadget button to throw)`, 'amber');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public craftAmmoPress(kind: 'ammo' | ThrowableId): void {
    const res = this.save.inventory.resources;
    const wLv = Math.min(3, Math.max(0, this.save.baseUpgrades.workshop ?? 0));
    if (!this.save.throwables) this.save.throwables = { grenade: 0, molotov: 0, decoy: 0 };
    if (kind === 'ammo') {
      if (this.save.coins < 15 || res.scrap < 2) return;
      const ammoYield = [32, 40, 50, 64][wLv] ?? 32;
      this.save.coins -= 15;
      res.scrap -= 2;
      this.save.inventory.ammoReserve += ammoYield;
      this.notify(`Ammo Press: Crafted +${ammoYield} Reserve Ammo!`, 'blue');
    } else if (kind === 'grenade') {
      if ((this.save.throwables.grenade ?? 0) >= THROWABLE_DEFS.grenade.maxCarry) return;
      if (this.save.coins < 35 || res.scrap < 2) return;
      this.save.coins -= 35;
      res.scrap -= 2;
      this.save.throwables.grenade += 1;
      this.notify('Ammo Press: Crafted +1 Frag Grenade!', 'amber');
    } else if (kind === 'molotov') {
      if ((this.save.throwables.molotov ?? 0) >= THROWABLE_DEFS.molotov.maxCarry) return;
      if (this.save.coins < 30 || res.herbs < 2 || res.wood < 1) return;
      this.save.coins -= 30;
      res.herbs -= 2;
      res.wood -= 1;
      this.save.throwables.molotov += 1;
      this.notify('Ammo Press: Crafted +1 Molotov Cocktail!', 'amber');
    } else {
      if ((this.save.throwables.decoy ?? 0) >= THROWABLE_DEFS.decoy.maxCarry) return;
      if (this.save.coins < 25 || res.scrap < 1) return;
      this.save.coins -= 25;
      res.scrap -= 1;
      this.save.throwables.decoy += 1;
      this.notify('Ammo Press: Crafted +1 Decoy Flare!', 'blue');
    }
    audioEngine.playLevelUp();
    saveGameSafe(this.save);
    this.emitHud();
  }

  public installWeaponMod(weaponId: WeaponId, slot: 'barrel' | 'mag' | 'ammo', modId: string): void {
    const w = WEAPONS[weaponId];
    if (!w || w.isMelee || !this.save.inventory.ownedWeapons.includes(weaponId)) return;
    if (!this.save.weaponMods) this.save.weaponMods = {};
    const cur: WeaponMods = this.save.weaponMods[weaponId] ?? { barrel: 'none', mag: 'none', ammo: 'standard' };
    if (cur[slot] === modId) return;

    const list = slot === 'barrel' ? BARREL_MOD_DEFS : slot === 'mag' ? MAG_MOD_DEFS : AMMO_MOD_DEFS;
    const def = list.find((m) => m.id === modId);
    if (!def) return;
    const wLv = Math.min(3, Math.max(0, this.save.baseUpgrades.workshop ?? 0));
    const disc = [1.0, 0.88, 0.76, 0.65][wLv] ?? 1.0;
    const coinCost = Math.round(def.coins * disc);
    const scrapCost = def.scrap > 0 ? Math.max(1, Math.round(def.scrap * disc)) : 0;
    if (this.save.coins < coinCost || this.save.inventory.resources.scrap < scrapCost) return;

    this.save.coins -= coinCost;
    this.save.inventory.resources.scrap -= scrapCost;
    const updated: WeaponMods = { ...cur };
    if (slot === 'barrel') updated.barrel = modId as BarrelModId;
    else if (slot === 'mag') updated.mag = modId as MagModId;
    else updated.ammo = modId as AmmoModId;
    this.save.weaponMods[weaponId] = updated;

    if (slot === 'mag' && updated.mag === 'extended') {
      const nextMag = this.getWeaponModProfile(weaponId).magSize;
      this.save.inventory.weaponMag[weaponId] = nextMag;
    }

    audioEngine.playLevelUp();
    this.notify(`Fitted ${def.name} onto ${w.name}!`, 'amber');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public craftTrap(trapKey: 'barbedWire' | 'shockPylons' | 'mines'): void {
    if (!this.save.baseTraps) this.save.baseTraps = { barbedWire: 0, shockPylons: 0, mines: 0 };
    const def = TRAP_DEFS[trapKey];
    const cur = this.save.baseTraps[trapKey] ?? 0;
    const res = this.save.inventory.resources;
    if (cur >= def.maxCount) return;
    const wLv = Math.min(3, Math.max(0, this.save.baseUpgrades.workshop ?? 0));
    const disc = [1.0, 0.88, 0.76, 0.65][wLv] ?? 1.0;
    const coinCost = Math.round(def.coins * disc);
    const scrapCost = def.scrap > 0 ? Math.max(1, Math.round(def.scrap * disc)) : 0;
    const woodCost = def.wood > 0 ? Math.max(1, Math.round(def.wood * disc)) : 0;
    if (
      this.save.coins < coinCost ||
      res.scrap < scrapCost ||
      res.wood < woodCost ||
      (def.worldCrystals && res.worldCrystals < def.worldCrystals)
    ) {
      return;
    }
    this.save.coins -= coinCost;
    res.scrap -= scrapCost;
    res.wood -= woodCost;
    if (def.worldCrystals) res.worldCrystals -= def.worldCrystals;
    this.save.baseTraps[trapKey] = cur + 1;
    audioEngine.playLevelUp();
    this.notify(`Deployed ${def.name} (${cur + 1}/${def.maxCount})!`, 'amber');
    if (this.save.currentZone === 'overworld') {
      this.loadZone('overworld', new THREE.Vector3(this.px, 0, this.pz));
    }
    saveGameSafe(this.save);
    this.emitHud();
  }

  public toggleNightmareMode(): void {
    this.save.nightmareMode = !this.save.nightmareMode;
    audioEngine.playUiClick();
    this.notify(
      this.save.nightmareMode
        ? 'Nightmare Mode ON — Dungeons: +120% Enemy HP, +65% DMG, x2.2 XP & Double Drops!'
        : 'Standard Dungeon difficulty restored.',
      this.save.nightmareMode ? 'red' : 'blue',
    );
    saveGameSafe(this.save);
    this.emitHud();
  }

  public enterArena(): void {
    audioEngine.playUiClick();
    this.loadZone('arena');
    this.notify('LAST STAND ARENA — Survive escalating hordes for big XP & Crystal payouts!', 'red');
    this.emitHud();
  }

  public upgradeBaseModule(key: BaseUpgradeKey): void {
    const def = BASE_UPGRADES.find((u) => u.key === key);
    if (!def) return;
    const curLv = this.save.baseUpgrades[key];
    if (curLv >= def.maxLevel) return;
    const tier = def.levels[curLv];
    if (
      this.save.coins < tier.coins ||
      this.save.inventory.resources.scrap < tier.scrap ||
      this.save.inventory.resources.wood < tier.wood ||
      (tier.manaCrystals && this.save.inventory.resources.manaCrystals < tier.manaCrystals)
    ) {
      return;
    }

    this.save.coins -= tier.coins;
    this.save.inventory.resources.scrap -= tier.scrap;
    this.save.inventory.resources.wood -= tier.wood;
    if (tier.manaCrystals) {
      this.save.inventory.resources.manaCrystals -= tier.manaCrystals;
    }
    this.save.baseUpgrades[key] = curLv + 1;

    this.recalculatePlayerMaxHp(true);
    this.save.playerHp = Math.min(this.save.playerMaxHp, this.save.playerHp + 35);

    this.advanceQuestObjective('upgrade_base', 1);
    this.grantXp(220);
    audioEngine.playLevelUp();
    this.notify(`Upgraded ${def.name} to Lv ${curLv + 1}!`, 'amber');

    if (this.tutorialActive && this.tutorialStep === 4) {
      this.advanceTutorialStep(5);
    }

    if (this.save.currentZone === 'overworld') {
      this.loadZone('overworld', new THREE.Vector3(this.px, 0, this.pz));
    }
    saveGameSafe(this.save);
    this.emitHud();
  }

  public hireAlly(allyId: string): void {
    const maxSlots = this.save.baseUpgrades.quarters >= 2 ? 3 : this.save.baseUpgrades.quarters >= 1 ? 2 : 1;
    const hiredCount = this.save.allies.filter((a) => a.hired).length;
    const target = this.save.allies.find((a) => a.id === allyId);
    if (!target || target.hired || hiredCount >= maxSlots || this.save.coins < target.hireCost) return;

    this.save.coins -= target.hireCost;
    target.hired = true;
    target.hp = target.maxHp;
    this.syncAlliesInScene();
    audioEngine.playLevelUp();
    this.notify(`${target.name} joined your squad!`, 'blue');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public toggleAllyMode(allyId: string): void {
    const target = this.save.allies.find((a) => a.id === allyId);
    if (!target || !target.hired) return;
    target.mode = target.mode === 'follow' ? 'guard' : 'follow';
    audioEngine.playUiClick();
    saveGameSafe(this.save);
    this.emitHud();
  }

  public setAllAlliesMode(mode: AllyCommandMode): void {
    this.save.allies.forEach((a) => {
      if (a.hired) a.mode = mode;
    });
    audioEngine.playUiClick();
    this.notify(`Squad orders: ${mode === 'follow' ? 'Follow & Support' : 'Defend Survival Base'}`, 'blue');
    this.emitHud();
  }

  public enterZone(zone: ZoneId, options?: { suppressTransitionAd?: boolean }): boolean {
    const prevZone = this.save.currentZone;
    const exitedClearedDungeon =
      zone === 'overworld' &&
      prevZone.startsWith('dungeon_') &&
      Boolean(this.save.story.bossesDefeated[prevZone]);

    const exitedDungeon = zone === 'overworld' && prevZone.startsWith('dungeon_');
    const exitedArenaAfterWaves =
      zone === 'overworld' && prevZone === 'arena' && this.arenaWave >= 2;

    if (zone !== 'overworld') {
      const d = DUNGEONS.find((dn) => dn.id === zone);
      if (d && this.save.playerLevel < d.requiredLevel) {
        this.notify(`Locked! Reach Level ${d.requiredLevel} to enter ${d.name}.`, 'red');
        return false;
      }
    }
    audioEngine.playUiClick();
    this.loadZone(zone);
    this.notify(`Entered ${getZoneDisplayName(zone)}`, 'blue');
    saveGameSafe(this.save);
    this.emitHud();
    if (!options?.suppressTransitionAd) {
      if (exitedClearedDungeon) {
        this.onDungeonClearedExitCb?.(prevZone);
        this.onSectionTransitionCb?.('dungeon_completed');
      } else if (exitedArenaAfterWaves) {
        this.onSectionTransitionCb?.('level_completed');
      } else if (exitedDungeon) {
        this.onSectionTransitionCb?.('section_transition');
      }
    } else if (exitedClearedDungeon) {
      this.onDungeonClearedExitCb?.(prevZone);
    }
    return true;
  }

  public claimQuestReward(questId: string): void {
    const qDef = QUESTS.find((q) => q.id === questId);
    const qState = this.save.quests.find((q) => q.id === questId);
    if (!qDef || !qState || !qState.completed || qState.claimed) return;

    qState.claimed = true;
    this.save.coins += qDef.rewards.coins;
    if (qDef.rewards.ammo) this.save.inventory.ammoReserve += qDef.rewards.ammo;
    if (qDef.rewards.medkits) this.save.inventory.medkits += qDef.rewards.medkits;
    this.grantXp(qDef.rewards.xp);
    audioEngine.playLevelUp();
    this.notify(`Mission Claimed: +${qDef.rewards.coins} Coins & +${qDef.rewards.xp} XP!`, 'amber');
    saveGameSafe(this.save);
    this.emitHud();
    this.onSectionTransitionCb?.('level_completed');
  }

  public updateAudioSettings(next: AudioSettings): void {
    this.save.audio = { ...next };
    audioEngine.updateSettings(this.save.audio);
    saveGameSafe(this.save);
    this.emitHud();
  }

  public updateGraphicsQuality(q: GraphicsQuality): void {
    const cur = this.save.settings ?? createDefaultGameSettings(q, this.save.touchControlsEnabled);
    const updated = sanitizeGameSettings(
      { ...cur, graphicsPreset: q },
      q,
      cur.controls.touchControlsEnabled,
    );
    this.updateGameSettings(updated);
  }

  public triggerInteract(onOpenModal?: (modal: 'shop' | 'base_upgrades' | 'dungeons') => void): void {
    if (this.screen !== 'playing' || !this.world) return;
    const nearest = this.findNearestInteractive();
    if (!nearest) return;

    audioEngine.unlock();
    if (nearest.kind === 'shop') {
      audioEngine.playUiClick();
      onOpenModal?.('shop');
      return;
    }
    if (nearest.kind === 'upgrades' || nearest.kind === 'ammo_press') {
      audioEngine.playUiClick();
      onOpenModal?.('base_upgrades');
      return;
    }
    if (nearest.kind === 'portal') {
      audioEngine.playUiClick();
      onOpenModal?.('dungeons');
      return;
    }
    if (nearest.kind === 'exit_dungeon') {
      this.enterZone('overworld');
      return;
    }
    if (nearest.kind === 'garden') {
      if (!this.gardenReady) {
        this.notify(`Base Herb Garden regrowing (${Math.ceil(this.gardenRegrowTimer)}s)...`, 'amber');
        return;
      }
      const gLv = Math.min(3, Math.max(0, this.save.baseUpgrades.garden ?? 0));
      const herbsYield = 2 + gLv;
      const woodYield = gLv >= 2 ? 2 : 1;
      const healAmt = 15 + gLv * 12;
      this.gardenReady = false;
      this.gardenRegrowTimer = [75, 58, 42, 28][gLv] ?? 75;
      this.save.inventory.resources.herbs += herbsYield;
      this.save.inventory.resources.wood += woodYield;
      this.save.playerHp = Math.min(this.save.playerMaxHp, this.save.playerHp + healAmt);
      this.advanceQuestObjective('collect_resource', herbsYield, 'herbs');
      this.spawnBurst(nearest.x, 0.8, nearest.z, 0x22c55e, 14);
      audioEngine.playChestOpen();
      this.notify(`Harvested +${herbsYield} Herbs, +${woodYield} Wood & +${healAmt} HP from Base Garden!`, 'emerald');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'bike') {
      if (!this.save.bikeRepaired) {
        if (this.save.inventory.resources.scrap < 8 || this.save.coins < 120) {
          this.notify('Repair Scavenger Dirt Bike: Needs 8 Scrap + 120 Coins!', 'red');
          return;
        }
        this.save.inventory.resources.scrap -= 8;
        this.save.coins -= 120;
        this.save.bikeRepaired = true;
        this.save.bikeFuel = 100;
        nearest.label = 'Mount Scavenger Dirt Bike';
        nearest.sublabel = '17.5 m/s Speed · Ram Zombies';
        this.spawnBurst(nearest.x, 1.0, nearest.z, 0xfbbf24, 22);
        audioEngine.playLevelUp();
        this.notify('Dirt Bike Repaired! Press Interact again to ride!', 'amber');
        saveGameSafe(this.save);
        this.emitHud();
        return;
      }
      if ((this.save.bikeFuel ?? 0) <= 0) {
        this.notify('Dirt Bike tank empty! Refuel at the Gas Pump (25 Coins).', 'red');
        return;
      }
      if (this.isMountedBike) {
        this.dismountBike();
        return;
      }
      this.isMountedBike = true;
      this.px = this.bikeWorldX;
      this.pz = this.bikeWorldZ;
      this.pyaw = this.bikeWorldYaw;
      this.py = 0;
      this.pvy = 0;
      this.isGrounded = true;
      audioEngine.playBikeRev(0.5);
      this.notify('Mounted Scavenger Dirt Bike! Speed boosts & zombie ramming active!', 'amber');
      this.emitHud();
      return;
    }
    if (nearest.kind === 'gas_pump') {
      if (!this.save.bikeRepaired) {
        this.notify('Repair the Scavenger Dirt Bike first (8 Scrap + 120 Coins).', 'red');
        return;
      }
      if ((this.save.bikeFuel ?? 0) >= 99) {
        this.notify('Dirt Bike tank is already full (100%)!', 'emerald');
        return;
      }
      if (this.save.coins < 25) {
        this.notify('Need 25 Coins to refuel Dirt Bike!', 'red');
        return;
      }
      this.save.coins -= 25;
      this.save.bikeFuel = 100;
      this.spawnBurst(nearest.x, 1.1, nearest.z, 0xf59e0b, 16);
      audioEngine.playChestOpen();
      this.notify('Dirt Bike refueled to 100%!', 'emerald');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'merchant' && !nearest.consumed) {
      if (this.save.coins < 90) {
        this.notify('Wandering Merchant Bundle: Needs 90 Coins!', 'red');
        return;
      }
      nearest.consumed = true;
      this.save.coins -= 90;
      this.save.inventory.resources.worldCrystals += 2;
      this.save.inventory.ammoReserve += 24;
      if (!this.save.throwables) this.save.throwables = { grenade: 0, molotov: 0, decoy: 0 };
      this.save.throwables.grenade = Math.min(THROWABLE_DEFS.grenade.maxCarry, this.save.throwables.grenade + 1);
      this.save.throwables.molotov = Math.min(THROWABLE_DEFS.molotov.maxCarry, this.save.throwables.molotov + 1);
      this.spawnBurst(nearest.x, 1.2, nearest.z, 0x38bdf8, 22);
      if (this.merchantEntity) {
        this.scene.remove(this.merchantEntity.model.root);
        this.merchantEntity = null;
      }
      if (this.world) {
        this.world.interactives = this.world.interactives.filter((n) => n.id !== nearest.id);
      }
      audioEngine.playLevelUp();
      this.notify('Merchant Trade: +2 World Crystals, +1 Grenade, +1 Molotov & +24 Ammo!', 'blue');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'stranded' && !nearest.consumed) {
      nearest.consumed = true;
      this.save.coins += 160;
      this.save.inventory.medkits += 1;
      if (!this.save.throwables) this.save.throwables = { grenade: 0, molotov: 0, decoy: 0 };
      this.save.throwables.decoy = Math.min(THROWABLE_DEFS.decoy.maxCarry, this.save.throwables.decoy + 1);
      this.grantXp(420);
      this.spawnBurst(nearest.x, 1.3, nearest.z, 0x10b981, 24);
      if (this.strandedEntity) {
        this.scene.remove(this.strandedEntity.model.root);
        this.strandedEntity = null;
      }
      if (this.world) {
        this.world.interactives = this.world.interactives.filter((n) => n.id !== nearest.id);
      }
      audioEngine.playLevelUp();
      this.notify('Survivor Rescued! +160 Coins, +1 Medkit, +1 Decoy Flare & +420 XP!', 'emerald');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'medbay') {
      if (this.save.story.friendRescued && !this.save.story.friendHealed && this.save.story.hasHellPotion) {
        this.save.story.friendHealed = true;
        this.save.story.hasHellPotion = false;
        this.advanceQuestObjective('heal_friend', 1);
        this.spawnBurst(nearest.x, 1.4, nearest.z, 0x10b981, 24);
        audioEngine.playLevelUp();
        this.notify('Marcus is cured! He is gearing up to join you in Eternal Life Sanctuary!', 'emerald');
        this.loadZone('overworld', new THREE.Vector3(this.px, 0, this.pz));
        saveGameSafe(this.save);
        this.emitHud();
        return;
      }
      this.save.playerHp = this.save.playerMaxHp;
      this.spawnBurst(this.px, 1.1, this.pz, 0x38bdf8, 14);
      audioEngine.playChestOpen();
      this.notify('Health fully restored at Medical Bay.', 'emerald');
      this.emitHud();
      return;
    }
    if (nearest.kind === 'chest' && !nearest.consumed) {
      this.openChest(nearest);
      return;
    }
    if (nearest.kind === 'resource' && !nearest.consumed && nearest.resourceKey) {
      nearest.consumed = true;
      nearest.mesh.visible = false;
      nearest.respawnTimer = 28;
      this.playerModel.collectTimer = 0.45;
      const amt = ['demonSkulls', 'lifeEssence', 'ancientRelics'].includes(nearest.resourceKey)
        ? 1
        : 2 + Math.floor(Math.random() * 2);
      this.save.inventory.resources[nearest.resourceKey] = (this.save.inventory.resources[nearest.resourceKey] ?? 0) + amt;
      this.advanceQuestObjective('collect_resource', amt, nearest.resourceKey);
      const resDef = RESOURCES[nearest.resourceKey];
      this.grantXp(Math.max(95, (resDef?.sellPrice ?? 25) * 8));
      this.spawnBurst(nearest.x, 0.8, nearest.z, 0xfbbf24, 12);
      audioEngine.playChestOpen();
      this.notify(`Collected +${amt} ${resDef?.name ?? nearest.resourceKey}`, 'amber');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'crystal' && !nearest.consumed) {
      if (this.save.playerLevel < 250 || !this.save.inventory.ownedWeapons.includes('pickaxe')) {
        this.notify('Requires Level 250 Crystal Miner Pickaxe!', 'red');
        return;
      }
      if (this.save.inventory.equippedWeapon !== 'pickaxe') {
        this.equipWeapon('pickaxe');
      }
      this.playerModel.collectTimer = 0.55;
      nearest.consumed = true;
      nearest.mesh.visible = false;
      nearest.respawnTimer = 35;
      const crystals = 3;
      this.save.inventory.resources.manaCrystals += crystals;
      this.advanceQuestObjective('collect_resource', crystals, 'manaCrystals');
      this.grantXp(1650);
      this.spawnBurst(nearest.x, 1.0, nearest.z, 0x38bdf8, 18);
      audioEngine.playWeaponFire('pickaxe', 'tool');
      this.notify(`Mined +${crystals} Mana Crystals! (Sell at Backpack for Coins)`, 'blue');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'rescue_friend' && !nearest.consumed) {
      if (!this.save.story.bossesDefeated.dungeon_underworld) {
        this.notify('Defeat the Underworld King before unlocking Marcus’s cage!', 'red');
        return;
      }
      nearest.consumed = true;
      if (this.world.marcusCageBars) this.world.marcusCageBars.visible = false;
      this.save.story.friendRescued = true;
      this.advanceQuestObjective('rescue_friend', 1);
      this.grantXp(22000);
      this.spawnBurst(nearest.x, 1.4, nearest.z, 0xa855f7, 26);
      audioEngine.playLevelUp();
      this.notify('Marcus rescued! Return to Main Base Medical Bay to cure him.', 'emerald');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'hell_potion' && !nearest.consumed) {
      if (!this.save.story.bossesDefeated.dungeon_hell) {
        this.notify('Defeat the Infernal Warden to claim the Hell Potion!', 'red');
        return;
      }
      nearest.consumed = true;
      nearest.mesh.visible = false;
      this.save.story.hasHellPotion = true;
      this.advanceQuestObjective('collect_hell_potion', 1);
      this.grantXp(48000);
      this.spawnBurst(nearest.x, 1.2, nearest.z, 0xf97316, 24);
      audioEngine.playLevelUp();
      this.notify('Acquired Hell Potion! Bring it to Marcus at the Survival Base.', 'amber');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'elixir_gas' && !nearest.consumed) {
      if (!this.save.story.bossesDefeated.dungeon_sanctuary) {
        this.notify('Defeat the Eternal Guardian to unlock the Elixir of Life!', 'red');
        return;
      }
      nearest.consumed = true;
      nearest.mesh.visible = false;
      this.save.story.hasElixirOfLife = true;
      this.spawnBurst(nearest.x, 1.5, nearest.z, 0x10b981, 28);
      audioEngine.playChestOpen();
      this.notify('Elixir of Life collected! Bring it to the Atmospheric Dispersal Core ahead!', 'emerald');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    if (nearest.kind === 'elixir_core' && !nearest.consumed) {
      if (!this.save.story.hasElixirOfLife) {
        this.notify('Collect the gaseous Elixir of Life first!', 'red');
        return;
      }
      nearest.consumed = true;
      this.save.story.worldCured = true;
      this.advanceQuestObjective('release_elixir', 1);
      this.playerModel.victoryTimer = 4.0;
      this.spawnBurst(nearest.x, 2.2, nearest.z, 0x10b981, 45);
      this.spawnBurst(nearest.x, 3.0, nearest.z, 0xfbbf24, 30);
      audioEngine.playLevelUp();
      audioEngine.setSceneMood('overworld', false, true);
      this.screen = 'ending';
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }

    if (nearest.kind === 'rare_cache' && !nearest.consumed) {
      nearest.consumed = true;
      nearest.mesh.visible = false;
      this.save.firstRareWeaponCollected = true;
      const rw = WEAPONS.valkyrie_carbine;
      if (rw) {
        if (!this.save.inventory.ownedWeapons.includes(rw.id)) {
          this.save.inventory.ownedWeapons.push(rw.id);
        }
        this.save.inventory.weaponMag[rw.id] = rw.magSize;
        this.rareWeaponDiscovery = {
          weaponId: rw.id,
          name: rw.name,
          rarity: rw.rarity,
          description: rw.description,
          damage: rw.damage,
          fireRate: rw.fireRate,
          magSize: rw.magSize,
          range: rw.range,
          spriteIndex: rw.spriteIndex,
          category: rw.category,
        };
      }
      this.spawnBurst(nearest.x, 1.1, nearest.z, 0x38bdf8, 28);
      audioEngine.playLevelUp();
      this.notify(`RARE WEAPON FOUND: ${rw?.name ?? 'Valkyrie Carbine'}!`, 'blue');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }

    // World Event Interactive Nodes (Crash Crates, Bunker Door Terminal, Mutagen Spores)
    const activeEv = this.save.worldEvents?.activeEvent;
    if (nearest.kind === 'event_bunker_lock' && activeEv && activeEv.id === 'secret_bunker' && !activeEv.bunkerUnlocked) {
      nearest.consumed = true;
      activeEv.bunkerUnlocked = true;
      this.playerModel.collectTimer = 0.45;
      this.spawnBurst(nearest.x, 1.3, nearest.z, 0x38bdf8, 22);
      audioEngine.playLevelUp();
      this.notify('Blast Door Unlocked! Enter the Secret Bunker Vault!', 'blue');
      this.syncActiveEventScene();
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }

    if ((nearest.kind === 'event_crate' || nearest.kind === 'event_spore') && !nearest.consumed && activeEv) {
      if (activeEv.id === 'secret_bunker' && !activeEv.bunkerUnlocked) {
        this.notify('Unlock the Bunker Blast Door terminal first!', 'red');
        return;
      }
      nearest.consumed = true;
      nearest.mesh.visible = false;
      this.playerModel.collectTimer = 0.45;
      if (!activeEv.lootedIds.includes(nearest.id)) {
        activeEv.lootedIds.push(nearest.id);
      }
      activeEv.progress = Math.min(activeEv.goal, activeEv.progress + 1);

      if (activeEv.id === 'airplane_crash') {
        this.save.coins += 110;
        this.save.inventory.ammoReserve += 24;
        this.save.inventory.resources.scrap += 3;
        this.save.inventory.resources.worldCrystals += 1;
        this.grantXp(420);
        this.notify(`Crash Crate (${activeEv.progress}/${activeEv.goal}): +110 Coins & +24 Ammo!`, 'amber');
      } else if (activeEv.id === 'secret_bunker') {
        this.save.coins += 240;
        this.save.inventory.ammoReserve += 35;
        this.save.inventory.medkits += 1;
        this.save.inventory.resources.manaCrystals += 1;
        this.grantXp(1100);
        this.notify(`Vault Locker (${activeEv.progress}/${activeEv.goal}): +240 Coins, Medkit & Mana Crystal!`, 'blue');
      } else if (activeEv.id === 'toxic_fog') {
        this.save.inventory.resources.bioEssence += 1;
        this.save.inventory.resources.herbs += 2;
        this.grantXp(520);
        this.notify(`Mutagen Harvested (${activeEv.progress}/${activeEv.goal}): +1 Bio Essence & +2 Herbs!`, 'emerald');
      }

      this.spawnBurst(nearest.x, 1.0, nearest.z, nearest.kind === 'event_spore' ? 0x4ade80 : 0xfbbf24, 18);
      audioEngine.playChestOpen();

      if (activeEv.progress >= activeEv.goal) {
        this.completeWorldEventSuccess();
      } else {
        saveGameSafe(this.save);
        this.emitHud();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // ZONE LOADING & ENVIRONMENT TUNING (ALL 10 DUNGEONS + OVERWORLD)
  // ---------------------------------------------------------------------------

  private loadZone(zone: ZoneId, customStart?: THREE.Vector3): void {
    this.save.currentZone = zone;
    this.isMountedBike = false;
    this.lastLitHour = -99;

    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    if (this.eventScene) {
      this.scene.remove(this.eventScene.group);
      this.eventScene.dispose();
      this.eventScene = null;
    }
    this.clearTransientCombatObjects();

    this.enemies.forEach((e) => {
      this.scene.remove(e.model.root);
      if (e.telegraphRing) this.scene.remove(e.telegraphRing);
      if (e.specialRing) {
        this.scene.remove(e.specialRing);
        e.specialRing.geometry.dispose();
        (e.specialRing.material as THREE.Material).dispose();
      }
    });
    this.enemies = [];
    this.dyingEnemies.forEach((d) => this.scene.remove(d.model.root));
    this.dyingEnemies = [];
    this.damagePopups = [];
    this.warnedBossIds.clear();
    this.wasNearMilestoneZone = false;
    this.bossWarning = null;
    this.bossWarningTimer = 0;

    // Clear active world drops when changing zones
    this.drops.forEach((d) => {
      d.active = false;
      d.mesh.visible = false;
    });
    for (const cd of this.cashDrops) {
      this.scene.remove(cd.mesh);
      disposeObject3D(cd.mesh);
    }
    this.cashDrops = [];

    if (this.marcusModel) {
      this.scene.remove(this.marcusModel.root);
      this.marcusModel = null;
    }

    this.applyZoneAtmosphere(zone);

    const trophyColors: number[] = [];
    if (this.save.earlyMiniBossDefeated) trophyColors.push(0xf97316);
    for (const m of this.save.defeatedMilestoneBosses) {
      trophyColors.push(getMilestoneBossDef(m).accentColor);
    }
    for (const [zKey, cleared] of Object.entries(this.save.story.bossesDefeated)) {
      if (cleared) {
        const d = DUNGEONS.find((dn) => dn.id === zKey);
        if (d) trophyColors.push(parseInt(d.accentColor.replace('#', ''), 16) || 0xa855f7);
      }
    }

    const foliageDensity = this.save.settings?.graphicsDetail.foliageDensity ?? 'high';
    this.world = buildWorldZone(
      zone,
      this.textures,
      this.save.baseUpgrades,
      this.save.openedChestIds,
      this.save.story,
      this.save.graphics,
      foliageDensity,
      Boolean(this.save.firstRareWeaponCollected),
      {
        baseTraps: this.save.baseTraps,
        bikeRepaired: Boolean(this.save.bikeRepaired),
        trophyColors,
      },
    );
    this.scene.add(this.world.group);

    if (zone === 'overworld' && this.world.bikeMesh) {
      this.world.bikeMesh.group.position.set(this.bikeWorldX, 0, this.bikeWorldZ);
      this.world.bikeMesh.group.rotation.y = this.bikeWorldYaw;
      const bikeNode = this.world.interactives.find((n) => n.kind === 'bike');
      if (bikeNode) {
        bikeNode.x = this.bikeWorldX;
        bikeNode.z = this.bikeWorldZ;
      }
    }

    const start = customStart ?? this.world.playerStart;
    this.px = start.x;
    this.py = 0;
    this.pz = start.z;
    this.pvy = 0;
    this.isGrounded = true;
    this.playerModel.root.position.set(this.px, 0, this.pz);

    this.spawnTimers = this.world.spawns.map(() => 0);
    if (!this.save.story.worldCured && zone !== 'arena') {
      this.world.spawns.forEach((sp, idx) => {
        if (sp.category === 'boss' && this.save.story.bossesDefeated[zone]) {
          this.spawnTimers[idx] = 99999;
          return;
        }
        this.spawnEnemyAt(sp.x, sp.z, sp.category, zone, false);
      });
    }

    if (zone === 'arena') {
      this.arenaWave = 1;
      this.arenaWaveDelay = 0;
      this.spawnArenaWave(1);
    } else {
      this.arenaWave = 0;
      this.arenaWaveDelay = 0;
    }

    // Spawn Marcus in Dungeon 2 (Underworld) cage or Base Medbay
    if (zone === 'dungeon_underworld' && !this.save.story.friendRescued) {
      this.marcusModel = createAllyModel(this.textures, 0, true);
      this.marcusModel.weaponSocket.visible = false;
      this.marcusModel.root.position.set(0, 0, -35);
      this.scene.add(this.marcusModel.root);
    } else if (zone === 'overworld' && this.save.story.friendRescued && !this.save.story.friendHealed && this.world.marcusBaseSpot) {
      this.marcusModel = createAllyModel(this.textures, 0, true);
      this.marcusModel.weaponSocket.visible = false;
      this.marcusModel.root.position.copy(this.world.marcusBaseSpot);
      this.scene.add(this.marcusModel.root);
    }

    this.syncAlliesInScene();
    this.syncPetCompanionModel(false);
    this.syncTorchStates();

    // Unique Early-Game Mini-Boss Encounter (The Scrapyard Enforcer in East Road Ruins)
    if (zone === 'overworld' && !this.save.earlyMiniBossDefeated && !this.save.story.worldCured) {
      this.spawnEarlyMiniBoss();
    }

    // Check if player has an undefeated 25-level milestone boss waiting in overworld
    if (zone === 'overworld' && !this.save.story.worldCured && this.save.playerLevel >= 25) {
      const m = Math.floor(this.save.playerLevel / 25) * 25;
      if (m >= 25 && !this.save.defeatedMilestoneBosses.includes(m) && !this.milestoneSpawnedInSession.has(m)) {
        this.spawnMilestoneBoss(m);
      }
    }

    this.syncActiveEventScene();
    this.refreshCollisionCache();
    const activeWeather = this.save.weather?.current ?? 'clear';
    if (zone === 'overworld' && activeWeather !== 'clear') {
      this.visualWeather = activeWeather;
      this.weatherIntensity = 1;
    } else {
      this.visualWeather = 'clear';
      this.weatherIntensity = 0;
    }
    this.weatherParticles.update(0, this.px, this.pz, zone === 'overworld', this.visualWeather, this.weatherIntensity);
    audioEngine.setWeatherAmbience(activeWeather, zone === 'overworld');
    audioEngine.setSceneMood(zone, this.enemies.some((e) => e.category === 'boss'), this.save.story.worldCured);
    const { isNight: initNight } = this.getDayPhaseInfo(this.save.worldTimeHours);
    const initAmb = evaluateLocalizedAmbience(
      zone,
      this.px,
      this.pz,
      activeWeather,
      zone === 'overworld' ? initNight : true,
      this.save.worldEvents?.activeEvent?.id ?? null,
    );
    this.ambientZoneLabel = initAmb.label;
    audioEngine.setLocalizedAmbience(initAmb, zone === 'overworld' ? initNight : true);
    this.keyLight.position.set(
      this.px + this.keyLightOffsetX,
      this.keyLightOffsetY,
      this.pz + this.keyLightOffsetZ,
    );
    this.keyLight.target.position.set(this.px, 0, this.pz);
  }

  private getEnemyEyeGlowFactor(): number {
    if (this.save.currentZone !== 'overworld') return 1.0;
    if (this.save.worldEvents?.activeEvent?.id === 'blood_moon') return 1.0;
    const h = this.save.worldTimeHours;
    if (h >= 19.6 || h < 5.0) return 1.0;
    if (h >= 5.0 && h < 7.8) return THREE.MathUtils.lerp(1.0, 0.16, (h - 5.0) / 2.8);
    if (h >= 16.5 && h < 19.6) return THREE.MathUtils.lerp(0.16, 1.0, (h - 16.5) / 3.1);
    return 0.16;
  }

  private applyZoneAtmosphere(zone: ZoneId): void {
    const theme: Record<ZoneId, { bg: number; fog: number; hSky: number; hGnd: number; hInt: number; kCol: number; kInt: number }> = {
      overworld: { bg: 0x7ec9fb, fog: 0.0046, hSky: 0xe4f4ff, hGnd: 0x7a9254, hInt: 1.54, kCol: 0xfff6e0, kInt: 3.5 },
      dungeon_crystals: { bg: 0x16243b, fog: 0.014, hSky: 0x7dd3fc, hGnd: 0x1e293b, hInt: 1.05, kCol: 0xbae6fd, kInt: 2.0 },
      dungeon_underworld: { bg: 0x221333, fog: 0.015, hSky: 0xc084fc, hGnd: 0x2d243b, hInt: 0.98, kCol: 0xe9d5ff, kInt: 1.85 },
      dungeon_hell: { bg: 0x38150f, fog: 0.014, hSky: 0xfb923c, hGnd: 0x5c1912, hInt: 1.08, kCol: 0xfed7aa, kInt: 2.15 },
      dungeon_frost: { bg: 0x19384f, fog: 0.013, hSky: 0xa5f3fc, hGnd: 0x264b61, hInt: 1.12, kCol: 0xf0f9ff, kInt: 2.15 },
      dungeon_forest: { bg: 0x143320, fog: 0.014, hSky: 0x86efac, hGnd: 0x234229, hInt: 1.06, kCol: 0xbbf7d0, kInt: 2.0 },
      dungeon_biovault: { bg: 0x133338, fog: 0.014, hSky: 0x5eead4, hGnd: 0x1a383c, hInt: 1.04, kCol: 0xccfbf1, kInt: 1.98 },
      dungeon_tomb: { bg: 0x332614, fog: 0.013, hSky: 0xfcd34d, hGnd: 0x42321b, hInt: 1.06, kCol: 0xfef08a, kInt: 2.1 },
      dungeon_stormfall: { bg: 0x172b47, fog: 0.013, hSky: 0x7dd3fc, hGnd: 0x233654, hInt: 1.08, kCol: 0xe0f2fe, kInt: 2.15 },
      dungeon_void: { bg: 0x1d163b, fog: 0.014, hSky: 0xd8b4fe, hGnd: 0x2a214a, hInt: 1.05, kCol: 0xf3e8ff, kInt: 2.05 },
      dungeon_sanctuary: { bg: 0x2b2412, fog: 0.011, hSky: 0xfef08a, hGnd: 0x383018, hInt: 1.15, kCol: 0xfef9c3, kInt: 2.35 },
      arena: { bg: 0x29151d, fog: 0.011, hSky: 0xfda4af, hGnd: 0x381d27, hInt: 1.08, kCol: 0xffe4e6, kInt: 2.2 },
    };

    const cfg = theme[zone] ?? theme.overworld;
    this.scene.background = new THREE.Color(cfg.bg);
    const fogOn = this.save.settings?.graphicsDetail.fogAtmosphere ?? true;
    this.scene.fog = fogOn ? new THREE.FogExp2(cfg.bg, cfg.fog) : null;
    this.hemiLight.color.setHex(cfg.hSky);
    this.hemiLight.groundColor.setHex(cfg.hGnd);
    this.hemiLight.intensity = cfg.hInt;
    this.keyLight.color.setHex(cfg.kCol);
    this.keyLight.intensity = cfg.kInt;
    this.rimLight.color.setHex(0x60a5fa);
    this.rimLight.intensity = 0.55;
    this.renderer.toneMappingExposure = 1.14;
    this.keyLightOffsetX = 16;
    this.keyLightOffsetY = 28;
    this.keyLightOffsetZ = 14;

    if (zone === 'overworld') {
      this.applyDayNightLighting();
    }
  }

  private getDayPhaseInfo(h: number): { phase: HudSnapshot['dayPhase']; isNight: boolean } {
    if (h >= 5.5 && h < 8.5) return { phase: 'Morning', isNight: false };
    if (h >= 8.5 && h < 16.5) return { phase: 'Daytime', isNight: false };
    if (h >= 16.5 && h < 18.0) return { phase: 'Evening', isNight: false };
    if (h >= 18.0 && h < 19.5) return { phase: 'Sunset', isNight: false };
    return { phase: 'Night', isNight: true };
  }

  private applyDayNightLighting(): void {
    if (this.save.currentZone !== 'overworld') return;

    const h = ((this.save.worldTimeHours % 24) + 24) % 24;
    const isBm = this.save.worldEvents?.activeEvent?.id === 'blood_moon';
    const cured = Boolean(this.save.story.worldCured);

    if (
      Math.abs(h - this.lastLitHour) < 0.015 &&
      this.lastLitWeatherType === this.visualWeather &&
      Math.abs(this.lastLitWeatherInt - this.weatherIntensity) < 0.02 &&
      this.lastLitBloodMoon === isBm &&
      this.lastLitCured === cured
    ) {
      return;
    }
    this.lastLitHour = h;
    this.lastLitWeatherType = this.visualWeather;
    this.lastLitWeatherInt = this.weatherIntensity;
    this.lastLitBloodMoon = isBm;
    this.lastLitCured = cured;

    if (cured) {
      const fog = this.scene.fog as THREE.FogExp2 | null;
      _cSky.setHex(0x7ccbfa);
      _cKey.setHex(0xfff9e6);
      _cHemiSky.setHex(0xe8f6ff);
      _cHemiGround.setHex(0x799658);
      _cRim.setHex(0xfff1d0);
      let keyInt = 3.6;
      let hemiInt = 1.58;
      let rimInt = 0.78;
      let fogDens = 0.0044;
      let exposure = 1.38;
      this.keyLightOffsetX = 11;
      this.keyLightOffsetY = 36;
      this.keyLightOffsetZ = 12;

      if (this.weatherIntensity > 0.01 && this.visualWeather !== 'clear') {
        const wFactor = this.weatherIntensity;
        if (this.visualWeather === 'rain') {
          _cSky.lerp(_cRainDaySky, 0.55 * wFactor);
          _cKey.lerp(_cRainKey, 0.45 * wFactor);
          _cHemiSky.lerp(_cRainHemi, 0.4 * wFactor);
          keyInt *= 1 - 0.28 * wFactor;
          hemiInt *= 1 - 0.1 * wFactor;
          rimInt *= 1 - 0.15 * wFactor;
          fogDens += 0.006 * wFactor;
          exposure -= 0.06 * wFactor;
        } else {
          _cSky.lerp(_cSandSky, 0.65 * wFactor);
          _cKey.lerp(_cSandKey, 0.6 * wFactor);
          _cHemiSky.lerp(_cSandHemi, 0.55 * wFactor);
          keyInt *= 1 - 0.28 * wFactor;
          hemiInt *= 1 - 0.12 * wFactor;
          fogDens += 0.014 * wFactor;
          exposure -= 0.08 * wFactor;
        }
      }
      (this.scene.background as THREE.Color).copy(_cSky);
      if (fog) {
        fog.color.copy(_cSky);
        fog.density = fogDens;
      }
      this.hemiLight.color.copy(_cHemiSky);
      this.hemiLight.groundColor.copy(_cHemiGround);
      this.hemiLight.intensity = hemiInt;
      this.keyLight.color.copy(_cKey);
      this.keyLight.intensity = keyInt;
      this.rimLight.color.copy(_cRim);
      this.rimLight.intensity = rimInt;
      this.renderer.toneMappingExposure = exposure;
      return;
    }

    // Blood Moon Event Override (cleanly reverts when event ends!)
    if (isBm) {
      const bmSky = 0x3b0b16;
      (this.scene.background as THREE.Color).setHex(bmSky);
      const fog = this.scene.fog as THREE.FogExp2 | null;
      if (fog) {
        fog.color.setHex(bmSky);
        fog.density =
          0.0135 +
          (this.visualWeather === 'sandstorm'
            ? 0.012 * this.weatherIntensity
            : this.visualWeather === 'rain'
            ? 0.006 * this.weatherIntensity
            : 0);
      }
      this.hemiLight.color.setHex(0xdc2626);
      this.hemiLight.groundColor.setHex(0x280d14);
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.setHex(0xfca5a5);
      this.keyLight.intensity = 1.62;
      this.rimLight.color.setHex(0xef4444);
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.06;
      this.keyLightOffsetX = 14;
      this.keyLightOffsetY = 28;
      this.keyLightOffsetZ = 14;
      return;
    }

    // Continuous smooth keyframe interpolation for Overworld Day/Night cycle
    interface LightKeyframe {
      hour: number;
      sky: number;
      hemiSky: number;
      hemiGround: number;
      hemiInt: number;
      keyCol: number;
      keyInt: number;
      rimCol: number;
      rimInt: number;
      fogDens: number;
      exposure: number;
    }

    const nightFrame: LightKeyframe = {
      hour: 0,
      sky: 0x0a1322,
      hemiSky: 0x2d4870,
      hemiGround: 0x131b26,
      hemiInt: 0.56,
      keyCol: 0x8ab4f8,
      keyInt: 0.78,
      rimCol: 0x5b8ce6,
      rimInt: 0.52,
      fogDens: 0.0155,
      exposure: 1.04,
    };

    const keyframes: LightKeyframe[] = [
      nightFrame,
      { ...nightFrame, hour: 4.8 },
      {
        hour: 5.5,
        sky: 0x364a6e,
        hemiSky: 0x7c93b8,
        hemiGround: 0x2b362b,
        hemiInt: 0.88,
        keyCol: 0xffb478,
        keyInt: 1.55,
        rimCol: 0x93c5fd,
        rimInt: 0.62,
        fogDens: 0.011,
        exposure: 1.16,
      },
      {
        hour: 7.2,
        sky: 0x68b6f2,
        hemiSky: 0xd2ecff,
        hemiGround: 0x5d7644,
        hemiInt: 1.35,
        keyCol: 0xffe9bf,
        keyInt: 2.95,
        rimCol: 0xffe4b5,
        rimInt: 0.74,
        fogDens: 0.0062,
        exposure: 1.3,
      },
      {
        hour: 8.5,
        sky: 0x7ec9fb,
        hemiSky: 0xe4f4ff,
        hemiGround: 0x7a9254,
        hemiInt: 1.56,
        keyCol: 0xfff6e0,
        keyInt: 3.55,
        rimCol: 0xfff1d0,
        rimInt: 0.78,
        fogDens: 0.0046,
        exposure: 1.36,
      },
      {
        hour: 16.2,
        sky: 0x7ec9fb,
        hemiSky: 0xe4f4ff,
        hemiGround: 0x7a9254,
        hemiInt: 1.56,
        keyCol: 0xfff6e0,
        keyInt: 3.55,
        rimCol: 0xfff1d0,
        rimInt: 0.78,
        fogDens: 0.0046,
        exposure: 1.36,
      },
      {
        hour: 17.6,
        sky: 0xc28a72,
        hemiSky: 0xffe0c2,
        hemiGround: 0x6b563c,
        hemiInt: 1.24,
        keyCol: 0xffc875,
        keyInt: 2.65,
        rimCol: 0xffc088,
        rimInt: 0.68,
        fogDens: 0.0072,
        exposure: 1.28,
      },
      {
        hour: 18.7,
        sky: 0x7c485c,
        hemiSky: 0xfba67a,
        hemiGround: 0x422d2c,
        hemiInt: 0.92,
        keyCol: 0xfb853c,
        keyInt: 1.65,
        rimCol: 0xfb923c,
        rimInt: 0.58,
        fogDens: 0.0108,
        exposure: 1.15,
      },
      { ...nightFrame, hour: 19.7 },
      { ...nightFrame, hour: 24.0 },
    ];

    let kfA = keyframes[0];
    let kfB = keyframes[keyframes.length - 1];
    for (let i = 0; i < keyframes.length - 1; i++) {
      if (h >= keyframes[i].hour && h <= keyframes[i + 1].hour) {
        kfA = keyframes[i];
        kfB = keyframes[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, kfB.hour - kfA.hour);
    const t = THREE.MathUtils.smoothstep((h - kfA.hour) / span, 0, 1);

    _cSky.setHex(kfA.sky).lerp(_cLerpA.setHex(kfB.sky), t);
    _cHemiSky.setHex(kfA.hemiSky).lerp(_cLerpA.setHex(kfB.hemiSky), t);
    _cHemiGround.setHex(kfA.hemiGround).lerp(_cLerpA.setHex(kfB.hemiGround), t);
    _cKey.setHex(kfA.keyCol).lerp(_cLerpB.setHex(kfB.keyCol), t);
    _cRim.setHex(kfA.rimCol).lerp(_cLerpB.setHex(kfB.rimCol), t);
    let keyInt = THREE.MathUtils.lerp(kfA.keyInt, kfB.keyInt, t);
    let hemiInt = THREE.MathUtils.lerp(kfA.hemiInt, kfB.hemiInt, t);
    let rimInt = THREE.MathUtils.lerp(kfA.rimInt, kfB.rimInt, t);
    let fogDens = THREE.MathUtils.lerp(kfA.fogDens, kfB.fogDens, t);
    let exposure = THREE.MathUtils.lerp(kfA.exposure, kfB.exposure, t);

    // Smooth East -> Overhead -> West solar arc during daylight, calm moon arc at night
    if (h >= 5.5 && h <= 19.5) {
      const dayProgress = (h - 5.5) / 14.0;
      const sunAzimuth = THREE.MathUtils.lerp(-0.95, 0.95, dayProgress);
      const sunElev = Math.sin(dayProgress * Math.PI);
      this.keyLightOffsetX = Math.sin(sunAzimuth * 1.15) * 26;
      this.keyLightOffsetY = THREE.MathUtils.lerp(13, 38, sunElev);
      this.keyLightOffsetZ = THREE.MathUtils.lerp(18, 10, sunElev);
    } else {
      this.keyLightOffsetX = 14;
      this.keyLightOffsetY = 29;
      this.keyLightOffsetZ = 14;
    }

    const isNightNow = this.getDayPhaseInfo(h).isNight;
    if (this.weatherIntensity > 0.01 && this.visualWeather !== 'clear') {
      const wFactor = this.weatherIntensity;
      if (this.visualWeather === 'rain') {
        _cSky.lerp(isNightNow ? _cRainNightSky : _cRainDaySky, (isNightNow ? 0.35 : 0.52) * wFactor);
        _cKey.lerp(_cRainKey, 0.45 * wFactor);
        _cHemiSky.lerp(_cRainHemi, 0.42 * wFactor);
        keyInt *= 1 - 0.28 * wFactor;
        hemiInt *= 1 - 0.1 * wFactor;
        rimInt *= 1 - 0.15 * wFactor;
        fogDens += (isNightNow ? 0.005 : 0.0065) * wFactor;
        exposure -= (isNightNow ? 0.02 : 0.06) * wFactor;
      } else if (this.visualWeather === 'sandstorm') {
        _cSky.lerp(_cSandSky, 0.65 * wFactor);
        _cKey.lerp(_cSandKey, 0.6 * wFactor);
        _cHemiSky.lerp(_cSandHemi, 0.55 * wFactor);
        keyInt *= 1 - 0.3 * wFactor;
        hemiInt *= 1 - 0.14 * wFactor;
        fogDens += 0.014 * wFactor;
        exposure -= 0.08 * wFactor;
      }
    }

    (this.scene.background as THREE.Color).copy(_cSky);
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.copy(_cSky);
      fog.density = fogDens;
    }
    this.hemiLight.color.copy(_cHemiSky);
    this.hemiLight.groundColor.copy(_cHemiGround);
    this.hemiLight.intensity = hemiInt;
    this.keyLight.color.copy(_cKey);
    this.keyLight.intensity = keyInt;
    this.rimLight.color.copy(_cRim);
    this.rimLight.intensity = rimInt;
    this.renderer.toneMappingExposure = exposure;
  }

  private syncTorchStates(): void {
    setHumanoidTorch(this.playerModel, this.save.torchOn);
    const darkArea = this.save.currentZone !== 'overworld' || this.getDayPhaseInfo(this.save.worldTimeHours).isNight;
    if (this.marcusModel) {
      const marcusCanHoldTorch = this.save.story.friendHealed || this.save.currentZone !== 'overworld';
      setHumanoidTorch(this.marcusModel, darkArea && marcusCanHoldTorch);
    }
    for (const a of this.allies) {
      if (a.isMarcus) {
        setHumanoidTorch(a.model, darkArea);
      }
    }
  }

  private syncAlliesInScene(): void {
    this.allies.forEach((a) => this.scene.remove(a.model.root));
    this.allies = [];

    this.save.allies.forEach((aState, i) => {
      if (!aState.hired) return;
      const model = createAllyModel(this.textures, aState.appearanceIndex, false);
      const ax = this.px + (i - 1) * 1.8;
      const az = this.pz + 2.2;
      model.root.position.set(ax, 0, az);
      this.scene.add(model.root);
      this.allies.push({
        id: aState.id,
        model,
        x: ax,
        z: az,
        yaw: 0,
        fireCooldown: 0,
        healCooldown: 4 + i * 2,
        isMarcus: false,
      });
    });

    // Healed Marcus accompanies you across Overworld, Dungeons & Arena with periodic healing pulses!
    if (this.save.story.friendHealed) {
      const mModel = createAllyModel(this.textures, 0, true);
      mModel.root.position.set(this.px + 2.2, 0, this.pz + 1.5);
      this.scene.add(mModel.root);
      this.allies.push({
        id: 'marcus',
        model: mModel,
        x: this.px + 2.2,
        z: this.pz + 1.5,
        yaw: 0,
        fireCooldown: 0,
        healCooldown: 5,
        isMarcus: true,
      });
    }
    this.syncTorchStates();
  }

  private syncPlayerGearVisuals(): void {
    if (this.playerWeaponMesh) {
      this.playerModel.weaponSocket.remove(this.playerWeaponMesh);
      this.playerWeaponMesh = null;
    }
    if (this.weaponDrawn) {
      this.playerWeaponMesh = createWeaponMesh(this.save.inventory.equippedWeapon);
      this.playerModel.weaponSocket.add(this.playerWeaponMesh);
    }
    applyArmourVisual(this.playerModel, this.save.inventory.equippedArmour);
  }

  private applyGraphicsSettings(): void {
    const s = this.save.settings ?? createDefaultGameSettings(this.save.graphics, this.save.touchControlsEnabled);
    const gd = s.graphicsDetail;

    const texAniso = gd.textureDetail === 'high' ? 8 : gd.textureDetail === 'medium' ? 4 : 1;
    this.textures.setAnisotropy(Math.min(texAniso, this.renderer.capabilities.getMaxAnisotropy()));

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.keyLight.castShadow = false;
      this.disposeBloomComposer();
      return;
    }

    const perfBatteryScale = s.performance.fpsMode === 'battery' ? 0.84 : 1.0;
    const isCoarseMobile = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const maxDpr = isCoarseMobile ? 1.45 : 1.75;
    const rawDpr = (window.devicePixelRatio || 1) * gd.resolutionScale * perfBatteryScale;
    this.renderer.setPixelRatio(THREE.MathUtils.clamp(rawDpr, 0.65, maxDpr));
    this.renderer.shadowMap.enabled = gd.shadows;
    this.keyLight.castShadow = gd.shadows;

    if (this.keyLight.shadow.mapSize.x !== gd.shadowResolution) {
      this.keyLight.shadow.mapSize.set(gd.shadowResolution, gd.shadowResolution);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }

    if (gd.bloom) {
      this.ensureBloomComposer();
    } else {
      this.disposeBloomComposer();
    }
  }

  private ensureBloomComposer(): void {
    if (this.composer || this.isSoftwareGl) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    let supportsHalfFloat = false;
    if (this.renderer.capabilities.isWebGL2) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      supportsHalfFloat = Boolean(
        gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'),
      );
    }
    const hdrTarget = supportsHalfFloat
      ? new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType })
      : undefined;
    this.composer = new EffectComposer(this.renderer, hdrTarget);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      0.22,
      0.35,
      0.92,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  private disposeBloomComposer(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    this.bloomPass = null;
  }

  // ---------------------------------------------------------------------------
  // SPAWNING, MILESTONE BOSSES & PROGRESSION
  // ---------------------------------------------------------------------------

  private getZoneMultiplier(zone: ZoneId): number {
    switch (zone) {
      case 'dungeon_crystals':
        return 3.8;
      case 'dungeon_underworld':
        return 6.4;
      case 'dungeon_hell':
        return 10.5;
      case 'dungeon_frost':
        return 16.0;
      case 'dungeon_forest':
        return 24.0;
      case 'dungeon_biovault':
        return 34.0;
      case 'dungeon_tomb':
        return 48.0;
      case 'dungeon_stormfall':
        return 65.0;
      case 'dungeon_void':
        return 88.0;
      case 'dungeon_sanctuary':
        return 120.0;
      case 'arena':
        return 1.15 + this.arenaWave * 0.45 + Math.min(3.5, this.save.playerLevel / 75);
      default: {
        const lv = this.save.playerLevel;
        return 1.0 + Math.min(2.2, lv / 85) + (lv > 100 ? Math.min(24, (lv - 100) / 36) : 0);
      }
    }
  }

  private spawnEnemyAt(x: number, z: number, category: EnemyCategory, zone: ZoneId, isRaider: boolean): void {
    const isDungeonBoss = category === 'boss' && zone.startsWith('dungeon_');
    const zombieSubtype: 'normal' | 'big' | 'fat' =
      category === 'giant'
        ? this.nextEnemyId % 2 === 0
          ? 'fat'
          : 'big'
        : category === 'normal' && Math.random() < 0.14
        ? 'fat'
        : 'normal';

    const model = isDungeonBoss
      ? createDungeonBossModel(this.textures, zone)
      : createZombieModel(this.textures, category, zone, undefined, zombieSubtype);
    updateHumanoidEyeGlow(model, this.getEnemyEyeGlowFactor(), this.timer.getElapsed());
    model.root.position.set(x, 0, z);
    this.scene.add(model.root);

    const isNight = zone === 'overworld' && this.getDayPhaseInfo(this.save.worldTimeHours).isNight;
    const isOverworldDay = zone === 'overworld' && !isNight;
    const nightHpMult = isNight ? 1.45 : 1.0;
    const nightDmgMult = isNight ? 1.3 : isOverworldDay ? 0.85 : 1.0;
    const overworldLvSpeed =
      zone === 'overworld' && this.save.playerLevel > 100
        ? Math.min(1.38, 1 + (this.save.playerLevel - 100) / 800)
        : 1.0;
    const nightSpdMult = (isNight ? 1.2 : isOverworldDay ? 0.88 : 1.0) * overworldLvSpeed;
    const nightmare = Boolean(this.save.nightmareMode && zone.startsWith('dungeon_'));
    const nmHpMult = nightmare ? 2.2 : 1.0;
    const nmDmgMult = nightmare ? 1.65 : 1.0;

    const zoneMult = this.getZoneMultiplier(zone);
    const baseHp =
      category === 'boss'
        ? 760
        : category === 'giant'
        ? zombieSubtype === 'fat'
          ? 275
          : 240
        : category === 'intelligent'
        ? 98
        : zombieSubtype === 'fat'
        ? 95
        : 65;
    const hp = Math.round(baseHp * zoneMult * nightHpMult * nmHpMult);

    const dungeonNum = DUNGEONS.find((d) => d.id === zone)?.number ?? 0;
    const dmg = Math.round(
      (category === 'boss' ? 32 : category === 'giant' ? 22 : category === 'intelligent' ? 14 : 9) *
        (1 + dungeonNum * 0.36 + (zone === 'overworld' && this.save.playerLevel > 100 ? (this.save.playerLevel - 100) / 140 : 0)) *
        nightDmgMult *
        nmDmgMult,
    );

    const speed =
      (category === 'intelligent'
        ? 4.6
        : category === 'boss'
        ? 3.9
        : zombieSubtype === 'fat'
        ? 2.55
        : category === 'giant'
        ? 2.95
        : 3.2) * nightSpdMult;

    const dungeonDef = DUNGEONS.find((d) => d.id === zone);
    const bossName = dungeonDef?.bossName ?? 'Apex Alpha';

    let telegraphRing: THREE.Mesh | undefined;
    if (category === 'boss' || category === 'giant') {
      const ringGeo = new THREE.RingGeometry(2.6, 3.2, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      });
      telegraphRing = new THREE.Mesh(ringGeo, ringMat);
      telegraphRing.rotation.x = -Math.PI / 2;
      telegraphRing.position.set(x, 0.05, z);
      telegraphRing.visible = false;
      this.scene.add(telegraphRing);
    }

    const baseName =
      category === 'boss'
        ? bossName
        : zombieSubtype === 'fat'
        ? isNight
          ? 'Bloated Night Hulk'
          : 'Big Fat Zombie'
        : category === 'giant'
        ? isNight
          ? 'Nightmare Giant'
          : 'Big Zombie'
        : category === 'intelligent'
        ? isNight
          ? 'Night Stalker'
          : 'Stalker Infected'
        : isNight
        ? 'Feral Night Walker'
        : 'Infected Walker';

    this.enemies.push({
      id: this.nextEnemyId++,
      category,
      name: nightmare && category === 'boss' ? `Nightmare ${baseName}` : baseName,
      model,
      x,
      y: 0,
      z,
      yaw: Math.random() * Math.PI * 2,
      hp,
      maxHp: hp,
      speed,
      damage: dmg,
      defense: category === 'boss' ? Math.min(0.45, dungeonNum * 0.04) : 0,
      attackRange: category === 'boss' ? 3.2 : category === 'giant' ? 2.4 : 1.7,
      attackCooldown: 0,
      windupTimer: 0,
      windupKind: 'none',
      rangedCooldown: 2 + Math.random() * 2,
      isRaider,
      isNightSpawn: isNight,
      hitFlash: 0,
      telegraphRing,
      bossKind: isDungeonBoss ? zone : undefined,
      specialCooldown: isDungeonBoss ? 2.6 + Math.random() * 1.4 : undefined,
      specialPhaseTimer: 0,
      specialKind: 'none',
    });
  }

  private spawnMilestoneBoss(milestoneLevel: number): void {
    if (this.enemies.some((e) => e.milestoneLevel === milestoneLevel)) return;
    if (this.save.defeatedMilestoneBosses.includes(milestoneLevel)) return;

    const def = getMilestoneBossDef(milestoneLevel);
    this.milestoneSpawnedInSession.add(milestoneLevel);

    const ang = Math.random() * Math.PI * 2;
    const dist = 20;
    const maxR = (this.world?.walkRadius ?? 50) - 4;
    let bx = this.px + Math.cos(ang) * dist;
    let bz = this.pz + Math.sin(ang) * dist;
    const bLen = Math.hypot(bx, bz);
    if (bLen > maxR) {
      bx = (bx / bLen) * maxR;
      bz = (bz / bLen) * maxR;
    }

    const milestoneEyePalette = [0xff2626, 0x39ff14, 0xffaa00, 0x00d8ff];
    const milestoneEyeHex = milestoneEyePalette[Math.floor(milestoneLevel / 25) % 4];
    const model = createZombieModel(this.textures, 'boss', this.save.currentZone, milestoneEyeHex);
    updateHumanoidEyeGlow(model, this.getEnemyEyeGlowFactor(), this.timer.getElapsed());
    model.root.position.set(bx, 0, bz);
    this.scene.add(model.root);

    const ringGeo = new THREE.RingGeometry(2.8, 3.5, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: def.accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const telegraphRing = new THREE.Mesh(ringGeo, ringMat);
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.set(bx, 0.05, bz);
    telegraphRing.visible = false;
    this.scene.add(telegraphRing);

    const newBossId = this.nextEnemyId++;
    this.warnedBossIds.add(newBossId);
    this.enemies.push({
      id: newBossId,
      category: 'boss',
      name: def.name,
      model,
      x: bx,
      y: 0,
      z: bz,
      yaw: Math.atan2(this.px - bx, this.pz - bz),
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed,
      damage: def.damage,
      defense: def.defense,
      attackRange: 3.3,
      attackCooldown: 0.5,
      windupTimer: 0,
      windupKind: 'none',
      rangedCooldown: 2.5,
      isRaider: true, // Actively pursues player!
      isNightSpawn: false,
      milestoneLevel,
      hitFlash: 0,
      telegraphRing,
    });

    const accentHex = `#${def.accentColor.toString(16).padStart(6, '0')}`;
    this.bossWarning = {
      milestoneLevel,
      bossName: def.name,
      tierLabel: def.tierLabel,
      headline: `Milestone Boss Threat`,
      message: `${def.name} has entered the hunt! Watch for ground slams and ranged volleys.`,
      accentHex,
      distanceMeters: Math.round(Math.hypot(this.px - bx, this.pz - bz)),
      isZoneApproach: false,
    };
    this.bossWarningTimer = 6.0;
    audioEngine.playBossWarning();
    audioEngine.setSceneMood(this.save.currentZone, true, this.save.story.worldCured);
    this.notify(`LV ${milestoneLevel} BOSS ENCOUNTER: ${def.name}!`, 'red');
    this.emitHud();
  }

  private spawnEarlyMiniBoss(): void {
    if (this.save.earlyMiniBossDefeated) return;
    if (this.enemies.some((e) => e.isEarlyMiniBoss)) return;

    const bx = 26;
    const bz = 8;
    const model = createEarlyMiniBossModel(this.textures);
    updateHumanoidEyeGlow(model, this.getEnemyEyeGlowFactor(), this.timer.getElapsed());
    model.root.position.set(bx, 0, bz);
    this.scene.add(model.root);

    const ringGeo = new THREE.RingGeometry(2.2, 2.8, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    const telegraphRing = new THREE.Mesh(ringGeo, ringMat);
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.set(bx, 0.05, bz);
    telegraphRing.visible = false;
    this.scene.add(telegraphRing);

    this.enemies.push({
      id: this.nextEnemyId++,
      category: 'giant',
      name: 'The Scrapyard Enforcer',
      model,
      x: bx,
      y: 0,
      z: bz,
      yaw: Math.atan2(this.px - bx, this.pz - bz),
      hp: 420,
      maxHp: 420,
      speed: 3.35,
      damage: 16,
      defense: 0.08,
      attackRange: 2.6,
      attackCooldown: 0.6,
      windupTimer: 0,
      windupKind: 'none',
      rangedCooldown: 4.5,
      isRaider: false,
      isNightSpawn: false,
      isEarlyMiniBoss: true,
      hitFlash: 0,
      telegraphRing,
    });
  }

  private beginInteractiveTutorial(step = 0): void {
    this.tutorialActive = true;
    this.tutorialStep = THREE.MathUtils.clamp(step, 0, 5);
    this.save.tutorialStep = this.tutorialStep;
    this.tutorialMoveDist = 0;
    this.tutorialLastX = this.px;
    this.tutorialLastZ = this.pz;
    this.tutorialAimOrFireDone = false;

    if (this.tutorialStep === 2) {
      this.spawnTutorialZombie();
    }
    if (this.tutorialStep === 4) {
      this.ensureTutorialUpgradeStarterFunds();
    }
  }

  private ensureTutorialUpgradeStarterFunds(): void {
    if (this.save.coins < 65) this.save.coins = 65;
    if (this.save.inventory.resources.scrap < 5) this.save.inventory.resources.scrap = 5;
    if (this.save.inventory.resources.wood < 6) this.save.inventory.resources.wood = 6;
  }

  private spawnTutorialZombie(): void {
    if (this.save.currentZone !== 'overworld') return;
    if (this.enemies.some((e) => e.isTutorialEnemy)) return;
    const tx = 13.5;
    const tz = 13.5;
    const model = createZombieModel(this.textures, 'normal', 'overworld');
    updateHumanoidEyeGlow(model, this.getEnemyEyeGlowFactor(), this.timer.getElapsed());
    model.root.position.set(tx, 0, tz);
    this.scene.add(model.root);
    this.enemies.push({
      id: this.nextEnemyId++,
      category: 'normal',
      name: 'Roaming Infected',
      model,
      x: tx,
      y: 0,
      z: tz,
      yaw: Math.atan2(this.px - tx, this.pz - tz),
      hp: 55,
      maxHp: 55,
      speed: 2.6,
      damage: 5,
      defense: 0,
      attackRange: 1.7,
      attackCooldown: 0.6,
      windupTimer: 0,
      windupKind: 'none',
      rangedCooldown: 99,
      isRaider: false,
      isNightSpawn: false,
      isTutorialEnemy: true,
      hitFlash: 0,
    });
  }

  private advanceTutorialStep(nextStep: number): void {
    if (!this.tutorialActive) return;
    if (nextStep >= 6) {
      this.tutorialActive = false;
      this.tutorialStep = 6;
      this.save.tutorialCompleted = true;
      this.save.tutorialStep = 6;
      this.save.coins += 120;
      this.grantXp(180);
      audioEngine.playLevelUp();
      this.notify('Tutorial Complete! +120 Coins & +180 XP bonus!', 'emerald');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    this.tutorialStep = nextStep;
    this.save.tutorialStep = nextStep;
    if (nextStep === 2) {
      this.spawnTutorialZombie();
    } else if (nextStep === 4) {
      this.ensureTutorialUpgradeStarterFunds();
    }
    audioEngine.playUiClick();
    saveGameSafe(this.save);
    this.emitHud();
  }

  private updateTutorialProgress(): void {
    if (!this.tutorialActive || this.introActive) return;
    if (this.tutorialStep === 0) {
      const moved = Math.hypot(this.px - this.tutorialLastX, this.pz - this.tutorialLastZ);
      this.tutorialLastX = this.px;
      this.tutorialLastZ = this.pz;
      this.tutorialMoveDist += moved;
      if (this.tutorialMoveDist >= 4.5) {
        this.advanceTutorialStep(1);
      }
    } else if (this.tutorialStep === 1 && this.tutorialAimOrFireDone) {
      this.advanceTutorialStep(2);
    }
  }

  private getTutorialHudState(): TutorialHudState | null {
    if (!this.tutorialActive || this.introActive || this.save.tutorialCompleted) return null;
    switch (this.tutorialStep) {
      case 0:
        return {
          active: true,
          step: 0,
          totalSteps: 6,
          title: 'Move Around Camp',
          instruction: 'Use the left joystick (or WASD) to explore around your shelter.',
          highlightControl: 'joystick',
        };
      case 1:
        return {
          active: true,
          step: 1,
          totalSteps: 6,
          title: 'Aim & Fire Weapon',
          instruction: 'Hold Aim or tap the Fire button to test your sidearm.',
          highlightControl: 'fire',
        };
      case 2:
        return {
          active: true,
          step: 2,
          totalSteps: 6,
          title: 'Eliminate Nearby Infected',
          instruction: 'Follow the marker outside the south gate and defeat the Roaming Infected.',
          highlightControl: 'fire',
          targetWorld: (() => {
            const tz = this.enemies.find((e) => e.isTutorialEnemy);
            return tz ? { x: tz.x, z: tz.z } : { x: 13.5, z: 13.5 };
          })(),
        };
      case 3:
        return {
          active: true,
          step: 3,
          totalSteps: 6,
          title: 'Open the Armory Shop',
          instruction: 'Walk to the Shop Computer inside the shelter and press Interact.',
          highlightControl: 'interact',
          targetWorld: { x: 6.4, z: 0.6 },
        };
      case 4:
        return {
          active: true,
          step: 4,
          totalSteps: 6,
          title: 'Upgrade a Base Module',
          instruction: 'Approach the Base Workbench inside the house and upgrade any module.',
          highlightControl: 'interact',
          targetWorld: { x: -0.6, z: -7.2 },
        };
      case 5:
        return {
          active: true,
          step: 5,
          totalSteps: 6,
          title: 'Inspect the Dungeon Gate',
          instruction: 'Follow the north road to the Dungeon Rift Portal and open the Dungeons menu.',
          highlightControl: 'interact',
          targetWorld: { x: 0, z: 26 },
        };
      default:
        return null;
    }
  }

  private grantXp(rawAmount: number): void {
    const shelterBonus = 1 + this.save.baseUpgrades.shelter * 0.15;
    const petCtx = this.getEquippedPetContext();
    const petXpBoost =
      petCtx.def?.xpBonusPct && petCtx.owned && !petCtx.owned.resting
        ? 1 + (petCtx.def.xpBonusPct / 100) * petCtx.bonuses.careMultiplier
        : 1;
    const gain = Math.round(rawAmount * shelterBonus * petXpBoost);
    this.save.playerXp += gain;

    if (petCtx.owned && petCtx.def) {
      this.grantEquippedPetXp(Math.max(4, Math.round(gain * 0.32)));
    }

    let leveledUp = false;
    let newlyCrossedMilestone = 0;

    while (this.save.playerXp >= getXpRequiredForLevel(this.save.playerLevel)) {
      this.save.playerXp -= getXpRequiredForLevel(this.save.playerLevel);
      this.save.playerLevel += 1;
      leveledUp = true;

      if (this.save.playerLevel % 25 === 0 && !this.save.defeatedMilestoneBosses.includes(this.save.playerLevel)) {
        newlyCrossedMilestone = this.save.playerLevel;
      }

      if (this.save.playerLevel >= 250 && !this.save.inventory.ownedWeapons.includes('pickaxe')) {
        this.save.inventory.ownedWeapons.push('pickaxe');
        this.notify('LEVEL 250 REACHED! Pickaxe & Dungeon 1 unlocked!', 'blue');
      } else {
        const unlockedDungeon = DUNGEONS.find((d) => d.requiredLevel === this.save.playerLevel);
        if (unlockedDungeon) {
          this.notify(`LEVEL ${this.save.playerLevel} REACHED! ${unlockedDungeon.name} unlocked!`, 'emerald');
        }
      }
    }

    if (leveledUp) {
      this.recalculatePlayerMaxHp(true);
      this.advanceQuestObjective('reach_level', this.save.playerLevel, undefined, true);
      this.playerModel.victoryTimer = 0.8;
      this.spawnBurst(this.px, 1.4, this.pz, 0xfbbf24, 16);
      audioEngine.playLevelUp();

      if (newlyCrossedMilestone > 0 && !this.save.story.worldCured) {
        this.spawnMilestoneBoss(newlyCrossedMilestone);
      }
    }
  }

  private advanceQuestObjective(
    type: string,
    amount: number,
    resourceKey?: ResourceKey,
    isAbsolute = false,
    zoneId?: ZoneId,
  ): void {
    for (const qDef of QUESTS) {
      if (qDef.objective.type !== type) continue;
      if (resourceKey && qDef.objective.resourceKey !== resourceKey) continue;
      if (zoneId && qDef.objective.zoneId && qDef.objective.zoneId !== zoneId) continue;

      const qState = this.save.quests.find((s) => s.id === qDef.id);
      if (!qState || qState.completed) continue;

      if (qDef.unlockAfterQuestId) {
        const prereq = this.save.quests.find((s) => s.id === qDef.unlockAfterQuestId);
        if (!prereq || !prereq.completed) continue;
      }

      qState.progress = isAbsolute
        ? Math.min(qDef.objective.target, Math.max(qState.progress, amount))
        : Math.min(qDef.objective.target, qState.progress + amount);

      if (qState.progress >= qDef.objective.target && !qState.completed) {
        qState.completed = true;
        this.notify(`Mission Complete: ${qDef.title} (Claim in Quests!)`, 'emerald');
      }
    }
  }

  private openChest(node: InteractiveNode): void {
    node.consumed = true;
    if (node.chestLid) {
      node.chestLid.rotation.x = -1.15;
    }
    if (!this.save.openedChestIds.includes(node.id)) {
      this.save.openedChestIds.push(node.id);
    }

    const tier: ChestTier = node.chestTier || 'common';
    const coinMult = tier === 'legendary' ? 680 : tier === 'epic' ? 340 : tier === 'rare' ? 170 : 80;
    const xpMult = tier === 'legendary' ? 5200 : tier === 'epic' ? 2200 : tier === 'rare' ? 950 : 320;
    const ammoAmt = tier === 'legendary' ? 80 : tier === 'epic' ? 48 : tier === 'rare' ? 30 : 18;

    this.save.coins += coinMult;
    this.save.inventory.ammoReserve += ammoAmt;
    if (tier === 'rare' || tier === 'epic' || tier === 'legendary') {
      this.save.inventory.medkits += 1;
    }
    if (tier === 'epic' || tier === 'legendary') {
      this.save.inventory.resources.scrap += 4;
      this.save.inventory.resources.manaCrystals += tier === 'legendary' ? 3 : 1;
    }
    if (tier === 'legendary' && !this.save.inventory.ownedWeapons.includes('crystal_rifle') && this.save.playerLevel >= 250) {
      this.save.inventory.ownedWeapons.push('crystal_rifle');
      this.save.inventory.weaponMag.crystal_rifle = WEAPONS.crystal_rifle.magSize;
      this.notify('LEGENDARY CHEST! Found Mana-Core Pulse Rifle!', 'amber');
    } else {
      this.notify(`${tier.toUpperCase()} CHEST: +${coinMult} Coins, +${ammoAmt} Ammo`, 'amber');
    }

    this.grantXp(xpMult);
    this.spawnBurst(node.x, 1.0, node.z, 0xfbbf24, 20);
    audioEngine.playChestOpen();
    saveGameSafe(this.save);
    this.emitHud();
  }

  // ---------------------------------------------------------------------------
  // SIMULATION LOOP (THREE.Timer)
  // ---------------------------------------------------------------------------

  private startLoop(): void {
    const tick = (timestamp?: number) => {
      if (this.disposed) return;
      this.timer.update(timestamp);
      const rawDt = this.timer.getDelta();

      const fpsLimit = this.save.settings?.performance.fpsLimit ?? 0;
      if (!this.isSoftwareGl && fpsLimit > 0 && fpsLimit < 55 && this.screen === 'playing') {
        const minStep = 1 / fpsLimit;
        this.fpsAccumulator += rawDt;
        if (this.fpsAccumulator < minStep) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
        const effectiveDt = Math.min(this.fpsAccumulator, 0.05);
        this.fpsAccumulator %= minStep;
        if (effectiveDt > 0.001) {
          this.fpsSamples = THREE.MathUtils.lerp(this.fpsSamples, 1 / Math.max(effectiveDt, 0.004), 0.12);
        }
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= effectiveDt;
        } else {
          this.updateSimulation(effectiveDt);
        }
      } else {
        const dt = Math.min(rawDt, 0.05);
        if (dt > 0.001) {
          this.fpsSamples = THREE.MathUtils.lerp(this.fpsSamples, 1 / Math.max(rawDt, 0.004), 0.1);
        }

        if (this.screen === 'title') {
          this.updateTitleCamera(dt);
        } else if (this.screen === 'playing') {
          if (this.hitstopTimer > 0) {
            this.hitstopTimer -= dt;
          } else {
            this.updateSimulation(dt);
          }
        } else if (this.screen === 'dead') {
          animateHumanoid(this.playerModel, dt, 0, true, false, this.weaponDrawn, false, 0, undefined, 0, false, true);
        } else if (this.screen === 'ending') {
          this.updateEndingShowcase(dt);
        }
      }

      if (this.composer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateTitleCamera(dt: number): void {
    this.titleOrbitAngle += dt * 0.16;
    const r = 18;
    this.camera.position.set(Math.sin(this.titleOrbitAngle) * r, 11.5, Math.cos(this.titleOrbitAngle) * r);
    this.camera.lookAt(0, 1.2, 0);
    this.keyLight.position.set(
      this.px + this.keyLightOffsetX,
      this.keyLightOffsetY,
      this.pz + this.keyLightOffsetZ,
    );
    this.keyLight.target.position.set(this.px, 0, this.pz);
    const eyeGlow = this.getEnemyEyeGlowFactor();
    const elapsed = this.timer.getElapsed();
    for (const e of this.enemies) {
      updateHumanoidEyeGlow(e.model, eyeGlow, elapsed);
    }
    animateHumanoid(this.playerModel, dt, 0, true, false, false, this.save.torchOn, 0);
    this.animateWorldProps(dt);
  }

  private updateEndingShowcase(dt: number): void {
    this.titleOrbitAngle += dt * 0.25;
    this.camera.position.set(
      this.px + Math.sin(this.titleOrbitAngle) * 14,
      10,
      this.pz + Math.cos(this.titleOrbitAngle) * 14,
    );
    this.camera.lookAt(this.px, 1.4, this.pz);
    animateHumanoid(this.playerModel, dt, 0, true, false, false, false, 0);
    this.updateParticles(dt);
  }

  private updateSimulation(dt: number): void {
    if (this.introActive) {
      this.introTime += dt;
      const lineIdx = this.introTime < 3.5 ? 0 : this.introTime < 7.0 ? 1 : this.introTime < 10.5 ? 2 : 3;
      this.introCaption = INTRO_LINES[lineIdx];
      if (lineIdx !== this.introLastLineIdx) {
        this.introLastLineIdx = lineIdx;
        void audioEngine.playIntroNarrationLine(lineIdx, INTRO_LINES[lineIdx]);
      }

      this.animateWorldProps(dt);
      this.weatherParticles.update(dt, this.px, this.pz, this.save.currentZone === 'overworld', this.visualWeather, this.weatherIntensity);
      animateHumanoid(this.playerModel, dt, 0, true, false, false, this.save.torchOn, 0);
      this.updateCamera(dt);

      if (this.introTime >= 13.5) {
        this.introActive = false;
        this.introLastLineIdx = -1;
        this.save.introCompleted = true;
        this.camPos.set(this.px + 5, 14.2, this.pz + 13.5);
        if (!this.save.tutorialCompleted && this.save.settings?.gameplay.tutorialGuidance !== false) {
          this.beginInteractiveTutorial(0);
        } else {
          this.notify('Survival campaign ready. Explore and stay alive!', 'amber');
        }
        saveGameSafe(this.save);
        this.emitHud();
        return;
      }

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.adrenalineTimer > 0) {
      this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
    }
    if (this.weaponOverdriveTimer > 0) {
      this.weaponOverdriveTimer = Math.max(0, this.weaponOverdriveTimer - dt);
    }
    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer = Math.max(0, this.muzzleLightTimer - dt);
      this.muzzleLight.intensity = (this.muzzleLightTimer / 0.08) * 5.0;
    }

    // Gentle mobile adaptive DPR + bloom scaling if hardware WebGL drops below 26 fps sustainably
    const gd = this.cachedSettings.graphicsDetail;
    const autoPerf = this.cachedSettings.performance.fpsMode === 'battery' || this.save.graphics === 'high' || this.save.graphics === 'ultra';
    if (!this.isSoftwareGl && !this.dynamicDprDownshifted && autoPerf && (gd.resolutionScale > 1.0 || this.composer)) {
      if (this.fpsSamples < 26) {
        this.lowFpsTimer += dt;
        if (this.lowFpsTimer >= 3.0) {
          this.dynamicDprDownshifted = true;
          this.renderer.setPixelRatio(Math.min(1.15, window.devicePixelRatio || 1));
          this.disposeBloomComposer();
        }
      } else {
        this.lowFpsTimer = Math.max(0, this.lowFpsTimer - dt * 0.5);
      }
    }

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.bikeRamCooldown > 0) this.bikeRamCooldown = Math.max(0, this.bikeRamCooldown - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboTimer = 0;
      }
    }
    if (!this.gardenReady && this.gardenRegrowTimer > 0) {
      this.gardenRegrowTimer -= dt;
      if (this.gardenRegrowTimer <= 0) {
        this.gardenReady = true;
        this.gardenRegrowTimer = 0;
        if (this.save.currentZone === 'overworld') {
          this.notify('Herbs & Wood have regrown in your Base Garden!', 'emerald');
        }
      }
    }

    let simDt = dt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      simDt = dt * THREE.MathUtils.lerp(1.0, 0.35, this.slowMoTimer / 0.85);
    }

    this.updateWeather(dt);
    this.updateDayNightCycle(dt);
    this.updateWorldEvents(dt);
    this.animateWorldProps(simDt);
    this.updatePlayer(simDt);
    this.updateThrownGadgets(simDt);
    this.updateBaseTraps(simDt);
    this.updateRoadsideEncounters(simDt);
    this.updateSandstormBurrowers(simDt);
    this.updateArenaWaves(simDt);
    this.updateEnemies(simDt);
    this.updateEnemySpecialHazards(simDt);
    this.updateDyingEnemies(simDt);
    this.updateAllies(simDt);
    this.updatePetCompanion(simDt);
    this.updateTurret(simDt);
    this.updateProjectiles(simDt);
    this.updateDrops(simDt);
    this.updateCashDrops(simDt);
    this.updateParticles(simDt);
    this.updateDamagePopups(simDt);
    this.updateSpawnersAndRaids(simDt);
    this.updateBasePassiveRecovery(simDt);
    this.updateTutorialProgress();
    this.updateCamera(dt);

    this.updateMilestoneZoneProximity();

    this.ambientEvalTimer -= dt;
    if (this.ambientEvalTimer <= 0) {
      this.ambientEvalTimer = 0.2;
      const { isNight: ambNight } = this.getDayPhaseInfo(this.save.worldTimeHours);
      const effectiveNight = this.save.currentZone === 'overworld' ? ambNight : true;
      const ambMix = evaluateLocalizedAmbience(
        this.save.currentZone,
        this.px,
        this.pz,
        this.save.weather?.current ?? 'clear',
        effectiveNight,
        this.save.worldEvents?.activeEvent?.id ?? null,
      );
      this.ambientZoneLabel = ambMix.label;
      audioEngine.setLocalizedAmbience(ambMix, effectiveNight);
    }

    if (this.notifTimer > 0) {
      this.notifTimer -= dt;
      if (this.notifTimer <= 0) this.notification = null;
    }
    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer -= dt;
      if (this.bossWarningTimer <= 0) this.bossWarning = null;
    }
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.eventBanner = null;
    }

    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 12) {
      this.autoSaveTimer = 0;
      saveGameSafe(this.save);
    }

    const emitInterval = this.damagePopups.length > 0 ? 0.055 : 0.1;
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= emitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateDayNightCycle(dt: number): void {
    const prevH = this.save.worldTimeHours;
    // 24 in-game hours per 240 real seconds (4 minutes full cycle) continuously across all zones
    const nextH = (prevH + (24 / 240) * dt) % 24;
    this.save.worldTimeHours = nextH;

    if (this.save.currentZone !== 'overworld') {
      return;
    }

    if (!this.save.story.worldCured) {
      if (prevH < 16.5 && nextH >= 16.5) {
        this.notify('Evening falls — dusk approaches.', 'amber');
      } else if (prevH < 18.0 && nextH >= 18.0) {
        this.notify('Sunset approaching. Prepare your torch!', 'amber');
      } else if (prevH < 19.5 && nextH >= 19.5) {
        this.notify('Night has begun! Enemies are faster & tougher — light your Torch!', 'red');
        this.syncTorchStates();
      } else if (prevH < 5.5 && nextH >= 5.5) {
        this.notify('Morning has arrived. Daylight returns to the valley.', 'emerald');
        this.syncTorchStates();
      }
    }

    this.applyDayNightLighting();
  }

  private updateMilestoneZoneProximity(): void {
    if (this.save.story.worldCured) return;

    // 1. Check approach toward an active spawned 25-milestone boss
    const activeMilestoneBoss = this.enemies.find((e) => e.milestoneLevel);
    if (activeMilestoneBoss && activeMilestoneBoss.milestoneLevel) {
      const d = Math.hypot(this.px - activeMilestoneBoss.x, this.pz - activeMilestoneBoss.z);
      if (d <= 24 && !this.warnedBossIds.has(activeMilestoneBoss.id)) {
        this.warnedBossIds.add(activeMilestoneBoss.id);
        const def = getMilestoneBossDef(activeMilestoneBoss.milestoneLevel);
        this.bossWarning = {
          milestoneLevel: activeMilestoneBoss.milestoneLevel,
          bossName: def.name,
          tierLabel: def.tierLabel,
          headline: 'Boss Proximity Alert',
          message: `You are closing in on ${def.name}. Prepare heavy firepower!`,
          accentHex: `#${def.accentColor.toString(16).padStart(6, '0')}`,
          distanceMeters: Math.round(d),
          isZoneApproach: true,
        };
        this.bossWarningTimer = 5.5;
        audioEngine.playBossWarning();
      } else if (this.bossWarning && !this.bossWarning.isZoneApproach) {
        this.bossWarning.distanceMeters = Math.round(d);
      }
    }

    // 2. Check approach toward the physical Level 25-Milestone Challenger Zone in Overworld
    const mz = this.world?.milestoneZoneCenter;
    if (this.save.currentZone === 'overworld' && mz) {
      const dist = Math.hypot(this.px - mz.x, this.pz - mz.z);
      if (dist <= mz.radius && !this.wasNearMilestoneZone) {
        this.wasNearMilestoneZone = true;
        const reachedMilestone =
          this.save.playerLevel >= 25
            ? Math.floor(this.save.playerLevel / 25) * 25
            : 25;
        const undefeatedReached =
          this.save.playerLevel >= 25 &&
          !this.save.defeatedMilestoneBosses.includes(reachedMilestone);
        const targetMilestone = undefeatedReached
          ? reachedMilestone
          : Math.max(25, (Math.floor(this.save.playerLevel / 25) + 1) * 25);

        const def = getMilestoneBossDef(targetMilestone);
        const accentHex = `#${def.accentColor.toString(16).padStart(6, '0')}`;

        if (undefeatedReached && !this.milestoneSpawnedInSession.has(reachedMilestone)) {
          this.spawnMilestoneBoss(reachedMilestone);
        } else {
          this.bossWarning = {
            milestoneLevel: targetMilestone,
            bossName: def.name,
            tierLabel: def.tierLabel,
            headline: undefeatedReached
              ? `Milestone Zone Alert`
              : `Approaching Level ${targetMilestone} Milestone Zone`,
            message:
              this.save.playerLevel < targetMilestone
                ? `High-threat Challenger Arena ahead. ${def.name} awakens once you reach Level ${targetMilestone}.`
                : `${def.name} haunts this Milestone Zone. Stay sharp, Survivor.`,
            accentHex,
            distanceMeters: Math.round(dist),
            isZoneApproach: true,
          };
          this.bossWarningTimer = 6.0;
          audioEngine.playBossWarning();
          this.emitHud();
        }
      } else if (dist > mz.radius + 4) {
        this.wasNearMilestoneZone = false;
      } else if (this.bossWarning?.isZoneApproach && dist <= mz.radius + 2) {
        this.bossWarning.distanceMeters = Math.max(0, Math.round(dist));
      }
    }
  }

  private animateWorldProps(dt: number): void {
    if (!this.world) return;
    const t = this.timer.getElapsed();
    for (const item of this.world.animatedMeshes) {
      if (item.axis === 'y') {
        item.mesh.rotation.y += item.speed * dt;
      } else {
        item.mesh.position.y = item.baseY + Math.sin(t * item.speed) * 0.09;
      }
    }
    for (const node of this.world.interactives) {
      if (node.consumed && node.respawnTimer > 0) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.consumed = false;
          node.mesh.visible = true;
        }
      }
    }
    // Torch flame flicker scaled by Tactical Torch Lens level
    if (this.playerModel.torchLight && this.save.torchOn) {
      const torchMult = 1 + this.save.equipment.torchLevel * 0.35;
      this.playerModel.torchLight.distance = 13 + this.save.equipment.torchLevel * 3.5;
      this.playerModel.torchLight.intensity = (4.6 + Math.sin(t * 14) * 0.45) * torchMult;
    }
    // World Event Props & Drifting Toxic Clouds / Smoke
    if (this.eventScene) {
      for (const item of this.eventScene.animatedMeshes) {
        if (item.axis === 'y') {
          item.mesh.rotation.y += item.speed * dt;
        } else {
          item.mesh.position.y = item.baseY + Math.sin(t * item.speed) * 0.1;
        }
      }
      for (const cloud of this.eventScene.toxicCloudSprites) {
        cloud.sprite.position.x = cloud.baseX + Math.cos(t * 0.55 + cloud.phase) * cloud.orbitR;
        cloud.sprite.position.z = cloud.baseZ + Math.sin(t * 0.45 + cloud.phase) * cloud.orbitR;
      }
      if (this.eventScene.moonMesh) {
        this.eventScene.moonMesh.position.x = this.px - 28;
        this.eventScene.moonMesh.position.z = this.pz - 56;
        this.eventScene.moonMesh.lookAt(this.camera.position);
      }
    }
    if (this.marcusModel) {
      animateHumanoid(this.marcusModel, dt, 0, true, false, false, false, 0, undefined, 0, true);
    }
  }

  private updatePlayer(dt: number): void {
    let moveX = this.joyX;
    let moveZ = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    if (this.playerRootTimer > 0) {
      this.playerRootTimer = Math.max(0, this.playerRootTimer - dt);
      moveX = 0;
      moveZ = 0;
      if (this.playerRootMesh) {
        this.playerRootMesh.position.set(this.px, 0, this.pz);
        this.playerRootMesh.rotation.y += dt * 0.45;
      }
      if (this.playerRootTimer <= 0 && this.playerRootMesh) {
        this.scene.remove(this.playerRootMesh);
        this.playerRootMesh = null;
      }
    }

    const inputLen = Math.hypot(moveX, moveZ);
    if (inputLen > 1) {
      moveX /= inputLen;
      moveZ /= inputLen;
    }

    // Rotate directional input by camera Y-orbit yaw so W / Joystick-Up always moves forward relative to view
    const cosCam = Math.cos(this.camYaw);
    const sinCam = Math.sin(this.camYaw);
    const worldMoveX = moveX * cosCam + moveZ * sinCam;
    const worldMoveZ = -moveX * sinCam + moveZ * cosCam;

    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) && inputLen > 0.15;
    const isAiming = this.mouseAim || this.touchAim || this.keys.has('KeyK');
    const isSprinting = wantsSprint && !isAiming && this.stamina > 5;

    const bootsRegen = 1 + this.save.equipment.bootsLevel * 0.2;
    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * bootsRegen * dt);
    }

    const bootsSpeed = 1 + this.save.equipment.bootsLevel * 0.07;
    const adrenalineSpeed = this.adrenalineTimer > 0 ? 1.3 : 1.0;
    const isDashing = this.dashTimer > 0 && !this.isMountedBike;

    let stepMoveX = worldMoveX;
    let stepMoveZ = worldMoveZ;
    let moveSpeed = (isAiming ? 4.4 : isSprinting ? 9.4 : 6.2) * bootsSpeed * adrenalineSpeed;

    if (isDashing) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      stepMoveX = this.dashDirX;
      stepMoveZ = this.dashDirZ;
      moveSpeed = 19.5;
    } else if (this.playerRootTimer > 0) {
      stepMoveX = 0;
      stepMoveZ = 0;
      moveSpeed = 0;
    } else if (this.isMountedBike) {
      moveSpeed = 17.5;
    }

    const prevX = this.px;
    const prevZ = this.pz;

    this.px += stepMoveX * moveSpeed * dt;
    this.pz += stepMoveZ * moveSpeed * dt;

    if (!this.isGrounded) {
      this.pvy -= 21 * dt;
      this.py += this.pvy * dt;
      if (this.py <= 0) {
        this.py = 0;
        this.pvy = 0;
        this.isGrounded = true;
      }
    }

    this.resolveCollisions();

    // Actual horizontal displacement speed (prevents sliding against walls/idle!)
    const actualSpeed = dt > 0.0001 ? Math.hypot(this.px - prevX, this.pz - prevZ) / dt : 0;

    if (this.isMountedBike) {
      this.bikeWorldX = this.px;
      this.bikeWorldZ = this.pz;
      if (actualSpeed > 0.4) {
        this.save.bikeFuel = Math.max(0, (this.save.bikeFuel ?? 0) - 2.6 * dt);
        this.bikeRevTimer -= dt;
        if (this.bikeRevTimer <= 0) {
          this.bikeRevTimer = 1.65;
          audioEngine.playBikeRev(Math.min(1, actualSpeed / 17.5));
        }
        if ((this.save.bikeFuel ?? 0) <= 0) {
          this.notify('Dirt Bike out of fuel! Refuel at the Gas Pump.', 'red');
          this.dismountBike();
        }
      }
      if (this.world?.bikeMesh) {
        const bm = this.world.bikeMesh;
        bm.group.position.set(this.px, 0, this.pz);
        bm.group.rotation.y = this.pyaw;
        bm.frontWheel.rotation.x += actualSpeed * dt * 1.45;
        bm.rearWheel.rotation.x += actualSpeed * dt * 1.45;
        const nightOrRain = this.getDayPhaseInfo(this.save.worldTimeHours).isNight || this.visualWeather === 'rain';
        bm.headlightBeam.visible = nightOrRain;
      }
      // Road knockback ramming
      if (actualSpeed > 8.0 && this.bikeRamCooldown <= 0) {
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const en = this.enemies[i];
          if (Math.hypot(en.x - this.px, en.z - this.pz) <= 1.75) {
            this.bikeRamCooldown = 0.28;
            this.damageEnemy(en, Math.round(38 + this.save.playerLevel * 0.45), true, 'standard', 1.8);
            break;
          }
        }
      }
    } else if (this.isGrounded && actualSpeed > 1.2 && !isDashing) {
      this.footstepTimer -= dt * (isSprinting ? 1.55 : 1);
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.36;
        audioEngine.playFootstep(isSprinting);
      }
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const w = WEAPONS[this.save.inventory.equippedWeapon];
        const modProf = this.getWeaponModProfile(w.id);
        const curMag = this.save.inventory.weaponMag[w.id] ?? 0;
        const needed = Math.max(0, modProf.magSize - curMag);
        const take = Math.min(needed, this.save.inventory.ammoReserve);
        this.save.inventory.weaponMag[w.id] = curMag + take;
        this.save.inventory.ammoReserve -= take;
      }
    }

    const wantsFire = (this.mouseFire || this.touchFire || this.keys.has('KeyJ')) && !this.isMountedBike;
    if (isAiming || wantsFire) {
      this.tutorialAimOrFireDone = true;
    }
    const aimAssist = this.cachedSettings.controls.aimAssist;
    const nearestEnemy = aimAssist ? this.findNearestEnemy(this.px, this.pz, 24) : null;

    if ((isAiming || wantsFire) && nearestEnemy) {
      const targetYaw = Math.atan2(nearestEnemy.x - this.px, nearestEnemy.z - this.pz);
      this.pyaw = this.lerpAngle(this.pyaw, targetYaw, 1 - Math.exp(-16 * dt));
    } else if (inputLen > 0.12) {
      const moveYaw = Math.atan2(worldMoveX, worldMoveZ);
      this.pyaw = this.lerpAngle(this.pyaw, moveYaw, 1 - Math.exp(-12 * dt));
    }
    if (this.isMountedBike) {
      this.bikeWorldYaw = this.pyaw;
    }

    if (wantsFire && this.fireCooldown <= 0 && this.reloadTimer <= 0) {
      if (!this.weaponDrawn) {
        this.weaponDrawn = true;
        this.syncPlayerGearVisuals();
      }
      this.firePlayerWeapon();
    }

    if (this.playerHitFlash > 0) {
      this.playerHitFlash -= dt;
      this.setFlash(this.playerModel.hitFlashMeshes, this.playerHitFlash > 0 ? 0xff3b3b : 0x000000);
    }

    const eqWeapon = WEAPONS[this.save.inventory.equippedWeapon];
    const yawDiff = Math.atan2(Math.sin(this.pyaw - this.prevPlayerYaw), Math.cos(this.pyaw - this.prevPlayerYaw));
    const playerTurnRate = dt > 0.0005 ? yawDiff / dt : 0;
    this.prevPlayerYaw = this.pyaw;

    this.playerModel.root.position.set(this.px, this.isMountedBike ? this.py + 0.35 : this.py, this.pz);
    this.playerModel.root.rotation.y = this.pyaw;
    animateHumanoid(
      this.playerModel,
      dt,
      this.isMountedBike ? 0 : actualSpeed,
      this.isGrounded,
      isAiming,
      this.weaponDrawn && !this.isMountedBike,
      this.save.torchOn,
      this.pvy,
      eqWeapon?.category,
      playerTurnRate,
    );
  }

  private firePlayerWeapon(): void {
    const w = WEAPONS[this.save.inventory.equippedWeapon];
    if (!w) return;
    const dmgMult =
      (this.adrenalineTimer > 0 ? 1.25 : 1.0) * (this.weaponOverdriveTimer > 0 ? 1.3 : 1.0);
    const rateMult = this.weaponOverdriveTimer > 0 ? 1.2 : 1.0;

    if (w.isMelee) {
      this.fireCooldown = 1 / (w.fireRate * rateMult);
      this.playerModel.collectTimer = 0.35;
      audioEngine.playWeaponFire(w.id, w.category);

      const petBonus = this.getEquippedPetContext().bonuses;
      const meleeBonusDmg = Math.round(petBonus.damageBonus * 0.75);
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= w.range + 0.8) {
          const isLuckCrit = Math.random() * 100 < petBonus.luckBonus * 0.42;
          const totalMelee = Math.round((w.damage * dmgMult + meleeBonusDmg) * (isLuckCrit ? 1.45 : 1));
          this.damageEnemy(e, totalMelee, true);
        }
      }
      if (w.isPickaxe && this.world) {
        const crystalNode = this.world.interactives.find(
          (n) => n.kind === 'crystal' && !n.consumed && Math.hypot(n.x - this.px, n.z - this.pz) <= 3.2,
        );
        if (crystalNode) {
          this.triggerInteract();
        }
      }
      return;
    }

    let mag = this.save.inventory.weaponMag[w.id] ?? 0;
    if (mag <= 0) {
      if (this.save.inventory.ammoReserve > 0) {
        this.triggerReload();
      } else {
        this.fireCooldown = 0.4;
        this.notify('Out of Ammo! Buy ammo at the Shop Computer.', 'red');
      }
      return;
    }

    const modProf = this.getWeaponModProfile(w.id);
    mag -= w.ammoCostPerShot;
    this.save.inventory.weaponMag[w.id] = mag;
    this.fireCooldown = 1 / (w.fireRate * rateMult);
    this.playerModel.shootRecoil = 1.0;
    if (this.cachedSettings.gameplay.cameraShake) {
      this.camShake = Math.max(this.camShake, w.category === 'shotgun' || w.category === 'launcher' ? 0.24 : 0.08);
    }
    audioEngine.playWeaponFire(w.id, w.category);

    const muzzleX = this.px + Math.sin(this.pyaw) * 0.78;
    const muzzleZ = this.pz + Math.cos(this.pyaw) * 0.78;
    const projHex =
      modProf.mods.ammo === 'incendiary'
        ? 0xf97316
        : modProf.mods.ammo === 'cryo'
        ? 0x38bdf8
        : modProf.mods.ammo === 'ap'
        ? 0xe879f9
        : parseInt(w.colorHex.replace('#', ''), 16) || 0xfbbf24;
    this.muzzleLight.color.setHex(w.rarity === 'common' && modProf.mods.ammo === 'standard' ? 0xffb74d : projHex);
    this.muzzleLight.position.set(muzzleX, 1.45, muzzleZ);
    this.muzzleLightTimer = 0.08;
    this.spawnBurst(
      muzzleX,
      1.32,
      muzzleZ,
      projHex,
      w.category === 'shotgun' || w.category === 'launcher' ? 7 : 5,
    );

    const projKind: ProjectileKind =
      w.category === 'shotgun'
        ? 'shotgun'
        : w.category === 'rifle'
        ? 'rifle'
        : w.category === 'sniper'
        ? 'sniper'
        : w.category === 'heavy'
        ? 'heavy'
        : w.category === 'launcher'
        ? 'launcher'
        : 'pistol';

    const petCtx = this.getEquippedPetContext();
    const petDamagePerShot = Math.round((petCtx.bonuses.damageBonus * 0.7) / Math.max(1, w.pellets));
    const isLuckCrit = Math.random() * 100 < petCtx.bonuses.luckBonus * 0.36;
    const effDmg = Math.round((w.damage * dmgMult * modProf.dmgMult + petDamagePerShot) * (isLuckCrit ? 1.45 : 1));
    const effSpread = w.spread * modProf.spreadMult;
    const kb = w.category === 'shotgun' || w.category === 'launcher' ? 1.15 : 0.2;

    for (let p = 0; p < w.pellets; p++) {
      const ang = this.pyaw + (Math.random() - 0.5) * effSpread;
      this.spawnProjectile(
        true,
        muzzleX,
        1.28,
        muzzleZ,
        Math.sin(ang) * w.projectileSpeed,
        Math.cos(ang) * w.projectileSpeed,
        effDmg,
        w.range / w.projectileSpeed,
        w.rarity === 'common' || w.rarity === 'uncommon' ? (modProf.mods.ammo === 'standard' ? 0xfbbf24 : projHex) : projHex,
        projKind,
        modProf.mods.ammo,
        kb,
      );
    }

    if (mag === 0 && this.save.inventory.ammoReserve > 0) {
      this.triggerReload();
    }
  }

  private updateEnemies(dt: number): void {
    const inBaseSafeZone = this.save.currentZone === 'overworld' && Math.hypot(this.px, this.pz) < 12;
    const isNight = this.save.currentZone === 'overworld' && this.getDayPhaseInfo(this.save.worldTimeHours).isNight;
    const weatherMods = getWeatherGameplayModifiers(this.save.weather?.current ?? 'clear', this.save.currentZone);
    const elapsed = this.timer.getElapsed();
    const eyeGlow = this.getEnemyEyeGlowFactor();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.rangedCooldown = Math.max(0, e.rangedCooldown - dt);
      updateHumanoidEyeGlow(e.model, eyeGlow, elapsed);

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        this.setFlash(e.model.hitFlashMeshes, e.hitFlash > 0 ? 0xffffff : 0x000000);
      }

      if (e.chillTimer && e.chillTimer > 0) {
        e.chillTimer = Math.max(0, e.chillTimer - dt);
      }
      if (e.burnTimer && e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTick = (e.burnTick ?? 0.65) - dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.65;
          const burnDmg = Math.max(4, Math.round(e.maxHp * 0.035));
          this.spawnBurst(e.x, 1.1, e.z, 0xf97316, 4);
          this.damageEnemy(e, burnDmg, false, 'standard', 0);
          if (e.hp <= 0) continue;
        }
      }

      const decoyTarget =
        !e.milestoneLevel && e.category !== 'boss' && this.decoys.length > 0
          ? this.decoys.find((dc) => Math.hypot(dc.x - e.x, dc.z - e.z) <= 24) ?? null
          : null;
      const targetX = decoyTarget ? decoyTarget.x : this.px;
      const targetZ = decoyTarget ? decoyTarget.z : this.pz;

      const distToPlayer = Math.hypot(this.px - e.x, this.pz - e.z);
      const distToTarget = Math.hypot(targetX - e.x, targetZ - e.z);
      const baseAggro = e.isRaider || e.isArenaWave ? 95 : e.category === 'boss' ? 32 : isNight ? 27 : 19;
      const aggroRadius = e.isRaider || e.isArenaWave ? baseAggro : baseAggro * weatherMods.visibilityMult;

      // Keep wild overworld zombies out of fortified base interior unless raiding or milestone boss
      if (!e.isRaider && !e.milestoneLevel && this.save.currentZone === 'overworld' && Math.hypot(e.x, e.z) < 13.5) {
        const pushAng = Math.atan2(e.x, e.z);
        e.x = Math.sin(pushAng) * 14.0;
        e.z = Math.cos(pushAng) * 14.0;
      }

      const prevEYaw = e.prevYaw ?? e.yaw;
      const enemyYawDelta = Math.atan2(Math.sin(e.yaw - prevEYaw), Math.cos(e.yaw - prevEYaw));
      const enemyTurnVel = dt > 0.0005 ? enemyYawDelta / dt : 0;

      if ((e.staggerTimer ?? 0) > 0) {
        e.staggerTimer = Math.max(0, (e.staggerTimer ?? 0) - dt);
        if (e.staggerTimer <= 0) {
          e.recoverTimer = 0.28;
        }
        e.model.root.position.set(e.x, 0, e.z);
        e.model.root.rotation.y = e.yaw;
        animateZombie(e.model, dt, 0.4, 'stagger', enemyTurnVel, e.category);
        e.prevYaw = e.yaw;
        continue;
      }

      if ((e.recoverTimer ?? 0) > 0) {
        e.recoverTimer = Math.max(0, (e.recoverTimer ?? 0) - dt);
        e.model.root.position.set(e.x, 0, e.z);
        e.model.root.rotation.y = e.yaw;
        animateZombie(e.model, dt, 0, 'recover', enemyTurnVel, e.category);
        e.prevYaw = e.yaw;
        continue;
      }

      if (e.specialCooldown !== undefined && e.specialCooldown > 0) {
        e.specialCooldown = Math.max(0, e.specialCooldown - dt);
      }

      if (e.specialPhaseTimer && e.specialPhaseTimer > 0) {
        e.specialPhaseTimer = Math.max(0, e.specialPhaseTimer - dt);
        if (e.specialKind === 'spin') {
          e.model.bossSpinTimer = 0.2;
          e.yaw += dt * 14;
          const ang = Math.atan2(this.px - e.x, this.pz - e.z);
          e.x += Math.sin(ang) * e.speed * 0.88 * dt;
          e.z += Math.cos(ang) * e.speed * 0.88 * dt;
          e.specialTickTimer = (e.specialTickTimer ?? 0.28) - dt;
          if (e.specialRing) {
            e.specialRing.visible = true;
            e.specialRing.position.set(e.x, 0.06, e.z);
          }
          if (e.specialTickTimer <= 0) {
            e.specialTickTimer = 0.28;
            this.spawnBurst(e.x, 1.0, e.z, e.bossKind === 'dungeon_hell' ? 0xf97316 : 0xa855f7, 7);
            if (!decoyTarget && distToPlayer <= 3.7) {
              this.damagePlayer(Math.round(e.damage * 0.65));
            }
          }
          if (e.specialPhaseTimer <= 0) {
            e.specialKind = 'none';
            if (e.specialRing) e.specialRing.visible = false;
          }
          e.model.root.position.set(e.x, 0, e.z);
          e.model.root.rotation.y = e.yaw;
          animateZombie(e.model, dt, e.speed * 0.85, 'attack', 14, e.category);
          e.prevYaw = e.yaw;
          continue;
        }
      }

      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        if (e.telegraphRing) {
          e.telegraphRing.visible = e.windupKind === 'slam';
          e.telegraphRing.position.set(e.x, 0.05, e.z);
          const pulse = 0.8 + (1 - e.windupTimer / 0.75) * 0.45;
          e.telegraphRing.scale.setScalar(pulse);
        }
        if (e.specialRing && e.specialKind && e.specialKind !== 'none') {
          e.specialRing.visible = true;
          if (e.specialKind === 'rootbind') {
            e.specialRing.position.set(e.specialTargetX ?? this.px, 0.07, e.specialTargetZ ?? this.pz);
          } else {
            e.specialRing.position.set(e.x, 0.06, e.z);
          }
          e.specialRing.scale.setScalar(0.85 + Math.sin(elapsed * 14) * 0.12);
        }
        if (e.windupTimer <= 0) {
          if (e.telegraphRing) e.telegraphRing.visible = false;
          if (e.specialRing) e.specialRing.visible = false;

          if (e.specialKind && e.specialKind !== 'none') {
            this.executeBossSpecialWindup(e, distToPlayer, Boolean(decoyTarget));
          } else if (!decoyTarget && e.windupKind === 'melee' && distToPlayer <= e.attackRange + 0.65) {
            this.damagePlayer(e.damage);
          } else if (e.windupKind === 'slam') {
            if (this.cachedSettings.gameplay.cameraShake) {
              this.camShake = Math.max(this.camShake, 0.35);
            }
            this.spawnBurst(e.x, 0.4, e.z, 0xef4444, 18);
            if (!decoyTarget && distToPlayer <= 4.5) {
              this.damagePlayer(Math.round(e.damage * 1.4));
            }
          } else if (!decoyTarget && e.windupKind === 'ranged') {
            const ang = Math.atan2(this.px - e.x, this.pz - e.z);
            const shots = e.category === 'boss' ? 3 : 1;
            for (let s = 0; s < shots; s++) {
              const offset = (s - (shots - 1) / 2) * 0.24;
              this.spawnProjectile(
                false,
                e.x,
                1.2,
                e.z,
                Math.sin(ang + offset) * 18,
                Math.cos(ang + offset) * 18,
                Math.round(e.damage * 0.75),
                1.6,
                e.category === 'boss' ? 0xef4444 : 0xa3e635,
                'spit',
              );
            }
          }
          e.windupKind = 'none';
          e.attackCooldown = e.category === 'boss' ? 1.25 : 1.1;
        }
        e.model.root.position.set(e.x, 0, e.z);
        e.model.root.rotation.y = e.yaw;
        animateZombie(e.model, dt, 0, 'attack', enemyTurnVel, e.category);
        e.prevYaw = e.yaw;
        continue;
      }

      let actualEnemySpeed = 0;
      if ((decoyTarget || (distToPlayer < aggroRadius && (!inBaseSafeZone || e.isRaider || e.isArenaWave)))) {
        const ang = Math.atan2(targetX - e.x, targetZ - e.z);
        e.yaw = this.lerpAngle(e.yaw, ang, 1 - Math.exp(-8 * dt));

        const rangedMax = Math.max(8, 17 * weatherMods.visibilityMult);
        if (
          !decoyTarget &&
          e.bossKind &&
          (e.specialCooldown ?? 99) <= 0 &&
          distToPlayer <= 20
        ) {
          this.beginBossSpecialWindup(e, distToPlayer);
        } else if (
          !decoyTarget &&
          (e.category === 'intelligent' || e.category === 'boss') &&
          distToPlayer > 5 &&
          distToPlayer < rangedMax &&
          e.rangedCooldown <= 0
        ) {
          e.windupKind = 'ranged';
          e.windupTimer = 0.45;
          e.rangedCooldown = e.category === 'boss' ? 3.0 : 4.2;
          triggerZombieAttackAnimation(e.model, 0.45, 2);
          audioEngine.playZombieAttack(e.category);
        } else if (!decoyTarget && distToPlayer <= e.attackRange && e.attackCooldown <= 0) {
          if ((e.category === 'boss' || e.category === 'giant') && Math.random() < 0.45) {
            e.windupKind = 'slam';
            e.windupTimer = 0.75;
            triggerZombieAttackAnimation(e.model, 0.75, 1);
          } else {
            e.windupKind = 'melee';
            e.windupTimer = 0.35;
            triggerZombieAttackAnimation(e.model, 0.35, Math.random() < 0.5 ? 0 : 2);
          }
          audioEngine.playZombieAttack(e.category);
          if (Math.random() < 0.45) audioEngine.playZombieGroan(e.category);
        } else if (distToTarget > (decoyTarget ? 1.4 : e.attackRange * 0.85)) {
          const strafe = e.category === 'intelligent' && !decoyTarget ? Math.sin(elapsed * 2 + e.id) * 0.4 : 0;
          const wallSlow = e.isRaider && Math.hypot(e.x, e.z) < 12.5 ? Math.max(0.45, 1 - this.save.baseUpgrades.walls * 0.16) : 1;
          const chillMult = e.chillTimer && e.chillTimer > 0 ? 0.65 : 1.0;
          let wireSlow = 1.0;
          if (this.save.currentZone === 'overworld' && this.world?.barbedWires) {
            for (const bw of this.world.barbedWires) {
              if (Math.hypot(bw.x - e.x, bw.z - e.z) < 1.65) {
                wireSlow = 0.55;
                break;
              }
            }
          }
          const stepSpd = e.speed * wallSlow * chillMult * wireSlow * (isNight && !e.isNightSpawn ? 1.15 : 1.0) * weatherMods.speedMult;
          e.x += (Math.sin(ang) + Math.cos(ang) * strafe) * stepSpd * dt;
          e.z += (Math.cos(ang) - Math.sin(ang) * strafe) * stepSpd * dt;
          actualEnemySpeed = stepSpd;
        }
      }

      e.model.root.position.set(e.x, 0, e.z);
      e.model.root.rotation.y = e.yaw;
      const nextYawDelta = Math.atan2(Math.sin(e.yaw - prevEYaw), Math.cos(e.yaw - prevEYaw));
      const frameTurn = dt > 0.0005 ? nextYawDelta / dt : 0;
      const zState =
        e.hitFlash > 0.02 ? 'hit' : actualEnemySpeed > 4.2 ? 'run' : actualEnemySpeed > 0.25 ? 'walk' : 'idle';
      animateZombie(e.model, dt, actualEnemySpeed, zState, frameTurn, e.category);
      e.prevYaw = e.yaw;
    }
  }

  private ensureBossSpecialRing(e: EnemyEntity, colorHex: number, radius = 2.6): void {
    if (!e.specialRing) {
      const geo = new THREE.RingGeometry(radius * 0.78, radius, 26);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      });
      e.specialRing = new THREE.Mesh(geo, mat);
      e.specialRing.rotation.x = -Math.PI / 2;
      this.scene.add(e.specialRing);
    } else {
      (e.specialRing.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    }
    e.specialRing.visible = true;
  }

  private beginBossSpecialWindup(e: EnemyEntity, distToPlayer: number): void {
    const z = e.bossKind;
    if (!z) return;
    const r = Math.random();
    if (z === 'dungeon_underworld') {
      if (distToPlayer < 6.5 && r < 0.45) {
        e.specialKind = 'spin';
        e.windupKind = 'slam';
        e.windupTimer = 0.45;
        e.specialCooldown = 5.5;
        this.ensureBossSpecialRing(e, 0xa855f7, 3.6);
        this.notify(`${e.name}: Whirlwind Sword Spin!`, 'red');
      } else {
        e.specialKind = 'crescent';
        e.windupKind = 'ranged';
        e.windupTimer = 0.55;
        e.specialCooldown = 4.6;
        this.ensureBossSpecialRing(e, 0xc084fc, 2.5);
      }
    } else if (z === 'dungeon_hell') {
      if (r < 0.34) {
        e.specialKind = 'lava_spit';
        e.windupKind = 'ranged';
        e.windupTimer = 0.55;
        e.specialCooldown = 6.2;
        e.specialTargetX = this.px;
        e.specialTargetZ = this.pz;
        this.ensureBossSpecialRing(e, 0xf97316, 2.5);
        this.notify(`${e.name} prepares Molten Poison Breath!`, 'red');
      } else if (distToPlayer < 6.5 && r < 0.68) {
        e.specialKind = 'spin';
        e.windupKind = 'slam';
        e.windupTimer = 0.48;
        e.specialCooldown = 5.8;
        this.ensureBossSpecialRing(e, 0xef4444, 3.6);
      } else {
        e.specialKind = 'crescent';
        e.windupKind = 'ranged';
        e.windupTimer = 0.62;
        e.specialCooldown = 4.8;
        this.ensureBossSpecialRing(e, 0xfb923c, 2.5);
      }
    } else if (z === 'dungeon_forest') {
      if (this.playerRootTimer <= 0 && r < 0.24) {
        e.specialKind = 'rootbind';
        e.windupKind = 'ranged';
        e.windupTimer = 0.65;
        e.specialCooldown = 12.5;
        e.specialTargetX = this.px;
        e.specialTargetZ = this.pz;
        e.model.bossCastTimer = 0.7;
        this.ensureBossSpecialRing(e, 0x22c55e, 2.7);
        this.notify(`${e.name} casts Rootbind! Move out of the ring!`, 'amber');
      } else if (r < 0.55) {
        e.specialKind = 'frostbeam';
        e.windupKind = 'ranged';
        e.windupTimer = 0.75;
        e.specialCooldown = 7.5;
        e.specialTargetX = this.px;
        e.specialTargetZ = this.pz;
        e.model.bossCastTimer = 0.85;
        this.ensureBossSpecialRing(e, 0x38bdf8, 2.5);
        this.notify(`${e.name} channels Frostbeam!`, 'blue');
      } else {
        e.specialKind = 'crescent';
        e.windupKind = 'ranged';
        e.windupTimer = 0.5;
        e.specialCooldown = 4.5;
        e.model.bossCastTimer = 0.6;
        this.ensureBossSpecialRing(e, 0x4ade80, 2.4);
      }
    } else if (z === 'dungeon_crystals') {
      e.specialKind = 'crystal_barrage';
      e.windupKind = 'ranged';
      e.windupTimer = 0.55;
      e.specialCooldown = 4.8;
      this.ensureBossSpecialRing(e, 0x38bdf8, 2.6);
    } else if (z === 'dungeon_frost') {
      e.specialKind = r < 0.5 ? 'frost_nova' : 'crescent';
      e.windupKind = r < 0.5 ? 'slam' : 'ranged';
      e.windupTimer = 0.58;
      e.specialCooldown = 5.2;
      this.ensureBossSpecialRing(e, 0x67e8f9, 3.8);
    } else if (z === 'dungeon_biovault') {
      e.specialKind = 'acid_lob';
      e.windupKind = 'ranged';
      e.windupTimer = 0.55;
      e.specialCooldown = 5.5;
      e.specialTargetX = this.px;
      e.specialTargetZ = this.pz;
      this.ensureBossSpecialRing(e, 0x2dd4bf, 2.6);
    } else if (z === 'dungeon_tomb') {
      if (distToPlayer < 6.5 && r < 0.5) {
        e.specialKind = 'spin';
        e.windupKind = 'slam';
        e.windupTimer = 0.45;
        e.specialCooldown = 5.5;
        this.ensureBossSpecialRing(e, 0xfbbf24, 3.6);
      } else {
        e.specialKind = 'frostbeam';
        e.windupKind = 'ranged';
        e.windupTimer = 0.72;
        e.specialCooldown = 6.5;
        e.specialTargetX = this.px;
        e.specialTargetZ = this.pz;
        this.ensureBossSpecialRing(e, 0xfde047, 2.6);
      }
    } else if (z === 'dungeon_stormfall') {
      e.specialKind = 'thunder_bolt';
      e.windupKind = 'ranged';
      e.windupTimer = 0.5;
      e.specialCooldown = 4.6;
      this.ensureBossSpecialRing(e, 0x38bdf8, 2.8);
    } else if (z === 'dungeon_void') {
      e.specialKind = 'crescent';
      e.windupKind = 'ranged';
      e.windupTimer = 0.48;
      e.specialCooldown = 4.4;
      this.ensureBossSpecialRing(e, 0xc084fc, 2.8);
    } else {
      e.specialKind = r < 0.4 ? 'spin' : 'crescent';
      e.windupKind = r < 0.4 ? 'slam' : 'ranged';
      e.windupTimer = 0.48;
      e.specialCooldown = 4.5;
      e.model.bossCastTimer = 0.5;
      this.ensureBossSpecialRing(e, 0xfde047, 3.2);
    }
    triggerZombieAttackAnimation(e.model, e.windupTimer, 1);
    audioEngine.playZombieAttack('boss');
  }

  private executeBossSpecialWindup(e: EnemyEntity, distToPlayer: number, hasDecoy: boolean): void {
    const kind = e.specialKind ?? 'none';
    if (kind === 'spin') {
      e.specialPhaseTimer = 1.15;
      e.specialTickTimer = 0.08;
      e.model.bossSpinTimer = 1.15;
      return;
    }

    const ang = Math.atan2(this.px - e.x, this.pz - e.z);
    if (kind === 'crescent') {
      const col =
        e.bossKind === 'dungeon_hell'
          ? 0xf97316
          : e.bossKind === 'dungeon_forest'
          ? 0x4ade80
          : e.bossKind === 'dungeon_frost'
          ? 0x67e8f9
          : e.bossKind === 'dungeon_sanctuary'
          ? 0xfde047
          : 0xc084fc;
      const spd = e.bossKind === 'dungeon_hell' ? 12.5 : 16.5;
      const count = e.bossKind === 'dungeon_sanctuary' || e.bossKind === 'dungeon_void' ? 3 : 1;
      for (let c = 0; c < count; c++) {
        const off = (c - (count - 1) / 2) * 0.28;
        const a = ang + off;
        const mesh = createBossCrescentMesh(col);
        mesh.position.set(e.x + Math.sin(a) * 1.4, 1.15, e.z + Math.cos(a) * 1.4);
        mesh.rotation.y = a;
        this.scene.add(mesh);
        this.enemyCrescents.push({
          x: mesh.position.x,
          y: 1.15,
          z: mesh.position.z,
          vx: Math.sin(a) * spd,
          vz: Math.cos(a) * spd,
          remaining: 1.9,
          radius: 1.55,
          damage: Math.round(e.damage * 1.15),
          mesh,
          hitPlayer: false,
        });
      }
    } else if (kind === 'lava_spit' || kind === 'acid_lob') {
      const tx = e.specialTargetX ?? this.px;
      const tz = e.specialTargetZ ?? this.pz;
      const col = kind === 'lava_spit' ? 0xf97316 : 0x4ade80;
      const geo = new THREE.CircleGeometry(2.6, 22);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(tx, 0.08, tz);
      this.scene.add(mesh);
      this.spawnBurst(tx, 0.5, tz, col, 18);
      this.enemyHazardPools.push({
        x: tx,
        z: tz,
        radius: 2.6,
        remaining: 6.5,
        tickTimer: 0.1,
        damage: Math.max(8, Math.round(e.damage * 0.32)),
        colorHex: col,
        mesh,
      });
    } else if (kind === 'rootbind') {
      const rx = e.specialTargetX ?? this.px;
      const rz = e.specialTargetZ ?? this.pz;
      this.spawnBurst(rx, 0.6, rz, 0x22c55e, 18);
      if (!hasDecoy && Math.hypot(this.px - rx, this.pz - rz) <= 2.95) {
        this.playerRootTimer = 2.6;
        if (!this.playerRootMesh) {
          this.playerRootMesh = createRootSnareMesh();
          this.scene.add(this.playerRootMesh);
        }
        this.playerRootMesh.position.set(this.px, 0, this.pz);
        this.damagePlayer(Math.round(e.damage * 0.45));
        this.notify('ROOTED by Elf Mage! Use Dash to break free!', 'red');
      }
    } else if (kind === 'frostbeam') {
      const bx = e.x + Math.sin(ang) * 1.4;
      const bz = e.z + Math.cos(ang) * 1.4;
      const beamLen = 17;
      const col = e.bossKind === 'dungeon_tomb' ? 0xfbbf24 : 0x38bdf8;
      const tGeo = new THREE.PlaneGeometry(1.4, beamLen);
      const tMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
      const telegraphMesh = new THREE.Mesh(tGeo, tMat);
      telegraphMesh.rotation.x = -Math.PI / 2;
      telegraphMesh.rotation.z = -ang;
      telegraphMesh.position.set(bx + Math.sin(ang) * (beamLen * 0.5), 0.07, bz + Math.cos(ang) * (beamLen * 0.5));
      this.scene.add(telegraphMesh);

      const bGeo = new THREE.CylinderGeometry(0.38, 0.48, beamLen, 10);
      bGeo.rotateX(Math.PI / 2);
      const bMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(bGeo, bMat);
      mesh.rotation.y = ang;
      mesh.position.set(bx + Math.sin(ang) * (beamLen * 0.5), 1.1, bz + Math.cos(ang) * (beamLen * 0.5));
      mesh.visible = false;
      this.scene.add(mesh);

      this.enemyBeams.push({
        x: bx,
        z: bz,
        yaw: ang,
        length: beamLen,
        chargeTimer: 0.45,
        activeTimer: 0.9,
        damage: Math.round(e.damage * 0.48),
        tickTimer: 0.05,
        mesh,
        telegraphMesh,
      });
    } else if (kind === 'frost_nova') {
      this.spawnBurst(e.x, 0.8, e.z, 0x67e8f9, 26);
      if (this.cachedSettings.gameplay.cameraShake) this.camShake = Math.max(this.camShake, 0.32);
      if (!hasDecoy && distToPlayer <= 5.2) {
        this.damagePlayer(Math.round(e.damage * 1.3));
      }
    } else if (kind === 'crystal_barrage' || kind === 'thunder_bolt') {
      const count = kind === 'crystal_barrage' ? 5 : 4;
      const col = 0x38bdf8;
      for (let s = 0; s < count; s++) {
        const off = (s - (count - 1) / 2) * 0.2;
        this.spawnProjectile(
          false,
          e.x,
          1.25,
          e.z,
          Math.sin(ang + off) * 21,
          Math.cos(ang + off) * 21,
          Math.round(e.damage * 0.72),
          1.5,
          col,
          'spit',
        );
      }
    }
    e.specialKind = 'none';
  }

  private updateEnemySpecialHazards(dt: number): void {
    for (let i = this.enemyCrescents.length - 1; i >= 0; i--) {
      const c = this.enemyCrescents[i];
      c.remaining -= dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.mesh.position.set(c.x, c.y, c.z);
      if (!c.hitPlayer && Math.hypot(this.px - c.x, this.pz - c.z) <= c.radius) {
        c.hitPlayer = true;
        this.damagePlayer(c.damage);
      }
      if (c.remaining <= 0 || c.hitPlayer) {
        this.scene.remove(c.mesh);
        c.mesh.geometry.dispose();
        (c.mesh.material as THREE.Material).dispose();
        this.enemyCrescents.splice(i, 1);
      }
    }

    for (let i = this.enemyHazardPools.length - 1; i >= 0; i--) {
      const p = this.enemyHazardPools[i];
      p.remaining -= dt;
      p.tickTimer -= dt;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(p.remaining / 6.5, 0.18, 0.75);
      if (p.tickTimer <= 0) {
        p.tickTimer = 0.65;
        this.spawnBurst(p.x + (Math.random() - 0.5) * 2, 0.25, p.z + (Math.random() - 0.5) * 2, p.colorHex, 4);
        if (Math.hypot(this.px - p.x, this.pz - p.z) <= p.radius) {
          this.damagePlayer(p.damage);
        }
      }
      if (p.remaining <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.enemyHazardPools.splice(i, 1);
      }
    }

    for (let i = this.enemyBeams.length - 1; i >= 0; i--) {
      const b = this.enemyBeams[i];
      if (b.chargeTimer > 0) {
        b.chargeTimer -= dt;
        if (b.chargeTimer <= 0) {
          b.telegraphMesh.visible = false;
          b.mesh.visible = true;
        }
      } else {
        b.activeTimer -= dt;
        b.tickTimer -= dt;
        if (b.tickTimer <= 0) {
          b.tickTimer = 0.28;
          const dx = this.px - b.x;
          const dz = this.pz - b.z;
          const dirX = Math.sin(b.yaw);
          const dirZ = Math.cos(b.yaw);
          const proj = dx * dirX + dz * dirZ;
          if (proj >= 0 && proj <= b.length) {
            const perp = Math.abs(dx * dirZ - dz * dirX);
            if (perp <= 1.05) {
              this.damagePlayer(b.damage);
            }
          }
        }
        if (b.activeTimer <= 0) {
          this.scene.remove(b.mesh);
          this.scene.remove(b.telegraphMesh);
          b.mesh.geometry.dispose();
          (b.mesh.material as THREE.Material).dispose();
          b.telegraphMesh.geometry.dispose();
          (b.telegraphMesh.material as THREE.Material).dispose();
          this.enemyBeams.splice(i, 1);
        }
      }
    }
  }

  private updateAllies(dt: number): void {
    for (let i = 0; i < this.allies.length; i++) {
      const ally = this.allies[i];
      ally.fireCooldown = Math.max(0, ally.fireCooldown - dt);
      ally.healCooldown = Math.max(0, ally.healCooldown - dt);

      const allySave = this.save.allies.find((s) => s.id === ally.id);
      const mode: AllyCommandMode = ally.isMarcus ? 'follow' : allySave?.mode || 'follow';

      if ((ally.isMarcus || allySave?.id === 'medic') && ally.healCooldown <= 0) {
        if (this.save.playerHp < this.save.playerMaxHp) {
          const healAmt = Math.max(12, Math.round(this.save.playerMaxHp * (ally.isMarcus ? 0.14 : 0.09)));
          this.save.playerHp = Math.min(this.save.playerMaxHp, this.save.playerHp + healAmt);
          this.spawnBurst(this.px, 1.15, this.pz, 0x10b981, 10);
          this.notify(`${ally.isMarcus ? 'Marcus' : allySave?.name ?? 'Medic'} healed you +${healAmt} HP`, 'emerald');
        }
        ally.healCooldown = ally.isMarcus ? 12 : 15;
      }

      let goalX = this.px + Math.cos(i * 2.1 + 0.5) * 2.4;
      let goalZ = this.pz + Math.sin(i * 2.1 + 0.5) * 2.4;
      if (mode === 'guard' && this.save.currentZone === 'overworld') {
        const posts: [number, number][] = [[-8, 9.5], [8, 9.5], [0, -9.5]];
        const post = posts[i % posts.length];
        goalX = post[0];
        goalZ = post[1];
      }

      const scanRange = allySave?.id === 'sniper' ? 28 : 20;
      const nearest = this.findNearestEnemy(ally.x, ally.z, scanRange);
      const dx = goalX - ally.x;
      const dz = goalZ - ally.z;
      const distGoal = Math.hypot(dx, dz);

      let actualAllySpeed = 0;
      if (distGoal > 1.2) {
        const moveAng = Math.atan2(dx, dz);
        const spd = distGoal > 8 ? 7.6 : 5.4;
        ally.x += Math.sin(moveAng) * spd * dt;
        ally.z += Math.cos(moveAng) * spd * dt;
        actualAllySpeed = spd;
        if (!nearest) ally.yaw = this.lerpAngle(ally.yaw, moveAng, 1 - Math.exp(-10 * dt));
      }

      if (nearest) {
        const aimAng = Math.atan2(nearest.x - ally.x, nearest.z - ally.z);
        ally.yaw = this.lerpAngle(ally.yaw, aimAng, 1 - Math.exp(-14 * dt));
        if (ally.fireCooldown <= 0) {
          const dmgBonus = 1 + (this.save.baseUpgrades.quarters >= 3 ? 0.5 : this.save.baseUpgrades.quarters >= 2 ? 0.25 : 0);
          const baseDmg = Math.round(
            (ally.isMarcus ? 190 : (allySave?.damage || 24) * (1 + this.save.playerLevel / 110)) * dmgBonus,
          );
          ally.model.shootRecoil = 0.85;

          if (allySave?.id === 'heavy') {
            ally.fireCooldown = 0.95;
            for (let p = -1; p <= 1; p++) {
              const pa = aimAng + p * 0.14;
              this.spawnProjectile(
                true,
                ally.x + Math.sin(pa) * 0.6,
                1.28,
                ally.z + Math.cos(pa) * 0.6,
                Math.sin(pa) * 40,
                Math.cos(pa) * 40,
                Math.round(baseDmg * 0.55),
                0.55,
                0xf97316,
                'shotgun',
                'standard',
                1.6,
              );
            }
          } else if (allySave?.id === 'sniper') {
            ally.fireCooldown = 1.15;
            this.spawnProjectile(
              true,
              ally.x + Math.sin(aimAng) * 0.6,
              1.32,
              ally.z + Math.cos(aimAng) * 0.6,
              Math.sin(aimAng) * 62,
              Math.cos(aimAng) * 62,
              Math.round(baseDmg * 1.45),
              0.8,
              0xa855f7,
              'sniper',
              'ap',
              0.4,
            );
          } else {
            ally.fireCooldown = 0.62;
            this.spawnProjectile(
              true,
              ally.x + Math.sin(aimAng) * 0.6,
              1.28,
              ally.z + Math.cos(aimAng) * 0.6,
              Math.sin(aimAng) * 46,
              Math.cos(aimAng) * 46,
              baseDmg,
              0.7,
              ally.isMarcus ? 0x10b981 : 0x38bdf8,
              'rifle',
            );
          }
        }
      }

      const marcusTorch =
        ally.isMarcus && (this.save.currentZone !== 'overworld' || this.getDayPhaseInfo(this.save.worldTimeHours).isNight);

      ally.model.root.position.set(ally.x, 0, ally.z);
      ally.model.root.rotation.y = ally.yaw;
      animateHumanoid(ally.model, dt, actualAllySpeed, true, Boolean(nearest), true, marcusTorch, 0, 'rifle');
    }
  }

  // =========================================================================
  // PET COMPANION SYSTEM (Shop, Care, Leveling, 3D Follow & Combat Support)
  // =========================================================================

  private ensurePetsState() {
    if (!this.save.pets) {
      this.save.pets = createInitialPetsState();
    }
    return this.save.pets;
  }

  private getEquippedPetContext() {
    const pets = this.ensurePetsState();
    const owned = pets.equippedPetId
      ? pets.ownedPets.find((p) => p.id === pets.equippedPetId) ?? null
      : null;
    const def = owned ? PETS[owned.id] ?? null : null;
    const bonuses = computePetBonuses(def, owned);
    return { pets, owned, def, bonuses };
  }

  private recalculatePlayerMaxHp(healDelta = false): void {
    const prevMax = this.save.playerMaxHp;
    const { bonuses } = this.getEquippedPetContext();
    const nextMax = computeExpectedPlayerMaxHp(
      this.save.playerLevel,
      this.save.baseUpgrades.walls,
      bonuses.hpBonus,
    );
    this.save.playerMaxHp = nextMax;
    if (healDelta && nextMax > prevMax) {
      this.save.playerHp = Math.min(nextMax, this.save.playerHp + (nextMax - prevMax));
    } else {
      this.save.playerHp = Math.min(nextMax, this.save.playerHp);
    }
  }

  private grantEquippedPetXp(amount: number): void {
    const { owned, def } = this.getEquippedPetContext();
    if (!owned || !def || owned.resting) return;
    owned.xp += amount;
    let leveled = false;
    while (owned.xp >= getPetXpToNext(owned.level)) {
      owned.xp -= getPetXpToNext(owned.level);
      owned.level += 1;
      leveled = true;
    }
    if (leveled) {
      this.recalculatePlayerMaxHp(true);
      this.spawnBurst(this.petX, 0.9, this.petZ, 0xfbbf24, 14);
      audioEngine.playLevelUp();
      this.notify(`${def.name} leveled up to Lv ${owned.level}!`, 'emerald');
    }
  }

  private syncPetCompanionModel(forceRebuild = false): void {
    const { owned, def } = this.getEquippedPetContext();
    if (!owned || !def) {
      if (this.petModel3D) {
        this.scene.remove(this.petModel3D.root);
        disposeObject3D(this.petModel3D.root);
        this.petModel3D = null;
        this.petModelId = null;
      }
      this.recalculatePlayerMaxHp(false);
      return;
    }

    if (!this.petModel3D || this.petModelId !== def.id || forceRebuild) {
      if (this.petModel3D) {
        this.scene.remove(this.petModel3D.root);
        disposeObject3D(this.petModel3D.root);
      }
      this.petModel3D = createPetModel3D(def, this.textures);
      this.petModelId = def.id;
      this.petX = this.px + 1.45;
      this.petZ = this.pz + 1.35;
      this.petYaw = this.pyaw;
      this.petModel3D.root.position.set(this.petX, 0, this.petZ);
      this.petModel3D.root.rotation.y = this.petYaw;
      this.scene.add(this.petModel3D.root);
    }
    this.recalculatePlayerMaxHp(false);
  }

  public buyPet(petId: PetId): boolean {
    audioEngine.unlock();
    const def = PETS[petId];
    if (!def) return false;
    const pets = this.ensurePetsState();
    if (pets.ownedPets.some((p) => p.id === petId)) {
      this.notify(`${def.name} is already in your Pet Roster.`, 'blue');
      return false;
    }
    if (this.save.playerLevel < def.requiredLevel) {
      this.notify(`Requires Hunter Level ${def.requiredLevel} to adopt ${def.name}.`, 'red');
      return false;
    }
    const discount = this.save.baseUpgrades.shop >= 3 ? 0.85 : 1.0;
    const cost = Math.round(def.price * discount);
    if (this.save.coins < cost) {
      this.notify(`Need ${cost.toLocaleString()} Coins to adopt ${def.name}.`, 'red');
      return false;
    }
    this.save.coins -= cost;
    pets.ownedPets.push({
      id: petId,
      level: 1,
      xp: 0,
      hunger: 100,
      energy: 100,
      resting: false,
    });
    pets.equippedPetId = petId;
    this.syncPetCompanionModel(true);
    this.recalculatePlayerMaxHp(true);
    audioEngine.playLevelUp();
    this.notify(`Adopted & Equipped ${def.name} (${def.title})!`, 'emerald');
    saveGameSafe(this.save);
    this.emitHud();
    return true;
  }

  public equipPet(petId: PetId | null): void {
    audioEngine.unlock();
    const pets = this.ensurePetsState();
    if (petId === null) {
      pets.equippedPetId = null;
      this.syncPetCompanionModel(false);
      audioEngine.playUiClick();
      this.notify('Companion returned to Survival Base kennel.', 'blue');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }
    const target = pets.ownedPets.find((p) => p.id === petId);
    if (!target) return;
    pets.equippedPetId = petId;
    this.syncPetCompanionModel(true);
    this.recalculatePlayerMaxHp(false);
    audioEngine.playUiClick();
    const def = PETS[petId];
    this.notify(`Equipped ${def?.name ?? petId}!`, 'emerald');
    saveGameSafe(this.save);
    this.emitHud();
  }

  public buyPetFood(foodId: PetFoodId, qty = 1): boolean {
    audioEngine.unlock();
    const foodDef = PET_FOOD_MAP[foodId];
    if (!foodDef || qty <= 0) return false;
    const pets = this.ensurePetsState();
    const discount = this.save.baseUpgrades.shop >= 3 ? 0.85 : 1.0;
    const cost = Math.round(foodDef.price * discount * qty);
    if (this.save.coins < cost) {
      this.notify(`Need ${cost.toLocaleString()} Coins for ${foodDef.name}.`, 'red');
      return false;
    }
    this.save.coins -= cost;
    pets.petFood[foodId] = (pets.petFood[foodId] ?? 0) + qty;
    audioEngine.playUiClick();
    this.notify(`Purchased +${qty} ${foodDef.name}!`, 'amber');
    saveGameSafe(this.save);
    this.emitHud();
    return true;
  }

  public feedPet(petId: PetId, foodId: PetFoodId): boolean {
    audioEngine.unlock();
    const pets = this.ensurePetsState();
    const pet = pets.ownedPets.find((p) => p.id === petId);
    const foodDef = PET_FOOD_MAP[foodId];
    if (!pet || !foodDef) return false;
    if ((pets.petFood[foodId] ?? 0) <= 0) {
      this.notify(`Out of ${foodDef.name}! Buy more in PET SHOP.`, 'red');
      return false;
    }
    pets.petFood[foodId] -= 1;
    pet.hunger = Math.min(100, Math.round(pet.hunger + foodDef.hungerRestore));
    pet.energy = Math.min(100, Math.round(pet.energy + foodDef.energyRestore));
    if (pet.resting && pet.energy >= 95 && pet.hunger >= 80) {
      pet.resting = false;
    }
    this.recalculatePlayerMaxHp(false);
    if (pets.equippedPetId === petId) {
      this.spawnBurst(this.petX, 0.8, this.petZ, 0x4ade80, 12);
    }
    audioEngine.playChestOpen();
    const def = PETS[petId];
    this.notify(
      `Fed ${def?.name ?? 'Pet'} (${foodDef.name}) · Hunger ${Math.round(pet.hunger)}% · Energy ${Math.round(pet.energy)}%`,
      'emerald',
    );
    saveGameSafe(this.save);
    this.emitHud();
    return true;
  }

  public togglePetRest(petId: PetId): void {
    audioEngine.unlock();
    const pets = this.ensurePetsState();
    const pet = pets.ownedPets.find((p) => p.id === petId);
    if (!pet) return;
    pet.resting = !pet.resting;
    this.recalculatePlayerMaxHp(false);
    audioEngine.playUiClick();
    const def = PETS[petId];
    this.notify(
      pet.resting
        ? `${def?.name ?? 'Pet'} is resting and recovering Energy safely.`
        : `${def?.name ?? 'Pet'} is back in active combat stance!`,
      'blue',
    );
    saveGameSafe(this.save);
    this.emitHud();
  }

  private updatePetCompanion(dt: number): void {
    const pets = this.ensurePetsState();
    const inBase = this.save.currentZone === 'overworld' && Math.hypot(this.px, this.pz) < 12;

    // Gentle passive energy recovery for all owned pets resting or while player stays in Base
    for (const op of pets.ownedPets) {
      const isActiveEquipped = op.id === pets.equippedPetId;
      if (op.resting || !isActiveEquipped) {
        const recoverRate = inBase ? 11.5 : 5.8;
        op.energy = Math.min(100, op.energy + recoverRate * dt);
        if (op.resting && inBase && op.hunger < 30) {
          op.hunger = Math.min(30, op.hunger + 1.4 * dt);
        }
      }
    }

    const { owned, def, bonuses } = this.getEquippedPetContext();
    if (!owned || !def) {
      if (this.petModel3D) {
        this.scene.remove(this.petModel3D.root);
        disposeObject3D(this.petModel3D.root);
        this.petModel3D = null;
        this.petModelId = null;
      }
      return;
    }

    if (!this.petModel3D || this.petModelId !== def.id) {
      this.syncPetCompanionModel(true);
    }
    if (!this.petModel3D) return;

    this.petAttackCooldown = Math.max(0, this.petAttackCooldown - dt);

    // Gentle Hunger & Energy drain while active (pets never die; minimum 0)
    if (!owned.resting) {
      const nearestThreat = this.findNearestEnemy(this.petX, this.petZ, def.attackRange + 2);
      const energyDrain = nearestThreat ? 0.24 : 0.08;
      owned.hunger = Math.max(0, owned.hunger - 0.16 * dt);
      if (inBase) {
        owned.energy = Math.min(100, owned.energy + 3.2 * dt);
      } else {
        owned.energy = Math.max(0, owned.energy - energyDrain * dt);
      }
    }

    // Passive companion healing (e.g. Phoenix Ignis)
    if (def.passiveHealPerSec && !owned.resting && this.save.playerHp < this.save.playerMaxHp) {
      this.petHealAccum += def.passiveHealPerSec * bonuses.careMultiplier * dt;
      if (this.petHealAccum >= 2) {
        const healInt = Math.floor(this.petHealAccum);
        this.petHealAccum -= healInt;
        this.save.playerHp = Math.min(this.save.playerMaxHp, this.save.playerHp + healInt);
      }
    }

    // Follow offset beside survivor
    const goalX = this.px - Math.cos(this.pyaw) * 1.45 - Math.sin(this.pyaw) * 0.7;
    const goalZ = this.pz + Math.sin(this.pyaw) * 1.45 - Math.cos(this.pyaw) * 0.7;
    const distGoal = Math.hypot(goalX - this.petX, goalZ - this.petZ);

    let moveSpeed = 0;
    if (distGoal > 18) {
      this.petX = goalX;
      this.petZ = goalZ;
    } else if (distGoal > 0.45) {
      const ang = Math.atan2(goalX - this.petX, goalZ - this.petZ);
      moveSpeed = distGoal > 6 ? 10.2 : 6.4;
      this.petX += Math.sin(ang) * moveSpeed * dt;
      this.petZ += Math.cos(ang) * moveSpeed * dt;
      this.petYaw = this.lerpAngle(this.petYaw, ang, 1 - Math.exp(-10 * dt));
    } else {
      this.petYaw = this.lerpAngle(this.petYaw, this.pyaw, 1 - Math.exp(-6 * dt));
    }

    // Companion Combat Support
    if (!owned.resting) {
      const target = this.findNearestEnemy(this.petX, this.petZ, def.attackRange);
      if (target) {
        const aimAng = Math.atan2(target.x - this.petX, target.z - this.petZ);
        this.petYaw = this.lerpAngle(this.petYaw, aimAng, 1 - Math.exp(-14 * dt));

        if (this.petAttackCooldown <= 0) {
          this.petAttackCooldown = def.attackCooldown;
          this.petModel3D.attackAnimTimer = 0.28;
          const projCol = parseInt(def.projectileHex.replace('#', ''), 16) || 0xfbbf24;

          if (def.attackStyle === 'projectile') {
            this.spawnProjectile(
              true,
              this.petX + Math.sin(aimAng) * 0.45,
              0.85,
              this.petZ + Math.cos(aimAng) * 0.45,
              Math.sin(aimAng) * 42,
              Math.cos(aimAng) * 42,
              bonuses.combatAttackDamage,
              0.7,
              projCol,
              'pistol',
              def.slowTargetSec ? 'cryo' : 'standard',
              0.3,
            );
          } else {
            this.damageEnemy(
              target,
              bonuses.combatAttackDamage,
              bonuses.combatAttackDamage >= 90,
              def.slowTargetSec ? 'cryo' : 'standard',
              0.35,
            );
            this.spawnBurst(target.x, 0.9, target.z, projCol, 6);
          }
          if (def.slowTargetSec && target.hp > 0) {
            target.chillTimer = Math.max(target.chillTimer ?? 0, def.slowTargetSec);
          }
          this.grantEquippedPetXp(4);
        }
      }
    }

    this.petModel3D.root.position.set(this.petX, 0, this.petZ);
    this.petModel3D.root.rotation.y = this.petYaw;
    animatePetModel3D(this.petModel3D, dt, moveSpeed);
  }

  // =========================================================================
  // CASH DROP PICKUP & REWARDED SPIN WHEEL TOKEN SYSTEM
  // =========================================================================

  private spawnCashDrop(x: number, z: number, source: string): void {
    if (this.cashDrops.length >= 2) return;
    const mesh = createCashDropMesh(this.textures);
    const id = `cash_${Date.now().toString(36)}_${this.cashDropSeq++}`;
    mesh.position.set(x, 0.65, z);
    this.scene.add(mesh);
    this.cashDrops.push({
      id,
      source,
      x,
      y: 0.65,
      z,
      vy: 4.2,
      spin: Math.random() * Math.PI * 2,
      life: 55,
      mesh,
    });
    this.spawnBurst(x, 1.0, z, 0xfacc15, 16);
    this.notify('CASH DROP SPOTTED! Collect it to spin the Reward Wheel!', 'amber');
  }

  private updateCashDrops(dt: number): void {
    for (let i = this.cashDrops.length - 1; i >= 0; i--) {
      const cd = this.cashDrops[i];
      cd.life -= dt;
      if (cd.life <= 0) {
        this.scene.remove(cd.mesh);
        disposeObject3D(cd.mesh);
        this.cashDrops.splice(i, 1);
        continue;
      }

      if (cd.y > 0.12 || cd.vy > 0) {
        cd.vy -= 14 * dt;
        cd.y = Math.max(0.12, cd.y + cd.vy * dt);
        if (cd.y <= 0.12) cd.vy = 0;
      }

      cd.spin += dt * 2.4;
      const dist = Math.hypot(this.px - cd.x, this.pz - cd.z);
      if (dist <= 3.1) {
        const pull = 10.5 * dt;
        const ang = Math.atan2(this.px - cd.x, this.pz - cd.z);
        cd.x += Math.sin(ang) * pull;
        cd.z += Math.cos(ang) * pull;
      }

      if (dist <= 1.2) {
        this.scene.remove(cd.mesh);
        disposeObject3D(cd.mesh);
        this.cashDrops.splice(i, 1);

        this.pendingCashDrop = {
          dropId: cd.id,
          source: cd.source,
          createdAt: Date.now(),
          unlockedByAd: false,
          claimed: false,
        };
        this.clearHeldInputs();
        this.screen = 'paused';
        audioEngine.setScreenMode('paused');
        audioEngine.playChestOpen();
        saveGameSafe(this.save);
        this.emitHud();
        return;
      }

      cd.mesh.position.set(cd.x, cd.y + Math.sin(cd.spin * 1.5) * 0.08, cd.z);
      cd.mesh.rotation.y = cd.spin;
    }
  }

  public markCashDropAdUnlocked(dropId: string): boolean {
    if (!this.pendingCashDrop || this.pendingCashDrop.dropId !== dropId || this.pendingCashDrop.claimed) {
      return false;
    }
    this.pendingCashDrop = {
      ...this.pendingCashDrop,
      unlockedByAd: true,
    };
    this.emitHud();
    return true;
  }

  public claimCashDropSpinReward(dropId: string, segmentId: string): SpinWheelClaimResult | null {
    if (!this.pendingCashDrop || this.pendingCashDrop.dropId !== dropId) {
      return null;
    }
    if (!this.pendingCashDrop.unlockedByAd || this.pendingCashDrop.claimed) {
      return null;
    }
    if (!this.save.claimedSpinTokens) {
      this.save.claimedSpinTokens = [];
    }
    if (this.save.claimedSpinTokens.includes(dropId)) {
      return null;
    }

    const seg = SPIN_WHEEL_SEGMENTS.find((s) => s.id === segmentId) ?? SPIN_WHEEL_SEGMENTS[0];
    this.save.claimedSpinTokens.push(dropId);
    if (this.save.claimedSpinTokens.length > 60) {
      this.save.claimedSpinTokens = this.save.claimedSpinTokens.slice(-60);
    }
    this.pendingCashDrop = {
      ...this.pendingCashDrop,
      claimed: true,
    };

    let summary = seg.description;
    let unlockedWeaponId: string | undefined;
    let unlockedWeaponName: string | undefined;

    if (seg.rewardKind === 'coins') {
      this.save.coins += seg.amount;
      summary = `+${seg.amount.toLocaleString()} Coins added to your balance!`;
    } else if (seg.rewardKind === 'supplies') {
      this.save.inventory.ammoReserve += seg.amount;
      this.save.inventory.medkits += seg.secondaryAmount ?? 2;
      summary = `+${seg.amount} Ammo & +${seg.secondaryAmount ?? 2} Trauma Medkits secured!`;
    } else if (seg.rewardKind === 'health_boost') {
      this.save.playerHp = this.save.playerMaxHp;
      this.save.inventory.adrenalineShots += seg.secondaryAmount ?? 2;
      summary = `100% HP Restored & +${seg.secondaryAmount ?? 2} Adrenaline Injectors!`;
    } else if (seg.rewardKind === 'pet_food') {
      const pets = this.ensurePetsState();
      pets.petFood.elixir_feast = (pets.petFood.elixir_feast ?? 0) + seg.amount;
      pets.petFood.treat = (pets.petFood.treat ?? 0) + (seg.secondaryAmount ?? 2);
      summary = `+${seg.amount} Mythic Feasts & +${seg.secondaryAmount ?? 2} Vitality Biscuits!`;
    } else if (seg.rewardKind === 'crystals') {
      this.save.inventory.resources.worldCrystals += seg.amount;
      this.save.inventory.resources.bigCrystals += seg.secondaryAmount ?? 2;
      summary = `+${seg.amount} World Crystals & +${seg.secondaryAmount ?? 2} Big Crystals!`;
    } else if (seg.rewardKind === 'weapon_or_coins') {
      const candidates = Object.values(WEAPONS).filter(
        (w) =>
          !w.isMelee &&
          w.shopPrice > 0 &&
          w.minPlayerLevel <= this.save.playerLevel + 40 &&
          !this.save.inventory.ownedWeapons.includes(w.id),
      );
      if (candidates.length > 0) {
        const picked = candidates[Math.floor(Math.random() * candidates.length)];
        this.save.inventory.ownedWeapons.push(picked.id);
        this.save.inventory.weaponMag[picked.id] = picked.magSize;
        unlockedWeaponId = picked.id;
        unlockedWeaponName = picked.name;
        summary = `Unlocked ${picked.name} in your Backpack & Armory!`;
      } else {
        this.save.coins += seg.amount;
        summary = `All eligible firearms owned — credited +${seg.amount.toLocaleString()} Coins!`;
      }
    }

    audioEngine.playLevelUp();
    this.notify(`Spin Reward: ${summary}`, 'emerald');
    saveGameSafe(this.save);
    this.emitHud();

    return {
      dropId,
      segmentId: seg.id,
      label: seg.label,
      summary,
      unlockedWeaponId,
      unlockedWeaponName,
    };
  }

  public dismissCashDropModal(): void {
    this.pendingCashDrop = null;
    if (this.screen === 'paused') {
      this.screen = 'playing';
      audioEngine.setScreenMode('playing');
    }
    this.emitHud();
  }

  private updateTurret(dt: number): void {
    if (!this.world?.turretHead || !this.world.turretPos || this.save.baseUpgrades.turret < 1) return;
    this.turretCooldown = Math.max(0, this.turretCooldown - dt);
    const tp = this.world.turretPos;
    const target = this.findNearestEnemy(tp.x, tp.z, 23);
    if (!target) return;

    const ang = Math.atan2(target.x - tp.x, target.z - tp.z);
    this.world.turretHead.rotation.y = this.lerpAngle(this.world.turretHead.rotation.y, ang, 1 - Math.exp(-10 * dt));

    if (this.turretCooldown <= 0) {
      const lv = this.save.baseUpgrades.turret;
      const dmg = lv === 3 ? 95 : lv === 2 ? 55 : 30;
      this.turretCooldown = lv === 3 ? 0.35 : lv === 2 ? 0.5 : 0.72;
      this.spawnProjectile(
        true,
        tp.x + Math.sin(ang) * 0.8,
        1.25,
        tp.z + Math.cos(ang) * 0.8,
        Math.sin(ang) * 52,
        Math.cos(ang) * 52,
        dmg,
        0.7,
        0x38bdf8,
        'rifle',
      );
      audioEngine.playWeaponFire('rifle', 'rifle');
    }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      p.mesh.position.set(p.x, p.y, p.z);

      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      if (p.fromPlayer) {
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const hitRad = e.category === 'boss' ? 1.5 : e.category === 'giant' ? 1.05 : 0.72;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= hitRad) {
            p.active = false;
            p.mesh.visible = false;
            this.damageEnemy(e, p.damage, p.damage > 100, p.ammoMod, p.knockback);
            break;
          }
        }
      } else {
        if (Math.hypot(this.px - p.x, this.pz - p.z) <= 0.68) {
          p.active = false;
          p.mesh.visible = false;
          this.damagePlayer(p.damage);
        }
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    rawAmount: number,
    heavy: boolean,
    ammoMod: AmmoModId = 'standard',
    knockback = 0,
  ): void {
    const effectiveDefense = ammoMod === 'ap' ? e.defense * 0.5 : e.defense;
    const amount = Math.max(1, Math.round(rawAmount * (1 - effectiveDefense)));
    e.hp -= amount;
    e.hitFlash = 0.09;
    e.model.hitTimer = 0.18;
    if ((heavy || knockback >= 0.8) && e.category !== 'boss' && (e.staggerTimer ?? 0) <= 0 && e.hp > 0) {
      e.staggerTimer = 0.28;
      e.windupTimer = 0;
      e.windupKind = 'none';
      if (e.telegraphRing) e.telegraphRing.visible = false;
    }

    if (ammoMod === 'incendiary') {
      e.burnTimer = 4.0;
      e.burnTick = Math.min(e.burnTick ?? 0.55, 0.55);
    } else if (ammoMod === 'cryo') {
      e.chillTimer = 3.5;
    }

    if (knockback > 0 && e.category !== 'boss') {
      const kAng = Math.atan2(e.x - this.px, e.z - this.pz);
      e.x += Math.sin(kAng) * knockback * 0.55;
      e.z += Math.cos(kAng) * knockback * 0.55;
      e.model.root.position.set(e.x, 0, e.z);
    }

    this.spawnBurst(
      e.x,
      1.25,
      e.z,
      ammoMod === 'incendiary' ? 0xf97316 : ammoMod === 'cryo' ? 0x38bdf8 : 0xf87171,
      heavy ? 8 : 6,
    );
    audioEngine.playHitEnemy(heavy);

    if (this.cachedSettings.gameplay.damageNumbers) {
      if (this.damagePopups.length >= 24) this.damagePopups.shift();
      this.damagePopups.push({
        id: this.nextPopupId++,
        worldX: e.x + (Math.random() - 0.5) * 0.6,
        worldY: e.category === 'boss' ? 2.6 : e.category === 'giant' ? 2.1 : 1.7,
        worldZ: e.z + (Math.random() - 0.5) * 0.4,
        amount,
        crit: heavy || amount >= 110,
        color:
          ammoMod === 'incendiary'
            ? '#fb923c'
            : ammoMod === 'cryo'
            ? '#38bdf8'
            : heavy || amount >= 110
            ? '#fbbf24'
            : '#f8fafc',
        age: 0,
      });
    }

    if (e.hp > 0) return;

    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    if (e.telegraphRing) this.scene.remove(e.telegraphRing);
    if (e.specialRing) {
      this.scene.remove(e.specialRing);
      e.specialRing.geometry.dispose();
      (e.specialRing.material as THREE.Material).dispose();
    }

    audioEngine.playZombieDeath(e.category);

    // Kill Combo Momentum
    this.comboCount += 1;
    this.comboTimer = 4.8;
    const comboMult = this.getComboMultiplier();
    const comboRewardBoost = 1 + (comboMult - 1) * 0.35;
    if (this.comboCount === 3 || this.comboCount === 8 || this.comboCount === 15 || (this.comboCount > 15 && this.comboCount % 5 === 0)) {
      audioEngine.playKillCombo(this.comboCount);
    }

    // Articulated lightweight ragdoll collapse driven by impact direction
    const deathAng = Math.atan2(e.x - this.px, e.z - this.pz);
    const kbSpd = (heavy ? 5.2 : 3.1) * (e.category === 'boss' ? 0.45 : e.category === 'giant' ? 0.72 : 1.0);
    const fallDir = Math.random() < 0.72 ? -1 : 1; // bias backward collapse away from fire
    this.dyingEnemies.push({
      model: e.model,
      vx: Math.sin(deathAng) * kbSpd,
      vy: (heavy ? 2.4 : 1.4) + Math.random() * 0.8,
      vz: Math.cos(deathAng) * kbSpd,
      angVelX: fallDir * (4.2 + Math.random() * 2.2),
      angVelY: (Math.random() - 0.5) * 3.4,
      angVelZ: (Math.random() - 0.5) * 2.6,
      rotX: 0,
      rotZ: 0,
      groundY: e.y ?? 0,
      timer: e.category === 'boss' ? 2.1 : 1.5,
      maxTimer: e.category === 'boss' ? 2.1 : 1.5,
      fallDir,
      settled: false,
    });
    if (this.dyingEnemies.length > 16) {
      const oldest = this.dyingEnemies.shift();
      if (oldest) this.scene.remove(oldest.model.root);
    }

    if (heavy || e.category === 'boss' || e.category === 'giant') {
      this.hitstopTimer = e.category === 'boss' ? 0.06 : 0.032;
      if (this.cachedSettings.gameplay.cameraShake) {
        this.camShake = Math.max(this.camShake, e.category === 'boss' ? 0.45 : 0.2);
      }
    }

    if (e.category === 'boss' || e.milestoneLevel) {
      this.slowMoTimer = 0.85;
      audioEngine.playSlowMoPulse();
    }

    this.save.killsTotal += 1;
    const storageCoinBonus = this.save.baseUpgrades.storage >= 3 ? 1.25 : 1.0;
    const nightRewardMult = e.isNightSpawn ? 1.45 : 1.0;
    const nightmareMult = this.save.nightmareMode && this.save.currentZone.startsWith('dungeon_') ? 2.2 : 1.0;

    if (e.isTutorialEnemy && this.tutorialActive && this.tutorialStep === 2) {
      this.advanceTutorialStep(3);
    }

    if (e.isSandBurrower) {
      this.save.coins += 65;
      this.grantXp(Math.round(130 * comboRewardBoost));
      this.spawnDrop('worldCrystals', 1, e.x, e.z);
      this.spawnBurst(e.x, 1.0, e.z, 0xfbbf24, 16);
      this.notify('Desert Burrower defeated! Dropped a World Crystal + 65 Coins!', 'amber');
    }

    // Early-Game Mini-Boss (The Scrapyard Enforcer)
    if (e.isEarlyMiniBoss) {
      this.save.earlyMiniBossDefeated = true;
      const coinGain = Math.round(180 * storageCoinBonus * comboRewardBoost);
      this.save.coins += coinGain;
      this.save.inventory.ammoReserve += 30;
      this.save.inventory.medkits += 1;
      this.grantXp(Math.round(350 * comboRewardBoost));
      this.playerModel.victoryTimer = 1.4;
      this.spawnResourceDropsForEnemy(e);
      this.advanceQuestObjective('kill_any', 1);
      this.advanceQuestObjective('kill_giant', 1);
      this.notify(`MINI-BOSS DEFEATED: ${e.name}! +${coinGain} Coins & +350 XP!`, 'amber');
      audioEngine.playLevelUp();
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }

    // 25-Level Milestone Boss Defeat
    if (e.milestoneLevel) {
      const m = e.milestoneLevel;
      const mDef = getMilestoneBossDef(m);
      if (!this.save.defeatedMilestoneBosses.includes(m)) {
        this.save.defeatedMilestoneBosses.push(m);
      }
      this.bossWarning = null;
      this.bossWarningTimer = 0;

      const cReward = Math.round(mDef.coinReward * storageCoinBonus * comboRewardBoost);
      this.save.coins += cReward;
      this.save.inventory.ammoReserve += 30;
      this.save.inventory.medkits += 1;
      this.grantXp(Math.round(mDef.xpReward * comboRewardBoost));
      this.playerModel.victoryTimer = 1.6;
      this.spawnResourceDropsForEnemy(e);
      this.notify(`MILESTONE BOSS DEFEATED (LV ${m}): +${cReward} Coins & +${mDef.xpReward} XP!`, 'amber');
      audioEngine.playLevelUp();
      audioEngine.setSceneMood(this.save.currentZone, false, this.save.story.worldCured);
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }

    const dungeonDef = DUNGEONS.find((d) => d.id === this.save.currentZone);
    const dungeonScale = dungeonDef ? 1 + dungeonDef.number * 1.65 : 1.0;

    // Normal & dungeon kills grant XP + 3D Crystal/Resource Drops (sell drops in Backpack for Coins!)
    const baseXp =
      e.category === 'boss'
        ? 18500
        : e.category === 'giant'
        ? 395
        : e.category === 'intelligent'
        ? 142
        : 50;

    if (Math.random() < 0.35) {
      this.save.inventory.ammoReserve += e.category === 'giant' ? 18 : 9;
    }
    this.grantXp(Math.round(baseXp * dungeonScale * nightRewardMult * comboRewardBoost * nightmareMult));

    // Spawn 3D world crystal & resource drops (double drops on Nightmare Mode!)
    this.spawnResourceDropsForEnemy(e);
    if (nightmareMult > 1) {
      this.spawnResourceDropsForEnemy(e);
    }

    this.advanceQuestObjective('kill_any', 1);
    if (e.category === 'intelligent') this.advanceQuestObjective('kill_intelligent', 1);
    if (e.category === 'giant') this.advanceQuestObjective('kill_giant', 1);
    if (e.category === 'boss') {
      this.save.story.bossesDefeated[this.save.currentZone] = true;
      this.advanceQuestObjective('clear_dungeon_boss', 1, undefined, false, this.save.currentZone);
      this.playerModel.victoryTimer = 1.4;
      this.rollBossGearDrop();
      // Loot Fountain extra payout
      this.save.coins += Math.round((dungeonDef?.number ?? 1) * 140 * comboRewardBoost);
      this.spawnDrop('worldCrystals', 2, e.x + 1.1, e.z);
      this.spawnDrop('bigCrystals', 1, e.x - 1.1, e.z);
      this.notify(`BOSS DEFEATED: ${e.name}! Loot Fountain unleashed!`, 'amber');
      audioEngine.setSceneMood(this.save.currentZone, false, this.save.story.worldCured);
      saveGameSafe(this.save);
    }

    this.spawnBurst(e.x, 1.1, e.z, 0xf59e0b, e.category === 'boss' ? 28 : 12);

    // Rare Cash Drop spawn scaled by Pet Luck + guaranteed early introduction encounter
    const { bonuses: petLuckCtx } = this.getEquippedPetContext();
    const luckRateBonus = petLuckCtx.luckBonus * 0.0014;
    this.killsSinceLastCashDrop += 1;
    const cashChance =
      e.category === 'boss'
        ? 0.45
        : e.category === 'giant'
        ? 0.14 + luckRateBonus
        : 0.045 + luckRateBonus;
    const guaranteedFirst = this.killsSinceLastCashDrop >= 7 && (this.save.claimedSpinTokens?.length ?? 0) === 0;
    if (!this.pendingCashDrop && (guaranteedFirst || Math.random() < cashChance)) {
      this.killsSinceLastCashDrop = 0;
      this.spawnCashDrop(e.x + 0.4, e.z - 0.3, e.name);
    }

    if (this.raidActive && !this.enemies.some((en) => en.isRaider)) {
      this.raidActive = false;
      this.save.coins += 260;
      this.grantXp(850);
      this.notify('Base Raid Repelled! +260 Coins & +850 XP!', 'emerald');
      saveGameSafe(this.save);
    }

    // Track World Event Bosses & Blood Moon Hunts
    const activeEv = this.save.worldEvents?.activeEvent;
    if (activeEv) {
      if (
        (activeEv.id === 'mutant_hunt' || activeEv.id === 'zombie_king') &&
        e.worldEventId === activeEv.id &&
        e.category === 'boss'
      ) {
        activeEv.bossDefeated = true;
        activeEv.progress = activeEv.goal;
        this.completeWorldEventSuccess();
      } else if (activeEv.id === 'blood_moon') {
        activeEv.progress = Math.min(activeEv.goal, activeEv.progress + 1);
        if (activeEv.progress >= activeEv.goal) {
          this.completeWorldEventSuccess();
        }
      }
    }
  }

  private rollBossGearDrop(): void {
    // Low-probability Rare Weapon drop (~18%) and Special Armour drop (~18%) from Dungeon Bosses
    if (Math.random() < 0.18) {
      const candidateWeapons = Object.values(WEAPONS).filter(
        (w) =>
          !w.isMelee &&
          w.shopPrice > 0 &&
          w.minPlayerLevel <= this.save.playerLevel + 50 &&
          !this.save.inventory.ownedWeapons.includes(w.id),
      );
      if (candidateWeapons.length > 0) {
        const picked = candidateWeapons[Math.floor(Math.random() * candidateWeapons.length)];
        this.save.inventory.ownedWeapons.push(picked.id);
        this.save.inventory.weaponMag[picked.id] = picked.magSize;
        this.notify(`BOSS GEAR DROP! Unlocked ${picked.name}!`, 'emerald');
      }
    }
    if (Math.random() < 0.18) {
      const candidateArmours = Object.values(ARMOURS).filter(
        (a) =>
          a.shopPrice > 0 &&
          a.minPlayerLevel <= this.save.playerLevel + 50 &&
          !this.save.inventory.ownedArmour.includes(a.id),
      );
      if (candidateArmours.length > 0) {
        const picked = candidateArmours[Math.floor(Math.random() * candidateArmours.length)];
        this.save.inventory.ownedArmour.push(picked.id);
        this.notify(`BOSS ARMOUR DROP! Unlocked ${picked.name}!`, 'blue');
      }
    }
  }

  private spawnResourceDropsForEnemy(e: EnemyEntity): void {
    const dungeonDef = DUNGEONS.find((d) => d.id === this.save.currentZone);
    const dungeonKey = dungeonDef?.collectibleKey;
    const secondaryKey = dungeonDef?.secondaryCollectibleKey;

    const dropQueue: { key: ResourceKey; amount: number }[] = [];

    if (e.milestoneLevel) {
      dropQueue.push({ key: 'bigCrystals', amount: 1 });
      dropQueue.push({ key: 'worldCrystals', amount: 3 });
      dropQueue.push({ key: 'zombieCore', amount: 2 });
      dropQueue.push({ key: 'manaCrystals', amount: e.milestoneLevel >= 250 ? 2 : 1 });
      dropQueue.push({ key: 'scrap', amount: 3 });
    } else if (e.category === 'boss') {
      const bigCount = 2 + Math.floor(Math.random() * 3); // 2-4 Big Crystals
      for (let i = 0; i < bigCount; i++) {
        dropQueue.push({ key: 'bigCrystals', amount: 1 });
      }
      const essenceTotal = 5 + Math.floor(Math.random() * 4); // 5-8 dungeon essences
      dropQueue.push({ key: dungeonKey ?? 'manaCrystals', amount: Math.ceil(essenceTotal / 2) });
      dropQueue.push({ key: secondaryKey ?? dungeonKey ?? 'manaCrystals', amount: Math.floor(essenceTotal / 2) });
      dropQueue.push({ key: 'zombieCore', amount: 2 });
    } else if (e.category === 'giant') {
      dropQueue.push({ key: dungeonKey ?? 'worldCrystals', amount: 2 });
      dropQueue.push({ key: 'zombieCore', amount: 1 });
      dropQueue.push({ key: 'scrap', amount: 2 });
    } else if (e.category === 'intelligent') {
      if (Math.random() < 0.88 || e.isNightSpawn) {
        const key: ResourceKey = dungeonKey && Math.random() < 0.65 ? dungeonKey : Math.random() < 0.5 ? 'worldCrystals' : 'zombieCore';
        dropQueue.push({ key, amount: 1 });
      }
    } else {
      const petLuckDropBonus = this.getEquippedPetContext().bonuses.luckBonus * 0.0025;
      const chance = Math.min(0.95, (e.isNightSpawn ? 0.88 : 0.68) + petLuckDropBonus);
      if (Math.random() < chance) {
        const roll = Math.random();
        const key: ResourceKey =
          dungeonKey && roll < 0.55
            ? dungeonKey
            : roll < 0.4
            ? 'worldCrystals'
            : roll < 0.62
            ? 'scrap'
            : roll < 0.78
            ? 'wood'
            : roll < 0.9
            ? 'herbs'
            : 'zombieCore';
        dropQueue.push({ key, amount: 1 });
      }
    }

    for (const item of dropQueue) {
      this.spawnDrop(item.key, item.amount, e.x + (Math.random() - 0.5) * 1.4, e.z + (Math.random() - 0.5) * 1.4);
    }
  }

  private spawnDrop(resourceKey: ResourceKey, amount: number, x: number, z: number): void {
    const d = this.drops.find((item) => !item.active);
    if (!d) return;
    const def = RESOURCES[resourceKey];
    const colHex = parseInt((def?.colorHex || '#fbbf24').replace('#', ''), 16);
    const shape = def?.dropShape ?? 'crate';

    d.active = true;
    d.resourceKey = resourceKey;
    d.amount = amount;
    d.x = x;
    d.y = 0.7;
    d.z = z;
    d.vy = 3.6;
    d.life = 45;
    d.mesh.geometry = this.dropGeometries.geometries[shape];
    d.mesh.scale.setScalar(shape === 'bigCrystal' ? 1.25 : 1.0);
    const mat = d.mesh.material as THREE.MeshStandardMaterial;
    mat.color.setHex(colHex);
    mat.emissive.setHex(colHex);
    mat.emissiveIntensity = shape === 'bigCrystal' ? 1.35 : 0.9;
    d.mesh.position.set(x, d.y, z);
    d.mesh.visible = true;
  }

  private updateDrops(dt: number): void {
    for (const d of this.drops) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }

      if (d.y > 0.42 || d.vy > 0) {
        d.vy -= 14 * dt;
        d.y = Math.max(0.42, d.y + d.vy * dt);
        if (d.y <= 0.42) d.vy = 0;
      }

      d.spin += dt * 3.0;
      const autoPickup = this.save.settings?.gameplay.autoPickupLoot ?? true;
      const dist = Math.hypot(this.px - d.x, this.pz - d.z);
      if (autoPickup && dist <= 3.0) {
        const pull = 10.5 * dt;
        const ang = Math.atan2(this.px - d.x, this.pz - d.z);
        d.x += Math.sin(ang) * pull;
        d.z += Math.cos(ang) * pull;
      }

      if (dist <= (autoPickup ? 1.05 : 0.9)) {
        d.active = false;
        d.mesh.visible = false;
        this.save.inventory.resources[d.resourceKey] = (this.save.inventory.resources[d.resourceKey] ?? 0) + d.amount;
        this.advanceQuestObjective('collect_resource', d.amount, d.resourceKey);
        const def = RESOURCES[d.resourceKey];
        const colHex = parseInt((def?.colorHex || '#fbbf24').replace('#', ''), 16);
        this.spawnBurst(this.px, 0.9, this.pz, colHex, 7);
        audioEngine.playUiClick();
        this.notify(`+${d.amount} ${def?.name ?? d.resourceKey}`, 'amber');
        continue;
      }

      d.mesh.position.set(d.x, d.y + Math.sin(d.spin * 1.4) * 0.1, d.z);
      d.mesh.rotation.y = d.spin;
    }
  }

  private updateDyingEnemies(dt: number): void {
    for (let i = this.dyingEnemies.length - 1; i >= 0; i--) {
      const d = this.dyingEnemies[i];
      if (!stepZombieRagdoll(d, dt)) {
        this.scene.remove(d.model.root);
        this.dyingEnemies.splice(i, 1);
      }
    }
  }

  private updateDamagePopups(dt: number): void {
    for (let i = this.damagePopups.length - 1; i >= 0; i--) {
      const pop = this.damagePopups[i];
      pop.age += dt;
      pop.worldY += dt * 1.35;
      if (pop.age >= 0.72) {
        this.damagePopups.splice(i, 1);
      }
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.invulnTimer > 0) return;
    const armour = ARMOURS[this.save.inventory.equippedArmour];
    const effectiveProtection = this.save.inventory.armourCondition > 0 ? armour.protection : 0;
    const finalDmg = Math.max(2, Math.round(rawDmg * (1 - effectiveProtection)));

    if (this.save.inventory.armourCondition > 0 && effectiveProtection > 0) {
      this.save.inventory.armourCondition = Math.max(0, this.save.inventory.armourCondition - Math.max(1, Math.round(rawDmg * 0.2)));
    }

    this.save.playerHp = Math.max(0, this.save.playerHp - finalDmg);
    this.playerHitFlash = 0.16;
    this.playerModel.hitTimer = 0.22;
    if (this.cachedSettings.gameplay.cameraShake) {
      this.camShake = Math.max(this.camShake, 0.22);
    }
    if (this.cachedSettings.controls.vibration && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(45);
      } catch {
        // ignore vibration unsupported
      }
    }
    audioEngine.playPlayerHurt();

    if (this.save.playerHp <= 0) {
      this.screen = 'dead';
      this.clearHeldInputs();
      this.emitHud();
    }
  }

  private updateSpawnersAndRaids(dt: number): void {
    if (!this.world || this.save.story.worldCured) return;

    this.world.spawns.forEach((sp, i) => {
      if (sp.category === 'boss') return;
      const nearbyCount = this.enemies.filter((e) => !e.isRaider && Math.hypot(e.x - sp.x, e.z - sp.z) < 16).length;
      if (nearbyCount === 0) {
        this.spawnTimers[i] += dt;
        if (this.spawnTimers[i] >= sp.respawnDelay) {
          this.spawnTimers[i] = 0;
          this.spawnEnemyAt(sp.x, sp.z, sp.category, this.save.currentZone, false);
        }
      }
    });

    if (this.save.currentZone === 'overworld' && !this.raidActive && this.save.playerLevel >= 2) {
      this.raidCooldown -= dt;
      if (this.raidCooldown <= 0) {
        this.raidCooldown = 85;
        this.raidActive = true;
        const count = Math.min(6, 3 + Math.floor(this.save.playerLevel / 80));
        for (let r = 0; r < count; r++) {
          const ang = (r / count) * Math.PI * 2;
          const cat: EnemyCategory = r === 0 && this.save.playerLevel >= 12 ? 'intelligent' : 'normal';
          this.spawnEnemyAt(Math.cos(ang) * 24, Math.sin(ang) * 24, cat, 'overworld', true);
        }
        this.notify('BASE UNDER ATTACK! Defend your shelter!', 'red');
      }
    }
  }

  private updateBasePassiveRecovery(dt: number): void {
    if (this.save.currentZone !== 'overworld') return;
    const inBase = Math.hypot(this.px, this.pz) < 12;
    if (!inBase) return;

    const gardenLv = this.save.baseUpgrades.garden ?? 0;
    const gardenHealRate = gardenLv >= 3 ? 3.0 : gardenLv >= 2 ? 1.5 : 0;
    const medHealRate = this.save.baseUpgrades.medical >= 1 ? this.save.baseUpgrades.medical * 4.5 : 0;
    const totalHealRate = medHealRate + gardenHealRate;
    if (totalHealRate > 0 && this.save.playerHp < this.save.playerMaxHp) {
      this.save.playerHp = Math.min(this.save.playerMaxHp, this.save.playerHp + totalHealRate * dt);
    }
    if (this.save.baseUpgrades.storage >= 2 && Math.random() < dt * 0.45) {
      this.save.inventory.ammoReserve += 1;
    }
  }

  private updateCamera(dt: number): void {
    if (this.introActive) {
      const p = THREE.MathUtils.clamp(this.introTime / 13.5, 0, 1);
      if (p < 0.28) {
        const k = p / 0.28;
        _camGoal.set(THREE.MathUtils.lerp(24, 15, k), 12.5, THREE.MathUtils.lerp(28, 18, k));
        _lookGoal.set(THREE.MathUtils.lerp(18, 8, k), 1.4, THREE.MathUtils.lerp(18, 6, k));
      } else if (p < 0.56) {
        const k = (p - 0.28) / 0.28;
        _camGoal.set(THREE.MathUtils.lerp(15, -14, k), 13.2, THREE.MathUtils.lerp(18, 12, k));
        _lookGoal.set(THREE.MathUtils.lerp(8, 0, k), 1.8, THREE.MathUtils.lerp(6, -3.5, k));
      } else if (p < 0.82) {
        const k = (p - 0.56) / 0.26;
        _camGoal.set(THREE.MathUtils.lerp(-14, 10, k), 14.5, THREE.MathUtils.lerp(12, 16, k));
        _lookGoal.set(THREE.MathUtils.lerp(0, this.px, k), 1.4, THREE.MathUtils.lerp(-3.5, this.pz, k));
      } else {
        const k = (p - 0.82) / 0.18;
        const aspectBonus = THREE.MathUtils.clamp((this.camera.aspect - 1.35) * 2.4, 0, 2.8);
        _camGoal.set(
          THREE.MathUtils.lerp(10, this.px + 4.4 + aspectBonus * 0.45, k),
          THREE.MathUtils.lerp(14.5, 14.2 + aspectBonus * 0.35, k),
          THREE.MathUtils.lerp(16, this.pz + 13.4 + aspectBonus * 0.65, k),
        );
        _lookGoal.set(this.px, 1.1, this.pz);
      }
      this.camPos.lerp(_camGoal, 1 - Math.exp(-3.5 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(_lookGoal);
      this.keyLight.position.set(
        this.px + this.keyLightOffsetX,
        this.keyLightOffsetY,
        this.pz + this.keyLightOffsetZ,
      );
      this.keyLight.target.position.set(this.px, 0, this.pz);
      return;
    }

    const camSens = this.save.settings?.controls.cameraSensitivity ?? 1.0;
    const aimOffset = this.mouseAim || this.touchAim ? 1.6 : 0.45;
    const targetX = this.px + Math.sin(this.pyaw) * aimOffset;
    const targetZ = this.pz + Math.cos(this.pyaw) * aimOffset;

    // Horizontal Y-axis orbit ONLY (camYaw), locked ergonomic isometric pitch (0.72), zero Z roll
    const aspectBonus = THREE.MathUtils.clamp((this.camera.aspect - 1.35) * 2.4, 0, 2.8);
    const baseDist = (19.6 + aspectBonus * 0.85) * this.camZoom;
    const horizDist = Math.cos(this.camPitch) * baseDist;
    const height = Math.sin(this.camPitch) * baseDist + 1.4;
    const camOffX = Math.sin(this.camYaw) * horizDist;
    const camOffZ = Math.cos(this.camYaw) * horizDist;
    _camGoal.set(
      targetX + camOffX,
      height + this.py * 0.35,
      targetZ + camOffZ,
    );

    // Anti-clipping camera occlusion check throttled to every 3rd frame or >0.18m motion for higher FPS
    if (this.cameraOccludersList.length > 0) {
      this.camRayTick += 1;
      const movedRay = Math.hypot(this.px - this.lastCamRayX, this.pz - this.lastCamRayZ) > 0.18;
      if (this.camRayTick % 3 === 0 || movedRay) {
        this.lastCamRayX = this.px;
        this.lastCamRayZ = this.pz;
        _rayOrigin.set(this.px, this.py + 1.4, this.pz);
        _rayDir.subVectors(_camGoal, _rayOrigin);
        const maxDist = _rayDir.length();
        this.lastCamPullRatio = 1.0;
        if (maxDist > 0.5) {
          _rayDir.divideScalar(maxDist);
          _raycaster.set(_rayOrigin, _rayDir);
          _raycaster.far = maxDist;
          const hits = _raycaster.intersectObjects(this.cameraOccludersList, false);
          if (hits.length > 0 && hits[0].distance > 2.5 && hits[0].distance < maxDist - 0.6) {
            const safeDist = Math.max(5.5, hits[0].distance - 0.7);
            this.lastCamPullRatio = safeDist / maxDist;
          }
        }
      }
      if (this.lastCamPullRatio < 0.999) {
        _rayOrigin.set(this.px, this.py + 1.4, this.pz);
        _camGoal.lerpVectors(_rayOrigin, _camGoal, this.lastCamPullRatio);
        _camGoal.y = Math.max(_camGoal.y, 11.2 + (1 - this.lastCamPullRatio) * 3.5);
      }
    }

    const lambda = 9.0 + camSens * 1.4;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _camGoal.x, lambda, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _camGoal.y, lambda, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _camGoal.z, lambda, dt);

    let sx = 0;
    let sy = 0;
    if (this.camShake > 0.005) {
      if (this.cachedSettings.gameplay.cameraShake) {
        sx = (Math.random() - 0.5) * this.camShake;
        sy = (Math.random() - 0.5) * this.camShake;
      }
      this.camShake = Math.max(0, this.camShake - dt * 1.8);
    }

    this.camera.up.set(0, 1, 0);
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    _lookGoal.set(targetX, 1.0 + this.py * 0.4, targetZ);
    this.camera.lookAt(_lookGoal);

    this.keyLight.position.set(
      this.px + this.keyLightOffsetX,
      this.keyLightOffsetY,
      this.pz + this.keyLightOffsetZ,
    );
    this.keyLight.target.position.set(this.px, 0, this.pz);
  }

  private resolveCollisions(): void {
    if (!this.world) return;
    const pRadius = 0.48;

    const dist = Math.hypot(this.px, this.pz);
    if (dist > this.world.walkRadius) {
      const s = this.world.walkRadius / dist;
      this.px *= s;
      this.pz *= s;
    }

    for (const c of this.mergedCircleColliders) {
      const dx = this.px - c.x;
      const dz = this.pz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = pRadius + c.radius;
      if (d < minD && d > 0.0001) {
        const push = (minD - d) / d;
        this.px += dx * push;
        this.pz += dz * push;
      }
    }

    for (const b of this.mergedBoxColliders) {
      const closestX = Math.max(b.minX, Math.min(this.px, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.pz, b.maxZ));
      const dx = this.px - closestX;
      const dz = this.pz - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < pRadius * pRadius && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        const push = (pRadius - d) / d;
        this.px += dx * push;
        this.pz += dz * push;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // POOL & VISUAL HELPERS + THROWABLES, TRAPS, ENCOUNTERS, ARENA
  // ---------------------------------------------------------------------------

  private spawnProjectile(
    fromPlayer: boolean,
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
    life: number,
    colorHex: number,
    kind: ProjectileKind = 'pistol',
    ammoMod: AmmoModId = 'standard',
    knockback = 0,
  ): void {
    const p = this.projectiles.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.fromPlayer = fromPlayer;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vz = vz;
    p.damage = damage;
    p.life = life;
    p.ammoMod = ammoMod;
    p.knockback = knockback;
    p.mesh.geometry = this.projectileGeometries.geometries[kind];
    p.mesh.rotation.y = Math.atan2(vx, vz);
    p.mesh.scale.set(1, 1, kind === 'sniper' ? 1.25 : 1);
    (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    p.mesh.position.set(x, y, z);
    p.mesh.visible = true;
  }

  private clearTransientCombatObjects(): void {
    for (const g of this.thrownGadgets) {
      this.scene.remove(g.mesh);
    }
    this.thrownGadgets = [];
    for (const fp of this.firePools) {
      this.scene.remove(fp.mesh);
      fp.mesh.geometry.dispose();
      (fp.mesh.material as THREE.Material).dispose();
    }
    this.firePools = [];
    for (const dc of this.decoys) {
      this.scene.remove(dc.mesh);
    }
    this.decoys = [];
    if (this.merchantEntity) {
      this.scene.remove(this.merchantEntity.model.root);
      this.merchantEntity = null;
    }
    if (this.strandedEntity) {
      this.scene.remove(this.strandedEntity.model.root);
      this.strandedEntity = null;
    }
    this.playerRootTimer = 0;
    if (this.playerRootMesh) {
      this.scene.remove(this.playerRootMesh);
      this.playerRootMesh = null;
    }
    for (const c of this.enemyCrescents) {
      this.scene.remove(c.mesh);
      c.mesh.geometry.dispose();
      (c.mesh.material as THREE.Material).dispose();
    }
    this.enemyCrescents = [];
    for (const p of this.enemyHazardPools) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    this.enemyHazardPools = [];
    for (const b of this.enemyBeams) {
      this.scene.remove(b.mesh);
      this.scene.remove(b.telegraphMesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
      b.telegraphMesh.geometry.dispose();
      (b.telegraphMesh.material as THREE.Material).dispose();
    }
    this.enemyBeams = [];
  }

  private updateThrownGadgets(dt: number): void {
    for (let i = this.thrownGadgets.length - 1; i >= 0; i--) {
      const g = this.thrownGadgets[i];
      g.vy -= 18 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      g.mesh.position.set(g.x, Math.max(0.15, g.y), g.z);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;
      if (g.y <= 0.18) {
        this.scene.remove(g.mesh);
        this.thrownGadgets.splice(i, 1);
        this.detonateGadget(g.kind, g.x, g.z);
      }
    }

    const inRain = this.save.currentZone === 'overworld' && this.visualWeather === 'rain';
    for (let i = this.firePools.length - 1; i >= 0; i--) {
      const fp = this.firePools[i];
      fp.remaining -= dt * (inRain ? 1.65 : 1.0);
      fp.tickTimer -= dt;
      fp.mesh.rotation.z += dt * 0.9;
      (fp.mesh.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(fp.remaining / 6.0, 0.15, 0.72);
      if (fp.tickTimer <= 0) {
        fp.tickTimer = 0.55;
        this.spawnBurst(fp.x + (Math.random() - 0.5) * 2.2, 0.25, fp.z + (Math.random() - 0.5) * 2.2, 0xf97316, 4);
        const tickDmg = Math.max(24, Math.round(30 + this.save.playerLevel * 0.55));
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(e.x - fp.x, e.z - fp.z) <= 3.9) {
            this.damageEnemy(e, tickDmg, false, 'incendiary', 0);
          }
        }
      }
      if (fp.remaining <= 0) {
        this.scene.remove(fp.mesh);
        fp.mesh.geometry.dispose();
        (fp.mesh.material as THREE.Material).dispose();
        this.firePools.splice(i, 1);
      }
    }

    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const dc = this.decoys[i];
      dc.remaining -= dt;
      dc.pulseTimer -= dt;
      if (dc.pulseTimer <= 0) {
        dc.pulseTimer = 0.65;
        this.spawnBurst(dc.x, 0.5, dc.z, 0x38bdf8, 5);
      }
      if (dc.remaining <= 0) {
        this.scene.remove(dc.mesh);
        this.decoys.splice(i, 1);
      }
    }
  }

  private detonateGadget(kind: ThrowableId, gx: number, gz: number): void {
    if (kind === 'grenade') {
      audioEngine.playExplosion();
      this.spawnBurst(gx, 0.7, gz, 0xf97316, 26);
      this.spawnBurst(gx, 1.0, gz, 0xfbbf24, 16);
      if (this.cachedSettings.gameplay.cameraShake) {
        this.camShake = Math.max(this.camShake, 0.42);
      }
      const dmg = Math.max(185, Math.round(180 + this.save.playerLevel * 3.8));
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        const d = Math.hypot(e.x - gx, e.z - gz);
        if (d <= 5.8) {
          const falloff = 1 - (d / 5.8) * 0.45;
          this.damageEnemy(e, Math.round(dmg * falloff), true, 'ap', 1.6);
        }
      }
    } else if (kind === 'molotov') {
      audioEngine.playExplosion();
      this.spawnBurst(gx, 0.6, gz, 0xf97316, 20);
      const geo = new THREE.RingGeometry(0.4, 3.8, 22);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(gx, 0.08, gz);
      this.scene.add(mesh);
      this.firePools.push({ x: gx, z: gz, remaining: 6.0, tickTimer: 0.1, mesh });
    } else {
      const flareMesh = createThrowableModel('decoy');
      flareMesh.position.set(gx, 0.12, gz);
      this.scene.add(flareMesh);
      this.spawnBurst(gx, 0.5, gz, 0x38bdf8, 12);
      this.decoys.push({ x: gx, z: gz, remaining: 8.0, pulseTimer: 0.4, mesh: flareMesh });
    }
  }

  private updateBaseTraps(dt: number): void {
    if (this.save.currentZone !== 'overworld' || !this.world) return;
    if (this.world.shockPylons && this.world.shockPylons.length > 0) {
      this.trapZapTimer -= dt;
      if (this.trapZapTimer <= 0) {
        this.trapZapTimer = 2.0;
        const rainBoost = this.visualWeather === 'rain' ? 1.35 : 1.0;
        const shockDmg = Math.round((48 + this.save.playerLevel * 0.8) * rainBoost);
        for (const sp of this.world.shockPylons) {
          const target = this.findNearestEnemy(sp.x, sp.z, 7.2);
          if (target) {
            this.spawnBurst(sp.x, 1.8, sp.z, 0x38bdf8, 6);
            this.spawnBurst(target.x, 1.1, target.z, 0x38bdf8, 8);
            audioEngine.playZap();
            this.damageEnemy(target, shockDmg, rainBoost > 1, 'cryo', 0);
          }
        }
      }
    }

    if (this.world.mines && this.world.mines.length > 0) {
      for (const m of this.world.mines) {
        if (!m.armed) continue;
        const triggerEnemy = this.enemies.find((e) => Math.hypot(e.x - m.x, e.z - m.z) <= 2.1);
        if (triggerEnemy) {
          m.armed = false;
          m.mesh.visible = false;
          if (this.save.baseTraps && this.save.baseTraps.mines > 0) {
            this.save.baseTraps.mines -= 1;
          }
          audioEngine.playExplosion();
          this.spawnBurst(m.x, 0.8, m.z, 0xef4444, 24);
          const mineDmg = Math.round(220 + this.save.playerLevel * 3.4);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (Math.hypot(e.x - m.x, e.z - m.z) <= 4.8) {
              this.damageEnemy(e, mineDmg, true, 'ap', 1.5);
            }
          }
        }
      }
    }
  }

  private updateRoadsideEncounters(dt: number): void {
    if (this.save.currentZone !== 'overworld' || this.save.story.worldCured || !this.world) return;

    if (this.merchantEntity) {
      this.merchantEntity.timer -= dt;
      this.merchantEntity.model.root.rotation.y = Math.atan2(
        this.px - this.merchantEntity.x,
        this.pz - this.merchantEntity.z,
      );
      animateHumanoid(this.merchantEntity.model, dt, 0, true, false, false, true, 0);
      if (this.merchantEntity.timer <= 0) {
        this.scene.remove(this.merchantEntity.model.root);
        this.merchantEntity = null;
        this.world.interactives = this.world.interactives.filter((n) => n.kind !== 'merchant');
      }
    }

    if (this.strandedEntity) {
      this.strandedEntity.timer -= dt;
      this.strandedEntity.model.root.rotation.y = Math.atan2(
        this.px - this.strandedEntity.x,
        this.pz - this.strandedEntity.z,
      );
      animateHumanoid(this.strandedEntity.model, dt, 0, true, false, false, false, 0);
      if (this.strandedEntity.timer <= 0) {
        this.scene.remove(this.strandedEntity.model.root);
        this.strandedEntity = null;
        this.world.interactives = this.world.interactives.filter((n) => n.kind !== 'stranded');
      }
    }

    if (this.merchantEntity || this.strandedEntity) return;
    this.encounterTimer -= dt;
    if (this.encounterTimer <= 0) {
      this.encounterTimer = 95;
      const spots: [number, number][] = [[-22, 16], [24, -14], [-18, -28], [28, 22]];
      const spot = spots[Math.floor(Math.random() * spots.length)];
      if (Math.random() < 0.55) {
        const model = createWanderingMerchantModel(this.textures);
        model.root.position.set(spot[0], 0, spot[1]);
        this.scene.add(model.root);
        this.merchantEntity = { model, x: spot[0], z: spot[1], timer: 70 };
        this.world.interactives.push({
          id: `merchant_${Date.now()}`,
          kind: 'merchant',
          x: spot[0],
          z: spot[1],
          radius: 3.0,
          label: 'Armored Merchant (90 Coins)',
          sublabel: '+2 World Crystals, Grenade, Molotov & +24 Ammo',
          mesh: model.root,
          consumed: false,
          respawnTimer: 0,
        });
        this.notify('Wandering Armored Merchant spotted on the outer highway!', 'blue');
      } else {
        const model = createAllyModel(this.textures, 2, false);
        model.root.position.set(spot[0], 0, spot[1]);
        this.scene.add(model.root);
        this.strandedEntity = { model, x: spot[0], z: spot[1], timer: 70 };
        this.world.interactives.push({
          id: `stranded_${Date.now()}`,
          kind: 'stranded',
          x: spot[0],
          z: spot[1],
          radius: 3.0,
          label: 'Rescue Stranded Survivor',
          sublabel: 'Reward: +160 Coins, Medkit, Decoy Flare & XP',
          mesh: model.root,
          consumed: false,
          respawnTimer: 0,
        });
        this.notify('Distress flare spotted nearby! Rescue the stranded survivor!', 'emerald');
      }
    }
  }

  private updateSandstormBurrowers(dt: number): void {
    if (this.save.currentZone !== 'overworld' || this.visualWeather !== 'sandstorm' || this.save.story.worldCured) return;
    this.sandBurrowerTimer -= dt;
    if (this.sandBurrowerTimer <= 0) {
      this.sandBurrowerTimer = 28;
      if (this.enemies.filter((e) => e.isSandBurrower).length >= 2) return;
      const ang = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(this.px + Math.cos(ang) * 14, -52, 52);
      const sz = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * 14, -52, 52);
      if (Math.hypot(sx, sz) < 14) return;
      const model = createZombieModel(this.textures, 'giant', 'overworld', 0xffaa00);
      updateHumanoidEyeGlow(model, this.getEnemyEyeGlowFactor(), this.timer.getElapsed());
      model.root.position.set(sx, 0, sz);
      this.scene.add(model.root);
      this.spawnBurst(sx, 0.5, sz, 0xd97706, 18);
      const scale = 1 + this.save.playerLevel / 65;
      const hp = Math.round(260 * scale);
      this.enemies.push({
        id: this.nextEnemyId++,
        category: 'giant',
        name: 'Desert Burrower',
        model,
        x: sx,
        y: 0,
        z: sz,
        yaw: Math.atan2(this.px - sx, this.pz - sz),
        hp,
        maxHp: hp,
        speed: 3.85,
        damage: Math.round(18 * (1 + this.save.playerLevel / 110)),
        defense: 0.25,
        attackRange: 2.3,
        attackCooldown: 0.5,
        windupTimer: 0,
        windupKind: 'none',
        rangedCooldown: 4,
        isRaider: false,
        isNightSpawn: false,
        isSandBurrower: true,
        hitFlash: 0,
      });
      this.notify('Sandstorm Ambush! An armored Desert Burrower surfaced nearby!', 'amber');
    }
  }

  private spawnArenaWave(wave: number): void {
    const count = Math.min(14, 4 + wave * 2);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const r = 16 + Math.random() * 10;
      const isBossWave = wave % 3 === 0 && i === 0;
      const cat: EnemyCategory = isBossWave
        ? 'boss'
        : i % 4 === 0 && wave >= 2
        ? 'giant'
        : i % 2 === 0
        ? 'intelligent'
        : 'normal';
      this.spawnEnemyAt(Math.cos(ang) * r, Math.sin(ang) * r, cat, 'arena', false);
      const spawned = this.enemies[this.enemies.length - 1];
      if (spawned) {
        spawned.isArenaWave = true;
        if (isBossWave) spawned.name = `Arena Champion (Wave ${wave})`;
      }
    }
    this.notify(`ARENA WAVE ${wave} INCOMING (${count} Infected)!`, wave % 3 === 0 ? 'red' : 'amber');
  }

  private updateArenaWaves(dt: number): void {
    if (this.save.currentZone !== 'arena') return;
    if (this.enemies.length > 0) return;

    if (this.arenaWaveDelay <= 0) {
      this.arenaWaveDelay = 3.2;
      const waveCoins = 95 + this.arenaWave * 45;
      this.save.coins += waveCoins;
      if (this.arenaWave % 2 === 0) {
        this.save.inventory.resources.worldCrystals += 1;
      }
      if (this.arenaWave > (this.save.bestArenaWave ?? 0)) {
        this.save.bestArenaWave = this.arenaWave;
      }
      this.grantXp(260 + this.arenaWave * 140);
      audioEngine.playLevelUp();
      this.notify(`Wave ${this.arenaWave} Cleared! +${waveCoins} Coins! Next wave in 3s...`, 'emerald');
      saveGameSafe(this.save);
      this.emitHud();
      return;
    }

    this.arenaWaveDelay -= dt;
    if (this.arenaWaveDelay <= 0) {
      this.arenaWave += 1;
      this.spawnArenaWave(this.arenaWave);
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number): void {
    const density = this.save.settings?.graphicsDetail.particleDensity ?? (this.save.graphics === 'low' ? 0.35 : 1.0);
    const cap = Math.max(1, Math.round(count * density));
    let spawned = 0;
    for (const pt of this.particles) {
      if (pt.active) continue;
      pt.active = true;
      pt.x = x + (Math.random() - 0.5) * 0.4;
      pt.y = y + (Math.random() - 0.5) * 0.3;
      pt.z = z + (Math.random() - 0.5) * 0.4;
      pt.vx = (Math.random() - 0.5) * 4.2;
      pt.vy = 1.5 + Math.random() * 3.5;
      pt.vz = (Math.random() - 0.5) * 4.2;
      pt.maxLife = 0.35 + Math.random() * 0.35;
      pt.life = pt.maxLife;
      pt.scale = 0.35 + Math.random() * 0.45;
      pt.mesh.material.color.setHex(colorHex);
      pt.mesh.material.opacity = 1;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      pt.mesh.scale.setScalar(pt.scale);
      pt.mesh.visible = true;
      spawned++;
      if (spawned >= cap) break;
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.vy -= 7.5 * dt;
      pt.x += pt.vx * dt;
      pt.y = Math.max(0.05, pt.y + pt.vy * dt);
      pt.z += pt.vz * dt;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      pt.mesh.material.opacity = pt.life / pt.maxLife;
    }
  }

  private setFlash(meshes: THREE.Mesh[], hex: number): void {
    for (const m of meshes) {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && mat.emissive) {
        mat.emissive.setHex(hex);
        mat.emissiveIntensity = hex === 0 ? 0 : 0.7;
      }
    }
  }

  private findNearestEnemy(x: number, z: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private findNearestInteractive(): InteractiveNode | null {
    if (!this.world) return null;
    let best: InteractiveNode | null = null;
    let bestD = Infinity;
    const allNodes = this.eventScene
      ? [...this.world.interactives, ...this.eventScene.interactives]
      : this.world.interactives;
    for (const node of allNodes) {
      if (node.consumed) continue;
      const d = Math.hypot(node.x - this.px, node.z - this.pz);
      if (d <= node.radius && d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  private refreshCameraOccluders(): void {
    this.cameraOccludersList = [
      ...(this.world?.cameraOccluders ?? []),
      ...(this.eventScene?.cameraOccluders ?? []),
    ];
  }

  private syncActiveEventScene(): void {
    if (this.eventScene) {
      this.scene.remove(this.eventScene.group);
      this.eventScene.dispose();
      this.eventScene = null;
    }

    const ev = this.save.worldEvents?.activeEvent;
    if (ev && this.save.currentZone === 'overworld') {
      this.eventScene = buildWorldEventScene(ev, this.textures);
      this.scene.add(this.eventScene.group);

      if (ev.id === 'mutant_hunt' && !ev.bossDefeated) {
        this.spawnWorldEventBoss('mutant_hunt', ev.x, ev.z);
      } else if (ev.id === 'zombie_king' && !ev.bossDefeated) {
        this.spawnWorldEventBoss('zombie_king', ev.x, ev.z);
      } else if (ev.id === 'airplane_crash') {
        const guards = this.enemies.filter((e) => e.worldEventId === 'airplane_crash').length;
        if (guards === 0) {
          this.spawnWorldEventMinion(ev.x + 3.5, ev.z - 2.5, 'intelligent', 'airplane_crash', 'Crash Site Infected');
          this.spawnWorldEventMinion(ev.x - 3.5, ev.z + 2.5, 'normal', 'airplane_crash', 'Crash Site Walker');
        }
      }
    }

    this.refreshCameraOccluders();
    this.refreshCollisionCache();
    this.applyZoneAtmosphere(this.save.currentZone);
  }

  private spawnWorldEventMinion(
    x: number,
    z: number,
    category: EnemyCategory,
    eventId: WorldEventId,
    name: string,
  ): void {
    const model = createZombieModel(this.textures, category, 'overworld', eventId === 'blood_moon' ? 0xff2626 : undefined);
    updateHumanoidEyeGlow(model, this.getEnemyEyeGlowFactor(), this.timer.getElapsed());
    model.root.position.set(x, 0, z);
    this.scene.add(model.root);

    const scale = 1 + this.save.playerLevel / 75;
    const hp = Math.round((category === 'intelligent' ? 120 : 78) * scale);
    const dmg = Math.round((category === 'intelligent' ? 15 : 10) * (1 + Math.min(2.5, this.save.playerLevel / 120)));

    this.enemies.push({
      id: this.nextEnemyId++,
      category,
      name,
      model,
      x,
      y: 0,
      z,
      yaw: Math.random() * Math.PI * 2,
      hp,
      maxHp: hp,
      speed: category === 'intelligent' ? 4.8 : 3.7,
      damage: dmg,
      defense: 0,
      attackRange: 1.8,
      attackCooldown: 0.4,
      windupTimer: 0,
      windupKind: 'none',
      rangedCooldown: 2.5,
      isRaider: false,
      isNightSpawn: eventId === 'blood_moon',
      isBloodMoon: eventId === 'blood_moon',
      worldEventId: eventId,
      hitFlash: 0,
    });
  }

  private spawnWorldEventBoss(eventId: 'mutant_hunt' | 'zombie_king', bx: number, bz: number): void {
    // Strict duplicate-spawn guard
    if (this.enemies.some((e) => e.worldEventId === eventId && e.category === 'boss')) return;

    const isKing = eventId === 'zombie_king';
    const model = isKing
      ? createZombieKingModel(this.textures)
      : createMutantBossModel(this.textures);
    updateHumanoidEyeGlow(model, this.getEnemyEyeGlowFactor(), this.timer.getElapsed());
    model.root.position.set(bx, 0, bz);
    this.scene.add(model.root);

    const lvScale = 1 + this.save.playerLevel / 40;
    const hp = Math.round((isKing ? 2200 : 1350) * lvScale);
    const dmg = Math.round((isKing ? 34 : 26) * (1 + Math.min(2.8, this.save.playerLevel / 100)));

    const ringGeo = new THREE.RingGeometry(3.0, 3.8, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isKing ? 0xc084fc : 0xa3e635,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const telegraphRing = new THREE.Mesh(ringGeo, ringMat);
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.set(bx, 0.05, bz);
    telegraphRing.visible = false;
    this.scene.add(telegraphRing);

    this.enemies.push({
      id: this.nextEnemyId++,
      category: 'boss',
      name: isKing ? 'The Zombie King' : 'Apex Mutant Alpha',
      model,
      x: bx,
      y: 0,
      z: bz,
      yaw: Math.atan2(this.px - bx, this.pz - bz),
      hp,
      maxHp: hp,
      speed: isKing ? 4.1 : 4.4,
      damage: dmg,
      defense: isKing ? 0.22 : 0.14,
      attackRange: 3.5,
      attackCooldown: 0.5,
      windupTimer: 0,
      windupKind: 'none',
      rangedCooldown: 2.2,
      isRaider: false,
      isNightSpawn: false,
      worldEventId: eventId,
      hitFlash: 0,
      telegraphRing,
    });

    if (isKing && this.enemies.filter((e) => e.worldEventId === 'zombie_king' && e.category !== 'boss').length === 0) {
      for (let g = 0; g < 3; g++) {
        const ang = (g / 3) * Math.PI * 2;
        this.spawnWorldEventMinion(
          bx + Math.cos(ang) * 4.2,
          bz + Math.sin(ang) * 4.2,
          'intelligent',
          'zombie_king',
          'Royal Undead Guard',
        );
      }
    }
  }

  private onWorldEventStarted(id: WorldEventId): void {
    const def = WORLD_EVENT_DEFS[id];
    const dramatic = id === 'zombie_king' || id === 'blood_moon' || id === 'mutant_hunt';
    this.eventBanner = buildEventBanner(id, false, this.eventBannerNonce++);
    this.eventBannerTimer = 5.5;
    this.bloodMoonWaveTimer = 2.0;
    audioEngine.playWorldEventAlert(dramatic);
    this.notify(`${def.title}: ${def.subtitle}`, dramatic ? 'red' : 'amber');
    this.syncActiveEventScene();
    saveGameSafe(this.save);
    this.emitHud();
  }

  private completeWorldEventSuccess(): void {
    const we = this.save.worldEvents;
    const ev = we?.activeEvent;
    if (!we || !ev || ev.rewardsClaimed) return;
    ev.rewardsClaimed = true;

    const def = WORLD_EVENT_DEFS[ev.id];
    this.save.coins += def.rewards.coins;
    this.save.inventory.ammoReserve += def.rewards.ammo;
    for (const [rKey, rAmt] of Object.entries(def.rewards.resources)) {
      if (!rAmt) continue;
      const key = rKey as ResourceKey;
      this.save.inventory.resources[key] = (this.save.inventory.resources[key] ?? 0) + rAmt;
    }
    this.grantXp(def.rewards.xp);
    this.playerModel.victoryTimer = 1.5;
    audioEngine.playLevelUp();

    completeActiveWorldEvent(we);
    this.despawnEventEntities(ev.id);
    this.inToxicFog = false;
    this.syncActiveEventScene();
    this.notify(
      `${def.title} Completed! +${def.rewards.coins} Coins & +${def.rewards.xp} XP!`,
      'emerald',
    );
    saveGameSafe(this.save);
    this.emitHud();
  }

  private despawnEventEntities(eventId: WorldEventId): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      if (en.worldEventId === eventId || (eventId === 'blood_moon' && en.isBloodMoon)) {
        this.scene.remove(en.model.root);
        if (en.telegraphRing) this.scene.remove(en.telegraphRing);
        this.enemies.splice(i, 1);
      }
    }
  }

  private updateWeather(dt: number): void {
    if (!this.save.weather) {
      this.save.weather = createInitialWeatherState();
    }
    const { changed, next } = tickWeather(this.save.weather, dt);
    const inOverworld = this.save.currentZone === 'overworld';

    if (changed) {
      audioEngine.setWeatherAmbience(next, inOverworld);
      if (inOverworld) {
        const def = WEATHER_DEFS[next];
        this.notify(def.announcement, next === 'clear' ? 'emerald' : next === 'rain' ? 'blue' : 'amber');
      }
      saveGameSafe(this.save);
    }

    const targetWeather: WeatherType = inOverworld ? this.save.weather.current : 'clear';
    if (targetWeather === 'clear') {
      this.weatherIntensity = Math.max(0, this.weatherIntensity - dt * 0.75);
      if (this.weatherIntensity <= 0.01) {
        this.visualWeather = 'clear';
      }
    } else if (this.visualWeather === 'clear' || this.visualWeather === targetWeather) {
      this.visualWeather = targetWeather;
      this.weatherIntensity = Math.min(1, this.weatherIntensity + dt * 0.65);
    } else {
      this.weatherIntensity = Math.max(0, this.weatherIntensity - dt * 0.95);
      if (this.weatherIntensity <= 0.01) {
        this.visualWeather = targetWeather;
      }
    }

    this.weatherParticles.update(dt, this.px, this.pz, inOverworld, this.visualWeather, this.weatherIntensity);
  }

  private updateWorldEvents(dt: number): void {
    if (!this.save.worldEvents) {
      this.save.worldEvents = createInitialWorldEventsState();
    }
    const tick = tickWorldEvents(this.save.worldEvents, dt, {
      playerX: this.px,
      playerZ: this.pz,
    });

    if (tick.expired) {
      this.despawnEventEntities(tick.expired);
      this.inToxicFog = false;
      this.syncActiveEventScene();
      this.notify(`${WORLD_EVENT_DEFS[tick.expired].title} ended.`, 'blue');
    }

    if (tick.started) {
      this.onWorldEventStarted(tick.started);
    }

    const ev = this.save.worldEvents.activeEvent;
    if (!ev) {
      this.inToxicFog = false;
      return;
    }

    // Proximity Discovery Banner
    if (!ev.discovered && this.save.currentZone === 'overworld') {
      const def = WORLD_EVENT_DEFS[ev.id];
      const d = Math.hypot(this.px - ev.x, this.pz - ev.z);
      if (d <= def.discoveryRadius) {
        ev.discovered = true;
        this.eventBanner = buildEventBanner(ev.id, true, this.eventBannerNonce++);
        this.eventBannerTimer = 5.0;
        audioEngine.playWorldEventAlert(ev.id === 'zombie_king' || ev.id === 'mutant_hunt');
        this.notify(def.discoveryHint, 'amber');
        saveGameSafe(this.save);
      }
    }

    // Toxic Fog Localized Hazard Check
    if (ev.id === 'toxic_fog' && this.save.currentZone === 'overworld' && this.eventScene?.fogCenter) {
      const fc = this.eventScene.fogCenter;
      this.inToxicFog = Math.hypot(this.px - fc.x, this.pz - fc.z) <= fc.radius;
      if (this.inToxicFog) {
        this.toxicTickTimer += dt;
        if (this.toxicTickTimer >= 2.6) {
          this.toxicTickTimer = 0;
          if (this.save.playerHp > 10) {
            this.save.playerHp = Math.max(10, this.save.playerHp - 2);
          }
        }
      } else {
        this.toxicTickTimer = 0;
      }
    } else {
      this.inToxicFog = false;
    }

    // Blood Moon Feral Horde Waves in Overworld
    if (ev.id === 'blood_moon' && this.save.currentZone === 'overworld') {
      this.bloodMoonWaveTimer -= dt;
      if (this.bloodMoonWaveTimer <= 0) {
        this.bloodMoonWaveTimer = 11.0;
        const activeBlood = this.enemies.filter((e) => e.isBloodMoon).length;
        if (activeBlood < 4) {
          for (let k = 0; k < 2; k++) {
            const ang = Math.random() * Math.PI * 2;
            const r = 20 + Math.random() * 6;
            const sx = THREE.MathUtils.clamp(this.px + Math.cos(ang) * r, -56, 56);
            const sz = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * r, -56, 56);
            this.spawnWorldEventMinion(sx, sz, k === 0 ? 'intelligent' : 'normal', 'blood_moon', 'Blood Moon Fiend');
          }
        }
      }
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private notify(text: string, tone: 'amber' | 'blue' | 'emerald' | 'red'): void {
    this.notification = { text, tone, id: this.notifCounter++ };
    this.notifTimer = 3.2;
    this.emitHud();
  }

  // ---------------------------------------------------------------------------
  // HUD SNAPSHOT & INPUT LISTENERS
  // ---------------------------------------------------------------------------

  public getSaveSnapshot(): SaveData {
    return this.save;
  }

  private emitHud(): void {
    const w = WEAPONS[this.save.inventory.equippedWeapon] ?? WEAPONS.pistol;
    const arm = ARMOURS[this.save.inventory.equippedArmour] ?? ARMOURS.basic_vest;
    const nearest = this.findNearestInteractive();
    const boss = this.enemies.find((e) => e.category === 'boss') || null;
    const raiderCount = this.enemies.filter((e) => e.isRaider && !e.milestoneLevel).length;
    const { phase, isNight } = this.getDayPhaseInfo(this.save.worldTimeHours);

    const radarBlips: RadarBlip[] = [];
    for (const e of this.enemies) {
      radarBlips.push({ x: e.x, z: e.z, kind: e.category === 'boss' ? 'boss' : 'enemy' });
    }
    for (const a of this.allies) {
      radarBlips.push({ x: a.x, z: a.z, kind: 'ally' });
    }
    for (const d of this.drops) {
      if (d.active) radarBlips.push({ x: d.x, z: d.z, kind: 'drop' });
    }
    if (this.world) {
      for (const n of this.world.interactives) {
        if (n.consumed) continue;
        if (n.kind === 'chest') radarBlips.push({ x: n.x, z: n.z, kind: 'chest' });
        else if (n.kind === 'portal' || n.kind === 'exit_dungeon') radarBlips.push({ x: n.x, z: n.z, kind: 'portal' });
        else if (n.kind === 'rescue_friend' || n.kind === 'hell_potion' || n.kind === 'elixir_gas' || n.kind === 'elixir_core') {
          radarBlips.push({ x: n.x, z: n.z, kind: 'objective' });
        }
      }
      if (this.world.milestoneZoneCenter && !this.save.story.worldCured) {
        radarBlips.push({
          x: this.world.milestoneZoneCenter.x,
          z: this.world.milestoneZoneCenter.z,
          kind: 'boss',
        });
      }
    }

    const activeEv = this.save.worldEvents?.activeEvent;
    if (activeEv && this.save.currentZone === 'overworld' && WORLD_EVENT_DEFS[activeEv.id].isSpatial) {
      radarBlips.push({ x: activeEv.x, z: activeEv.z, kind: 'event' });
    }

    // Project floating damage numbers into normalized viewport percentages
    const projectedPopups: DamagePopupHud[] = [];
    if (this.save.settings?.gameplay.damageNumbers !== false && this.damagePopups.length > 0) {
      for (const pop of this.damagePopups) {
        _proj.set(pop.worldX, pop.worldY, pop.worldZ).project(this.camera);
        if (_proj.z >= -1 && _proj.z <= 1) {
          const sx = (_proj.x * 0.5 + 0.5) * 100;
          const sy = (-_proj.y * 0.5 + 0.5) * 100;
          if (sx >= 2 && sx <= 98 && sy >= 4 && sy <= 94) {
            projectedPopups.push({
              id: pop.id,
              screenX: sx,
              screenY: sy,
              amount: pop.amount,
              crit: pop.crit,
              color: pop.color,
              opacity: THREE.MathUtils.clamp(1 - pop.age / 0.72, 0, 1),
            });
          }
        }
      }
    }

    // Compute world-space direction arrow markers
    const tutorialState = this.getTutorialHudState();
    const directionMarkers: DirectionMarkerHud[] = [];
    if (this.save.settings?.gameplay.directionArrows !== false && this.screen === 'playing' && !this.introActive) {
      const addMarker = (id: string, label: string, tx: number, tz: number, colorHex: string, kind: DirectionMarkerHud['kind']) => {
        const dx = tx - this.px;
        const dz = tz - this.pz;
        const dist = Math.hypot(dx, dz);
        if (dist < 4.5) return;
        directionMarkers.push({
          id,
          label,
          distanceMeters: Math.round(dist),
          angleDeg: ((Math.atan2(dx, -dz) + this.camYaw) * 180) / Math.PI,
          colorHex,
          kind,
        });
      };

      if (tutorialState?.targetWorld) {
        addMarker('tutorial_target', tutorialState.title, tutorialState.targetWorld.x, tutorialState.targetWorld.z, '#fbbf24', 'tutorial');
      }
      if (activeEv && this.save.currentZone === 'overworld' && WORLD_EVENT_DEFS[activeEv.id].isSpatial) {
        const evDef = WORLD_EVENT_DEFS[activeEv.id];
        addMarker(`event_${activeEv.id}`, evDef.title, activeEv.x, activeEv.z, evDef.accentHex, 'event');
      }
      if (this.save.currentZone === 'overworld' && !this.save.firstRareWeaponCollected) {
        const cacheNode = this.world?.interactives.find((n) => n.kind === 'rare_cache' && !n.consumed);
        if (cacheNode && Math.hypot(cacheNode.x - this.px, cacheNode.z - this.pz) <= 38) {
          addMarker('rare_cache', 'Rare Supply Cache', cacheNode.x, cacheNode.z, '#38bdf8', 'cache');
        }
      }
      if (this.save.currentZone === 'overworld' && this.save.playerLevel >= 250 && (!tutorialState || tutorialState.step !== 5)) {
        const distGate = Math.hypot(0 - this.px, 26 - this.pz);
        if (distGate > 14 && distGate < 55) {
          addMarker('dungeon_gate', 'Dungeon Gate', 0, 26, '#a855f7', 'dungeon');
        }
      }
    }

    // Nearby Dungeon Gate Info Strip (Overworld north road at z=26)
    let nearbyDungeonInfo: NearbyDungeonInfo | null = null;
    if (this.save.currentZone === 'overworld') {
      const gateDist = Math.hypot(0 - this.px, 26 - this.pz);
      if (gateDist <= 12) {
        const nextDungeon =
          DUNGEONS.find((d) => !this.save.story.bossesDefeated[d.id] && this.save.playerLevel >= d.requiredLevel) ??
          DUNGEONS.find((d) => this.save.playerLevel < d.requiredLevel) ??
          DUNGEONS[DUNGEONS.length - 1];
        if (nextDungeon) {
          nearbyDungeonInfo = {
            id: nextDungeon.id,
            name: nextDungeon.name,
            requiredLevel: nextDungeon.requiredLevel,
            bossName: nextDungeon.bossName,
            unlocked: this.save.playerLevel >= nextDungeon.requiredLevel,
            cleared: Boolean(this.save.story.bossesDefeated[nextDungeon.id]),
          };
        }
      }
    }

    const modProf = this.getWeaponModProfile(w.id);

    this.onHudUpdate({
      screen: this.screen,
      zone: this.save.currentZone,
      zoneName: getZoneDisplayName(this.save.currentZone),
      worldTimeHours: this.save.worldTimeHours,
      dayPhase: this.save.currentZone === 'overworld' ? phase : 'Night',
      isNight: this.save.currentZone === 'overworld' ? isNight : true,
      torchOn: this.save.torchOn,
      adrenalineRemaining: Math.ceil(this.adrenalineTimer),
      playerLevel: this.save.playerLevel,
      playerXp: this.save.playerXp,
      xpToNext: getXpRequiredForLevel(this.save.playerLevel),
      playerHp: Math.ceil(this.save.playerHp),
      playerMaxHp: this.save.playerMaxHp,
      playerStamina: Math.round(this.stamina),
      coins: this.save.coins,
      equippedWeapon: w.id,
      magAmmo: this.save.inventory.weaponMag[w.id] ?? 0,
      magSize: modProf.magSize,
      ammoReserve: this.save.inventory.ammoReserve,
      isReloading: this.reloadTimer > 0,
      isAiming: this.mouseAim || this.touchAim || this.keys.has('KeyK'),
      isSprinting: this.keys.has('ShiftLeft') || this.touchSprint,
      medkits: this.save.inventory.medkits,
      adrenalineShots: this.save.inventory.adrenalineShots,
      equippedArmour: arm.id,
      armourCondition: this.save.inventory.armourCondition,
      armourMaxCondition: arm.maxCondition,
      armourProtectionPct: Math.round(arm.protection * 100),
      inventory: this.save.inventory,
      equipment: this.save.equipment,
      baseUpgrades: this.save.baseUpgrades,
      allies: this.save.allies,
      quests: this.save.quests,
      story: this.save.story,
      defeatedMilestoneBosses: this.save.defeatedMilestoneBosses,
      interactPrompt: nearest
        ? { id: nearest.id, label: nearest.label, sublabel: nearest.sublabel, kind: nearest.kind }
        : null,
      activeBoss: boss
        ? { name: boss.name, hp: Math.max(0, boss.hp), maxHp: boss.maxHp, milestoneLevel: boss.milestoneLevel }
        : null,
      bossWarning: this.bossWarning,
      worldEvent: this.save.worldEvents ? buildWorldEventHudInfo(this.save.worldEvents) : null,
      nextWorldEvent: this.save.worldEvents ? getNextScheduledWorldEventInfo(this.save.worldEvents) : null,
      worldEventBanner: this.eventBanner,
      bloodMoonActive: activeEv?.id === 'blood_moon',
      inToxicFog: this.inToxicFog,
      weather: (() => {
        const wState = this.save.weather ?? createInitialWeatherState();
        const mods = getWeatherGameplayModifiers(wState.current, this.save.currentZone);
        const def = WEATHER_DEFS[mods.effectiveWeather];
        return {
          current: mods.effectiveWeather,
          label: def.label,
          shortLabel: def.shortLabel,
          accentHex: def.accentHex,
          zombieVisibilityMult: mods.visibilityMult,
          zombieSpeedMult: mods.speedMult,
          remainingSeconds: Math.max(0, Math.ceil(wState.remaining)),
        };
      })(),
      raidActive: this.raidActive,
      raidRemaining: raiderCount,
      notification: this.notification,
      radarBlips,
      playerPos: { x: this.px, z: this.pz, yaw: this.pyaw },
      fps: Math.round(this.fpsSamples),
      introActive: this.introActive,
      introCaption: this.introCaption,
      tutorial: tutorialState,
      damagePopups: projectedPopups,
      directionMarkers,
      nearbyDungeonInfo,
      rareWeaponDiscovery: this.rareWeaponDiscovery,
      earlyMiniBossDefeated: Boolean(this.save.earlyMiniBossDefeated),
      settings: this.cachedSettings,
      hudLayout: this.cachedHudLayout,
      audioSettings: this.save.audio,
      comboCount: this.comboCount,
      comboTimer: this.comboTimer,
      comboMultiplier: this.getComboMultiplier(),
      dashCooldown: this.dashCooldown,
      dashMaxCooldown: this.dashMaxCooldown,
      throwables: this.save.throwables ?? { grenade: 0, molotov: 0, decoy: 0 },
      equippedThrowable: this.save.equippedThrowable ?? 'grenade',
      weaponMods: this.save.weaponMods ?? {},
      baseTraps: this.save.baseTraps ?? { barbedWire: 0, shockPylons: 0, mines: 0 },
      bikeRepaired: Boolean(this.save.bikeRepaired),
      bikeFuel: Math.round(this.save.bikeFuel ?? 100),
      isMountedBike: this.isMountedBike,
      gardenReady: this.gardenReady,
      nightmareMode: Boolean(this.save.nightmareMode),
      arenaActive: this.save.currentZone === 'arena',
      arenaWave: this.arenaWave,
      bestArenaWave: this.save.bestArenaWave ?? 0,
      ambientZoneLabel: this.ambientZoneLabel,
      playerRooted: this.playerRootTimer > 0,
      weaponOverdriveRemaining: Math.ceil(this.weaponOverdriveTimer),
      pets: (() => {
        const petsState = this.ensurePetsState();
        const { def, owned, bonuses } = this.getEquippedPetContext();
        const activePet: ActivePetHudInfo | null =
          def && owned
            ? {
                id: def.id,
                name: def.name,
                title: def.title,
                species: def.species,
                tier: def.tier,
                rarity: def.rarity,
                level: owned.level,
                xp: owned.xp,
                xpToNext: getPetXpToNext(owned.level),
                hunger: Math.round(owned.hunger),
                energy: Math.round(owned.energy),
                resting: owned.resting,
                careStatus: bonuses.careStatus,
                damageBonus: bonuses.damageBonus,
                luckBonus: bonuses.luckBonus,
                hpBonus: bonuses.hpBonus,
                accentHex: def.accentHex,
                abilityName: def.abilityName,
                abilityDesc: def.abilityDesc,
              }
            : null;
        const hudPets: PetsHudState = {
          ownedPets: petsState.ownedPets.map((p) => ({
            ...p,
            hunger: Math.round(p.hunger),
            energy: Math.round(p.energy),
          })),
          equippedPetId: petsState.equippedPetId,
          petFood: { ...petsState.petFood },
          activePet,
        };
        return hudPets;
      })(),
      pendingCashDrop: this.pendingCashDrop,
      claimedSpinCount: this.save.claimedSpinTokens?.length ?? 0,
    });
  }

  private clearHeldInputs = (): void => {
    this.keys.clear();
    this.mouseFire = false;
    this.mouseAim = false;
    this.touchFire = false;
    this.touchAim = false;
    this.touchSprint = false;
    this.joyX = 0;
    this.joyY = 0;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.connectionBlocked) return;
    this.keys.add(e.code);
    if (this.screen === 'playing') {
      if (e.code === 'Space') {
        e.preventDefault();
        this.triggerJump();
      } else if (e.code === 'KeyR') {
        this.triggerReload();
      } else if (e.code === 'KeyQ') {
        this.triggerSwitchWeapon();
      } else if (e.code === 'KeyH') {
        this.useMedkit();
      } else if (e.code === 'KeyF') {
        this.useAdrenaline();
      } else if (e.code === 'KeyT') {
        this.toggleTorch();
      } else if (e.code === 'KeyC') {
        this.triggerDash();
      } else if (e.code === 'KeyG') {
        this.triggerThrowGadget();
      } else if (e.code === 'KeyB') {
        this.cycleThrowable();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.connectionBlocked || this.screen !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    audioEngine.unlock();
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      this.camDragPointerId = 1;
      this.camDragLastX = e.clientX;
      return;
    }
    if (e.button === 0) this.mouseFire = true;
    if (e.button === 2) {
      this.mouseAim = true;
      this.camDragPointerId = 2;
      this.camDragLastX = e.clientX;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.camDragPointerId !== null && this.screen === 'playing' && !this.introActive) {
      const dx = e.clientX - this.camDragLastX;
      this.camDragLastX = e.clientX;
      const camSens = this.save.settings?.controls.cameraSensitivity ?? 1.0;
      const inv = this.save.settings?.controls.invertCamera ? -1 : 1;
      // Rotate camera strictly around vertical Y-axis (camYaw); X pitch & Z roll locked
      this.camYaw += dx * 0.0065 * camSens * inv;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseFire = false;
    if (e.button === 2) this.mouseAim = false;
    this.camDragPointerId = null;
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (e.target !== this.renderer.domElement || this.screen !== 'playing' || this.introActive) return;
    if (e.touches.length === 2) {
      this.pinchLastDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      this.touchDragLastX = null;
    } else if (e.touches.length === 1) {
      this.touchDragLastX = e.touches[0].clientX;
      this.pinchLastDist = null;
    }
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (e.target !== this.renderer.domElement || this.screen !== 'playing' || this.introActive) return;
    const camSens = this.save.settings?.controls.cameraSensitivity ?? 1.0;
    const inv = this.save.settings?.controls.invertCamera ? -1 : 1;
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      if (this.pinchLastDist !== null && dist > 1) {
        const delta = (this.pinchLastDist - dist) * 0.0045 * camSens;
        this.camZoom = THREE.MathUtils.clamp(this.camZoom + delta, 0.68, 1.48);
      }
      this.pinchLastDist = dist;
    } else if (e.touches.length === 1 && this.touchDragLastX !== null) {
      const dx = e.touches[0].clientX - this.touchDragLastX;
      this.touchDragLastX = e.touches[0].clientX;
      // Rotate camera strictly around vertical Y-axis (camYaw) on touch drag
      this.camYaw += dx * 0.0065 * camSens * inv;
    }
  };

  private onTouchEnd = (): void => {
    this.touchDragLastX = null;
    this.pinchLastDist = null;
  };

  private onWheel = (e: WheelEvent): void => {
    if (e.target !== this.renderer.domElement || this.screen !== 'playing' || this.introActive) return;
    e.preventDefault();
    const camSens = this.save.settings?.controls.cameraSensitivity ?? 1.0;
    this.camZoom = THREE.MathUtils.clamp(this.camZoom + e.deltaY * 0.0008 * camSens, 0.68, 1.48);
  };

  private onVisibilityChange = (): void => {
    audioEngine.handleVisibilityChange(document.hidden);
    if (document.hidden) {
      this.clearHeldInputs();
      saveGameSafe(this.save);
    }
  };

  private onPageHide = (): void => {
    audioEngine.suspendForExit();
    saveGameSafe(this.save);
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (e.target === this.renderer.domElement) e.preventDefault();
  };

  private onWebGlContextLost = (e: Event): void => {
    e.preventDefault();
    this.clearHeldInputs();
    this.onContextLostCb?.(true);
  };

  private onWebGlContextRestored = (): void => {
    this.onContextLostCb?.(false);
    this.applyGraphicsSettings();
    this.onResize();
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
  };

  private handleGlobalAudioUnlock = (): void => {
    audioEngine.unlock();
  };

  private bindEvents(): void {
    window.addEventListener('pointerdown', this.handleGlobalAudioUnlock, { passive: true });
    window.addEventListener('keydown', this.handleGlobalAudioUnlock, { passive: true });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.clearHeldInputs);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('beforeunload', this.onPageHide);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.renderer.domElement.addEventListener('touchmove', this.onTouchMove, { passive: true });
    this.renderer.domElement.addEventListener('touchend', this.onTouchEnd);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebGlContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebGlContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    audioEngine.stopIntroNarration();
    audioEngine.suspendForExit();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.timer.dispose();
    window.removeEventListener('pointerdown', this.handleGlobalAudioUnlock);
    window.removeEventListener('keydown', this.handleGlobalAudioUnlock);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.clearHeldInputs);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('beforeunload', this.onPageHide);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('touchstart', this.onTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.onTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGlContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebGlContextRestored);

    this.disposeBloomComposer();
    this.clearTransientCombatObjects();
    for (const d of this.dyingEnemies) {
      this.scene.remove(d.model.root);
    }
    this.dyingEnemies = [];
    if (this.petModel3D) {
      this.scene.remove(this.petModel3D.root);
      disposeObject3D(this.petModel3D.root);
      this.petModel3D = null;
    }
    for (const cd of this.cashDrops) {
      this.scene.remove(cd.mesh);
      disposeObject3D(cd.mesh);
    }
    this.cashDrops = [];
    if (this.world) this.world.dispose();
    if (this.eventScene) this.eventScene.dispose();
    this.weatherParticles.dispose();
    this.dropGeometries.dispose();
    this.projectileGeometries.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
