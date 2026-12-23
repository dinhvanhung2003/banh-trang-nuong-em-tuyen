import * as THREE from 'three';
import type { IngredientId, PaymentKind } from '../types';
import { buildRealisticHuman, type HumanAgeGroup, type HumanExpression, type HumanStyle } from './human';

export type CustomerState =
  | 'walking_in'
  | 'waiting'
  | 'paying'
  | 'happy'
  | 'angry'
  | 'walking_to_seat'
  | 'eating_seated'
  | 'leaving';
export type CustomerVehicleType = 'none' | 'scooter' | 'bicycle';
export type CustomerWaitAction =
  | 'idle'
  | 'look_grill'
  | 'wave_order'
  | 'look_dog'
  | 'check_watch'
  | 'tap_foot'
  | 'stretch'
  | 'take_photo'
  | 'sniff_aroma'
  | 'fan_self'
  | 'cross_arms'
  | 'rub_belly'
  | 'check_phone';

export interface CustomerEntity {
  id: number;
  slotIndex: number;
  name: string;
  required: IngredientId[];
  requiredCounts: Partial<Record<IngredientId, number>>;
  matched: Partial<Record<IngredientId, boolean>>;
  patience: number;
  maxPatience: number;
  price: number;
  isVip: boolean;
  vehicleType: CustomerVehicleType;
  fromLeft: boolean;
  state: CustomerState;
  paymentKind?: PaymentKind;
  stateTimer: number;
  reactionText: string;
  speechLine: string;
  waitAction: CustomerWaitAction;
  expression: HumanExpression;
  actionTimer: number;
  quoteTimer: number;
  greetWaveTimer: number;
  talkTimer: number;
  angryLeave: boolean;
  heldBag: THREE.Group;
  heldSnack: THREE.Group;
  bagInVehicle: THREE.Group | null;
  heldCash: THREE.Mesh;
  heldPhone: THREE.Group;
  seatIndex: number;
  group: THREE.Group;
  bodyRoot: THREE.Group;
  headGroup: THREE.Group;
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
  wheelF: THREE.Object3D | null;
  wheelR: THREE.Object3D | null;
  pedalGroup: THREE.Object3D | null;
  targetX: number;
  targetZ: number;
  walkPhase: number;
  blinkTimer: number;
  bubbleScale: number;
}

const SKIN_TONES = [0xf7d2b5, 0xf0c29e, 0xe8b48e, 0xfbe0c7];
const YOUTH_SHIRTS = [0xffffff, 0xc84b4b, 0x3b6e8c, 0xd98f3b, 0x48826b, 0x8b5a8e, 0xe3a8b8, 0x5f6b7a, 0x2563eb];
const ELDER_SHIRTS = [0xd8ccb8, 0x6b705c, 0x7f5539, 0x5c6b73, 0xa98467, 0x4a5568];
const SUN_JACKET_COLORS = [0x89c2d9, 0xf4a2b8, 0x8ecae6, 0x95d5b2, 0xadb5bd];
const PANTS_COLORS = [0x2a3140, 0x3b3532, 0x1f2d3d, 0x4a433d, 0x3d5a80];
const SKIRT_COLORS = [0x1e293b, 0x7f1d1d, 0x9d7a54, 0x365314, 0x581c87];
const SHOE_COLORS = [0x2b2929, 0x5c3c28, 0xe8dfd1, 0x3a4d66, 0xb91c1c];
const HAIR_COLORS = [0x1c1716, 0x2b1e19, 0x3b261b, 0x151418];
const ELDER_HAIR = [0xd1d5db, 0x9ca3af, 0x4b5563];
const SCARF_COLORS = [0xe85d5d, 0xf2c14e, 0x74b9ff, 0xfff3d6, 0x52b788];
const VEHICLE_COLORS = [0x9e2b22, 0x1c4e80, 0x2d6a4f, 0xd97706, 0x4b5563, 0xe5e7eb, 0x0f766e];

function detectAgeGroup(name: string): HumanAgeGroup {
  if (name.startsWith('Bé')) return 'kid';
  if (name.startsWith('Ông') || name.startsWith('Bà') || name.startsWith('Bác') || name.startsWith('Cô') || name.startsWith('Chú')) {
    return 'elder';
  }
  if (name.startsWith('Bạn') || name.startsWith('Em')) return 'teen';
  return 'adult';
}

