import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ProceduralAudio } from './audio';
import { buildNocturnalCity, type CityWorld } from './city';
import { createMayorCeremony, type MayorCeremonyScene } from './ceremony';
import { EnemyManager, type EnemyEntity } from './enemies';
import { createCityMaterials, type CityMaterialLibrary } from './materials';
import { PooledVfxSystem } from './particles';
import {
  calculateMayorReward,
  clamp,
  computeHeroStats,
  damp,
  dampAngle,
  getCampaignWavesForTimeOfDay,
  getSuitById,
  GRAVITY,
  JUMP_IMPULSE,
  normalizeVec,
  registerComboAction,
  resolveBuildingCollisions,
  RUN_SPEED,
  selectBestSwingAnchor,
  SPRINT_SPEED,
  stepPendulumSwing,
  SWING_RELEASE_UP_BOOST,
  tickComboTimer,
  UPGRADE_CATALOG,
  vecLength,
  type ComboState,
} from './physics';
import {
  createFirstPersonArms,
  createSpiderHero,
  type FirstPersonArmsRig,
  type SpiderHeroRig,
} from './spiderman';
import type {
  CameraMode,
  CitizenDialogueState,
  ComputedHeroStats,
  GamePhase,
  HudSnapshot,
  PlayerPhysicsState,
  RunSummary,
  SuitId,
  TimeOfDay,
  TutorialHudState,
  TutorialStepId,
  UpgradeKey,
  UpgradeLevels,
} from './types';
import { createParkerWorkshop, type ParkerWorkshopScene } from './workshop';

const STORAGE_KEY = 'spiderman_crimson_horizon_v2';

interface SavedProgress {
  bestScore: number;
  bestClearTime: number | null;
  dollars: number;
  equippedSuit: SuitId;
  unlockedSuits: SuitId[];
  upgrades: UpgradeLevels;
  timeOfDay: TimeOfDay;
  phoneModeOverride: boolean | null;
  volume: number;
  cameraMode: CameraMode;
}

const DEFAULT_SAVED: SavedProgress = {
  bestScore: 0,
  bestClearTime: null,
  dollars: 0,
  equippedSuit: 'classic',
  unlockedSuits: ['classic'],
  upgrades: {
    strength: 0,
    vitality: 0,
    webTech: 0,
    agility: 0,
    nanoRepair: 0,
    shockwave: 0,
  },
  timeOfDay: 'christmas',
  phoneModeOverride: null,
  volume: 0.75,
  cameraMode: 'third',
};

function isValidTimeOfDay(val: unknown): val is TimeOfDay {
  return val === 'day' || val === 'evening' || val === 'night' || val === 'christmas' || val === 'newyear';
}

function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVED, upgrades: { ...DEFAULT_SAVED.upgrades }, unlockedSuits: ['classic'] };
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestClearTime: typeof parsed.bestClearTime === 'number' ? parsed.bestClearTime : null,
      dollars: typeof parsed.dollars === 'number' ? parsed.dollars : 0,
      equippedSuit: parsed.equippedSuit ?? 'classic',
      unlockedSuits: Array.isArray(parsed.unlockedSuits) && parsed.unlockedSuits.length > 0
        ? parsed.unlockedSuits
        : ['classic'],
      upgrades: {
        strength: parsed.upgrades?.strength ?? 0,
        vitality: parsed.upgrades?.vitality ?? 0,
        webTech: parsed.upgrades?.webTech ?? 0,
        agility: parsed.upgrades?.agility ?? 0,
        nanoRepair: parsed.upgrades?.nanoRepair ?? 0,
        shockwave: parsed.upgrades?.shockwave ?? 0,
      },
      timeOfDay: isValidTimeOfDay(parsed.timeOfDay) ? parsed.timeOfDay : 'christmas',
      phoneModeOverride: typeof parsed.phoneModeOverride === 'boolean' ? parsed.phoneModeOverride : null,
      volume: typeof parsed.volume === 'number' ? clamp(parsed.volume, 0, 1) : 0.75,
      cameraMode: parsed.cameraMode === 'first' ? 'first' : 'third',
    };
  } catch {
    return { ...DEFAULT_SAVED, upgrades: { ...DEFAULT_SAVED.upgrades }, unlockedSuits: ['classic'] };
  }
}

