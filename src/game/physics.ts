import type {
  BuildingBox,
  ComputedHeroStats,
  EnemyKind,
  PlayerPhysicsState,
  SuitDefinition,
  SuitId,
  SwingAnchor,
  TimeOfDay,
  UpgradeDefinition,
  UpgradeLevels,
  Vec3,
} from './types';

export const GRAVITY = 30.0;
export const SWING_GRAVITY = 26.0;
export const RUN_SPEED = 17.5;
export const SPRINT_SPEED = 24.5;
export const JUMP_IMPULSE = 16.5;
export const SWING_RELEASE_UP_BOOST = 7.5;
export const SWING_PUMP_ACCEL = 28.0;
export const MAX_AIR_SPEED = 64.0;
export const CITY_BOUNDARY_RADIUS = 230.0;

export const SUIT_CATALOG: SuitDefinition[] = [
  {
    id: 'classic',
    name: 'Classic Crimson',
    tagline: 'Balanced nocturnal patrol weave',
    deviceLabel: 'Dual Mk.I Web-Shooters & Spidey-Tracer',
    cost: 0,
    primaryColor: 0xb91c1c,
    secondaryColor: 0x0f172a,
    trimColor: 0x94a3b8,
    eyeColor: 0xf1f5f9,
    bonusHp: 0,
    damageMult: 1.0,
    speedMult: 1.0,
    extraZips: 0,
    lifestealOnKill: 0,
  },
  {
    id: 'iron_spider',
    name: 'Iron-Spider Mk.IV',
    tagline: '+35 Suit HP · +25% Strike & Web Damage',
    deviceLabel: 'Gold Nano-Armored Gauntlets & Optical HUD Lenses',
    cost: 400,
    primaryColor: 0x991b1b,
    secondaryColor: 0x1e293b,
    trimColor: 0xf59e0b,
    eyeColor: 0xfef08a,
    bonusHp: 35,
    damageMult: 1.25,
    speedMult: 1.05,
    extraZips: 0,
    lifestealOnKill: 0,
  },
  {
    id: 'winter_festive',
    name: 'Holiday Frost Weave',
    tagline: '+45 Suit HP · +20% Damage · +10% Swing Speed',
    deviceLabel: 'Thermal Pine-Gold Trim & Cryo Web-Fluid Cartridges',
    cost: 550,
    primaryColor: 0xdc2626,
    secondaryColor: 0x14532d,
    trimColor: 0xfbbf24,
    eyeColor: 0xfef9c3,
    bonusHp: 45,
    damageMult: 1.2,
    speedMult: 1.1,
    extraZips: 0,
    lifestealOnKill: 0,
  },
  {
    id: 'stealth',
    name: 'Stealth Night-Ops',
    tagline: '+20% Swing Speed · +1 Zip Charge · Fast Recharge',
    deviceLabel: 'Omni-Wave Cloak Emitter & Cryo-Cyan Visor Array',
    cost: 650,
    primaryColor: 0x1e293b,
    secondaryColor: 0x090d16,
    trimColor: 0x38bdf8,
    eyeColor: 0x38bdf8,
    bonusHp: 15,
    damageMult: 1.15,
    speedMult: 1.2,
    extraZips: 1,
    lifestealOnKill: 0,
  },
  {
    id: 'velocity',
    name: 'Velocity Cyber-Pulse',
    tagline: '+30% Swing & Sprint Speed · +1 Zip Charge',
    deviceLabel: 'Cobalt Micro-Thrusters & High-Output Coil Shooters',
    cost: 800,
    primaryColor: 0x1d4ed8,
    secondaryColor: 0x0f172a,
    trimColor: 0x22d3ee,
    eyeColor: 0x67e8f9,
    bonusHp: 25,
    damageMult: 1.2,
    speedMult: 1.3,
    extraZips: 1,
    lifestealOnKill: 0,
  },
  {
    id: 'symbiote',
    name: 'Symbiote Apex',
    tagline: '+60 Suit HP · +45% Damage · +15 HP Takedown',
    deviceLabel: 'Bio-Reactive Tendril Core & Organic Web Vents',
    cost: 1000,
    primaryColor: 0x11131a,
    secondaryColor: 0x050608,
    trimColor: 0xf8fafc,
    eyeColor: 0xffffff,
    bonusHp: 60,
    damageMult: 1.45,
    speedMult: 1.15,
    extraZips: 1,
    lifestealOnKill: 15,
  },
  {
    id: 'future_foundation',
    name: 'Quantum Foundation',
    tagline: '+75 Suit HP · +50% Damage · +20% Speed · +10 HP Kill',
    deviceLabel: 'Unstable-Molecule Lattice & Quantum Impact Projectors',
    cost: 1200,
    primaryColor: 0xe2e8f0,
    secondaryColor: 0x0f172a,
    trimColor: 0x0ea5e9,
    eyeColor: 0x38bdf8,
    bonusHp: 75,
    damageMult: 1.5,
    speedMult: 1.2,
    extraZips: 1,
    lifestealOnKill: 10,
  },
];

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    key: 'strength',
    name: 'Kinetic Web-Force',
    effectLabel: '+20% Web-Strike, Shot & Slam Damage per level',
    maxLevel: 3,
    costs: [150, 300, 500],
  },
  {
    key: 'vitality',
    name: 'Titanium Weave',
    effectLabel: '+25 Max Suit Integrity per level',
    maxLevel: 3,
    costs: [150, 300, 500],
  },
  {
    key: 'webTech',
    name: 'Pressurized Shooters',
    effectLabel: 'Faster Zip Recharge · +1 Max Zip at Lv.2',
    maxLevel: 3,
    costs: [150, 300, 500],
  },
  {
    key: 'agility',
    name: 'Kinetic Thrusters',
    effectLabel: '+12% Swing & Air Speed per level',
    maxLevel: 3,
    costs: [150, 300, 500],
  },
  {
    key: 'nanoRepair',
    name: 'Auto-Med Nano-Gel',
    effectLabel: '+2.5 HP/s Passive Regen & +5 Kill Heal per level',
    maxLevel: 3,
    costs: [175, 350, 550],
  },
  {
    key: 'shockwave',
    name: 'Concussion Gauntlets',
    effectLabel: '+22% Web-Slam Blast Radius per level',
    maxLevel: 3,
    costs: [175, 350, 550],
  },
];

