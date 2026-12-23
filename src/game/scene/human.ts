import * as THREE from 'three';

export type HumanAgeGroup = 'kid' | 'teen' | 'adult' | 'elder';
export type HumanBottom = 'pants' | 'shorts' | 'skirt';
export type HumanExpression = 'neutral' | 'happy' | 'curious' | 'impatient' | 'angry' | 'talking';

export interface HumanStyle {
  gender: 'female' | 'male';
  ageGroup?: HumanAgeGroup;
  skinColor: number;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  hairColor: number;
  hairStyle: 'ponytail' | 'bob' | 'short' | 'bun' | 'long' | 'spiky' | 'pigtails';
  longSleeves?: boolean;
  bottom?: HumanBottom;
  skirtColor?: number;
  collarColor?: number;
  sandals?: boolean;
  apron?: boolean;
  scarfColor?: number;
  redScarf?: boolean;
  backpackColor?: number;
  crossbodyColor?: number;
  moustache?: boolean;
  hat?: 'none' | 'nonla' | 'beanie' | 'vip' | 'cap' | 'helmet';
  hatColor?: number;
  glasses?: boolean;
  heightScale?: number;
}

export interface HumanRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  eyeL: THREE.Group;
  eyeR: THREE.Group;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  lipArc: THREE.Mesh;
  mouthOpen: THREE.Mesh;
  happySquintL: THREE.Mesh;
  happySquintR: THREE.Mesh;
}

const faceTexCache = new Map<number, THREE.CanvasTexture>();
const clothTexCache = new Map<string, THREE.CanvasTexture>();

function getClothTexture(hex: number, denim = false): THREE.CanvasTexture {
  const key = `${hex}_${denim ? 1 : 0}`;
  const cached = clothTexCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(hex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle cotton/denim weave + soft vertical crease lines for indie realism!
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 128, 1);
  }
  if (denim) {
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(x, 0, 1, 128);
    }
  }
  for (let k = 0; k < 10; k++) {
    const gx = 8 + ((k * 37) % 112);
    const g = ctx.createLinearGradient(gx, 0, gx + 10, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx, 0, 10, 128);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  clothTexCache.set(key, tex);
  return tex;
}

