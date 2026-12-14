import * as THREE from 'three';
import { createSpiderHero } from './spiderman';
import type { SuitDefinition } from './types';

export interface MayorCeremonyScene {
  group: THREE.Group;
  setSuit: (suit: SuitDefinition) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

interface CrowdCitizen {
  x: number;
  z: number;
  yaw: number;
  phase: number;
  speed: number;
  scale: number;
}

export function createMayorCeremony(): MayorCeremonyScene {
  const group = new THREE.Group();
  group.position.set(0, -260, 0);
  group.visible = false;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const unitSphere = new THREE.SphereGeometry(0.5, 14, 10);
  const coneGeo = new THREE.ConeGeometry(1, 1, 10);
  geometries.push(unitBox, unitCyl, unitSphere, coneGeo);

  const plazaMat = new THREE.MeshStandardMaterial({ color: 0x1e2432, roughness: 0.82, metalness: 0.12 });
  const stageWoodMat = new THREE.MeshStandardMaterial({ color: 0x2a1f1b, roughness: 0.72 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.88,
  });
  const archMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.75 });
  // Crisp painted civic marquee banner texture
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 1024;
  bannerCanvas.height = 128;
  const bCtx = bannerCanvas.getContext('2d')!;
  bCtx.fillStyle = '#0f172a';
  bCtx.fillRect(0, 0, 1024, 128);
  bCtx.strokeStyle = '#fbbf24';
  bCtx.lineWidth = 6;
  bCtx.strokeRect(8, 8, 1008, 112);
  bCtx.fillStyle = '#fbbf24';
  bCtx.font = 'bold 38px sans-serif';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('CIVIC HERO AWARD · THANK YOU SPIDER-MAN!', 512, 66);
  const bannerTex = new THREE.CanvasTexture(bannerCanvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;

  const marqueeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bannerTex,
    emissive: 0xffe8a3,
    emissiveMap: bannerTex,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const treeGreenMat = new THREE.MeshStandardMaterial({ color: 0x165332, roughness: 0.85 });
  const bgTowerMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    emissive: 0x1e293b,
    emissiveIntensity: 0.45,
    roughness: 0.85,
  });

  // Mayor materials
  const mayorSuitMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const mayorShirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const mayorTieMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const mayorSkinMat = new THREE.MeshStandardMaterial({ color: 0xe8b896, roughness: 0.65 });
  const mayorHairMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.75 });

  materials.push(
    plazaMat,
    stageWoodMat,
    carpetMat,
    goldMat,
    archMat,
    marqueeMat,
    treeGreenMat,
    mayorSuitMat,
    mayorShirtMat,
    mayorTieMat,
    mayorSkinMat,
    mayorHairMat,
  );

  // Civic Plaza Floor + Atmospheric Distant Skyline Towers Behind Stage
  const plaza = new THREE.Mesh(unitBox, plazaMat);
  plaza.scale.set(42, 0.2, 34);
  plaza.position.set(0, -0.1, 2);
  plaza.receiveShadow = true;
  group.add(plaza);

  const bgTowers = [
    { x: -16, z: -20, w: 7, h: 24 },
    { x: -7, z: -24, w: 8, h: 30 },
    { x: 3, z: -26, w: 9, h: 34 },
    { x: 13, z: -21, w: 7, h: 26 },
  ];
  for (const t of bgTowers) {
    const bt = new THREE.Mesh(unitBox, bgTowerMat);
    bt.scale.set(t.w, t.h, 6);
    bt.position.set(t.x, t.h / 2 - 2, t.z);
    group.add(bt);
  }

  // Grand Award Stage Dais (11.5m wide, 6.2m deep, 1.05m tall)
  const STAGE_Y = 1.05;
  const dais = new THREE.Mesh(unitBox, stageWoodMat);
  dais.scale.set(11.5, STAGE_Y, 6.2);
  dais.position.set(0, STAGE_Y / 2, 0);
  dais.receiveShadow = true;
  group.add(dais);

  const carpet = new THREE.Mesh(unitBox, carpetMat);
  carpet.scale.set(10.8, 0.05, 5.5);
  carpet.position.set(0, STAGE_Y + 0.025, 0);
  carpet.receiveShadow = true;
  group.add(carpet);

  const stageTrim = new THREE.Mesh(unitBox, goldMat);
  stageTrim.scale.set(11.6, 0.14, 6.3);
  stageTrim.position.set(0, STAGE_Y - 0.05, 0);
  group.add(stageTrim);

  // Front Stage Stairs
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(unitBox, carpetMat);
    step.scale.set(4.2, 0.32, 0.65);
    step.position.set(0, 0.16 + s * 0.32, 3.85 - s * 0.48);
    group.add(step);
  }

  // Hero Backdrop Archway + Glowing Civic Marquee Sign
  for (const sx of [-4.4, 4.4]) {
    const pillar = new THREE.Mesh(unitBox, archMat);
    pillar.scale.set(0.45, 4.4, 0.45);
    pillar.position.set(sx, STAGE_Y + 2.2, -2.2);
    group.add(pillar);

    // Stage corner festive trees
    const tree = new THREE.Mesh(coneGeo, treeGreenMat);
    tree.scale.set(0.95, 2.5, 0.95);
    tree.position.set(sx * 1.15, STAGE_Y + 1.45, -0.8);
    group.add(tree);

    const star = new THREE.Mesh(unitSphere, goldMat);
    star.scale.setScalar(0.28);
    star.position.set(sx * 1.15, STAGE_Y + 2.8, -0.8);
    group.add(star);
  }

  const headerBeam = new THREE.Mesh(unitBox, archMat);
  headerBeam.scale.set(9.3, 0.95, 0.5);
  headerBeam.position.set(0, STAGE_Y + 4.1, -2.2);
  group.add(headerBeam);

  const marqueePanel = new THREE.Mesh(unitBox, marqueeMat);
  marqueePanel.scale.set(7.6, 0.56, 0.56);
  marqueePanel.position.set(0, STAGE_Y + 4.1, -2.18);
  group.add(marqueePanel);

  // Civic Podium
  const podium = new THREE.Mesh(unitBox, archMat);
  podium.scale.set(0.85, 1.15, 0.65);
  podium.position.set(-1.35, STAGE_Y + 0.58, 0.65);
  group.add(podium);

  const podiumSeal = new THREE.Mesh(unitCyl, goldMat);
  podiumSeal.rotation.x = Math.PI / 2;
  podiumSeal.scale.set(0.44, 0.08, 0.44);
  podiumSeal.position.set(-1.35, STAGE_Y + 0.76, 0.98);
  group.add(podiumSeal);

  // --- Mayor Character (~1.78m tall) handing Gold Award Trophy to Spider-Man ---
  const mayorRoot = new THREE.Group();
  mayorRoot.position.set(-0.75, STAGE_Y, 0.35);
  mayorRoot.rotation.y = Math.PI / 2 - 0.18; // Facing right toward Spider-Man & audience
  group.add(mayorRoot);

  for (const side of [-1, 1] as const) {
    const leg = new THREE.Mesh(unitCyl, mayorSuitMat);
    leg.scale.set(0.16, 0.88, 0.16);
    leg.position.set(side * 0.10, 0.44, 0);
    mayorRoot.add(leg);
  }
  const mTorso = new THREE.Mesh(unitBox, mayorSuitMat);
  mTorso.scale.set(0.46, 0.60, 0.25);
  mTorso.position.y = 1.18;
  mayorRoot.add(mTorso);

  const mShirt = new THREE.Mesh(unitBox, mayorShirtMat);
  mShirt.scale.set(0.14, 0.50, 0.26);
  mShirt.position.set(0, 1.22, -0.005);
  mayorRoot.add(mShirt);

  const mTie = new THREE.Mesh(unitBox, mayorTieMat);
  mTie.scale.set(0.06, 0.36, 0.27);
  mTie.position.set(0, 1.18, -0.006);
  mayorRoot.add(mTie);

  const mHead = new THREE.Mesh(unitSphere, mayorSkinMat);
  mHead.scale.set(0.24, 0.27, 0.25);
  mHead.position.set(0, 1.63, 0);
  mayorRoot.add(mHead);

  const mHair = new THREE.Mesh(unitSphere, mayorHairMat);
  mHair.scale.set(0.25, 0.18, 0.26);
  mHair.position.set(0, 1.71, 0.02);
  mayorRoot.add(mHair);

  // Mayor's extended arm holding gleaming Golden Key / Trophy!
  const mArmPivot = new THREE.Group();
  mArmPivot.position.set(0.26, 1.42, 0);
  mArmPivot.rotation.set(1.22, 0, -0.15);
  mayorRoot.add(mArmPivot);

  const mArm = new THREE.Mesh(unitCyl, mayorSuitMat);
  mArm.scale.set(0.11, 0.56, 0.11);
  mArm.position.y = -0.26;
  mArmPivot.add(mArm);

  // Golden Trophy / Key to the City
  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(0, -0.58, -0.06);
  mArmPivot.add(trophyGroup);

  const trophyBase = new THREE.Mesh(unitCyl, goldMat);
  trophyBase.scale.set(0.18, 0.12, 0.18);
  trophyGroup.add(trophyBase);

  const trophyCup = new THREE.Mesh(coneGeo, goldMat);
  trophyCup.rotation.x = Math.PI;
  trophyCup.scale.set(0.16, 0.26, 0.16);
  trophyCup.position.y = 0.18;
  trophyGroup.add(trophyCup);

  const trophyStar = new THREE.Mesh(unitSphere, goldMat);
  trophyStar.scale.setScalar(0.14);
  trophyStar.position.y = 0.34;
  trophyGroup.add(trophyStar);

  // --- Spider-Man Hero on Stage receiving the Mayor's Award ---
  const spideyStage = createSpiderHero();
  spideyStage.root.position.set(0.95, STAGE_Y, 0.35);
  group.add(spideyStage.root);

  const stageHeroState = {
    pos: { x: 0.95, y: STAGE_Y, z: 0.35 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: Math.PI * 0.62, // Facing Mayor & audience proudly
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

  // --- 28 Cheering Human-Sized Citizens in Front of Stage (~1.76m tall) ---
  const crowdCount = 28;
  const cHeadGeo = new THREE.SphereGeometry(0.135, 10, 8);
  const cTorsoGeo = new THREE.BoxGeometry(0.40, 0.62, 0.23);
  const cLegGeo = new THREE.BoxGeometry(0.32, 0.78, 0.18);
  const cArmGeo = new THREE.BoxGeometry(0.11, 0.56, 0.11);
  geometries.push(cHeadGeo, cTorsoGeo, cLegGeo, cArmGeo);

  const cHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const cTorsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const cLegMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  materials.push(cHeadMat, cTorsoMat, cLegMat);

  const cHeads = new THREE.InstancedMesh(cHeadGeo, cHeadMat, crowdCount);
  const cTorsos = new THREE.InstancedMesh(cTorsoGeo, cTorsoMat, crowdCount);
  const cLegs = new THREE.InstancedMesh(cLegGeo, cLegMat, crowdCount);
  const cArms = new THREE.InstancedMesh(cArmGeo, cTorsoMat, crowdCount * 2);

  const coatPalette = [
    new THREE.Color(0x991b1b),
    new THREE.Color(0x1e3a8a),
    new THREE.Color(0x334155),
    new THREE.Color(0xb45309),
    new THREE.Color(0x14532d),
    new THREE.Color(0x7c2d12),
    new THREE.Color(0x475569),
  ];
  const skinPalette = [
    new THREE.Color(0xf1c27d),
    new THREE.Color(0xe0ac69),
    new THREE.Color(0xc68642),
    new THREE.Color(0x8d5524),
  ];

  const crowd: CrowdCitizen[] = [];
  for (let i = 0; i < crowdCount; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = -5.4 + col * 1.2 + (row % 2) * 0.55;
    const z = 4.5 + row * 1.45;
    crowd.push({
      x,
      z,
      yaw: Math.PI + Math.atan2(-x, z) * 0.35, // Facing toward stage
      phase: i * 0.73,
      speed: 4.5 + (i % 5) * 0.7,
      scale: 0.96 + (i % 4) * 0.03,
    });
    const coat = coatPalette[i % coatPalette.length];
    cHeads.setColorAt(i, skinPalette[i % skinPalette.length]);
    cTorsos.setColorAt(i, coat);
    cArms.setColorAt(i * 2, coat);
    cArms.setColorAt(i * 2 + 1, coat);
  }
  if (cHeads.instanceColor) cHeads.instanceColor.needsUpdate = true;
  if (cTorsos.instanceColor) cTorsos.instanceColor.needsUpdate = true;
  if (cArms.instanceColor) cArms.instanceColor.needsUpdate = true;
  group.add(cHeads, cTorsos, cLegs, cArms);

  // --- Falling Gold & Crimson Confetti (InstancedMesh, zero GC) ---
  const confCount = 110;
  const confGeo = new THREE.BoxGeometry(0.14, 0.02, 0.09);
  geometries.push(confGeo);
  const confMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  materials.push(confMat);
  const confMesh = new THREE.InstancedMesh(confGeo, confMat, confCount);
  const confData: Array<{ x: number; y: number; z: number; vy: number; spin: number }> = [];
  const confColors = [
    new THREE.Color(0xfbbf24),
    new THREE.Color(0xef4444),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0xf8fafc),
  ];
  for (let i = 0; i < confCount; i++) {
    confData.push({
      x: ((i * 37) % 140) / 10 - 7,
      y: 1.5 + ((i * 19) % 70) / 10,
      z: ((i * 53) % 100) / 10 - 2,
      vy: 1.4 + (i % 5) * 0.35,
      spin: 2 + (i % 4),
    });
    confMesh.setColorAt(i, confColors[i % confColors.length]);
  }
  if (confMesh.instanceColor) confMesh.instanceColor.needsUpdate = true;
  group.add(confMesh);

  // Stage Spotlight Rig
  const stageSpot = new THREE.PointLight(0xfff1c2, 34, 24, 1.2);
  stageSpot.position.set(0, 6.2, 3.2);
  group.add(stageSpot);

  const rimGold = new THREE.PointLight(0xf59e0b, 18, 16, 1.3);
  rimGold.position.set(-3.2, 4.4, -1.0);
  group.add(rimGold);

  const rimCrimson = new THREE.PointLight(0xef4444, 16, 16, 1.3);
  rimCrimson.position.set(3.4, 4.2, -1.0);
  group.add(rimCrimson);

  const dummy = new THREE.Object3D();

  const setSuit = (suit: SuitDefinition) => {
    spideyStage.applySuit(suit);
  };

  const update = (elapsed: number, dt: number) => {
    // Subtle trophy offer bounce from Mayor & proud salute from Spider-Man
    mArmPivot.rotation.x = 1.22 + Math.sin(elapsed * 2.2) * 0.08;
    trophyGroup.rotation.y = elapsed * 1.2;
    spideyStage.updatePose(stageHeroState, dt, elapsed, null);

    // Cheering crowd jumping & raising arms
    for (let i = 0; i < crowd.length; i++) {
      const c = crowd[i];
      const s = c.scale;
      const cheer = Math.max(0, Math.sin(elapsed * c.speed + c.phase));
      const jumpY = cheer * 0.14;
      const cosY = Math.cos(c.yaw);
      const sinY = Math.sin(c.yaw);

      dummy.position.set(c.x, jumpY + 1.56 * s, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      cHeads.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, jumpY + 1.12 * s, c.z);
      dummy.updateMatrix();
      cTorsos.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, jumpY + 0.40 * s, c.z);
      dummy.updateMatrix();
      cLegs.setMatrixAt(i, dummy.matrix);

      // Both arms raised & waving in celebration (attached cleanly at shoulders)
      const wave = 2.4 + Math.sin(elapsed * c.speed * 1.4 + c.phase) * 0.35;
      dummy.position.set(c.x - cosY * 0.23 * s, jumpY + 1.45 * s, c.z + sinY * 0.23 * s);
      dummy.rotation.set(wave, c.yaw, -0.22);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      cArms.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(c.x + cosY * 0.23 * s, jumpY + 1.45 * s, c.z - sinY * 0.23 * s);
      dummy.rotation.set(wave, c.yaw, 0.22);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      cArms.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    cHeads.instanceMatrix.needsUpdate = true;
    cTorsos.instanceMatrix.needsUpdate = true;
    cLegs.instanceMatrix.needsUpdate = true;
    cArms.instanceMatrix.needsUpdate = true;

    // Fluttering confetti
    for (let i = 0; i < confCount; i++) {
      const f = confData[i];
      f.y -= f.vy * dt;
      f.x += Math.sin(elapsed * 2.0 + i) * 0.45 * dt;
      if (f.y < 0.05) {
        f.y = 7.5 + (i % 3);
      }
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(elapsed * f.spin, elapsed * f.spin * 0.7, i);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    confMesh.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    setSuit,
    update,
    dispose: () => {
      spideyStage.dispose();
      bannerTex.dispose();
      bgTowerMat.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
