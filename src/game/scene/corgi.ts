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

export class Corgi {
  readonly group = new THREE.Group();
  readonly bowl = new THREE.Group();
  readonly hitbox: THREE.Mesh;
  readonly bowlHitbox: THREE.Mesh;
  hunger = 0.35;
  private readonly cb: CorgiCallbacks;
  private readonly model = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  private readonly kibble = new THREE.Group();
  private readonly jaw: THREE.Mesh;
  private readonly tongue: THREE.Mesh;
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
  private bowlFilled = false;

  constructor(cb: CorgiCallbacks) {
    this.cb = cb;
    const fur = new THREE.MeshStandardMaterial({ color: 0xe0873a, roughness: 0.8 });
    const white = new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.85 });
    const dark = new THREE.MeshBasicMaterial({ color: 0x1b1414 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.6 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.32, 8, 16), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.24;
    body.scale.set(1.08, 1, 1);
    body.castShadow = true;
    this.model.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), white);
    belly.position.set(0, 0.2, 0.17);
    belly.scale.set(0.95, 0.95, 0.85);
    this.model.add(belly);
    for (const [x, z] of [
      [-0.075, 0.16],
      [0.075, 0.16],
      [-0.075, -0.16],
      [0.075, -0.16],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.15, z);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.12, 10), fur);
      leg.position.y = -0.06;
      leg.castShadow = true;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), white);
      paw.position.y = -0.125;
      paw.scale.set(1, 0.6, 1.2);
      pivot.add(leg, paw);
      this.model.add(pivot);
      this.legs.push(pivot);
    }
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.016, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xd63031, roughness: 0.5 }),
    );
    collar.position.set(0, 0.32, 0.22);
    collar.rotation.x = Math.PI / 2 - 0.5;
    this.model.add(collar);
    const tag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd43b, metalness: 0.8, roughness: 0.3 }),
    );
    tag.position.set(0, 0.25, 0.3);
    tag.rotation.x = Math.PI / 2;
    this.model.add(tag);

    this.head.position.set(0, 0.38, 0.27);
    this.model.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), fur);
    skull.castShadow = true;
    this.head.add(skull);
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), white);
    mask.position.set(0, -0.035, 0.06);
    this.head.add(mask);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), white);
    snout.position.set(0, -0.045, 0.12);
    snout.scale.set(1, 0.85, 1.25);
    this.head.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), dark);
    nose.position.set(0, -0.025, 0.188);
    this.head.add(nose);
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const ex of [-0.05, 0.05]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), dark);
      eye.position.set(ex, 0.025, 0.1);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), shine);
      glint.position.set(-0.005, 0.007, 0.015);
      eye.add(glint);
      this.head.add(eye);
    }
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 10), fur);
      ear.position.set(0.07 * s, 0.13, -0.01);
      ear.rotation.z = -0.32 * s;
      ear.castShadow = true;
      this.head.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 8), pink);
      inner.position.set(0.07 * s, 0.12, 0.012);
      inner.rotation.z = -0.32 * s;
      this.head.add(inner);
    }
    this.jaw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.05), dark);
    this.jaw.position.set(0, -0.085, 0.135);
    this.jaw.scale.y = 0.2;
    this.head.add(this.jaw);
    this.tongue = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.05), pink);
    this.tongue.position.set(0, -0.095, 0.15);
    this.tongue.visible = false;
    this.head.add(this.tongue);

    this.tail.position.set(0, 0.3, -0.26);
    const tailMesh = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), fur);
    tailMesh.position.set(0, 0.02, -0.03);
    tailMesh.scale.set(1, 0.9, 1.2);
    this.tail.add(tailMesh);
    this.model.add(this.tail);
    this.group.add(this.model);

    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.55, 0.8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitbox.position.y = 0.28;
    this.hitbox.userData = { action: 'dog' };
    this.group.add(this.hitbox);
    this.group.position.set(-2.4, 0, -1.6);

    // Food bowl
    this.bowl.position.copy(BOWL_POS);
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0x2f80ed, roughness: 0.4, side: THREE.DoubleSide });
    const bowlWall = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.06, 20, 1, true), bowlMat);
    bowlWall.position.y = 0.03;
    bowlWall.castShadow = true;
    const bowlBase = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), bowlMat);
    bowlBase.rotation.x = -Math.PI / 2;
    bowlBase.position.y = 0.005;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.012, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.06;
    this.bowl.add(bowlWall, bowlBase, rim);
    const kibbleMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 });
    for (let i = 0; i < 16; i++) {
      const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.018, 0), kibbleMat);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.075;
      k.position.set(Math.cos(a) * r, 0.03 + Math.random() * 0.02, Math.sin(a) * r);
      this.kibble.add(k);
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
    this.goTo(spot, 2.0, () => this.startHappy(true), facePoint);
  }

  feed(): void {
    this.bowlFilled = true;
    this.kibble.visible = true;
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
          if (active && this.isHungry() && !this.bowlFilled) {
            const spot = BOWL_POS.clone().add(new THREE.Vector3(0.15, 0, -0.3));
            this.goTo(spot, 0.9, () => {
              this.state = 'beg';
              this.begTimer = 1.2;
            }, BOWL_POS.clone());
          } else {
            this.goTo(randomWanderPoint(), 0.75, null, null);
          }
        }
        break;
      case 'walk': {
        moving = true;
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
        wag = 24;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 1.5 + Math.random() * 2;
        }
        break;
      case 'eat':
        wag = 16;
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
        wag = 5;
        this.begTimer -= dt;
        if (this.begTimer <= 0) {
          this.begTimer = 7;
          this.bark();
        }
        if (!this.isHungry()) {
          this.state = 'idle';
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

    this.walkPhase += dt * (moving ? this.speed * 14 : 0);
    const swing = moving ? Math.sin(this.walkPhase) * 0.7 : 0;
    this.legs[0].rotation.x = swing;
    this.legs[3].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    this.legs[2].rotation.x = -swing;
    this.tail.rotation.y = Math.sin(time * wag) * 0.6;
    let headPitch = Math.sin(time * 1.3) * 0.05;
    let hop = 0;
    if (this.state === 'happy') {
      hop = Math.abs(Math.sin(time * 11)) * 0.07;
      headPitch = -0.15;
      this.head.rotation.z = Math.sin(time * 6) * 0.2;
    } else {
      this.head.rotation.z *= 0.9;
    }
    if (this.state === 'eat') headPitch = 0.55 + Math.sin(time * 12) * 0.12;
    if (this.state === 'beg') headPitch = -0.25;
    if (this.barkAnim > 0) headPitch = -0.35 - Math.sin(this.barkAnim * 18) * 0.08;
    this.head.rotation.x = headPitch;
    this.model.position.y = hop + (moving ? Math.abs(Math.sin(this.walkPhase)) * 0.015 : 0);
    this.jaw.scale.y = this.barkAnim > 0 ? 1 + Math.abs(Math.sin(this.barkAnim * 18)) * 2.2 : 0.2;
    this.tongue.visible = this.state === 'happy' || (moving && this.speed > 1.5);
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
    this.stateTimer = 1.8;
    if (petted) this.cb.onPetted();
  }

  private arrive(): void {
    const cb = this.onArrive;
    this.onArrive = null;
    this.state = 'idle';
    this.stateTimer = 2 + Math.random() * 3;
    if (cb) cb();
  }

  private turnToward(target: number, k: number): void {
    let d = target - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, k);
  }
}
