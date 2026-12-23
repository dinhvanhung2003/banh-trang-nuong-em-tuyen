import * as THREE from 'three';
import {
  COOK_BURNT,
  COOK_GOLDEN_END,
  COOK_GOLDEN_START,
  INGREDIENTS,
} from '../constants';
import { createGlowSprite, createSmokeSprite } from '../textures';
import type { IngredientId } from '../types';
import { COUNTER_Y } from './environment';

const PAPER_RADIUS = 0.31;
const TEX_SIZE = 512;

export class RicePaperCooking {
  public readonly root = new THREE.Group();
  public readonly mesh: THREE.Mesh;
  public readonly hitMesh: THREE.Mesh;
  public readonly toppingsGroup = new THREE.Group();

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly basePositions: Float32Array;

  public cookProgress = 0; // 0 raw -> 0.64-0.90 golden -> 1.04 burnt
  public eggSpread = 0;
  public evenness = 0.45;
  public spinAngle = 0;
  public targetSpin = 0;
  public foldAmount = 0; // 0 flat -> 1 folded half-moon
  public counts: Record<IngredientId, number> = emptyCounts();
  private toastCanvas: HTMLCanvasElement;
  private toastCtx: CanvasRenderingContext2D;
  private lastToastStep = -1;
  private oilSpots: { x: number; y: number; r: number }[] = [];
  private eggDrops: { x: number; y: number }[] = [];
  private hasEgg = false;
  private eggYolkMesh: THREE.Mesh;
  private toppingMeshes: THREE.Object3D[] = [];

  // Shared micro-geometries for lush appetizing 3D toppings
  private static geoScallion = new THREE.CylinderGeometry(0.022, 0.022, 0.014, 9);
  private static geoSausage = new THREE.CylinderGeometry(0.042, 0.042, 0.016, 14);
  private static geoPork = new THREE.DodecahedronGeometry(0.017, 0);
  private static geoBeef = new THREE.BoxGeometry(0.052, 0.008, 0.014);
  private static geoCorn = new THREE.SphereGeometry(0.016, 8, 6);
  private static geoShrimp = new THREE.TorusGeometry(0.024, 0.011, 7, 12, Math.PI * 1.45);
  private static geoCheese = new THREE.BoxGeometry(0.038, 0.018, 0.034);
  private static geoFloss = new THREE.DodecahedronGeometry(0.028, 1);

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_SIZE;
    this.canvas.height = TEX_SIZE;
    this.ctx = this.canvas.getContext('2d')!;

    this.toastCanvas = document.createElement('canvas');
    this.toastCanvas.width = TEX_SIZE;
    this.toastCanvas.height = TEX_SIZE;
    this.toastCtx = this.toastCanvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;

    // Dense circular disc geometry so vertex folding looks smooth & crispy!
    const geo = new THREE.CircleGeometry(PAPER_RADIUS, 44, 0, Math.PI * 2);
    // Add radial subdivision rings using custom grid replacement via polar plane
    const ringGeo = buildSubdividedDisc(PAPER_RADIUS, 20, 40);
    geo.dispose();
    this.basePositions = new Float32Array(ringGeo.attributes.position.array);

    const mat = new THREE.MeshStandardMaterial({
      map: this.texture,
      roughness: 0.72,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(ringGeo, mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.root.add(this.mesh);

    // Subtle crisp paper rim shadow underneath + lift toppings clearly above disc!
    this.toppingsGroup.position.y = 0.015;
    this.root.add(this.toppingsGroup);

    // 3D glossy cracked egg yolk mound (shrinks/blends smoothly as you spread it!)
    this.eggYolkMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffb703,
        roughness: 0.14,
        metalness: 0.05,
        emissive: 0xff8800,
        emissiveIntensity: 0.12,
      }),
    );
    this.eggYolkMesh.scale.set(1, 0.45, 1);
    this.eggYolkMesh.position.y = 0.02;
    this.eggYolkMesh.visible = false;
    this.toppingsGroup.add(this.eggYolkMesh);

    // Invisible forgiving click/drag hit disc
    this.hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(PAPER_RADIUS + 0.06, PAPER_RADIUS + 0.06, 0.08, 24),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitMesh.position.y = 0.02;
    this.root.add(this.hitMesh);

