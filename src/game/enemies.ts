import * as THREE from 'three';
import { getEnemyDisplayLabel, getEnemyMaxHp, getEnemyScoreValue, normalizeVec } from './physics';
import type { BuildingBox, EnemyKind, TimeOfDay, Vec3 } from './types';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  label: string;
  mesh: THREE.Group;
  bodyParts: THREE.Mesh[];
  rotorOrShield: THREE.Object3D;
  telegraphLine: THREE.Line;
  telegraphRing: THREE.Mesh;
  pos: Vec3;
  vel: Vec3;
  hp: number;
  maxHp: number;
  radius: number;
  state: 'patrol' | 'telegraph' | 'attack' | 'stunned' | 'ko';
  stateTimer: number;
  attackCooldown: number;
  hitFlashTimer: number;
  koTimer: number;
  orbitSign: number;
  anchorRoofY: number;
  chargeDir: Vec3;
  hasToken: boolean;
}

export interface EnemyProjectile {
  active: boolean;
  mesh: THREE.Mesh;
  pos: Vec3;
  vel: Vec3;
  life: number;
  damage: number;
}

export interface PlayerWebShot {
  active: boolean;
  mesh: THREE.Mesh;
  pos: Vec3;
  vel: Vec3;
  life: number;
}

export class EnemyManager {
  public readonly group = new THREE.Group();
  public enemies: EnemyEntity[] = [];
  public enemyShots: EnemyProjectile[] = [];
  public playerShots: PlayerWebShot[] = [];

  private nextId = 1;
  private readonly maxConcurrentAttackers = 3;

  // Shared geometries & materials
  private readonly hullGeo = new THREE.OctahedronGeometry(0.9, 1);
  private readonly wingGeo = new THREE.BoxGeometry(2.3, 0.16, 0.55);
  private readonly eyeGeo = new THREE.SphereGeometry(0.24, 10, 10);
  private readonly rotorGeo = new THREE.TorusGeometry(0.46, 0.07, 6, 16);
  private readonly wedgeGeo = new THREE.ConeGeometry(0.95, 2.2, 6);
  private readonly turretBaseGeo = new THREE.CylinderGeometry(1.1, 1.35, 1.4, 8);
  private readonly shieldArcGeo = new THREE.BoxGeometry(1.4, 1.5, 0.22);
  private readonly gunshipHullGeo = new THREE.BoxGeometry(4.2, 1.5, 6.2);
  private readonly torsoGeo = new THREE.BoxGeometry(1.15, 1.45, 0.72);
  private readonly limbGeo = new THREE.BoxGeometry(0.38, 1.15, 0.38);
  private readonly domeGeo = new THREE.SphereGeometry(0.75, 16, 14);
  private readonly hornGeo = new THREE.ConeGeometry(0.24, 1.15, 8);
  private readonly capeGeo = new THREE.BoxGeometry(1.8, 2.2, 0.14);
  private readonly shotGeo = new THREE.SphereGeometry(0.28, 8, 8);
  private readonly webShotGeo = new THREE.SphereGeometry(0.24, 8, 8);
  private readonly ringGeo = new THREE.RingGeometry(1.1, 1.45, 24);

