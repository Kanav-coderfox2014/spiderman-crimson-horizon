import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

export class PooledVfxSystem {
  public readonly group = new THREE.Group();
  private readonly maxParticles = 240;
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;
  private readonly instanced: THREE.InstancedMesh;
  private readonly particleGeo: THREE.OctahedronGeometry;
  private readonly particleMat: THREE.MeshBasicMaterial;

  // Dynamic Web Lines (primary swing line + secondary zip line)
  private readonly swingLine: THREE.Mesh;
  private readonly zipLine: THREE.Mesh;
  private readonly webGeo: THREE.CylinderGeometry;
  private readonly webMat: THREE.MeshStandardMaterial;

  // Shockwave Slam Ring
  private readonly slamRing: THREE.Mesh;
  private readonly slamGeo: THREE.RingGeometry;
  private readonly slamMat: THREE.MeshBasicMaterial;
  private slamTimer = 0;

  // Pre-allocated scratch math helpers (zero GC in loop)
  private readonly _dummy = new THREE.Object3D();
  private readonly _start = new THREE.Vector3();
  private readonly _end = new THREE.Vector3();
  private readonly _mid = new THREE.Vector3();
  private readonly _dir = new THREE.Vector3();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _quat = new THREE.Quaternion();

  constructor() {
    this.particleGeo = new THREE.OctahedronGeometry(0.18, 0);
    this.particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.instanced = new THREE.InstancedMesh(
      this.particleGeo,
      this.particleMat,
      this.maxParticles,
    );
    this.instanced.frustumCulled = false;

    for (let i = 0; i < this.maxParticles; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
        gravity: 0,
      });
      this._dummy.position.set(0, -999, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this._dummy.matrix);
      this.instanced.setColorAt(i, this.slots[i].color);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.group.add(this.instanced);

    // Web Line Geometry (unit cylinder along Y)
    this.webGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 6);
    this.webMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xcbd5e1,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    this.swingLine = new THREE.Mesh(this.webGeo, this.webMat);
    this.swingLine.visible = false;
    this.swingLine.frustumCulled = false;
    this.group.add(this.swingLine);

    this.zipLine = new THREE.Mesh(this.webGeo, this.webMat);
    this.zipLine.visible = false;
    this.zipLine.frustumCulled = false;
    this.group.add(this.zipLine);

    // Slam shockwave ring
    this.slamGeo = new THREE.RingGeometry(0.6, 1.0, 28);
    this.slamMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.slamRing = new THREE.Mesh(this.slamGeo, this.slamMat);
    this.slamRing.rotation.x = -Math.PI / 2;
    this.slamRing.visible = false;
    this.group.add(this.slamRing);
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speed = 10,
    size = 1.0,
    gravity = 16,
    maxLife = 0.45,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxParticles;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * (0.45 + Math.random() * 0.85);

      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.sin(phi) * Math.cos(theta) * spd;
      slot.vy = Math.abs(Math.cos(phi)) * spd + 2.0;
      slot.vz = Math.sin(phi) * Math.sin(theta) * spd;
      slot.life = maxLife * (0.65 + Math.random() * 0.55);
      slot.maxLife = slot.life;
      slot.size = size * (0.7 + Math.random() * 0.65);
      slot.color.setHex(hexColor);
      slot.gravity = gravity;

      this.instanced.setColorAt(this.cursor === 0 ? this.maxParticles - 1 : this.cursor - 1, slot.color);
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  public spawnSpeedStreak(x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    const idx = this.cursor;
    const slot = this.slots[idx];
    this.cursor = (this.cursor + 1) % this.maxParticles;

    slot.active = true;
    slot.x = x + (Math.random() - 0.5) * 4.5;
    slot.y = y + (Math.random() - 0.5) * 3.0;
    slot.z = z + (Math.random() - 0.5) * 4.5;
    slot.vx = -vx * 0.2;
    slot.vy = -vy * 0.2;
    slot.vz = -vz * 0.2;
    slot.life = 0.22;
    slot.maxLife = 0.22;
    slot.size = 0.45;
    slot.color.setHex(0xe2e8f0);
    slot.gravity = 0;

    this.instanced.setColorAt(idx, slot.color);
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  public triggerSlamRing(x: number, y: number, z: number): void {
    this.slamRing.position.set(x, y + 0.12, z);
    this.slamRing.scale.setScalar(1);
    this.slamMat.opacity = 0.9;
    this.slamRing.visible = true;
    this.slamTimer = 0.4;
  }

  private alignCylinder(mesh: THREE.Mesh, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    this._start.set(ax, ay, az);
    this._end.set(bx, by, bz);
    this._dir.subVectors(this._end, this._start);
    const len = this._dir.length();
    if (len < 0.05) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    this._mid.addVectors(this._start, this._end).multiplyScalar(0.5);
    mesh.position.copy(this._mid);
    this._dir.divideScalar(len);
    this._quat.setFromUnitVectors(this._up, this._dir);
    mesh.quaternion.copy(this._quat);
    mesh.scale.set(1, len, 1);
  }

  public setSwingWeb(
    active: boolean,
    wristPos: THREE.Vector3,
    anchorX = 0,
    anchorY = 0,
    anchorZ = 0,
  ): void {
    if (!active) {
      this.swingLine.visible = false;
      return;
    }
    this.alignCylinder(
      this.swingLine,
      wristPos.x,
      wristPos.y,
      wristPos.z,
      anchorX,
      anchorY,
      anchorZ,
    );
  }

  public setZipWeb(
    active: boolean,
    wristPos: THREE.Vector3,
    targetX = 0,
    targetY = 0,
    targetZ = 0,
  ): void {
    if (!active) {
      this.zipLine.visible = false;
      return;
    }
    this.alignCylinder(
      this.zipLine,
      wristPos.x,
      wristPos.y,
      wristPos.z,
      targetX,
      targetY,
      targetZ,
    );
  }

  public update(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      anyChanged = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const t = s.life / s.maxLife;
      this._dummy.position.set(s.x, s.y, s.z);
      this._dummy.rotation.set(s.life * 6, s.life * 4, 0);
      this._dummy.scale.setScalar(s.size * t);
      this._dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this._dummy.matrix);
    }

    if (anyChanged) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }

    if (this.slamTimer > 0) {
      this.slamTimer -= dt;
      const pct = 1 - Math.max(0, this.slamTimer) / 0.4;
      this.slamRing.scale.setScalar(1 + pct * 14);
      this.slamMat.opacity = (1 - pct) * 0.85;
      if (this.slamTimer <= 0) {
        this.slamRing.visible = false;
      }
    }
  }

  public dispose(): void {
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.webGeo.dispose();
    this.webMat.dispose();
    this.slamGeo.dispose();
    this.slamMat.dispose();
  }
}
