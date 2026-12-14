import * as THREE from 'three';
import { damp, dampAngle } from './physics';
import type { PlayerPhysicsState, SuitDefinition } from './types';

export interface SpiderHeroRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  rightWristWorldPos: THREE.Vector3;
  leftWristWorldPos: THREE.Vector3;
  updatePose: (state: PlayerPhysicsState, dt: number, elapsed: number, anchorWorld: THREE.Vector3 | null) => void;
  applySuit: (suit: SuitDefinition) => void;
  setHitFlash: (active: boolean) => void;
  dispose: () => void;
}

export interface FirstPersonArmsRig {
  root: THREE.Group;
  rightWristWorldPos: THREE.Vector3;
  leftWristWorldPos: THREE.Vector3;
  update: (state: PlayerPhysicsState, dt: number, elapsed: number, shotRecoil: number) => void;
  applySuit: (suit: SuitDefinition) => void;
  dispose: () => void;
}

function createWebSuitTextures(): {
  suitMap: THREE.CanvasTexture;
  suitBump: THREE.CanvasTexture;
  maskMap: THREE.CanvasTexture;
} {
  const size = 256;

  // 1. Body suit weave + classic Spider-Man webbing grid
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Subtle tactical micro-weave dots
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillRect(x + ((y / 8) % 2) * 4, y, 2, 2);
    }
  }

  // Vertical web ribs + scalloped horizontal cross-webbing
  const cols = 8;
  const rows = 8;
  const dx = size / cols;
  const dy = size / rows;

  ctx.strokeStyle = 'rgba(10, 12, 18, 0.78)';
  ctx.lineWidth = 2.1;
  bCtx.strokeStyle = '#ffffff';
  bCtx.lineWidth = 2.4;

  for (let i = 0; i <= cols; i++) {
    const x = i * dx;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();
  }

  for (let r = 0; r <= rows; r++) {
    const y = r * dy;
    for (let i = 0; i < cols; i++) {
      const x0 = i * dx;
      const x1 = (i + 1) * dx;
      const xm = (x0 + x1) * 0.5;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.quadraticCurveTo(xm, y + 7, x1, y);
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(x0, y);
      bCtx.quadraticCurveTo(xm, y + 7, x1, y);
      bCtx.stroke();
    }
  }

  // 2. Mask radial webbing texture centered on the face (-Z nose bridge)
  const m = document.createElement('canvas');
  m.width = size;
  m.height = size;
  const mCtx = m.getContext('2d')!;
  mCtx.fillStyle = '#ffffff';
  mCtx.fillRect(0, 0, size, size);

  // Subtle fabric micro-texture
  mCtx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 6) {
      mCtx.fillRect(x, y, 2, 2);
    }
  }

  // Radial lines + concentric web rings around mask center (u=0.25 or 0.75 depending on sphere UV; draw clean grid + radial)
  mCtx.strokeStyle = 'rgba(10, 12, 18, 0.8)';
  mCtx.lineWidth = 2.0;
  const cx = size * 0.75;
  const cy = size * 0.5;
  for (let a = 0; a < 14; a++) {
    const ang = (a / 14) * Math.PI * 2;
    mCtx.beginPath();
    mCtx.moveTo(cx, cy);
    mCtx.lineTo(cx + Math.cos(ang) * size, cy + Math.sin(ang) * size);
    mCtx.stroke();
  }
  for (let rad = 18; rad <= size; rad += 24) {
    mCtx.beginPath();
    mCtx.ellipse(cx, cy, rad * 1.15, rad * 0.92, 0, 0, Math.PI * 2);
    mCtx.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  return {
    suitMap: setup(c, 1.5, 1.5, true),
    suitBump: setup(b, 1.5, 1.5, false),
    maskMap: setup(m, 1, 1, true),
  };
}

