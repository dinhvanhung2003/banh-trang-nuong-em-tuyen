import * as THREE from 'three';
import { createBambooWeaveTexture } from '../textures';
import type { IngredientId } from '../types';
import { COUNTER_Y } from './environment';
import { getIngredientAssets } from './ingredientVisuals';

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
  const assets = getIngredientAssets();

  const bambooTex = createBambooWeaveTexture();
  const bambooMat = new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.24, metalness: 0.88 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.08,
    metalness: 0.04,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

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

  // Overlapping textured translucent ivory rice papers with bamboo drying diamond weave!
  for (let i = 0; i < 10; i++) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.246, 0.246, 0.0032, 30), assets.ricePaperMat);
    disc.position.set((Math.random() - 0.5) * 0.018, 0.039 + i * 0.0052, (Math.random() - 0.5) * 0.018);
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

  // --- Traditional Lái Thiêu Ceramic Bowl of Chicken Eggs ("Trứng gà") ---
  const eggBowl = new THREE.Group();
  eggBowl.position.set(-1.14, COUNTER_Y, -0.06);
  const bowlBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 22, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    assets.ceramicMat,
  );
  bowlBody.position.y = 0.14;
  bowlBody.scale.set(1, 0.78, 1);
  bowlBody.castShadow = true;
  eggBowl.add(bowlBody);
  const bowlRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.010, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x2c5488, roughness: 0.26 }),
  );
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 0.14;
  eggBowl.add(bowlRim);
  // 5 realistic tapered speckled hen eggs nestled inside!
  const eggPlacements: [number, number, number, number, number][] = [
    [-0.048, 0.108, -0.028, 0.65, 0.3],
    [0.050, 0.108, -0.024, -0.58, -0.35],
    [-0.032, 0.112, 0.048, 0.48, -0.45],
    [0.042, 0.115, 0.046, -0.42, 0.5],
    [0.002, 0.162, 0.004, 0.85, 0.4],
  ];
  eggPlacements.forEach(([ex, ey, ez, rx, rz], idx) => {
    const egg = new THREE.Mesh(assets.eggOvoidGeo, assets.eggShellMats[idx % assets.eggShellMats.length]);
    egg.position.set(ex, ey, ez);
    egg.rotation.set(rx, idx * 1.1, rz);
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
        const oil = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.018, 0.175), assets.scallionOilMat);
        oil.position.y = 0.022;
        g.add(oil);
        for (let i = 0; i < 28; i++) {
          const piece = assets.createPiece('scallion');
          piece.position.set((Math.random() - 0.5) * 0.16, 0.034 + Math.random() * 0.012, (Math.random() - 0.5) * 0.14);
          piece.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.4);
          g.add(piece);
        }
        return g;
      },
    },
    {
      id: 'sausage',
      x: -0.715,
      fill: () => {
        const g = new THREE.Group();
        for (let i = 0; i < 15; i++) {
          const slice = assets.createPiece('sausage');
          slice.position.set((Math.random() - 0.5) * 0.13, 0.026 + (i % 4) * 0.0085, (Math.random() - 0.5) * 0.11);
          slice.rotation.set((Math.random() - 0.5) * 0.38, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.38);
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
        for (let i = 0; i < 28; i++) {
          const c = assets.createPiece('pork');
          c.position.set((Math.random() - 0.5) * 0.15, 0.026 + Math.random() * 0.026, (Math.random() - 0.5) * 0.13);
          c.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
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
        for (let i = 0; i < 18; i++) {
          const tuft = assets.createPiece('beef');
          tuft.position.set((Math.random() - 0.5) * 0.13, 0.026 + Math.random() * 0.022, (Math.random() - 0.5) * 0.12);
          tuft.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 3.1, (Math.random() - 0.5) * 0.3);
          g.add(tuft);
        }
        return g;
      },
    },
    {
      id: 'corn',
      x: 0.145,
      fill: () => {
        const g = new THREE.Group();
        for (let i = 0; i < 34; i++) {
          const k = assets.createPiece('corn');
          k.position.set((Math.random() - 0.5) * 0.155, 0.026 + Math.random() * 0.026, (Math.random() - 0.5) * 0.135);
          k.rotation.set((Math.random() - 0.5) * 0.8, Math.random() * 3.1, (Math.random() - 0.5) * 0.8);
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
        for (let i = 0; i < 18; i++) {
          const sh = assets.createPiece('shrimp');
          sh.scale.setScalar(0.92);
          sh.position.set((Math.random() - 0.5) * 0.145, 0.026 + Math.random() * 0.024, (Math.random() - 0.5) * 0.125);
          sh.rotation.set((Math.random() - 0.5) * 0.45, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.45);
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
        for (let i = 0; i < 15; i++) {
          const c = assets.createPiece('cheese');
          c.position.set((Math.random() - 0.5) * 0.14, 0.028 + Math.random() * 0.022, (Math.random() - 0.5) * 0.12);
          c.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3.1, (Math.random() - 0.5) * 0.5);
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
        for (let i = 0; i < 16; i++) {
          const f = assets.createPiece('floss');
          f.scale.setScalar(1.15);
          f.position.set((Math.random() - 0.5) * 0.13, 0.030 + Math.random() * 0.026, (Math.random() - 0.5) * 0.11);
          f.rotation.y = Math.random() * Math.PI * 2;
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
      new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.38, metalness: 0.6 }),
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
  const buildBottle = (
    id: 'chili' | 'mayo',
    x: number,
    z: number,
    bodyHex: number,
    capHex: number,
    labelMat: THREE.MeshStandardMaterial,
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, COUNTER_Y, z);

    const bMat = new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.22,
      metalness: 0.04,
      transparent: true,
      opacity: 0.92,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.21, 18), bMat);
    body.position.y = 0.105;
    body.castShadow = true;
    bg.add(body);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 10), bMat);
    shoulder.position.y = 0.21;
    shoulder.scale.y = 0.6;
    bg.add(shoulder);

    // Ribbed twist collar + fine squeeze nozzle
    const capRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.040, 0.024, 16),
      new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.3 }),
    );
    capRing.position.y = 0.24;
    const nozzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.026, 0.075, 14),
      new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.28 }),
    );
    nozzle.position.y = 0.285;
    bg.add(capRing, nozzle);

    // Authentic Vietnamese product label rotated to face front (`+Z`)
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0545, 0.057, 0.095, 18, 1, true),
      labelMat,
    );
    label.position.y = 0.112;
    label.rotation.y = Math.PI;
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

  group.add(buildBottle('chili', 0.94, -0.08, 0xd92626, 0xfbbf24, assets.chiliLabelMat));
  group.add(buildBottle('mayo', 1.09, -0.08, 0xfff5d6, 0xd92626, assets.mayoLabelMat));

  // --- Clear Glass Peppercorn Shaker ("Hũ Tiêu Xay") ---
  const pepperJar = new THREE.Group();
  pepperJar.position.set(1.24, COUNTER_Y, -0.08);
  const pFill = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.039, 0.105, 16), assets.pepperFillMat);
  pFill.position.y = 0.056;
  const pGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.132, 18), glassMat);
  pGlass.position.y = 0.066;
  pGlass.castShadow = true;
  const pCapSide = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.028, 16), steelMat);
  pCapSide.position.y = 0.144;
  const pCapTop = new THREE.Mesh(new THREE.CircleGeometry(0.042, 16), assets.pepperCapMat);
  pCapTop.rotation.x = -Math.PI / 2;
  pCapTop.position.y = 0.159;
  const pLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0448, 0.0462, 0.046, 16, 1, true),
    assets.pepperLabelMat,
  );
  pLabel.position.y = 0.064;
  pLabel.rotation.y = Math.PI;
  const pHit = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 10), new THREE.MeshBasicMaterial({ visible: false }));
  pHit.position.y = 0.11;
  pHit.userData = { action: 'ingredient', ingredientId: 'pepper' };
  pepperJar.add(pFill, pGlass, pCapSide, pCapTop, pLabel, pHit);
  trays.set('pepper', pepperJar);
  group.add(pepperJar);

  // --- Clear Glass Satay Chili Oil Jar ("Hũ Sa Tế ỚT") with Curved Metal Spoon ---
  const sateJar = new THREE.Group();
  sateJar.position.set(1.38, COUNTER_Y, 0.01);
  const sFill = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.050, 0.095, 18), assets.sateOilMat);
  sFill.position.y = 0.051;
  const sGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.056, 0.125, 18), glassMat);
  sGlass.position.y = 0.063;
  sGlass.castShadow = true;
  const sRim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.007, 8, 18), steelMat);
  sRim.rotation.x = Math.PI / 2;
  sRim.position.y = 0.126;
  const sLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0552, 0.0572, 0.050, 18, 1, true),
    assets.sateLabelMat,
  );
  sLabel.position.y = 0.055;
  sLabel.rotation.y = Math.PI;
  // Steel tasting spoon (stem + curved oval scoop dipping into chili oil)
  const spoonGrp = new THREE.Group();
  spoonGrp.position.set(0.014, 0.088, 0.005);
  spoonGrp.rotation.z = -0.38;
  const spoonStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0055, 0.145, 8), steelMat);
  spoonStem.position.y = 0.068;
  const spoonBowl = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), steelMat);
  spoonBowl.scale.set(0.85, 0.45, 1.25);
  spoonGrp.add(spoonStem, spoonBowl);
  const sHit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 10), new THREE.MeshBasicMaterial({ visible: false }));
  sHit.position.y = 0.11;
  sHit.userData = { action: 'ingredient', ingredientId: 'sate' };
  sateJar.add(sFill, sGlass, sRim, sLabel, spoonGrp, sHit);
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
