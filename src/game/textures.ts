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
  const rnd = mulberry32(31);

  // Iconic Vietnamese hand-painted yellow signboard with bold red letters!
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#f7d348');
  bg.addColorStop(0.5, '#f2c12e');
  bg.addColorStop(1, '#d9a420');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle sun-fade & street dust near edges
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(90, 62, 18, 0.06)' : 'rgba(255, 248, 210, 0.08)';
    ctx.fillRect(rnd() * 1024, rnd() * 256, 12 + rnd() * 45, 4 + rnd() * 14);
  }

  // Bold classic red outer & inner borders
  ctx.strokeStyle = '#a81c14';
  ctx.lineWidth = 14;
  roundRect(ctx, 14, 14, 996, 228, 14);
  ctx.stroke();

  ctx.strokeStyle = '#1b4f8c';
  ctx.lineWidth = 4;
  roundRect(ctx, 30, 30, 964, 196, 8);
  ctx.stroke();

  // Bold iconic red Vietnamese hand-painted lettering
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(72, 12, 8, 0.28)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#c41812';
  ctx.font = '800 78px "Baloo 2", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('BÁNH TRÁNG NƯỚNG', 512, 98);

  ctx.shadowBlur = 2;
  ctx.fillStyle = '#123e75';
  ctx.font = '800 54px "Baloo 2", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('★ EM TUYỀN ★', 512, 180);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMenuBoardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 640);
  const rnd = mulberry32(7);

  // Classic faded yellow-cream painted tin/wood street menu board
  ctx.fillStyle = '#f5e29e';
  ctx.fillRect(0, 0, 512, 640);

  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(95, 72, 24, 0.05)';
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 640, 12 + rnd() * 35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#b81d18';
  ctx.lineWidth = 12;
  roundRect(ctx, 18, 18, 476, 604, 12);
  ctx.stroke();

  ctx.fillStyle = '#c41812';
  ctx.textAlign = 'center';
  ctx.font = '800 50px "Baloo 2", "Be Vietnam Pro", sans-serif';
  ctx.fillText('BẢNG GIÁ', 256, 86);

  ctx.strokeStyle = '#1b4f8c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(74, 118);
  ctx.lineTo(438, 118);
  ctx.stroke();

  const items: [string, string][] = [
    ['Trứng mỡ hành', '23k'],
    ['Xúc xích trứng', '29k'],
    ['Tép khô giòn', '30k'],
    ['Phô mai béo', '34k'],
    ['Chà bông đầy', '36k'],
    ['Thập cẩm VIP', '45k'],
  ];

  ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
  items.forEach(([name, price], i) => {
    const y = 182 + i * 64;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#241c14';
    ctx.fillText(name, 48, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c41812';
    ctx.fillText(price, 464, y);
    ctx.fillStyle = 'rgba(27, 79, 140, 0.22)';
    ctx.fillRect(48, y + 18, 416, 2);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#123e75';
  ctx.font = '800 25px "Be Vietnam Pro", sans-serif';
  ctx.fillText('NƯỚNG THAN • BAO GIÒN', 256, 580);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGachBongTexture(): WoodMaterialSet {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rnd = mulberry32(88);

  ctx.fillStyle = '#d4ccb8';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#bbb';
  bctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const s = 512 / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x0 = tx * s;
      const y0 = ty * s;
      const cx = x0 + s / 2;
      const cy = y0 + s / 2;

      // Retro faded cream & teal/terracotta cement tile ("gạch bông")
      ctx.fillStyle = '#ded5c1';
      ctx.fillRect(x0 + 2, y0 + 2, s - 4, s - 4);

      ctx.fillStyle = '#4e7974';
      ctx.beginPath();
      ctx.moveTo(cx, y0 + 14);
      ctx.lineTo(x0 + s - 14, cy);
      ctx.lineTo(cx, y0 + s - 14);
      ctx.lineTo(x0 + 14, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#b45a46';
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e7dfc9';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();

      // Grout lines & mild aging wear
      ctx.strokeStyle = 'rgba(42, 38, 34, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0, y0, s, s);

      bctx.strokeStyle = '#333';
      bctx.lineWidth = 5;
      bctx.strokeRect(x0, y0, s, s);
    }
  }
  // Subtle dirt speckles
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(50,45,38,0.09)' : 'rgba(255,250,240,0.06)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 3, 3);
  }
  return {
    map: makeTex(c, 4, 2, true),
    bumpMap: makeTex(bc, 4, 2, false),
  };
}