export function getSuitById(id: SuitId): SuitDefinition {
  return SUIT_CATALOG.find((s) => s.id === id) ?? SUIT_CATALOG[0];
}

export function computeHeroStats(
  suitId: SuitId,
  upgrades: UpgradeLevels,
): ComputedHeroStats {
  const suit = getSuitById(suitId);
  const strLv = clamp(upgrades.strength, 0, 3);
  const vitLv = clamp(upgrades.vitality, 0, 3);
  const techLv = clamp(upgrades.webTech, 0, 3);
  const agiLv = clamp(upgrades.agility, 0, 3);
  const nanoLv = clamp(upgrades.nanoRepair ?? 0, 0, 3);
  const shockLv = clamp(upgrades.shockwave ?? 0, 0, 3);

  return {
    maxHp: 100 + suit.bonusHp + vitLv * 25,
    damageMult: suit.damageMult * (1 + strLv * 0.2),
    speedMult: suit.speedMult * (1 + agiLv * 0.12),
    maxZipCharges: 3 + suit.extraZips + (techLv >= 2 ? 1 : 0),
    zipRechargeSec: Math.max(0.85, 2.2 - techLv * 0.35 - (suit.id === 'stealth' ? 0.25 : 0)),
    lifestealOnKill: suit.lifestealOnKill + nanoLv * 5,
    regenPerSec: nanoLv * 2.5,
    slamRadiusMult: 1 + shockLv * 0.22,
  };
}

export function calculateMayorReward(params: {
  victory: boolean;
  threatsCleared: number;
  maxCombo: number;
  elapsedTime: number;
}): { dollars: number; message: string } {
  if (params.victory) {
    const speedBonus = params.elapsedTime < 60 ? 150 : params.elapsedTime < 95 ? 90 : 40;
    const comboBonus = Math.min(160, params.maxCombo * 20);
    const dollars = 350 + speedBonus + comboBonus;
    return {
      dollars,
      message: `Mayor's Office Grant: $${dollars} wired for securing the skyline.`,
    };
  }
  const assistPay = Math.min(160, params.threatsCleared * 35 + 25);
  return {
    dollars: assistPay,
    message: `City Response Stipend: $${assistPay} awarded for threats neutralized.`,
  };
}

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function computeVirtualJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): {
  moveX: number;
  moveY: number;
  sprinting: boolean;
  clampedX: number;
  clampedY: number;
} {
  if (maxRadius <= 0) {
    return { moveX: 0, moveY: 0, sprinting: false, clampedX: 0, clampedY: 0 };
  }
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) {
    return { moveX: 0, moveY: 0, sprinting: false, clampedX: 0, clampedY: 0 };
  }
  const clampedDist = Math.min(dist, maxRadius);
  const nx = dx / dist;
  const ny = dy / dist;
  const clampedX = nx * clampedDist;
  const clampedY = ny * clampedDist;
  const normMag = clampedDist / maxRadius;
  if (normMag <= deadzone) {
    return { moveX: 0, moveY: 0, sprinting: false, clampedX, clampedY };
  }
  const activeMag = (normMag - deadzone) / (1 - deadzone);
  return {
    moveX: nx * activeMag,
    moveY: -ny * activeMag, // screen -Y is forward (+1)
    sprinting: normMag >= 0.82,
    clampedX,
    clampedY,
  };
}

