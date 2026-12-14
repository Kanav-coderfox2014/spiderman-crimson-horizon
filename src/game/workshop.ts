import * as THREE from 'three';
import { createSpiderHero } from './spiderman';
import { damp } from './physics';
import type { SuitDefinition, UpgradeLevels } from './types';

export interface ParkerWorkshopScene {
  group: THREE.Group;
  cameraPosition: THREE.Vector3;
  cameraLookAt: THREE.Vector3;
  triggerCraft: (suit: SuitDefinition, upgrades: UpgradeLevels) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export function createParkerWorkshop(): ParkerWorkshopScene {
  const group = new THREE.Group();
  group.position.set(0, -140, 0);
  group.visible = false;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  const unitSphere = new THREE.SphereGeometry(0.5, 14, 12);
  geometries.push(unitBox, unitCyl, unitSphere);

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72, metalness: 0.08 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3a2520, roughness: 0.88, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.5, metalness: 0.4 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x581c22, roughness: 0.92 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86 });
  const woodDeskMat = new THREE.MeshStandardMaterial({ color: 0x432a18, roughness: 0.58, metalness: 0.12 });
  const metalDeskMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.82 });
  // Diagnostic monitor texture (Spider-Tech suit schematic instead of blown-out white)
  const monCanvas = document.createElement('canvas');
  monCanvas.width = 256;
  monCanvas.height = 144;
  const mCtx = monCanvas.getContext('2d')!;
  mCtx.fillStyle = '#071426';
  mCtx.fillRect(0, 0, 256, 144);
  mCtx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  mCtx.lineWidth = 1;
  for (let gx = 0; gx < 256; gx += 16) {
    mCtx.beginPath(); mCtx.moveTo(gx, 0); mCtx.lineTo(gx, 144); mCtx.stroke();
  }
  for (let gy = 0; gy < 144; gy += 16) {
    mCtx.beginPath(); mCtx.moveTo(0, gy); mCtx.lineTo(256, gy); mCtx.stroke();
  }
  mCtx.fillStyle = '#38bdf8';
  mCtx.font = 'bold 13px monospace';
  mCtx.fillText('SUIT FABRICATOR // ONLINE', 14, 22);
  mCtx.strokeStyle = '#fbbf24';
  mCtx.lineWidth = 2.5;
  mCtx.strokeRect(14, 34, 86, 86);
  mCtx.beginPath();
  mCtx.moveTo(116, 84);
  for (let x = 0; x <= 122; x += 6) {
    mCtx.lineTo(116 + x, 84 + Math.sin(x * 0.16) * 20);
  }
  mCtx.stroke();
  mCtx.fillStyle = '#e2e8f0';
  mCtx.beginPath();
  mCtx.arc(57, 77, 20, 0, Math.PI * 2);
  mCtx.fill();
  const monTex = new THREE.CanvasTexture(monCanvas);
  monTex.colorSpace = THREE.SRGBColorSpace;

  const screenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: monTex,
    emissive: 0x7dd3fc,
    emissiveMap: monTex,
    emissiveIntensity: 0.72,
    roughness: 0.2,
  });
  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const deviceAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.3,
    roughness: 0.25,
    metalness: 0.75,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1526,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.55,
    roughness: 0.15,
    metalness: 0.4,
  });
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.8,
    roughness: 0.4,
  });

  // Peter Parker civilian materials
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0c29c, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.78 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3b, roughness: 0.74 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x253752, roughness: 0.82 });
  const sneakerMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.65 });
  const welderGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  materials.push(
    floorMat,
    wallMat,
    trimMat,
    rugMat,
    sofaMat,
    woodDeskMat,
    metalDeskMat,
    screenMat,
    holoMat,
    deviceAccentMat,
    glassMat,
    lampShadeMat,
    skinMat,
    hairMat,
    jacketMat,
    shirtMat,
    jeansMat,
    sneakerMat,
    welderGlowMat,
  );

  // --- Room Shell ---
  const floor = new THREE.Mesh(unitBox, floorMat);
  floor.scale.set(11, 0.2, 9.5);
  floor.position.set(0, -0.1, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(unitBox, wallMat);
  backWall.scale.set(11, 4.6, 0.25);
  backWall.position.set(0, 2.3, -4.0);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(unitBox, wallMat);
  leftWall.scale.set(0.25, 4.6, 9.5);
  leftWall.position.set(-5.2, 2.3, 0);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(unitBox, wallMat);
  rightWall.scale.set(0.25, 4.6, 9.5);
  rightWall.position.set(5.2, 2.3, 0);
  group.add(rightWall);

  // Skyline Window on Back-Left Wall
  const winFrame = new THREE.Mesh(unitBox, trimMat);
  winFrame.scale.set(2.8, 2.1, 0.16);
  winFrame.position.set(-2.4, 2.2, -3.85);
  group.add(winFrame);

  const winPane = new THREE.Mesh(unitBox, glassMat);
  winPane.scale.set(2.55, 1.85, 0.19);
  winPane.position.set(-2.4, 2.2, -3.84);
  group.add(winPane);

  // Tiny distant lit towers visible inside window glass
  for (let i = 0; i < 4; i++) {
    const tower = new THREE.Mesh(unitBox, trimMat);
    tower.scale.set(0.38, 0.75 + (i % 2) * 0.45, 0.05);
    tower.position.set(-3.1 + i * 0.48, 1.7 + (i % 2) * 0.2, -3.72);
    group.add(tower);
  }

  // Festive apartment string lights above window
  for (let i = 0; i < 9; i++) {
    const bulb = new THREE.Mesh(unitSphere, i % 2 === 0 ? lampShadeMat : deviceAccentMat);
    bulb.scale.setScalar(0.065);
    bulb.position.set(-3.6 + i * 0.3, 3.32 - Math.sin((i / 8) * Math.PI) * 0.12, -3.72);
    group.add(bulb);
  }

  // Rug, Couch & Floor Lamp
  const rug = new THREE.Mesh(unitBox, rugMat);
  rug.scale.set(4.8, 0.025, 3.4);
  rug.position.set(0, 0.012, 0.2);
  rug.receiveShadow = true;
  group.add(rug);

  const couchBase = new THREE.Mesh(unitBox, sofaMat);
  couchBase.scale.set(2.3, 0.42, 0.92);
  couchBase.position.set(-3.55, 0.22, -2.0);
  couchBase.rotation.y = 0.25;
  group.add(couchBase);

  const couchBack = new THREE.Mesh(unitBox, sofaMat);
  couchBack.scale.set(2.3, 0.52, 0.24);
  couchBack.position.set(-3.65, 0.56, -2.35);
  couchBack.rotation.y = 0.25;
  group.add(couchBack);

  const lampPost = new THREE.Mesh(unitCyl, metalDeskMat);
  lampPost.scale.set(0.06, 1.85, 0.06);
  lampPost.position.set(-4.35, 0.92, -3.25);
  group.add(lampPost);

  const lampShade = new THREE.Mesh(unitCyl, lampShadeMat);
  lampShade.scale.set(0.38, 0.34, 0.38);
  lampShade.position.set(-4.35, 1.85, -3.25);
  group.add(lampShade);

  // Corkboard with pinned spider-tech blueprints
  const corkMat = new THREE.MeshStandardMaterial({ color: 0x926239, roughness: 0.9 });
  materials.push(corkMat);
  const corkboard = new THREE.Mesh(unitBox, corkMat);
  corkboard.scale.set(1.9, 1.25, 0.08);
  corkboard.position.set(1.5, 2.25, -3.84);
  group.add(corkboard);

  const noteMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  materials.push(noteMat);
  for (let i = 0; i < 4; i++) {
    const note = new THREE.Mesh(unitBox, noteMat);
    note.scale.set(0.36, 0.44, 0.02);
    note.position.set(0.92 + (i % 2) * 0.56, 2.45 - Math.floor(i / 2) * 0.52, -3.78);
    note.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.06;
    group.add(note);
  }

  // --- Central Tech Workbench ---
  const deskTop = new THREE.Mesh(unitBox, woodDeskMat);
  deskTop.scale.set(3.2, 0.10, 1.35);
  deskTop.position.set(0.2, 0.88, -0.35);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  group.add(deskTop);

  for (const lx of [-1.25, 1.65]) {
    for (const lz of [-0.92, 0.22]) {
      const leg = new THREE.Mesh(unitBox, metalDeskMat);
      leg.scale.set(0.10, 0.86, 0.10);
      leg.position.set(lx, 0.43, lz);
      group.add(leg);
    }
  }

  // Diagnostic Monitor on Back of Desk
  const monStand = new THREE.Mesh(unitBox, metalDeskMat);
  monStand.scale.set(0.12, 0.45, 0.10);
  monStand.position.set(-0.35, 1.12, -0.82);
  group.add(monStand);

  const monFrame = new THREE.Mesh(unitBox, metalDeskMat);
  monFrame.scale.set(0.95, 0.56, 0.06);
  monFrame.position.set(-0.35, 1.38, -0.80);
  monFrame.rotation.y = 0.22;
  group.add(monFrame);

  const monScreen = new THREE.Mesh(unitBox, screenMat);
  monScreen.scale.set(0.86, 0.47, 0.07);
  monScreen.position.set(-0.35, 1.38, -0.79);
  monScreen.rotation.y = 0.22;
  group.add(monScreen);

  // Holographic Suit Turntable Pad & Spinning Telemetry Rings (Right-center of workbench)
  const padGeo = new THREE.CylinderGeometry(0.54, 0.62, 0.08, 20);
  const ringGeo = new THREE.TorusGeometry(0.58, 0.018, 8, 28);
  geometries.push(padGeo, ringGeo);

  const holoPad = new THREE.Mesh(padGeo, metalDeskMat);
  holoPad.position.set(0.82, 0.96, -0.25);
  group.add(holoPad);

  const holoRing1 = new THREE.Mesh(ringGeo, holoMat);
  holoRing1.rotation.x = Math.PI / 2;
  holoRing1.position.set(0.82, 1.02, -0.25);
  group.add(holoRing1);

  const holoRing2 = new THREE.Mesh(ringGeo, holoMat);
  holoRing2.scale.setScalar(0.82);
  holoRing2.rotation.x = Math.PI / 2;
  holoRing2.position.set(0.82, 1.55, -0.25);
  group.add(holoRing2);

  // Live Suit Mannequin on Workbench (reuses realistic SpiderHeroRig at 0.72 scale)
  const suitMannequin = createSpiderHero();
  suitMannequin.root.scale.setScalar(0.72);
  suitMannequin.root.position.set(0.82, 1.00, -0.25);
  group.add(suitMannequin.root);

  // --- Crafting Devices on the Workbench (reacts to suit!) ---
  const devicesGroup = new THREE.Group();
  devicesGroup.position.set(-0.22, 0.93, -0.10);
  group.add(devicesGroup);

  // 1. Web-Fluid Canister Rack (4 glowing vials)
  for (let i = 0; i < 4; i++) {
    const vial = new THREE.Mesh(unitCyl, deviceAccentMat);
    vial.scale.set(0.055, 0.19, 0.055);
    vial.position.set(-0.35 + i * 0.085, 0.10, -0.20);
    devicesGroup.add(vial);
  }

  // 2. Cyber Gauntlet / Shooter Module Tray
  const tray = new THREE.Mesh(unitBox, metalDeskMat);
  tray.scale.set(0.38, 0.04, 0.28);
  tray.position.set(0.05, 0.02, 0.05);
  devicesGroup.add(tray);

  const gauntletCore = new THREE.Mesh(unitBox, deviceAccentMat);
  gauntletCore.scale.set(0.22, 0.08, 0.14);
  gauntletCore.position.set(0.05, 0.07, 0.05);
  devicesGroup.add(gauntletCore);

  // 3. Upgrade Power Capacitor Coils (visible levels glow brighter)
  const coilNodes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(unitCyl, deviceAccentMat);
    coil.scale.set(0.07, 0.14 + i * 0.03, 0.07);
    coil.position.set(0.32, 0.08, -0.18 + i * 0.13);
    devicesGroup.add(coil);
    coilNodes.push(coil);
  }

  // --- Peter Parker Character (Unmasked, actively assembling & welding the suit!) ---
  const peterRoot = new THREE.Group();
  peterRoot.position.set(-0.55, 0, 0.42);
  peterRoot.rotation.y = -0.82; // Facing the suit mannequin on the workbench
  group.add(peterRoot);

  const peterTorsoPivot = new THREE.Group();
  peterTorsoPivot.position.y = 0.92;
  peterRoot.add(peterTorsoPivot);

  // Legs
  for (const side of [-1, 1] as const) {
    const leg = new THREE.Mesh(unitCyl, jeansMat);
    leg.scale.set(0.16, 0.88, 0.16);
    leg.position.set(side * 0.10, 0.46, 0);
    leg.castShadow = true;
    peterRoot.add(leg);

    const shoe = new THREE.Mesh(unitBox, sneakerMat);
    shoe.scale.set(0.14, 0.10, 0.25);
    shoe.position.set(side * 0.10, 0.05, -0.04);
    peterRoot.add(shoe);
  }

  // Torso (Jacket over shirt)
  const pTorso = new THREE.Mesh(unitBox, jacketMat);
  pTorso.scale.set(0.44, 0.58, 0.24);
  pTorso.position.y = 0.29;
  pTorso.castShadow = true;
  peterTorsoPivot.add(pTorso);

  const pShirt = new THREE.Mesh(unitBox, shirtMat);
  pShirt.scale.set(0.18, 0.56, 0.25);
  pShirt.position.set(0, 0.29, -0.005);
  peterTorsoPivot.add(pShirt);

  // Head + Hair
  const pHeadGroup = new THREE.Group();
  pHeadGroup.position.set(0, 0.72, -0.01);
  peterTorsoPivot.add(pHeadGroup);

  const pHead = new THREE.Mesh(unitSphere, skinMat);
  pHead.scale.set(0.24, 0.28, 0.25);
  pHead.castShadow = true;
  pHeadGroup.add(pHead);

  const pHair = new THREE.Mesh(unitSphere, hairMat);
  pHair.scale.set(0.26, 0.22, 0.27);
  pHair.position.set(0, 0.07, 0.015);
  pHeadGroup.add(pHair);

  // Right Arm (Welding / Calibrating tool)
  const pRightArm = new THREE.Group();
  pRightArm.position.set(0.26, 0.52, 0);
  peterTorsoPivot.add(pRightArm);

  const rUpper = new THREE.Mesh(unitCyl, jacketMat);
  rUpper.scale.set(0.11, 0.30, 0.11);
  rUpper.position.y = -0.14;
  pRightArm.add(rUpper);

  const rForearm = new THREE.Group();
  rForearm.position.y = -0.28;
  pRightArm.add(rForearm);

  const rLower = new THREE.Mesh(unitCyl, jacketMat);
  rLower.scale.set(0.095, 0.28, 0.095);
  rLower.position.y = -0.13;
  rForearm.add(rLower);

  const rHand = new THREE.Mesh(unitSphere, skinMat);
  rHand.scale.setScalar(0.085);
  rHand.position.y = -0.28;
  rForearm.add(rHand);

  // Handheld Laser Welder / Caliper Tool
  const welderBody = new THREE.Mesh(unitBox, metalDeskMat);
  welderBody.scale.set(0.05, 0.06, 0.22);
  welderBody.position.set(0, -0.29, -0.10);
  rForearm.add(welderBody);

  const welderTip = new THREE.Mesh(unitSphere, welderGlowMat);
  welderTip.scale.setScalar(0.045);
  welderTip.position.set(0, -0.29, -0.22);
  rForearm.add(welderTip);

  // Left Arm (Resting / Adjusting device on table)
  const pLeftArm = new THREE.Group();
  pLeftArm.position.set(-0.26, 0.52, 0);
  peterTorsoPivot.add(pLeftArm);

  const lUpper = new THREE.Mesh(unitCyl, jacketMat);
  lUpper.scale.set(0.11, 0.42, 0.11);
  lUpper.position.y = -0.20;
  pLeftArm.add(lUpper);

  // Crafting Sparks Burst (THREE.Points, zero GC)
  const sparkCount = 64;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  geometries.push(sparkGeo);

  // Soft radial spark ember texture
  const spkCanvas = document.createElement('canvas');
  spkCanvas.width = 64;
  spkCanvas.height = 64;
  const spkCtx = spkCanvas.getContext('2d')!;
  const spkGrad = spkCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  spkGrad.addColorStop(0, 'rgba(255,255,255,1)');
  spkGrad.addColorStop(0.35, 'rgba(255,235,170,0.85)');
  spkGrad.addColorStop(1, 'rgba(255,180,60,0)');
  spkCtx.fillStyle = spkGrad;
  spkCtx.fillRect(0, 0, 64, 64);
  const sparkTex = new THREE.CanvasTexture(spkCanvas);
  sparkTex.colorSpace = THREE.SRGBColorSpace;

  const sparkMat = new THREE.PointsMaterial({
    color: 0xfbbf24,
    map: sparkTex,
    size: 0.15,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(sparkMat);
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  // Workshop Lighting Rig (isolated inside group)
  const warmLampLight = new THREE.PointLight(0xffcb80, 14, 14, 1.4);
  warmLampLight.position.set(-3.6, 2.4, -2.5);
  group.add(warmLampLight);

  const benchKeyLight = new THREE.PointLight(0x7dd3fc, 16, 12, 1.3);
  benchKeyLight.position.set(0.5, 2.9, 1.6);
  group.add(benchKeyLight);

  const rimWarmLight = new THREE.PointLight(0xf59e0b, 10, 10, 1.5);
  rimWarmLight.position.set(2.4, 2.2, -1.6);
  group.add(rimWarmLight);

  let craftTimer = 0;
  let ringSpeed = 1.0;

  const triggerCraft = (suit: SuitDefinition, upgrades: UpgradeLevels) => {
    suitMannequin.applySuit(suit);
    screenMat.color.setHex(suit.trimColor);
    screenMat.emissive.setHex(suit.eyeColor);
    holoMat.color.setHex(suit.eyeColor);
    deviceAccentMat.color.setHex(suit.trimColor);
    deviceAccentMat.emissive.setHex(suit.eyeColor);
    welderGlowMat.color.setHex(suit.eyeColor);
    sparkMat.color.setHex(suit.trimColor);
    benchKeyLight.color.setHex(suit.eyeColor);

    const totalUp =
      upgrades.strength +
      upgrades.vitality +
      upgrades.webTech +
      upgrades.agility +
      (upgrades.nanoRepair ?? 0) +
      (upgrades.shockwave ?? 0);
    coilNodes.forEach((c, idx) => {
      c.visible = idx === 0 || totalUp >= idx * 3;
    });

    craftTimer = 2.1;
    // Seed sparks around the suit chest/gauntlet
    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2;
      const up = ((i % 7) - 2) * 0.25;
      sparkPos[i * 3] = 0.72 + (Math.random() - 0.5) * 0.22;
      sparkPos[i * 3 + 1] = 1.45 + (Math.random() - 0.5) * 0.35;
      sparkPos[i * 3 + 2] = -0.22 + (Math.random() - 0.5) * 0.22;
      sparkVel[i * 3] = Math.cos(a) * (1.2 + Math.random() * 1.4);
      sparkVel[i * 3 + 1] = 1.1 + up + Math.random() * 1.3;
      sparkVel[i * 3 + 2] = Math.sin(a) * (1.2 + Math.random() * 1.4);
    }
    (sparkGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  };

  // Dummy zero-velocity state for mannequin pose
  const mannequinState = {
    pos: { x: 0.82, y: 1.0, z: -0.25 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    wallNormal: null,
    swinging: false,
    swingAnchor: null,
    swingLength: 0,
    zipping: false,
    zipTarget: null,
    zipTimer: 0,
    diving: false,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    invulnTimer: 0,
    stridePhase: 0,
    squashY: 1,
    pose: 'stand' as const,
  };

  const update = (elapsed: number, dt: number) => {
    if (craftTimer > 0) {
      craftTimer = Math.max(0, craftTimer - dt);
    }
    const crafting = craftTimer > 0;
    const targetRingSpeed = crafting ? 4.2 : 0.85;
    ringSpeed = damp(ringSpeed, targetRingSpeed, 6, dt);

    // Rotate mannequin gently on holographic turntable
    mannequinState.yaw += dt * (crafting ? 1.8 : 0.55);
    suitMannequin.updatePose(mannequinState, dt, elapsed, null);
    holoRing1.rotation.z += dt * ringSpeed;
    holoRing2.rotation.z -= dt * ringSpeed * 1.3;
    holoRing2.position.y = 1.58 + Math.sin(elapsed * 2.2) * 0.08;

    // Peter Parker crafting & inspection pose
    const workWave = crafting ? Math.sin(elapsed * 11) : Math.sin(elapsed * 1.8) * 0.25;
    peterTorsoPivot.rotation.x = damp(peterTorsoPivot.rotation.x, crafting ? -0.22 : -0.10, 8, dt);
    pRightArm.rotation.set(
      1.18 + workWave * (crafting ? 0.28 : 0.08),
      0,
      crafting ? -0.25 + Math.cos(elapsed * 8) * 0.14 : -0.15,
    );
    rForearm.rotation.x = 0.55 + (crafting ? Math.sin(elapsed * 14) * 0.18 : 0.05);
    pLeftArm.rotation.set(0.88, 0, 0.22);
    pHeadGroup.rotation.set(crafting ? 0.14 : 0.04, Math.sin(elapsed * 1.1) * 0.08, 0);

    // Sparks physics
    if (crafting) {
      const life = craftTimer / 2.1;
      sparkMat.opacity = Math.min(0.95, life * 1.4);
      const posAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        sparkVel[i * 3 + 1] -= 4.8 * dt;
        sparkPos[i * 3] += sparkVel[i * 3] * dt;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
        if (sparkPos[i * 3 + 1] < 0.94) {
          sparkPos[i * 3 + 1] = 0.94;
          sparkVel[i * 3 + 1] *= -0.35;
        }
      }
      posAttr.needsUpdate = true;
    } else {
      sparkMat.opacity = 0;
    }
  };

  // Frame Peter & Suit cleanly on left-center of screen (leaving right side clear for Suits/Upgrades drawer!)
  const cameraPosition = new THREE.Vector3(1.65, 2.05, 3.15);
  const cameraLookAt = new THREE.Vector3(0.55, 1.32, -0.25);

  return {
    group,
    cameraPosition,
    cameraLookAt,
    triggerCraft,
    update,
    dispose: () => {
      suitMannequin.dispose();
      monTex.dispose();
      sparkTex.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