function createSpiderEmblemGeometry(scale = 1, depth = 0.018): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Sleek symmetrical spider body silhouette (drawn in XY, right-side up)
  s.moveTo(0, 0.045 * scale);
  s.quadraticCurveTo(0.022 * scale, 0.025 * scale, 0.016 * scale, 0.005 * scale);
  s.lineTo(0.024 * scale, -0.025 * scale);
  s.quadraticCurveTo(0.016 * scale, -0.068 * scale, 0, -0.075 * scale);
  s.quadraticCurveTo(-0.016 * scale, -0.068 * scale, -0.024 * scale, -0.025 * scale);
  s.lineTo(-0.016 * scale, 0.005 * scale);
  s.quadraticCurveTo(-0.022 * scale, 0.025 * scale, 0, 0.045 * scale);

  // Sharp spider legs will be separate thin extruded shapes or merged in group
  return new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.004 * scale,
    bevelSize: 0.004 * scale,
    bevelSegments: 2,
  });
}

function createSpiderLensGeometry(): THREE.ExtrudeGeometry {
  // Iconic expressive upward-swept angular Spider-Man eye lens
  const s = new THREE.Shape();
  s.moveTo(-0.036, -0.018);
  s.quadraticCurveTo(0.005, -0.026, 0.044, -0.004);
  s.quadraticCurveTo(0.054, 0.022, 0.038, 0.034);
  s.quadraticCurveTo(-0.002, 0.024, -0.036, -0.018);
  return new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
}

function buildSpiderEmblemGroup(
  mat: THREE.Material,
  scale: number,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = createSpiderEmblemGeometry(scale, 0.014 * scale);
  geometries.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, mat);
  g.add(body);

  const legGeo = new THREE.CylinderGeometry(0.0042 * scale, 0.0026 * scale, 0.078 * scale, 6);
  geometries.push(legGeo);

  const legSpecs: Array<{ y: number; rotZ: number; len: number }> = [
    { y: 0.024, rotZ: -0.58, len: 0.92 },
    { y: 0.012, rotZ: -1.02, len: 1.05 },
    { y: -0.006, rotZ: -2.08, len: 1.15 },
    { y: -0.022, rotZ: -2.52, len: 1.25 },
  ];

  for (const side of [-1, 1] as const) {
    for (const spec of legSpecs) {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.014 * scale, spec.y * scale, 0.006 * scale);
      legPivot.rotation.z = side * spec.rotZ;
      const seg = new THREE.Mesh(legGeo, mat);
      seg.scale.y = spec.len;
      seg.position.y = 0.036 * scale * spec.len;
      legPivot.add(seg);
      g.add(legPivot);
    }
  }
  return g;
}

