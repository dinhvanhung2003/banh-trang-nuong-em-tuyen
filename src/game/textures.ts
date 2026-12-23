import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper for repeatable cozy wood/stone detail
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

export interface WoodMaterialSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createWoodTextures(
  baseHex = '#8c5a35',
  grainHex = '#5f371c',
  highlightHex = '#ab7449',
  planks = 6,
  seed = 42,
): WoodMaterialSet {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rnd = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#888';
  bctx.fillRect(0, 0, 512, 512);

  const plankH = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    // Slight tint shift per plank
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,220,180,0.06)' : 'rgba(20,8,0,0.07)';
    ctx.fillRect(0, y0, 512, plankH);

    // Subtle organic wood grain streaks
    for (let i = 0; i < 42; i++) {
      const gy = y0 + rnd() * plankH;
      const amp = 1.5 + rnd() * 3.5;
      const freq = 0.008 + rnd() * 0.015;
      const phase = rnd() * Math.PI * 2;
      const isHighlight = rnd() > 0.72;
      ctx.strokeStyle = isHighlight ? highlightHex : grainHex;
      ctx.globalAlpha = isHighlight ? 0.14 + rnd() * 0.1 : 0.16 + rnd() * 0.18;
      ctx.lineWidth = 1 + rnd() * 2.4;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const yy = gy + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();

      bctx.strokeStyle = isHighlight ? '#a8a8a8' : '#555555';
      bctx.globalAlpha = 0.25;
      bctx.lineWidth = 1.2;
      bctx.stroke();
    }
    ctx.globalAlpha = 1;
    bctx.globalAlpha = 1;

    // Occasional wood knot
    if (rnd() > 0.55) {
      const kx = 60 + rnd() * 392;
      const ky = y0 + plankH * (0.28 + rnd() * 0.44);
      const gr = ctx.createRadialGradient(kx, ky, 2, kx, ky, 14);
      gr.addColorStop(0, grainHex);
      gr.addColorStop(1, 'rgba(95,55,28,0)');
      ctx.fillStyle = gr;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Plank seam
    ctx.fillStyle = 'rgba(32, 16, 6, 0.55)';
    ctx.fillRect(0, y0, 512, 3);
    ctx.fillStyle = 'rgba(255, 226, 192, 0.12)';
    ctx.fillRect(0, y0 + 3, 512, 2);

    bctx.fillStyle = '#202020';
    bctx.fillRect(0, y0, 512, 4);
  }

  return {
    map: makeTex(c, 1, 1, true),
    bumpMap: makeTex(bc, 1, 1, false),
  };
}

export function createCobbleTextures(): WoodMaterialSet {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rnd = mulberry32(99);

  // Dark warm mortar base
  ctx.fillStyle = '#332e3d';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#222';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 6;
  const ch = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + offset + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;
      const v = 78 + Math.floor(rnd() * 34);
      const warm = Math.floor(rnd() * 14);
      ctx.fillStyle = `rgb(${v + warm}, ${v + 2}, ${v + 12})`;
      roundRect(ctx, x, y, w, h, 10);
      ctx.fill();

      // Subtle inner stone highlight
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, 'rgba(255,245,230,0.16)');
      g.addColorStop(1, 'rgba(20,18,32,0.18)');
      ctx.fillStyle = g;
      roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 8);
      ctx.fill();

      // Speckles
      for (let s = 0; s < 10; s++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(x + 6 + rnd() * (w - 12), y + 6 + rnd() * (h - 12), 2.5, 2.5);
      }

      const bv = 160 + Math.floor(rnd() * 65);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      roundRect(bctx, x, y, w, h, 10);
      bctx.fill();
    }
  }

  return {
    map: makeTex(c, 5, 5, true),
    bumpMap: makeTex(bc, 5, 5, false),
  };
}

export function createAwningTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const stripes = 8;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c43e2d' : '#fff2dc';
    ctx.fillRect(i * sw, 0, sw + 1, 256);
    // Subtle woven fabric line
    ctx.fillStyle = i % 2 === 0 ? 'rgba(80,15,10,0.16)' : 'rgba(180,145,95,0.12)';
    ctx.fillRect(i * sw, 0, 2, 256);
  }
  // Horizontal cloth weave
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 1.5);
  }
  // Bottom trim accent
  ctx.fillStyle = '#8b2117';
  ctx.fillRect(0, 238, 512, 18);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(0, 232, 512, 6);

  return makeTex(c, 2, 1, true);
}

