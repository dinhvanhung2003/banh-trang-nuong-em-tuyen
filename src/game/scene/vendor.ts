import * as THREE from 'three';
import { buildRealisticHuman, buildSculptedHand } from './human';

export interface VendorRig {
  group: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  head: THREE.Group;
}

export interface FpHands {
  group: THREE.Group;
  update(dt: number, time: number, moving: boolean): void;
  reach(): void;
  pat(): void;
}

// Model faces local +z (like customers). Engine sets rotation.y = yaw + PI.
export function createVendor(): VendorRig {
  const rig = buildRealisticHuman({
    gender: 'female',
    skinColor: 0xf6d2b4,
    shirtColor: 0xf7b2c4,
    pantsColor: 0x2f3542,
    shoeColor: 0xfff5e8,
    hairColor: 0x1a1414,
    hairStyle: 'ponytail',
    apron: true,
    hat: 'nonla',
    heightScale: 1.0,
  });

  return {
    group: rig.group,
    armL: rig.armL,
    armR: rig.armR,
    elbowL: rig.elbowL,
    elbowR: rig.elbowR,
    legL: rig.legL,
    legR: rig.legR,
    kneeL: rig.kneeL,
    kneeR: rig.kneeR,
    head: rig.head,
  };
}

// Articulated realistic 5-fingered hands rendered cleanly in front of the 1st-person camera!
export function createFirstPersonHands(): FpHands {
  const group = new THREE.Group();
  const mk = (color: number, roughness = 0.55) =>
    new THREE.MeshStandardMaterial({ color, roughness, depthTest: false, depthWrite: false });
  const sleeveMat = mk(0xf7b2c4, 0.72);
  const cuffMat = mk(0xffe6ee, 0.68);
  const skinMat = mk(0xf6d2b4, 0.52);
  const nailMat = mk(0xfde2d4, 0.28);

  const build = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    const base = new THREE.Vector3(0.22 * side, -0.24, -0.46);
    g.position.copy(base);
    g.userData.base = base;

    // Rolled sleeve + natural tapered forearm extending toward camera
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.19, 14), sleeveMat);
    sleeve.rotation.x = Math.PI / 2 - 0.30;
    sleeve.position.set(0.02 * side, -0.055, 0.20);
    sleeve.renderOrder = 999;

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.009, 8, 16), cuffMat);
    cuff.rotation.x = -0.30;
    cuff.position.set(0.012 * side, -0.028, 0.12);
    cuff.renderOrder = 999;

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.038, 0.19, 14), skinMat);
    forearm.rotation.x = Math.PI / 2 - 0.30;
    forearm.position.set(0.006 * side, -0.01, 0.04);
    forearm.renderOrder = 999;

    // Sculpted 5-fingered hand oriented palm-down / slightly angled inward!
    const hand = buildSculptedHand(skinMat, nailMat, side, 1.02, 999);
    hand.position.set(0, 0.018, -0.045);
    hand.rotation.set(Math.PI / 2 - 0.18, 0.16 * side, -0.14 * side);

    g.add(sleeve, cuff, forearm, hand);
    group.add(g);
    return g;
  };

  const left = build(-1);
  const right = build(1);
  let reachT = 0;
  let patT = 0;

  return {
    group,
    reach() {
      reachT = 1;
    },
    pat() {
      patT = 1;
    },
    update(dt: number, time: number, moving: boolean) {
      reachT = Math.max(0, reachT - dt * 3.5);
      patT = Math.max(0, patT - dt * 1.2);
      const bob = moving ? Math.sin(time * 9) * 0.018 : Math.sin(time * 1.6) * 0.005;
      const sway = moving ? Math.cos(time * 4.5) * 0.014 : 0;
      for (const [g, side] of [
        [left, -1],
        [right, 1],
      ] as [THREE.Group, number][]) {
        const b = g.userData.base as THREE.Vector3;
        g.position.set(b.x + sway * side, b.y + bob * side, b.z);
        g.rotation.set(0, 0, 0);
      }
      const r = Math.sin(reachT * Math.PI);
      right.position.z -= r * 0.17;
      right.position.y += r * 0.05;
      right.rotation.x -= r * 0.22;
      if (patT > 0) {
        const p = Math.abs(Math.sin(patT * Math.PI * 4)) * 0.075;
        right.position.y -= 0.04 + p;
        right.position.z -= 0.13;
        right.rotation.x -= 0.25;
        left.position.y -= 0.03;
      }
    },
  };
}
