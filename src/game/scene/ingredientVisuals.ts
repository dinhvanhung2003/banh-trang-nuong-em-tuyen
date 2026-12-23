import * as THREE from 'three';
import type { IngredientId } from '../types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function makeTex(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createRicePaperTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rnd = mulberry32(101);

  ctx.fillStyle = '#fcf4dc';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#888';
  bctx.fillRect(0, 0, 256, 256);

  // Authentic diamond bamboo-drying weave lines of Vietnamese bánh tráng
  ctx.strokeStyle = 'rgba(205, 174, 118, 0.28)';
  ctx.lineWidth = 1.6;
  bctx.strokeStyle = '#606060';
  bctx.lineWidth = 1.8;
  for (let i = -256; i < 512; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 180, 256);
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 180, 0);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 180, 256);
    bctx.moveTo(i, 256);
    bctx.lineTo(i + 180, 0);
    bctx.stroke();
  }

  // Subtle flour dusting & toasted white sesame speckles
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 5 === 0 ? 'rgba(186, 146, 86, 0.42)' : 'rgba(255, 252, 240, 0.45)';
    ctx.beginPath();
    ctx.ellipse(rnd() * 256, rnd() * 256, 1.8, 1.1, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: makeTex(c, 1, 1, true),
    bumpMap: makeTex(bc, 1, 1, false),
  };
}

function createCeramicBowlTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#f6eedc';
  ctx.fillRect(0, 0, 256, 128);

  // Lower hemisphere of SphereGeometry maps to y = 64..128 (y=64 is bowl rim, y=128 is base)
  ctx.fillStyle = '#2c5488';
  ctx.fillRect(0, 64, 256, 7);
  ctx.fillRect(0, 114, 256, 4);
  ctx.strokeStyle = '#3d6aa3';
  ctx.lineWidth = 2.5;
  for (let x = 16; x < 256; x += 44) {
    ctx.beginPath();
    ctx.arc(x, 92, 10, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + 12, 86, 5, 2.2, -0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  return makeTex(c, 1, 1, true);
}

function createEggShellTextures(baseHex: string, seed: number): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(128, 128);
  const [bc, bctx] = makeCanvas(128, 128);
  const rnd = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  // Soft natural warm blotches & calcium freckles
  for (let i = 0; i < 160; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    const r = 0.6 + rnd() * 1.5;
    ctx.fillStyle = rnd() > 0.3 ? 'rgba(138, 86, 52, 0.24)' : 'rgba(255, 248, 240, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = rnd() > 0.5 ? '#949494' : '#6c6c6c';
    bctx.fillRect(x, y, 1.5, 1.5);
  }

  return {
    map: makeTex(c, 1, 1, true),
    bumpMap: makeTex(bc, 1, 1, false),
  };
}

function createScallionOilTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rnd = mulberry32(202);
  ctx.fillStyle = '#2d7a24';
  ctx.fillRect(0, 0, 256, 256);

  // Shimmering emerald oil pools & tiny crispy golden shallot specks
  for (let i = 0; i < 36; i++) {
    const gx = rnd() * 256;
    const gy = rnd() * 256;
    const gr = ctx.createRadialGradient(gx, gy, 2, gx, gy, 28);
    gr.addColorStop(0, 'rgba(128, 224, 92, 0.38)');
    gr.addColorStop(1, 'rgba(40, 110, 30, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(gx, gy, 28, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#d98a2b' : '#4ecf44';
    ctx.beginPath();
    ctx.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return makeTex(c, 1, 1, true);
}

function createSausageSliceTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rnd = mulberry32(303);

  // Smoked red-brown outer casing ring & salmon-pink meat center
  ctx.fillStyle = '#9e1f1f';
  ctx.fillRect(0, 0, 128, 128);

  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  g.addColorStop(0, '#f49788');
  g.addColorStop(0.75, '#e8786b');
  g.addColorStop(0.92, '#b92b27');
  g.addColorStop(1, '#8c1a16');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 59, 0, Math.PI * 2);
  ctx.fill();

  // Authentic marbled diced white fat specks & black pepper dots inside slice
  for (let i = 0; i < 42; i++) {
    const a = rnd() * Math.PI * 2;
    const dist = Math.sqrt(rnd()) * 46;
    const x = 64 + Math.cos(a) * dist;
    const y = 64 + Math.sin(a) * dist;
    if (i % 7 === 0) {
      ctx.fillStyle = 'rgba(42, 20, 18, 0.72)';
      ctx.fillRect(x, y, 2.5, 2.5);
    } else {
      ctx.fillStyle = rnd() > 0.35 ? 'rgba(255, 236, 224, 0.86)' : 'rgba(255, 206, 196, 0.7)';
      ctx.beginPath();
      ctx.ellipse(x, y, 2.5 + rnd() * 3.5, 1.8 + rnd() * 2.5, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return makeTex(c, 1, 1, true);
}

function createMincedPorkTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(128, 128);
  const [bc, bctx] = makeCanvas(128, 128);
  const rnd = mulberry32(404);

  ctx.fillStyle = '#99482e';
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#777';
  bctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 220; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    const r = 2 + rnd() * 5;
    const pick = rnd();
    ctx.fillStyle =
      pick > 0.82
        ? 'rgba(244, 214, 188, 0.82)' // Pork fat flecks
        : pick > 0.55
          ? 'rgba(196, 114, 80, 0.85)' // Cooked lean pork
          : pick > 0.14
            ? 'rgba(122, 48, 28, 0.88)' // Caramelized soy glaze
            : 'rgba(32, 20, 14, 0.82)'; // Peppercorn speck
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(80 + rnd() * 140);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: makeTex(c, 1, 1, true),
    bumpMap: makeTex(bc, 1, 1, false),
  };
}

function createDriedBeefTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rnd = mulberry32(505);

  ctx.fillStyle = '#7d1e17';
  ctx.fillRect(0, 0, 128, 128);

  // Longitudinal fibrous meat grain striations + chili/lemongrass spice dust
  for (let i = 0; i < 85; i++) {
    const y = rnd() * 128;
    ctx.strokeStyle = rnd() > 0.45 ? 'rgba(182, 54, 34, 0.65)' : 'rgba(66, 12, 8, 0.72)';
    ctx.lineWidth = 1.4 + rnd() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(42, y + (rnd() - 0.5) * 14, 86, y + (rnd() - 0.5) * 14, 128, y);
    ctx.stroke();
  }
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#facc15' : '#fef3c7';
    ctx.fillRect(rnd() * 128, rnd() * 128, 2.2, 1.5);
  }
  return makeTex(c, 1, 1, true);
}

function createCornKernelTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  // Real kernel gradient: bright glossy buttery gold tip -> juicy amber -> creamy germ base
  g.addColorStop(0, '#fff3bf');
  g.addColorStop(0.24, '#ffd43b');
  g.addColorStop(0.68, '#f59f00');
  g.addColorStop(1, '#fff0b3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.ellipse(52, 36, 26, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  return makeTex(c, 1, 1, true);
}

function createDriedShrimpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#f26b48';
  ctx.fillRect(0, 0, 128, 128);
  // Segmented translucent chitin bands
  for (let x = 0; x < 128; x += 20) {
    ctx.fillStyle = 'rgba(255, 224, 198, 0.48)';
    ctx.fillRect(x, 0, 4, 128);
    ctx.fillStyle = 'rgba(182, 54, 24, 0.45)';
    ctx.fillRect(x + 4, 0, 2, 128);
  }
  return makeTex(c, 1, 1, true);
}

function createCheeseTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rnd = mulberry32(606);
  ctx.fillStyle = '#ffe57f';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255, 249, 224, 0.45)' : 'rgba(245, 185, 36, 0.22)';
    ctx.beginPath();
    ctx.arc(rnd() * 128, rnd() * 128, 4 + rnd() * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  return makeTex(c, 1, 1, true);
}

function createPorkFlossTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rnd = mulberry32(707);
  ctx.fillStyle = '#d99a4a';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 120; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(247, 214, 146, 0.72)' : 'rgba(168, 102, 34, 0.58)';
    ctx.lineWidth = 1.2 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rnd() - 0.5) * 28, y + (rnd() - 0.5) * 22, x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 26);
    ctx.stroke();
  }
  return makeTex(c, 1, 1, true);
}

function createPepperFillTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rnd = mulberry32(808);
  ctx.fillStyle = '#3b332c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const p = rnd();
    ctx.fillStyle = p > 0.72 ? '#a89f94' : p > 0.35 ? '#261e18' : '#5e5045';
    ctx.fillRect(rnd() * 128, rnd() * 128, 2 + rnd() * 2.5, 2 + rnd() * 2.5);
  }
  return makeTex(c, 1, 1, true);
}

function createPepperCapTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#cfd6de';
  ctx.fillRect(0, 0, 128, 128);
  const holes: [number, number][] = [[64, 64]];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    holes.push([64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26]);
  }
  for (const [hx, hy] of holes) {
    ctx.fillStyle = '#241f1c';
    ctx.beginPath();
    ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
  return makeTex(c, 1, 1, true);
}

function createSateFillTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rnd = mulberry32(909);
  ctx.fillStyle = '#bd2611';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = 'rgba(255, 118, 28, 0.36)';
    ctx.beginPath();
    ctx.arc(rnd() * 128, rnd() * 128, 6 + rnd() * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 190; i++) {
    const p = rnd();
    ctx.fillStyle = p > 0.72 ? '#facc15' : p > 0.35 ? '#7f1d1d' : '#fde68a';
    ctx.fillRect(rnd() * 128, rnd() * 128, 3 + rnd() * 3, 2 + rnd() * 2.5);
  }
  return makeTex(c, 1, 1, true);
}

function createCondimentLabel(
  title: string,
  subtitle: string,
  bgHex: string,
  bandHex: string,
  fgHex: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = bandHex;
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 112, 256, 16);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 22, 236, 84);
  ctx.textAlign = 'center';
  ctx.fillStyle = fgHex;
  ctx.font = '900 28px "Be Vietnam Pro", sans-serif';
  ctx.fillText(title, 128, 64);
  ctx.font = '700 15px "Be Vietnam Pro", sans-serif';
  ctx.fillText(subtitle, 128, 92);
  return makeTex(c, 1, 1, true);
}

export interface IngredientVisualAssets {
  ricePaperMat: THREE.MeshStandardMaterial;
  ceramicMat: THREE.MeshStandardMaterial;
  eggOvoidGeo: THREE.LatheGeometry;
  eggShellMats: THREE.MeshStandardMaterial[];
  eggYolkMat: THREE.MeshStandardMaterial;
  scallionOilMat: THREE.MeshStandardMaterial;
  sausageCasingMat: THREE.MeshStandardMaterial;
  sausageTopMat: THREE.MeshStandardMaterial;
  chiliLabelMat: THREE.MeshStandardMaterial;
  mayoLabelMat: THREE.MeshStandardMaterial;
  pepperFillMat: THREE.MeshStandardMaterial;
  pepperCapMat: THREE.MeshStandardMaterial;
  pepperLabelMat: THREE.MeshStandardMaterial;
  sateOilMat: THREE.MeshStandardMaterial;
  sateLabelMat: THREE.MeshStandardMaterial;
  createPiece(id: IngredientId): THREE.Object3D;
}

let cachedAssets: IngredientVisualAssets | null = null;