function detectFemale(name: string): boolean {
  return (
    name.startsWith('Chị') ||
    name.startsWith('Cô') ||
    name.startsWith('Bà') ||
    name.includes('Linh') ||
    name.includes('Vy') ||
    name.includes('Nhi') ||
    name.includes('My') ||
    name.includes('Na') ||
    name.includes('Sóc')
  );
}

function buildHumanStyle(
  id: number,
  name: string,
  isVip: boolean,
  vehicle: CustomerVehicleType,
): HumanStyle {
  const ageGroup = detectAgeGroup(name);
  const isFemale = detectFemale(name);
  const isShipper = name.includes('Shipper');
  const s1 = (id * 7 + name.length * 3) % 12;
  const scarfColor = SCARF_COLORS[id % SCARF_COLORS.length];
  const onScooter = vehicle === 'scooter';

  if (ageGroup === 'kid') {
    return {
      gender: isFemale ? 'female' : 'male',
      ageGroup,
      skinColor: SKIN_TONES[id % SKIN_TONES.length],
      shirtColor: s1 % 2 === 0 ? 0xf8fafc : YOUTH_SHIRTS[(id * 3) % YOUTH_SHIRTS.length],
      pantsColor: s1 % 2 === 0 ? 0x1e3a8a : PANTS_COLORS[id % PANTS_COLORS.length],
      skirtColor: 0x1e293b,
      bottom: isFemale ? 'skirt' : 'shorts',
      redScarf: s1 % 2 === 0,
      backpackColor: s1 % 2 === 0 ? 0xe11d48 : 0x2563eb,
      shoeColor: SHOE_COLORS[id % SHOE_COLORS.length],
      sandals: s1 % 3 === 1,
      hairColor: HAIR_COLORS[id % HAIR_COLORS.length],
      hairStyle: isFemale ? (s1 % 2 === 0 ? 'pigtails' : 'bob') : s1 % 2 === 0 ? 'spiky' : 'short',
      hat: isVip ? 'vip' : s1 % 3 === 0 ? 'cap' : 'none',
      hatColor: 0xdc2626,
      glasses: s1 === 5,
      heightScale: 0.80 + (id % 3) * 0.02,
    };
  }

  if (ageGroup === 'elder') {
    return {
      gender: isFemale ? 'female' : 'male',
      ageGroup,
      skinColor: SKIN_TONES[(id + 1) % SKIN_TONES.length],
      shirtColor: isVip ? 0xf2b749 : ELDER_SHIRTS[(id * 5) % ELDER_SHIRTS.length],
      pantsColor: 0x22252a,
      longSleeves: s1 % 2 === 0,
      bottom: 'pants',
      shoeColor: 0x3b2f2f,
      sandals: true,
      hairColor: ELDER_HAIR[id % ELDER_HAIR.length],
      hairStyle: isFemale ? (s1 % 2 === 0 ? 'bun' : 'bob') : 'short',
      moustache: !isFemale && (name.startsWith('Ông') || name.startsWith('Bác') || s1 % 2 === 0),
      hat: isVip ? 'vip' : onScooter ? 'helmet' : isFemale ? (s1 % 2 === 0 ? 'nonla' : 'none') : s1 % 2 === 0 ? 'cap' : 'none',
      hatColor: isFemale ? 0x9ca3af : 0x475569,
      glasses: s1 % 2 === 0,
      scarfColor: s1 % 3 === 0 ? scarfColor : undefined,
      heightScale: isFemale ? 0.91 : 0.96,
    };
  }

  if (isShipper) {
    const grabGreen = s1 % 2 === 0 ? 0x00b14f : 0xf97316;
    return {
      gender: 'male',
      ageGroup: 'adult',
      skinColor: SKIN_TONES[id % SKIN_TONES.length],
      shirtColor: grabGreen,
      pantsColor: 0x1e293b,
      longSleeves: true,
      backpackColor: grabGreen,
      shoeColor: 0x1f2937,
      hairColor: 0x151418,
      hairStyle: 'short',
      hat: 'helmet',
      hatColor: grabGreen,
      glasses: s1 % 3 === 0,
      heightScale: 1.02,
    };
  }

  // Teens & Adults: wide variety of outfits (hoodies, sun-jackets, dresses/skirts, tees, crossbody/backpacks)
  const useSunJacket = onScooter && isFemale;
  const useSkirt = isFemale && vehicle !== 'scooter' && s1 % 3 === 0;
  const useShorts = !isFemale && vehicle !== 'scooter' && ageGroup === 'teen' && s1 % 3 === 1;
  const longSleeves = useSunJacket || (s1 % 2 === 0 && ageGroup === 'adult');

  const femaleHair: HumanStyle['hairStyle'][] = ['long', 'ponytail', 'bob', 'bun'];
  const maleHair: HumanStyle['hairStyle'][] = ['short', 'spiky'];

  return {
    gender: isFemale ? 'female' : 'male',
    ageGroup,
    skinColor: SKIN_TONES[id % SKIN_TONES.length],
    shirtColor: isVip
      ? 0xf2b749
      : useSunJacket
        ? SUN_JACKET_COLORS[id % SUN_JACKET_COLORS.length]
        : YOUTH_SHIRTS[(id * 3) % YOUTH_SHIRTS.length],
    pantsColor: PANTS_COLORS[id % PANTS_COLORS.length],
    skirtColor: SKIRT_COLORS[id % SKIRT_COLORS.length],
    bottom: useSkirt ? 'skirt' : useShorts ? 'shorts' : 'pants',
    longSleeves,
    shoeColor: SHOE_COLORS[id % SHOE_COLORS.length],
    sandals: s1 % 4 === 2,
    hairColor: HAIR_COLORS[(id * 5) % HAIR_COLORS.length],
    hairStyle: isFemale ? femaleHair[id % femaleHair.length] : maleHair[id % maleHair.length],
    scarfColor: !longSleeves && s1 % 5 === 0 ? scarfColor : undefined,
    backpackColor: ageGroup === 'teen' && s1 % 2 === 0 ? 0x334155 : undefined,
    crossbodyColor: isFemale && s1 % 3 === 1 ? 0x7c2d12 : undefined,
    hat: isVip
      ? 'vip'
      : onScooter
        ? 'helmet'
        : s1 % 4 === 0
          ? isFemale
            ? 'nonla'
            : 'cap'
          : s1 % 4 === 1
            ? 'beanie'
            : 'none',
    hatColor: onScooter ? SUN_JACKET_COLORS[(id + 1) % SUN_JACKET_COLORS.length] : scarfColor,
    glasses: s1 % 4 === 2,
    heightScale: ageGroup === 'teen' ? (isFemale ? 0.94 : 0.99) : isFemale ? 0.96 : 1.04,
  };
}