function getFaceTexture(skinHex: number): THREE.CanvasTexture {
  const cached = faceTexCache.get(skinHex);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(skinHex);
  const shadow = base.clone().multiplyScalar(0.8);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // UV sphere rotated -PI/2 puts +Z front face dead center at u=0.5 (x=128)!
  // Subtle forehead, temple & under-jaw tonal depth
  const g = ctx.createRadialGradient(128, 126, 18, 128, 130, 82);
  g.addColorStop(0, 'rgba(255, 240, 225, 0.14)');
  g.addColorStop(0.65, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(${Math.round(shadow.r * 255)}, ${Math.round(shadow.g * 255)}, ${Math.round(shadow.b * 255)}, 0.35)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Soft natural eye-socket shading & subtle nose bridge highlight
  for (const ex of [112, 144]) {
    const eg = ctx.createRadialGradient(ex, 122, 2, ex, 122, 13);
    eg.addColorStop(0, 'rgba(130, 82, 65, 0.22)');
    eg.addColorStop(1, 'rgba(130, 82, 65, 0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, 122, 13, 0, Math.PI * 2);
    ctx.fill();
  }
  const nb = ctx.createLinearGradient(128, 114, 128, 142);
  nb.addColorStop(0, 'rgba(255, 245, 235, 0.25)');
  nb.addColorStop(1, 'rgba(155, 95, 75, 0.18)');
  ctx.fillStyle = nb;
  ctx.fillRect(125, 114, 6, 28);

  // Soft realistic cheekbone blush
  for (const cx of [104, 152]) {
    const cg = ctx.createRadialGradient(cx, 138, 2, cx, 138, 18);
    cg.addColorStop(0, 'rgba(232, 112, 112, 0.28)');
    cg.addColorStop(1, 'rgba(232, 112, 112, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, 138, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  faceTexCache.set(skinHex, tex);
  return tex;
}

/** Builds a detailed articulated 5-fingered hand (used for both 3rd-person and 1st-person hands!). */
export function buildSculptedHand(
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  side: -1 | 1,
  scale = 1,
  renderOrder = 0,
): THREE.Group {
  const hand = new THREE.Group();
  hand.scale.setScalar(scale);

  // Slim anatomically tapered palm
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.024), skinMat);
  palm.position.set(0, -0.042, 0);
  if (renderOrder) palm.renderOrder = renderOrder;
  else palm.castShadow = true;
  hand.add(palm);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.024, 10), skinMat);
  wrist.position.y = -0.004;
  if (renderOrder) wrist.renderOrder = renderOrder;
  hand.add(wrist);

  // 4 graduated fingers (index -> pinky) with natural relaxed curl
  const fingerSpecs: [number, number, number][] = [
    [-0.024 * side, 0.066, 0.0086], // index
    [-0.008 * side, 0.074, 0.0088], // middle
    [0.009 * side, 0.068, 0.0084],  // ring
    [0.025 * side, 0.054, 0.0074],  // pinky
  ];
  fingerSpecs.forEach(([fx, len, rad], idx) => {
    const fRoot = new THREE.Group();
    fRoot.position.set(fx, -0.082, 0.002);
    fRoot.rotation.x = 0.18 + idx * 0.04;
    fRoot.rotation.z = (idx - 1.5) * -0.025 * side;

    const p1 = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len * 0.45, 5, 8), skinMat);
    p1.position.y = -len * 0.28;
    if (renderOrder) p1.renderOrder = renderOrder;
    fRoot.add(p1);

    const p2 = new THREE.Mesh(new THREE.CapsuleGeometry(rad * 0.86, len * 0.36, 5, 8), skinMat);
    p2.position.set(0, -len * 0.68, 0.006);
    p2.rotation.x = 0.26;
    if (renderOrder) p2.renderOrder = renderOrder;
    fRoot.add(p2);

    const nail = new THREE.Mesh(new THREE.BoxGeometry(rad * 1.1, len * 0.18, 0.004), nailMat);
    nail.position.set(0, -len * 0.86, 0.011);
    nail.rotation.x = 0.26;
    if (renderOrder) nail.renderOrder = renderOrder;
    fRoot.add(nail);

    hand.add(fRoot);
  });

  // Opposable thumb on the inner side
  const thumb = new THREE.Group();
  thumb.position.set(-0.036 * side, -0.028, 0.008);
  thumb.rotation.z = 0.55 * side;
  thumb.rotation.x = 0.28;
  const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.036, 5, 8), skinMat);
  t1.position.y = -0.024;
  if (renderOrder) t1.renderOrder = renderOrder;
  thumb.add(t1);
  hand.add(thumb);

  return hand;
}