export function vecLength(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function normalizeVec(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-6) return { x: 0, y: 0, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function dotVec(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function groundHeightAt(
  x: number,
  z: number,
  currentY: number,
  buildings: BuildingBox[],
): number {
  let maxGround = 0;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (
      Math.abs(x - b.x) <= b.halfW + 0.35 &&
      Math.abs(z - b.z) <= b.halfD + 0.35
    ) {
      if (currentY >= b.height - 0.85 && b.height > maxGround) {
        maxGround = b.height;
      }
    }
  }
  return maxGround;
}

export function resolveBuildingCollisions(
  pos: Vec3,
  vel: Vec3,
  buildings: BuildingBox[],
  playerRadius = 0.65,
  playerHeight = 1.85,
): { groundedOnRoof: boolean; wallNormal: Vec3 | null; roofY: number } {
  let groundedOnRoof = false;
  let wallNormal: Vec3 | null = null;
  let roofY = 0;

  // Run 2 passes so overlapping setback boxes / corners resolve cleanly
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const baseY = b.minY ?? 0;
      const minX = b.x - b.halfW - playerRadius;
      const maxX = b.x + b.halfW + playerRadius;
      const minZ = b.z - b.halfD - playerRadius;
      const maxZ = b.z + b.halfD + playerRadius;

      if (pos.x <= minX || pos.x >= maxX || pos.z <= minZ || pos.z >= maxZ) {
        continue;
      }

      if (pos.y >= b.height + 0.15 || pos.y + playerHeight <= baseY) {
        continue;
      }

      const stepTolerance = 0.9;
      if (pos.y >= b.height - stepTolerance && vel.y <= 4.0) {
        pos.y = b.height;
        if (vel.y < 0) vel.y = 0;
        groundedOnRoof = true;
        if (b.height > roofY) roofY = b.height;
        continue;
      }

      // Push horizontally out of solid building volume (including upper rim when moving upward)
      if (pos.y < b.height - 0.05 && pos.y + playerHeight > baseY) {
        const dxLeft = Math.abs(pos.x - minX);
        const dxRight = Math.abs(maxX - pos.x);
        const dzFront = Math.abs(pos.z - minZ);
        const dzBack = Math.abs(maxZ - pos.z);
        const minPen = Math.min(dxLeft, dxRight, dzFront, dzBack);

        if (minPen === dxLeft) {
          pos.x = minX;
          if (vel.x > 0) vel.x = 0;
          wallNormal = { x: -1, y: 0, z: 0 };
        } else if (minPen === dxRight) {
          pos.x = maxX;
          if (vel.x < 0) vel.x = 0;
          wallNormal = { x: 1, y: 0, z: 0 };
        } else if (minPen === dzFront) {
          pos.z = minZ;
          if (vel.z > 0) vel.z = 0;
          wallNormal = { x: 0, y: 0, z: -1 };
        } else {
          pos.z = maxZ;
          if (vel.z < 0) vel.z = 0;
          wallNormal = { x: 0, y: 0, z: 1 };
        }
      }
    }
  }

  if (pos.y <= 0) {
    pos.y = 0;
    if (vel.y < 0) vel.y = 0;
  }

  const distSq = pos.x * pos.x + pos.z * pos.z;
  if (distSq > CITY_BOUNDARY_RADIUS * CITY_BOUNDARY_RADIUS) {
    const dist = Math.sqrt(distSq);
    const nx = pos.x / dist;
    const nz = pos.z / dist;
    pos.x = nx * CITY_BOUNDARY_RADIUS;
    pos.z = nz * CITY_BOUNDARY_RADIUS;
    const outward = vel.x * nx + vel.z * nz;
    if (outward > 0) {
      vel.x -= nx * outward * 1.25;
      vel.z -= nz * outward * 1.25;
    }
  }

  return { groundedOnRoof, wallNormal, roofY };
}