function makeBagMesh(): THREE.Group {
  const g = new THREE.Group();
  const bagBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.20, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.82 }),
  );
  const bagCrest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xe8ab4f, roughness: 0.6 }),
  );
  bagCrest.rotation.z = Math.PI / 2;
  bagCrest.position.y = 0.095;
  const bagStamp = new THREE.Mesh(
    new THREE.CircleGeometry(0.035, 12),
    new THREE.MeshBasicMaterial({ color: 0xb83227 }),
  );
  bagStamp.position.z = 0.042;
  g.add(bagBody, bagCrest, bagStamp);
  return g;
}

function makeFoldedSnackMesh(): THREE.Group {
  const g = new THREE.Group();
  const crust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.092, 0.022, 14, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xe6a844, roughness: 0.56 }),
  );
  crust.rotation.z = Math.PI / 2;
  const filling = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.145, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }),
  );
  filling.position.set(0.004, 0, 0);
  const chiliDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.3 }),
  );
  chiliDot.position.set(0.008, 0.025, 0.03);
  const greenDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0x3eb837, roughness: 0.5 }),
  );
  greenDot.position.set(0.008, -0.025, 0.035);
  g.add(crust, filling, chiliDot, greenDot);
  return g;
}

function buildCustomerVehicle(
  type: Exclude<CustomerVehicleType, 'none'>,
  paintHex: number,
): {
  group: THREE.Group;
  wheelF: THREE.Object3D;
  wheelR: THREE.Object3D;
  pedalGroup: THREE.Object3D | null;
  bagAnchor: THREE.Group;
} {
  const vg = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.88 });
  const paintMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.34, metalness: 0.3 });
  const inoxMat = new THREE.MeshStandardMaterial({ color: 0xd0d5dd, roughness: 0.28, metalness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222327, roughness: 0.72 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3bf });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  if (type === 'scooter') {
    const makeWheel = (z: number) => {
      const w = new THREE.Group();
      w.position.set(0, 0.24, z);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 18), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 12), inoxMat);
      hub.rotation.z = Math.PI / 2;
      w.add(tire, hub);
      vg.add(w);
      return w;
    };
    const wheelF = makeWheel(0.50);
    const wheelR = makeWheel(-0.50);

    // Step-through chassis + saddle + front apron
    const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.56), darkMat);
    floorboard.position.set(0, 0.27, 0.02);
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.55), paintMat);
    rearBody.position.set(0, 0.48, -0.34);
    rearBody.castShadow = true;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.60), darkMat);
    saddle.position.set(0, 0.65, -0.22);
    saddle.castShadow = true;
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.58, 0.18), paintMat);
    frontApron.position.set(0, 0.66, 0.36);
    frontApron.rotation.x = -0.22;
    frontApron.castShadow = true;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), inoxMat);
    handle.position.set(0, 0.96, 0.28);
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.04), lampMat);
    headlight.position.set(0, 0.88, 0.42);
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.04), tailMat);
    taillight.position.set(0, 0.56, -0.62);
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.52, 10), inoxMat);
    muffler.rotation.x = Math.PI / 2;
    muffler.position.set(0.17, 0.24, -0.40);
    vg.add(floorboard, rearBody, saddle, frontApron, handle, headlight, taillight, muffler);

    const bagAnchor = new THREE.Group();
    bagAnchor.position.set(0, 0.64, 0.25);
    bagAnchor.visible = false;
    bagAnchor.add(makeBagMesh());
    vg.add(bagAnchor);

    return { group: vg, wheelF, wheelR, pedalGroup: null, bagAnchor };
  }

  // Classic Bicycle with wire front basket
  const makeBikeWheel = (z: number) => {
    const w = new THREE.Group();
    w.position.set(0, 0.27, z);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 22), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    w.add(tire);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.46, 5), inoxMat);
      spoke.rotation.x = (s / 4) * Math.PI;
      w.add(spoke);
    }
    vg.add(w);
    return w;
  };
  const wheelF = makeBikeWheel(0.52);
  const wheelR = makeBikeWheel(-0.52);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 8), paintMat);
  downTube.position.set(0, 0.46, 0.14);
  downTube.rotation.x = -0.82;
  const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 8), paintMat);
  seatTube.position.set(0, 0.50, -0.14);
  seatTube.rotation.x = -0.22;
  const rearStay = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8), paintMat);
  rearStay.position.set(0, 0.36, -0.34);
  rearStay.rotation.x = 1.1;
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.68, 8), paintMat);
  fork.position.set(0, 0.56, 0.42);
  fork.rotation.x = -0.24;
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.24), new THREE.MeshStandardMaterial({ color: 0x6b3e1c, roughness: 0.7 }));
  saddle.position.set(0, 0.75, -0.18);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.032, 0.04), inoxMat);
  handle.position.set(0, 0.92, 0.32);
  // Front wire basket for student/commuter bicycle
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, wireframe: false });
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.19, 0.20), basketMat);
  basket.position.set(0, 0.76, 0.47);
  basket.castShadow = true;
  vg.add(downTube, seatTube, rearStay, fork, saddle, handle, basket);

  const pedalGroup = new THREE.Group();
  pedalGroup.position.set(0, 0.28, -0.06);
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.025), inoxMat);
  pedalGroup.add(crank);
  vg.add(pedalGroup);

  const bagAnchor = new THREE.Group();
  bagAnchor.position.set(0, 0.87, 0.47);
  bagAnchor.scale.setScalar(0.95);
  bagAnchor.visible = false;
  bagAnchor.add(makeBagMesh());
  vg.add(bagAnchor);

  return { group: vg, wheelF, wheelR, pedalGroup, bagAnchor };
}