  private readonly darkArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.78,
  });
  private readonly accentOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.2,
    roughness: 0.25,
  });
  private readonly accentRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  private readonly accentCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  private readonly accentGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 1.1,
    roughness: 0.24,
    metalness: 0.75,
  });
  private readonly accentEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  private readonly glassDomeMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    emissive: 0x10b981,
    emissiveIntensity: 1.25,
    transparent: true,
    opacity: 0.84,
    roughness: 0.08,
    metalness: 0.25,
  });
  private readonly shieldMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.68,
    roughness: 0.2,
  });
  private readonly enemyShotMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  private readonly webShotMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  private readonly telegraphLineMat = new THREE.LineBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.9,
  });
  private readonly telegraphRingMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });

  private readonly _rayOrigin = new THREE.Vector3();

  constructor() {
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(this.shotGeo, this.enemyShotMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.enemyShots.push({
        active: false,
        mesh,
        pos: { x: 0, y: 0, z: 0 },
        vel: { x: 0, y: 0, z: 0 },
        life: 0,
        damage: 14,
      });
    }

    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(this.webShotGeo, this.webShotMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.playerShots.push({
        active: false,
        mesh,
        pos: { x: 0, y: 0, z: 0 },
        vel: { x: 0, y: 0, z: 0 },
        life: 0,
      });
    }
  }

  public clearAll(): void {
    for (const e of this.enemies) {
      this.group.remove(e.mesh);
      this.group.remove(e.telegraphLine);
      this.group.remove(e.telegraphRing);
      e.telegraphLine.geometry.dispose();
      for (const p of e.bodyParts) {
        (p.material as THREE.Material).dispose();
      }
    }
    this.enemies = [];
    for (const s of this.enemyShots) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const s of this.playerShots) {
      s.active = false;
      s.mesh.visible = false;
    }
  }

  private makeArmorMat(
    colorHex: number,
    roughness = 0.36,
    metalness = 0.68,
    emissiveHex = 0x000000,
    emissiveIntensity = 0,
  ): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness,
      metalness,
      emissive: emissiveHex,
      emissiveIntensity,
    });
    mat.userData.baseEmissiveHex = emissiveHex;
    mat.userData.baseEmissiveIntensity = emissiveIntensity;
    return mat;
  }

  private buildEnemyModel(
    kind: EnemyKind,
    theme: TimeOfDay,
  ): {
    mesh: THREE.Group;
    bodyParts: THREE.Mesh[];
    rotorOrShield: THREE.Object3D;
    label: string;
    radius: number;
  } {
    const mesh = new THREE.Group();
    const bodyParts: THREE.Mesh[] = [];
    const rotorOrShield = new THREE.Group();
    mesh.add(rotorOrShield);
    const label = getEnemyDisplayLabel(kind, theme);

    // ------------------------------------------------------------------
    // NIGHT: Classic Tactical Drone & Apex Gunship Fleet
    // ------------------------------------------------------------------
    if (theme === 'night') {
      const armorMat = this.makeArmorMat(0x1e293b, 0.34, 0.78);
      if (kind === 'interceptor') {
        const hull = new THREE.Mesh(this.hullGeo, armorMat);
        hull.scale.set(1.0, 0.65, 1.35);
        mesh.add(hull);
        bodyParts.push(hull);

        const wing = new THREE.Mesh(this.wingGeo, armorMat);
        mesh.add(wing);
        bodyParts.push(wing);

        const eye = new THREE.Mesh(this.eyeGeo, this.accentRedMat);
        eye.position.set(0, 0, -0.95);
        mesh.add(eye);

        const rL = new THREE.Mesh(this.rotorGeo, this.accentOrangeMat);
        rL.rotation.x = Math.PI / 2;
        rL.position.set(-1.15, 0.16, 0);
        rotorOrShield.add(rL);

        const rR = new THREE.Mesh(this.rotorGeo, this.accentOrangeMat);
        rR.rotation.x = Math.PI / 2;
        rR.position.set(1.15, 0.16, 0);
        rotorOrShield.add(rR);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.5 };
      }

      if (kind === 'charger') {
        const wedge = new THREE.Mesh(this.wedgeGeo, armorMat);
        wedge.rotation.x = -Math.PI / 2;
        mesh.add(wedge);
        bodyParts.push(wedge);

        const finL = new THREE.Mesh(this.wingGeo, armorMat);
        finL.scale.set(0.65, 1, 1);
        finL.rotation.z = 0.45;
        finL.position.set(-0.7, 0.2, 0.35);
        mesh.add(finL);
        bodyParts.push(finL);

        const finR = new THREE.Mesh(this.wingGeo, armorMat);
        finR.scale.set(0.65, 1, 1);
        finR.rotation.z = -0.45;
        finR.position.set(0.7, 0.2, 0.35);
        mesh.add(finR);
        bodyParts.push(finR);

        const noseCore = new THREE.Mesh(this.eyeGeo, this.accentOrangeMat);
        noseCore.scale.setScalar(1.35);
        noseCore.position.set(0, 0, -1.05);
        mesh.add(noseCore);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.6 };
      }

      if (kind === 'enforcer') {
        const base = new THREE.Mesh(this.turretBaseGeo, armorMat);
        base.position.y = 0.7;
        mesh.add(base);
        bodyParts.push(base);

        const head = new THREE.Mesh(this.hullGeo, armorMat);
        head.position.y = 1.75;
        head.scale.set(1.15, 0.85, 1.15);
        mesh.add(head);
        bodyParts.push(head);

        const eye = new THREE.Mesh(this.eyeGeo, this.accentRedMat);
        eye.scale.setScalar(1.5);
        eye.position.set(0, 1.75, -0.92);
        mesh.add(eye);

        for (let i = 0; i < 2; i++) {
          const s = new THREE.Mesh(this.shieldArcGeo, this.shieldMat);
          s.position.set(i === 0 ? -1.45 : 1.45, 1.4, 0);
          s.rotation.y = Math.PI / 2;
          rotorOrShield.add(s);
        }
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.9 };
      }

      const hull = new THREE.Mesh(this.gunshipHullGeo, armorMat);
      mesh.add(hull);
      bodyParts.push(hull);

      const wing = new THREE.Mesh(this.wingGeo, armorMat);
      wing.scale.set(4.0, 1.6, 2.2);
      mesh.add(wing);
      bodyParts.push(wing);

      const bridge = new THREE.Mesh(this.hullGeo, armorMat);
      bridge.scale.set(1.8, 1.1, 2.2);
      bridge.position.set(0, 1.1, -1.0);
      mesh.add(bridge);
      bodyParts.push(bridge);

      const core = new THREE.Mesh(this.eyeGeo, this.accentRedMat);
      core.scale.setScalar(2.6);
      core.position.set(0, 0.2, -3.15);
      mesh.add(core);

      const rL = new THREE.Mesh(this.rotorGeo, this.accentOrangeMat);
      rL.rotation.x = Math.PI / 2;
      rL.scale.setScalar(3.0);
      rL.position.set(-4.2, 0.35, 0);
      rotorOrShield.add(rL);

      const rR = new THREE.Mesh(this.rotorGeo, this.accentOrangeMat);
      rR.rotation.x = Math.PI / 2;
      rR.scale.setScalar(3.0);
      rR.position.set(4.2, 0.35, 0);
      rotorOrShield.add(rR);
      return { mesh, bodyParts, rotorOrShield, label, radius: 4.2 };
    }

    // ------------------------------------------------------------------
    // DAY: Rhino Exo-Titan & Sky-Glider Syndicate (Zero Drones!)
    // ------------------------------------------------------------------
    if (theme === 'day') {
      if (kind === 'interceptor') {
        // Sky-Glider Raider: bat-winged glider board + emerald/purple hooded flyer
        const gliderMat = this.makeArmorMat(0x581c87, 0.32, 0.72);
        const suitMat = this.makeArmorMat(0x15803d, 0.45, 0.35);

        const board = new THREE.Mesh(this.wingGeo, gliderMat);
        board.scale.set(1.15, 1.2, 1.5);
        board.position.y = -0.55;
        mesh.add(board);
        bodyParts.push(board);

        const torso = new THREE.Mesh(this.torsoGeo, suitMat);
        torso.scale.set(0.75, 0.75, 0.75);
        torso.position.y = 0.25;
        mesh.add(torso);
        bodyParts.push(torso);

        const head = new THREE.Mesh(this.domeGeo, gliderMat);
        head.scale.setScalar(0.45);
        head.position.set(0, 1.0, -0.08);
        mesh.add(head);
        bodyParts.push(head);

        const goggle = new THREE.Mesh(this.eyeGeo, this.accentGoldMat);
        goggle.scale.set(1.1, 0.55, 0.8);
        goggle.position.set(0, 1.02, -0.38);
        mesh.add(goggle);

        const jetL = new THREE.Mesh(this.rotorGeo, this.accentOrangeMat);
        jetL.scale.setScalar(0.7);
        jetL.position.set(-0.7, -0.55, 0.45);
        rotorOrShield.add(jetL);
        const jetR = new THREE.Mesh(this.rotorGeo, this.accentOrangeMat);
        jetR.scale.setScalar(0.7);
        jetR.position.set(0.7, -0.55, 0.45);
        rotorOrShield.add(jetR);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.6 };
      }

      if (kind === 'charger') {
        // Rhino Shock-Bruiser: charging horned steel armored rammer
        const rhinoMat = this.makeArmorMat(0x475569, 0.35, 0.82);
        const chest = new THREE.Mesh(this.torsoGeo, rhinoMat);
        chest.scale.set(1.35, 1.05, 1.55);
        mesh.add(chest);
        bodyParts.push(chest);

        const hornL = new THREE.Mesh(this.hornGeo, this.accentOrangeMat);
        hornL.rotation.x = -Math.PI / 2;
        hornL.position.set(-0.45, 0.25, -1.15);
        mesh.add(hornL);
        const hornR = new THREE.Mesh(this.hornGeo, this.accentOrangeMat);
        hornR.rotation.x = -Math.PI / 2;
        hornR.position.set(0.45, 0.25, -1.15);
        mesh.add(hornR);

        const visor = new THREE.Mesh(this.eyeGeo, this.accentRedMat);
        visor.scale.set(1.4, 0.65, 0.8);
        visor.position.set(0, 0.35, -0.68);
        mesh.add(visor);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.75 };
      }

      if (kind === 'enforcer') {
        // Armored Enforcer: Heavy mech trooper standing on rooftop
        const plateMat = this.makeArmorMat(0x334155, 0.3, 0.85);
        const trimMat = this.makeArmorMat(0xb91c1c, 0.35, 0.6);

        const torso = new THREE.Mesh(this.torsoGeo, plateMat);
        torso.position.y = 1.45;
        torso.scale.set(1.25, 1.15, 1.15);
        mesh.add(torso);
        bodyParts.push(torso);

        const legL = new THREE.Mesh(this.limbGeo, plateMat);
        legL.position.set(-0.38, 0.55, 0);
        mesh.add(legL);
        bodyParts.push(legL);
        const legR = new THREE.Mesh(this.limbGeo, plateMat);
        legR.position.set(0.38, 0.55, 0);
        mesh.add(legR);
        bodyParts.push(legR);

        const helm = new THREE.Mesh(this.domeGeo, trimMat);
        helm.scale.setScalar(0.55);
        helm.position.y = 2.45;
        mesh.add(helm);
        bodyParts.push(helm);

        const visor = new THREE.Mesh(this.eyeGeo, this.accentOrangeMat);
        visor.scale.set(1.3, 0.55, 0.8);
        visor.position.set(0, 2.45, -0.38);
        mesh.add(visor);

        for (let i = 0; i < 2; i++) {
          const s = new THREE.Mesh(this.shieldArcGeo, this.accentOrangeMat);
          s.position.set(i === 0 ? -1.45 : 1.45, 1.5, 0);
          s.rotation.y = Math.PI / 2;
          rotorOrShield.add(s);
        }
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.95 };
      }

      // BOSS: Rhino Exo-Titan (Towering Horned Armored Mech Suit)
      const rhinoSteel = this.makeArmorMat(0x334155, 0.3, 0.88);
      const rhinoCrimson = this.makeArmorMat(0x991b1b, 0.35, 0.65);

      const torso = new THREE.Mesh(this.torsoGeo, rhinoSteel);
      torso.scale.set(3.2, 2.5, 2.8);
      mesh.add(torso);
      bodyParts.push(torso);

      const pauldronL = new THREE.Mesh(this.domeGeo, rhinoCrimson);
      pauldronL.scale.set(1.65, 1.35, 1.55);
      pauldronL.position.set(-2.3, 1.3, 0);
      mesh.add(pauldronL);
      bodyParts.push(pauldronL);

      const pauldronR = new THREE.Mesh(this.domeGeo, rhinoCrimson);
      pauldronR.scale.set(1.65, 1.35, 1.55);
      pauldronR.position.set(2.3, 1.3, 0);
      mesh.add(pauldronR);
      bodyParts.push(pauldronR);

      const armL = new THREE.Mesh(this.limbGeo, rhinoSteel);
      armL.scale.set(2.2, 2.2, 2.2);
      armL.position.set(-2.55, -0.45, -0.35);
      mesh.add(armL);
      bodyParts.push(armL);

      const armR = new THREE.Mesh(this.limbGeo, rhinoSteel);
      armR.scale.set(2.2, 2.2, 2.2);
      armR.position.set(2.55, -0.45, -0.35);
      mesh.add(armR);
      bodyParts.push(armR);

      const head = new THREE.Mesh(this.domeGeo, rhinoSteel);
      head.scale.set(1.35, 1.2, 1.55);
      head.position.set(0, 2.2, -0.55);
      mesh.add(head);
      bodyParts.push(head);

      // Iconic Massive Twin Rhino Horns
      const mainHorn = new THREE.Mesh(this.hornGeo, this.accentGoldMat);
      mainHorn.scale.set(1.8, 2.3, 1.8);
      mainHorn.rotation.x = -Math.PI * 0.42;
      mainHorn.position.set(0, 2.55, -2.25);
      mesh.add(mainHorn);

      const rearHorn = new THREE.Mesh(this.hornGeo, this.accentGoldMat);
      rearHorn.scale.set(1.2, 1.5, 1.2);
      rearHorn.rotation.x = -Math.PI * 0.3;
      rearHorn.position.set(0, 3.05, -1.35);
      mesh.add(rearHorn);

      const chestCore = new THREE.Mesh(this.eyeGeo, this.accentRedMat);
      chestCore.scale.setScalar(2.4);
      chestCore.position.set(0, 0.35, -1.15);
      mesh.add(chestCore);

      const thrusterRing = new THREE.Mesh(this.rotorGeo, this.accentOrangeMat);
      thrusterRing.scale.setScalar(3.4);
      thrusterRing.position.set(0, 0.4, 1.35);
      rotorOrShield.add(thrusterRing);

      return { mesh, bodyParts, rotorOrShield, label, radius: 4.1 };
    }

    // ------------------------------------------------------------------
    // EVENING: Electro Storm-Lord & High-Voltage Phantoms (Zero Drones!)
    // ------------------------------------------------------------------
    if (theme === 'evening') {
      const boltMat = this.makeArmorMat(0x0f766e, 0.25, 0.55, 0x0ea5e9, 0.55);
      const maskGold = this.makeArmorMat(0xfacc15, 0.2, 0.75, 0xeab308, 0.9);

      if (kind === 'interceptor') {
        const body = new THREE.Mesh(this.torsoGeo, boltMat);
        body.scale.set(0.85, 0.95, 0.75);
        mesh.add(body);
        bodyParts.push(body);

        const head = new THREE.Mesh(this.domeGeo, maskGold);
        head.scale.setScalar(0.5);
        head.position.y = 1.05;
        mesh.add(head);
        bodyParts.push(head);

        const eye = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
        eye.scale.set(1.1, 0.6, 0.8);
        eye.position.set(0, 1.05, -0.35);
        mesh.add(eye);

        const arc = new THREE.Mesh(this.rotorGeo, this.accentCyanMat);
        arc.scale.setScalar(2.1);
        arc.rotation.x = Math.PI / 3;
        rotorOrShield.add(arc);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.55 };
      }

      if (kind === 'charger') {
        const body = new THREE.Mesh(this.torsoGeo, maskGold);
        body.rotation.x = -Math.PI / 3;
        body.scale.set(0.95, 1.25, 0.95);
        mesh.add(body);
        bodyParts.push(body);

        const surge = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
        surge.scale.setScalar(1.8);
        surge.position.set(0, 0.25, -0.95);
        mesh.add(surge);

        const halo = new THREE.Mesh(this.rotorGeo, this.accentCyanMat);
        halo.scale.setScalar(2.4);
        rotorOrShield.add(halo);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.65 };
      }

      if (kind === 'enforcer') {
        const tower = new THREE.Mesh(this.torsoGeo, boltMat);
        tower.scale.set(1.3, 1.4, 1.2);
        tower.position.y = 1.15;
        mesh.add(tower);
        bodyParts.push(tower);

        const crown = new THREE.Mesh(this.domeGeo, maskGold);
        crown.scale.setScalar(0.65);
        crown.position.y = 2.4;
        mesh.add(crown);
        bodyParts.push(crown);

        for (let i = 0; i < 3; i++) {
          const spike = new THREE.Mesh(this.hornGeo, this.accentGoldMat);
          spike.scale.setScalar(0.8);
          spike.position.set((i - 1) * 0.45, 2.95, 0);
          mesh.add(spike);
        }

        for (let i = 0; i < 2; i++) {
          const s = new THREE.Mesh(this.shieldArcGeo, this.accentCyanMat);
          s.position.set(i === 0 ? -1.55 : 1.55, 1.4, 0);
          s.rotation.y = Math.PI / 2;
          rotorOrShield.add(s);
        }
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.95 };
      }

      // BOSS: Electro Storm-Lord (Golden Lightning Star Mask + Cyan Arc Rings)
      const torso = new THREE.Mesh(this.torsoGeo, boltMat);
      torso.scale.set(2.4, 2.3, 2.0);
      mesh.add(torso);
      bodyParts.push(torso);

      const cape = new THREE.Mesh(this.capeGeo, maskGold);
      cape.scale.set(1.9, 1.7, 1.0);
      cape.position.set(0, -0.2, 0.9);
      cape.rotation.x = 0.25;
      mesh.add(cape);
      bodyParts.push(cape);

      const armL = new THREE.Mesh(this.limbGeo, boltMat);
      armL.scale.set(1.8, 2.0, 1.8);
      armL.position.set(-2.0, 0.3, -0.45);
      armL.rotation.z = 0.45;
      mesh.add(armL);
      bodyParts.push(armL);

      const armR = new THREE.Mesh(this.limbGeo, boltMat);
      armR.scale.set(1.8, 2.0, 1.8);
      armR.position.set(2.0, 0.3, -0.45);
      armR.rotation.z = -0.45;
      mesh.add(armR);
      bodyParts.push(armR);

      const head = new THREE.Mesh(this.domeGeo, maskGold);
      head.scale.setScalar(1.1);
      head.position.set(0, 2.25, -0.2);
      mesh.add(head);
      bodyParts.push(head);

      // Signature 5-point Star-Burst Mask Spikes
      for (let s = 0; s < 5; s++) {
        const ang = -Math.PI * 0.65 + (s / 4) * Math.PI * 1.3;
        const starSpike = new THREE.Mesh(this.hornGeo, this.accentGoldMat);
        starSpike.scale.set(1.1, 1.7, 1.1);
        starSpike.position.set(Math.sin(ang) * 1.35, 2.35 + Math.cos(ang) * 1.25, -0.25);
        starSpike.rotation.z = -ang;
        mesh.add(starSpike);
      }

      const eyeCore = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
      eyeCore.scale.set(2.0, 1.0, 1.4);
      eyeCore.position.set(0, 2.25, -0.95);
      mesh.add(eyeCore);

      const teslaA = new THREE.Mesh(this.rotorGeo, this.accentCyanMat);
      teslaA.scale.setScalar(6.2);
      teslaA.rotation.x = Math.PI / 3;
      rotorOrShield.add(teslaA);

      const teslaB = new THREE.Mesh(this.rotorGeo, this.accentGoldMat);
      teslaB.scale.setScalar(5.0);
      teslaB.rotation.x = -Math.PI / 3;
      rotorOrShield.add(teslaB);

      return { mesh, bodyParts, rotorOrShield, label, radius: 3.9 };
    }

    // ------------------------------------------------------------------
    // CHRISTMAS: Krampus Frost-Titan, Frost-Wing Imps & Ice Golems (Zero Drones!)
    // ------------------------------------------------------------------
    if (theme === 'christmas') {
      const krampusCrimson = this.makeArmorMat(0x7f1d1d, 0.45, 0.25);
      const iceCrystal = this.makeArmorMat(0xbae6fd, 0.14, 0.35, 0x0284c7, 0.65);

      if (kind === 'interceptor') {
        // Frost-Wing Imp
        const torso = new THREE.Mesh(this.torsoGeo, krampusCrimson);
        torso.scale.set(0.8, 0.85, 0.8);
        mesh.add(torso);
        bodyParts.push(torso);

        const wingL = new THREE.Mesh(this.wingGeo, iceCrystal);
        wingL.scale.set(0.85, 1.1, 1.4);
        wingL.rotation.z = 0.35;
        wingL.position.set(-1.1, 0.25, 0.2);
        mesh.add(wingL);
        bodyParts.push(wingL);

        const wingR = new THREE.Mesh(this.wingGeo, iceCrystal);
        wingR.scale.set(0.85, 1.1, 1.4);
        wingR.rotation.z = -0.35;
        wingR.position.set(1.1, 0.25, 0.2);
        mesh.add(wingR);
        bodyParts.push(wingR);

        const head = new THREE.Mesh(this.domeGeo, krampusCrimson);
        head.scale.setScalar(0.46);
        head.position.y = 0.95;
        mesh.add(head);
        bodyParts.push(head);

        const hL = new THREE.Mesh(this.hornGeo, this.accentCyanMat);
        hL.scale.setScalar(0.55);
        hL.position.set(-0.24, 1.42, 0);
        hL.rotation.z = 0.3;
        mesh.add(hL);
        const hR = new THREE.Mesh(this.hornGeo, this.accentCyanMat);
        hR.scale.setScalar(0.55);
        hR.position.set(0.24, 1.42, 0);
        hR.rotation.z = -0.3;
        mesh.add(hR);

        const eye = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
        eye.position.set(0, 0.95, -0.34);
        mesh.add(eye);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.6 };
      }

      if (kind === 'charger') {
        // Sleigh Rammer
        const hull = new THREE.Mesh(this.torsoGeo, krampusCrimson);
        hull.scale.set(1.25, 0.85, 1.75);
        mesh.add(hull);
        bodyParts.push(hull);

        const prow = new THREE.Mesh(this.wedgeGeo, iceCrystal);
        prow.rotation.x = -Math.PI / 2;
        prow.position.set(0, 0, -1.2);
        mesh.add(prow);
        bodyParts.push(prow);

        const eye = new THREE.Mesh(this.eyeGeo, this.accentGoldMat);
        eye.scale.setScalar(1.3);
        eye.position.set(0, 0.35, -0.9);
        mesh.add(eye);
        return { mesh, bodyParts, rotorOrShield, label, radius: 1.65 };
      }

      if (kind === 'enforcer') {
        // Ice Golem Guard
        const chest = new THREE.Mesh(this.torsoGeo, iceCrystal);
        chest.scale.set(1.45, 1.35, 1.35);
        chest.position.y = 1.35;
        mesh.add(chest);
        bodyParts.push(chest);

        const head = new THREE.Mesh(this.hullGeo, iceCrystal);
        head.scale.set(0.8, 0.9, 0.8);
        head.position.y = 2.65;
        mesh.add(head);
        bodyParts.push(head);

        const core = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
        core.scale.setScalar(1.65);
        core.position.set(0, 1.5, -0.6);
        mesh.add(core);

        for (let i = 0; i < 2; i++) {
          const s = new THREE.Mesh(this.shieldArcGeo, this.accentCyanMat);
          s.position.set(i === 0 ? -1.6 : 1.6, 1.45, 0);
          s.rotation.y = Math.PI / 2;
          rotorOrShield.add(s);
        }
        return { mesh, bodyParts, rotorOrShield, label, radius: 2.0 };
      }

      // BOSS: Krampus Frost-Titan (Towering Horned Crimson & Glacier Winter Beast)
      const furBody = this.makeArmorMat(0x450a0a, 0.65, 0.2);
      const cloakMat = this.makeArmorMat(0x991b1b, 0.55, 0.25);

      const torso = new THREE.Mesh(this.torsoGeo, furBody);
      torso.scale.set(2.9, 2.5, 2.4);
      mesh.add(torso);
      bodyParts.push(torso);

      const cape = new THREE.Mesh(this.capeGeo, cloakMat);
      cape.scale.set(2.1, 1.9, 1.0);
      cape.position.set(0, -0.25, 1.0);
      cape.rotation.x = 0.2;
      mesh.add(cape);
      bodyParts.push(cape);

      const shoulderL = new THREE.Mesh(this.hullGeo, iceCrystal);
      shoulderL.scale.set(1.45, 1.3, 1.45);
      shoulderL.position.set(-2.25, 1.2, 0);
      mesh.add(shoulderL);
      bodyParts.push(shoulderL);

      const shoulderR = new THREE.Mesh(this.hullGeo, iceCrystal);
      shoulderR.scale.set(1.45, 1.3, 1.45);
      shoulderR.position.set(2.25, 1.2, 0);
      mesh.add(shoulderR);
      bodyParts.push(shoulderR);

      const armL = new THREE.Mesh(this.limbGeo, furBody);
      armL.scale.set(2.0, 2.2, 2.0);
      armL.position.set(-2.4, -0.45, -0.35);
      mesh.add(armL);
      bodyParts.push(armL);

      const armR = new THREE.Mesh(this.limbGeo, furBody);
      armR.scale.set(2.0, 2.2, 2.0);
      armR.position.set(2.4, -0.45, -0.35);
      mesh.add(armR);
      bodyParts.push(armR);

      const head = new THREE.Mesh(this.domeGeo, furBody);
      head.scale.set(1.2, 1.2, 1.35);
      head.position.set(0, 2.25, -0.25);
      mesh.add(head);
      bodyParts.push(head);

      // Towering Curved Krampus Horns
      const hornL = new THREE.Mesh(this.hornGeo, this.accentGoldMat);
      hornL.scale.set(1.5, 2.6, 1.5);
      hornL.position.set(-0.95, 3.5, 0.1);
      hornL.rotation.z = 0.48;
      hornL.rotation.x = 0.25;
      mesh.add(hornL);

      const hornR = new THREE.Mesh(this.hornGeo, this.accentGoldMat);
      hornR.scale.set(1.5, 2.6, 1.5);
      hornR.position.set(0.95, 3.5, 0.1);
      hornR.rotation.z = -0.48;
      hornR.rotation.x = 0.25;
      mesh.add(hornR);

      const frostCore = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
      frostCore.scale.setScalar(2.4);
      frostCore.position.set(0, 0.4, -1.05);
      mesh.add(frostCore);

      const eyeGlow = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
      eyeGlow.scale.set(1.9, 0.85, 1.1);
      eyeGlow.position.set(0, 2.3, -1.1);
      mesh.add(eyeGlow);

      const blizzardRing = new THREE.Mesh(this.rotorGeo, this.accentCyanMat);
      blizzardRing.scale.setScalar(5.4);
      blizzardRing.position.set(0, -1.2, 0);
      blizzardRing.rotation.x = Math.PI / 2;
      rotorOrShield.add(blizzardRing);

      return { mesh, bodyParts, rotorOrShield, label, radius: 4.1 };
    }

    // ------------------------------------------------------------------
    // NEW YEAR: Mysterio Illusionist & Arcane Specters (Zero Drones!)
    // ------------------------------------------------------------------
    const robeMat = this.makeArmorMat(0x581c87, 0.4, 0.45);
    const emeraldArmor = this.makeArmorMat(0x065f46, 0.28, 0.72, 0x10b981, 0.35);

    if (kind === 'interceptor') {
      // Pyro-Specter
      const cloak = new THREE.Mesh(this.torsoGeo, robeMat);
      cloak.scale.set(0.85, 1.15, 0.7);
      mesh.add(cloak);
      bodyParts.push(cloak);

      const orbHead = new THREE.Mesh(this.domeGeo, this.glassDomeMat);
      orbHead.scale.setScalar(0.55);
      orbHead.position.y = 1.1;
      mesh.add(orbHead);

      const halo = new THREE.Mesh(this.rotorGeo, this.accentEmeraldMat);
      halo.scale.setScalar(2.2);
      halo.rotation.x = Math.PI / 3;
      rotorOrShield.add(halo);
      return { mesh, bodyParts, rotorOrShield, label, radius: 1.55 };
    }

    if (kind === 'charger') {
      // Prism Trickster
      const prism = new THREE.Mesh(this.hullGeo, emeraldArmor);
      prism.scale.set(1.0, 1.35, 1.4);
      mesh.add(prism);
      bodyParts.push(prism);

      const core = new THREE.Mesh(this.eyeGeo, this.accentEmeraldMat);
      core.scale.setScalar(1.6);
      core.position.set(0, 0, -0.95);
      mesh.add(core);

      const ring = new THREE.Mesh(this.rotorGeo, this.accentGoldMat);
      ring.scale.setScalar(2.4);
      rotorOrShield.add(ring);
      return { mesh, bodyParts, rotorOrShield, label, radius: 1.65 };
    }

    if (kind === 'enforcer') {
      // Mirage Guardian
      const body = new THREE.Mesh(this.torsoGeo, emeraldArmor);
      body.scale.set(1.3, 1.5, 1.15);
      body.position.y = 1.25;
      mesh.add(body);
      bodyParts.push(body);

      const helm = new THREE.Mesh(this.domeGeo, this.glassDomeMat);
      helm.scale.setScalar(0.7);
      helm.position.y = 2.55;
      mesh.add(helm);

      for (let i = 0; i < 2; i++) {
        const s = new THREE.Mesh(this.shieldArcGeo, this.accentEmeraldMat);
        s.position.set(i === 0 ? -1.5 : 1.5, 1.45, 0);
        s.rotation.y = Math.PI / 2;
        rotorOrShield.add(s);
      }
      return { mesh, bodyParts, rotorOrShield, label, radius: 1.95 };
    }

    // BOSS: Mysterio Illusionist (Iconic Glowing Fishbowl Helmet + Purple Cape + Gold Armor)
    const torso = new THREE.Mesh(this.torsoGeo, emeraldArmor);
    torso.scale.set(2.3, 2.3, 1.9);
    mesh.add(torso);
    bodyParts.push(torso);

    const cape = new THREE.Mesh(this.capeGeo, robeMat);
    cape.scale.set(2.2, 2.0, 1.0);
    cape.position.set(0, -0.3, 0.95);
    cape.rotation.x = 0.22;
    mesh.add(cape);
    bodyParts.push(cape);

    const claspL = new THREE.Mesh(this.eyeGeo, this.accentGoldMat);
    claspL.scale.setScalar(1.8);
    claspL.position.set(-1.35, 1.45, -0.65);
    mesh.add(claspL);
    const claspR = new THREE.Mesh(this.eyeGeo, this.accentGoldMat);
    claspR.scale.setScalar(1.8);
    claspR.position.set(1.35, 1.45, -0.65);
    mesh.add(claspR);

    const armL = new THREE.Mesh(this.limbGeo, emeraldArmor);
    armL.scale.set(1.75, 2.0, 1.75);
    armL.position.set(-1.95, 0.2, -0.4);
    armL.rotation.z = 0.4;
    mesh.add(armL);
    bodyParts.push(armL);

    const armR = new THREE.Mesh(this.limbGeo, emeraldArmor);
    armR.scale.set(1.75, 2.0, 1.75);
    armR.position.set(1.95, 0.2, -0.4);
    armR.rotation.z = -0.4;
    mesh.add(armR);
    bodyParts.push(armR);

    // Iconic Glowing Green/Cyan Spherical Fishbowl Helmet
    const bowl = new THREE.Mesh(this.domeGeo, this.glassDomeMat);
    bowl.scale.setScalar(1.55);
    bowl.position.set(0, 2.45, -0.15);
    mesh.add(bowl);

    const innerMist = new THREE.Mesh(this.eyeGeo, this.accentCyanMat);
    innerMist.scale.setScalar(2.3);
    innerMist.position.set(0, 2.45, -0.15);
    mesh.add(innerMist);

    const ringA = new THREE.Mesh(this.rotorGeo, this.accentEmeraldMat);
    ringA.scale.setScalar(6.2);
    ringA.rotation.x = Math.PI / 3;
    rotorOrShield.add(ringA);

    const ringB = new THREE.Mesh(this.rotorGeo, this.accentGoldMat);
    ringB.scale.setScalar(5.0);
    ringB.rotation.x = -Math.PI / 3;
    rotorOrShield.add(ringB);

    return { mesh, bodyParts, rotorOrShield, label, radius: 3.9 };
  }

  public spawnWave(
    spawns: Array<{ kind: EnemyKind; count: number }>,
    buildings: BuildingBox[],
    playerPos: Vec3,
    theme: TimeOfDay = 'night',
  ): void {
    // Theme projectile & warning glow accents
    if (theme === 'evening' || theme === 'christmas') {
      this.enemyShotMat.color.setHex(0x38bdf8);
      this.telegraphRingMat.color.setHex(0x38bdf8);
      this.telegraphLineMat.color.setHex(0x7dd3fc);
    } else if (theme === 'newyear') {
      this.enemyShotMat.color.setHex(0x22c55e);
      this.telegraphRingMat.color.setHex(0x4ade80);
      this.telegraphLineMat.color.setHex(0x22c55e);
    } else {
      this.enemyShotMat.color.setHex(0xf97316);
      this.telegraphRingMat.color.setHex(0xf97316);
      this.telegraphLineMat.color.setHex(0xef4444);
    }

    const rooftops = buildings.filter(
      (b) => !b.isLandmark && b.id !== 'spawn_tower' && (b.minY ?? 0) === 0 && b.height >= 26,
    );

    for (const groupDef of spawns) {
      for (let i = 0; i < groupDef.count; i++) {
        const model = this.buildEnemyModel(groupDef.kind, theme);
        const angle = (this.nextId * 1.618 * Math.PI * 2) % (Math.PI * 2);
        const dist = groupDef.kind === 'gunship' ? 52 : 34 + (i % 3) * 14;

        let x = playerPos.x + Math.cos(angle) * dist;
        let z = playerPos.z + Math.sin(angle) * dist;
        let y = playerPos.y + 12 + (i % 3) * 5;
        let anchorRoofY = 0;

        if (groupDef.kind === 'enforcer' && rooftops.length > 0) {
          const candidateRoofs = rooftops.filter(
            (b) => Math.hypot(b.x - playerPos.x, b.z - playerPos.z) > 22 &&
                   Math.hypot(b.x, b.z) < 135,
          );
          const pick = candidateRoofs[(this.nextId + i) % Math.max(1, candidateRoofs.length)] || rooftops[0];
          x = pick.x;
          z = pick.z;
          y = pick.height;
          anchorRoofY = pick.height;
        } else {
          x = Math.max(-145, Math.min(145, x));
          z = Math.max(-145, Math.min(145, z));
          y = Math.max(24, Math.min(68, y));
        }

        model.mesh.position.set(x, y, z);
        this.group.add(model.mesh);

        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(x, y, z),
          new THREE.Vector3(playerPos.x, playerPos.y + 1, playerPos.z),
        ]);
        const telegraphLine = new THREE.Line(lineGeo, this.telegraphLineMat);
        telegraphLine.visible = false;
        this.group.add(telegraphLine);

        const telegraphRing = new THREE.Mesh(this.ringGeo, this.telegraphRingMat);
        telegraphRing.rotation.x = -Math.PI / 2;
        telegraphRing.visible = false;
        this.group.add(telegraphRing);

        const maxHp = getEnemyMaxHp(groupDef.kind);
        this.enemies.push({
          id: this.nextId++,
          kind: groupDef.kind,
          label: model.label,
          mesh: model.mesh,
          bodyParts: model.bodyParts,
          rotorOrShield: model.rotorOrShield,
          telegraphLine,
          telegraphRing,
          pos: { x, y, z },
          vel: { x: 0, y: 0, z: 0 },
          hp: maxHp,
          maxHp,
          radius: model.radius,
          state: 'patrol',
          stateTimer: 1.0 + Math.random() * 1.5,
          attackCooldown: 1.4 + Math.random() * 1.4,
          hitFlashTimer: 0,
          koTimer: 0,
          orbitSign: i % 2 === 0 ? 1 : -1,
          anchorRoofY,
          chargeDir: { x: 0, y: 0, z: -1 },
          hasToken: false,
        });
      }
    }
  }

  public firePlayerWebShot(origin: Vec3, dir: Vec3): boolean {
    const slot = this.playerShots.find((s) => !s.active);
    if (!slot) return false;
    const n = normalizeVec(dir);
    slot.active = true;
    slot.pos.x = origin.x;
    slot.pos.y = origin.y;
    slot.pos.z = origin.z;
    slot.vel.x = n.x * 92;
    slot.vel.y = n.y * 92;
    slot.vel.z = n.z * 92;
    slot.life = 1.1;
    slot.mesh.position.set(origin.x, origin.y, origin.z);
    slot.mesh.visible = true;
    return true;
  }

  private spawnEnemyShot(origin: Vec3, target: Vec3, speed: number, damage: number): void {
    const slot = this.enemyShots.find((s) => !s.active);
    if (!slot) return;
    const d = normalizeVec({
      x: target.x - origin.x,
      y: target.y - origin.y,
      z: target.z - origin.z,
    });
    slot.active = true;
    slot.pos.x = origin.x;
    slot.pos.y = origin.y;
    slot.pos.z = origin.z;
    slot.vel.x = d.x * speed;
    slot.vel.y = d.y * speed;
    slot.vel.z = d.z * speed;
    slot.life = 2.6;
    slot.damage = damage;
    slot.mesh.position.set(origin.x, origin.y, origin.z);
    slot.mesh.visible = true;
  }

  public damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    knockback: Vec3,
    stunDuration = 0.45,
  ): { killed: boolean; points: number } {
    if (enemy.state === 'ko') return { killed: false, points: 0 };
    enemy.hp -= amount;
    enemy.hitFlashTimer = 0.08;
    for (const part of enemy.bodyParts) {
      const m = part.material as THREE.MeshStandardMaterial;
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 1.6;
    }

    if (enemy.kind !== 'enforcer') {
      enemy.vel.x += knockback.x;
      enemy.vel.y += knockback.y;
      enemy.vel.z += knockback.z;
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.state = 'ko';
      enemy.koTimer = 0.38;
      enemy.hasToken = false;
      enemy.telegraphLine.visible = false;
      enemy.telegraphRing.visible = false;
      return { killed: true, points: getEnemyScoreValue(enemy.kind) };
    }

    if (enemy.state !== 'attack' && stunDuration > 0) {
      enemy.state = 'stunned';
      enemy.stateTimer = stunDuration;
      enemy.hasToken = false;
      enemy.telegraphLine.visible = false;
    }

    return { killed: false, points: 25 };
  }

  public findBestLockTarget(playerPos: Vec3, camForward: Vec3, maxDist = 62): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestScore = -Infinity;
    const fwd = normalizeVec(camForward);

    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const dx = e.pos.x - playerPos.x;
      const dy = e.pos.y + 1.0 - playerPos.y;
      const dz = e.pos.z - playerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > maxDist || dist < 2.2) continue;
      const dot = (dx / dist) * fwd.x + (dy / dist) * fwd.y + (dz / dist) * fwd.z;
      if (dot < 0.42) continue;
      const score = dot * 3.0 - dist / maxDist;
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  public update(
    dt: number,
    playerPos: Vec3,
    playerVel: Vec3,
    callbacks: {
      onEnemyTelegraph: (enemyPos: Vec3) => void;
      onPlayerHit: (damage: number, sourcePos: Vec3) => void;
      onEnemyShotHit: (enemy: EnemyEntity, hitPos: Vec3) => void;
      onEnemyExplode: (enemy: EnemyEntity) => void;
    },
  ): { spiderSenseActive: boolean; spiderSenseAngle: number } {
    let activeTokens = 0;
    for (const e of this.enemies) {
      if (e.hasToken && e.state !== 'ko') activeTokens++;
    }

    let spiderSenseActive = false;
    let spiderSenseAngle = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          for (const part of e.bodyParts) {
            const m = part.material as THREE.MeshStandardMaterial;
            m.emissive.setHex((m.userData.baseEmissiveHex as number) ?? 0x000000);
            m.emissiveIntensity = (m.userData.baseEmissiveIntensity as number) ?? 0;
          }
        }
      }

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.pos.x += e.vel.x * dt;
        e.pos.y += e.vel.y * dt;
        e.pos.z += e.vel.z * dt;
        e.vel.y -= 24 * dt;
        e.mesh.position.set(e.pos.x, e.pos.y, e.pos.z);
        e.mesh.rotation.x += dt * 9;
        e.mesh.rotation.z += dt * 7;
        const s = Math.max(0.05, e.koTimer / 0.38);
        e.mesh.scale.setScalar(s);

        if (e.koTimer <= 0) {
          callbacks.onEnemyExplode(e);
          this.group.remove(e.mesh);
          this.group.remove(e.telegraphLine);
          this.group.remove(e.telegraphRing);
          e.telegraphLine.geometry.dispose();
          for (const p of e.bodyParts) {
            (p.material as THREE.Material).dispose();
          }
          this.enemies.splice(i, 1);
        }
        continue;
      }

      e.rotorOrShield.rotation.y += dt * (e.kind === 'enforcer' ? 1.8 : 10);

      const dx = playerPos.x - e.pos.x;
      const dy = playerPos.y + 1.1 - e.pos.y;
      const dz = playerPos.z - e.pos.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const yawToPlayer = Math.atan2(-dx, -dz);

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        e.vel.x *= Math.exp(-6 * dt);
        e.vel.y *= Math.exp(-6 * dt);
        e.vel.z *= Math.exp(-6 * dt);
        e.pos.x += e.vel.x * dt;
        e.pos.y += e.vel.y * dt;
        e.pos.z += e.vel.z * dt;
        if (e.stateTimer <= 0) {
          e.state = 'patrol';
          e.attackCooldown = 0.9;
        }
      } else if (e.state === 'patrol') {
        e.attackCooldown -= dt;
        e.mesh.rotation.y = yawToPlayer;

        if (e.kind === 'interceptor') {
          const desiredDist = 24;
          const radialPush = (dist - desiredDist) * 1.4;
          const tx = -dz / dist;
          const tz = dx / dist;
          const targetVx = (dx / dist) * radialPush + tx * 13 * e.orbitSign;
          const targetVz = (dz / dist) * radialPush + tz * 13 * e.orbitSign;
          const targetVy = (playerPos.y + 9 - e.pos.y) * 1.6;
          e.vel.x += (targetVx - e.vel.x) * Math.min(1, dt * 4);
          e.vel.y += (targetVy - e.vel.y) * Math.min(1, dt * 4);
          e.vel.z += (targetVz - e.vel.z) * Math.min(1, dt * 4);
        } else if (e.kind === 'charger') {
          const approachSpeed = dist > 28 ? 17 : 8;
          e.vel.x += ((dx / dist) * approachSpeed - e.vel.x) * Math.min(1, dt * 4);
          e.vel.y += ((dy / dist) * approachSpeed - e.vel.y) * Math.min(1, dt * 4);
          e.vel.z += ((dz / dist) * approachSpeed - e.vel.z) * Math.min(1, dt * 4);
        } else if (e.kind === 'enforcer') {
          e.vel.x = 0;
          e.vel.y = 0;
          e.vel.z = 0;
          e.pos.y = e.anchorRoofY;
        } else if (e.kind === 'gunship') {
          const desiredDist = 36;
          const radialPush = (dist - desiredDist) * 0.9;
          const tx = -dz / dist;
          const tz = dx / dist;
          const targetVx = (dx / dist) * radialPush + tx * 11;
          const targetVz = (dz / dist) * radialPush + tz * 11;
          const targetVy = (Math.max(46, playerPos.y + 14) - e.pos.y) * 1.2;
          e.vel.x += (targetVx - e.vel.x) * Math.min(1, dt * 3);
          e.vel.y += (targetVy - e.vel.y) * Math.min(1, dt * 3);
          e.vel.z += (targetVz - e.vel.z) * Math.min(1, dt * 3);
        }

        e.pos.x += e.vel.x * dt;
        e.pos.y += e.vel.y * dt;
        e.pos.z += e.vel.z * dt;
        if (e.kind !== 'enforcer') {
          e.pos.y = Math.max(16, e.pos.y);
        }

        const maxEngage = e.kind === 'gunship' ? 85 : e.kind === 'enforcer' ? 68 : 54;
        if (e.attackCooldown <= 0 && dist < maxEngage && activeTokens < this.maxConcurrentAttackers) {
          e.hasToken = true;
          activeTokens++;
          e.state = 'telegraph';
          e.stateTimer = e.kind === 'charger' ? 0.55 : e.kind === 'enforcer' ? 0.65 : 0.55;
          e.chargeDir = normalizeVec({ x: dx, y: dy, z: dz });
          callbacks.onEnemyTelegraph(e.pos);
        }
      } else if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        e.mesh.rotation.y = yawToPlayer;

        spiderSenseActive = true;
        spiderSenseAngle = Math.atan2(e.pos.x - playerPos.x, e.pos.z - playerPos.z);

        if (e.kind === 'enforcer') {
          e.telegraphRing.visible = true;
          e.telegraphRing.position.set(playerPos.x, Math.max(0.2, playerPos.y + 0.15), playerPos.z);
          const pct = 1 - Math.max(0, e.stateTimer) / 0.65;
          e.telegraphRing.scale.setScalar(2.4 - pct * 1.4);
        } else {
          e.telegraphLine.visible = true;
          const posAttr = e.telegraphLine.geometry.attributes.position as THREE.BufferAttribute;
          posAttr.setXYZ(0, e.pos.x, e.pos.y + (e.kind === 'gunship' ? 0 : 0.1), e.pos.z);
          posAttr.setXYZ(1, playerPos.x, playerPos.y + 1.0, playerPos.z);
          posAttr.needsUpdate = true;
        }

        if (e.stateTimer <= 0) {
          e.telegraphLine.visible = false;
          e.telegraphRing.visible = false;
          e.state = 'attack';
          if (e.kind === 'charger') {
            e.stateTimer = 0.6;
            e.chargeDir = normalizeVec({
              x: playerPos.x + playerVel.x * 0.18 - e.pos.x,
              y: playerPos.y + 1.0 - e.pos.y,
              z: playerPos.z + playerVel.z * 0.18 - e.pos.z,
            });
          } else {
            const leadPos = {
              x: playerPos.x + playerVel.x * 0.22,
              y: playerPos.y + 1.0 + playerVel.y * 0.12,
              z: playerPos.z + playerVel.z * 0.22,
            };
            const fireOrigin = {
              x: e.pos.x,
              y: e.pos.y + (e.kind === 'enforcer' ? 1.8 : 0),
              z: e.pos.z,
            };
            if (e.kind === 'gunship') {
              this.spawnEnemyShot(fireOrigin, leadPos, 38, 16);
              this.spawnEnemyShot(
                { x: fireOrigin.x + 2, y: fireOrigin.y, z: fireOrigin.z },
                leadPos,
                36,
                14,
              );
            } else {
              this.spawnEnemyShot(fireOrigin, leadPos, 34, e.kind === 'enforcer' ? 18 : 12);
            }
            e.stateTimer = 0.25;
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.kind === 'charger') {
          const ramSpeed = 42;
          e.pos.x += e.chargeDir.x * ramSpeed * dt;
          e.pos.y += e.chargeDir.y * ramSpeed * dt;
          e.pos.z += e.chargeDir.z * ramSpeed * dt;
          const hitDist = Math.hypot(
            playerPos.x - e.pos.x,
            playerPos.y + 1.0 - e.pos.y,
            playerPos.z - e.pos.z,
          );
          if (hitDist < e.radius + 0.9) {
            callbacks.onPlayerHit(18, e.pos);
            e.stateTimer = 0;
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'patrol';
          e.hasToken = false;
          e.attackCooldown = e.kind === 'gunship' ? 1.8 : 2.3 + Math.random() * 1.1;
        }
      }

      e.mesh.position.set(e.pos.x, e.pos.y, e.pos.z);
    }

    for (const s of this.enemyShots) {
      if (!s.active) continue;
      s.life -= dt;
      s.pos.x += s.vel.x * dt;
      s.pos.y += s.vel.y * dt;
      s.pos.z += s.vel.z * dt;
      s.mesh.position.set(s.pos.x, s.pos.y, s.pos.z);

      const d = Math.hypot(
        s.pos.x - playerPos.x,
        s.pos.y - (playerPos.y + 1.0),
        s.pos.z - playerPos.z,
      );
      if (d < 1.25) {
        s.active = false;
        s.mesh.visible = false;
        callbacks.onPlayerHit(s.damage, s.pos);
        continue;
      }

      if (s.life <= 0 || s.pos.y <= 0) {
        s.active = false;
        s.mesh.visible = false;
      }
    }

    for (const s of this.playerShots) {
      if (!s.active) continue;
      s.life -= dt;
      s.pos.x += s.vel.x * dt;
      s.pos.y += s.vel.y * dt;
      s.pos.z += s.vel.z * dt;
      s.mesh.position.set(s.pos.x, s.pos.y, s.pos.z);

      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        const eyeY = e.kind === 'enforcer' ? e.pos.y + 1.4 : e.pos.y;
        const d = Math.hypot(s.pos.x - e.pos.x, s.pos.y - eyeY, s.pos.z - e.pos.z);
        if (d < e.radius + 0.85) {
          s.active = false;
          s.mesh.visible = false;
          this._rayOrigin.set(s.pos.x, s.pos.y, s.pos.z);
          callbacks.onEnemyShotHit(e, s.pos);
          break;
        }
      }

      if (s.life <= 0 || s.pos.y <= 0) {
        s.active = false;
        s.mesh.visible = false;
      }
    }

    return { spiderSenseActive, spiderSenseAngle };
  }

  public dispose(): void {
    this.clearAll();
    this.hullGeo.dispose();
    this.wingGeo.dispose();
    this.eyeGeo.dispose();
    this.rotorGeo.dispose();
    this.wedgeGeo.dispose();
    this.turretBaseGeo.dispose();
    this.shieldArcGeo.dispose();
    this.gunshipHullGeo.dispose();
    this.torsoGeo.dispose();
    this.limbGeo.dispose();
    this.domeGeo.dispose();
    this.hornGeo.dispose();
    this.capeGeo.dispose();
    this.shotGeo.dispose();
    this.webShotGeo.dispose();
    this.ringGeo.dispose();
    this.darkArmorMat.dispose();
    this.accentOrangeMat.dispose();
    this.accentRedMat.dispose();
    this.accentCyanMat.dispose();
    this.accentGoldMat.dispose();
    this.accentEmeraldMat.dispose();
    this.glassDomeMat.dispose();
    this.shieldMat.dispose();
    this.enemyShotMat.dispose();
    this.webShotMat.dispose();
    this.telegraphLineMat.dispose();
    this.telegraphRingMat.dispose();
  }
}