export function createSpiderHero(): SpiderHeroRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  bodyTilt.position.y = 0.96;
  root.add(bodyTilt);

  const geometries: THREE.BufferGeometry[] = [];
  const { suitMap, suitBump, maskMap } = createWebSuitTextures();

  // Tactile web-suit physical material
  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    map: suitMap,
    bumpMap: suitBump,
    bumpScale: 0.008,
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 0.42,
    clearcoatRoughness: 0.28,
  });

  const maskMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    map: maskMap,
    bumpMap: suitBump,
    bumpScale: 0.006,
    roughness: 0.34,
    metalness: 0.12,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.58,
    metalness: 0.22,
  });

  const metalTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.26,
    metalness: 0.85,
  });

  const emblemBackMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.32,
    metalness: 0.25,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xf1f5f9,
    emissiveIntensity: 1.45,
    roughness: 0.14,
  });

  // 1. Anatomical Sculpted V-Taper Torso (Lathe profile)
  const torsoProfile = [
    new THREE.Vector2(0.01, -0.14),
    new THREE.Vector2(0.145, -0.10), // pelvis
    new THREE.Vector2(0.132, 0.08),  // athletic waist
    new THREE.Vector2(0.175, 0.32),  // ribcage
    new THREE.Vector2(0.205, 0.48),  // broad chest / lats
    new THREE.Vector2(0.155, 0.59),  // traps/collar
    new THREE.Vector2(0.068, 0.63),  // neck base
  ];
  const torsoBaseGeo = new THREE.LatheGeometry(torsoProfile, 18);
  torsoBaseGeo.scale(1.12, 1.0, 0.72); // broader shoulder-to-shoulder than front-to-back

  const chestPlateGeo = new THREE.SphereGeometry(0.19, 18, 14);
  chestPlateGeo.scale(1.18, 1.08, 0.75);

  const shoulderYokeGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.12, 18);
  shoulderYokeGeo.scale(1.16, 1.0, 0.72);

  const beltGeo = new THREE.CylinderGeometry(0.145, 0.152, 0.065, 16);
  beltGeo.scale(1.12, 1.0, 0.74);

  const neckGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.14, 12);
  const headGeo = new THREE.SphereGeometry(0.148, 22, 18);
  const jawGeo = new THREE.SphereGeometry(0.108, 16, 12);
  const lensGeo = createSpiderLensGeometry();

  const deltoidGeo = new THREE.SphereGeometry(0.076, 14, 12);
  const upperArmGeo = new THREE.CylinderGeometry(0.064, 0.052, 0.29, 12);
  const elbowGeo = new THREE.SphereGeometry(0.051, 10, 10);
  const forearmGeo = new THREE.CylinderGeometry(0.056, 0.039, 0.29, 12);
  const webCuffGeo = new THREE.CylinderGeometry(0.047, 0.047, 0.052, 12);
  const nozzleGeo = new THREE.BoxGeometry(0.022, 0.044, 0.024);
  const fistGeo = new THREE.SphereGeometry(0.046, 12, 10);

  const hipCapGeo = new THREE.SphereGeometry(0.086, 12, 10);
  const thighGeo = new THREE.CylinderGeometry(0.086, 0.062, 0.42, 14);
  const kneeGeo = new THREE.SphereGeometry(0.061, 10, 10);
  const shinGeo = new THREE.CylinderGeometry(0.065, 0.043, 0.41, 14);
  const bootCuffGeo = new THREE.TorusGeometry(0.059, 0.011, 8, 16);
  const bootFootGeo = new THREE.CapsuleGeometry(0.046, 0.11, 6, 12);

  geometries.push(
    torsoBaseGeo,
    chestPlateGeo,
    shoulderYokeGeo,
    beltGeo,
    neckGeo,
    headGeo,
    jawGeo,
    lensGeo,
    deltoidGeo,
    upperArmGeo,
    elbowGeo,
    forearmGeo,
    webCuffGeo,
    nozzleGeo,
    fistGeo,
    hipCapGeo,
    thighGeo,
    kneeGeo,
    shinGeo,
    bootCuffGeo,
    bootFootGeo,
  );

  // Lower navy torso + sculpted chest crimson armor + shoulder yoke + waist belt
  const torsoMesh = new THREE.Mesh(torsoBaseGeo, secondaryMat);
  torsoMesh.castShadow = true;
  bodyTilt.add(torsoMesh);

  const chestMesh = new THREE.Mesh(chestPlateGeo, primaryMat);
  chestMesh.position.set(0, 0.39, -0.01);
  chestMesh.castShadow = true;
  bodyTilt.add(chestMesh);

  const yokeMesh = new THREE.Mesh(shoulderYokeGeo, primaryMat);
  yokeMesh.position.set(0, 0.53, 0);
  bodyTilt.add(yokeMesh);

  const beltMesh = new THREE.Mesh(beltGeo, primaryMat);
  beltMesh.position.set(0, 0.07, 0);
  bodyTilt.add(beltMesh);

  // Iconic Chest Spider Emblem (-Z front) & Back Spider Emblem (+Z back)
  const frontSpider = buildSpiderEmblemGroup(metalTrimMat, 1.15, geometries);
  frontSpider.position.set(0, 0.40, -0.155);
  frontSpider.rotation.y = Math.PI;
  bodyTilt.add(frontSpider);

  const backSpider = buildSpiderEmblemGroup(emblemBackMat, 1.55, geometries);
  backSpider.position.set(0, 0.38, 0.145);
  bodyTilt.add(backSpider);

  // Neck
  const neck = new THREE.Mesh(neckGeo, primaryMat);
  neck.position.set(0, 0.64, -0.01);
  bodyTilt.add(neck);

  // 2. Sculpted Spider-Man Mask & Expressive Angular Lenses (-Z forward)
  const head = new THREE.Group();
  head.position.set(0, 0.76, -0.01);
  bodyTilt.add(head);

  const cranium = new THREE.Mesh(headGeo, maskMat);
  cranium.scale.set(0.90, 1.08, 1.04);
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(jawGeo, maskMat);
  jaw.scale.set(0.84, 1.06, 0.96);
  jaw.position.set(0, -0.065, -0.036);
  head.add(jaw);

  // Left & Right Expressive Spider Lenses
  const addEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.054, 0.012, -0.132);
    eyeGroup.rotation.set(-0.08, side * -0.34, side * 0.16);
    if (side === -1) {
      eyeGroup.scale.x = -1;
    }

    const rim = new THREE.Mesh(lensGeo, secondaryMat);
    rim.scale.set(1.24, 1.28, 0.9);
    rim.position.z = 0.002;
    eyeGroup.add(rim);

    const lens = new THREE.Mesh(lensGeo, eyeMat);
    lens.scale.set(0.95, 0.95, 1.15);
    lens.position.z = -0.004;
    eyeGroup.add(lens);

    head.add(eyeGroup);
  };
  addEye(-1);
  addEye(1);

  // 3. Articulated Muscular Arms + Wrist Web-Shooters
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.215, 0.50, 0);
    bodyTilt.add(shoulder);

    const deltoid = new THREE.Mesh(deltoidGeo, primaryMat);
    deltoid.scale.set(0.95, 1.06, 0.92);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const upper = new THREE.Mesh(upperArmGeo, primaryMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Mesh(elbowGeo, secondaryMat);
    elbow.position.y = -0.30;
    shoulder.add(elbow);

    const forearm = new THREE.Group();
    forearm.position.y = -0.30;
    shoulder.add(forearm);

    const lower = new THREE.Mesh(forearmGeo, primaryMat);
    lower.position.y = -0.15;
    lower.castShadow = true;
    forearm.add(lower);

    // Sleek metallic web-shooter cuff + pressurized cartridge
    const cuff = new THREE.Mesh(webCuffGeo, metalTrimMat);
    cuff.position.y = -0.255;
    forearm.add(cuff);

    const nozzle = new THREE.Mesh(nozzleGeo, metalTrimMat);
    nozzle.position.set(0, -0.275, -0.042);
    forearm.add(nozzle);

    const fist = new THREE.Mesh(fistGeo, primaryMat);
    fist.scale.set(0.85, 1.12, 0.95);
    fist.position.y = -0.325;
    forearm.add(fist);

    const wristMarker = new THREE.Object3D();
    wristMarker.position.set(0, -0.31, -0.05);
    forearm.add(wristMarker);

    return { shoulder, forearm, wristMarker };
  };

  const leftArmRig = buildArm(-1);
  const rightArmRig = buildArm(1);

  // 4. Articulated Athletic Legs + Anatomical Boots
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.05, 0);
    bodyTilt.add(hip);

    const hipCap = new THREE.Mesh(hipCapGeo, secondaryMat);
    hip.add(hipCap);

    const thigh = new THREE.Mesh(thighGeo, secondaryMat);
    thigh.position.y = -0.20;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Mesh(kneeGeo, secondaryMat);
    knee.position.y = -0.41;
    hip.add(knee);

    const shinPivot = new THREE.Group();
    shinPivot.position.y = -0.41;
    hip.add(shinPivot);

    const shin = new THREE.Mesh(shinGeo, primaryMat);
    shin.position.y = -0.20;
    shin.castShadow = true;
    shinPivot.add(shin);

    const bootCuff = new THREE.Mesh(bootCuffGeo, primaryMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.08;
    shinPivot.add(bootCuff);

    const boot = new THREE.Mesh(bootFootGeo, primaryMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.42, -0.045);
    boot.castShadow = true;
    shinPivot.add(boot);

    return { hip, shinPivot };
  };

  const leftLegRig = buildLeg(-1);
  const rightLegRig = buildLeg(1);

  const rightWristWorldPos = new THREE.Vector3();
  const leftWristWorldPos = new THREE.Vector3();
  const _localAnchor = new THREE.Vector3();

  // Smoothly damped kinematic state
  let visualYaw = 0;
  let hipOffsetY = 0.96;
  let pitch = 0;
  let roll = 0;
  let headPitch = 0;
  let lArmX = 0;
  let lArmZ = 0;
  let lForeX = 0;
  let rArmX = 0;
  let rArmZ = 0;
  let rForeX = 0;
  let lLegX = 0;
  let lShinX = 0;
  let rLegX = 0;
  let rShinX = 0;

  const updatePose = (
    state: PlayerPhysicsState,
    dt: number,
    elapsed: number,
    anchorWorld: THREE.Vector3 | null,
  ) => {
    root.position.set(state.pos.x, state.pos.y, state.pos.z);

    // Smooth shortest-arc yaw + velocity banking
    visualYaw = dampAngle(visualYaw, state.yaw, 14, dt);
    root.rotation.y = visualYaw;

    let yawDiff = state.yaw - visualYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    state.squashY = damp(state.squashY, 1.0, 12, dt);
    const invXZ = 1 / Math.sqrt(Math.max(0.68, state.squashY));
    bodyTilt.scale.set(invXZ, state.squashY, invXZ);

    let tHipY = 0.95;
    let tPitch = 0;
    let tRoll = Math.max(-0.35, Math.min(0.35, -yawDiff * 0.45));
    let tLArmX = 0.25;
    let tLArmZ = -0.2;
    let tLForeX = 0.55;
    let tRArmX = 0.25;
    let tRArmZ = 0.2;
    let tRForeX = 0.55;
    let tLLegX = 0.15;
    let tLShinX = -0.25;
    let tRLegX = -0.1;
    let tRShinX = -0.15;

    if (state.pose === 'idle') {
      // Iconic low crouch Spider-Man sentinel perch
      const breathe = Math.sin(elapsed * 2.4) * 0.035;
      tHipY = 0.80 + breathe * 0.15;
      tPitch = -0.36 + breathe;
      tLArmX = 0.58;
      tLArmZ = -0.44;
      tLForeX = 0.72;
      tRArmX = 0.34;
      tRArmZ = 0.44;
      tRForeX = 0.88;
      tLLegX = 0.82;
      tLShinX = -1.32;
      tRLegX = -0.22;
      tRShinX = -0.52;
    } else if (state.pose === 'stand') {
      // Upright heroic athletic stance for workshop & stage ceremony
      const breathe = Math.sin(elapsed * 2.0) * 0.02;
      tHipY = 0.97 + breathe * 0.15;
      tPitch = -0.04 + breathe * 0.4;
      tRoll = 0;
      tLArmX = 0.16;
      tLArmZ = -0.18;
      tLForeX = 0.38;
      tRArmX = 0.22;
      tRArmZ = 0.20;
      tRForeX = 0.46;
      tLLegX = 0.06;
      tLShinX = -0.10;
      tRLegX = -0.05;
      tRShinX = -0.08;
    } else if (state.pose === 'run') {
      const s = Math.sin(state.stridePhase);
      const c = Math.cos(state.stridePhase);
      tHipY = 0.91 + Math.abs(c) * 0.05;
      tPitch = -0.42;
      tLArmX = s * 0.98;
      tLArmZ = -0.20;
      tLForeX = 0.92 + Math.max(0, s) * 0.48;
      tRArmX = -s * 0.98;
      tRArmZ = 0.20;
      tRForeX = 0.92 + Math.max(0, -s) * 0.48;
      tLLegX = -s * 0.96;
      tLShinX = -0.42 - Math.max(0, c) * 0.88;
      tRLegX = s * 0.96;
      tRShinX = -0.42 - Math.max(0, -c) * 0.88;
    } else if (state.pose === 'swing') {
      tHipY = 0.96;
      tPitch = -0.22 - Math.max(-0.35, Math.min(0.45, state.vel.y * 0.024));
      if (anchorWorld) {
        _localAnchor.copy(anchorWorld);
        root.worldToLocal(_localAnchor);
        tRArmX = 2.62;
        tRArmZ = Math.max(-0.45, Math.min(0.65, _localAnchor.x * 0.03));
        tRForeX = 0.14;
      } else {
        tRArmX = 2.58;
        tRArmZ = 0.25;
        tRForeX = 0.14;
      }
      tLArmX = -0.52;
      tLArmZ = -0.64;
      tLForeX = 0.42;
      tLLegX = 0.95;
      tLShinX = -1.38;
      tRLegX = 0.56;
      tRShinX = -1.08;
    } else if (state.pose === 'zip') {
      tHipY = 0.96;
      tPitch = -0.78;
      tLArmX = 1.88;
      tLArmZ = -0.10;
      tLForeX = 0.08;
      tRArmX = 1.88;
      tRArmZ = 0.10;
      tRForeX = 0.08;
      tLLegX = -0.35;
      tLShinX = -0.88;
      tRLegX = 0.45;
      tRShinX = -0.96;
    } else if (state.pose === 'dive') {
      tHipY = 0.96;
      tPitch = -1.18;
      tLArmX = -0.62;
      tLArmZ = -0.68;
      tLForeX = 0.18;
      tRArmX = -0.62;
      tRArmZ = 0.68;
      tRForeX = 0.18;
      tLLegX = -0.18;
      tLShinX = -0.32;
      tRLegX = -0.14;
      tRShinX = -0.28;
    } else if (state.pose === 'slam') {
      tHipY = 0.94;
      tPitch = -0.45;
      tLArmX = 0.42;
      tLArmZ = -0.78;
      tRArmX = 2.42;
      tRArmZ = 0.10;
      tRForeX = 0.20;
      tLLegX = 0.85;
      tLShinX = -1.40;
      tRLegX = -0.25;
      tRShinX = -0.50;
    } else if (state.pose === 'jump') {
      tHipY = 0.96;
      tPitch = -0.18;
      tLArmX = 1.25;
      tLArmZ = -0.52;
      tLForeX = 0.55;
      tRArmX = 0.85;
      tRArmZ = 0.52;
      tRForeX = 0.75;
      tLLegX = 0.88;
      tLShinX = -1.18;
      tRLegX = -0.20;
      tRShinX = -0.55;
    } else if (state.pose === 'wall') {
      tHipY = 0.92;
      tPitch = -0.42;
      tRoll = 0.22;
      const s = Math.sin(state.stridePhase);
      tLArmX = s * 0.72 + 0.52;
      tRArmX = -s * 0.72 + 0.52;
      tLLegX = -s * 0.78;
      tRLegX = s * 0.78;
      tLShinX = -0.65;
      tRShinX = -0.65;
    }

    const k = 12.5;
    hipOffsetY = damp(hipOffsetY, tHipY, k, dt);
    pitch = damp(pitch, tPitch, k, dt);
    roll = damp(roll, tRoll, k, dt);
    headPitch = damp(headPitch, -tPitch * 0.6, k, dt);
    lArmX = damp(lArmX, tLArmX, k, dt);
    lArmZ = damp(lArmZ, tLArmZ, k, dt);
    lForeX = damp(lForeX, tLForeX, k, dt);
    rArmX = damp(rArmX, tRArmX, k, dt);
    rArmZ = damp(rArmZ, tRArmZ, k, dt);
    rForeX = damp(rForeX, tRForeX, k, dt);
    lLegX = damp(lLegX, tLLegX, k, dt);
    lShinX = damp(lShinX, tLShinX, k, dt);
    rLegX = damp(rLegX, tRLegX, k, dt);
    rShinX = damp(rShinX, tRShinX, k, dt);

    bodyTilt.position.y = hipOffsetY * state.squashY;
    bodyTilt.rotation.set(pitch, 0, roll);
    head.rotation.x = headPitch;

    leftArmRig.shoulder.rotation.set(lArmX, 0, lArmZ);
    leftArmRig.forearm.rotation.x = lForeX;
    rightArmRig.shoulder.rotation.set(rArmX, 0, rArmZ);
    rightArmRig.forearm.rotation.x = rForeX;

    leftLegRig.hip.rotation.x = lLegX;
    leftLegRig.shinPivot.rotation.x = lShinX;
    rightLegRig.hip.rotation.x = rLegX;
    rightLegRig.shinPivot.rotation.x = rShinX;

    root.updateMatrixWorld(true);
    rightArmRig.wristMarker.getWorldPosition(rightWristWorldPos);
    leftArmRig.wristMarker.getWorldPosition(leftWristWorldPos);
  };

  // Optional Suit Tech Accents (back power node + shoulder emitters, styled per suit)
  const techNodeGeo = new THREE.OctahedronGeometry(0.055, 0);
  const techShoulderGeo = new THREE.BoxGeometry(0.065, 0.032, 0.075);
  geometries.push(techNodeGeo, techShoulderGeo);
  const techAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.85,
  });

  const backCore = new THREE.Mesh(techNodeGeo, techAccentMat);
  backCore.position.set(0, 0.40, 0.165);
  bodyTilt.add(backCore);

  const shoulderPadL = new THREE.Mesh(techShoulderGeo, metalTrimMat);
  shoulderPadL.position.set(-0.22, 0.56, 0);
  shoulderPadL.rotation.z = 0.28;
  bodyTilt.add(shoulderPadL);

  const shoulderPadR = new THREE.Mesh(techShoulderGeo, metalTrimMat);
  shoulderPadR.position.set(0.22, 0.56, 0);
  shoulderPadR.rotation.z = -0.28;
  bodyTilt.add(shoulderPadR);

  const applySuit = (suit: SuitDefinition) => {
    primaryMat.color.setHex(suit.primaryColor);
    maskMat.color.setHex(suit.primaryColor);
    secondaryMat.color.setHex(suit.secondaryColor);
    metalTrimMat.color.setHex(suit.trimColor);
    const backHex =
      suit.id === 'symbiote'
        ? 0xffffff
        : suit.id === 'iron_spider' || suit.id === 'winter_festive'
          ? suit.trimColor
          : suit.id === 'future_foundation'
            ? 0x0ea5e9
            : suit.id === 'velocity'
              ? 0x22d3ee
              : 0xdc2626;
    emblemBackMat.color.setHex(backHex);
    eyeMat.color.setHex(suit.eyeColor);
    eyeMat.emissive.setHex(suit.eyeColor);

    const isTechSuit =
      suit.id === 'iron_spider' ||
      suit.id === 'stealth' ||
      suit.id === 'velocity' ||
      suit.id === 'future_foundation' ||
      suit.id === 'winter_festive';

    backCore.visible = isTechSuit;
    shoulderPadL.visible = suit.id === 'iron_spider' || suit.id === 'velocity' || suit.id === 'future_foundation';
    shoulderPadR.visible = shoulderPadL.visible;
    techAccentMat.color.setHex(suit.trimColor);
    techAccentMat.emissive.setHex(suit.eyeColor);
    techAccentMat.emissiveIntensity = suit.id === 'velocity' || suit.id === 'future_foundation' ? 1.8 : 1.1;

    const cc = suit.id === 'symbiote' ? 0.92 : suit.id === 'iron_spider' || suit.id === 'future_foundation' ? 0.68 : 0.42;
    const rough = suit.id === 'stealth' ? 0.62 : suit.id === 'symbiote' ? 0.16 : 0.32;
    primaryMat.clearcoat = cc;
    maskMat.clearcoat = cc;
    primaryMat.roughness = rough;
    maskMat.roughness = rough;
  };

  const setHitFlash = (active: boolean) => {
    primaryMat.emissive.setHex(active ? 0xffffff : 0x000000);
    primaryMat.emissiveIntensity = active ? 1.3 : 0;
    maskMat.emissive.setHex(active ? 0xffffff : 0x000000);
    maskMat.emissiveIntensity = active ? 1.3 : 0;
    secondaryMat.emissive.setHex(active ? 0xef4444 : 0x000000);
    secondaryMat.emissiveIntensity = active ? 0.75 : 0;
  };

  return {
    root,
    bodyTilt,
    head,
    leftArm: leftArmRig.shoulder,
    leftForearm: leftArmRig.forearm,
    rightArm: rightArmRig.shoulder,
    rightForearm: rightArmRig.forearm,
    leftLeg: leftLegRig.hip,
    leftShin: leftLegRig.shinPivot,
    rightLeg: rightLegRig.hip,
    rightShin: rightLegRig.shinPivot,
    rightWristWorldPos,
    leftWristWorldPos,
    updatePose,
    applySuit,
    setHitFlash,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      suitMap.dispose();
      suitBump.dispose();
      maskMap.dispose();
      primaryMat.dispose();
      maskMat.dispose();
      secondaryMat.dispose();
      metalTrimMat.dispose();
      emblemBackMat.dispose();
      eyeMat.dispose();
      techAccentMat.dispose();
    },
  };
}