export function createAsphaltTexture(): WoodMaterialSet {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rnd = mulberry32(101);

  ctx.fillStyle = '#3a3b42';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const v = 42 + Math.floor(rnd() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v + 5})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 2, 2 + rnd() * 2);
    const bv = 100 + Math.floor(rnd() * 75);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(rnd() * 512, rnd() * 512, 2, 2);
  }
  // Subtle asphalt cracks
  ctx.strokeStyle = 'rgba(20,20,24,0.55)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    let x = rnd() * 512;
    let y = rnd() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (rnd() - 0.5) * 60;
      y += 20 + rnd() * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return {
    map: makeTex(c, 7, 7, true),
    bumpMap: makeTex(bc, 7, 7, false),
  };
}

export function createWallPlasterTexture(baseHex = '#568079', mossHex = '#374736', seed = 55): WoodMaterialSet {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rnd = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#888';
  bctx.fillRect(0, 0, 512, 512);

  // Damp moss/weathering gradient along bottom of wall (classic Vietnamese street plaster!)
  const mg = ctx.createLinearGradient(0, 290, 0, 512);
  mg.addColorStop(0, 'rgba(42,56,40,0)');
  mg.addColorStop(1, mossHex);
  ctx.fillStyle = mg;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(0, 290, 512, 222);
  ctx.globalAlpha = 1;

  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,245,0.04)';
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 512, 8 + rnd() * 28, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint plaster cracks
  ctx.strokeStyle = 'rgba(28, 32, 28, 0.32)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    let x = 40 + rnd() * 432;
    let y = 40 + rnd() * 350;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rnd() - 0.5) * 35;
      y += 12 + rnd() * 28;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return {
    map: makeTex(c, 1, 1, true),
    bumpMap: makeTex(bc, 1, 1, false),
  };
}

export function createCorrugatedMetalTexture(): WoodMaterialSet {
  const [c, ctx] = makeCanvas(512, 256);
  const [bc, bctx] = makeCanvas(512, 256);
  const rnd = mulberry32(63);

  const ribs = 16;
  const rw = 512 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const g = ctx.createLinearGradient(x, 0, x + rw, 0);
    g.addColorStop(0, '#5a6b7a');
    g.addColorStop(0.5, '#8295a6');
    g.addColorStop(1, '#4c5b69');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, rw + 1, 256);

    const bg = bctx.createLinearGradient(x, 0, x + rw, 0);
    bg.addColorStop(0, '#444');
    bg.addColorStop(0.5, '#ddd');
    bg.addColorStop(1, '#444');
    bctx.fillStyle = bg;
    bctx.fillRect(x, 0, rw + 1, 256);
  }
  // Rust streaks along weathered tôn edge
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = 'rgba(130, 68, 32, 0.22)';
    ctx.fillRect(rnd() * 512, 160 + rnd() * 96, 4 + rnd() * 14, 10 + rnd() * 48);
  }
  return {
    map: makeTex(c, 2, 1, true),
    bumpMap: makeTex(bc, 2, 1, false),
  };
}