export function createSignboardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);

  // Warm vintage hand-painted wooden signboard
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#5a1e16');
  bg.addColorStop(0.5, '#7a251b');
  bg.addColorStop(1, '#4d1812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Inner golden double frame
  ctx.strokeStyle = '#f6c453';
  ctx.lineWidth = 10;
  roundRect(ctx, 20, 20, 984, 216, 26);
  ctx.stroke();

  ctx.strokeStyle = '#ffe59c';
  ctx.lineWidth = 3;
  roundRect(ctx, 34, 34, 956, 188, 18);
  ctx.stroke();

  // Corner lotus/diamond accents
  const drawDiamond = (x: number, y: number) => {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x + 10, y);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x - 10, y);
    ctx.closePath();
    ctx.fill();
  };
  drawDiamond(62, 62);
  drawDiamond(962, 62);
  drawDiamond(62, 194);
  drawDiamond(962, 194);

  // Title text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 74px "Baloo 2", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('BÁNH TRÁNG NƯỚNG', 512, 98);

  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 58px "Baloo 2", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('✦ EM TUYỀN ✦', 512, 180);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMenuBoardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 640);
  // Chalkboard texture
  ctx.fillStyle = '#24302a';
  ctx.fillRect(0, 0, 512, 640);

  // Faint chalk dust
  const rnd = mulberry32(7);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 640, 20 + rnd() * 50, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#f2d08b';
  ctx.lineWidth = 8;
  roundRect(ctx, 20, 20, 472, 600, 18);
  ctx.stroke();

  ctx.fillStyle = '#ffe299';
  ctx.textAlign = 'center';
  ctx.font = '800 46px "Baloo 2", "Be Vietnam Pro", sans-serif';
  ctx.fillText('THỰC ĐƠN', 256, 86);

  ctx.strokeStyle = 'rgba(255,226,153,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(86, 112);
  ctx.lineTo(426, 112);
  ctx.stroke();

  const items: [string, string][] = [
    ['Trứng mỡ hành', '23k'],
    ['Xúc xích trứng', '29k'],
    ['Tép khô giòn', '30k'],
    ['Phô mai béo', '34k'],
    ['Chà bông đầy', '36k'],
    ['Thập cẩm VIP', '45k'],
  ];

  ctx.font = '600 28px "Be Vietnam Pro", sans-serif';
  items.forEach(([name, price], i) => {
    const y = 178 + i * 64;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8f3e3';
    ctx.fillText(name, 52, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(price, 460, y);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(52, y + 18, 408, 2);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9ee493';
  ctx.font = '700 26px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Giòn rụm • Nóng hổi', 256, 578);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBambooWeaveTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c89b5a';
  ctx.fillRect(0, 0, 256, 256);
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const even = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = even ? '#d9b06f' : '#a87b3f';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.fillStyle = even ? 'rgba(255,245,210,0.22)' : 'rgba(60,35,10,0.18)';
      if (even) {
        ctx.fillRect(x + 2, y + 6, step - 4, 6);
      } else {
        ctx.fillRect(x + 6, y + 2, 6, step - 4);
      }
    }
  }
  return makeTex(c, 2, 2, true);
}

export function createPaperBagTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d8b481';
  ctx.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(19);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(130,85,35,0.08)' : 'rgba(255,240,210,0.1)';
    ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  ctx.strokeStyle = '#9e2b25';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 132, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9e2b25';
  ctx.textAlign = 'center';
  ctx.font = '800 22px "Baloo 2", sans-serif';
  ctx.fillText('BÁNH TRÁNG', 128, 126);
  ctx.fillText('EM TUYỀN', 128, 152);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTinLabelTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#d9483b';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#ffe59c';
  ctx.fillRect(0, 12, 256, 10);
  ctx.fillRect(0, 106, 256, 10);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff5cf';
  ctx.font = '800 28px "Baloo 2", sans-serif';
  ctx.fillText('TIỀN LẺ', 128, 72);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSmokeSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(255, 250, 240, 0.72)');
  g.addColorStop(0.45, 'rgba(235, 232, 238, 0.36)');
  g.addColorStop(1, 'rgba(220, 220, 230, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createGlowSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 248, 210, 1)');
  g.addColorStop(0.25, 'rgba(255, 200, 100, 0.65)');
  g.addColorStop(0.6, 'rgba(255, 130, 45, 0.16)');
  g.addColorStop(1, 'rgba(255, 100, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