/** Builds a realistic, expressive human character rig (~1.64m–1.72m) with articulated elbows, knees, hands, and facial features. */
export function buildRealisticHuman(style: HumanStyle): HumanRig {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const isFemale = style.gender === 'female';
  const skinMat = new THREE.MeshStandardMaterial({
    color: style.skinColor,
    roughness: 0.52,
    metalness: 0.02,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: getFaceTexture(style.skinColor),
    roughness: 0.5,
    metalness: 0.02,
  });
  const nailMat = new THREE.MeshStandardMaterial({ color: 0xfde0d2, roughness: 0.28 });
  const shirtMat = new THREE.MeshStandardMaterial({ map: getClothTexture(style.shirtColor, false), roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ map: getClothTexture(style.pantsColor, true), roughness: 0.86 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: style.shoeColor, roughness: 0.62 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.82 });
  const hairMat = new THREE.MeshStandardMaterial({ color: style.hairColor, roughness: 0.62 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x1a1312 });

  // --- Sculpted Tapered Torso (LatheGeometry: hips -> narrow waist -> chest -> shoulders) ---
  const profile: THREE.Vector2[] = isFemale
    ? [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.145, 0.02), // hips bottom
        new THREE.Vector2(0.155, 0.11), // hips
        new THREE.Vector2(0.115, 0.24), // slim waist
        new THREE.Vector2(0.142, 0.37), // bust
        new THREE.Vector2(0.152, 0.45), // upper chest
        new THREE.Vector2(0.135, 0.50), // shoulder top
        new THREE.Vector2(0.052, 0.52), // collar opening
      ]
    : [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.145, 0.02),
        new THREE.Vector2(0.15, 0.12),
        new THREE.Vector2(0.142, 0.25),
        new THREE.Vector2(0.168, 0.40), // broader male chest
        new THREE.Vector2(0.175, 0.48),
        new THREE.Vector2(0.15, 0.52),
        new THREE.Vector2(0.058, 0.54),
      ];

  const torsoGeo = new THREE.LatheGeometry(profile, 24);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 0.82;
  torso.scale.set(1.16, 1.0, 0.76);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyRoot.add(torso);

  // Shirt collar ring
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.016, 8, 20),
    new THREE.MeshStandardMaterial({ color: style.collarColor ?? 0xfff8f0, roughness: 0.7 }),
  );
  collarRing.rotation.x = Math.PI / 2 + 0.15;
  collarRing.position.set(0, 1.345, 0.015);
  bodyRoot.add(collarRing);

  // Pelvis / Belt or Skirt transition
  const bottomType: HumanBottom = style.bottom ?? 'pants';
  const skirtMat = new THREE.MeshStandardMaterial({
    map: getClothTexture(style.skirtColor ?? style.pantsColor, false),
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.152, 0.144, 0.11, 20),
    bottomType === 'skirt' ? skirtMat : pantsMat,
  );
  pelvis.scale.set(1.15, 1, 0.78);
  pelvis.position.y = 0.81;
  pelvis.castShadow = true;
  bodyRoot.add(pelvis);

  if (bottomType === 'skirt') {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.228, 0.36, 22, 1, true),
      skirtMat,
    );
    skirt.scale.set(1.16, 1, 0.82);
    skirt.position.y = 0.66;
    skirt.castShadow = true;
    bodyRoot.add(skirt);
  } else {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.156, 0.156, 0.032, 20),
      new THREE.MeshStandardMaterial({ color: 0x3b261c, roughness: 0.5 }),
    );
    belt.scale.set(1.15, 1, 0.78);
    belt.position.y = 0.85;
    bodyRoot.add(belt);
  }

  // Vendor Apron ("Tạp dề đỏ viền vàng" with shoulder straps & waist tie!)
  if (style.apron) {
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xc8372d, roughness: 0.68, side: THREE.DoubleSide });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.48 });

    // Lower skirt apron wrapping gently around front & sides
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.175, 0.36, 20, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
      apronMat,
    );
    skirt.scale.set(1.17, 1, 0.80);
    skirt.position.set(0, 0.69, 0.01);
    skirt.castShadow = true;
    bodyRoot.add(skirt);

    // Golden bottom hem trim
    const hem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.174, 0.177, 0.024, 20, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
      trimMat,
    );
    hem.scale.set(1.17, 1, 0.80);
    hem.position.set(0, 0.52, 0.01);
    bodyRoot.add(hem);

    // Upper bib + straps
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.28, 0.025), apronMat);
    bib.position.set(0, 1.06, 0.118);
    bib.rotation.x = -0.06;
    bib.castShadow = true;
    bodyRoot.add(bib);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.018), trimMat);
    pocket.position.set(0, 0.77, 0.145);
    bodyRoot.add(pocket);

    for (const sx of [-0.075, 0.075]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.24, 0.18), apronMat);
      strap.position.set(sx, 1.24, 0.01);
      bodyRoot.add(strap);
    }
    // Cute waist bow behind the back!
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.03), apronMat);
    tie.position.set(0, 0.86, -0.13);
    bodyRoot.add(tie);
  }

  // Cozy Scarf for Đà Lạt customers
  if (style.scarfColor !== undefined) {
    const scarfMat = new THREE.MeshStandardMaterial({ color: style.scarfColor, roughness: 0.85 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.032, 10, 20), scarfMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, 1.35, 0.01);
    wrap.castShadow = true;
    bodyRoot.add(wrap);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.24, 0.024), scarfMat);
    tail.position.set(0.055, 1.22, 0.125);
    tail.rotation.z = -0.14;
    tail.rotation.x = -0.1;
    bodyRoot.add(tail);
  }

  // Red pioneer scarf ("khăn quàng đỏ") for school kids
  if (style.redScarf) {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.72 });
    const collarWrap = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.02, 8, 18), redMat);
    collarWrap.rotation.x = Math.PI / 2 + 0.15;
    collarWrap.position.set(0, 1.34, 0.012);
    bodyRoot.add(collarWrap);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.016), redMat);
    tailL.position.set(-0.02, 1.24, 0.12);
    tailL.rotation.set(-0.1, 0, -0.18);
    const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.19, 0.016), redMat);
    tailR.position.set(0.022, 1.23, 0.122);
    tailR.rotation.set(-0.1, 0, 0.18);
    bodyRoot.add(tailL, tailR);
  }

  // Backpack or thermal delivery bag on back
  if (style.backpackColor !== undefined) {
    const packMat = new THREE.MeshStandardMaterial({ color: style.backpackColor, roughness: 0.72 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.8 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.13), packMat);
    bag.position.set(0, 1.07, -0.15);
    bag.castShadow = true;
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.14), packMat);
    flap.position.set(0, 1.19, -0.15);
    bodyRoot.add(bag, flap);
    for (const sx of [-0.085, 0.085]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.34, 0.18), strapMat);
      strap.position.set(sx, 1.14, -0.02);
      bodyRoot.add(strap);
    }
  }

  // Crossbody sling bag across chest/hip
  if (style.crossbodyColor !== undefined) {
    const cbMat = new THREE.MeshStandardMaterial({ color: style.crossbodyColor, roughness: 0.65 });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.48, 0.24), cbMat);
    strap.position.set(0.02, 1.08, 0.0);
    strap.rotation.z = -0.62;
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.17), cbMat);
    pouch.position.set(0.18, 0.82, 0.02);
    bodyRoot.add(strap, pouch);
  }

  // --- Articulated 2-Segment Legs (Thigh -> Knee -> Calf -> Sneaker/Sandal) ---
  const hipX = isFemale ? 0.092 : 0.098;
  const thighMat = bottomType === 'skirt' ? skinMat : pantsMat;
  const calfMat = bottomType === 'pants' ? pantsMat : skinMat;
  const buildLeg = (x: number): [THREE.Group, THREE.Group] => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(x, 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.36, 14), thighMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.36;
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.053, 12, 10), calfMat);
    kneePivot.add(kneeCap);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.35, 14), calfMat);
    calf.position.y = -0.175;
    calf.castShadow = true;
    kneePivot.add(calf);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.38, 0.025);
    if (style.sandals) {
      const flatSole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.022, 0.19), shoeMat);
      flatSole.position.y = -0.026;
      const footSkin = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.03, 0.155), skinMat);
      footSkin.position.set(0, -0.002, 0.01);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.014, 0.045), shoeMat);
      strap.position.set(0, 0.014, 0.028);
      shoeGroup.add(flatSole, footSkin, strap);
    } else {
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.024, 0.19), soleMat);
      sole.position.y = -0.026;
      sole.castShadow = true;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.046, 0.175), shoeMat);
      upper.position.set(0, 0.004, -0.004);
      upper.castShadow = true;
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.041, 12, 10), shoeMat);
      toe.scale.set(0.95, 0.56, 1.1);
      toe.position.set(0, -0.002, 0.072);
      shoeGroup.add(sole, upper, toe);
    }
    kneePivot.add(shoeGroup);

    hipPivot.add(kneePivot);
    bodyRoot.add(hipPivot);
    return [hipPivot, kneePivot];
  };
  const [legL, kneeL] = buildLeg(-hipX);
  const [legR, kneeR] = buildLeg(hipX);

  // --- Articulated 2-Segment Arms (Short or Long Sleeves -> Forearm -> 5-Finger Hand) ---
  const shoulderX = isFemale ? 0.185 : 0.21;
  const sleeveLowerMat = style.longSleeves ? shirtMat : skinMat;
  const buildArm = (x: number, side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shPivot = new THREE.Group();
    shPivot.position.set(x, 1.30, 0.0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), shirtMat);
    shoulderCap.castShadow = true;
    shPivot.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.17, 12), shirtMat);
    upperSleeve.position.y = -0.085;
    upperSleeve.castShadow = true;
    shPivot.add(upperSleeve);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.10, 12), sleeveLowerMat);
    upperArm.position.y = -0.19;
    upperArm.castShadow = true;
    shPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.235;
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), sleeveLowerMat);
    elbowPivot.add(elbowJoint);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(style.longSleeves ? 0.039 : 0.035, style.longSleeves ? 0.033 : 0.027, 0.21, 12),
      sleeveLowerMat,
    );
    forearm.position.y = -0.105;
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    const hand = buildSculptedHand(skinMat, nailMat, side, 0.85);
    hand.position.set(0, -0.21, 0);
    elbowPivot.add(hand);

    shPivot.add(elbowPivot);
    bodyRoot.add(shPivot);
    return [shPivot, elbowPivot];
  };
  const [armL, elbowL] = buildArm(-shoulderX, -1);
  const [armR, elbowR] = buildArm(shoulderX, 1);

  // --- Neck ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.052, 0.12, 16), skinMat);
  neck.position.set(0, 1.38, 0.006);
  neck.castShadow = true;
  bodyRoot.add(neck);

  // --- Sculpted Expressive Human Head ---
  const head = new THREE.Group();
  head.position.set(0, 1.50, 0.012);
  bodyRoot.add(head);

  // Cranium + tapered oval lower jaw rotated -PI/2 so face UVs align dead-center at +Z!
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.106, 24, 20), faceMat);
  cranium.scale.set(0.95, 1.07, 0.90);
  cranium.rotation.y = -Math.PI / 2;
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.076, 20, 16), faceMat);
  jaw.position.set(0, -0.044, 0.015);
  jaw.scale.set(0.90, 1.02, 0.92);
  jaw.rotation.y = -Math.PI / 2;
  head.add(jaw);

  // Subtle ears
  for (const ex of [-0.097, 0.097]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), skinMat);
    ear.position.set(ex, -0.006, -0.01);
    ear.scale.set(0.52, 1.15, 0.85);
    head.add(ear);
  }

  // Sculpted delicate 3D nose bridge + tip
  const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.042, 10), skinMat);
  noseBridge.position.set(0, -0.012, 0.101);
  noseBridge.rotation.x = 0.45;
  head.add(noseBridge);

  // Detailed layered eyes (white sclera + dark iris + pupil + catchlight + lash line + curved eyebrow + happy squint!)
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xfbf9f5 });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x3b2316 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const makeEye = (ex: number) => {
    const eg = new THREE.Group();
    eg.position.set(ex, 0.014, 0.088);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), scleraMat);
    sclera.scale.set(1.15, 0.85, 0.55);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 10), irisMat);
    iris.position.z = 0.0055;
    iris.scale.set(1, 1, 0.55);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 8), darkMat);
    pupil.position.z = 0.010;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), shineMat);
    glint.position.set(-0.004, 0.004, 0.013);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0032, 6, 12, Math.PI), darkMat);
    lash.position.set(0, 0.003, 0.007);
    eg.add(sclera, iris, pupil, glint, lash);
    head.add(eg);

    // Expressive eyebrow above eye
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0034, 6, 10, Math.PI * 0.72), hairMat);
    brow.position.set(ex, 0.036, 0.090);
    brow.rotation.z = Math.PI * 0.14;
    head.add(brow);

    // Happy squinting crescent (`^`) shown on joyful reactions
    const squint = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0032, 6, 12, Math.PI), darkMat);
    squint.position.set(ex, 0.013, 0.096);
    squint.visible = false;
    head.add(squint);
    return { eg, brow, squint };
  };
  const leftEye = makeEye(-0.035);
  const rightEye = makeEye(0.035);
  const eyeL = leftEye.eg;
  const eyeR = rightEye.eg;
  const browL = leftEye.brow;
  const browR = rightEye.brow;
  const happySquintL = leftEye.squint;
  const happySquintR = rightEye.squint;

  // Soft smiling lips + articulated mouth cavity for speaking / surprised expressions
  const lipArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.017, 0.0046, 6, 14, Math.PI * 0.85),
    new THREE.MeshStandardMaterial({ color: 0xc95a5a, roughness: 0.42 }),
  );
  lipArc.position.set(0, -0.052, 0.087);
  lipArc.rotation.z = Math.PI * 1.075;
  head.add(lipArc);

  const mouthOpen = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x5c181d }),
  );
  mouthOpen.position.set(0, -0.057, 0.086);
  mouthOpen.scale.set(1.05, 0.65, 0.35);
  mouthOpen.visible = false;
  head.add(mouthOpen);

  // Optional elder moustache
  if (style.moustache) {
    const stache = new THREE.Mesh(
      new THREE.TorusGeometry(0.022, 0.0058, 6, 12, Math.PI * 0.8),
      hairMat,
    );
    stache.position.set(0, -0.041, 0.088);
    stache.rotation.z = Math.PI * 0.1;
    head.add(stache);
  }

  // Round glasses if enabled
  if (style.glasses) {
    const gMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1a, metalness: 0.6, roughness: 0.3 });
    for (const gx of [-0.035, 0.035]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0034, 6, 18), gMat);
      rim.position.set(gx, 0.014, 0.105);
      head.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0034, 0.004), gMat);
    bridge.position.set(0, 0.016, 0.105);
    head.add(bridge);
  }

  // --- Layered Natural Hair (Scalp + Parted Bangs + Side Locks + Style Back) ---
  const scalp = new THREE.Mesh(
    new THREE.SphereGeometry(0.111, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat,
  );
  scalp.scale.set(0.96, 1.07, 0.96);
  scalp.position.set(0, 0.015, -0.008);
  scalp.rotation.x = -0.22;
  scalp.castShadow = true;
  head.add(scalp);

  // Soft parted side-swept bangs above forehead (never obscures eyes!)
  for (const bs of [-1, 1]) {
    const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.06, 6, 8), hairMat);
    bang.position.set(0.045 * bs, 0.064, 0.082);
    bang.rotation.z = -0.95 * bs;
    bang.rotation.y = 0.25 * bs;
    head.add(bang);

    const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.09, 6, 8), hairMat);
    sideLock.position.set(0.092 * bs, -0.005, 0.024);
    sideLock.rotation.z = 0.1 * bs;
    head.add(sideLock);
  }

  const backCrown = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 14), hairMat);
  backCrown.position.set(0, -0.012, -0.034);
  backCrown.scale.set(0.92, 1.02, 0.86);
  head.add(backCrown);

  if (style.hairStyle === 'ponytail') {
    const tieRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.026, 0.008, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xe84a5f, roughness: 0.5 }),
    );
    tieRing.position.set(0, -0.015, -0.125);
    head.add(tieRing);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.22, 8, 12), hairMat);
    tail.position.set(0, -0.14, -0.16);
    tail.rotation.x = 0.24;
    tail.castShadow = true;
    head.add(tail);
  } else if (style.hairStyle === 'bob') {
    const bobBack = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.12, 0.15, 16, 1, false, Math.PI * 0.3, Math.PI * 1.4), hairMat);
    bobBack.position.set(0, -0.055, -0.015);
    head.add(bobBack);
  } else if (style.hairStyle === 'long') {
    const longBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.132, 0.34, 18, 1, false, Math.PI * 0.25, Math.PI * 1.5),
      hairMat,
    );
    longBack.position.set(0, -0.15, -0.02);
    longBack.castShadow = true;
    head.add(longBack);
  } else if (style.hairStyle === 'pigtails') {
    for (const s of [-1, 1]) {
      const puff = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 6, 10), hairMat);
      puff.position.set(0.125 * s, -0.03, -0.04);
      puff.rotation.z = 0.28 * s;
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.007, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xff6b8b, roughness: 0.5 }),
      );
      band.position.set(0.11 * s, 0.04, -0.03);
      band.rotation.y = Math.PI / 2;
      head.add(puff, band);
    }
  } else if (style.hairStyle === 'spiky') {
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.065, 8), hairMat);
      spike.position.set(i * 0.028, 0.125, 0.025 - Math.abs(i) * 0.012);
      spike.rotation.x = 0.35;
      spike.rotation.z = -i * 0.14;
      head.add(spike);
    }
  } else if (style.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), hairMat);
    bun.position.set(0, 0.105, -0.085);
    head.add(bun);
  }

  // --- Headwear ---
  if (style.hat === 'nonla') {
    const nonLa = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.19, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xe8cc8e, roughness: 0.78, side: THREE.DoubleSide }),
    );
    nonLa.position.set(0, 0.125, -0.01);
    nonLa.rotation.x = -0.08;
    nonLa.castShadow = true;
    head.add(nonLa);
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.004, 6, 18, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xf7b2c4, roughness: 0.6 }),
    );
    strap.position.set(0, -0.01, 0.02);
    strap.rotation.z = Math.PI;
    strap.rotation.y = Math.PI / 2;
    head.add(strap);
  } else if (style.hat === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: style.hatColor ?? 0x2563eb, roughness: 0.65 });
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
    crown.position.set(0, 0.032, -0.005);
    crown.rotation.x = -0.1;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.014, 16, 1, false, -0.9, 1.8), capMat);
    brim.position.set(0, 0.048, 0.045);
    brim.rotation.x = 0.08;
    head.add(crown, brim);
  } else if (style.hat === 'helmet') {
    const helmMat = new THREE.MeshStandardMaterial({
      color: style.hatColor ?? 0x16a34a,
      roughness: 0.25,
      metalness: 0.18,
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.129, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), helmMat);
    shell.position.set(0, 0.032, -0.008);
    shell.rotation.x = -0.16;
    shell.castShadow = true;
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.13, 0.042, 16, 1, true, -0.95, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x182028, transparent: true, opacity: 0.72, roughness: 0.15, side: THREE.DoubleSide }),
    );
    visor.position.set(0, 0.038, 0.012);
    const chinStrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.005, 6, 18, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x1f2328, roughness: 0.8 }),
    );
    chinStrap.position.set(0, -0.01, 0.015);
    chinStrap.rotation.z = Math.PI;
    chinStrap.rotation.y = Math.PI / 2;
    head.add(shell, visor, chinStrap);
  } else if (style.hat === 'beanie') {
    const beanieMat = new THREE.MeshStandardMaterial({ color: style.hatColor ?? 0x74b9ff, roughness: 0.88 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.126, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), beanieMat);
    dome.position.set(0, 0.045, -0.006);
    dome.rotation.x = -0.18;
    head.add(dome);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 8, 20), beanieMat);
    cuff.rotation.x = Math.PI / 2 - 0.18;
    cuff.position.set(0, 0.056, -0.005);
    head.add(cuff);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.92 }));
    pom.position.set(0, 0.18, -0.03);
    head.add(pom);
  } else if (style.hat === 'vip') {
    const beret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.128, 0.135, 0.048, 18),
      new THREE.MeshStandardMaterial({ color: 0xd93838, roughness: 0.6 }),
    );
    beret.position.set(0, 0.12, -0.015);
    beret.rotation.z = 0.12;
    head.add(beret);
    const starPin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.028, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xd99b00, emissiveIntensity: 0.45 }),
    );
    starPin.position.set(0, 0.145, 0.095);
    head.add(starPin);
  }

  if (style.heightScale && style.heightScale !== 1) {
    bodyRoot.scale.setScalar(style.heightScale);
  }

  return {
    group,
    bodyRoot,
    head,
    armL,
    armR,
    elbowL,
    elbowR,
    legL,
    legR,
    kneeL,
    kneeR,
    eyeL,
    eyeR,
    browL,
    browR,
    lipArc,
    mouthOpen,
    happySquintL,
    happySquintR,
  };
}

