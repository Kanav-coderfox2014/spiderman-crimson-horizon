import * as THREE from 'three';
import type { CityMaterialLibrary } from './materials';
import type { BuildingBox, CitizenDialogueState, SwingAnchor, TimeOfDay, Vec3 } from './types';

export interface NearestPedestrianInfo {
  id: number;
  name: string;
  x: number;
  y: number;
  z: number;
}

export interface CityWorld {
  group: THREE.Group;
  buildings: BuildingBox[];
  anchors: SwingAnchor[];
  colliderMeshes: THREE.Mesh[];
  beaconMeshes: THREE.Mesh[];
  setHolidayMode: (tod: TimeOfDay) => void;
  findNearestPedestrian: (pos: Vec3, maxDist?: number) => NearestPedestrianInfo | null;
  triggerPedestrianChat: (
    id: number,
    playerPos: Vec3,
    tod: TimeOfDay,
  ) => (CitizenDialogueState & { citizenPos: Vec3 }) | null;
  updateAmbient: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

interface TrafficCar {
  axis: 'x' | 'z';
  laneCoord: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
}

interface PedestrianAgent {
  id: number;
  name: string;
  cx: number;
  cz: number;
  halfLoop: number;
  side: 0 | 1 | 2 | 3;
  progress: number; // -halfLoop .. +halfLoop
  dir: 1 | -1;
  speed: number;
  phase: number;
  scale: number;
  groundY: number;
  x: number;
  z: number;
  yaw: number;
  waveTimer: number;
  talkYaw: number;
}

interface FireworkShell {
  cx: number;
  cy: number;
  cz: number;
  age: number;
  duration: number;
  color: THREE.Color;
  dirs: Float32Array;
}

export function buildNocturnalCity(materials: CityMaterialLibrary): CityWorld {
  const group = new THREE.Group();
  const buildings: BuildingBox[] = [];
  const anchors: SwingAnchor[] = [];
  const colliderMeshes: THREE.Mesh[] = [];
  const beaconMeshes: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  // Shared geometries
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const spireCone = new THREE.ConeGeometry(0.6, 1, 8);
  const beaconSphere = new THREE.SphereGeometry(0.45, 10, 10);
  const helipadDisc = new THREE.PlaneGeometry(14, 14);
  geometries.push(unitBox, unitCyl, spireCone, beaconSphere, helipadDisc);

  const storefrontMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.2,
  });
  extraMaterials.push(storefrontMat);

  // Extended asphalt city floor (640m x 640m) matched cleanly to 64m grid (10x10 repeats)
  const groundGeo = new THREE.PlaneGeometry(640, 640);
  geometries.push(groundGeo);
  const ground = new THREE.Mesh(groundGeo, materials.streetMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  group.add(ground);

  // Deterministic seeded RNG
  let seed = 20261213;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Grand 64m city block pitch -> 32m sidewalk island + massive 32m-wide avenues between sidewalks
  const blockCoords = [-192, -128, -64, 0, 64, 128, 192];
  const SIDEWALK_TOP_Y = 0.2;
  const occupiedBlocks: Array<{ bx: number; bz: number; isPlaza?: boolean }> = [];

  const addSidewalkSlab = (bx: number, bz: number) => {
    const slab = new THREE.Mesh(unitBox, materials.sidewalkMat);
    slab.scale.set(32, SIDEWALK_TOP_Y, 32);
    slab.position.set(bx, SIDEWALK_TOP_Y / 2, bz);
    slab.receiveShadow = true;
    group.add(slab);
  };

  const addTower = (
    id: string,
    x: number,
    z: number,
    width: number,
    depth: number,
    height: number,
    variant: 0 | 1 | 2,
    options: {
      isSpawnPad?: boolean;
      isLandmark?: boolean;
      hasSpire?: boolean;
    } = {},
  ) => {
    addSidewalkSlab(x, z);
    occupiedBlocks.push({ bx: x, bz: z });

    const bGroup = new THREE.Group();
    bGroup.position.set(x, 0, z);

    const facadeMat = materials.facadeMats[variant];

    // 1. Primary tower shaft grounded at sidewalk
    const shaft = new THREE.Mesh(unitBox, facadeMat);
    shaft.scale.set(width, height, depth);
    shaft.position.y = height / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    bGroup.add(shaft);
    colliderMeshes.push(shaft);

    // 2. Ground lobby stone base, lit storefront windows & metallic canopy awning
    const plinth = new THREE.Mesh(unitBox, materials.steelTrimMat);
    plinth.scale.set(width + 0.9, 1.0, depth + 0.9);
    plinth.position.y = 0.5;
    plinth.receiveShadow = true;
    bGroup.add(plinth);

    const lobbyGlass = new THREE.Mesh(unitBox, storefrontMat);
    lobbyGlass.scale.set(width + 0.3, 2.8, depth + 0.3);
    lobbyGlass.position.y = 2.4;
    bGroup.add(lobbyGlass);

    const awning = new THREE.Mesh(unitBox, materials.steelTrimMat);
    awning.scale.set(width + 2.2, 0.32, depth + 2.2);
    awning.position.y = 4.05;
    bGroup.add(awning);

    // 3. Upper architectural setback on taller towers
    let topSectionH = 0;
    if (!options.isSpawnPad && !options.isLandmark && height > 58) {
      topSectionH = 9 + rand() * 8;
      const tier = new THREE.Mesh(unitBox, facadeMat);
      tier.scale.set(width * 0.74, topSectionH, depth * 0.74);
      tier.position.y = height + topSectionH / 2;
      tier.castShadow = true;
      bGroup.add(tier);
    }

    const bodyTop = height + topSectionH;
    const roofW = topSectionH > 0 ? width * 0.74 : width;
    const roofD = topSectionH > 0 ? depth * 0.74 : depth;

    // 4. Rooftop parapet rim
    const rim = new THREE.Mesh(unitBox, materials.steelTrimMat);
    rim.scale.set(roofW + 0.7, 0.9, roofD + 0.7);
    rim.position.y = bodyTop - 0.35;
    bGroup.add(rim);

    // 5. Rooftop concrete deck
    const roofPad = new THREE.Mesh(unitBox, materials.roofConcreteMat);
    roofPad.scale.set(roofW - 0.8, 0.2, roofD - 0.8);
    roofPad.position.y = bodyTop + 0.05;
    roofPad.receiveShadow = true;
    bGroup.add(roofPad);

    let effectiveRoofHeight = height + 0.15;

    if (options.isSpawnPad) {
      const pad = new THREE.Mesh(helipadDisc, materials.helipadMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = effectiveRoofHeight + 0.04;
      pad.receiveShadow = true;
      bGroup.add(pad);
    } else if (options.isLandmark) {
      const crownH = 18;
      const crown = new THREE.Mesh(unitBox, facadeMat);
      crown.scale.set(width * 0.68, crownH, depth * 0.68);
      crown.position.y = height + crownH / 2;
      bGroup.add(crown);

      const spireH = 26;
      const spire = new THREE.Mesh(spireCone, materials.steelTrimMat);
      spire.scale.set(2.8, spireH, 2.8);
      spire.position.y = height + crownH + spireH / 2;
      bGroup.add(spire);

      const beacon = new THREE.Mesh(beaconSphere, materials.beaconMat);
      beacon.scale.setScalar(1.5);
      beacon.position.y = height + crownH + spireH + 0.7;
      bGroup.add(beacon);
      beaconMeshes.push(beacon);
    } else {
      const propY = bodyTop + 0.15;
      const propRoll = rand();
      if (propRoll < 0.42) {
        const legBase = new THREE.Mesh(unitBox, materials.steelTrimMat);
        legBase.scale.set(2.8, 2.4, 2.8);
        legBase.position.set(roofW * 0.22, propY + 1.2, -roofD * 0.2);
        bGroup.add(legBase);

        const barrel = new THREE.Mesh(unitCyl, materials.roofConcreteMat);
        barrel.scale.set(3.2, 3.4, 3.2);
        barrel.position.set(roofW * 0.22, propY + 4.1, -roofD * 0.2);
        bGroup.add(barrel);

        const cap = new THREE.Mesh(spireCone, materials.steelTrimMat);
        cap.scale.set(2.9, 1.5, 2.9);
        cap.position.set(roofW * 0.22, propY + 6.5, -roofD * 0.2);
        bGroup.add(cap);
      } else {
        const hvac = new THREE.Mesh(unitBox, materials.steelTrimMat);
        hvac.scale.set(roofW * 0.36, 2.8, roofD * 0.34);
        hvac.position.set(-roofW * 0.16, propY + 1.4, roofD * 0.16);
        bGroup.add(hvac);
      }

      if (options.hasSpire || height > 64) {
        const mastH = 12 + rand() * 9;
        const mast = new THREE.Mesh(unitCyl, materials.steelTrimMat);
        mast.scale.set(0.5, mastH, 0.5);
        mast.position.set(0, propY + mastH / 2, 0);
        bGroup.add(mast);

        const beacon = new THREE.Mesh(beaconSphere, materials.beaconMat);
        beacon.position.set(0, propY + mastH + 0.35, 0);
        bGroup.add(beacon);
        beaconMeshes.push(beacon);
      }
    }

    group.add(bGroup);

    const halfW = width / 2 + 0.45;
    const halfD = depth / 2 + 0.45;
    buildings.push({
      id,
      x,
      z,
      halfW,
      halfD,
      minY: 0,
      height: effectiveRoofHeight,
      isLandmark: options.isLandmark,
    });

    // Exact collision boxes for upper setback tier & landmark crown so player never clips upper floors
    if (topSectionH > 0) {
      buildings.push({
        id: `${id}_tier`,
        x,
        z,
        halfW: (width * 0.74) / 2 + 0.35,
        halfD: (depth * 0.74) / 2 + 0.35,
        minY: height,
        height: bodyTop + 0.15,
      });
    } else if (options.isLandmark) {
      buildings.push({
        id: `${id}_crown`,
        x,
        z,
        halfW: (width * 0.68) / 2 + 0.35,
        halfD: (depth * 0.68) / 2 + 0.35,
        minY: height,
        height: height + 18.15,
        isLandmark: true,
      });
    }

    const anchorY = bodyTop + 2.8;
    anchors.push(
      { id: `${id}_nw`, x: x - halfW, y: anchorY, z: z - halfD, buildingId: id },
      { id: `${id}_ne`, x: x + halfW, y: anchorY, z: z - halfD, buildingId: id },
      { id: `${id}_sw`, x: x - halfW, y: anchorY, z: z + halfD, buildingId: id },
      { id: `${id}_se`, x: x + halfW, y: anchorY, z: z + halfD, buildingId: id },
      { id: `${id}_top`, x, y: bodyTop + (options.isLandmark ? 38 : 10), z, buildingId: id },
    );
  };

  let idx = 0;
  for (const bx of blockCoords) {
    for (const bz of blockCoords) {
      if (bx === 0 && bz === 0) {
        addTower('spawn_tower', 0, 0, 26, 26, 38, 1, { isSpawnPad: true });
        continue;
      }
      if (bx === 0 && bz === -192) {
        addTower('crimson_spire', 0, -192, 28, 28, 96, 0, { isLandmark: true, hasSpire: true });
        continue;
      }
      if (bx === 0 && (bz === -64 || bz === 64)) {
        // Open central festive plaza islands along the North-South promenade
        addSidewalkSlab(bx, bz);
        occupiedBlocks.push({ bx, bz, isPlaza: true });
        continue;
      }

      if (Math.abs(bx) === 64 && Math.abs(bz) === 128 && rand() < 0.35) {
        addSidewalkSlab(bx, bz);
        occupiedBlocks.push({ bx, bz, isPlaza: true });
        continue;
      }

      const w = 21.0 + rand() * 5.2;
      const d = 21.0 + rand() * 5.2;
      const distFactor = Math.hypot(bx, bz) / 270;
      const baseH = 38 + rand() * 50 + (1 - distFactor) * 18;
      const variant = (idx % 3) as 0 | 1 | 2;
      addTower(`b_${idx++}`, bx, bz, w, d, baseH, variant, { hasSpire: rand() < 0.32 });
    }
  }

  // --- Streetlights, Park Benches & Traffic Poles (InstancedMesh, zero GC) ---
  const dummy = new THREE.Object3D();

  interface PoleSpec {
    x: number;
    z: number;
    rotY: number;
  }
  const lampSpecs: PoleSpec[] = [];
  const benchSpecs: PoleSpec[] = [];
  const signalSpecs: PoleSpec[] = [];

  for (const blk of occupiedBlocks) {
    const { bx, bz, isPlaza } = blk;
    // 4 curved streetlamps per block (mid-sidewalk edges facing out toward the 32m avenues)
    lampSpecs.push(
      { x: bx - 15.1, z: bz - 5, rotY: Math.PI },
      { x: bx + 15.1, z: bz + 5, rotY: 0 },
      { x: bx - 5, z: bz + 15.1, rotY: -Math.PI / 2 },
      { x: bx + 5, z: bz - 15.1, rotY: Math.PI / 2 },
    );

    // Corner traffic signal poles on inner grid blocks
    if (Math.abs(bx) <= 128 && Math.abs(bz) <= 128) {
      signalSpecs.push(
        { x: bx + 15.2, z: bz - 15.2, rotY: 0 },
        { x: bx - 15.2, z: bz + 15.2, rotY: Math.PI },
      );
    }

    // Park benches along sidewalks & central plazas (human-scale, grounded at SIDEWALK_TOP_Y)
    if (isPlaza) {
      benchSpecs.push(
        { x: bx - 10.2, z: bz, rotY: Math.PI / 2 },
        { x: bx + 10.2, z: bz, rotY: -Math.PI / 2 },
        { x: bx, z: bz - 10.2, rotY: 0 },
        { x: bx, z: bz + 10.2, rotY: Math.PI },
      );
    } else if (Math.abs(bx) <= 128 && Math.abs(bz) <= 128) {
      benchSpecs.push(
        { x: bx - 14.1, z: bz + 5, rotY: -Math.PI / 2 },
        { x: bx + 14.1, z: bz - 5, rotY: Math.PI / 2 },
      );
    }
  }

  // 1. Curved Streetlight Poles
  const polePostGeo = new THREE.CylinderGeometry(0.10, 0.16, 6.0, 8);
  const poleArmGeo = new THREE.BoxGeometry(1.75, 0.14, 0.14);
  const lampHeadGeo = new THREE.SphereGeometry(0.32, 10, 8);
  geometries.push(polePostGeo, poleArmGeo, lampHeadGeo);

  const lampPostMesh = new THREE.InstancedMesh(polePostGeo, materials.steelTrimMat, lampSpecs.length);
  const lampArmMesh = new THREE.InstancedMesh(poleArmGeo, materials.steelTrimMat, lampSpecs.length);
  const lampBulbMesh = new THREE.InstancedMesh(lampHeadGeo, materials.lampGlowMat, lampSpecs.length);

  for (let i = 0; i < lampSpecs.length; i++) {
    const p = lampSpecs[i];
    const cos = Math.cos(p.rotY);
    const sin = Math.sin(p.rotY);

    dummy.position.set(p.x, SIDEWALK_TOP_Y + 3.0, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPostMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + cos * 0.8, SIDEWALK_TOP_Y + 5.95, p.z - sin * 0.8);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.updateMatrix();
    lampArmMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + cos * 1.55, SIDEWALK_TOP_Y + 5.75, p.z - sin * 1.55);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.2, 0.72, 1.0);
    dummy.updateMatrix();
    lampBulbMesh.setMatrixAt(i, dummy.matrix);
  }
  lampPostMesh.instanceMatrix.needsUpdate = true;
  lampArmMesh.instanceMatrix.needsUpdate = true;
  lampBulbMesh.instanceMatrix.needsUpdate = true;
  group.add(lampPostMesh, lampArmMesh, lampBulbMesh);

  // 2. Corner Traffic Signal Utility Poles
  const sigPostGeo = new THREE.CylinderGeometry(0.09, 0.12, 4.4, 8);
  const sigBoxGeo = new THREE.BoxGeometry(0.28, 0.72, 0.26);
  const sigGlowGeo = new THREE.SphereGeometry(0.08, 6, 6);
  geometries.push(sigPostGeo, sigBoxGeo, sigGlowGeo);

  const sigGlowMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  extraMaterials.push(sigGlowMat);

  const sigPostMesh = new THREE.InstancedMesh(sigPostGeo, materials.steelTrimMat, signalSpecs.length);
  const sigBoxMesh = new THREE.InstancedMesh(sigBoxGeo, materials.steelTrimMat, signalSpecs.length);
  const sigGlowMesh = new THREE.InstancedMesh(sigGlowGeo, sigGlowMat, signalSpecs.length);
  const sigGreen = new THREE.Color(0x22c55e);
  const sigRed = new THREE.Color(0xef4444);

  for (let i = 0; i < signalSpecs.length; i++) {
    const s = signalSpecs[i];
    dummy.position.set(s.x, SIDEWALK_TOP_Y + 2.2, s.z);
    dummy.rotation.set(0, s.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sigPostMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, SIDEWALK_TOP_Y + 4.15, s.z);
    dummy.updateMatrix();
    sigBoxMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, SIDEWALK_TOP_Y + 4.02, s.z + (s.rotY === 0 ? 0.14 : -0.14));
    dummy.updateMatrix();
    sigGlowMesh.setMatrixAt(i, dummy.matrix);
    sigGlowMesh.setColorAt(i, i % 2 === 0 ? sigGreen : sigRed);
  }
  sigPostMesh.instanceMatrix.needsUpdate = true;
  sigBoxMesh.instanceMatrix.needsUpdate = true;
  sigGlowMesh.instanceMatrix.needsUpdate = true;
  if (sigGlowMesh.instanceColor) sigGlowMesh.instanceColor.needsUpdate = true;
  group.add(sigPostMesh, sigBoxMesh, sigGlowMesh);

  // 3. Human-Scale Park Benches (1.9m wide, 0.46m seat height)
  const benchLegGeo = new THREE.BoxGeometry(1.72, 0.42, 0.56);
  const benchSeatGeo = new THREE.BoxGeometry(1.9, 0.08, 0.56);
  const benchBackGeo = new THREE.BoxGeometry(1.9, 0.44, 0.07);
  geometries.push(benchLegGeo, benchSeatGeo, benchBackGeo);

  const benchLegsMesh = new THREE.InstancedMesh(benchLegGeo, materials.steelTrimMat, benchSpecs.length);
  const benchSeatMesh = new THREE.InstancedMesh(benchSeatGeo, materials.benchWoodMat, benchSpecs.length);
  const benchBackMesh = new THREE.InstancedMesh(benchBackGeo, materials.benchWoodMat, benchSpecs.length);

  dummy.rotation.order = 'YXZ';
  for (let i = 0; i < benchSpecs.length; i++) {
    const b = benchSpecs[i];
    const sin = Math.sin(b.rotY);
    const cos = Math.cos(b.rotY);

    dummy.position.set(b.x, SIDEWALK_TOP_Y + 0.21, b.z);
    dummy.rotation.set(0, b.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchLegsMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(b.x, SIDEWALK_TOP_Y + 0.46, b.z);
    dummy.updateMatrix();
    benchSeatMesh.setMatrixAt(i, dummy.matrix);

    // Backrest reclined cleanly along local Z behind seat
    dummy.position.set(b.x - sin * 0.24, SIDEWALK_TOP_Y + 0.71, b.z - cos * 0.24);
    dummy.rotation.set(-0.14, b.rotY, 0);
    dummy.updateMatrix();
    benchBackMesh.setMatrixAt(i, dummy.matrix);
  }
  dummy.rotation.order = 'XYZ';
  benchLegsMesh.instanceMatrix.needsUpdate = true;
  benchSeatMesh.instanceMatrix.needsUpdate = true;
  benchBackMesh.instanceMatrix.needsUpdate = true;
  group.add(benchLegsMesh, benchSeatMesh, benchBackMesh);

  // --- Human-Sized Animated Pedestrians (~1.76m tall, matching Spider-Man) ---
  const pedCount = 76;
  const pedHeadGeo = new THREE.SphereGeometry(0.135, 10, 8);
  const pedTorsoGeo = new THREE.BoxGeometry(0.40, 0.62, 0.23);
  const pedLegGeo = new THREE.BoxGeometry(0.14, 0.78, 0.15);
  const pedArmGeo = new THREE.BoxGeometry(0.11, 0.54, 0.12);
  geometries.push(pedHeadGeo, pedTorsoGeo, pedLegGeo, pedArmGeo);

  const pedHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const pedTorsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const pedLegMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  extraMaterials.push(pedHeadMat, pedTorsoMat, pedLegMat);

  const pedHeads = new THREE.InstancedMesh(pedHeadGeo, pedHeadMat, pedCount);
  const pedTorsos = new THREE.InstancedMesh(pedTorsoGeo, pedTorsoMat, pedCount);
  const pedLeftLegs = new THREE.InstancedMesh(pedLegGeo, pedLegMat, pedCount);
  const pedRightLegs = new THREE.InstancedMesh(pedLegGeo, pedLegMat, pedCount);
  const pedArms = new THREE.InstancedMesh(pedArmGeo, pedTorsoMat, pedCount * 2);

  pedHeads.frustumCulled = false;
  pedTorsos.frustumCulled = false;
  pedLeftLegs.frustumCulled = false;
  pedRightLegs.frustumCulled = false;
  pedArms.frustumCulled = false;

  const coatPalette = [
    new THREE.Color(0x334155),
    new THREE.Color(0x991b1b),
    new THREE.Color(0x1e3a8a),
    new THREE.Color(0xb45309),
    new THREE.Color(0x14532d),
    new THREE.Color(0x475569),
    new THREE.Color(0x7c2d12),
    new THREE.Color(0xcbd5e1),
  ];
  const skinPalette = [
    new THREE.Color(0xf1c27d),
    new THREE.Color(0xe0ac69),
    new THREE.Color(0xc68642),
    new THREE.Color(0x8d5524),
    new THREE.Color(0xffdbac),
  ];

  const CITIZEN_NAMES = [
    'Maya Lin',
    'Officer Davis',
    'Leo Cruz',
    'Hannah Cho',
    'Marcus Vance',
    'Elena Ortiz',
    'Samir Patel',
    'Chloe Brooks',
    'Chef Anton',
    'Nora Hayes',
  ];

  const pedAgents: PedestrianAgent[] = [];
  const nearBlocks = occupiedBlocks.filter((b) => Math.abs(b.bx) <= 128 && Math.abs(b.bz) <= 128);

  for (let i = 0; i < pedCount; i++) {
    const blk = nearBlocks[i % nearBlocks.length];
    const halfLoop = blk.isPlaza ? 7.0 + rand() * 7.0 : 14.4;
    pedAgents.push({
      id: i + 1,
      name: CITIZEN_NAMES[i % CITIZEN_NAMES.length],
      cx: blk.bx,
      cz: blk.bz,
      halfLoop,
      side: (i % 4) as 0 | 1 | 2 | 3,
      progress: (rand() * 2 - 1) * halfLoop,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 1.35 + rand() * 0.85,
      phase: rand() * Math.PI * 2,
      scale: 0.96 + rand() * 0.08, // ~1.70m - 1.84m human scale matching Spider-Man
      groundY: SIDEWALK_TOP_Y,
      x: blk.bx,
      z: blk.bz,
      yaw: 0,
      waveTimer: 0,
      talkYaw: 0,
    });
    const coat = coatPalette[i % coatPalette.length];
    const skin = skinPalette[i % skinPalette.length];
    pedHeads.setColorAt(i, skin);
    pedTorsos.setColorAt(i, coat);
    pedArms.setColorAt(i * 2, coat);
    pedArms.setColorAt(i * 2 + 1, coat);
  }
  if (pedHeads.instanceColor) pedHeads.instanceColor.needsUpdate = true;
  if (pedTorsos.instanceColor) pedTorsos.instanceColor.needsUpdate = true;
  if (pedArms.instanceColor) pedArms.instanceColor.needsUpdate = true;
  group.add(pedHeads, pedTorsos, pedLeftLegs, pedRightLegs, pedArms);

  // --- Festive Holiday Evergreen Trees + Ornaments + Falling Snow + New Year Fireworks ---
  const holidayGroup = new THREE.Group();
  const treeSpots = [
    { x: -12.0, z: -64 - 12.0, s: 1.15 },
    { x: 12.0, z: -64 - 12.0, s: 1.15 },
    { x: -12.0, z: -64 + 12.0, s: 1.05 },
    { x: 12.0, z: -64 + 12.0, s: 1.05 },
    { x: -12.0, z: 64 - 12.0, s: 1.1 },
    { x: 12.0, z: 64 - 12.0, s: 1.1 },
    { x: -12.0, z: 64 + 12.0, s: 1.0 },
    { x: 12.0, z: 64 + 12.0, s: 1.0 },
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, 1.4, 8);
  const coneTierGeo = new THREE.ConeGeometry(1, 1, 10);
  const starGeo = new THREE.OctahedronGeometry(0.45, 0);
  const ornamentGeo = new THREE.SphereGeometry(0.16, 8, 6);
  geometries.push(trunkGeo, coneTierGeo, starGeo, ornamentGeo);

  const ornamentMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  extraMaterials.push(ornamentMat);

  const ornamentsPerTree = 16;
  const ornamentMesh = new THREE.InstancedMesh(
    ornamentGeo,
    ornamentMat,
    treeSpots.length * ornamentsPerTree,
  );
  const ornColors = [
    new THREE.Color(0xef4444),
    new THREE.Color(0xfbbf24),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0x4ade80),
  ];

  let ornIdx = 0;
  for (const t of treeSpots) {
    const trunk = new THREE.Mesh(trunkGeo, materials.benchWoodMat);
    trunk.position.set(t.x, SIDEWALK_TOP_Y + 0.7 * t.s, t.z);
    trunk.scale.setScalar(t.s);
    holidayGroup.add(trunk);

    const tiers = [
      { y: 2.3, r: 2.2, h: 2.8 },
      { y: 4.0, r: 1.7, h: 2.5 },
      { y: 5.5, r: 1.2, h: 2.1 },
    ];
    for (const tier of tiers) {
      const cone = new THREE.Mesh(coneTierGeo, materials.festiveGreenMat);
      cone.scale.set(tier.r * t.s, tier.h * t.s, tier.r * t.s);
      cone.position.set(t.x, SIDEWALK_TOP_Y + tier.y * t.s, t.z);
      holidayGroup.add(cone);
    }

    const star = new THREE.Mesh(starGeo, materials.goldAccentMat);
    star.position.set(t.x, SIDEWALK_TOP_Y + 6.9 * t.s, t.z);
    star.scale.setScalar(t.s);
    holidayGroup.add(star);

    for (let k = 0; k < ornamentsPerTree; k++) {
      const frac = (k + 0.5) / ornamentsPerTree;
      const h = (1.5 + frac * 4.7) * t.s;
      const rad = (2.1 - frac * 1.45) * t.s;
      const ang = k * 2.39996;
      dummy.position.set(
        t.x + Math.cos(ang) * rad,
        SIDEWALK_TOP_Y + h,
        t.z + Math.sin(ang) * rad,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      ornamentMesh.setMatrixAt(ornIdx, dummy.matrix);
      ornamentMesh.setColorAt(ornIdx, ornColors[(k + ornIdx) % ornColors.length]);
      ornIdx++;
    }
  }
  ornamentMesh.instanceMatrix.needsUpdate = true;
  if (ornamentMesh.instanceColor) ornamentMesh.instanceColor.needsUpdate = true;
  holidayGroup.add(ornamentMesh);
  group.add(holidayGroup);

  // Soft radial sprite texture for snow & New Year firework spheres
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 64;
  spriteCanvas.height = 64;
  const sCtx = spriteCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sGrad.addColorStop(0, 'rgba(255,255,255,1)');
  sGrad.addColorStop(0.45, 'rgba(255,255,255,0.78)');
  sGrad.addColorStop(1, 'rgba(255,255,255,0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 64, 64);
  const softPointTex = new THREE.CanvasTexture(spriteCanvas);
  softPointTex.colorSpace = THREE.SRGBColorSpace;

  // Falling 3D Snowflakes (Points, zero GC)
  const snowCount = 680;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (rand() * 2 - 1) * 155;
    snowPos[i * 3 + 1] = rand() * 88;
    snowPos[i * 3 + 2] = (rand() * 2 - 1) * 155;
    snowVel[i] = 4.5 + rand() * 4.5;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  geometries.push(snowGeo);
  const snowMat = new THREE.PointsMaterial({
    color: 0xf1f5f9,
    map: softPointTex,
    size: 0.72,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  extraMaterials.push(snowMat);
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // Animated New Year Aerial Fireworks (5 vibrant starburst shells x 72 glowing embers)
  const fwShells = 5;
  const fwParticlesPerShell = 72;
  const fwTotal = fwShells * fwParticlesPerShell;
  const fwPos = new Float32Array(fwTotal * 3);
  const fwCol = new Float32Array(fwTotal * 3);
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
  geometries.push(fwGeo);
  const fwMat = new THREE.PointsMaterial({
    size: 2.8,
    map: softPointTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  extraMaterials.push(fwMat);
  const fwPoints = new THREE.Points(fwGeo, fwMat);
  fwPoints.frustumCulled = false;
  fwPoints.visible = false;
  group.add(fwPoints);

  const fwPalette = [
    new THREE.Color(0xfbbf24),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0xf43f5e),
    new THREE.Color(0x34d399),
    new THREE.Color(0xc084fc),
  ];
  const shells: FireworkShell[] = [];
  for (let s = 0; s < fwShells; s++) {
    const dirs = new Float32Array(fwParticlesPerShell * 3);
    for (let p = 0; p < fwParticlesPerShell; p++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const spd = 12 + rand() * 14;
      dirs[p * 3] = Math.sin(phi) * Math.cos(theta) * spd;
      dirs[p * 3 + 1] = Math.cos(phi) * spd;
      dirs[p * 3 + 2] = Math.sin(phi) * Math.sin(theta) * spd;
    }
    shells.push({
      cx: (s - 2) * 26,
      cy: 34 + (s % 3) * 14,
      cz: -72 - s * 14,
      age: s * 0.48,
      duration: 2.5,
      color: fwPalette[s % fwPalette.length].clone(),
      dirs,
    });
  }

  // Outer Horizon Ring Silhouettes (well outside 230m boundary)
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0x0d121d,
    roughness: 0.85,
    metalness: 0.2,
  });
  extraMaterials.push(outerRingMat);
  const outerCount = 60;
  const outerInstanced = new THREE.InstancedMesh(unitBox, outerRingMat, outerCount);
  for (let i = 0; i < outerCount; i++) {
    const angle = (i / outerCount) * Math.PI * 2 + rand() * 0.08;
    const radius = 275 + rand() * 85;
    const h = 48 + rand() * 92;
    const w = 20 + rand() * 22;
    const d = 20 + rand() * 22;
    dummy.position.set(Math.cos(angle) * radius, h / 2, Math.sin(angle) * radius);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    outerInstanced.setMatrixAt(i, dummy.matrix);
  }
  outerInstanced.instanceMatrix.needsUpdate = true;
  outerInstanced.computeBoundingSphere();
  group.add(outerInstanced);

  // Ambient Traffic Light Trails centered cleanly across the massive 32m avenues (±32, ±96, ±160)
  const trafficGeo = new THREE.BoxGeometry(0.95, 0.46, 2.7);
  geometries.push(trafficGeo);
  const trafficMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  extraMaterials.push(trafficMat);
  const trafficCount = 64;
  const trafficMesh = new THREE.InstancedMesh(trafficGeo, trafficMat, trafficCount);
  trafficMesh.frustumCulled = false;

  const cars: TrafficCar[] = [];
  const laneOptions = [-32, 32, -96, 96, -160, 160];
  const laneOffsets = [-9.5, -3.5, 3.5, 9.5];
  const colorHead = new THREE.Color(0xfef3c7);
  const colorTail = new THREE.Color(0xef4444);

  for (let i = 0; i < trafficCount; i++) {
    const axis = i % 2 === 0 ? 'z' : 'x';
    const laneIdx = i % 4;
    const laneCoord = laneOptions[i % laneOptions.length] + laneOffsets[laneIdx];
    const dir = laneIdx < 2 ? 1 : -1;
    cars.push({
      axis,
      laneCoord,
      pos: -230 + rand() * 460,
      dir,
      speed: 14 + rand() * 16,
    });
    trafficMesh.setColorAt(i, dir === 1 ? colorHead : colorTail);
  }
  if (trafficMesh.instanceColor) trafficMesh.instanceColor.needsUpdate = true;
  group.add(trafficMesh);

  const findNearestPedestrian = (pos: Vec3, maxDist = 5.4): NearestPedestrianInfo | null => {
    if (pos.y > 4.5) return null;
    let best: PedestrianAgent | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < pedAgents.length; i++) {
      const a = pedAgents[i];
      const d = Math.hypot(a.x - pos.x, a.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best
      ? { id: best.id, name: best.name, x: best.x, y: best.groundY, z: best.z }
      : null;
  };

  const triggerPedestrianChat = (id: number, playerPos: Vec3, tod: TimeOfDay) => {
    const agent = pedAgents.find((p) => p.id === id);
    if (!agent) return null;
    agent.waveTimer = 3.8;
    agent.talkYaw = Math.atan2(playerPos.x - agent.x, playerPos.z - agent.z);

    const linesByTod: Record<TimeOfDay, Array<{ spidey: string; citizen: string }>> = {
      christmas: [
        {
          spidey: 'Happy Holidays! Stay warm out there and watch the rooftops!',
          citizen: 'Merry Christmas, Spider-Man! Thanks for protecting the plaza!',
        },
        {
          spidey: 'Hey! Love the tree lights—just clearing out Krampus trouble!',
          citizen: 'You are the best gift New York could ask for!',
        },
      ],
      newyear: [
        {
          spidey: 'Happy New Year! Keep clear of the green illusionist sparks!',
          citizen: 'Whoa, Spider-Man! Best midnight celebration ever!',
        },
        {
          spidey: 'Ring in the New Year safe—I have got the skyline covered!',
          citizen: 'We are cheering for you up there, Spidey!',
        },
      ],
      day: [
        {
          spidey: 'Afternoon! Heads up—heavy armored traffic above!',
          citizen: 'Go get that Rhino mech, Spider-Man! We believe in you!',
        },
        {
          spidey: 'Doing alright down here? Just swinging through the avenues!',
          citizen: 'Always safer when you are on patrol!',
        },
      ],
      evening: [
        {
          spidey: 'Careful around the streetlamps—high-voltage storm ahead!',
          citizen: 'Stay safe out there, Spider-Man! Watch the lightning!',
        },
        {
          spidey: 'Hey neighbor! Sunset patrol checking in!',
          citizen: 'Thanks for keeping our block safe tonight!',
        },
      ],
      night: [
        {
          spidey: 'Late night walk? Stick near the lights while I clear the drones!',
          citizen: 'You saved my commute again, Spider-Man!',
        },
        {
          spidey: 'Friendly neighborhood check-in! Everything okay on this block?',
          citizen: 'All clear down here, Spidey! Go get that Gunship!',
        },
      ],
    };
    const pool = linesByTod[tod] ?? linesByTod.night;
    const pick = pool[id % pool.length];
    return {
      speaker: 'Spider-Man',
      text: pick.spidey,
      replySpeaker: agent.name,
      replyText: pick.citizen,
      citizenPos: { x: agent.x, y: agent.groundY, z: agent.z },
    };
  };

  let currentHoliday: TimeOfDay = 'christmas';

  const setHolidayMode = (tod: TimeOfDay) => {
    currentHoliday = tod;
    const isHoliday = tod === 'christmas' || tod === 'newyear';
    holidayGroup.visible = isHoliday;
    snowPoints.visible = isHoliday;
    fwPoints.visible = tod === 'newyear';
    materials.lampGlowMat.emissiveIntensity = tod === 'day' ? 0.25 : tod === 'christmas' ? 2.8 : 2.3;
  };
  setHolidayMode('christmas');

  const updateAmbient = (elapsed: number, dt: number) => {
    const pulse = 0.65 + 0.35 * Math.sin(elapsed * 2.8);
    materials.beaconMat.emissiveIntensity = 1.4 + pulse * 1.8;

    // 1. Traffic trails
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      car.pos += car.dir * car.speed * dt;
      if (car.pos > 235) car.pos = -235;
      if (car.pos < -235) car.pos = 235;

      if (car.axis === 'z') {
        dummy.position.set(car.laneCoord, 0.5, car.pos);
        dummy.rotation.set(0, 0, 0);
      } else {
        dummy.position.set(car.pos, 0.5, car.laneCoord);
        dummy.rotation.set(0, Math.PI / 2, 0);
      }
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trafficMesh.setMatrixAt(i, dummy.matrix);
    }
    trafficMesh.instanceMatrix.needsUpdate = true;

    // 2. Human-Sized Pedestrians walking sidewalk loops (or waving when talking to Spider-Man)
    for (let i = 0; i < pedAgents.length; i++) {
      const a = pedAgents[i];
      if (a.waveTimer > 0) {
        a.waveTimer = Math.max(0, a.waveTimer - dt);
      } else {
        a.progress += a.dir * a.speed * dt;
        if (a.progress > a.halfLoop) {
          a.progress = -a.halfLoop;
          a.side = ((a.side + (a.dir === 1 ? 1 : 3)) % 4) as 0 | 1 | 2 | 3;
        } else if (a.progress < -a.halfLoop) {
          a.progress = a.halfLoop;
          a.side = ((a.side + (a.dir === 1 ? 1 : 3)) % 4) as 0 | 1 | 2 | 3;
        }
      }

      let px = a.cx;
      let pz = a.cz;
      let yaw = 0;
      if (a.side === 0) {
        px = a.cx + a.progress;
        pz = a.cz + a.halfLoop;
        yaw = a.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else if (a.side === 1) {
        px = a.cx + a.halfLoop;
        pz = a.cz - a.progress;
        yaw = a.dir === 1 ? Math.PI : 0;
      } else if (a.side === 2) {
        px = a.cx - a.progress;
        pz = a.cz - a.halfLoop;
        yaw = a.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        px = a.cx - a.halfLoop;
        pz = a.cz + a.progress;
        yaw = a.dir === 1 ? 0 : Math.PI;
      }

      if (a.waveTimer > 0) {
        yaw = a.talkYaw;
      }
      a.x = px;
      a.z = pz;
      a.yaw = yaw;

      const s = a.scale;
      const talking = a.waveTimer > 0;
      const walkSwing = talking ? 0 : Math.sin(elapsed * a.speed * 4.5 + a.phase) * 0.45;
      const bob = talking ? Math.abs(Math.sin(elapsed * 5.0)) * 0.03 : Math.abs(Math.cos(elapsed * a.speed * 4.5 + a.phase)) * 0.035;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const baseY = a.groundY + bob;

      // Head
      dummy.position.set(px, baseY + 1.56 * s, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pedHeads.setMatrixAt(i, dummy.matrix);

      // Torso
      dummy.position.set(px, baseY + 1.12 * s, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pedTorsos.setMatrixAt(i, dummy.matrix);

      // Left Leg
      dummy.position.set(px - cosY * 0.1 * s, baseY + 0.42 * s, pz + sinY * 0.1 * s);
      dummy.rotation.set(walkSwing, yaw, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pedLeftLegs.setMatrixAt(i, dummy.matrix);

      // Right Leg
      dummy.position.set(px + cosY * 0.1 * s, baseY + 0.42 * s, pz - sinY * 0.1 * s);
      dummy.rotation.set(-walkSwing, yaw, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pedRightLegs.setMatrixAt(i, dummy.matrix);

      // Left & Right Arms (wave high when chatting with Spider-Man!)
      const leftArmRotX = talking ? 2.5 + Math.sin(elapsed * 9) * 0.35 : -walkSwing * 0.85;
      const rightArmRotX = talking ? 0.25 : walkSwing * 0.85;
      dummy.position.set(px - cosY * 0.225 * s, baseY + (talking ? 1.32 : 1.12) * s, pz + sinY * 0.225 * s);
      dummy.rotation.set(leftArmRotX, yaw, talking ? -0.25 : 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pedArms.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(px + cosY * 0.225 * s, baseY + 1.12 * s, pz - sinY * 0.225 * s);
      dummy.rotation.set(rightArmRotX, yaw, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pedArms.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    pedHeads.instanceMatrix.needsUpdate = true;
    pedTorsos.instanceMatrix.needsUpdate = true;
    pedLeftLegs.instanceMatrix.needsUpdate = true;
    pedRightLegs.instanceMatrix.needsUpdate = true;
    pedArms.instanceMatrix.needsUpdate = true;

    // 3. Snowflakes
    if (snowPoints.visible) {
      const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let sy = snowPos[i * 3 + 1] - snowVel[i] * dt;
        let sx = snowPos[i * 3] + Math.sin(elapsed * 0.8 + i) * 1.4 * dt;
        if (sy < 0.3) {
          sy = 84 + (i % 12);
          sx = ((i * 73) % 360) - 180;
        }
        snowPos[i * 3] = sx;
        snowPos[i * 3 + 1] = sy;
      }
      posAttr.needsUpdate = true;
    }

    // 4. New Year Fireworks
    if (currentHoliday === 'newyear' && fwPoints.visible) {
      const posAttr = fwGeo.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = fwGeo.getAttribute('color') as THREE.BufferAttribute;
      for (let s = 0; s < fwShells; s++) {
        const sh = shells[s];
        sh.age += dt;
        if (sh.age >= sh.duration) {
          sh.age = 0;
          sh.cx = (Math.sin(elapsed * 2.7 + s * 1.9) * 0.5) * 110;
          sh.cy = 34 + ((s * 13 + elapsed * 11) % 30);
          sh.cz = -72 - ((s * 23 + elapsed * 17) % 75);
          sh.color.copy(fwPalette[(Math.floor(elapsed * 2) + s) % fwPalette.length]);
        }
        const t = sh.age;
        const fade = Math.max(0, 1 - t / sh.duration);
        const drag = 1 - Math.min(0.75, t * 0.35);
        for (let p = 0; p < fwParticlesPerShell; p++) {
          const idx3 = (s * fwParticlesPerShell + p) * 3;
          fwPos[idx3] = sh.cx + sh.dirs[p * 3] * t * drag;
          fwPos[idx3 + 1] = sh.cy + sh.dirs[p * 3 + 1] * t * drag - 4.2 * t * t;
          fwPos[idx3 + 2] = sh.cz + sh.dirs[p * 3 + 2] * t * drag;
          fwCol[idx3] = sh.color.r * fade;
          fwCol[idx3 + 1] = sh.color.g * fade;
          fwCol[idx3 + 2] = sh.color.b * fade;
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  };

  return {
    group,
    buildings,
    anchors,
    colliderMeshes,
    beaconMeshes,
    setHolidayMode,
    findNearestPedestrian,
    triggerPedestrianChat,
    updateAmbient,
    dispose: () => {
      softPointTex.dispose();
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
    },
  };
}
