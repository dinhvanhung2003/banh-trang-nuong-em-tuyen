import * as THREE from 'three';
import { createBambooWeaveTexture } from '../textures';
import type { IngredientId } from '../types';
import { COUNTER_Y } from './environment';

export interface CounterProps {
  group: THREE.Group;
  paperStack: THREE.Group;
  fanGroup: THREE.Group;
  trays: Map<IngredientId, THREE.Group>;
  setUnlocked(ids: IngredientId[]): void;
  setActiveTool(tool: string): void;
  triggerFanWave(targetX?: number): void;
  update(dt: number, time: number): void;
}

export function buildCounterProps(): CounterProps {
  const group = new THREE.Group();
  const trays = new Map<IngredientId, THREE.Group>();

  const bambooTex = createBambooWeaveTexture();
  const bambooMat = new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.28, metalness: 0.85 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.22, metalness: 0.05 });

  // --- Bamboo Tray Stack of Raw Bánh Tráng (left foreground) ---
  const paperStack = new THREE.Group();
  paperStack.position.set(-1.32, COUNTER_Y, 0.30);

  const bambooTray = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.26, 0.036, 28), bambooMat);
  bambooTray.position.y = 0.018;
  bambooTray.castShadow = true;
  bambooTray.receiveShadow = true;
  paperStack.add(bambooTray);
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.016, 8, 28), bambooMat);
  trayRim.rotation.x = Math.PI / 2;
  trayRim.position.y = 0.034;
  paperStack.add(trayRim);

  // Crisp overlapping stack of pale ivory rice papers
  const rawPaperMat = new THREE.MeshStandardMaterial({ color: 0xfbf2d6, roughness: 0.76 });
  for (let i = 0; i < 9; i++) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.004, 28), rawPaperMat);
    disc.position.set((Math.random() - 0.5) * 0.018, 0.04 + i * 0.006, (Math.random() - 0.5) * 0.018);
    disc.rotation.y = Math.random() * Math.PI;
    disc.castShadow = true;
    paperStack.add(disc);
  }
  const paperHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.30, 0.30, 0.14, 18),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  paperHit.position.y = 0.07;
  paperHit.userData = { action: 'paperStack' };
  paperStack.add(paperHit);
  group.add(paperStack);

  // --- Egg Ceramic Bowl ("Trứng gà") ---
  const eggBowl = new THREE.Group();
  eggBowl.position.set(-1.14, COUNTER_Y, -0.06);
  const bowlBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 20, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    ceramicMat,
  );
  bowlBody.position.y = 0.14;
  bowlBody.scale.set(1, 0.78, 1);
  bowlBody.castShadow = true;
  eggBowl.add(bowlBody);
  const bowlRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.011, 8, 22),
    new THREE.MeshStandardMaterial({ color: 0x3b6998, roughness: 0.28 }),
  );
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 0.14;
  eggBowl.add(bowlRim);
  // 4 cute nestled chicken eggs!
  const eggShellMat = new THREE.MeshStandardMaterial({ color: 0xf4e3cf, roughness: 0.42 });
  const eggOffsets: [number, number, number][] = [
    [-0.045, 0.125, -0.02], [0.045, 0.125, -0.02], [0, 0.125, 0.055], [0, 0.175, 0.005],
  ];
  eggOffsets.forEach(([ex, ey, ez]) => {
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.043, 14, 12), eggShellMat);
    egg.scale.set(0.88, 1.18, 0.88);
    egg.position.set(ex, ey, ez);
    egg.rotation.set(Math.random() * 0.4, 0, Math.random() * 0.5);
    egg.castShadow = true;
    eggBowl.add(egg);
  });
  const eggHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  eggHit.position.y = 0.12;
  eggHit.userData = { action: 'ingredient', ingredientId: 'egg' };
  eggBowl.add(eggHit);
  trays.set('egg', eggBowl);
  group.add(eggBowl);

  // --- Eight Stainless Steel Topping Trays on the Raised Rack (`z = -0.39`) ---
  const trayDefs: { id: IngredientId; x: number; fill: () => THREE.Group }[] = [
    {
      id: 'scallion',
      x: -1.00,
      fill: () => {
        const g = new THREE.Group();
        const oil = new THREE.Mesh(
          new THREE.BoxGeometry(0.20, 0.02, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x3b8c2a, roughness: 0.18, metalness: 0.12 }),
        );
        oil.position.y = 0.02;
        g.add(oil);
        const sMat = new THREE.MeshStandardMaterial({ color: 0x5cd64c, roughness: 0.4 });
        for (let i = 0; i < 18; i++) {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 8), sMat);
          ring.position.set((Math.random() - 0.5) * 0.16, 0.036 + Math.random() * 0.012, (Math.random() - 0.5) * 0.14);
          ring.rotation.set(Math.random() * 0.5, Math.random(), Math.random() * 0.5);
          g.add(ring);
        }
        return g;
      },
    },
    {
      id: 'sausage',
      x: -0.715,
      fill: () => {
        const g = new THREE.Group();
        const outer = new THREE.MeshStandardMaterial({ color: 0xb82e2e, roughness: 0.46 });
        const inner = new THREE.MeshStandardMaterial({ color: 0xf49d8e, roughness: 0.38 });
        for (let i = 0; i < 10; i++) {
          const slice = new THREE.Group();
          slice.add(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.013, 12), outer));
          slice.add(new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.015, 12), inner));
          slice.position.set((Math.random() - 0.5) * 0.13, 0.03 + (i % 3) * 0.012, (Math.random() - 0.5) * 0.11);
          slice.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 3, (Math.random() - 0.5) * 0.3);
          g.add(slice);
        }
        return g;
      },
    },
    {
      id: 'pork',
      x: -0.43,
      fill: () => {
        const g = new THREE.Group();
        const m1 = new THREE.MeshStandardMaterial({ color: 0xa35035, roughness: 0.65 });
        const m2 = new THREE.MeshStandardMaterial({ color: 0xc26e4b, roughness: 0.68 });
        for (let i = 0; i < 22; i++) {
          const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.022, 0), i % 2 === 0 ? m1 : m2);
          c.scale.set(1.1, 0.78, 1.0);
          c.position.set((Math.random() - 0.5) * 0.15, 0.032 + Math.random() * 0.024, (Math.random() - 0.5) * 0.13);
          g.add(c);
        }
        return g;
      },
    },
    {
      id: 'beef',
      x: -0.145,
      fill: () => {
        const g = new THREE.Group();
        const m1 = new THREE.MeshStandardMaterial({ color: 0x8c231c, roughness: 0.74 });
        const m2 = new THREE.MeshStandardMaterial({ color: 0xad3328, roughness: 0.70 });
        for (let i = 0; i < 20; i++) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.016), i % 2 === 0 ? m1 : m2);
          strip.position.set((Math.random() - 0.5) * 0.13, 0.032 + Math.random() * 0.022, (Math.random() - 0.5) * 0.12);
          strip.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * 3, (Math.random() - 0.5) * 0.35);
          g.add(strip);
        }
        return g;
      },
    },
    {
      id: 'corn',
      x: 0.145,
      fill: () => {
        const g = new THREE.Group();
        const m1 = new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.32 });
        const m2 = new THREE.MeshStandardMaterial({ color: 0xfab005, roughness: 0.35 });
        for (let i = 0; i < 24; i++) {
          const k = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), i % 3 === 0 ? m2 : m1);
          k.scale.set(1.05, 0.75, 0.9);
          k.position.set((Math.random() - 0.5) * 0.15, 0.032 + Math.random() * 0.024, (Math.random() - 0.5) * 0.13);
          g.add(k);
        }
        return g;
      },
    },
    {
      id: 'shrimp',
      x: 0.43,
      fill: () => {
        const g = new THREE.Group();
        const m = new THREE.MeshStandardMaterial({ color: 0xf27355, roughness: 0.55 });
        for (let i = 0; i < 16; i++) {
          const sh = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.008, 6, 10, Math.PI * 1.4), m);
          sh.position.set((Math.random() - 0.5) * 0.15, 0.032 + Math.random() * 0.022, (Math.random() - 0.5) * 0.13);
          sh.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.6, Math.random() * 3, Math.random());
          g.add(sh);
        }
        return g;
      },
    },
    {
      id: 'cheese',
      x: 0.715,
      fill: () => {
        const g = new THREE.Group();
        const m = new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.28 });
        for (let i = 0; i < 13; i++) {
          const c = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.024, 0.034), m);
          c.position.set((Math.random() - 0.5) * 0.14, 0.032 + Math.random() * 0.02, (Math.random() - 0.5) * 0.12);
          c.rotation.set(Math.random() * 0.4, Math.random() * 2, Math.random() * 0.4);
          g.add(c);
        }
        return g;
      },
    },
    {
      id: 'floss',
      x: 1.00,
      fill: () => {
        const g = new THREE.Group();
        const m = new THREE.MeshStandardMaterial({ color: 0xd99b4f, roughness: 0.9 });
        const m2 = new THREE.MeshStandardMaterial({ color: 0xedc280, roughness: 0.92 });
        for (let i = 0; i < 14; i++) {
          const f = new THREE.Mesh(new THREE.DodecahedronGeometry(0.034, 1), i % 2 === 0 ? m : m2);
          f.scale.set(1.2, 0.72, 1.0);
          f.position.set((Math.random() - 0.5) * 0.13, 0.038 + Math.random() * 0.022, (Math.random() - 0.5) * 0.1);
          g.add(f);
        }
        return g;
      },
    },
  ];

  trayDefs.forEach(({ id, x, fill }) => {
    const tg = new THREE.Group();
    tg.position.set(x, COUNTER_Y + 0.056, -0.39);
    tg.rotation.x = 0.14;

    // Stainless pan rim & base
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.22), steelMat);
    base.position.y = 0.026;
    base.castShadow = true;
    base.receiveShadow = true;
    tg.add(base);

    const innerDark = new THREE.Mesh(
      new THREE.BoxGeometry(0.205, 0.032, 0.185),
      new THREE.MeshStandardMaterial({ color: 0x52575e, roughness: 0.45 }),
    );
    innerDark.position.y = 0.038;
    tg.add(innerDark);

    const content = fill();
    content.position.y = 0.03;
    tg.add(content);

    // Subtle colored lip label strip at front edge so players recognize at a glance!
    const accentColors: Record<string, number> = {
      scallion: 0x45bd3c,
      sausage: 0xd94848,
      pork: 0xa8553a,
      beef: 0x8c231c,
      corn: 0xf59f00,
      shrimp: 0xf2785c,
      cheese: 0xffd43b,
      floss: 0xd99a4e,
    };
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.018, 0.014),
      new THREE.MeshStandardMaterial({ color: accentColors[id] || 0xffffff, roughness: 0.35 }),
    );
    badge.position.set(0, 0.032, 0.114);
    tg.add(badge);

    // Forgiving invisible hit box
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.18, 0.28),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 0.08;
    hit.userData = { action: 'ingredient', ingredientId: id };
    tg.add(hit);

    trays.set(id, tg);
    group.add(tg);
  });

  // --- Squeeze Sauce Bottles ("Tương ớt" & "Mayonnaise") on the right ---
  const buildBottle = (id: 'chili' | 'mayo', x: number, z: number, bodyHex: number, capHex: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, COUNTER_Y, z);

    const bMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.28, metalness: 0.05 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.22, 16), bMat);
    body.position.y = 0.11;
    body.castShadow = true;
    bg.add(body);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 10), bMat);
    shoulder.position.y = 0.22;
    shoulder.scale.y = 0.65;
    bg.add(shoulder);

    const nozzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.3 }),
    );
    nozzle.position.y = 0.285;
    bg.add(nozzle);

    // Cute white label wrap
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.057, 0.059, 0.09, 16, 1, true),
      new THREE.MeshStandardMaterial({
        color: id === 'chili' ? 0xfff0e6 : 0x4b9eff,
        roughness: 0.4,
      }),
    );
    label.position.y = 0.115;
    bg.add(label);

    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.34, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 0.16;
    hit.userData = { action: 'ingredient', ingredientId: id };
    bg.add(hit);

    trays.set(id, bg);
    return bg;
  };

  group.add(buildBottle('chili', 0.94, -0.08, 0xd92b2b, 0xffd43b));
  group.add(buildBottle('mayo', 1.09, -0.08, 0xfff3cf, 0xd92b2b));

  // --- Glass Pepper Shaker ("Hũ Tiêu Xay") ---
  const pepperJar = new THREE.Group();
  pepperJar.position.set(1.24, COUNTER_Y, -0.08);
  const pGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.044, 0.13, 14),
    new THREE.MeshStandardMaterial({ color: 0x4b423a, roughness: 0.32, metalness: 0.1 }),
  );
  pGlass.position.y = 0.065;
  pGlass.castShadow = true;
  const pCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 14), steelMat);
  pCap.position.y = 0.145;
  const pLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.048, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 }),
  );
  pLabel.position.y = 0.065;
  const pHit = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 10), new THREE.MeshBasicMaterial({ visible: false }));
  pHit.position.y = 0.11;
  pHit.userData = { action: 'ingredient', ingredientId: 'pepper' };
  pepperJar.add(pGlass, pCap, pLabel, pHit);
  trays.set('pepper', pepperJar);
  group.add(pepperJar);

  // --- Fiery Satay Chili Oil Jar ("Hũ Sa Tế") with Little Spoon ---
  const sateJar = new THREE.Group();
  sateJar.position.set(1.38, COUNTER_Y, 0.01);
  const sBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.055, 0.125, 16),
    new THREE.MeshStandardMaterial({ color: 0xc93416, roughness: 0.24, emissive: 0x5c1104, emissiveIntensity: 0.15 }),
  );
  sBody.position.y = 0.062;
  sBody.castShadow = true;
  const sRim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 16), steelMat);
  sRim.rotation.x = Math.PI / 2;
  sRim.position.y = 0.126;
  const sSpoon = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), steelMat);
  sSpoon.position.set(0.02, 0.14, 0.01);
  sSpoon.rotation.z = -0.38;
  const sHit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 10), new THREE.MeshBasicMaterial({ visible: false }));
  sHit.position.y = 0.11;
  sHit.userData = { action: 'ingredient', ingredientId: 'sate' };
  sateJar.add(sBody, sRim, sSpoon, sHit);
  trays.set('sate', sateJar);
  group.add(sateJar);

  // --- Handheld Woven Bamboo Charcoal Fan ("Quạt nan") ---
  const fanGroup = new THREE.Group();
  fanGroup.position.set(1.16, COUNTER_Y + 0.04, 0.36);
  fanGroup.rotation.set(-0.35, -0.5, 0.08);

  const fanBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 20), bambooMat);
  fanBlade.scale.set(1.15, 1, 0.92);
  fanBlade.castShadow = true;
  fanGroup.add(fanBlade);
  const fanRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.01, 6, 22),
    new THREE.MeshStandardMaterial({ color: 0xb04832, roughness: 0.65 }),
  );
  fanRim.rotation.x = Math.PI / 2;
  fanRim.scale.set(1.15, 0.92, 1);
  fanGroup.add(fanRim);
  const fanHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0x8c5628, roughness: 0.72 }),
  );
  fanHandle.rotation.x = Math.PI / 2;
  fanHandle.position.set(0, 0, 0.18);
  fanGroup.add(fanHandle);

  const fanHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.18, 0.42),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  fanHit.position.set(0, 0.04, 0.08);
  fanHit.userData = { action: 'fan' };
  fanGroup.add(fanHit);
  group.add(fanGroup);

  let fanWave = 0;
  let fanTargetX = 0.36;
  let activeId = 'none';
  const baseYMap = new Map<string, number>();
  trays.forEach((obj, id) => baseYMap.set(id, obj.position.y));
  const paperBaseY = paperStack.position.y;

  return {
    group,
    paperStack,
    fanGroup,
    trays,
    setUnlocked(ids: IngredientId[]) {
      const set = new Set(ids);
      trays.forEach((obj, id) => {
        obj.visible = true;
        const locked = !set.has(id);
        obj.scale.setScalar(locked ? 0.84 : 1.0);
      });
    },
    setActiveTool(tool: string) {
      activeId = tool;
    },
    triggerFanWave(targetX?: number) {
      fanTargetX = targetX ?? 0.36;
      fanWave = 1.0;
    },
    update(dt: number, time: number) {
      // Gentle playful lift on whichever ingredient tray or stack is selected!
      trays.forEach((obj, id) => {
        const by = baseYMap.get(id) ?? COUNTER_Y;
        const targetY = id === activeId ? by + 0.075 + Math.sin(time * 5.2) * 0.012 : by;
        obj.position.y += (targetY - obj.position.y) * Math.min(1, dt * 12);
      });
      const pTargetY = activeId === 'paper' ? paperBaseY + 0.06 + Math.sin(time * 5) * 0.01 : paperBaseY;
      paperStack.position.y += (pTargetY - paperStack.position.y) * Math.min(1, dt * 12);

      // Animated waving bamboo fan over the coals when triggered!
      if (fanWave > 0) {
        fanWave = Math.max(0, fanWave - dt * 1.45);
        const f = Math.sin(fanWave * Math.PI);
        fanGroup.position.x = THREE.MathUtils.lerp(1.16, fanTargetX, f);
        fanGroup.position.y = THREE.MathUtils.lerp(COUNTER_Y + 0.04, COUNTER_Y + 0.34, f);
        fanGroup.position.z = THREE.MathUtils.lerp(0.36, 0.48, f);
        fanGroup.rotation.x = -0.35 - Math.sin(time * 28) * 0.52 * f;
        fanGroup.rotation.z = 0.08 + Math.cos(time * 28) * 0.35 * f;
      } else {
        fanGroup.position.x += (1.16 - fanGroup.position.x) * Math.min(1, dt * 8);
        fanGroup.position.y += (COUNTER_Y + 0.04 - fanGroup.position.y) * Math.min(1, dt * 8);
        fanGroup.position.z += (0.36 - fanGroup.position.z) * Math.min(1, dt * 8);
        fanGroup.rotation.x += (-0.35 - fanGroup.rotation.x) * Math.min(1, dt * 8);
        fanGroup.rotation.z += (0.08 - fanGroup.rotation.z) * Math.min(1, dt * 8);
      }
    },
  };
}