export function getIngredientAssets(): IngredientVisualAssets {
  if (cachedAssets) return cachedAssets;

  // --- Shared Geometries (built once!) ---
  // Tapered realistic chicken egg profile
  const eggPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = (i / 18) * Math.PI;
    const sinT = Math.sin(t);
    const cosT = Math.cos(t);
    // Fuller base (cosT > 0 -> bottom), narrower pointed crown (cosT < 0 -> top)
    const radius = Math.max(0, sinT * (0.038 + 0.006 * cosT));
    const y = -cosT * 0.050;
    eggPts.push(new THREE.Vector2(radius, y));
  }
  const eggOvoidGeo = new THREE.LatheGeometry(eggPts, 18);

  const geoScallionRing = new THREE.TorusGeometry(0.0155, 0.0052, 8, 16);
  geoScallionRing.rotateX(Math.PI / 2);
  const geoShallotBit = new THREE.TorusGeometry(0.011, 0.004, 6, 12);
  geoShallotBit.rotateX(Math.PI / 2);

  const geoSausage = new THREE.CylinderGeometry(0.036, 0.036, 0.011, 18);
  const geoPork = new THREE.DodecahedronGeometry(0.019, 1);

  const makeCurvedFiber = (bend: number, len: number, thick: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-len * 0.5, 0.002, (Math.random() - 0.5) * 0.006),
      new THREE.Vector3(-len * 0.16, 0.005, bend),
      new THREE.Vector3(len * 0.18, 0.003, -bend * 0.7),
      new THREE.Vector3(len * 0.5, 0.002, bend * 0.3),
    ]);
    return new THREE.TubeGeometry(curve, 10, thick, 6, false);
  };
  const geoBeefStrands = [
    makeCurvedFiber(0.010, 0.058, 0.0068),
    makeCurvedFiber(-0.012, 0.052, 0.0062),
    makeCurvedFiber(0.008, 0.048, 0.0058),
  ];
  const geoFlossThread = makeCurvedFiber(0.012, 0.044, 0.0034);
  const geoFlossCore = new THREE.DodecahedronGeometry(0.016, 1);

  // Tapered realistic corn kernel wedge
  const geoCornKernel = new THREE.CylinderGeometry(0.0145, 0.0095, 0.017, 10);

  // Segmented curved shrimp body (`Torus` arc + tapered head sphere + tail fin)
  const shrimpBodyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, 0.003, -0.005),
    new THREE.Vector3(-0.005, 0.007, -0.016),
    new THREE.Vector3(0.016, 0.006, -0.008),
    new THREE.Vector3(0.021, 0.003, 0.012),
    new THREE.Vector3(0.010, 0.002, 0.024),
  ]);
  const geoShrimpBody = new THREE.TubeGeometry(shrimpBodyCurve, 12, 0.0085, 8, false);
  const geoShrimpHead = new THREE.SphereGeometry(0.0105, 10, 8);
  const geoShrimpEye = new THREE.SphereGeometry(0.0025, 6, 6);
  const geoShrimpTail = new THREE.ConeGeometry(0.009, 0.014, 5);

  const geoCheese = new THREE.CylinderGeometry(0.022, 0.025, 0.018, 6);

  const geoPepperGrain = new THREE.DodecahedronGeometry(0.0062, 0);
  const geoSateFlake = new THREE.BoxGeometry(0.018, 0.005, 0.013);
  const geoSateSeed = new THREE.SphereGeometry(0.0045, 6, 5);

  // --- Shared Materials ---
  const rpTex = createRicePaperTextures();
  const ricePaperMat = new THREE.MeshStandardMaterial({
    map: rpTex.map,
    bumpMap: rpTex.bumpMap,
    bumpScale: 0.004,
    roughness: 0.72,
    metalness: 0.02,
  });

  const ceramicMat = new THREE.MeshStandardMaterial({
    map: createCeramicBowlTexture(),
    roughness: 0.22,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const eggShellMats = ['#f6dfd0', '#e7c6a9', '#faf1e4'].map((hex, i) => {
    const t = createEggShellTextures(hex, 11 + i * 29);
    return new THREE.MeshStandardMaterial({
      map: t.map,
      bumpMap: t.bumpMap,
      bumpScale: 0.003,
      roughness: 0.44,
      metalness: 0.02,
    });
  });

  const eggYolkMat = new THREE.MeshStandardMaterial({
    color: 0xffa600,
    roughness: 0.09,
    metalness: 0.05,
    emissive: 0xd95f00,
    emissiveIntensity: 0.16,
  });

  const scallionOilMat = new THREE.MeshStandardMaterial({
    map: createScallionOilTexture(),
    roughness: 0.12,
    metalness: 0.12,
  });
  const scallionGreenMat = new THREE.MeshStandardMaterial({ color: 0x3eb837, roughness: 0.28, metalness: 0.06 });
  const scallionStemMat = new THREE.MeshStandardMaterial({ color: 0xbef288, roughness: 0.30, metalness: 0.05 });
  const friedShallotMat = new THREE.MeshStandardMaterial({ color: 0xc27722, roughness: 0.55 });

  const sausageTopMat = new THREE.MeshStandardMaterial({
    map: createSausageSliceTexture(),
    roughness: 0.32,
    metalness: 0.05,
  });
  const sausageCasingMat = new THREE.MeshStandardMaterial({ color: 0xa61d1d, roughness: 0.38 });
  const sausageMats = [sausageCasingMat, sausageTopMat, sausageTopMat];

  const porkTex = createMincedPorkTextures();
  const porkMat = new THREE.MeshStandardMaterial({
    map: porkTex.map,
    bumpMap: porkTex.bumpMap,
    bumpScale: 0.008,
    roughness: 0.36,
    metalness: 0.04,
  });
  const porkDarkMat = new THREE.MeshStandardMaterial({
    map: porkTex.map,
    bumpMap: porkTex.bumpMap,
    bumpScale: 0.008,
    color: 0xd8a894,
    roughness: 0.34,
  });

  const beefTex = createDriedBeefTexture();
  const beefMat = new THREE.MeshStandardMaterial({
    map: beefTex,
    bumpMap: beefTex,
    bumpScale: 0.006,
    roughness: 0.68,
  });
  const beefMatRich = new THREE.MeshStandardMaterial({
    map: beefTex,
    color: 0xdc9a8a,
    roughness: 0.72,
  });

  const cornTex = createCornKernelTexture();
  const cornMat = new THREE.MeshStandardMaterial({
    map: cornTex,
    roughness: 0.16,
    metalness: 0.06,
  });

  const shrimpMat = new THREE.MeshStandardMaterial({
    map: createDriedShrimpTexture(),
    roughness: 0.42,
    metalness: 0.04,
  });
  const shrimpEyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

  const cheeseMat = new THREE.MeshStandardMaterial({
    map: createCheeseTexture(),
    roughness: 0.28,
    metalness: 0.02,
    emissive: 0xd99b00,
    emissiveIntensity: 0.06,
  });

  const flossTex = createPorkFlossTexture();
  const flossMat = new THREE.MeshStandardMaterial({ map: flossTex, roughness: 0.92 });
  const flossLightMat = new THREE.MeshStandardMaterial({ map: flossTex, color: 0xf9dcb0, roughness: 0.94 });

  const chiliLabelMat = new THREE.MeshStandardMaterial({
    map: createCondimentLabel('TƯƠNG ỚT', 'CAY THƠM ĐÀ LẠT', '#fff5eb', '#c81e1e', '#b91c1c'),
    roughness: 0.38,
  });
  const mayoLabelMat = new THREE.MeshStandardMaterial({
    map: createCondimentLabel('MAYO', 'BÉO NGẬY THƠM', '#fffef7', '#1d4ed8', '#1e3a8a'),
    roughness: 0.36,
  });

  const pepperFillMat = new THREE.MeshStandardMaterial({ map: createPepperFillTexture(), roughness: 0.88 });
  const pepperCapMat = new THREE.MeshStandardMaterial({ map: createPepperCapTexture(), roughness: 0.26, metalness: 0.85 });
  const pepperLabelMat = new THREE.MeshStandardMaterial({
    map: createCondimentLabel('TIÊU XAY', 'TIÊU ĐEN PHÚ QUỐC', '#fef3c7', '#451a03', '#292524'),
    roughness: 0.45,
  });

  const sateOilMat = new THREE.MeshStandardMaterial({
    map: createSateFillTexture(),
    roughness: 0.10,
    metalness: 0.08,
    emissive: 0x5c0e02,
    emissiveIntensity: 0.16,
  });
  const sateLabelMat = new THREE.MeshStandardMaterial({
    map: createCondimentLabel('SA TẾ ỚT', 'SẢ TỎI THƠM NỒNG', '#fff7ed', '#b91c1c', '#991b1b'),
    roughness: 0.38,
  });

  const pepperBlackGrainMat = new THREE.MeshStandardMaterial({ color: 0x29231e, roughness: 0.86 });
  const pepperWhiteGrainMat = new THREE.MeshStandardMaterial({ color: 0xa19688, roughness: 0.82 });
  const sateChiliFlakeMat = new THREE.MeshStandardMaterial({
    color: 0xd93818,
    roughness: 0.22,
    emissive: 0x6b1204,
    emissiveIntensity: 0.18,
  });
  const sateSeedMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 });

  const createPiece = (id: IngredientId): THREE.Object3D => {
    switch (id) {
      case 'scallion': {
        const roll = Math.random();
        const mat = roll < 0.16 ? friedShallotMat : roll < 0.45 ? scallionStemMat : scallionGreenMat;
        const m = new THREE.Mesh(roll < 0.16 ? geoShallotBit : geoScallionRing, mat);
        const s = 0.85 + Math.random() * 0.45;
        m.scale.set(s, 0.8 + Math.random() * 0.35, s * (0.85 + Math.random() * 0.25));
        return m;
      }
      case 'sausage': {
        const m = new THREE.Mesh(geoSausage, sausageMats);
        // Diagonal oval cut silhouette!
        m.scale.set(1.12, 0.9 + Math.random() * 0.3, 0.88);
        return m;
      }
      case 'pork': {
        const m = new THREE.Mesh(geoPork, Math.random() > 0.4 ? porkMat : porkDarkMat);
        m.scale.set(0.9 + Math.random() * 0.55, 0.58 + Math.random() * 0.32, 0.85 + Math.random() * 0.45);
        return m;
      }
      case 'beef': {
        const grp = new THREE.Group();
        const count = 2;
        for (let k = 0; k < count; k++) {
          const geo = geoBeefStrands[Math.floor(Math.random() * geoBeefStrands.length)];
          const s = new THREE.Mesh(geo, k === 0 ? beefMat : beefMatRich);
          s.position.set((Math.random() - 0.5) * 0.012, k * 0.004, (Math.random() - 0.5) * 0.012);
          s.rotation.y = (k - 0.5) * 0.7 + Math.random() * 0.4;
          s.scale.set(0.85 + Math.random() * 0.35, 0.65, 0.9 + Math.random() * 0.3);
          grp.add(s);
        }
        return grp;
      }
      case 'corn': {
        const m = new THREE.Mesh(geoCornKernel, cornMat);
        m.scale.set(1.0 + Math.random() * 0.15, 0.72, 1.25 + Math.random() * 0.15);
        return m;
      }
      case 'shrimp': {
        const grp = new THREE.Group();
        const body = new THREE.Mesh(geoShrimpBody, shrimpMat);
        const head = new THREE.Mesh(geoShrimpHead, shrimpMat);
        head.scale.set(1.15, 0.82, 0.95);
        head.position.set(-0.022, 0.004, -0.003);
        const eyeL = new THREE.Mesh(geoShrimpEye, shrimpEyeMat);
        eyeL.position.set(-0.029, 0.007, -0.008);
        const eyeR = new THREE.Mesh(geoShrimpEye, shrimpEyeMat);
        eyeR.position.set(-0.029, 0.007, 0.002);
        const tail = new THREE.Mesh(geoShrimpTail, shrimpMat);
        tail.rotation.set(Math.PI / 2, 0, -0.7);
        tail.scale.set(1.1, 0.9, 0.4);
        tail.position.set(0.006, 0.002, 0.028);
        grp.add(body, head, eyeL, eyeR, tail);
        return grp;
      }
      case 'cheese': {
        const m = new THREE.Mesh(geoCheese, cheeseMat);
        m.scale.set(0.85 + Math.random() * 0.35, 0.72 + Math.random() * 0.35, 0.85 + Math.random() * 0.35);
        m.userData.isCheese = true;
        return m;
      }
      case 'floss': {
        const grp = new THREE.Group();
        const core = new THREE.Mesh(geoFlossCore, flossMat);
        core.scale.set(1.15, 0.45, 0.9);
        grp.add(core);
        for (let k = 0; k < 4; k++) {
          const wisp = new THREE.Mesh(geoFlossThread, k % 2 === 0 ? flossLightMat : flossMat);
          wisp.rotation.y = (k / 4) * Math.PI + Math.random() * 0.5;
          wisp.position.y = 0.004 + k * 0.0018;
          grp.add(wisp);
        }
        return grp;
      }
      case 'pepper': {
        const m = new THREE.Mesh(
          geoPepperGrain,
          Math.random() > 0.3 ? pepperBlackGrainMat : pepperWhiteGrainMat,
        );
        m.scale.setScalar(0.75 + Math.random() * 0.55);
        return m;
      }
      case 'sate': {
        const isSeed = Math.random() < 0.38;
        const m = new THREE.Mesh(
          isSeed ? geoSateSeed : geoSateFlake,
          isSeed ? sateSeedMat : sateChiliFlakeMat,
        );
        if (isSeed) m.scale.set(1.1, 0.65, 0.9);
        return m;
      }
      default:
        return new THREE.Group();
    }
  };

  cachedAssets = {
    ricePaperMat,
    ceramicMat,
    eggOvoidGeo,
    eggShellMats,
    eggYolkMat,
    scallionOilMat,
    sausageCasingMat,
    sausageTopMat,
    chiliLabelMat,
    mayoLabelMat,
    pepperFillMat,
    pepperCapMat,
    pepperLabelMat,
    sateOilMat,
    sateLabelMat,
    createPiece,
  };
  return cachedAssets;
}