export function createPoleFlyersTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rnd = mulberry32(14);
  // Concrete pole base
  ctx.fillStyle = '#7e807d';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(rnd() * 256, rnd() * 512, 3, 3);
  }
  // Iconic Vietnamese "Khoan cắt bê tông" & "Vay vốn" flyers plastered on pole!
  const flyers: [number, number, string, string, string][] = [
    [24, 150, '#fff7cc', '#c92a2a', 'KHOAN CẮT\nBÊ TÔNG'],
    [124, 210, '#e6fcf5', '#1864ab', 'VAY VỐN\nNHANH'],
    [40, 285, '#fff0f6', '#a61e4d', 'HÚT HẦM\nCẦU 24/7'],
    [110, 355, '#fff9db', '#d9480f', 'KHOAN CẮT\n09xx.xxx'],
  ];
  flyers.forEach(([x, y, bg, fg, txt]) => {
    ctx.save();
    ctx.translate(x + 48, y + 32);
    ctx.rotate((rnd() - 0.5) * 0.14);
    ctx.fillStyle = bg;
    ctx.fillRect(-48, -30, 96, 60);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 3;
    ctx.strokeRect(-44, -26, 88, 52);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
    txt.split('\n').forEach((line, li) => ctx.fillText(line, 0, -4 + li * 16));
    ctx.restore();
  });
  return makeTex(c, 1, 1, true);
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

export function createQrStandTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 320);
  const rnd = mulberry32(888);
  // Crisp white acrylic VietQR stand
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 256, 54);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 50, 256, 6);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px "Be Vietnam Pro", sans-serif';
  ctx.fillText('VIETQR', 128, 36);

  // QR matrix box
  const qx = 46;
  const qy = 74;
  const qs = 164;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qx - 6, qy - 6, qs + 12, qs + 12);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(qx - 6, qy - 6, qs + 12, qs + 12);

  const cells = 15;
  const cs = qs / cells;
  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      const inCorner =
        (r < 4 && col < 4) || (r < 4 && col >= cells - 4) || (r >= cells - 4 && col < 4);
      if (inCorner || rnd() > 0.48) {
        ctx.fillRect(qx + col * cs + 1, qy + r * cs + 1, cs - 2, cs - 2);
      }
    }
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 18px "Be Vietnam Pro", sans-serif';
  ctx.fillText('NGUYEN THI TUYEN', 128, 272);
  ctx.fillStyle = '#15803d';
  ctx.font = '700 15px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Quét mã chuyển khoản', 128, 298);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShopSignTexture(
  title: string,
  subtitle: string,
  bgHex = '#f5cb3e',
  fgHex = '#b31b15',
  borderHex = '#14549c',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 124);

  ctx.textAlign = 'center';
  ctx.fillStyle = fgHex;
  ctx.font = '900 40px "Be Vietnam Pro", sans-serif';
  ctx.fillText(title, 256, 78);
  ctx.fillStyle = borderHex;
  ctx.font = '800 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText(subtitle, 256, 120);

  // Light weathering flecks
  const rnd = mulberry32(title.length * 31 + subtitle.length);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(40,30,15,0.08)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(rnd() * 512, rnd() * 160, 4 + rnd() * 12, 2 + rnd() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSidewalkTexture(): WoodMaterialSet {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rnd = mulberry32(204);

  ctx.fillStyle = '#73746d';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#888';
  bctx.fillRect(0, 0, 512, 512);

  const n = 4;
  const step = 512 / n;
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      const v = 104 + Math.floor(rnd() * 18);
      ctx.fillStyle = `rgb(${v + 4},${v + 2},${v - 4})`;
      ctx.fillRect(col * step + 3, r * step + 3, step - 6, step - 6);
      bctx.fillStyle = '#999';
      bctx.fillRect(col * step + 3, r * step + 3, step - 6, step - 6);
      ctx.strokeStyle = 'rgba(35, 42, 32, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(col * step, r * step, step, step);
    }
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rnd() > 0.6 ? 'rgba(42,58,34,0.12)' : 'rgba(20,20,20,0.08)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 5, 3 + rnd() * 5);
  }
  return {
    map: makeTex(c, 16, 2, true),
    bumpMap: makeTex(bc, 16, 2, false),
  };
}

export function createIronGateTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#181c20';
  ctx.fillRect(0, 0, 256, 256);
  // Teal/green scissor accordion lattice bars
  ctx.strokeStyle = '#3f6e62';
  ctx.lineWidth = 7;
  for (let x = 16; x < 256; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = '#538a7b';
  ctx.lineWidth = 4;
  for (let y = -128; y < 384; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 128);
    ctx.moveTo(256, y);
    ctx.lineTo(0, y + 128);
    ctx.stroke();
  }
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