export function createFirstPersonArms(): FirstPersonArmsRig {
  const root = new THREE.Group();
  root.visible = false;

  const { suitMap, suitBump } = createWebSuitTextures();
  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    map: suitMap,
    bumpMap: suitBump,
    bumpScale: 0.008,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.85,
  });

  const armGeo = new THREE.CylinderGeometry(0.036, 0.058, 0.44, 14);
  const cuffGeo = new THREE.CylinderGeometry(0.043, 0.043, 0.052, 14);
  const nozzleGeo = new THREE.BoxGeometry(0.026, 0.020, 0.050);
  const handGeo = new THREE.SphereGeometry(0.043, 12, 10);
  const fingerGeo = new THREE.CylinderGeometry(0.009, 0.008, 0.068, 8);

  const buildFpSide = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.21, -0.22, -0.42);
    pivot.rotation.set(0.12, side * -0.18, side * 0.18);
    root.add(pivot);

    // -PI/2 maps +Y (slim 0.036 wrist) to -Z (forward) and -Y (0.058 forearm) to +Z (back)
    const fore = new THREE.Mesh(armGeo, primaryMat);
    fore.rotation.x = -Math.PI / 2;
    pivot.add(fore);

    const cuff = new THREE.Mesh(cuffGeo, trimMat);
    cuff.rotation.x = -Math.PI / 2;
    cuff.position.z = -0.19;
    pivot.add(cuff);

    const nozzle = new THREE.Mesh(nozzleGeo, trimMat);
    nozzle.position.set(0, 0.034, -0.21);
    pivot.add(nozzle);

    const hand = new THREE.Mesh(handGeo, primaryMat);
    hand.scale.set(0.84, 0.68, 1.25);
    hand.position.z = -0.26;
    pivot.add(hand);

    // Classic thwip-ready index/pinky silhouette fingers
    for (const fOffset of [-0.020, 0.020]) {
      const f = new THREE.Mesh(fingerGeo, primaryMat);
      f.rotation.x = -Math.PI / 2 + 0.14;
      f.position.set(fOffset, 0.006, -0.32);
      pivot.add(f);
    }

    const marker = new THREE.Object3D();
    marker.position.set(0, 0.032, -0.25);
    pivot.add(marker);

    return { pivot, marker };
  };

  const leftFp = buildFpSide(-1);
  const rightFp = buildFpSide(1);

  const rightWristWorldPos = new THREE.Vector3();
  const leftWristWorldPos = new THREE.Vector3();

  let rPitch = 0.12;
  let lPitch = 0.12;
  let rZ = -0.42;
  let lZ = -0.42;

  const update = (state: PlayerPhysicsState, dt: number, elapsed: number, shotRecoil: number) => {
    const bob = state.pose === 'run' ? Math.sin(state.stridePhase * 2) * 0.020 : Math.sin(elapsed * 2.4) * 0.007;
    const tRPitch = state.swinging ? 0.02 : state.zipping ? 0.08 : 0.12 + shotRecoil * 0.30;
    const tLPitch = state.zipping ? 0.08 : 0.14;
    const tRZ = state.swinging ? -0.52 : -0.42 - shotRecoil * 0.06;
    const tLZ = state.zipping ? -0.50 : -0.42;

    rPitch = damp(rPitch, tRPitch, 15, dt);
    lPitch = damp(lPitch, tLPitch, 15, dt);
    rZ = damp(rZ, tRZ, 15, dt);
    lZ = damp(lZ, tLZ, 15, dt);

    rightFp.pivot.position.set(0.21, -0.22 + bob, rZ);
    rightFp.pivot.rotation.set(rPitch, -0.18, 0.18);

    leftFp.pivot.position.set(-0.21, -0.22 - bob * 0.7, lZ);
    leftFp.pivot.rotation.set(lPitch, 0.18, -0.18);

    root.updateMatrixWorld(true);
    rightFp.marker.getWorldPosition(rightWristWorldPos);
    leftFp.marker.getWorldPosition(leftWristWorldPos);
  };

  const applySuit = (suit: SuitDefinition) => {
    primaryMat.color.setHex(suit.primaryColor);
    trimMat.color.setHex(suit.trimColor);
    primaryMat.clearcoat = suit.id === 'symbiote' ? 0.92 : 0.45;
  };

  return {
    root,
    rightWristWorldPos,
    leftWristWorldPos,
    update,
    applySuit,
    dispose: () => {
      armGeo.dispose();
      cuffGeo.dispose();
      nozzleGeo.dispose();
      handGeo.dispose();
      fingerGeo.dispose();
      suitMap.dispose();
      suitBump.dispose();
      primaryMat.dispose();
      trimMat.dispose();
    },
  };
}