export function selectBestSwingAnchor(
  playerPos: Vec3,
  forwardDir: Vec3,
  anchors: SwingAnchor[],
  maxRange = 115,
): SwingAnchor | null {
  let best: SwingAnchor | null = null;
  let bestScore = -Infinity;
  const fwd = normalizeVec({ x: forwardDir.x, y: 0, z: forwardDir.z });

  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const dx = a.x - playerPos.x;
    const dy = a.y - playerPos.y;
    const dz = a.z - playerPos.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist < 7 || dist > maxRange) continue;
    if (dy < 1.5) continue;

    const horizLen = Math.hypot(dx, dz) || 1;
    const forwardDot = (dx / horizLen) * fwd.x + (dz / horizLen) * fwd.z;
    if (forwardDot < -0.15) continue;

    const distScore = 1 - Math.abs(dist - 28) / maxRange;
    const heightScore = clamp(dy / 26, 0, 1.3);
    const score = forwardDot * 2.2 + distScore * 1.4 + heightScore * 0.9;

    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }

  return best;
}

export function stepPendulumSwing(
  state: PlayerPhysicsState,
  wishDir: Vec3,
  dt: number,
  speedMult = 1.0,
): void {
  if (!state.swinging || !state.swingAnchor) return;

  const anchor = state.swingAnchor;
  state.vel.y -= SWING_GRAVITY * dt;

  const rx = state.pos.x - anchor.x;
  const ry = state.pos.y - anchor.y;
  const rz = state.pos.z - anchor.z;
  const dist = Math.hypot(rx, ry, rz) || 1;

  const nx = rx / dist;
  const ny = ry / dist;
  const nz = rz / dist;

  const wishNorm = normalizeVec(wishDir);
  if (vecLength(wishNorm) > 0.01) {
    const radialWish = wishNorm.x * nx + wishNorm.y * ny + wishNorm.z * nz;
    const tx = wishNorm.x - radialWish * nx;
    const ty = wishNorm.y - radialWish * ny;
    const tz = wishNorm.z - radialWish * nz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const pump = SWING_PUMP_ACCEL * speedMult;
    state.vel.x += (tx / tLen) * pump * dt;
    state.vel.y += (ty / tLen) * pump * 0.4 * dt;
    state.vel.z += (tz / tLen) * pump * dt;
  }

  if (state.pos.y < 14 && state.swingLength > 10) {
    state.swingLength = Math.max(10, state.swingLength - 14 * dt);
  }

  state.pos.x += state.vel.x * dt;
  state.pos.y += state.vel.y * dt;
  state.pos.z += state.vel.z * dt;

  const postX = state.pos.x - anchor.x;
  const postY = state.pos.y - anchor.y;
  const postZ = state.pos.z - anchor.z;
  const postDist = Math.hypot(postX, postY, postZ) || 1;

  if (postDist > state.swingLength) {
    const pnx = postX / postDist;
    const pny = postY / postDist;
    const pnz = postZ / postDist;

    state.pos.x = anchor.x + pnx * state.swingLength;
    state.pos.y = anchor.y + pny * state.swingLength;
    state.pos.z = anchor.z + pnz * state.swingLength;

    const radialVel = state.vel.x * pnx + state.vel.y * pny + state.vel.z * pnz;
    if (radialVel > 0) {
      state.vel.x -= radialVel * pnx;
      state.vel.y -= radialVel * pny;
      state.vel.z -= radialVel * pnz;
    }
  }

  const maxSpeed = MAX_AIR_SPEED * speedMult;
  const speed = vecLength(state.vel);
  if (speed > maxSpeed) {
    const scale = maxSpeed / speed;
    state.vel.x *= scale;
    state.vel.y *= scale;
    state.vel.z *= scale;
  }
}

export interface ComboState {
  combo: number;
  maxCombo: number;
  timer: number;
  score: number;
}

export function registerComboAction(
  state: ComboState,
  basePoints: number,
  duration = 5.0,
): ComboState {
  const nextCombo = Math.min(8, state.combo + 1);
  const multiplier = Math.max(1, nextCombo);
  return {
    combo: nextCombo,
    maxCombo: Math.max(state.maxCombo, nextCombo),
    timer: duration,
    score: state.score + Math.round(basePoints * multiplier),
  };
}

export function tickComboTimer(state: ComboState, dt: number): ComboState {
  if (state.combo <= 0) return state;
  const nextTimer = state.timer - dt;
  if (nextTimer <= 0) {
    return { ...state, combo: 0, timer: 0 };
  }
  return { ...state, timer: nextTimer };
}

