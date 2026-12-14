export type GamePhase = 'title' | 'workshop' | 'playing' | 'paused' | 'victory' | 'gameover';

export type TimeOfDay = 'day' | 'evening' | 'night' | 'christmas' | 'newyear';

export type CameraMode = 'third' | 'first';

export type SuitId =
  | 'classic'
  | 'iron_spider'
  | 'stealth'
  | 'winter_festive'
  | 'velocity'
  | 'symbiote'
  | 'future_foundation';

export type UpgradeKey =
  | 'strength'
  | 'vitality'
  | 'webTech'
  | 'agility'
  | 'nanoRepair'
  | 'shockwave';

export type UpgradeLevels = Record<UpgradeKey, number>;

export interface SuitDefinition {
  id: SuitId;
  name: string;
  tagline: string;
  deviceLabel: string;
  cost: number;
  primaryColor: number;
  secondaryColor: number;
  trimColor: number;
  eyeColor: number;
  bonusHp: number;
  damageMult: number;
  speedMult: number;
  extraZips: number;
  lifestealOnKill: number;
}

export interface UpgradeDefinition {
  key: UpgradeKey;
  name: string;
  effectLabel: string;
  maxLevel: number;
  costs: [number, number, number];
}

export interface ComputedHeroStats {
  maxHp: number;
  damageMult: number;
  speedMult: number;
  maxZipCharges: number;
  zipRechargeSec: number;
  lifestealOnKill: number;
  regenPerSec: number;
  slamRadiusMult: number;
}

export type TutorialStepId = 'move' | 'swing' | 'shot' | 'strike' | 'dodge' | 'done';

export interface TutorialHudState {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  stepId: TutorialStepId;
  speaker: string;
  title: string;
  instruction: string;
  aiTip: string;
  completed: boolean;
}

export type HeroPoseMode =
  | 'idle'
  | 'stand'
  | 'run'
  | 'jump'
  | 'swing'
  | 'dive'
  | 'wall'
  | 'zip'
  | 'slam';

export type EnemyKind = 'interceptor' | 'enforcer' | 'charger' | 'gunship';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BuildingBox {
  id: string;
  x: number; // center X
  z: number; // center Z
  halfW: number;
  halfD: number;
  minY?: number; // base Y (0 for main shaft, shaft top for upper setback)
  height: number; // roof Y
  hasSpire?: boolean;
  spireHeight?: number;
  isLandmark?: boolean;
}

export interface CitizenDialogueState {
  speaker: string;
  text: string;
  replySpeaker: string;
  replyText: string;
}

export interface SwingAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
  buildingId: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  ghostHp: number;
  zipCharges: number;
  maxZipCharges: number;
  zipCooldownPct: number;
  score: number;
  bestScore: number;
  dollars: number;
  equippedSuit: SuitId;
  unlockedSuits: SuitId[];
  upgrades: UpgradeLevels;
  timeOfDay: TimeOfDay;
  combo: number;
  comboTimerPct: number;
  maxCombo: number;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  speedKmh: number;
  altitudeM: number;
  isSwinging: boolean;
  hasSwingTarget: boolean;
  hasStrikeTarget: boolean;
  strikeTargetLabel: string;
  spiderSenseActive: boolean;
  spiderSenseAngleRad: number;
  elapsedTime: number;
  bestClearTime: number | null;
  threatsCleared: number;
  bossHpPct: number | null;
  bossName: string | null;
  muted: boolean;
  volume: number;
  cameraLockActive: boolean;
  cameraMode: CameraMode;
  phoneMode: boolean;
  actionCallout: string;
  nearbyCitizenName: string | null;
  citizenDialogue: CitizenDialogueState | null;
  tutorial: TutorialHudState;
}

export interface RunSummary {
  victory: boolean;
  score: number;
  bestScore: number;
  dollarsEarned: number;
  totalDollars: number;
  mayorMessage: string;
  waveReached: number;
  totalWaves: number;
  threatsCleared: number;
  maxCombo: number;
  elapsedTime: number;
  bestClearTime: number | null;
  bossHpPct: number | null;
}

export interface PlayerPhysicsState {
  pos: Vec3;
  vel: Vec3;
  yaw: number; // radians, 0 = -Z forward
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  wallNormal: Vec3 | null;
  swinging: boolean;
  swingAnchor: Vec3 | null;
  swingLength: number;
  zipping: boolean;
  zipTarget: Vec3 | null;
  zipTimer: number;
  diving: boolean;
  dodgeTimer: number;
  dodgeCooldown: number;
  invulnTimer: number;
  stridePhase: number;
  squashY: number;
  pose: HeroPoseMode;
}