    this.redrawSurface(true);
  }

  public reset(): void {
    this.cookProgress = 0;
    this.eggSpread = 0;
    this.evenness = 0.45;
    this.spinAngle = 0;
    this.targetSpin = 0;
    this.foldAmount = 0;
    this.counts = emptyCounts();
    this.lastToastStep = -1;
    this.oilSpots = [];
    this.eggDrops = [];
    this.hasEgg = false;
    this.eggYolkMesh.visible = false;
    this.eggYolkMesh.scale.set(1, 0.42, 1);

    for (const m of this.toppingMeshes) {
      this.toppingsGroup.remove(m);
    }
    this.toppingMeshes = [];
    this.toppingsGroup.visible = true;
    this.mesh.rotation.set(-Math.PI / 2, 0, 0);
    this.applyFoldGeometry(0);
    this.redrawSurface(true);
  }

  public addEgg(localX: number, localZ: number): void {
    const cx = localToTex(localX);
    const cy = localToTex(localZ);
    if (!this.hasEgg) {
      this.hasEgg = true;
      this.counts.egg = 1;
      this.eggYolkMesh.visible = true;
      this.eggYolkMesh.position.set(localX * 0.4, 0.018, localZ * 0.4);
      this.eggSpread = Math.max(this.eggSpread, 0.25);
    } else {
      this.spreadEgg(localX, localZ);
    }
    this.eggDrops.push({ x: cx, y: cy });
    this.redrawSurface(false);
  }

  public spreadEgg(localX: number, localZ: number): void {
    if (!this.hasEgg) {
      this.addEgg(localX, localZ);
      return;
    }
    const cx = localToTex(localX);
    const cy = localToTex(localZ);
    // Avoid spamming duplicate drops at identical point
    const prev = this.eggDrops[this.eggDrops.length - 1];
    if (prev && Math.hypot(cx - prev.x, cy - prev.y) < 12) return;
    this.eggDrops.push({ x: cx, y: cy });
    this.eggSpread = Math.min(1, this.eggSpread + 0.09);
    // Flatten yolk mound as egg mixes smoothly across rice paper
    const flat = 1 - this.eggSpread * 0.78;
    this.eggYolkMesh.scale.set(1 + this.eggSpread * 0.4, Math.max(0.08, 0.42 * flat), 1 + this.eggSpread * 0.4);
    if (this.eggSpread > 0.85) this.eggYolkMesh.visible = false;
    this.redrawSurface(false);
  }

  public addTopping(id: IngredientId, localX: number, localZ: number): boolean {
    if (id === 'egg') {
      this.addEgg(localX, localZ);
      return true;
    }

    // Clamp cleanly inside rice paper circle
    const r = Math.hypot(localX, localZ);
    let x = localX;
    let z = localZ;
    const maxR = PAPER_RADIUS * 0.82;
    if (r > maxR) {
      x = (x / r) * maxR;
      z = (z / r) * maxR;
    }

    this.counts[id] = (this.counts[id] || 0) + 1;

    if (id === 'chili' || id === 'mayo') {
      this.drawSauceRibbon(id, x, z);
      // Also spawn glossy 3D zig-zag sauce ribbon right above toppings so it POPS!
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 5; s++) {
        const sx = Math.max(-maxR, Math.min(maxR, x - 0.095 + s * 0.038));
        const sz = Math.max(-maxR, Math.min(maxR, z + (s % 2 === 0 ? -0.026 : 0.026)));
        pts.push(new THREE.Vector3(sx, 0.027, sz));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const sauceMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 0.0085, 7, false),
        new THREE.MeshStandardMaterial({
          color: id === 'chili' ? 0xd92626 : 0xfff4d1,
          roughness: 0.16,
          metalness: 0.06,
          emissive: id === 'chili' ? 0x6b0b0b : 0x3b3018,
          emissiveIntensity: 0.15,
        }),
      );
      this.toppingsGroup.add(sauceMesh);
      this.toppingMeshes.push(sauceMesh);
      return true;
    }

    if (id === 'pepper' || id === 'sate') {
      const cx = localToTex(x);
      const cy = localToTex(z);
      const tctx = this.toastCtx;
      if (id === 'pepper') {
        for (let k = 0; k < 28; k++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * 44;
          tctx.fillStyle = Math.random() > 0.35 ? 'rgba(38, 30, 24, 0.88)' : 'rgba(130, 118, 106, 0.8)';
          tctx.beginPath();
          tctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 2 + Math.random() * 2.2, 0, Math.PI * 2);
          tctx.fill();
        }
        const speckMat = new THREE.MeshStandardMaterial({ color: 0x332b24, roughness: 0.85 });
        for (let k = 0; k < 5; k++) {
          const sp = new THREE.Mesh(new THREE.DodecahedronGeometry(0.007, 0), speckMat);
          sp.position.set(x + (Math.random() - 0.5) * 0.11, 0.017, z + (Math.random() - 0.5) * 0.11);
          this.toppingsGroup.add(sp);
          this.toppingMeshes.push(sp);
        }
      } else {
        // Rich fiery orange-red satay chili oil brush + crushed chili seeds
        tctx.save();
        tctx.fillStyle = 'rgba(220, 62, 18, 0.42)';
        tctx.beginPath();
        tctx.ellipse(cx, cy, 42, 24, Math.random() * Math.PI, 0, Math.PI * 2);
        tctx.fill();
        for (let k = 0; k < 18; k++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * 36;
          tctx.fillStyle = k % 3 === 0 ? '#facc15' : '#b91c1c';
          tctx.fillRect(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 4.5, 3.5);
        }
        tctx.restore();
        const chiliMat = new THREE.MeshStandardMaterial({
          color: 0xd93818,
          roughness: 0.25,
          emissive: 0x6b1204,
          emissiveIntensity: 0.2,
        });
        for (let k = 0; k < 4; k++) {
          const flake = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.006, 0.016), chiliMat);
          flake.position.set(x + (Math.random() - 0.5) * 0.10, 0.018, z + (Math.random() - 0.5) * 0.10);
          flake.rotation.y = Math.random() * Math.PI;
          this.toppingsGroup.add(flake);
          this.toppingMeshes.push(flake);
        }
      }
      this.redrawSurface(false);
      return true;
    }

    // Add 1-3 tactile chunky 3D pieces per sprinkle tap
    const pieces = id === 'sausage' ? 1 : id === 'pork' || id === 'beef' || id === 'corn' ? 3 : 2;
    for (let i = 0; i < pieces; i++) {
      const jitterR = i === 0 ? 0.028 : 0.072;
      const a = Math.random() * Math.PI * 2;
      let px = x + Math.cos(a) * Math.random() * jitterR;
      let pz = z + Math.sin(a) * Math.random() * jitterR;
      const pr = Math.hypot(px, pz);
      if (pr > maxR) {
        px = (px / pr) * maxR;
        pz = (pz / pr) * maxR;
      }

      const m = this.createToppingPiece(id);
      m.position.set(px, 0.012 + Math.random() * 0.012, pz);
      m.rotation.set(
        (Math.random() - 0.5) * 0.18,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 0.18,
      );
      this.toppingsGroup.add(m);
      this.toppingMeshes.push(m);

      // Emerald oil sheen spot under scallions!
      if (id === 'scallion') {
        this.oilSpots.push({ x: localToTex(px), y: localToTex(pz), r: 22 + Math.random() * 14 });
      }
    }

    this.redrawSurface(false);
    return true;
  }

  private drawSauceRibbon(id: 'chili' | 'mayo', localX: number, localZ: number): void {
    const cx = localToTex(localX);
    const cy = localToTex(localZ);
    const tctx = this.toastCtx;
    tctx.save();
    tctx.lineCap = 'round';
    tctx.lineJoin = 'round';
    tctx.strokeStyle = id === 'chili' ? 'rgba(218, 38, 32, 0.92)' : 'rgba(255, 248, 220, 0.95)';
    tctx.lineWidth = id === 'chili' ? 14 : 15;
    tctx.shadowColor = id === 'chili' ? 'rgba(130, 12, 12, 0.35)' : 'rgba(180, 145, 70, 0.32)';
    tctx.shadowBlur = 4;
    tctx.beginPath();
    // Cute zig-zag drizzle stroke around the tapped spot
    const ox = cx - 44;
    const oy = cy - 16;
    tctx.moveTo(ox, oy);
    for (let s = 1; s <= 4; s++) {
      tctx.quadraticCurveTo(
        ox + s * 22 - 11,
        oy + (s % 2 === 0 ? -18 : 26),
        ox + s * 22,
        oy + (s % 2 === 0 ? 4 : 14),
      );
    }
    tctx.stroke();
    // Glossy specular center line
    tctx.strokeStyle = id === 'chili' ? 'rgba(255, 165, 130, 0.5)' : 'rgba(255, 255, 255, 0.72)';
    tctx.lineWidth = 4;
    tctx.shadowBlur = 0;
    tctx.stroke();
    tctx.restore();

    this.redrawSurface(false);
  }

  private createToppingPiece(id: IngredientId): THREE.Object3D {
    switch (id) {
      case 'scallion': {
        const g = new THREE.Mesh(
          RicePaperCooking.geoScallion,
          new THREE.MeshStandardMaterial({ color: 0x45bd3c, roughness: 0.42 }),
        );
        g.scale.set(1, 0.8 + Math.random() * 0.4, 0.75 + Math.random() * 0.4);
        return g;
      }
      case 'sausage': {
        const grp = new THREE.Group();
        const outer = new THREE.Mesh(
          RicePaperCooking.geoSausage,
          new THREE.MeshStandardMaterial({ color: 0xc22b2b, roughness: 0.42 }),
        );
        const inner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.034, 0.019, 14),
          new THREE.MeshStandardMaterial({ color: 0xf7a494, roughness: 0.36 }),
        );
        grp.add(outer, inner);
        return grp;
      }
      case 'pork': {
        const m = new THREE.Mesh(
          RicePaperCooking.geoPork,
          new THREE.MeshStandardMaterial({
            color: Math.random() > 0.45 ? 0xa35035 : 0xb86240,
            roughness: 0.65,
          }),
        );
        m.scale.set(1.0 + Math.random() * 0.4, 0.72, 0.9 + Math.random() * 0.4);
        return m;
      }
      case 'beef': {
        const grp = new THREE.Group();
        const m1 = new THREE.Mesh(
          RicePaperCooking.geoBeef,
          new THREE.MeshStandardMaterial({
            color: Math.random() > 0.4 ? 0x8f221b : 0xab2e24,
            roughness: 0.74,
          }),
        );
        m1.scale.set(0.85 + Math.random() * 0.4, 1, 0.9 + Math.random() * 0.3);
        grp.add(m1);
        return grp;
      }
      case 'corn': {
        const m = new THREE.Mesh(
          RicePaperCooking.geoCorn,
          new THREE.MeshStandardMaterial({
            color: Math.random() > 0.35 ? 0xffd43b : 0xfab005,
            roughness: 0.32,
          }),
        );
        m.scale.set(1.05, 0.72, 0.9);
        return m;
      }
      case 'shrimp': {
        return new THREE.Mesh(
          RicePaperCooking.geoShrimp,
          new THREE.MeshStandardMaterial({ color: 0xf27355, roughness: 0.58 }),
        );
      }
      case 'cheese': {
        const m = new THREE.Mesh(
          RicePaperCooking.geoCheese,
          new THREE.MeshStandardMaterial({
            color: 0xffdf5c,
            roughness: 0.25,
            emissive: 0xd99b00,
            emissiveIntensity: 0.08,
          }),
        );
        m.scale.set(0.85 + Math.random() * 0.4, 0.7 + Math.random() * 0.4, 0.85 + Math.random() * 0.4);
        return m;
      }
      case 'floss': {
        const m = new THREE.Mesh(
          RicePaperCooking.geoFloss,
          new THREE.MeshStandardMaterial({ color: 0xd99a4e, roughness: 0.9 }),
        );
        m.scale.set(1.2 + Math.random() * 0.4, 0.55, 0.85 + Math.random() * 0.4);
        return m;
      }
      default:
        return new THREE.Group();
    }
  }

  public rotateStep(): void {
    this.targetSpin += Math.PI * 0.55;
    this.evenness = Math.min(1, this.evenness + 0.22);
  }

  public update(dt: number, cookRate: number): void {
    // Smooth rotation feedback
    this.spinAngle += (this.targetSpin - this.spinAngle) * Math.min(1, dt * 9);
    this.root.rotation.y = this.spinAngle;

    if (this.foldAmount < 0.01) {
      this.cookProgress += dt * cookRate;
      // Gently puff & soften cheese cubes when hot
      if (this.cookProgress > 0.35 && this.toppingMeshes.length > 0) {
        const warmth = Math.min(1, (this.cookProgress - 0.35) / 0.5);
        this.mesh.position.y = Math.sin(performance.now() * 0.008) * 0.0018 * warmth;
      }
      const step = Math.floor(this.cookProgress * 28);
      if (step !== this.lastToastStep) {
        this.lastToastStep = step;
        this.redrawSurface(false);
      }
    }
  }

  public applyFoldGeometry(amount: number): void {
    this.foldAmount = THREE.MathUtils.clamp(amount, 0, 1);
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const base = this.basePositions;

    // Bend right half (x > 0) up and over onto left half like a crisp folded taco!
    const angle = this.foldAmount * Math.PI * 0.90;
    const hingeRadius = 0.025 + this.foldAmount * 0.02;

    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      let nx = bx;
      let ny = by;
      let nz = 0;

      if (bx > 0) {
        const dist = bx;
        const localA = Math.min(1, dist / 0.14) * angle;
        nx = Math.cos(localA) * dist * (1 - this.foldAmount * 0.05);
        nz = Math.sin(localA) * dist + Math.sin(localA) * hingeRadius * 0.25;
      } else {
        // Gentle subtle lift on bottom edge so folded sandwich rests nicely
        nz = Math.sin(Math.min(1, -bx / 0.25) * 0.35) * 0.015 * this.foldAmount;
      }

      pos.setXYZ(i, nx, ny, nz);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();

    // Hide loose toppings slightly inside once almost completely folded
    if (this.foldAmount > 0.65) {
      this.toppingsGroup.position.x = -0.07 * ((this.foldAmount - 0.65) / 0.35);
      this.toppingsGroup.scale.setScalar(1 - (this.foldAmount - 0.65) * 0.55);
    } else {
      this.toppingsGroup.position.x = 0;
      this.toppingsGroup.scale.setScalar(1);
    }
  }

  public getStatus(): 'raw' | 'cooking' | 'golden' | 'burning' | 'burnt' | 'folding' {
    if (this.foldAmount > 0.05) return 'folding';
    if (this.cookProgress >= COOK_BURNT) return 'burnt';
    if (this.cookProgress > COOK_GOLDEN_END) return 'burning';
    if (this.cookProgress >= COOK_GOLDEN_START) return 'golden';
    if (this.cookProgress > 0.15) return 'cooking';
    return 'raw';
  }

  private redrawSurface(clearSauces: boolean): void {
    const ctx = this.ctx;
    const cx = TEX_SIZE / 2;
    const cy = TEX_SIZE / 2;
    const rad = TEX_SIZE * 0.48;

    if (clearSauces) {
      this.toastCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    }

    ctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();

    // 1. Base rice paper color interpolated smoothly: pale ivory -> warm golden -> crisp amber -> dark char!
    const p = this.cookProgress;
    let baseColor = '#faf1d8';
    if (p < 0.65) {
      baseColor = lerpHex('#faf1d8', '#e6b462', p / 0.65);
    } else if (p < 0.92) {
      baseColor = lerpHex('#e6b462', '#cf842d', (p - 0.65) / 0.27);
    } else {
      baseColor = lerpHex('#cf842d', '#3a2216', Math.min(1, (p - 0.92) / 0.22));
    }

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    // 2. Authentic woven diamond/lattice texture of Vietnamese bánh tráng
    ctx.strokeStyle = p > 0.85 ? 'rgba(20,10,5,0.22)' : 'rgba(182, 146, 94, 0.24)';
    ctx.lineWidth = 2.2;
    const step = 22;
    for (let i = -TEX_SIZE; i < TEX_SIZE * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + TEX_SIZE * 0.72, TEX_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, TEX_SIZE);
      ctx.lineTo(i + TEX_SIZE * 0.72, 0);
      ctx.stroke();
    }

    // 3. Grill grate browning marks & crispy heat hotspot bubbles
    if (p > 0.12) {
      const heatAlpha = Math.min(0.68, (p - 0.12) * 0.85);
      // Center toasted radial warmth (slightly offset if not rotated!)
      const offsetX = (1 - this.evenness) * 38;
      const rg = ctx.createRadialGradient(cx + offsetX, cy - offsetX * 0.4, 24, cx, cy, rad);
      if (p < 0.92) {
        rg.addColorStop(0, `rgba(178, 92, 24, ${heatAlpha * 0.72})`);
        rg.addColorStop(0.65, `rgba(196, 122, 42, ${heatAlpha * 0.35})`);
        rg.addColorStop(1, 'rgba(120, 62, 18, 0.12)');
      } else {
        const burn = Math.min(1, (p - 0.92) / 0.2);
        rg.addColorStop(0, `rgba(38, 18, 10, ${0.7 + burn * 0.25})`);
        rg.addColorStop(0.7, `rgba(72, 34, 14, ${0.65})`);
        rg.addColorStop(1, 'rgba(26, 12, 8, 0.85)');
      }
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

      // Subtle charred wire grill lines
      ctx.strokeStyle = p > 0.9 ? 'rgba(18, 8, 4, 0.46)' : `rgba(122, 62, 18, ${heatAlpha * 0.34})`;
      ctx.lineWidth = 4;
      for (let g = 72; g < TEX_SIZE; g += 56) {
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(TEX_SIZE, g);
        ctx.stroke();
      }

      // Crispy golden blisters
      const blisterCount = Math.min(34, Math.floor(p * 38));
      for (let b = 0; b < blisterCount; b++) {
        const a = b * 2.39996;
        const rr = Math.sqrt((b + 0.5) / 38) * rad * 0.86;
        const bx = cx + Math.cos(a) * rr;
        const by = cy + Math.sin(a) * rr;
        const br = 8 + (b % 4) * 5;
        ctx.fillStyle =
          p > 0.94 && b % 2 === 0
            ? 'rgba(30, 14, 6, 0.52)'
            : 'rgba(255, 226, 160, 0.36)';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p > 0.9 ? 'rgba(42, 18, 8, 0.4)' : 'rgba(145, 78, 22, 0.32)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // 4. Glossy golden egg spread swirls!
    if (this.hasEgg && this.eggDrops.length > 0) {
      ctx.save();
      ctx.fillStyle = p > 0.85 ? 'rgba(205, 138, 36, 0.86)' : 'rgba(255, 210, 68, 0.85)';
      ctx.beginPath();
      for (const d of this.eggDrops) {
        const r = 46 + this.eggSpread * 38;
        ctx.moveTo(d.x + r, d.y);
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      }
      ctx.fill();

      // Lighter cooked egg-white streaks
      ctx.fillStyle = 'rgba(255, 246, 200, 0.42)';
      for (let i = 0; i < Math.min(8, this.eggDrops.length); i++) {
        const d = this.eggDrops[i];
        ctx.beginPath();
        ctx.ellipse(d.x + 12, d.y - 8, 28, 16, i * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Shimmering emerald scallion oil spots
    for (const s of this.oilSpots) {
      const og = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r);
      og.addColorStop(0, 'rgba(92, 184, 62, 0.36)');
      og.addColorStop(1, 'rgba(92, 184, 62, 0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Sauce zig-zags overlay (chili sauce & mayo)
    ctx.drawImage(this.toastCanvas, 0, 0);

    // Subtle crisp darkened toasted rim border
    const rimG = ctx.createRadialGradient(cx, cy, rad * 0.86, cx, cy, rad);
    rimG.addColorStop(0, 'rgba(0,0,0,0)');
    rimG.addColorStop(
      1,
      p > 0.75 ? 'rgba(65, 26, 10, 0.45)' : 'rgba(148, 102, 48, 0.28)',
    );
    ctx.fillStyle = rimG;
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    ctx.restore();
    this.texture.needsUpdate = true;
  }
}

export class GrillStation {
  public readonly index: number;
  public readonly group = new THREE.Group();
  public readonly paper = new RicePaperCooking();
  public readonly hitDisc: THREE.Mesh;
  public readonly emberLight: THREE.PointLight;
  public unlocked = false;
  public hasPaper = false;
  public fanBoost = 0;
  public targetX = 0;

  private readonly emberMat: THREE.ShaderMaterial;
  private readonly smokeParticles: { mesh: THREE.Sprite; life: number; maxLife: number; vx: number; vz: number; vy: number }[] = [];
  private readonly sparkParticles: { mesh: THREE.Sprite; life: number; maxLife: number; vx: number; vy: number; vz: number }[] = [];
  private smokeTimer = 0;
  private sparkTimer = 0;

  constructor(index: number) {
    this.index = index;
    this.group.position.set(0, COUNTER_Y, 0.20);

    // Authentic clay/metal Vietnamese charcoal brazier ("bếp than")
    const potMat = new THREE.MeshStandardMaterial({ color: 0x3b3538, roughness: 0.62, metalness: 0.48 });
    const outerPot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.145, 28), potMat);
    outerPot.position.y = 0.072;
    outerPot.castShadow = true;
    outerPot.receiveShadow = true;
    this.group.add(outerPot);

    // Classic red ceramic rim band around brazier
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.335, 0.016, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xb8462c, roughness: 0.55 }),
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.14;
    this.group.add(band);

    // Glowing charcoal ember bed with custom animated GLSL flicker!
    this.emberMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHeat: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uHeat;
        varying vec2 vUv;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        void main() {
          vec2 centered = (vUv - 0.5) * 2.0;
          float dist = length(centered);
          float n = noise(vUv * 9.0 + vec2(uTime * 0.25, -uTime * 0.18));
          float n2 = noise(vUv * 18.0 - vec2(uTime * 0.4, uTime * 0.3));
          float pulse = 0.5 + 0.5 * sin(uTime * 3.8 + n * 6.0);
          float crack = smoothstep(0.32, 0.85, n * 0.65 + n2 * 0.35 + pulse * 0.2);
          float radial = 1.0 - smoothstep(0.55, 1.05, dist);
          vec3 darkCoal = vec3(0.09, 0.05, 0.05);
          vec3 orangeGlow = vec3(1.0, 0.36, 0.06);
          vec3 yellowHot = vec3(1.0, 0.88, 0.34);
          vec3 col = mix(darkCoal, orangeGlow, crack * radial * uHeat);
          col = mix(col, yellowHot, pow(crack * radial, 2.2) * uHeat * 0.92);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const emberDisc = new THREE.Mesh(new THREE.CircleGeometry(0.295, 28), this.emberMat);
    emberDisc.rotation.x = -Math.PI / 2;
    emberDisc.position.y = 0.112;
    this.group.add(emberDisc);

    // 3D chunky charcoal lumps resting cleanly BELOW the wire grate (zero clipping through paper!)
    const coalMat = new THREE.MeshStandardMaterial({
      color: 0x241d1c,
      emissive: 0xb82c05,
      emissiveIntensity: 0.58,
      roughness: 0.94,
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
      const r = 0.06 + Math.random() * 0.17;
      const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036 + Math.random() * 0.016, 0), coalMat);
      lump.position.set(Math.cos(a) * r, 0.114, Math.sin(a) * r);
      lump.scale.set(1.25, 0.40, 0.95);
      lump.rotation.set(Math.random(), Math.random(), Math.random());
      this.group.add(lump);
    }

    // Authentic crossed metal wire grill rack ("vỉ nướng")
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x89909a, roughness: 0.36, metalness: 0.85 });
    const grateRing = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.008, 8, 32), wireMat);
    grateRing.rotation.x = Math.PI / 2;
    grateRing.position.y = 0.166;
    this.group.add(grateRing);

    for (let w = -3; w <= 3; w++) {
      const offset = w * 0.085;
      const len = Math.sqrt(Math.max(0, 0.33 * 0.33 - offset * offset)) * 2;
      const wireX = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, len, 6), wireMat);
      wireX.rotation.z = Math.PI / 2;
      wireX.position.set(0, 0.166, offset);
      this.group.add(wireX);

      const wireZ = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, len, 6), wireMat);
      wireZ.rotation.x = Math.PI / 2;
      wireZ.position.set(offset, 0.162, 0);
      this.group.add(wireZ);
    }

    // Cute wooden grill handle jutting to the side/front
    const handleRod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 8), wireMat);
    handleRod.rotation.x = Math.PI / 2;
    handleRod.position.set(0, 0.166, 0.39);
    this.group.add(handleRod);
    const handleGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xa66334, roughness: 0.72 }),
    );
    handleGrip.rotation.x = Math.PI / 2;
    handleGrip.position.set(0, 0.166, 0.48);
    this.group.add(handleGrip);

    // Warm orange charcoal glow light reflecting upward onto rice paper & hands!
    this.emberLight = new THREE.PointLight(0xff6b24, 1.55, 1.8, 1.5);
    this.emberLight.position.set(0, 0.28, 0);
    this.group.add(this.emberLight);

    // Paper sits cleanly above the wire grate
    this.paper.root.position.y = 0.184;
    this.paper.root.visible = false;
    this.group.add(this.paper.root);

    // Invisible forgiving click target for placing rice paper or interacting with grill
    this.hitDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.12, 24),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitDisc.position.y = 0.16;
    this.hitDisc.userData = { action: 'grill', grillIndex: index };
    this.group.add(this.hitDisc);
    this.paper.hitMesh.userData = { action: 'paper', grillIndex: index };

    // Smoke & Ember Spark particle pools
    const smokeTex = createSmokeSprite();
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: smokeTex,
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      this.group.add(sp);
      this.smokeParticles.push({ mesh: sp, life: 0, maxLife: 1, vx: 0, vy: 0.35, vz: 0 });
    }
    const glowTex = createGlowSprite();
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffaa33,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.group.add(sp);
      this.sparkParticles.push({ mesh: sp, life: 0, maxLife: 0.8, vx: 0, vy: 0.6, vz: 0 });
    }
  }

  public placePaper(): void {
    this.paper.reset();
    this.paper.root.visible = true;
    this.hasPaper = true;
    // Quick crisp drop bounce
    this.paper.root.position.y = 0.28;
  }

  public clearPaper(): void {
    this.hasPaper = false;
    this.paper.root.visible = false;
    this.paper.reset();
  }

  public burstFanSparks(): void {
    for (const sp of this.sparkParticles) {
      if (sp.life <= 0) {
        sp.life = 0.55 + Math.random() * 0.45;
        sp.maxLife = sp.life;
        sp.mesh.position.set(
          (Math.random() - 0.5) * 0.38,
          0.18,
          (Math.random() - 0.5) * 0.38,
        );
        sp.vx = (Math.random() - 0.5) * 0.32;
        sp.vy = 0.55 + Math.random() * 0.65;
        sp.vz = (Math.random() - 0.5) * 0.32;
        sp.mesh.scale.setScalar(0.065 + Math.random() * 0.045);
      }
    }
  }

  public update(dt: number, time: number, fanBoosted: boolean, turboFan: boolean): void {
    // Smooth horizontal reposition when double-grill unlocks!
    this.group.position.x += (this.targetX - this.group.position.x) * Math.min(1, dt * 6);

    const heat = fanBoosted ? (turboFan ? 1.72 : 1.48) : 1.0;
    this.emberMat.uniforms.uTime.value = time;
    this.emberMat.uniforms.uHeat.value = heat;
    this.emberLight.intensity = (1.35 + Math.sin(time * 9.5 + this.index * 2) * 0.22) * heat;

    if (this.hasPaper) {
      // Drop bounce settles smoothly above wire grate
      this.paper.root.position.y += (0.184 - this.paper.root.position.y) * Math.min(1, dt * 14);
      const baseRate = 0.036; // ~18s to golden zone without fan (relaxed cozy pace!)
      const boostMul = fanBoosted ? (turboFan ? 2.1 : 1.75) : 1.0;
      this.paper.update(dt, baseRate * boostMul);
    }

    // Smoke plumes rise warmly (darker gray/amber if paper is burning!)
    const status = this.hasPaper ? this.paper.getStatus() : 'empty';
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = this.hasPaper ? (status === 'burning' || status === 'burnt' ? 0.08 : 0.16) : 0.34;
      const dead = this.smokeParticles.find((p) => p.life <= 0);
      if (dead) {
        dead.life = 1.2 + Math.random() * 0.7;
        dead.maxLife = dead.life;
        dead.mesh.position.set(
          (Math.random() - 0.5) * 0.3,
          0.22,
          (Math.random() - 0.5) * 0.3,
        );
        dead.vx = (Math.random() - 0.5) * 0.08;
        dead.vy = 0.34 + Math.random() * 0.18;
        dead.vz = (Math.random() - 0.5) * 0.08;
        const mat = dead.mesh.material as THREE.SpriteMaterial;
        if (status === 'burnt') mat.color.setHex(0x453b3a);
        else if (status === 'burning') mat.color.setHex(0x917c73);
        else if (this.hasPaper) mat.color.setHex(0xfff4e0);
        else mat.color.setHex(0xd4cfcf);
      }
    }
    for (const p of this.smokeParticles) {
      if (p.life > 0) {
        p.life -= dt;
        const age = 1 - Math.max(0, p.life / p.maxLife);
        p.mesh.position.x += p.vx * dt + Math.sin(time * 2 + age * 4) * 0.03 * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const s = 0.14 + age * 0.42;
        p.mesh.scale.set(s, s, 1);
        (p.mesh.material as THREE.SpriteMaterial).opacity =
          Math.sin(age * Math.PI) * (status === 'burnt' ? 0.58 : this.hasPaper ? 0.30 : 0.16);
      } else {
        (p.mesh.material as THREE.SpriteMaterial).opacity = 0;
      }
    }

    // Occasional floating ember spark
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      this.sparkTimer = fanBoosted ? 0.12 : 0.72;
      const dead = this.sparkParticles.find((p) => p.life <= 0);
      if (dead) {
        dead.life = 0.65 + Math.random() * 0.4;
        dead.maxLife = dead.life;
        dead.mesh.position.set((Math.random() - 0.5) * 0.3, 0.18, (Math.random() - 0.5) * 0.3);
        dead.vx = (Math.random() - 0.5) * 0.16;
        dead.vy = 0.45 + Math.random() * 0.35;
        dead.vz = (Math.random() - 0.5) * 0.16;
        dead.mesh.scale.setScalar(0.055);
      }
    }
    for (const sp of this.sparkParticles) {
      if (sp.life > 0) {
        sp.life -= dt;
        const age = 1 - Math.max(0, sp.life / sp.maxLife);
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        (sp.mesh.material as THREE.SpriteMaterial).opacity = (1 - age) * 0.9;
      } else {
        (sp.mesh.material as THREE.SpriteMaterial).opacity = 0;
      }
    }
  }
}

function buildSubdividedDisc(radius: number, rings: number, segments: number): THREE.BufferGeometry {
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const frac = r / rings;
    const rad = frac * radius;
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      vertices.push(x, y, 0);
      uvs.push(0.5 + x / (radius * 2), 0.5 + y / (radius * 2));
    }
  }

  const rowLen = segments + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * rowLen + s;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function emptyCounts(): Record<IngredientId, number> {
  const rec = {} as Record<IngredientId, number>;
  INGREDIENTS.forEach((i) => {
    rec[i.id] = 0;
  });
  return rec;
}

function localToTex(v: number): number {
  return TEX_SIZE * 0.5 + (v / (PAPER_RADIUS * 2)) * TEX_SIZE;
}

function lerpHex(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, THREE.MathUtils.clamp(t, 0, 1));
  return `#${ca.getHexString()}`;
}