function saveProgress(data: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

interface TutorialStepSpec {
  id: TutorialStepId;
  title: string;
  instruction: string;
  aiTip: string;
}

const TUTORIAL_STEPS: TutorialStepSpec[] = [
  {
    id: 'move',
    title: '01 · Rooftop Locomotion',
    instruction: 'Move with WASD and press Space to leap off the helipad.',
    aiTip: 'KAREN AI: Momentum transfers directly into your first web-line. Try sprinting off the edge.',
  },
  {
    id: 'swing',
    title: '02 · Pendulum Web-Swing',
    instruction: 'While airborne, hold E or Left-Click to attach a web-line and swing.',
    aiTip: 'KAREN AI: Release with Space at the upswing peak for an altitude vault.',
  },
  {
    id: 'shot',
    title: '03 · Impact Web-Shot',
    instruction: 'Press Q to fire pressurized impact webbing at the target drone.',
    aiTip: 'KAREN AI: Impact webbing briefly stuns hostile interceptors mid-flight.',
  },
  {
    id: 'strike',
    title: '04 · Kinetic Web-Strike',
    instruction: 'Face a drone and press F (or Right-Click) to zip-strike across the sky.',
    aiTip: 'KAREN AI: Web-Strike closes up to 60m instantly and triggers high-impact knockback.',
  },
  {
    id: 'dodge',
    title: '05 · Spider-Sense Evade',
    instruction: 'Press Shift to perform an acrobatic dodge maneuver.',
    aiTip: 'KAREN AI: Dodging during an enemy warning flash triggers brief tactical slow-motion.',
  },
];

export class SpiderGameEngine {
  private readonly container: HTMLElement;
  private readonly onHudUpdate: (hud: HudSnapshot) => void;
  private readonly onRunEnd: (summary: RunSummary) => void;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;

  private readonly audio = new ProceduralAudio();
  private readonly materials: CityMaterialLibrary;
  private readonly city: CityWorld;
  private readonly workshop: ParkerWorkshopScene;
  private readonly ceremony: MayorCeremonyScene;
  private readonly hero: SpiderHeroRig;
  private readonly fpArms: FirstPersonArmsRig;
  private readonly contactShadow: THREE.Mesh;
  private readonly targetDiamond: THREE.Mesh;
  private readonly vfx: PooledVfxSystem;
  private readonly enemies: EnemyManager;

  // Lighting rig (dynamically tuned by TimeOfDay & Phase)
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;

  // Simulation state
  private phase: GamePhase = 'title';
  private workshopReturnPhase: 'title' | 'victory' | 'gameover' = 'title';
  private player: PlayerPhysicsState;
  private heroStats: ComputedHeroStats;
  private hp = 100;
  private ghostHp = 100;
  private zipCharges = 3;
  private zipRegenTimer = 0;

  private comboState: ComboState = { combo: 0, maxCombo: 0, timer: 0, score: 0 };
  private waveIndex = 0;
  private threatsCleared = 0;
  private elapsedTime = 0;
  private saved: SavedProgress;

  // Tutorial state
  private tutorialActive = false;
  private tutorialStepIdx = 0;
  private tutorialCompleted = false;
  private tutorialMoved = false;
  private tutorialJumped = false;

  // Combat & Game Feel timers
  private hitstopTimer = 0;
  private timeScale = 1.0;
  private slowMoTimer = 0;
  private cameraTrauma = 0;
  private heroFlashTimer = 0;
  private webShotCooldown = 0;
  private waveAdvanceDelay = 0;
  private actionCallout = '';
  private calloutTimer = 0;
  private strikeTargetEnemy: EnemyEntity | null = null;
  private zipToEnemyTarget: EnemyEntity | null = null;
  private nearbyCitizen: { id: number; name: string; x: number; y: number; z: number } | null = null;
  private citizenDialogue: CitizenDialogueState | null = null;
  private citizenDialogueTimer = 0;
  private citizenRewardedIds = new Set<number>();

  // Camera & transition state
  private camYaw = 0;
  private camPitch = 0.14;
  private camPos = new THREE.Vector3(3.9, 39.65, -4.1);
  private camLook = new THREE.Vector3(-4.2, 39.2, -16.5);
  private currentFov = 68;
  private fpBlend = 0;
  private titleCamBlend = 1;
  private camBankRoll = 0;
  private prevCamYaw = 0;
  private shotRecoil = 0;
  private cameraLockActive = false; // Explicit Mouse-Aim Lock toggle (never hijacked on Left-Click)
  private middleDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Input state
  private readonly keysHeld = new Set<string>();
  private readonly justPressed = new Set<string>();
  private mouseSwingHeld = false;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private virtualSwingHeld = false;
  private activeTouchLookId: number | null = null;
  private lastTouchLookX = 0;
  private lastTouchLookY = 0;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private simElapsed = 0;
  private hudEmitTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  // Pre-allocated scratch math helpers (Zero GC in loop)
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _rayDir = new THREE.Vector3();
  private readonly _camDesiredPos = new THREE.Vector3();
  private readonly _camTargetLook = new THREE.Vector3();
  private readonly _fpEyePos = new THREE.Vector3();
  private readonly _fpLookTarget = new THREE.Vector3();
  private readonly _anchorWorld = new THREE.Vector3();
  private readonly _camFwd = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    callbacks: {
      onHudUpdate: (hud: HudSnapshot) => void;
      onRunEnd: (summary: RunSummary) => void;
    },
  ) {
    this.container = container;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onRunEnd = callbacks.onRunEnd;
    this.saved = loadSavedProgress();
    this.audio.setVolume(this.saved.volume);
    this.fpBlend = this.saved.cameraMode === 'first' ? 1 : 0;
    this.heroStats = computeHeroStats(this.saved.equippedSuit, this.saved.upgrades);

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

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1120);
    this.fog = new THREE.FogExp2(0x0b1120, 0.0052);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.08, 460);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x4f6d9a, 0x1e1624, 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffdfb0, 1.85);
    this.keyLight.position.set(55, 110, 45);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 240;
    const d = 65;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xdc2626, 0.75);
    this.rimLight.position.set(-40, 60, -80);
    this.scene.add(this.rimLight);

    this.materials = createCityMaterials(this.renderer);
    this.city = buildNocturnalCity(this.materials);
    this.scene.add(this.city.group);

    this.workshop = createParkerWorkshop();
    this.workshop.triggerCraft(getSuitById(this.saved.equippedSuit), this.saved.upgrades);
    this.scene.add(this.workshop.group);

    this.ceremony = createMayorCeremony();
    this.ceremony.setSuit(getSuitById(this.saved.equippedSuit));
    this.scene.add(this.ceremony.group);

    this.hero = createSpiderHero();
    this.hero.applySuit(getSuitById(this.saved.equippedSuit));
    this.scene.add(this.hero.root);

    this.fpArms = createFirstPersonArms();
    this.fpArms.applySuit(getSuitById(this.saved.equippedSuit));
    this.scene.add(this.fpArms.root);

    const shadowDiscGeo = new THREE.CircleGeometry(0.95, 18);
    this.contactShadow = new THREE.Mesh(shadowDiscGeo, this.materials.contactShadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.contactShadow);

    const diamondGeo = new THREE.OctahedronGeometry(2.1, 0);
    const diamondMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
    this.targetDiamond = new THREE.Mesh(diamondGeo, diamondMat);
    this.targetDiamond.visible = false;
    this.scene.add(this.targetDiamond);

    this.vfx = new PooledVfxSystem();
    this.scene.add(this.vfx.group);

    this.enemies = new EnemyManager();
    this.scene.add(this.enemies.group);

    this.player = this.createInitialPlayerState();
    this.hp = this.heroStats.maxHp;
    this.ghostHp = this.heroStats.maxHp;
    this.zipCharges = this.heroStats.maxZipCharges;
    this.hero.updatePose(this.player, 0.016, 0, null);
    this.camera.position.set(3.9, 39.65, -4.1);
    this.camera.lookAt(-4.2, 39.2, -16.5);

    this.syncSceneVisibility();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud(true);
    this.startLoop();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.saved.timeOfDay = tod;
    saveProgress(this.saved);
    if (this.phase !== 'workshop' && this.phase !== 'victory') {
      this.applyTimeOfDayLighting(tod);
    }
    this.emitHud(true);
  }

  private syncSceneVisibility(): void {
    const showCity = this.phase !== 'workshop' && this.phase !== 'victory';
    this.city.group.visible = showCity;
    this.enemies.group.visible = showCity;
    this.vfx.group.visible = showCity;
    this.contactShadow.visible = showCity;
    if (!showCity) {
      this.targetDiamond.visible = false;
      this.hero.root.visible = false;
      this.fpArms.root.visible = false;
    } else {
      this.hero.root.visible = true;
    }

    this.workshop.group.visible = this.phase === 'workshop';
    this.ceremony.group.visible = this.phase === 'victory';

    if (this.phase === 'workshop') {
      this.scene.background = new THREE.Color(0x161114);
      this.fog.color.setHex(0x161114);
      this.fog.density = 0.0005;
      this.hemiLight.color.setHex(0xffe4c4);
      this.hemiLight.groundColor.setHex(0x2a1b17);
      this.hemiLight.intensity = 1.15;
      this.keyLight.intensity = 0.55;
      this.rimLight.intensity = 0.35;
      this.renderer.toneMappingExposure = 1.22;
    } else if (this.phase === 'victory') {
      this.scene.background = new THREE.Color(0x0d1526);
      this.fog.color.setHex(0x0d1526);
      this.fog.density = 0.0022;
      this.hemiLight.color.setHex(0xc7d2fe);
      this.hemiLight.groundColor.setHex(0x1f1924);
      this.hemiLight.intensity = 1.15;
      this.keyLight.color.setHex(0xfef3c7);
      this.keyLight.intensity = 1.45;
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 0.85;
      this.renderer.toneMappingExposure = 1.24;
    } else {
      this.applyTimeOfDayLighting(this.saved.timeOfDay);
    }
  }

  private applyTimeOfDayLighting(tod: TimeOfDay): void {
    this.city.setHolidayMode(tod);

    if (tod === 'day') {
      const sky = 0x7db7e8;
      this.scene.background = new THREE.Color(sky);
      this.fog.color.setHex(sky);
      this.fog.density = 0.0024;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 1.45;
      this.keyLight.color.setHex(0xfff5e0);
      this.keyLight.intensity = 2.55;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.12;
      for (const mat of this.materials.facadeMats) {
        mat.emissiveIntensity = 0.16;
      }
    } else if (tod === 'evening') {
      const sunset = 0x381e2c;
      this.scene.background = new THREE.Color(sunset);
      this.fog.color.setHex(0x4f2a35);
      this.fog.density = 0.0036;
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0x1e1b2e);
      this.hemiLight.intensity = 1.15;
      this.keyLight.color.setHex(0xff9b54);
      this.keyLight.intensity = 2.25;
      this.rimLight.color.setHex(0xa855f7);
      this.rimLight.intensity = 0.85;
      this.renderer.toneMappingExposure = 1.2;
      for (const mat of this.materials.facadeMats) {
        mat.emissiveIntensity = 0.62;
      }
    } else if (tod === 'christmas') {
      const xmasSky = 0x0d182b;
      this.scene.background = new THREE.Color(xmasSky);
      this.fog.color.setHex(0x132238);
      this.fog.density = 0.0042;
      this.hemiLight.color.setHex(0x93c5fd);
      this.hemiLight.groundColor.setHex(0x2a1b1e);
      this.hemiLight.intensity = 1.08;
      this.keyLight.color.setHex(0xffe4b5);
      this.keyLight.intensity = 2.05;
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 0.92;
      this.renderer.toneMappingExposure = 1.22;
      for (const mat of this.materials.facadeMats) {
        mat.emissiveIntensity = 1.05;
      }
    } else if (tod === 'newyear') {
      const nySky = 0x090f24;
      this.scene.background = new THREE.Color(nySky);
      this.fog.color.setHex(0x111936);
      this.fog.density = 0.0039;
      this.hemiLight.color.setHex(0x7dd3fc);
      this.hemiLight.groundColor.setHex(0x24172f);
      this.hemiLight.intensity = 1.12;
      this.keyLight.color.setHex(0xfef08a);
      this.keyLight.intensity = 2.05;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.95;
      this.renderer.toneMappingExposure = 1.24;
      for (const mat of this.materials.facadeMats) {
        mat.emissiveIntensity = 1.15;
      }
    } else {
      const night = 0x0b1120;
      this.scene.background = new THREE.Color(night);
      this.fog.color.setHex(night);
      this.fog.density = 0.0046;
      this.hemiLight.color.setHex(0x4f6d9a);
      this.hemiLight.groundColor.setHex(0x1e1624);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.setHex(0xffdfb0);
      this.keyLight.intensity = 1.9;
      this.rimLight.color.setHex(0xdc2626);
      this.rimLight.intensity = 0.78;
      this.renderer.toneMappingExposure = 1.18;
      for (const mat of this.materials.facadeMats) {
        mat.emissiveIntensity = 0.95;
      }
    }
  }

  public openWorkshop(): void {
    this.audio.unlock();
    if (this.phase === 'victory' || this.phase === 'gameover') {
      this.workshopReturnPhase = this.phase;
    } else {
      this.workshopReturnPhase = 'title';
    }
    this.phase = 'workshop';
    document.body.dataset.state = 'title';
    this.syncSceneVisibility();
    const suit = getSuitById(this.saved.equippedSuit);
    this.workshop.triggerCraft(suit, this.saved.upgrades);
    this.camPos.copy(this.workshop.group.position).add(this.workshop.cameraPosition);
    this.camLook.copy(this.workshop.group.position).add(this.workshop.cameraLookAt);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.rotation.z = 0;
    this.emitHud(true);
  }

  public closeWorkshop(): void {
    this.phase = this.workshopReturnPhase;
    document.body.dataset.state = this.phase === 'title' ? 'title' : 'gameover';
    this.syncSceneVisibility();
    if (this.phase === 'victory') {
      const base = this.ceremony.group.position;
      this.camPos.set(base.x + 2.0, base.y + 3.45, base.z + 9.4);
      this.camLook.set(base.x + 0.1, base.y + 2.15, base.z + 0.4);
    } else {
      this.camPos.set(3.9, 39.65, -4.1);
      this.camLook.set(-4.2, 39.2, -16.5);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.emitHud(true);
  }

  public previewSuit(suitId: SuitId): void {
    this.audio.unlock();
    const suit = getSuitById(suitId);
    if (this.phase === 'workshop') {
      this.workshop.triggerCraft(suit, this.saved.upgrades);
      this.audio.playWebThwip();
    }
  }

  public buyOrEquipSuit(suitId: SuitId): boolean {
    const suit = getSuitById(suitId);
    if (this.saved.unlockedSuits.includes(suitId)) {
      this.saved.equippedSuit = suitId;
      saveProgress(this.saved);
      this.hero.applySuit(suit);
      this.fpArms.applySuit(suit);
      this.ceremony.setSuit(suit);
      if (this.phase === 'workshop') {
        this.workshop.triggerCraft(suit, this.saved.upgrades);
      }
      this.refreshHeroStats();
      this.audio.playWebThwip();
      this.emitHud(true);
      return true;
    }

    if (this.saved.dollars >= suit.cost) {
      this.saved.dollars -= suit.cost;
      this.saved.unlockedSuits.push(suitId);
      this.saved.equippedSuit = suitId;
      saveProgress(this.saved);
      this.hero.applySuit(suit);
      this.fpArms.applySuit(suit);
      this.ceremony.setSuit(suit);
      if (this.phase === 'workshop') {
        this.workshop.triggerCraft(suit, this.saved.upgrades);
      }
      this.refreshHeroStats();
      this.audio.playWaveClear(false);
      this.emitHud(true);
      return true;
    }
    this.previewSuit(suitId);
    return false;
  }

  public buyUpgrade(key: UpgradeKey): boolean {
    const def = UPGRADE_CATALOG.find((u) => u.key === key);
    if (!def) return false;
    const currentLv = this.saved.upgrades[key] ?? 0;
    if (currentLv >= def.maxLevel) return false;
    const cost = def.costs[currentLv];
    if (this.saved.dollars < cost) return false;

    this.saved.dollars -= cost;
    this.saved.upgrades[key] = currentLv + 1;
    saveProgress(this.saved);
    this.refreshHeroStats();
    if (this.phase === 'workshop') {
      this.workshop.triggerCraft(getSuitById(this.saved.equippedSuit), this.saved.upgrades);
    }
    this.audio.playWaveClear(false);
    this.emitHud(true);
    return true;
  }

  private refreshHeroStats(): void {
    this.heroStats = computeHeroStats(this.saved.equippedSuit, this.saved.upgrades);
    if (this.phase === 'title' || this.phase === 'workshop') {
      this.hp = this.heroStats.maxHp;
      this.ghostHp = this.heroStats.maxHp;
      this.zipCharges = this.heroStats.maxZipCharges;
    }
  }

  private detectDefaultPhoneMode(): boolean {
    if (typeof window === 'undefined') return false;
    const narrow = window.innerWidth < 768;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return narrow || coarse;
  }

  public isPhoneModeActive(): boolean {
    return this.saved.phoneModeOverride !== null
      ? this.saved.phoneModeOverride
      : this.detectDefaultPhoneMode();
  }

  public togglePhoneMode(): boolean {
    const next = !this.isPhoneModeActive();
    this.saved.phoneModeOverride = next;
    saveProgress(this.saved);
    if (next && this.cameraLockActive) {
      this.cameraLockActive = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.clearVirtualInputs();
    this.emitHud(true);
    return next;
  }

  public setVirtualMove(x: number, y: number, sprinting = false): void {
    this.virtualMoveX = clamp(x, -1, 1);
    this.virtualMoveY = clamp(y, -1, 1);
    this.virtualSprint = sprinting;
  }

  public setVirtualSwing(active: boolean): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.virtualSwingHeld = active;
    if (active) {
      if (this.player.grounded) {
        this.player.vel.y = 13.0;
        this.player.grounded = false;
      }
      this.tryStartSwing();
    } else if (this.player.swinging) {
      this.releaseSwing(false);
    }
  }

  public triggerVirtualJump(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.player.jumpBufferTimer = 0.13;
  }

  public triggerVirtualJumpRelease(): void {
    if (this.phase !== 'playing') return;
    if (!this.player.swinging && !this.player.grounded && this.player.vel.y > 4) {
      this.player.vel.y *= 0.5;
    }
  }

  public triggerVirtualStrike(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.triggerWebZipOrStrike();
  }

  public triggerVirtualShot(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.fireWebShotAction();
  }

  public triggerVirtualDodge(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.triggerDodge();
  }

  public triggerVirtualSlam(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.triggerSlam();
  }

  private clearVirtualInputs(): void {
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.virtualSwingHeld = false;
    this.activeTouchLookId = null;
  }

  public toggleCameraLock(): boolean {
    if (this.cameraLockActive) {
      this.cameraLockActive = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else {
      this.cameraLockActive = true;
      if (this.phase === 'playing' && !this.isSoftwareGl && !this.isPhoneModeActive()) {
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // Fallback still allows mouse-steer via cameraLockActive even if PointerLock unavailable
        }
      }
    }
    this.emitHud(true);
    return this.cameraLockActive;
  }

  public setVolume(vol: number): number {
    this.saved.volume = this.audio.setVolume(vol);
    saveProgress(this.saved);
    this.emitHud(true);
    return this.saved.volume;
  }

  public setCameraMode(mode: CameraMode): CameraMode {
    this.saved.cameraMode = mode;
    saveProgress(this.saved);
    if (this.phase === 'playing') {
      this.setCallout(mode === 'first' ? 'First-Person View' : 'Third-Person View');
    }
    this.emitHud(true);
    return mode;
  }

  public toggleCameraMode(): CameraMode {
    return this.setCameraMode(this.saved.cameraMode === 'first' ? 'third' : 'first');
  }

  private createInitialPlayerState(): PlayerPhysicsState {
    return {
      pos: { x: 0, y: 38.15, z: -7.5 },
      vel: { x: 0, y: 0, z: 0 },
      yaw: 0,
      grounded: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      wallNormal: null,
      swinging: false,
      swingAnchor: null,
      swingLength: 24,
      zipping: false,
      zipTarget: null,
      zipTimer: 0,
      diving: false,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      invulnTimer: 0,
      stridePhase: 0,
      squashY: 1.0,
      pose: 'idle',
    };
  }

  public startGame(): void {
    this.audio.unlock();
    this.tutorialActive = false;
    this.tutorialCompleted = false;
    this.resetRunState();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.syncSceneVisibility();
    this.keysHeld.clear();
    this.justPressed.clear();
    this.mouseSwingHeld = false;
    this.clearVirtualInputs();
    this.camYaw = 0;
    this.prevCamYaw = 0;
    this.camPitch = 0.14;
    this.camBankRoll = 0;
    this.titleCamBlend = 0;
    this.fpBlend = this.saved.cameraMode === 'first' ? 1 : 0;
    this.camPos.set(3.9, 39.65, -4.1);
    this.camLook.set(-4.2, 39.2, -16.5);
    this.spawnCurrentWave();
    const waves = getCampaignWavesForTimeOfDay(this.saved.timeOfDay);
    this.setCallout(waves[0].title);
    this.emitHud(true);
  }

  public startTutorial(): void {
    this.audio.unlock();
    this.resetRunState();
    this.tutorialActive = true;
    this.tutorialStepIdx = 0;
    this.tutorialCompleted = false;
    this.tutorialMoved = false;
    this.tutorialJumped = false;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.syncSceneVisibility();
    this.keysHeld.clear();
    this.justPressed.clear();
    this.mouseSwingHeld = false;
    this.clearVirtualInputs();
    this.camYaw = 0;
    this.prevCamYaw = 0;
    this.camPitch = 0.14;
    this.camBankRoll = 0;
    this.titleCamBlend = 0;
    this.fpBlend = this.saved.cameraMode === 'first' ? 1 : 0;
    this.camPos.set(3.9, 39.65, -4.1);
    this.camLook.set(-4.2, 39.2, -16.5);

    this.enemies.spawnWave(
      [{ kind: 'interceptor', count: 1 }],
      this.city.buildings,
      this.player.pos,
      this.saved.timeOfDay,
    );
    this.setCallout('KAREN Suit AI · Training Online');
    this.emitHud(true);
  }

  public skipTutorialToPatrol(): void {
    this.startGame();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    document.body.dataset.state = 'paused';
    this.keysHeld.clear();
    this.mouseSwingHeld = false;
    this.clearVirtualInputs();
    this.audio.silenceLoops();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.clearVirtualInputs();
    this.lastTimeMs = performance.now();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.tutorialActive = false;
    this.cameraLockActive = false;
    this.keysHeld.clear();
    this.mouseSwingHeld = false;
    this.clearVirtualInputs();
    this.audio.silenceLoops();
    this.syncSceneVisibility();
    this.camBankRoll = 0;
    this.camera.rotation.z = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.resetRunState();
    this.camPos.set(3.9, 39.65, -4.1);
    this.camLook.set(-4.2, 39.2, -16.5);
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.emitHud(true);
    return muted;
  }

  private resetRunState(): void {
    this.refreshHeroStats();
    this.player = this.createInitialPlayerState();
    this.hp = this.heroStats.maxHp;
    this.ghostHp = this.heroStats.maxHp;
    this.zipCharges = this.heroStats.maxZipCharges;
    this.zipRegenTimer = 0;
    this.comboState = { combo: 0, maxCombo: 0, timer: 0, score: 0 };
    this.waveIndex = 0;
    this.threatsCleared = 0;
    this.elapsedTime = 0;
    this.hitstopTimer = 0;
    this.timeScale = 1.0;
    this.slowMoTimer = 0;
    this.cameraTrauma = 0;
    this.heroFlashTimer = 0;
    this.waveAdvanceDelay = 0;
    this.actionCallout = '';
    this.calloutTimer = 0;
    this.strikeTargetEnemy = null;
    this.zipToEnemyTarget = null;
    this.nearbyCitizen = null;
    this.citizenDialogue = null;
    this.citizenDialogueTimer = 0;
    this.citizenRewardedIds.clear();
    this.enemies.clearAll();
    this.vfx.setSwingWeb(false, this.hero.rightWristWorldPos);
    this.vfx.setZipWeb(false, this.hero.leftWristWorldPos);
    this.hero.setHitFlash(false);
    this.hero.updatePose(this.player, 0.016, 0, null);
  }

  private spawnCurrentWave(): void {
    const waves = getCampaignWavesForTimeOfDay(this.saved.timeOfDay);
    const def = waves[this.waveIndex];
    if (!def) return;
    this.enemies.spawnWave(def.spawns, this.city.buildings, this.player.pos, this.saved.timeOfDay);
    this.setCallout(def.title);
  }

  public talkToNearestCitizen(): boolean {
    if (this.phase !== 'playing') return false;
    const near = this.city.findNearestPedestrian(this.player.pos, 6.2);
    if (!near) return false;
    const chat = this.city.triggerPedestrianChat(near.id, this.player.pos, this.saved.timeOfDay);
    if (!chat) return false;

    this.player.yaw = Math.atan2(-(near.x - this.player.pos.x), -(near.z - this.player.pos.z));
    this.citizenDialogue = {
      speaker: chat.speaker,
      text: chat.text,
      replySpeaker: chat.replySpeaker,
      replyText: chat.replyText,
    };
    this.citizenDialogueTimer = 4.8;

    if (!this.citizenRewardedIds.has(near.id)) {
      this.citizenRewardedIds.add(near.id);
      this.saved.dollars += 10;
      saveProgress(this.saved);
      this.comboState = registerComboAction(this.comboState, 25, 5.0);
      this.setCallout(`Checked in with ${near.name} · +$10`);
    } else {
      this.setCallout(`Chatting with ${near.name}`);
    }
    this.audio.playWaveClear(false);
    this.emitHud(true);
    return true;
  }

  private setCallout(text: string): void {
    this.actionCallout = text;
    this.calloutTimer = 2.6;
  }

  private advanceTutorialStep(triggerId: TutorialStepId): void {
    if (!this.tutorialActive || this.tutorialCompleted) return;
    const current = TUTORIAL_STEPS[this.tutorialStepIdx];
    if (!current || current.id !== triggerId) return;

    this.audio.playWaveClear(false);
    if (this.tutorialStepIdx < TUTORIAL_STEPS.length - 1) {
      this.tutorialStepIdx++;
      this.setCallout(TUTORIAL_STEPS[this.tutorialStepIdx].title);
    } else {
      this.tutorialCompleted = true;
      this.saved.dollars += 150;
      saveProgress(this.saved);
      this.setCallout('Training Complete · +$150 Mayor Stipend!');
      this.audio.playWaveClear(true);
    }
    this.emitHud(true);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.emitHud(true);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (this.phase === 'title') {
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pauseGame();
        return;
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
        return;
      }
    }

    if (code === 'KeyV' && this.phase === 'playing') {
      e.preventDefault();
      this.toggleCameraLock();
      return;
    }

    if (code === 'KeyG' && this.phase === 'playing') {
      e.preventDefault();
      this.toggleCameraMode();
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      if (this.tutorialActive) this.startTutorial();
      else this.startGame();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();

    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
    }
    this.keysHeld.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysHeld.delete(code);

    if (this.phase === 'playing' && code === 'Space') {
      if (!this.player.swinging && !this.player.grounded && this.player.vel.y > 4) {
        this.player.vel.y *= 0.5;
      }
    }

    if (this.phase === 'playing' && code === 'KeyE') {
      if (this.player.swinging) {
        this.releaseSwing(false);
      }
    }
  };

  private handleWindowBlur = (): void => {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.mouseSwingHeld = false;
    this.middleDragging = false;
    this.clearVirtualInputs();
    this.audio.silenceLoops();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.handleWindowBlur();
    }
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (!locked && this.cameraLockActive && !this.isSoftwareGl) {
      this.cameraLockActive = false;
    }
    this.emitHud(true);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();

    // Touch input OR Phone Mode canvas drag rotates camera smoothly
    if (e.pointerType === 'touch' || this.isPhoneModeActive()) {
      if (this.activeTouchLookId === null && (e.pointerType === 'touch' || e.button === 0)) {
        this.activeTouchLookId = e.pointerId;
        this.lastTouchLookX = e.clientX;
        this.lastTouchLookY = e.clientY;
      }
      return;
    }

    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    // Desktop Left-click is pure gameplay action (no pointer-lock hijack)
    if (e.button === 0) {
      this.mouseSwingHeld = true;
      if (!this.player.grounded) {
        this.tryStartSwing();
      } else {
        this.fireWebShotAction();
      }
    } else if (e.button === 1) {
      e.preventDefault();
      this.middleDragging = true;
    } else if (e.button === 2) {
      this.triggerWebZipOrStrike();
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.activeTouchLookId) {
      this.activeTouchLookId = null;
      return;
    }
    if (e.pointerType === 'touch') return;

    if (e.button === 0) {
      this.mouseSwingHeld = false;
      if (this.player.swinging) {
        this.releaseSwing(false);
      }
    } else if (e.button === 1) {
      this.middleDragging = false;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;

    if (e.pointerId === this.activeTouchLookId) {
      const dx = e.clientX - this.lastTouchLookX;
      const dy = e.clientY - this.lastTouchLookY;
      this.lastTouchLookX = e.clientX;
      this.lastTouchLookY = e.clientY;
      if (dx !== 0 || dy !== 0) {
        this.camYaw -= dx * 0.0052;
        this.camPitch = clamp(this.camPitch + dy * 0.0038, -0.35, 0.95);
      }
      return;
    }

    if (e.pointerType === 'touch') return;

    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.cameraLockActive || this.middleDragging) {
      dx = e.clientX - this.lastMouseX;
      dy = e.clientY - this.lastMouseY;
    }
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    if (dx !== 0 || dy !== 0) {
      this.camYaw -= dx * 0.0032;
      this.camPitch = clamp(this.camPitch + dy * 0.0024, -0.35, 0.95);
    }
  };

  private getCameraForwardFlat(): { x: number; z: number } {
    return {
      x: -Math.sin(this.camYaw),
      z: -Math.cos(this.camYaw),
    };
  }

  private tryStartSwing(): boolean {
    if (this.player.swinging || this.player.zipping) return false;
    const flat = this.getCameraForwardFlat();
    const anchor = selectBestSwingAnchor(
      this.player.pos,
      { x: flat.x, y: 0, z: flat.z },
      this.city.anchors,
    );

    const targetAnchor = anchor ?? {
      id: 'sky_edge',
      x: this.player.pos.x + flat.x * 26,
      y: Math.max(this.player.pos.y + 22, 48),
      z: this.player.pos.z + flat.z * 26,
      buildingId: 'sky',
    };

    const dist = Math.hypot(
      targetAnchor.x - this.player.pos.x,
      targetAnchor.y - this.player.pos.y,
      targetAnchor.z - this.player.pos.z,
    );
    this.player.swinging = true;
    this.player.grounded = false;
    this.player.diving = false;
    this.player.swingAnchor = { x: targetAnchor.x, y: targetAnchor.y, z: targetAnchor.z };
    this.player.swingLength = clamp(dist * 0.94, 12, 46);
    this.audio.playWebThwip();
    this.vfx.spawnBurst(
      this.hero.rightWristWorldPos.x,
      this.hero.rightWristWorldPos.y,
      this.hero.rightWristWorldPos.z,
      5,
      0xf8fafc,
      6,
      0.55,
      4,
      0.25,
    );

    if (this.tutorialActive) {
      this.advanceTutorialStep('swing');
    }
    return true;
  }

  private releaseSwing(withBoost: boolean): void {
    if (!this.player.swinging) return;
    this.player.swinging = false;
    this.player.swingAnchor = null;
    this.vfx.setSwingWeb(false, this.hero.rightWristWorldPos);
    if (withBoost) {
      this.player.vel.y = Math.max(this.player.vel.y + SWING_RELEASE_UP_BOOST, 13.5);
      const flat = this.getCameraForwardFlat();
      this.player.vel.x += flat.x * 6.5 * this.heroStats.speedMult;
      this.player.vel.z += flat.z * 6.5 * this.heroStats.speedMult;
      this.player.squashY = 1.2;
      this.audio.playJump();
      this.comboState = registerComboAction(this.comboState, 40, 5.5);
    }
  }

  private fireWebShotAction(): void {
    if (this.webShotCooldown > 0) return;
    this.webShotCooldown = 0.16;
    this.camera.getWorldDirection(this._camFwd);
    const origin = {
      x: this.player.pos.x,
      y: this.player.pos.y + 1.35,
      z: this.player.pos.z,
    };

    let dir = { x: this._camFwd.x, y: this._camFwd.y, z: this._camFwd.z };
    if (this.strikeTargetEnemy) {
      const targetY =
        this.strikeTargetEnemy.kind === 'enforcer'
          ? this.strikeTargetEnemy.pos.y + 1.4
          : this.strikeTargetEnemy.pos.y;
      dir = normalizeVec({
        x: this.strikeTargetEnemy.pos.x - origin.x,
        y: targetY - origin.y,
        z: this.strikeTargetEnemy.pos.z - origin.z,
      });
    }

    if (this.enemies.firePlayerWebShot(origin, dir)) {
      this.shotRecoil = 1.0;
      this.audio.playWebThwip();
      if (this.tutorialActive) {
        this.advanceTutorialStep('shot');
      }
    }
  }

  private triggerWebZipOrStrike(): void {
    if (this.zipCharges <= 0 || this.player.zipping) return;

    this.zipCharges--;
    this.player.swinging = false;
    this.player.swingAnchor = null;
    this.player.grounded = false;
    this.player.diving = false;
    this.player.zipping = true;
    this.player.zipTimer = 0.36;
    this.audio.playWebThwip();

    if (this.strikeTargetEnemy && this.strikeTargetEnemy.state !== 'ko') {
      this.zipToEnemyTarget = this.strikeTargetEnemy;
      const e = this.strikeTargetEnemy;
      this.player.zipTarget = {
        x: e.pos.x,
        y: e.kind === 'enforcer' ? e.pos.y + 1.4 : e.pos.y,
        z: e.pos.z,
      };
      this.setCallout('Web-Strike!');
      if (this.tutorialActive) {
        this.advanceTutorialStep('strike');
      }
    } else {
      this.zipToEnemyTarget = null;
      this.camera.getWorldDirection(this._camFwd);
      this.player.zipTarget = {
        x: this.player.pos.x + this._camFwd.x * 34 * this.heroStats.speedMult,
        y: Math.max(8, this.player.pos.y + this._camFwd.y * 28 + 6),
        z: this.player.pos.z + this._camFwd.z * 34 * this.heroStats.speedMult,
      };
    }
  }

  private triggerDodge(): void {
    if (this.player.dodgeCooldown > 0) return;
    this.player.dodgeCooldown = 0.7;
    this.player.dodgeTimer = 0.32;
    this.player.invulnTimer = 0.5;

    const flat = this.getCameraForwardFlat();
    const rightX = -flat.z;
    const rightZ = flat.x;
    let dx = 0;
    let dz = 0;
    if (this.keysHeld.has('KeyA')) {
      dx -= rightX;
      dz -= rightZ;
    } else if (this.keysHeld.has('KeyD')) {
      dx += rightX;
      dz += rightZ;
    } else if (Math.abs(this.virtualMoveX) > 0.25 || Math.abs(this.virtualMoveY) > 0.25) {
      dx = flat.x * this.virtualMoveY + rightX * this.virtualMoveX;
      dz = flat.z * this.virtualMoveY + rightZ * this.virtualMoveX;
    } else {
      dx = flat.x;
      dz = flat.z;
    }
    const n = normalizeVec({ x: dx, y: 0, z: dz });
    this.player.vel.x = n.x * 30 * this.heroStats.speedMult;
    this.player.vel.z = n.z * 30 * this.heroStats.speedMult;
    if (this.player.grounded) {
      this.player.vel.y = 7.5;
      this.player.grounded = false;
    }
    this.player.squashY = 0.8;
    this.audio.playJump();

    if (this.tutorialActive) {
      this.advanceTutorialStep('dodge');
    }

    const anyTelegraphing = this.enemies.enemies.some((e) => e.state === 'telegraph');
    if (anyTelegraphing) {
      this.slowMoTimer = 0.65;
      this.timeScale = 0.35;
      this.audio.playPerfectDodge();
      this.comboState = registerComboAction(this.comboState, 120, 6.0);
      this.setCallout('Perfect Dodge!');
    }
  }

  private triggerSlam(): void {
    if (this.player.grounded || this.player.diving) return;
    this.player.swinging = false;
    this.player.zipping = false;
    this.player.diving = true;
    this.player.vel.x *= 0.35;
    this.player.vel.z *= 0.35;
    this.player.vel.y = -46;
    this.setCallout('Web Slam!');
  }

  private executeSlamImpact(impactPos: { x: number; y: number; z: number }): void {
    this.vfx.triggerSlamRing(impactPos.x, impactPos.y, impactPos.z);
    this.vfx.spawnBurst(impactPos.x, impactPos.y + 0.5, impactPos.z, 22, 0xf8fafc, 16, 1.1, 18, 0.5);
    this.audio.playLand(true);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);

    let hitAny = false;
    const dmg = Math.round(85 * this.heroStats.damageMult);
    const slamRadius = 13.5 * this.heroStats.slamRadiusMult;
    for (const e of [...this.enemies.enemies]) {
      const d = Math.hypot(e.pos.x - impactPos.x, e.pos.y - impactPos.y, e.pos.z - impactPos.z);
      if (d < slamRadius) {
        hitAny = true;
        const knock = normalizeVec({
          x: e.pos.x - impactPos.x,
          y: 0.6,
          z: e.pos.z - impactPos.z,
        });
        const res = this.enemies.damageEnemy(
          e,
          dmg,
          { x: knock.x * 16, y: 12, z: knock.z * 16 },
          0.9,
        );
        this.comboState = registerComboAction(this.comboState, res.points, 5.5);
        if (res.killed) this.handleEnemyKill();
      }
    }
    if (hitAny) {
      this.hitstopTimer = 0.055;
      this.audio.playStrikeHit(true);
    }
  }

  private handleEnemyKill(): void {
    this.threatsCleared++;
    const heal = 8 + this.heroStats.lifestealOnKill;
    this.hp = Math.min(this.heroStats.maxHp, this.hp + heal);
  }

  private stepSimulation(realDt: number): void {
    if (this.calloutTimer > 0) {
      this.calloutTimer -= realDt;
      if (this.calloutTimer <= 0) this.actionCallout = '';
    }
    if (this.citizenDialogueTimer > 0) {
      this.citizenDialogueTimer -= realDt;
      if (this.citizenDialogueTimer <= 0) this.citizenDialogue = null;
    }
    this.nearbyCitizen = this.city.findNearestPedestrian(this.player.pos, 6.2);
    if (this.heroFlashTimer > 0) {
      this.heroFlashTimer -= realDt;
      if (this.heroFlashTimer <= 0) this.hero.setHitFlash(false);
    }
    this.cameraTrauma = Math.max(0, this.cameraTrauma - realDt * 2.1);
    this.ghostHp = damp(this.ghostHp, this.hp, 4.5, realDt);

    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= realDt;
      if (this.slowMoTimer <= 0) this.timeScale = 1.0;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= realDt;
      this.vfx.update(realDt);
      return;
    }

    const dt = realDt * this.timeScale;
    this.elapsedTime += realDt;

    // Dedicated keyboard camera orbit (Arrow keys or J / L)
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyJ')) {
      this.camYaw += 2.3 * realDt;
    }
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyL')) {
      this.camYaw -= 2.3 * realDt;
    }

    // Regen web-zip charges & passive Nano-Gel suit repair
    if (this.heroStats.regenPerSec > 0 && this.hp > 0 && this.hp < this.heroStats.maxHp) {
      this.hp = Math.min(this.heroStats.maxHp, this.hp + this.heroStats.regenPerSec * dt);
    }
    if (this.zipCharges < this.heroStats.maxZipCharges) {
      this.zipRegenTimer += dt;
      if (this.zipRegenTimer >= this.heroStats.zipRechargeSec) {
        this.zipRegenTimer = 0;
        this.zipCharges++;
      }
    }

    if (this.webShotCooldown > 0) this.webShotCooldown -= realDt;
    if (this.shotRecoil > 0) this.shotRecoil = Math.max(0, this.shotRecoil - realDt * 6.0);
    if (this.player.dodgeCooldown > 0) this.player.dodgeCooldown -= dt;
    if (this.player.dodgeTimer > 0) this.player.dodgeTimer -= dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;

    this.comboState = tickComboTimer(this.comboState, dt);

    this.camera.getWorldDirection(this._camFwd);
    this.strikeTargetEnemy = this.enemies.findBestLockTarget(this.player.pos, {
      x: this._camFwd.x,
      y: this._camFwd.y,
      z: this._camFwd.z,
    });

    if (this.justPressed.has('Space')) {
      this.player.jumpBufferTimer = 0.13;
    }
    if (this.justPressed.has('KeyE')) {
      if (this.player.grounded) {
        this.player.vel.y = 13.0;
        this.player.grounded = false;
        this.tryStartSwing();
      } else {
        this.tryStartSwing();
      }
    }
    if (this.justPressed.has('KeyF')) {
      this.triggerWebZipOrStrike();
    }
    if (this.justPressed.has('KeyQ')) {
      this.fireWebShotAction();
    }
    if (this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight')) {
      this.triggerDodge();
    }
    if (this.justPressed.has('KeyC') || this.justPressed.has('ControlLeft')) {
      this.triggerSlam();
    }
    if (this.justPressed.has('KeyT')) {
      this.talkToNearestCitizen();
    }
    this.justPressed.clear();

    const flatFwd = this.getCameraForwardFlat();
    const rightX = -flatFwd.z;
    const rightZ = flatFwd.x;
    let wishX = 0;
    let wishZ = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) {
      wishX += flatFwd.x;
      wishZ += flatFwd.z;
    }
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) {
      wishX -= flatFwd.x;
      wishZ -= flatFwd.z;
    }
    if (this.keysHeld.has('KeyA')) {
      wishX -= rightX;
      wishZ -= rightZ;
    }
    if (this.keysHeld.has('KeyD')) {
      wishX += rightX;
      wishZ += rightZ;
    }
    if (Math.abs(this.virtualMoveX) > 0.01 || Math.abs(this.virtualMoveY) > 0.01) {
      wishX += flatFwd.x * this.virtualMoveY + rightX * this.virtualMoveX;
      wishZ += flatFwd.z * this.virtualMoveY + rightZ * this.virtualMoveX;
    }
    const wishNorm = normalizeVec({ x: wishX, y: 0, z: wishZ });
    const hasWish = vecLength(wishNorm) > 0.05;
    if (hasWish && this.tutorialActive) {
      this.tutorialMoved = true;
    }

    // Gentle auto-chase camera alignment when Camera Lock is off and player is moving sideways/swinging
    if (!this.cameraLockActive && !this.middleDragging && hasWish) {
      const horizSpd = Math.hypot(this.player.vel.x, this.player.vel.z);
      if (horizSpd > 6) {
        const targetYaw = Math.atan2(-this.player.vel.x, -this.player.vel.z);
        this.camYaw = dampAngle(this.camYaw, targetYaw, 1.35, realDt);
      }
    }

    if (this.player.grounded) {
      this.player.coyoteTimer = 0.11;
    } else if (this.player.coyoteTimer > 0) {
      this.player.coyoteTimer -= dt;
    }

    if (this.player.jumpBufferTimer > 0) {
      this.player.jumpBufferTimer -= dt;
      if (this.player.swinging) {
        this.releaseSwing(true);
        this.player.jumpBufferTimer = 0;
      } else if (this.player.coyoteTimer > 0) {
        this.player.vel.y = JUMP_IMPULSE;
        this.player.grounded = false;
        this.player.coyoteTimer = 0;
        this.player.jumpBufferTimer = 0;
        this.player.squashY = 1.18;
        this.audio.playJump();
        if (this.tutorialActive) {
          this.tutorialJumped = true;
        }
      } else if (this.player.wallNormal) {
        this.player.vel.x = this.player.wallNormal.x * 16 + flatFwd.x * 8;
        this.player.vel.z = this.player.wallNormal.z * 16 + flatFwd.z * 8;
        this.player.vel.y = JUMP_IMPULSE * 1.08;
        this.player.wallNormal = null;
        this.player.jumpBufferTimer = 0;
        this.player.squashY = 1.2;
        this.audio.playJump();
        if (this.tutorialActive) {
          this.tutorialJumped = true;
        }
      }
    }

    if (this.tutorialActive && this.tutorialMoved && this.tutorialJumped) {
      this.advanceTutorialStep('move');
    }

    if ((this.keysHeld.has('KeyE') || this.mouseSwingHeld || this.virtualSwingHeld) && !this.player.swinging && !this.player.grounded && !this.player.zipping) {
      this.tryStartSwing();
    }

    const prevYVel = this.player.vel.y;
    const wasGrounded = this.player.grounded;

    const subSteps = Math.max(
      1,
      Math.min(5, Math.ceil((vecLength(this.player.vel) * dt) / 0.72)),
    );
    const subDt = dt / subSteps;
    let groundedOnRoofAny = false;
    let lastWallNormal: { x: number; y: number; z: number } | null = null;

    for (let step = 0; step < subSteps; step++) {
      if (this.player.zipping && this.player.zipTarget) {
        this.player.zipTimer -= subDt;
        if (this.zipToEnemyTarget && this.zipToEnemyTarget.state !== 'ko') {
          this.player.zipTarget.x = this.zipToEnemyTarget.pos.x;
          this.player.zipTarget.y =
            this.zipToEnemyTarget.kind === 'enforcer'
              ? this.zipToEnemyTarget.pos.y + 1.4
              : this.zipToEnemyTarget.pos.y;
          this.player.zipTarget.z = this.zipToEnemyTarget.pos.z;
        }

        const toTarget = {
          x: this.player.zipTarget.x - this.player.pos.x,
          y: this.player.zipTarget.y - this.player.pos.y,
          z: this.player.zipTarget.z - this.player.pos.z,
        };
        const dist = vecLength(toTarget);
        const dir = normalizeVec(toTarget);
        const zipSpeed = 58 * this.heroStats.speedMult;
        this.player.vel.x = dir.x * zipSpeed;
        this.player.vel.y = dir.y * zipSpeed;
        this.player.vel.z = dir.z * zipSpeed;
        this.player.pos.x += this.player.vel.x * subDt;
        this.player.pos.y += this.player.vel.y * subDt;
        this.player.pos.z += this.player.vel.z * subDt;

        if (hasWish || dist > 0.5) {
          this.player.yaw = Math.atan2(-dir.x, -dir.z);
        }

        if (this.zipToEnemyTarget && dist < this.zipToEnemyTarget.radius + 1.8) {
          const e = this.zipToEnemyTarget;
          this.player.zipping = false;
          this.player.zipTarget = null;
          this.zipToEnemyTarget = null;
          this.player.vel.y = 12.5;
          this.player.vel.x *= -0.25;
          this.player.vel.z *= -0.25;

          const dmg = Math.round(75 * this.heroStats.damageMult);
          const res = this.enemies.damageEnemy(
            e,
            dmg,
            { x: dir.x * 18, y: 8, z: dir.z * 18 },
            0.75,
          );
          this.comboState = registerComboAction(this.comboState, res.points + 80, 6.0);
          if (res.killed) this.handleEnemyKill();
          this.hitstopTimer = 0.055;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
          this.audio.playStrikeHit(true);
          this.vfx.spawnBurst(e.pos.x, e.pos.y, e.pos.z, 18, 0xf97316, 15, 1.0, 14, 0.45);
        } else if (this.player.zipTimer <= 0 || dist < 1.8) {
          this.player.zipping = false;
          this.player.zipTarget = null;
          this.zipToEnemyTarget = null;
          this.player.vel.y = Math.max(this.player.vel.y * 0.35, 7.0);
        }
      } else if (this.player.swinging && this.player.swingAnchor) {
        stepPendulumSwing(this.player, wishNorm, subDt, this.heroStats.speedMult);
        const horizSpeed = Math.hypot(this.player.vel.x, this.player.vel.z);
        if (horizSpeed > 1.5) {
          this.player.yaw = Math.atan2(-this.player.vel.x, -this.player.vel.z);
        }
      } else {
        if (this.player.grounded) {
          const targetSpeed = hasWish
            ? ((this.keysHeld.has('ShiftLeft') || this.virtualSprint) ? SPRINT_SPEED : RUN_SPEED) * this.heroStats.speedMult
            : 0;
          const accel = hasWish ? 14 : 16;
          this.player.vel.x = damp(this.player.vel.x, wishNorm.x * targetSpeed, accel, subDt);
          this.player.vel.z = damp(this.player.vel.z, wishNorm.z * targetSpeed, accel, subDt);
          if (hasWish) {
            this.player.yaw = Math.atan2(-wishNorm.x, -wishNorm.z);
          }
        } else {
          this.player.vel.y -= GRAVITY * subDt;
          if (hasWish) {
            this.player.vel.x += wishNorm.x * 26 * this.heroStats.speedMult * subDt;
            this.player.vel.z += wishNorm.z * 26 * this.heroStats.speedMult * subDt;
            const hSpd = Math.hypot(this.player.vel.x, this.player.vel.z);
            if (hSpd > 38 * this.heroStats.speedMult) {
              this.player.vel.x *= Math.exp(-0.25 * subDt);
              this.player.vel.z *= Math.exp(-0.25 * subDt);
            }
            this.player.yaw = Math.atan2(-this.player.vel.x, -this.player.vel.z);
          }
        }

        this.player.pos.x += this.player.vel.x * subDt;
        this.player.pos.y += this.player.vel.y * subDt;
        this.player.pos.z += this.player.vel.z * subDt;
      }

      const col = resolveBuildingCollisions(this.player.pos, this.player.vel, this.city.buildings);
      if (col.groundedOnRoof) groundedOnRoofAny = true;
      if (col.wallNormal) lastWallNormal = col.wallNormal;
      if (this.player.zipping && !this.zipToEnemyTarget && col.wallNormal) {
        this.player.zipping = false;
        this.player.zipTarget = null;
        this.player.vel.x = 0;
        this.player.vel.z = 0;
      }
    }

    this.player.wallNormal = lastWallNormal;

    const onFloor = this.player.pos.y <= 0.05 && this.player.vel.y <= 0.1;
    this.player.grounded = groundedOnRoofAny || onFloor;

    if (!this.player.grounded && this.player.wallNormal && hasWish && !this.player.swinging) {
      this.player.vel.y = Math.max(this.player.vel.y, 6.5);
    }

    if (!wasGrounded && this.player.grounded) {
      if (this.player.diving) {
        this.player.diving = false;
        this.executeSlamImpact(this.player.pos);
        this.player.squashY = 0.72;
      } else if (prevYVel < -14) {
        this.player.squashY = 0.78;
        this.audio.playLand(prevYVel < -28);
        this.vfx.spawnBurst(this.player.pos.x, this.player.pos.y + 0.1, this.player.pos.z, 7, 0x94a3b8, 6, 0.6, 12, 0.3);
      }
    }

    const horizStep = Math.hypot(this.player.vel.x, this.player.vel.z) * dt;
    if (this.player.grounded || this.player.wallNormal) {
      this.player.stridePhase += horizStep * 0.78;
    }

    if (this.player.zipping) this.player.pose = 'zip';
    else if (this.player.swinging) this.player.pose = 'swing';
    else if (this.player.diving) this.player.pose = 'slam';
    else if (!this.player.grounded && this.player.wallNormal) this.player.pose = 'wall';
    else if (!this.player.grounded && this.player.vel.y < -18) this.player.pose = 'dive';
    else if (!this.player.grounded) this.player.pose = 'jump';
    else if (Math.hypot(this.player.vel.x, this.player.vel.z) > 1.2) this.player.pose = 'run';
    else this.player.pose = 'idle';

    if (this.player.swingAnchor) {
      this._anchorWorld.set(
        this.player.swingAnchor.x,
        this.player.swingAnchor.y,
        this.player.swingAnchor.z,
      );
      this.hero.updatePose(this.player, dt, this.simElapsed, this._anchorWorld);
      this.vfx.setSwingWeb(
        true,
        this.hero.rightWristWorldPos,
        this.player.swingAnchor.x,
        this.player.swingAnchor.y,
        this.player.swingAnchor.z,
      );
    } else {
      this.hero.updatePose(this.player, dt, this.simElapsed, null);
      this.vfx.setSwingWeb(false, this.hero.rightWristWorldPos);
    }

    if (this.player.zipping && this.player.zipTarget) {
      this.vfx.setZipWeb(
        true,
        this.hero.leftWristWorldPos,
        this.player.zipTarget.x,
        this.player.zipTarget.y,
        this.player.zipTarget.z,
      );
    } else {
      this.vfx.setZipWeb(false, this.hero.leftWristWorldPos);
    }

    let shadowY = 0.02;
    for (const b of this.city.buildings) {
      if (
        Math.abs(this.player.pos.x - b.x) <= b.halfW &&
        Math.abs(this.player.pos.z - b.z) <= b.halfD &&
        this.player.pos.y >= b.height - 0.1
      ) {
        if (b.height > shadowY) shadowY = b.height + 0.02;
      }
    }
    const heightAboveFloor = Math.max(0, this.player.pos.y - shadowY);
    this.contactShadow.position.set(this.player.pos.x, shadowY, this.player.pos.z);
    this.contactShadow.visible = heightAboveFloor < 24;
    const shadowScale = Math.max(0.35, 1.15 - heightAboveFloor * 0.035);
    this.contactShadow.scale.setScalar(shadowScale);
    this.materials.contactShadowMat.opacity = Math.max(0.08, 0.48 - heightAboveFloor * 0.018);

    const totalSpeed = vecLength(this.player.vel);
    this.audio.updateWind(totalSpeed, this.phase === 'playing');
    if (totalSpeed > 24 && Math.random() < 0.65) {
      this.vfx.spawnSpeedStreak(
        this.player.pos.x,
        this.player.pos.y + 1.1,
        this.player.pos.z,
        this.player.vel.x,
        this.player.vel.y,
        this.player.vel.z,
      );
    }

    const sense = this.enemies.update(dt, this.player.pos, this.player.vel, {
      onEnemyTelegraph: () => {
        if (!this.tutorialActive) this.audio.playSpiderSense();
      },
      onPlayerHit: (damage, sourcePos) => {
        if (this.tutorialActive) return; // Invulnerable during Suit AI training
        if (this.player.invulnTimer > 0 || this.phase !== 'playing') return;
        this.hp = Math.max(0, this.hp - damage);
        this.player.invulnTimer = 0.65;
        this.heroFlashTimer = 0.16;
        this.hero.setHitFlash(true);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
        this.hitstopTimer = 0.04;
        this.audio.playHurt();

        const away = normalizeVec({
          x: this.player.pos.x - sourcePos.x,
          y: 0.4,
          z: this.player.pos.z - sourcePos.z,
        });
        this.player.vel.x += away.x * 12;
        this.player.vel.z += away.z * 12;
        this.vfx.spawnBurst(this.player.pos.x, this.player.pos.y + 1.1, this.player.pos.z, 12, 0xef4444, 10, 0.75, 14, 0.35);

        if (this.hp <= 0) {
          this.triggerEndState(false);
        }
      },
      onEnemyShotHit: (enemy, hitPos) => {
        const dmg = Math.round(30 * this.heroStats.damageMult);
        const res = this.enemies.damageEnemy(
          enemy,
          dmg,
          { x: 0, y: 2, z: 0 },
          0.35,
        );
        this.comboState = registerComboAction(this.comboState, res.points, 5.0);
        if (res.killed) this.handleEnemyKill();
        this.audio.playStrikeHit(false);
        this.vfx.spawnBurst(hitPos.x, hitPos.y, hitPos.z, 8, 0xf8fafc, 9, 0.65, 10, 0.3);
      },
      onEnemyExplode: (enemy) => {
        this.audio.playExplosion();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        this.vfx.spawnBurst(enemy.pos.x, enemy.pos.y + 0.6, enemy.pos.z, 24, 0xf97316, 16, 1.15, 12, 0.55);
        // Respawn training threat automatically in Tutorial if destroyed early
        if (this.tutorialActive) {
          this.enemies.spawnWave(
            [{ kind: 'interceptor', count: 1 }],
            this.city.buildings,
            this.player.pos,
            this.saved.timeOfDay,
          );
        }
      },
    });

    // Wave progression (skip during tutorial)
    const waves = getCampaignWavesForTimeOfDay(this.saved.timeOfDay);
    if (!this.tutorialActive && this.enemies.enemies.length === 0 && this.phase === 'playing') {
      if (this.waveAdvanceDelay <= 0) {
        this.waveAdvanceDelay = 1.0;
        if (this.waveIndex < waves.length - 1) {
          this.audio.playWaveClear(false);
          this.setCallout('Sector Cleared!');
        }
      } else {
        this.waveAdvanceDelay -= realDt;
        if (this.waveAdvanceDelay <= 0) {
          if (this.waveIndex < waves.length - 1) {
            this.waveIndex++;
            this.hp = Math.min(this.heroStats.maxHp, this.hp + 35);
            this.spawnCurrentWave();
          } else {
            this.triggerEndState(true);
          }
        }
      }
    }

    this.vfx.update(realDt);

    if (this.strikeTargetEnemy && this.strikeTargetEnemy.state !== 'ko') {
      const te = this.strikeTargetEnemy;
      this.targetDiamond.visible = true;
      this.targetDiamond.position.set(
        te.pos.x,
        te.kind === 'enforcer' ? te.pos.y + 1.4 : te.pos.y,
        te.pos.z,
      );
      this.targetDiamond.scale.setScalar(te.radius * 0.85);
      this.targetDiamond.rotation.y = this.simElapsed * 3.2;
    } else {
      this.targetDiamond.visible = false;
    }

    this.keyLight.position.set(
      this.player.pos.x + 55,
      this.player.pos.y + 95,
      this.player.pos.z + 45,
    );
    this.keyLight.target.position.copy(this.hero.root.position);

    this.hudEmitTimer += realDt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud(false, sense.spiderSenseActive, sense.spiderSenseAngle);
    }
  }

  public triggerEndState(victory: boolean): void {
    this.phase = victory ? 'victory' : 'gameover';
    document.body.dataset.state = 'gameover';
    this.cameraLockActive = false;
    this.audio.silenceLoops();
    this.audio.playWaveClear(victory);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    if (this.comboState.score > this.saved.bestScore) {
      this.saved.bestScore = this.comboState.score;
    }
    if (
      victory &&
      (this.saved.bestClearTime === null || this.elapsedTime < this.saved.bestClearTime)
    ) {
      this.saved.bestClearTime = this.elapsedTime;
    }

    const reward = calculateMayorReward({
      victory,
      threatsCleared: this.threatsCleared,
      maxCombo: this.comboState.maxCombo,
      elapsedTime: this.elapsedTime,
    });
    this.saved.dollars += reward.dollars;
    saveProgress(this.saved);

    if (victory) {
      this.ceremony.setSuit(getSuitById(this.saved.equippedSuit));
      const base = this.ceremony.group.position;
      this.camPos.set(base.x + 2.0, base.y + 3.45, base.z + 9.4);
      this.camLook.set(base.x + 0.1, base.y + 2.15, base.z + 0.4);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.rotation.z = 0;
    }
    this.syncSceneVisibility();

    const boss = this.enemies.enemies.find((e) => e.kind === 'gunship');
    const waves = getCampaignWavesForTimeOfDay(this.saved.timeOfDay);
    this.emitHud(true);
    this.onRunEnd({
      victory,
      score: this.comboState.score,
      bestScore: this.saved.bestScore,
      dollarsEarned: reward.dollars,
      totalDollars: this.saved.dollars,
      mayorMessage: reward.message,
      waveReached: this.waveIndex + 1,
      totalWaves: waves.length,
      threatsCleared: this.threatsCleared,
      maxCombo: this.comboState.maxCombo,
      elapsedTime: this.elapsedTime,
      bestClearTime: this.saved.bestClearTime,
      bossHpPct: boss ? Math.round((boss.hp / boss.maxHp) * 100) : null,
    });
  }

  private updateCamera(realDt: number): void {
    if (this.phase === 'workshop') {
      this._camDesiredPos.copy(this.workshop.group.position).add(this.workshop.cameraPosition);
      this._camTargetLook.copy(this.workshop.group.position).add(this.workshop.cameraLookAt);
      this.camPos.lerp(this._camDesiredPos, 1 - Math.exp(-8 * realDt));
      this.camLook.lerp(this._camTargetLook, 1 - Math.exp(-8 * realDt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.phase === 'victory') {
      const base = this.ceremony.group.position;
      this._camDesiredPos.set(
        base.x + 1.8 + Math.sin(this.simElapsed * 0.35) * 1.4,
        base.y + 3.35 + Math.cos(this.simElapsed * 0.45) * 0.15,
        base.z + 9.2,
      );
      this._camTargetLook.set(base.x + 0.1, base.y + 2.05, base.z + 0.4);
      this.camPos.lerp(this._camDesiredPos, 1 - Math.exp(-6 * realDt));
      this.camLook.lerp(this._camTargetLook, 1 - Math.exp(-6 * realDt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.phase === 'title') {
      this.hero.root.visible = true;
      this.fpArms.root.visible = false;
      const sway = Math.sin(this.simElapsed * 0.35);
      this._camDesiredPos.set(
        3.9 + sway * 0.7,
        39.65 + Math.cos(this.simElapsed * 0.45) * 0.25,
        -4.1 + sway * 0.3,
      );
      this._camTargetLook.set(-4.2, 39.2, -16.5);
      this.camera.position.lerp(this._camDesiredPos, 1 - Math.exp(-4.5 * realDt));
      this.camera.lookAt(this._camTargetLook);
      this.camPos.copy(this.camera.position);
      this.camLook.copy(this._camTargetLook);
      return;
    }

    this.titleCamBlend = damp(this.titleCamBlend, 1, 9.5, realDt);
    this.fpBlend = damp(
      this.fpBlend,
      this.saved.cameraMode === 'first' && this.phase === 'playing' ? 1 : 0,
      15,
      realDt,
    );

    const speed = vecLength(this.player.vel);
    const baseFov = 64 + this.fpBlend * 12;
    const targetFov = clamp(baseFov + Math.max(0, speed - 14) * 0.42, 64, 90);
    this.currentFov = damp(this.currentFov, targetFov, 7, realDt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Zoomed-in 3rd-person heroic framing so Spider-Man looks bigger & more detailed
    const followDist = 4.35 + Math.min(2.35, speed * 0.045);
    const cosPitch = Math.cos(this.camPitch);
    const sinPitch = Math.sin(this.camPitch);
    const offsetX = Math.sin(this.camYaw) * cosPitch * followDist;
    const offsetY = sinPitch * followDist + 0.92;
    const offsetZ = Math.cos(this.camYaw) * cosPitch * followDist;

    this._camTargetLook.set(
      this.player.pos.x,
      this.player.pos.y + 1.48,
      this.player.pos.z,
    );
    this._camDesiredPos.set(
      this._camTargetLook.x + offsetX,
      Math.max(1.2, this._camTargetLook.y + offsetY),
      this._camTargetLook.z + offsetZ,
    );

    this._rayDir.subVectors(this._camDesiredPos, this._camTargetLook);
    const maxDist = this._rayDir.length();
    if (maxDist > 0.1) {
      this._rayDir.divideScalar(maxDist);
      this._raycaster.set(this._camTargetLook, this._rayDir);
      this._raycaster.far = maxDist;
      const hits = this._raycaster.intersectObjects(this.city.colliderMeshes, false);
      if (hits.length > 0 && hits[0].distance < maxDist) {
        const safeDist = Math.max(1.8, hits[0].distance - 0.55);
        this._camDesiredPos.copy(this._camTargetLook).addScaledVector(this._rayDir, safeDist);
      }
    }

    // First-person desired eye position & forward look target
    const eyeBob = this.player.pose === 'run' ? Math.sin(this.player.stridePhase * 2) * 0.055 : 0;
    const eyeHeight = this.player.pos.y + (this.player.pose === 'idle' ? 1.56 : 1.68) + eyeBob;
    this._fpEyePos.set(this.player.pos.x, eyeHeight, this.player.pos.z);
    const lookCos = Math.cos(this.camPitch);
    const fwdX = -Math.sin(this.camYaw) * lookCos;
    const fwdY = -Math.sin(this.camPitch);
    const fwdZ = -Math.cos(this.camYaw) * lookCos;
    this._fpLookTarget.set(
      this._fpEyePos.x + fwdX * 26,
      this._fpEyePos.y + fwdY * 26,
      this._fpEyePos.z + fwdZ * 26,
    );

    // Smoothly blend 3rd <-> 1st person positions & look targets
    this._camDesiredPos.lerp(this._fpEyePos, this.fpBlend);
    this._camTargetLook.lerp(this._fpLookTarget, this.fpBlend);

    // Once mostly in 1st person, lock camera closely to head so body clipping cannot occur
    const posLambda = (8 + this.titleCamBlend * 10) + this.fpBlend * 42;
    const lookLambda = 12 + this.titleCamBlend * 12 + this.fpBlend * 42;
    this.camPos.x = damp(this.camPos.x, this._camDesiredPos.x, posLambda, realDt);
    this.camPos.y = damp(this.camPos.y, this._camDesiredPos.y, posLambda, realDt);
    this.camPos.z = damp(this.camPos.z, this._camDesiredPos.z, posLambda, realDt);

    this.camLook.x = damp(this.camLook.x, this._camTargetLook.x, lookLambda, realDt);
    this.camLook.y = damp(this.camLook.y, this._camTargetLook.y, lookLambda, realDt);
    this.camLook.z = damp(this.camLook.z, this._camTargetLook.z, lookLambda, realDt);

    const yawRate = clamp((this.camYaw - this.prevCamYaw) / Math.max(0.001, realDt), -4, 4);
    this.prevCamYaw = this.camYaw;
    const targetBank = this.player.swinging ? clamp(yawRate * 0.04, -0.085, 0.085) : 0;
    this.camBankRoll = damp(this.camBankRoll, targetBank, 8, realDt);

    const shake = this.cameraTrauma * this.cameraTrauma;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shake * 1.1,
      this.camPos.y + (Math.random() - 0.5) * shake * 1.1,
      this.camPos.z + (Math.random() - 0.5) * shake * 1.1,
    );
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camBankRoll) > 0.0005) {
      this.camera.rotateZ(this.camBankRoll);
    }

    const showFirstPerson = this.phase === 'playing' && this.fpBlend > 0.62;
    this.hero.root.visible = !showFirstPerson;
    this.fpArms.root.visible = showFirstPerson;
    if (showFirstPerson) {
      this.fpArms.root.position.copy(this.camera.position);
      this.fpArms.root.quaternion.copy(this.camera.quaternion);
      this.fpArms.update(this.player, realDt, this.simElapsed, this.shotRecoil);
      if (this.player.swinging && this.player.swingAnchor) {
        this.vfx.setSwingWeb(
          true,
          this.fpArms.rightWristWorldPos,
          this.player.swingAnchor.x,
          this.player.swingAnchor.y,
          this.player.swingAnchor.z,
        );
      }
      if (this.player.zipping && this.player.zipTarget) {
        this.vfx.setZipWeb(
          true,
          this.fpArms.leftWristWorldPos,
          this.player.zipTarget.x,
          this.player.zipTarget.y,
          this.player.zipTarget.z,
        );
      }
    }
  }

  private getTutorialHudState(): TutorialHudState {
    if (!this.tutorialActive) {
      return {
        active: false,
        stepIndex: 0,
        totalSteps: TUTORIAL_STEPS.length,
        stepId: 'done',
        speaker: 'KAREN Suit AI',
        title: '',
        instruction: '',
        aiTip: '',
        completed: false,
      };
    }

    if (this.tutorialCompleted) {
      return {
        active: true,
        stepIndex: TUTORIAL_STEPS.length,
        totalSteps: TUTORIAL_STEPS.length,
        stepId: 'done',
        speaker: 'KAREN Suit AI',
        title: 'Calibration Complete',
        instruction: 'You earned $150 training stipend. Ready for live patrol!',
        aiTip: 'KAREN AI: All web-shooters and combat protocols verified.',
        completed: true,
      };
    }

    const spec = TUTORIAL_STEPS[this.tutorialStepIdx];
    const touch = this.isPhoneModeActive();
    let instruction = spec.instruction;
    if (touch) {
      if (spec.id === 'move') instruction = 'Drag the Left Stick and tap JUMP to leap off the helipad.';
      else if (spec.id === 'swing') instruction = 'While airborne, hold SWING to attach a web-line and swing.';
      else if (spec.id === 'shot') instruction = 'Tap SHOT to fire pressurized impact webbing at the target drone.';
      else if (spec.id === 'strike') instruction = 'Face a drone and tap STRIKE to zip-strike across the sky.';
      else if (spec.id === 'dodge') instruction = 'Tap DODGE to perform an acrobatic evade maneuver.';
    }

    return {
      active: true,
      stepIndex: this.tutorialStepIdx + 1,
      totalSteps: TUTORIAL_STEPS.length,
      stepId: spec.id,
      speaker: 'KAREN Suit AI',
      title: spec.title,
      instruction,
      aiTip: spec.aiTip,
      completed: false,
    };
  }

  private emitHud(
    force: boolean,
    spiderSenseActive = false,
    spiderSenseAngleRad = 0,
  ): void {
    if (!force && this.phase === 'title') return;

    const flat = this.getCameraForwardFlat();
    const hasSwingTarget =
      !this.player.grounded &&
      selectBestSwingAnchor(
        this.player.pos,
        { x: flat.x, y: 0, z: flat.z },
        this.city.anchors,
      ) !== null;

    const boss = this.enemies.enemies.find(
      (e) => e.kind === 'gunship' && e.state !== 'ko',
    );

    const waves = getCampaignWavesForTimeOfDay(this.saved.timeOfDay);

    this.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.hp),
      maxHp: this.heroStats.maxHp,
      ghostHp: Math.round(this.ghostHp),
      zipCharges: this.zipCharges,
      maxZipCharges: this.heroStats.maxZipCharges,
      zipCooldownPct:
        this.zipCharges < this.heroStats.maxZipCharges
          ? this.zipRegenTimer / this.heroStats.zipRechargeSec
          : 1,
      score: Math.round(this.comboState.score),
      bestScore: Math.max(this.saved.bestScore, Math.round(this.comboState.score)),
      dollars: this.saved.dollars,
      equippedSuit: this.saved.equippedSuit,
      unlockedSuits: [...this.saved.unlockedSuits],
      upgrades: { ...this.saved.upgrades },
      timeOfDay: this.saved.timeOfDay,
      combo: this.comboState.combo,
      comboTimerPct: this.comboState.combo > 0 ? clamp(this.comboState.timer / 5.5, 0, 1) : 0,
      maxCombo: this.comboState.maxCombo,
      wave: this.waveIndex + 1,
      totalWaves: waves.length,
      enemiesRemaining: this.enemies.enemies.filter((e) => e.state !== 'ko').length,
      speedKmh: Math.round(vecLength(this.player.vel) * 3.6),
      altitudeM: Math.round(this.player.pos.y),
      isSwinging: this.player.swinging,
      hasSwingTarget,
      hasStrikeTarget: this.strikeTargetEnemy !== null,
      strikeTargetLabel: this.strikeTargetEnemy ? this.strikeTargetEnemy.label : '',
      spiderSenseActive,
      spiderSenseAngleRad: spiderSenseAngleRad - this.camYaw,
      elapsedTime: this.elapsedTime,
      bestClearTime: this.saved.bestClearTime,
      threatsCleared: this.threatsCleared,
      bossHpPct: boss ? Math.round((boss.hp / boss.maxHp) * 100) : null,
      bossName: boss ? boss.label : null,
      muted: this.audio.isMuted(),
      volume: this.audio.getVolume(),
      cameraMode: this.saved.cameraMode,
      cameraLockActive: this.cameraLockActive,
      phoneMode: this.isPhoneModeActive(),
      actionCallout: this.actionCallout,
      nearbyCitizenName: this.nearbyCitizen ? this.nearbyCitizen.name : null,
      citizenDialogue: this.citizenDialogue ? { ...this.citizenDialogue } : null,
      tutorial: this.getTutorialHudState(),
    });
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

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (this.phase === 'title') {
        this.simElapsed += dt;
        this.city.updateAmbient(this.simElapsed, dt);
        this.hero.updatePose(this.player, dt, this.simElapsed, null);
        this.updateCamera(dt);
      } else if (this.phase === 'workshop') {
        this.simElapsed += dt;
        this.workshop.update(this.simElapsed, dt);
        this.updateCamera(dt);
      } else if (this.phase === 'playing') {
        this.simElapsed += dt;
        this.city.updateAmbient(this.simElapsed, dt);
        this.stepSimulation(dt);
        this.updateCamera(dt);
      } else if (this.phase === 'victory') {
        this.simElapsed += dt;
        this.ceremony.update(this.simElapsed, dt);
        this.updateCamera(dt);
      } else if (this.phase === 'gameover') {
        this.simElapsed += dt;
        this.city.updateAmbient(this.simElapsed, dt);
        this.vfx.update(dt);
        this.updateCamera(dt);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.city.dispose();
    this.workshop.dispose();
    this.ceremony.dispose();
    this.materials.dispose();
    this.hero.dispose();
    this.fpArms.dispose();
    this.vfx.dispose();
    this.enemies.dispose();
    this.contactShadow.geometry.dispose();
    this.targetDiamond.geometry.dispose();
    (this.targetDiamond.material as THREE.Material).dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