export function createCustomerEntity(
  id: number,
  slotIndex: number,
  name: string,
  required: IngredientId[],
  price: number,
  maxPatience: number,
  isVip: boolean,
  allowVehicle = true,
  requiredCounts: Partial<Record<IngredientId, number>> = {},
): CustomerEntity {
  const fromLeft = id % 2 === 0;
  const ageGroup = detectAgeGroup(name);
  const isShipper = name.includes('Shipper');

  // ~42% of customers (and 100% of Shippers) ride a motorbike or bicycle up to buy!
  let vehicleType: CustomerVehicleType = 'none';
  if (allowVehicle) {
    if (isShipper) vehicleType = 'scooter';
    else if (ageGroup === 'kid') vehicleType = id % 3 === 0 ? 'bicycle' : 'none';
    else if (id % 5 === 1 || id % 5 === 3) vehicleType = 'scooter';
    else if (id % 5 === 4) vehicleType = 'bicycle';
  }

  const style = buildHumanStyle(id, name, isVip, vehicleType);
  const rig = buildRealisticHuman(style);

  const heldBag = makeBagMesh();
  heldBag.position.set(0.01, -0.27, 0.05);
  heldBag.rotation.set(0.25, -0.2, 0.1);
  heldBag.visible = false;
  rig.elbowR.add(heldBag);

  const heldSnack = makeFoldedSnackMesh();
  heldSnack.position.set(-0.01, -0.24, 0.075);
  heldSnack.rotation.set(0.35, 0.25, -0.2);
  heldSnack.visible = false;
  rig.elbowR.add(heldSnack);

  // Payment props held out in left hand during checkout ('paying' state)
  const heldCash = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.004, 0.075),
    new THREE.MeshStandardMaterial({ color: 0x4b9b6a, roughness: 0.55 }),
  );
  heldCash.position.set(0, -0.24, 0.07);
  heldCash.rotation.set(0.1, 0.25, 0);
  heldCash.visible = false;
  rig.elbowL.add(heldCash);

  const heldPhone = new THREE.Group();
  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.008, 0.135),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 }),
  );
  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.064, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x86efac }),
  );
  phoneScreen.rotation.x = -Math.PI / 2;
  phoneScreen.position.y = 0.005;
  heldPhone.add(phoneBody, phoneScreen);
  heldPhone.position.set(0, -0.24, 0.07);
  heldPhone.rotation.x = 0.2;
  heldPhone.visible = false;
  rig.elbowL.add(heldPhone);

  let targetX = (slotIndex - 1) * 1.05;
  let targetZ = -1.68 - (slotIndex % 2) * 0.12;
  let wheelF: THREE.Object3D | null = null;
  let wheelR: THREE.Object3D | null = null;
  let pedalGroup: THREE.Object3D | null = null;
  let bagInVehicle: THREE.Group | null = null;

  if (vehicleType !== 'none') {
    const bikeColor = isShipper
      ? (style.hatColor ?? 0x00b14f)
      : VEHICLE_COLORS[(id * 3) % VEHICLE_COLORS.length];
    const veh = buildCustomerVehicle(vehicleType, bikeColor);
    rig.group.add(veh.group);
    wheelF = veh.wheelF;
    wheelR = veh.wheelR;
    pedalGroup = veh.pedalGroup;
    bagInVehicle = veh.bagAnchor;

    // Seat character comfortably on saddle (accounts for child/elder heightScale!)
    rig.bodyRoot.position.set(0, vehicleType === 'bicycle' ? -0.10 : -0.14, -0.16);
    rig.group.rotation.y = fromLeft ? Math.PI / 2 : -Math.PI / 2;

    targetX = (slotIndex - 1) * 1.62;
    targetZ = slotIndex % 2 === 0 ? -2.72 : -3.22;
    rig.group.position.set(fromLeft ? -11.5 : 11.5, 0, targetZ);
  } else {
    rig.group.position.set(fromLeft ? -6.8 : 6.8, 0, targetZ - 0.1);
  }

  return {
    id,
    slotIndex,
    name,
    required,
    requiredCounts,
    matched: {},
    patience: maxPatience,
    maxPatience,
    price,
    isVip,
    vehicleType,
    fromLeft,
    state: 'walking_in',
    stateTimer: 0,
    reactionText: '',
    speechLine: '',
    waitAction: 'idle',
    expression: 'neutral',
    actionTimer: 1.5,
    quoteTimer: 3.5 + Math.random() * 2,
    greetWaveTimer: 0,
    talkTimer: 0,
    angryLeave: false,
    heldBag,
    heldSnack,
    bagInVehicle,
    heldCash,
    heldPhone,
    seatIndex: -1,
    group: rig.group,
    bodyRoot: rig.bodyRoot,
    headGroup: rig.head,
    armL: rig.armL,
    armR: rig.armR,
    elbowL: rig.elbowL,
    elbowR: rig.elbowR,
    legL: rig.legL,
    legR: rig.legR,
    kneeL: rig.kneeL,
    kneeR: rig.kneeR,
    eyeL: rig.eyeL,
    eyeR: rig.eyeR,
    browL: rig.browL,
    browR: rig.browR,
    lipArc: rig.lipArc,
    mouthOpen: rig.mouthOpen,
    happySquintL: rig.happySquintL,
    happySquintR: rig.happySquintR,
    wheelF,
    wheelR,
    pedalGroup,
    targetX,
    targetZ,
    walkPhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.5 + Math.random() * 2.5,
    bubbleScale: 0,
  };
}