export interface WaveDefinition {
  wave: number;
  title: string;
  spawns: Array<{ kind: EnemyKind; count: number }>;
}

const SKYLINE_LABELS: Record<TimeOfDay, Record<EnemyKind, string>> = {
  night: {
    interceptor: 'Hunter Drone',
    charger: 'Rammer Drone',
    enforcer: 'Siege Sentinel',
    gunship: 'Apex Gunship',
  },
  day: {
    interceptor: 'Sky-Glider Raider',
    charger: 'Rhino Shock-Bruiser',
    enforcer: 'Armored Enforcer',
    gunship: 'Rhino Exo-Titan',
  },
  evening: {
    interceptor: 'Volt Phantom',
    charger: 'Arc Striker',
    enforcer: 'Tesla Warden',
    gunship: 'Electro Storm-Lord',
  },
  christmas: {
    interceptor: 'Frost-Wing Imp',
    charger: 'Sleigh Rammer',
    enforcer: 'Ice Golem Guard',
    gunship: 'Krampus Frost-Titan',
  },
  newyear: {
    interceptor: 'Pyro-Specter',
    charger: 'Prism Trickster',
    enforcer: 'Mirage Guardian',
    gunship: 'Mysterio Illusionist',
  },
};

export function getEnemyDisplayLabel(kind: EnemyKind, tod: TimeOfDay): string {
  return SKYLINE_LABELS[tod]?.[kind] ?? SKYLINE_LABELS.night[kind];
}

export function getCampaignWavesForTimeOfDay(tod: TimeOfDay): WaveDefinition[] {
  switch (tod) {
    case 'day':
      return [
        {
          wave: 1,
          title: 'Sector 1 · Sky-Glider Ambush',
          spawns: [
            { kind: 'interceptor', count: 2 },
            { kind: 'charger', count: 1 },
          ],
        },
        {
          wave: 2,
          title: 'Boss · Rhino Exo-Titan',
          spawns: [
            { kind: 'gunship', count: 1 },
            { kind: 'enforcer', count: 1 },
          ],
        },
      ];
    case 'evening':
      return [
        {
          wave: 1,
          title: 'Sector 1 · High-Voltage Surge',
          spawns: [
            { kind: 'interceptor', count: 2 },
            { kind: 'charger', count: 1 },
          ],
        },
        {
          wave: 2,
          title: 'Boss · Electro Storm-Lord',
          spawns: [
            { kind: 'gunship', count: 1 },
            { kind: 'enforcer', count: 1 },
          ],
        },
      ];
    case 'christmas':
      return [
        {
          wave: 1,
          title: 'Sector 1 · Winter Siege',
          spawns: [
            { kind: 'interceptor', count: 2 },
            { kind: 'charger', count: 1 },
          ],
        },
        {
          wave: 2,
          title: 'Boss · Krampus Frost-Titan',
          spawns: [
            { kind: 'gunship', count: 1 },
            { kind: 'enforcer', count: 1 },
          ],
        },
      ];
    case 'newyear':
      return [
        {
          wave: 1,
          title: 'Sector 1 · Midnight Illusion',
          spawns: [
            { kind: 'interceptor', count: 2 },
            { kind: 'charger', count: 1 },
          ],
        },
        {
          wave: 2,
          title: 'Boss · Mysterio Illusionist',
          spawns: [
            { kind: 'gunship', count: 1 },
            { kind: 'enforcer', count: 1 },
          ],
        },
      ];
    case 'night':
    default:
      return [
        {
          wave: 1,
          title: 'Sector 1 · Skyline Breach',
          spawns: [
            { kind: 'interceptor', count: 2 },
            { kind: 'charger', count: 1 },
          ],
        },
        {
          wave: 2,
          title: 'Boss · Apex Gunship',
          spawns: [
            { kind: 'gunship', count: 1 },
            { kind: 'enforcer', count: 1 },
          ],
        },
      ];
  }
}

// Default campaign reference
export const CAMPAIGN_WAVES: WaveDefinition[] = getCampaignWavesForTimeOfDay('night');

export function getEnemyMaxHp(kind: EnemyKind): number {
  switch (kind) {
    case 'interceptor':
      return 55;
    case 'charger':
      return 70;
    case 'enforcer':
      return 115;
    case 'gunship':
      return 200;
  }
}

export function getEnemyScoreValue(kind: EnemyKind): number {
  switch (kind) {
    case 'interceptor':
      return 150;
    case 'charger':
      return 200;
    case 'enforcer':
      return 320;
    case 'gunship':
      return 850;
  }
}