export function applyHumanExpression(
  rig: Pick<
    HumanRig,
    'eyeL' | 'eyeR' | 'browL' | 'browR' | 'lipArc' | 'mouthOpen' | 'happySquintL' | 'happySquintR'
  >,
  expr: HumanExpression,
  time: number,
  blinking: boolean,
  talking: boolean,
): void {
  const showSquint = expr === 'happy' && !talking;
  rig.eyeL.visible = !showSquint;
  rig.eyeR.visible = !showSquint;
  rig.happySquintL.visible = showSquint;
  rig.happySquintR.visible = showSquint;

  const eyeScaleY = blinking
    ? 0.14
    : expr === 'curious'
      ? 1.15
      : expr === 'angry'
        ? 0.65
        : expr === 'impatient'
          ? 0.82
          : 1.0;
  rig.eyeL.scale.y = eyeScaleY;
  rig.eyeR.scale.y = eyeScaleY;

  const baseBrow = Math.PI * 0.14;
  if (expr === 'angry') {
    rig.browL.position.y = 0.030;
    rig.browR.position.y = 0.030;
    rig.browL.rotation.z = baseBrow - 0.28;
    rig.browR.rotation.z = baseBrow + 0.28;
  } else if (expr === 'impatient') {
    rig.browL.position.y = 0.032;
    rig.browR.position.y = 0.032;
    rig.browL.rotation.z = baseBrow - 0.16;
    rig.browR.rotation.z = baseBrow + 0.16;
  } else if (expr === 'happy' || expr === 'curious') {
    rig.browL.position.y = 0.042;
    rig.browR.position.y = 0.042;
    rig.browL.rotation.z = baseBrow + 0.08;
    rig.browR.rotation.z = baseBrow - 0.08;
  } else {
    rig.browL.position.y = 0.036;
    rig.browR.position.y = 0.036;
    rig.browL.rotation.z = baseBrow;
    rig.browR.rotation.z = baseBrow;
  }

  // Flip lip arc upward vs downward frown while keeping mouth anchored in jaw slot
  if (expr === 'angry' || expr === 'impatient') {
    rig.lipArc.rotation.z = Math.PI * 0.075;
    rig.lipArc.position.y = -0.068;
    rig.lipArc.scale.set(expr === 'angry' ? 1.15 : 0.92, expr === 'angry' ? 1.05 : 0.60, 1);
  } else {
    rig.lipArc.rotation.z = Math.PI * 1.075;
    rig.lipArc.position.y = -0.052;
    rig.lipArc.scale.set(expr === 'happy' ? 1.22 : 1.0, expr === 'happy' ? 1.15 : 1.0, 1);
  }

  if (talking) {
    rig.mouthOpen.visible = true;
    const talkAmp = 0.42 + Math.abs(Math.sin(time * 15)) * 0.68;
    rig.mouthOpen.scale.set(1.05, talkAmp, 0.35);
    rig.lipArc.scale.y = 0.72;
  } else if (expr === 'happy') {
    rig.mouthOpen.visible = true;
    rig.mouthOpen.scale.set(1.12, 0.62, 0.35);
  } else if (expr === 'curious') {
    rig.mouthOpen.visible = true;
    rig.mouthOpen.scale.set(0.68, 0.68, 0.35);
  } else {
    rig.mouthOpen.visible = false;
  }
}