export interface PasserbyNpc {
  id: number;
  vehicleType: CustomerVehicleType;
  dir: 1 | -1;
  speed: number;
  baseY: number;
  baseSeatY: number;
  walkPhase: number;
  blinkTimer: number;
  waved: boolean;
  waveTimer: number;
  group: THREE.Group;
  bodyRoot: THREE.Group;
  headGroup: THREE.Group;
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
  wheelF: THREE.Object3D | null;
  wheelR: THREE.Object3D | null;
  pedalGroup: THREE.Object3D | null;
}

export function createPasserbyNpc(id: number, name: string, spawnX?: number): PasserbyNpc {
  const fromLeft = id % 2 === 0;
  const dir: 1 | -1 = fromLeft ? 1 : -1;
  const ageGroup = detectAgeGroup(name);
  const isShipper = name.includes('Shipper');

  let vehicleType: CustomerVehicleType = 'none';
  if (isShipper) vehicleType = 'scooter';
  else if (ageGroup === 'kid') vehicleType = id % 3 === 0 ? 'bicycle' : 'none';
  else if (id % 5 === 1) vehicleType = 'scooter';
  else if (id % 5 === 3) vehicleType = 'bicycle';

  const style = buildHumanStyle(id + 37, name, false, vehicleType);
  const rig = buildRealisticHuman(style);

  let wheelF: THREE.Object3D | null = null;
  let wheelR: THREE.Object3D | null = null;
  let pedalGroup: THREE.Object3D | null = null;
  let baseY = 0.04; // North sidewalk top
  let baseSeatY = 0;
  let laneZ = -5.75 - (id % 3) * 0.22;
  let speed = 1.25 + (id % 4) * 0.16;

  if (vehicleType !== 'none') {
    const bikeColor = isShipper
      ? (style.hatColor ?? 0x00b14f)
      : VEHICLE_COLORS[(id * 5) % VEHICLE_COLORS.length];
    const veh = buildCustomerVehicle(vehicleType, bikeColor);
    rig.group.add(veh.group);
    wheelF = veh.wheelF;
    wheelR = veh.wheelR;
    pedalGroup = veh.pedalGroup;
    baseY = 0;
    baseSeatY = vehicleType === 'bicycle' ? -0.10 : -0.14;
    rig.bodyRoot.position.set(0, baseSeatY, -0.16);
    laneZ = fromLeft ? -2.22 : -4.25;
    speed = vehicleType === 'scooter' ? 4.8 + (id % 3) * 0.6 : 2.9 + (id % 3) * 0.35;
  } else if (id % 3 === 0) {
    // Carry a shopping/grocery tote bag while strolling down the street
    const bag = makeBagMesh();
    bag.position.set(0.01, -0.27, 0.05);
    bag.rotation.set(0.25, -0.2, 0.1);
    rig.elbowR.add(bag);
  }

  const startX = spawnX ?? (fromLeft ? -20.5 : 20.5);
  rig.group.position.set(startX, baseY, laneZ);
  rig.group.rotation.y = fromLeft ? Math.PI / 2 : -Math.PI / 2;

  return {
    id,
    vehicleType,
    dir,
    speed,
    baseY,
    baseSeatY,
    walkPhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.5 + Math.random() * 2.5,
    waved: false,
    waveTimer: 0,
    group: rig.group,
    bodyRoot: rig.bodyRoot,
    headGroup: rig.head,
    armL: rig.armL,
    armR: rig.armR,
    elbowL: rig.elbowL,
    elbowR: rig.elbowR,
    legL: rig.legL,
    legR: rig.legR,
    kneeL: rig.kneeL,
    kneeR: rig.kneeR,
    eyeL: rig.eyeL,
    eyeR: rig.eyeR,
    browL: rig.browL,
    browR: rig.browR,
    lipArc: rig.lipArc,
    mouthOpen: rig.mouthOpen,
    happySquintL: rig.happySquintL,
    happySquintR: rig.happySquintR,
    wheelF,
    wheelR,
    pedalGroup,
  };
}
