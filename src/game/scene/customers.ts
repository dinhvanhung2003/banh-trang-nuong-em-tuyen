import * as THREE from 'three';
import type { IngredientId } from '../types';
import { buildRealisticHuman } from './human';

export type CustomerState = 'walking_in' | 'waiting' | 'happy' | 'angry' | 'leaving';
export type CustomerWaitAction =
  | 'idle'
  | 'look_grill'
  | 'wave_order'
  | 'look_dog'
  | 'check_watch'
  | 'tap_foot'
  | 'stretch';

export interface CustomerEntity {
  id: number;
  slotIndex: number;
  name: string;
  required: IngredientId[];
  matched: Partial<Record<IngredientId, boolean>>;
  patience: number;
  maxPatience: number;
  price: number;
  isVip: boolean;
  state: CustomerState;
  stateTimer: number;
  reactionText: string;
  speechLine: string;
  waitAction: CustomerWaitAction;
  actionTimer: number;
  quoteTimer: number;
  greetWaveTimer: number;
  angryLeave: boolean;
  heldBag: THREE.Group;
  group: THREE.Group;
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
  targetX: number;
  targetZ: number;
  walkPhase: number;
  blinkTimer: number;
  bubbleScale: number;
}

const SKIN_TONES = [0xf7d2b5, 0xf0c29e, 0xe8b48e, 0xfbe0c7];
const COAT_COLORS = [
  0xc84b4b, // red wool sweater
  0x3b6e8c, // Đà Lạt navy cardigan
  0xd98f3b, // mustard knitwear
  0x48826b, // pine green jacket
  0x8b5a8e, // plum lavender sweater
  0xe3a8b8, // dusty pink coat
  0x5f6b7a, // slate hoodie
  0xf2e4cc, // cream jacket
];
const PANTS_COLORS = [0x2a3140, 0x3b3532, 0x1f2d3d, 0x4a433d];
const SHOE_COLORS = [0x2b2929, 0x5c3c28, 0xe8dfd1, 0x3a4d66];
const HAIR_COLORS = [0x1c1716, 0x2b1e19, 0x3b261b, 0x151418];
const SCARF_COLORS = [0xe85d5d, 0xf2c14e, 0x74b9ff, 0xfff3d6, 0x52b788];

export function createCustomerEntity(
  id: number,
  slotIndex: number,
  name: string,
  required: IngredientId[],
  price: number,
  maxPatience: number,
  isVip: boolean,
): CustomerEntity {
  // Spawn closer along the cobblestone lane so customers arrive briskly!
  const targetX = (slotIndex - 1) * 1.05;
  const targetZ = -1.68 - (slotIndex % 2) * 0.12;
  const fromLeft = id % 2 === 0;

  const isFemale = name.startsWith('Chị') || name.startsWith('Cô') || name.includes('Linh') || name.includes('Vy') || name.includes('Nhi');
  const styleIdx = id % 4;
  const scarfColor = SCARF_COLORS[(id * 7) % SCARF_COLORS.length];

  const rig = buildRealisticHuman({
    gender: isFemale ? 'female' : 'male',
    skinColor: SKIN_TONES[id % SKIN_TONES.length],
    shirtColor: isVip ? 0xf2b749 : COAT_COLORS[(id * 3) % COAT_COLORS.length],
    pantsColor: PANTS_COLORS[id % PANTS_COLORS.length],
    shoeColor: SHOE_COLORS[id % SHOE_COLORS.length],
    hairColor: HAIR_COLORS[(id * 5) % HAIR_COLORS.length],
    hairStyle: isFemale ? (styleIdx === 0 ? 'ponytail' : styleIdx === 2 ? 'bun' : 'bob') : 'short',
    scarfColor,
    hat: isVip ? 'vip' : styleIdx === 0 ? 'nonla' : styleIdx === 1 ? 'beanie' : 'none',
    hatColor: scarfColor,
    glasses: styleIdx === 2,
    heightScale: name.startsWith('Bé') ? 0.88 : isFemale ? 0.96 : 1.03,
  });

  rig.group.position.set(fromLeft ? -6.8 : 6.8, 0, targetZ - 0.1);

  // Cute craft paper snack bag held in customer's right hand once served!
  const heldBag = new THREE.Group();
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
  heldBag.add(bagBody, bagCrest, bagStamp);
  heldBag.position.set(0.01, -0.27, 0.05);
  heldBag.rotation.set(0.25, -0.2, 0.1);
  heldBag.visible = false;
  rig.elbowR.add(heldBag);

  return {
    id,
    slotIndex,
    name,
    required,
    matched: {},
    patience: maxPatience,
    maxPatience,
    price,
    isVip,
    state: 'walking_in',
    stateTimer: 0,
    reactionText: '',
    speechLine: '',
    waitAction: 'idle',
    actionTimer: 1.5,
    quoteTimer: 3.5 + Math.random() * 2,
    greetWaveTimer: 0,
    angryLeave: false,
    heldBag,
    group: rig.group,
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
    targetX,
    targetZ,
    walkPhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.5 + Math.random() * 2.5,
    bubbleScale: 0,
  };
}
