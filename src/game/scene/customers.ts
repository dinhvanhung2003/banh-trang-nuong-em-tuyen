import * as THREE from 'three';
import type { IngredientId } from '../types';

export type CustomerState = 'walking_in' | 'waiting' | 'happy' | 'angry' | 'leaving';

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
  group: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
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
  0xf2e4cc, // cream áo dài/áo len
];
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
  const group = new THREE.Group();

  // Spawn closer along the cobblestone lane so customers arrive briskly!
  const targetX = (slotIndex - 1) * 1.05;
  const targetZ = -1.68 - (slotIndex % 2) * 0.12;
  const fromLeft = id % 2 === 0;
  group.position.set(fromLeft ? -3.1 : 3.1, 0, targetZ - 0.1);

  const skinColor = SKIN_TONES[id % SKIN_TONES.length];
  const coatColor = isVip ? 0xf2b749 : COAT_COLORS[(id * 3) % COAT_COLORS.length];
  const hairColor = HAIR_COLORS[(id * 5) % HAIR_COLORS.length];
  const scarfColor = SCARF_COLORS[(id * 7) % SCARF_COLORS.length];

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62 });
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.78 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x2f3542, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.75 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: scarfColor, roughness: 0.82 });

  // Cozy stylized rounded proportions (Nendoroid / Studio Ghibli diorama charm!)
  const legGeo = new THREE.CapsuleGeometry(0.08, 0.34, 6, 10);
  const legL = new THREE.Mesh(legGeo, pantMat);
  legL.position.set(-0.11, 0.28, 0);
  legL.castShadow = true;
  group.add(legL);
  const legR = new THREE.Mesh(legGeo, pantMat);
  legR.position.set(0.11, 0.28, 0);
  legR.castShadow = true;
  group.add(legR);

  // Cute winter torso / sweater coat
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.34, 10, 14), coatMat);
  torso.position.y = 0.82;
  torso.scale.set(1.0, 1.0, 0.82);
  torso.castShadow = true;
  group.add(torso);

  // Cozy Đà Lạt knit scarf around neck!
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.055, 8, 18), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.09;
  scarf.castShadow = true;
  group.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.03), scarfMat);
  scarfTail.position.set(0.09, 0.96, 0.16);
  scarfTail.rotation.z = -0.14;
  group.add(scarfTail);

  // Arms with cute rounded little hands!
  const armGeo = new THREE.CapsuleGeometry(0.068, 0.25, 6, 10);
  const armL = new THREE.Mesh(armGeo, coatMat);
  armL.position.set(-0.245, 0.85, 0.04);
  armL.rotation.z = 0.22;
  armL.castShadow = true;
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
  handL.position.set(0, -0.17, 0.01);
  armL.add(handL);
  group.add(armL);

  const armR = new THREE.Mesh(armGeo, coatMat);
  armR.position.set(0.245, 0.85, 0.04);
  armR.rotation.z = -0.22;
  armR.castShadow = true;
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
  handR.position.set(0, -0.17, 0.01);
  armR.add(handR);
  group.add(armR);

  // Head group (cute big expressive head)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.34, 0);
  group.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 18), skinMat);
  head.scale.set(1.04, 0.97, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // Rosy cheeks!
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: 0.52 });
  const cheekL = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12), blushMat);
  cheekL.position.set(-0.125, -0.035, 0.215);
  cheekL.rotation.y = -0.4;
  headGroup.add(cheekL);
  const cheekR = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12), blushMat);
  cheekR.position.set(0.125, -0.035, 0.215);
  cheekR.rotation.y = 0.4;
  headGroup.add(cheekR);

  // Shiny dark eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1818 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 8), eyeMat);
  eyeL.position.set(-0.088, 0.015, 0.22);
  headGroup.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 8), eyeMat);
  eyeR.position.set(0.088, 0.015, 0.22);
  headGroup.add(eyeR);

  // Cute eye catchlight sparkles
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shL = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), shineMat);
  shL.position.set(-0.01, 0.012, 0.024);
  eyeL.add(shL);
  const shR = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), shineMat);
  shR.position.set(-0.01, 0.012, 0.024);
  eyeR.add(shR);

  // Sweet tiny smiling mouth!
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.008, 6, 14, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x8f4038 }),
  );
  smile.position.set(0, -0.058, 0.226);
  smile.rotation.z = Math.PI;
  headGroup.add(smile);

  // Softly positioned hair cap sitting cleanly above forehead (no dark band over eyes!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.256, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.49),
    hairMat,
  );
  hairCap.position.y = 0.055;
  hairCap.rotation.x = -0.34;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // Diverse charming Vietnamese headwear & hair accents!
  const style = id % 4;
  if (isVip) {
    // Golden cute beret / VIP star hat
    const vipHat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.075, 18),
      new THREE.MeshStandardMaterial({ color: 0xd93838, roughness: 0.6 }),
    );
    vipHat.position.set(0, 0.23, -0.02);
    vipHat.rotation.z = 0.1;
    headGroup.add(vipHat);
    const starPin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xd99b00, emissiveIntensity: 0.45 }),
    );
    starPin.position.set(0, 0.28, 0.16);
    headGroup.add(starPin);
  } else if (style === 0) {
    // Iconic Vietnamese Nón lá (conical leaf hat)!
    const nonLa = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.25, 22, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xe8cc8e, roughness: 0.78, side: THREE.DoubleSide }),
    );
    nonLa.position.set(0, 0.26, -0.01);
    nonLa.castShadow = true;
    headGroup.add(nonLa);
  } else if (style === 1) {
    // Cute Đà Lạt knit beanie ("nón len") with pom-pom!
    const beanieMat = new THREE.MeshStandardMaterial({ color: scarfColor, roughness: 0.88 });
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.255, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      beanieMat,
    );
    beanie.position.y = 0.08;
    headGroup.add(beanie);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 18), beanieMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.12;
    headGroup.add(cuff);
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.92 }),
    );
    pom.position.y = 0.35;
    headGroup.add(pom);
  } else if (style === 2) {
    // Top hair bun + round glasses
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), hairMat);
    bun.position.set(0, 0.26, -0.14);
    headGroup.add(bun);
    const gMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1a, metalness: 0.6, roughness: 0.3 });
    const gl = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 6, 16), gMat);
    gl.position.set(-0.088, 0.015, 0.235);
    const gr = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 6, 16), gMat);
    gr.position.set(0.088, 0.015, 0.235);
    headGroup.add(gl, gr);
  } else {
    // Soft bob hair side curls
    const sideL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.15, 6, 8), hairMat);
    sideL.position.set(-0.22, -0.04, 0.04);
    const sideR = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.15, 6, 8), hairMat);
    sideR.position.set(0.22, -0.04, 0.04);
    headGroup.add(sideL, sideR);
  }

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
    group,
    headGroup,
    armL,
    armR,
    eyeL,
    eyeR,
    targetX,
    targetZ,
    walkPhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.5 + Math.random() * 2.5,
    bubbleScale: 0,
  };
}
