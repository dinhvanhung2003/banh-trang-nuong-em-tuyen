import * as THREE from 'three';

export interface CorgiCallbacks {
  onBark: (hungry: boolean) => void;
  onPetted: () => void;
  onEatStart: () => void;
  onAte: () => void;
}

type CorgiState = 'idle' | 'walk' | 'happy' | 'eat' | 'beg';

const CART = { minX: -2.2, maxX: 2.2, minZ: -1.0, maxZ: 1.0 };
const BOUNDS = { minX: -3.9, maxX: 3.9, minZ: -2.6, maxZ: 2.6 };
export const BOWL_POS = new THREE.Vector3(-2.55, 0, -0.95);

export function insideCart(x: number, z: number, pad = 0): boolean {
  return x > CART.minX - pad && x < CART.maxX + pad && z > CART.minZ - pad && z < CART.maxZ + pad;
}

function segmentHitsCart(a: THREE.Vector3, b: THREE.Vector3): boolean {
  const steps = 32;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (insideCart(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return true;
  }
  return false;
}

// Shortest path around the cart via its 4 padded corners (tiny Dijkstra).
function planPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  if (!segmentHitsCart(from, to)) return [to.clone()];
  const cx = CART.maxX + 0.35;
  const cz = CART.maxZ + 0.35;
  const nodes = [
    from.clone(),
    new THREE.Vector3(-cx, 0, -cz),
    new THREE.Vector3(cx, 0, -cz),
    new THREE.Vector3(cx, 0, cz),
    new THREE.Vector3(-cx, 0, cz),
    to.clone(),
  ];
  const n = nodes.length;
  const dist = new Array<number>(n).fill(Infinity);
  const prev = new Array<number>(n).fill(-1);
  const done = new Array<boolean>(n).fill(false);
  dist[0] = 0;
  for (let it = 0; it < n; it++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity) break;
    done[u] = true;
    for (let v = 0; v < n; v++) {
      if (done[v] || v === u || segmentHitsCart(nodes[u], nodes[v])) continue;
      const d = dist[u] + nodes[u].distanceTo(nodes[v]);
      if (d < dist[v]) {
        dist[v] = d;
        prev[v] = u;
      }
    }
  }
  if (prev[n - 1] < 0) return [to.clone()];
  const path: THREE.Vector3[] = [];
  for (let v = n - 1; v > 0; v = prev[v]) path.unshift(nodes[v]);
  return path;
}

