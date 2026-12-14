import * as THREE from 'three';

export interface CityMaterialLibrary {
  facadeMats: THREE.MeshStandardMaterial[];
  roofConcreteMat: THREE.MeshStandardMaterial;
  sidewalkMat: THREE.MeshStandardMaterial;
  helipadMat: THREE.MeshStandardMaterial;
  streetMat: THREE.MeshStandardMaterial;
  steelTrimMat: THREE.MeshStandardMaterial;
  benchWoodMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshStandardMaterial;
  festiveGreenMat: THREE.MeshStandardMaterial;
  goldAccentMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createFacadeTextures(
  variant: 0 | 1 | 2,
  maxAniso: number,
): { colorMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const eCtx = emCanvas.getContext('2d')!;

  const baseTone = variant === 0 ? '#111622' : variant === 1 ? '#181c26' : '#1b1820';
  cCtx.fillStyle = baseTone;
  cCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const cols = variant === 1 ? 12 : 10;
  const rows = 28;
  const padX = 4;
  const padY = 4;
  const cellW = w / cols;
  const cellH = h / rows;

  let seed = (variant + 1) * 9137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const floorLitBias = rand() > 0.32 ? 0.48 : 0.16;
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      rCtx.fillStyle = '#202020';
      rCtx.fillRect(wx, wy, ww, wh);

      const litRoll = rand();
      if (litRoll < floorLitBias) {
        const isWarm = rand() < (variant === 2 ? 0.74 : 0.56);
        const lum = 0.42 + rand() * 0.55;
        const color = isWarm
          ? `rgba(${Math.round(255 * lum)}, ${Math.round(186 * lum)}, ${Math.round(102 * lum)}, 1)`
          : `rgba(${Math.round(135 * lum)}, ${Math.round(188 * lum)}, ${Math.round(235 * lum)}, 1)`;
        cCtx.fillStyle = color;
        cCtx.fillRect(wx, wy, ww, wh);

        eCtx.fillStyle = color;
        eCtx.fillRect(wx, wy, ww, wh);
      } else {
        cCtx.fillStyle = variant === 0 ? '#182032' : '#1d2433';
        cCtx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  cCtx.fillStyle = '#0c1018';
  rCtx.fillStyle = '#e5e5e5';
  for (let r = 0; r < rows; r += 4) {
    cCtx.fillRect(0, r * cellH, w, 2);
    rCtx.fillRect(0, r * cellH, w, 2);
  }

  const setupTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  return {
    colorMap: setupTex(colorCanvas, true),
    roughnessMap: setupTex(roughCanvas, false),
    emissiveMap: setupTex(emCanvas, true),
  };
}

function createStreetTextures(maxAniso: number) {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Rich urban asphalt base
  ctx.fillStyle = '#111621';
  ctx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 180; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 10 + rand() * 30;
    const g = rCtx.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, '#1e1e1e');
    g.addColorStop(1, 'rgba(108,108,108,0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(px, py, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // 512px = 64m block pitch (8px/m); mid = 256 marks the 32m-wide avenue centerlines
  const mid = size * 0.5;
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.65)';
  ctx.lineWidth = 2.8;
  ctx.setLineDash([]);
  // Double-yellow centerlines along X and Z avenues
  ctx.beginPath();
  ctx.moveTo(mid - 3.5, 0);
  ctx.lineTo(mid - 3.5, size);
  ctx.moveTo(mid + 3.5, 0);
  ctx.lineTo(mid + 3.5, size);
  ctx.moveTo(0, mid - 3.5);
  ctx.lineTo(size, mid - 3.5);
  ctx.moveTo(0, mid + 3.5);
  ctx.lineTo(size, mid + 3.5);
  ctx.stroke();

  // Multi-lane dashed white dividers across the 32m-wide avenue
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 16]);
  for (const offset of [-84, -42, 42, 84]) {
    ctx.beginPath();
    ctx.moveTo(mid + offset, 0);
    ctx.lineTo(mid + offset, size);
    ctx.moveTo(0, mid + offset);
    ctx.lineTo(size, mid + offset);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Crisp zebra crosswalk bars flanking 32m intersections
  ctx.fillStyle = 'rgba(241, 245, 249, 0.56)';
  for (let stripe = -98; stripe <= 98; stripe += 16) {
    ctx.fillRect(mid + stripe - 3.5, mid - 122, 7, 22);
    ctx.fillRect(mid + stripe - 3.5, mid + 100, 7, 22);
    ctx.fillRect(mid - 122, mid + stripe - 3.5, 22, 7);
    ctx.fillRect(mid + 100, mid + stripe - 3.5, 22, 7);
  }

  // 640m ground / 64m block grid = exactly 10 repeats
  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(10, 10);
  colorMap.anisotropy = maxAniso;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(10, 10);
  roughnessMap.anisotropy = maxAniso;

  return { colorMap, roughnessMap };
}

function createSidewalkTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#363f4e';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHelipadTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b202b';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(86, 72);
  ctx.lineTo(86, 184);
  ctx.moveTo(170, 72);
  ctx.lineTo(170, 184);
  ctx.moveTo(86, 128);
  ctx.lineTo(170, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCityMaterials(renderer: THREE.WebGLRenderer): CityMaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const disposables: Array<{ dispose: () => void }> = [];

  const facadeMats = ([0, 1, 2] as const).map((variant) => {
    const { colorMap, roughnessMap, emissiveMap } = createFacadeTextures(variant, maxAniso);
    disposables.push(colorMap, roughnessMap, emissiveMap);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colorMap,
      roughnessMap,
      roughness: 0.9,
      metalness: 0.35,
      emissive: 0xffffff,
      emissiveMap,
      emissiveIntensity: 0.95,
    });
    disposables.push(mat);
    return mat;
  });

  const roofConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x222836,
    roughness: 0.85,
    metalness: 0.1,
  });

  const sidewalkTex = createSidewalkTexture(maxAniso);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sidewalkTex,
    roughness: 0.86,
    metalness: 0.08,
  });

  const helipadTex = createHelipadTexture(maxAniso);
  const helipadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: helipadTex,
    roughness: 0.72,
    metalness: 0.15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const streetTex = createStreetTextures(maxAniso);
  const streetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: streetTex.colorMap,
    roughnessMap: streetTex.roughnessMap,
    roughness: 0.65,
    metalness: 0.25,
  });

  const steelTrimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.32,
    metalness: 0.82,
  });

  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: 0x854d27,
    roughness: 0.68,
    metalness: 0.08,
  });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff7dc,
    emissive: 0xffcf70,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });

  const festiveGreenMat = new THREE.MeshStandardMaterial({
    color: 0x165332,
    roughness: 0.84,
    metalness: 0.05,
  });

  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.6,
    roughness: 0.22,
    metalness: 0.85,
  });

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  const contactTex = createContactShadowTexture();
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  disposables.push(
    roofConcreteMat,
    sidewalkTex,
    sidewalkMat,
    helipadTex,
    helipadMat,
    streetTex.colorMap,
    streetTex.roughnessMap,
    streetMat,
    steelTrimMat,
    benchWoodMat,
    lampGlowMat,
    festiveGreenMat,
    goldAccentMat,
    beaconMat,
    contactTex,
    contactShadowMat,
  );

  return {
    facadeMats,
    roofConcreteMat,
    sidewalkMat,
    helipadMat,
    streetMat,
    steelTrimMat,
    benchWoodMat,
    lampGlowMat,
    festiveGreenMat,
    goldAccentMat,
    beaconMat,
    contactShadowMat,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
