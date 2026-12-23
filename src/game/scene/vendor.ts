import * as THREE from 'three';
import { buildRealisticHuman, buildSculptedHand, getForearmGeometry, getSkinTextures } from './human';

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
  const skinTex = getSkinTextures(0xf6d2b4);
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xf7b2c4, roughness: 0.72 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xffe6ee, roughness: 0.68 });
  const skinMat = new THREE.MeshStandardMaterial({
    map: skinTex.map,
    bumpMap: skinTex.bumpMap,
    bumpScale: 0.002,
    roughness: 0.48,
    metalness: 0.02,
  });
  const nailMat = new THREE.MeshStandardMaterial({ color: 0xfbe3d6, roughness: 0.24, metalness: 0.04 });
  const forearmGeo = getForearmGeometry();

  const build = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    const base = new THREE.Vector3(0.18 * side, -0.17, -0.28);
    g.position.copy(base);
    g.scale.setScalar(0.78);
    g.userData.base = base;

    // Rolled sleeve + muscular tapered forearm angled forward naturally from shoulders
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.048, 0.16, 14), sleeveMat);
    sleeve.rotation.x = Math.PI / 2 - 0.28;
    sleeve.position.set(0.018 * side, -0.048, 0.155);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.0085, 8, 16), cuffMat);
    cuff.rotation.x = -0.28;
    cuff.position.set(0.010 * side, -0.024, 0.088);

    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.rotation.x = Math.PI / 2 + 0.26;
    forearm.scale.set(1.06, 0.92, 0.84);
    forearm.position.set(0.010 * side, -0.032, 0.125);

    // Sculpted 5-fingered hand oriented palm-down, nails UP, opposable thumb on INNER side!
    const hand = buildSculptedHand(skinMat, nailMat, (-side) as -1 | 1, 0.98);
    hand.position.set(0.010 * side, 0.022, -0.076);
    hand.rotation.set(-Math.PI / 2 + 0.16, 0, Math.PI - 0.18 * side);

    // Cute slim wristwatch on Em Tuyền's left wrist
    if (side === -1) {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.025, 0.004, 6, 16),
        new THREE.MeshStandardMaterial({ color: 0x8d4a32, roughness: 0.65 }),
      );
      strap.scale.set(1.12, 0.72, 1);
      strap.position.set(-0.010, 0.017, -0.058);
      strap.rotation.x = -0.26;
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.005, 12),
        new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.25, metalness: 0.4 }),
      );
      dial.position.set(-0.010, 0.037, -0.054);
      dial.rotation.x = 0.26;
      g.add(strap, dial);
    }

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