function randomWanderPoint(): THREE.Vector3 {
  for (let i = 0; i < 24; i++) {
    let x: number;
    let z: number;
    if (Math.random() < 0.6) {
      x = (Math.random() < 0.5 ? -1 : 1) * (2.45 + Math.random() * 1.3);
      z = -2.4 + Math.random() * 2.2;
    } else {
      x = BOUNDS.minX + Math.random() * (BOUNDS.maxX - BOUNDS.minX);
      z = -2.5 + Math.random() * 1.3;
    }
    if (!insideCart(x, z, 0.25)) return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(-2.4, 0, -1.6);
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

function createFurTextures(
  baseHex: string,
  highlightHex: string,
  shadowHex: string,
  seed: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;

  const rnd = mulberry32(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Soft directional plush hair strands + slight coat color variation
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const len = 6 + rnd() * 10;
    const tilt = (rnd() - 0.5) * 4;
    const pick = rnd();
    ctx.strokeStyle = pick > 0.62 ? highlightHex : pick < 0.28 ? shadowHex : baseHex;
    ctx.globalAlpha = 0.26 + rnd() * 0.28;
    ctx.lineWidth = 1.1 + rnd() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tilt, y + len);
    ctx.stroke();

    const bv = Math.floor(95 + rnd() * 85);
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.32;
    bctx.lineWidth = 1.2;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + tilt, y + len);
    bctx.stroke();
  }
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

function createBandanaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cf2e2e';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle polka dots + cute golden trim stripe
  ctx.fillStyle = '#fff5e6';
  for (let y = 16; y < 112; y += 26) {
    for (let x = (y % 52 === 16 ? 16 : 30); x < 120; x += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(0, 112, 128, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDogBowlTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2b70c9';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1e5094';
  ctx.fillRect(0, 102, 256, 26);

  // Cute white paw emblem painted on front of bowl
  ctx.fillStyle = '#fff8eb';
  const cx = 128;
  const cy = 62;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [ox, oy] of [[-14, -7], [-5, -13], [5, -13], [14, -7]]) {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEarShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.5, 0);
  s.quadraticCurveTo(-w * 0.52, h * 0.62, -w * 0.14, h * 0.94);
  s.quadraticCurveTo(0, h * 1.03, w * 0.14, h * 0.94);
  s.quadraticCurveTo(w * 0.52, h * 0.62, w * 0.5, 0);
  s.quadraticCurveTo(0, -w * 0.12, -w * 0.5, 0);
  return s;
}

export class Corgi {
  readonly group = new THREE.Group();
  readonly bowl = new THREE.Group();
  readonly hitbox: THREE.Mesh;
  readonly bowlHitbox: THREE.Mesh;
  hunger = 0.35;
  private readonly cb: CorgiCallbacks;
  private readonly model = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly earL = new THREE.Group();
  private readonly earR = new THREE.Group();
  private readonly eyeGroups: THREE.Group[] = [];
  private readonly happyEyeArcs: THREE.Mesh[] = [];
  private readonly jawGroup = new THREE.Group();
  private readonly tongue: THREE.Mesh;
  private readonly tail = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  private readonly legBaseY = [0.145, 0.145, 0.145, 0.145];
  private readonly kibble = new THREE.Group();
  private state: CorgiState = 'idle';
  private stateTimer = 2;
  private path: THREE.Vector3[] = [];
  private speed = 0.8;
  private onArrive: (() => void) | null = null;
  private faceTarget: THREE.Vector3 | null = null;
  private yaw = 0;
  private walkPhase = 0;
  private barkAnim = 0;
  private barkTimer = 12;
  private begTimer = 0;
  private blinkTimer = 2.4;
  private sitWanted = false;
  private sitAmount = 0;
  private bowlFilled = false;

  constructor(cb: CorgiCallbacks) {
    this.cb = cb;

    const gingerTex = createFurTextures('#e08434', '#f2a559', '#b85c19', 77);
    const saddleTex = createFurTextures('#c46722', '#de8038', '#9c4810', 88);
    const creamTex = createFurTextures('#fff4e3', '#ffffff', '#edd8be', 99);

    const fur = new THREE.MeshStandardMaterial({
      map: gingerTex.map,
      bumpMap: gingerTex.bumpMap,
      bumpScale: 0.006,
      roughness: 0.78,
    });
    const saddleFur = new THREE.MeshStandardMaterial({
      map: saddleTex.map,
      bumpMap: saddleTex.bumpMap,
      bumpScale: 0.006,
      roughness: 0.80,
    });
    const whiteFur = new THREE.MeshStandardMaterial({
      map: creamTex.map,
      bumpMap: creamTex.bumpMap,
      bumpScale: 0.005,
      roughness: 0.84,
    });
    const tanPipMat = new THREE.MeshStandardMaterial({ color: 0xf7cf9c, roughness: 0.75 });
    const eyeDark = new THREE.MeshStandardMaterial({ color: 0x16100e, roughness: 0.08, metalness: 0.06 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x1a1313, roughness: 0.14, metalness: 0.08 });
    const pinkSkin = new THREE.MeshStandardMaterial({ color: 0xff8ea6, roughness: 0.55 });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xf497a9, roughness: 0.68 });
    const bandanaMat = new THREE.MeshStandardMaterial({ map: createBandanaTexture(), roughness: 0.74, side: THREE.DoubleSide });

    // --- Body Group (pivots cleanly when sitting!) ---
    this.bodyGroup.position.set(0, 0.235, 0);
    this.model.add(this.bodyGroup);

    // Sculpted Pembroke Corgi torso via Lathe profile (chest -> slight waist -> plush loaf rump)
    const torsoPts = [
      new THREE.Vector2(0.0, -0.255),
      new THREE.Vector2(0.085, -0.235),
      new THREE.Vector2(0.132, -0.175),
      new THREE.Vector2(0.128, -0.06),
      new THREE.Vector2(0.122, 0.04),
      new THREE.Vector2(0.138, 0.155),
      new THREE.Vector2(0.112, 0.225),
      new THREE.Vector2(0.0, 0.245),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
    torsoGeo.rotateX(Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, fur);
    torso.scale.set(1.12, 0.96, 1.0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyGroup.add(torso);

    // Warm cinnamon-sable back coat blanket
    const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.26, 8, 16), saddleFur);
    saddle.rotation.x = Math.PI / 2;
    saddle.position.set(0, 0.032, -0.02);
    saddle.scale.set(1.06, 0.85, 1);
    this.bodyGroup.add(saddle);

    // Signature adorable heart-shaped fluffy Corgi butt ("mông trái tim")!
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), fur);
      cheek.position.set(0.052 * s, 0.012, -0.195);
      cheek.scale.set(0.92, 0.95, 1.08);
      cheek.castShadow = true;
      const creamFluff = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 10), whiteFur);
      creamFluff.position.set(0.046 * s, -0.032, -0.215);
      creamFluff.scale.set(0.92, 0.88, 0.85);
      this.bodyGroup.add(cheek, creamFluff);
    }

    // Creamy fluffy belly & protruding fluffy chest bib ("yếm ngực bông")
    const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 8, 14), whiteFur);
    belly.rotation.x = Math.PI / 2;
    belly.position.set(0, -0.052, 0.01);
    belly.scale.set(1.05, 0.72, 1);
    const chestBib = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 14), whiteFur);
    chestBib.position.set(0, -0.015, 0.175);
    chestBib.scale.set(1.02, 1.05, 0.88);
    chestBib.castShadow = true;
    const ruffLower = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), whiteFur);
    ruffLower.position.set(0, -0.055, 0.215);
    ruffLower.scale.set(1.05, 0.82, 0.75);
    this.bodyGroup.add(belly, chestBib, ruffLower);

    // Classic Red Polka-Dot Bandana Scarf + Collar + Dangling Brass Bell ("VÀNG")
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.015, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xc92626, roughness: 0.45 }),
    );
    collar.position.set(0, 0.078, 0.205);
    collar.rotation.x = Math.PI / 2 - 0.56;
    this.bodyGroup.add(collar);

    const bandanaShape = new THREE.Shape();
    bandanaShape.moveTo(-0.075, 0);
    bandanaShape.lineTo(0.075, 0);
    bandanaShape.quadraticCurveTo(0.04, -0.075, 0, -0.105);
    bandanaShape.quadraticCurveTo(-0.04, -0.075, -0.075, 0);
    const bandana = new THREE.Mesh(new THREE.ShapeGeometry(bandanaShape), bandanaMat);
    bandana.position.set(0, 0.042, 0.295);
    bandana.rotation.x = -0.32;
    this.bodyGroup.add(bandana);

    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.020, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffd43b, metalness: 0.85, roughness: 0.22 }),
    );
    bell.position.set(0, 0.026, 0.305);
    this.bodyGroup.add(bell);

    // Fluffy White-Tipped Bobtail ("Đuôi bông tròn")
    this.tail.position.set(0, 0.072, -0.25);
    const tailBase = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), fur);
    tailBase.scale.set(0.95, 0.92, 1.22);
    tailBase.position.set(0, 0.015, -0.025);
    tailBase.castShadow = true;
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), whiteFur);
    tailTip.position.set(0, 0.032, -0.068);
    this.tail.add(tailBase, tailTip);
    this.bodyGroup.add(this.tail);

    // --- Articulated Stubby Corgi Legs with Haunches & Sculpted 3-Toe Paws ---
    const legSpecs: { x: number; z: number; isHind: boolean }[] = [
      { x: -0.078, z: 0.165, isHind: false },
      { x: 0.078, z: 0.165, isHind: false },
      { x: -0.088, z: -0.175, isHind: true },
      { x: 0.088, z: -0.175, isHind: true },
    ];
    legSpecs.forEach(({ x, z, isHind }) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.145, z);

      if (isHind) {
        // Plump furry drumstick haunch
        const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), fur);
        haunch.scale.set(0.86, 1.05, 1.12);
        haunch.position.set(0, -0.02, 0.005);
        haunch.castShadow = true;
        pivot.add(haunch);
      }

      const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.075, 12), fur);
      upperLeg.position.y = -0.038;
      upperLeg.castShadow = true;

      // Snowy white Corgi sock + chubby 3-toe paw sitting flush at y = -0.145 (ground 0)
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.034, 0.052, 12), whiteFur);
      sock.position.y = -0.095;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), whiteFur);
      paw.position.set(0, -0.126, 0.015);
      paw.scale.set(0.98, 0.50, 1.25);
      paw.castShadow = true;
      pivot.add(upperLeg, sock, paw);

      for (const tx of [-0.018, 0, 0.018]) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), whiteFur);
        toe.position.set(tx, -0.132, 0.048 - Math.abs(tx) * 0.25);
        toe.scale.set(0.88, 0.72, 1.1);
        pivot.add(toe);
      }

      this.model.add(pivot);
      this.legs.push(pivot);
    });

    // --- Hyper-Cute Expressive Foxy Corgi Head ---
    this.head.position.set(0, 0.148, 0.255);
    this.bodyGroup.add(this.head);

    // Broad warm ginger skull + fluffy white cheek ruffs
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 16), fur);
    skull.scale.set(1.06, 0.96, 1.0);
    skull.castShadow = true;
    this.head.add(skull);

    for (const s of [-1, 1]) {
      const cheekRuff = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), whiteFur);
      cheekRuff.position.set(0.078 * s, -0.036, 0.018);
      cheekRuff.scale.set(0.92, 0.88, 0.95);
      this.head.add(cheekRuff);

      // Cute cream-tan eyebrow pip ("chấm 4 mắt")!
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), tanPipMat);
      brow.position.set(0.044 * s, 0.056, 0.095);
      brow.scale.set(1.15, 0.78, 0.55);
      brow.rotation.z = -0.22 * s;
      this.head.add(brow);
    }

    // Signature Corgi White Forehead Blaze + Cream Chin & Fluffy Muzzle Puffs (`:3`)
    const blaze = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.058, 6, 10), whiteFur);
    blaze.position.set(0, 0.045, 0.104);
    blaze.rotation.x = -0.45;
    blaze.scale.set(0.92, 1, 0.45);
    this.head.add(blaze);

    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.055, 8, 12), whiteFur);
    noseBridge.rotation.x = Math.PI / 2 - 0.15;
    noseBridge.position.set(0, -0.028, 0.118);
    noseBridge.scale.set(1.06, 0.88, 1);
    this.head.add(noseBridge);

    for (const s of [-1, 1]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), whiteFur);
      puff.position.set(0.026 * s, -0.046, 0.136);
      puff.scale.set(1.02, 0.82, 0.96);
      this.head.add(puff);
    }

    // Glossy wet rounded-triangle black puppy nose!
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), noseMat);
    nose.position.set(0, -0.020, 0.172);
    nose.scale.set(1.18, 0.86, 0.82);
    this.head.add(nose);
    const noseShine = new THREE.Mesh(
      new THREE.SphereGeometry(0.0055, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    noseShine.position.set(-0.006, -0.013, 0.186);
    this.head.add(noseShine);

    // Big Sparkling Puppy Eyes + Happy Squint Arcs (`^ ^` when petted!)
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const s of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(0.052 * s, 0.022, 0.098);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 12), eyeDark);
      eye.scale.set(1.0, 1.08, 0.72);
      const glintBig = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 8, 8), shineMat);
      glintBig.position.set(-0.006, 0.007, 0.014);
      const glintSmall = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), shineMat);
      glintSmall.position.set(0.006, -0.005, 0.0145);
      eyeGroup.add(eye, glintBig, glintSmall);
      this.head.add(eyeGroup);
      this.eyeGroups.push(eyeGroup);

      // Cute happy squint crescent (`^`) shown when petted!
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0042, 6, 12, Math.PI), eyeDark);
      arc.position.set(0.052 * s, 0.020, 0.112);
      arc.visible = false;
      this.head.add(arc);
      this.happyEyeArcs.push(arc);
    }

    // Large Rounded-Triangle Radar Corgi Ears (smooth beveled ExtrudeGeometry, animated!)
    const outerEarGeo = new THREE.ExtrudeGeometry(createEarShape(0.088, 0.132), {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.010,
      bevelSize: 0.008,
      bevelSegments: 3,
    });
    outerEarGeo.center();
    outerEarGeo.translate(0, 0.052, 0);

    const innerEarGeo = new THREE.ExtrudeGeometry(createEarShape(0.056, 0.095), {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    innerEarGeo.center();
    innerEarGeo.translate(0, 0.044, 0.009);

    for (const [s, earGrp] of [
      [-1, this.earL],
      [1, this.earR],
    ] as [number, THREE.Group][]) {
      earGrp.position.set(0.068 * s, 0.068, -0.01);
      earGrp.rotation.set(0.10, -0.18 * s, -0.36 * s);
      const outer = new THREE.Mesh(outerEarGeo, fur);
      outer.castShadow = true;
      const inner = new THREE.Mesh(innerEarGeo, innerEarMat);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), whiteFur);
      tuft.position.set(-0.012 * s, 0.012, 0.015);
      tuft.scale.set(1.1, 0.7, 0.6);
      earGrp.add(outer, inner, tuft);
      this.head.add(earGrp);
    }

    // Hinged Lower Jaw + Plush Rounded Pink Tongue (bounces cheerfully when panting!)
    this.jawGroup.position.set(0, -0.058, 0.088);
    const chin = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.042, 6, 10), whiteFur);
    chin.rotation.x = Math.PI / 2;
    chin.position.set(0, -0.008, 0.036);
    chin.scale.set(1.05, 0.6, 1);
    const mouthDark = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.008, 0.045),
      new THREE.MeshBasicMaterial({ color: 0x3b1216 }),
    );
    mouthDark.position.set(0, 0.002, 0.038);
    this.jawGroup.add(chin, mouthDark);

    this.tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.032, 6, 10), pinkSkin);
    this.tongue.rotation.x = Math.PI / 2 + 0.35;
    this.tongue.scale.set(1.05, 0.45, 1.0);
    this.tongue.position.set(0, -0.006, 0.068);
    this.tongue.visible = false;
    this.jawGroup.add(this.tongue);
    this.head.add(this.jawGroup);

    this.model.add(this.bodyGroup);
    this.group.add(this.model);

    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.58, 0.85),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitbox.position.y = 0.28;
    this.hitbox.userData = { action: 'dog' };
    this.group.add(this.hitbox);
    this.group.position.set(-2.4, 0, -1.6);

    // --- Upgraded Cute Enamel Dog Food Bowl + Bone Biscuit Treat ---
    this.bowl.position.copy(BOWL_POS);
    const bowlMat = new THREE.MeshStandardMaterial({
      map: createDogBowlTexture(),
      roughness: 0.24,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const bowlWall = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.10, 0.064, 24, 1, true), bowlMat);
    bowlWall.position.y = 0.032;
    bowlWall.rotation.y = Math.PI;
    bowlWall.castShadow = true;
    const bowlBase = new THREE.Mesh(
      new THREE.CircleGeometry(0.10, 22),
      new THREE.MeshStandardMaterial({ color: 0xf8f3e8, roughness: 0.28 }),
    );
    bowlBase.rotation.x = -Math.PI / 2;
    bowlBase.position.y = 0.008;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.011, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.25 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.064;
    this.bowl.add(bowlWall, bowlBase, rim);

    const kibbleMat = new THREE.MeshStandardMaterial({ color: 0x8c5527, roughness: 0.72 });
    const kibbleDarkMat = new THREE.MeshStandardMaterial({ color: 0x693a17, roughness: 0.78 });
    for (let i = 0; i < 20; i++) {
      const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.016, 1), i % 2 === 0 ? kibbleMat : kibbleDarkMat);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.075;
      k.scale.set(1.1, 0.72, 1.0);
      k.position.set(Math.cos(a) * r, 0.026 + Math.random() * 0.022, Math.sin(a) * r);
      this.kibble.add(k);
    }
    // Cute golden bone-shaped dog biscuit perched right on top!
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xe6b97a, roughness: 0.8 });
    const boneMid = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, 0.018), boneMat);
    boneMid.position.set(0, 0.054, 0);
    boneMid.rotation.y = 0.5;
    this.kibble.add(boneMid);
    for (const [bx, bz] of [[-0.026, -0.01], [-0.026, 0.01], [0.026, -0.01], [0.026, 0.01]]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), boneMat);
      knob.position.set(bx, 0, bz);
      boneMid.add(knob);
    }
    this.kibble.visible = false;
    this.bowl.add(this.kibble);

    this.bowlHitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.2, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.bowlHitbox.position.y = 0.1;
    this.bowlHitbox.userData = { action: 'dogBowl' };
    this.bowl.add(this.bowlHitbox);
  }

  isHungry(): boolean {
    return this.hunger > 0.7;
  }

  headWorldPos(out: THREE.Vector3): THREE.Vector3 {
    return this.head.getWorldPosition(out);
  }

  comeToPet(spot: THREE.Vector3, facePoint: THREE.Vector3): void {
    if (this.state === 'eat') return;
    this.sitWanted = false;
    this.goTo(spot, 2.0, () => this.startHappy(true), facePoint);
  }

  feed(): void {
    this.bowlFilled = true;
    this.kibble.visible = true;
    this.sitWanted = false;
    if (this.state === 'eat') return;
    const spot = BOWL_POS.clone().add(new THREE.Vector3(0, 0, -0.28));
    this.goTo(
      spot,
      2.0,
      () => {
        this.state = 'eat';
        this.stateTimer = 3.2;
        this.cb.onEatStart();
      },
      BOWL_POS.clone(),
    );
  }

  bark(): void {
    if (this.state === 'eat') return;
    this.barkAnim = 0.55;
    this.barkTimer = 14 + Math.random() * 12;
    this.cb.onBark(this.isHungry());
  }

  update(dt: number, time: number, active: boolean): void {
    if (active) this.hunger = Math.min(1, this.hunger + dt / 120);
    this.barkAnim = Math.max(0, this.barkAnim - dt);
    let moving = false;
    let wag = 7;

    switch (this.state) {
      case 'idle':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.sitWanted = false;
          if (active && this.isHungry() && !this.bowlFilled) {
            const spot = BOWL_POS.clone().add(new THREE.Vector3(0.15, 0, -0.3));
            this.goTo(spot, 0.9, () => {
              this.state = 'beg';
              this.begTimer = 1.2;
            }, BOWL_POS.clone());
          } else {
            this.goTo(randomWanderPoint(), 0.78, null, null);
          }
        }
        break;
      case 'walk': {
        moving = true;
        this.sitWanted = false;
        wag = 12;
        const target = this.path[0];
        if (!target) {
          this.arrive();
          break;
        }
        const pos = this.group.position;
        const dx = target.x - pos.x;
        const dz = target.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.05) {
          this.path.shift();
          if (this.path.length === 0) this.arrive();
          break;
        }
        const step = Math.min(dist, this.speed * dt);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        this.turnToward(Math.atan2(dx, dz), dt * 10);
        break;
      }
      case 'happy':
        wag = 26;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.sitWanted = Math.random() < 0.4;
          this.stateTimer = 1.8 + Math.random() * 2.2;
        }
        break;
      case 'eat':
        wag = 16;
        this.sitWanted = false;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.hunger = 0;
          this.bowlFilled = false;
          this.kibble.visible = false;
          this.cb.onAte();
          this.startHappy(false);
        }
        break;
      case 'beg':
        wag = 8;
        this.sitWanted = true;
        this.begTimer -= dt;
        if (this.begTimer <= 0) {
          this.begTimer = 7;
          this.bark();
        }
        if (!this.isHungry()) {
          this.state = 'idle';
          this.sitWanted = false;
          this.stateTimer = 1;
        }
        break;
    }

    if (active && (this.state === 'idle' || this.state === 'walk')) {
      this.barkTimer -= dt;
      if (this.barkTimer <= 0) this.bark();
    }
    if (!moving && this.faceTarget) {
      const p = this.group.position;
      this.turnToward(Math.atan2(this.faceTarget.x - p.x, this.faceTarget.z - p.z), dt * 8);
    }
    this.group.rotation.y = this.yaw;

    // Smooth sitting transition for begging / cozy lounging
    const targetSit = this.sitWanted || this.state === 'happy' ? (this.state === 'happy' ? 0.55 : 1) : 0;
    this.sitAmount += (targetSit - this.sitAmount) * Math.min(1, dt * 7);

    this.walkPhase += dt * (moving ? this.speed * 14 : 0);
    const swing = moving ? Math.sin(this.walkPhase) * 0.72 : 0;
    this.legs[0].rotation.x = swing + 0.14 * this.sitAmount;
    this.legs[1].rotation.x = -swing + 0.14 * this.sitAmount;
    this.legs[2].rotation.x = -swing - 1.24 * this.sitAmount;
    this.legs[3].rotation.x = swing - 1.24 * this.sitAmount;
    this.legs[0].position.y = this.legBaseY[0] + 0.01 * this.sitAmount;
    this.legs[1].position.y = this.legBaseY[1] + 0.01 * this.sitAmount;
    this.legs[2].position.y = this.legBaseY[2] - 0.055 * this.sitAmount;
    this.legs[3].position.y = this.legBaseY[3] - 0.055 * this.sitAmount;

    // Playful loaf butt wiggle + bobtail wagging
    this.bodyGroup.rotation.x = -0.28 * this.sitAmount;
    this.bodyGroup.position.y = 0.235 - 0.032 * this.sitAmount;
    this.bodyGroup.rotation.z = this.state === 'happy' ? Math.sin(time * 16) * 0.06 : 0;
    this.tail.rotation.y = Math.sin(time * wag) * 0.65;
    this.tail.rotation.x = this.state === 'happy' ? 0.25 + Math.sin(time * 16) * 0.15 : 0;

    // Head pose: curious tilt when begging, bouncy when happy, munching when eating
    let headPitch = Math.sin(time * 1.3) * 0.05 + 0.24 * this.sitAmount;
    let hop = 0;
    if (this.state === 'happy') {
      hop = Math.abs(Math.sin(time * 11)) * 0.065;
      headPitch = -0.14 + 0.16 * this.sitAmount;
      this.head.rotation.z = Math.sin(time * 6) * 0.22;
    } else if (this.state === 'beg') {
      headPitch = -0.18 + 0.24 * this.sitAmount;
      this.head.rotation.z = Math.sin(time * 1.8) * 0.24; // Adorable puppy head tilt!
    } else {
      this.head.rotation.z += (Math.sin(time * 0.9) * 0.05 - this.head.rotation.z) * Math.min(1, dt * 6);
    }
    if (this.state === 'eat') headPitch = 0.56 + Math.sin(time * 12) * 0.12;
    if (this.barkAnim > 0) headPitch = -0.32 - Math.sin(this.barkAnim * 18) * 0.08;
    this.head.rotation.x = headPitch;
    this.model.position.y = hop + (moving ? Math.abs(Math.sin(this.walkPhase)) * 0.016 : 0);

    // Expressive ear twitches + cozy airplane-ears splay when happy!
    const earSplay = this.state === 'happy' ? 0.28 : this.barkAnim > 0 ? -0.12 : 0;
    const twitchL = Math.sin(time * 2.1) > 0.96 ? 0.16 : 0;
    const twitchR = Math.sin(time * 1.7 + 1.4) > 0.96 ? 0.16 : 0;
    this.earL.rotation.z = 0.36 + earSplay + twitchL;
    this.earR.rotation.z = -0.36 - earSplay - twitchR;
    this.earL.rotation.x = this.state === 'happy' ? -0.15 : 0.1;
    this.earR.rotation.x = this.state === 'happy' ? -0.15 : 0.1;

    // Natural eye blinking + happy `^ ^` squint when petted
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) this.blinkTimer = 2.4 + Math.random() * 2.8;
    const blinking = this.blinkTimer < 0.12;
    const squintHappy = this.state === 'happy';
    for (let i = 0; i < this.eyeGroups.length; i++) {
      this.eyeGroups[i].visible = !squintHappy;
      this.eyeGroups[i].scale.y = blinking ? 0.14 : 1;
      this.happyEyeArcs[i].visible = squintHappy;
    }

    // Smooth jaw bark + panting cute pink tongue!
    const panting = this.state === 'happy' || this.state === 'beg' || (moving && this.speed > 1.35);
    const mouthOpen =
      this.barkAnim > 0
        ? 0.22 + Math.abs(Math.sin(this.barkAnim * 18)) * 0.42
        : panting
          ? 0.16 + Math.sin(time * 16) * 0.04
          : 0.02;
    this.jawGroup.rotation.x = mouthOpen;
    this.tongue.visible = panting || this.barkAnim > 0;
    if (this.tongue.visible) {
      this.tongue.position.y = -0.008 + Math.sin(time * 16) * 0.004;
    }
  }

  private goTo(target: THREE.Vector3, speed: number, onArrive: (() => void) | null, face: THREE.Vector3 | null): void {
    const t = target.clone();
    t.y = 0;
    this.path = planPath(this.group.position, t);
    this.speed = speed;
    this.onArrive = onArrive;
    this.faceTarget = face;
    this.state = 'walk';
  }

  private startHappy(petted: boolean): void {
    this.state = 'happy';
    this.stateTimer = 2.0;
    if (petted) this.cb.onPetted();
  }

  private arrive(): void {
    const cb = this.onArrive;
    this.onArrive = null;
    this.state = 'idle';
    this.sitWanted = Math.random() < 0.45;
    this.stateTimer = 2.2 + Math.random() * 2.8;
    if (cb) cb();
  }

  private turnToward(target: number, k: number): void {
    let d = target - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, k);
  }
}
