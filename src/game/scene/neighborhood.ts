import * as THREE from 'three';
import {
  createIronGateTexture,
  createShopSignTexture,
  createSidewalkTexture,
  createWallPlasterTexture,
} from '../textures';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface SignSpec {
  title: string;
  sub: string;
  bg: string;
  fg: string;
  border: string;
}

interface HouseSpec {
  x: number;
  frontZ: number;
  facing: 1 | -1; // 1 = North row facing +Z, -1 = South row facing -Z
  w: number;
  h: number;
  d: number;
  wall: 'teal' | 'mustard' | 'gray' | 'cream' | 'terra' | 'sage' | 'blue';
  door: 'shutter' | 'wood' | 'accordion' | 'open';
  sign?: SignSpec;
  balcony?: boolean;
  rooftop?: 'tank' | 'antenna' | 'tin';
  noCollider?: boolean;
}

export interface NeighborhoodResult {
  colliders: BoxCollider[];
  noelBulbs: THREE.MeshStandardMaterial[];
  starMat: THREE.MeshStandardMaterial;
  addNoelGarland: (
    parent: THREE.Object3D,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    sag?: number,
    withPineSwag?: boolean,
    withOrnaments?: boolean,
  ) => void;
  createNoelWreath: (scale?: number) => THREE.Group;
  updateNoelLights: (time: number) => void;
}

export function buildNeighborhood(
  group: THREE.Group,
  mats: {
    asphalt: THREE.MeshStandardMaterial;
    ton: THREE.MeshStandardMaterial;
    metal: THREE.MeshStandardMaterial;
    inox: THREE.MeshStandardMaterial;
    poleFlyer: THREE.MeshStandardMaterial;
    polePlain: THREE.MeshStandardMaterial;
    glowSprite: THREE.CanvasTexture;
    stoolBlue: THREE.MeshStandardMaterial;
    stoolRed: THREE.MeshStandardMaterial;
  },
): NeighborhoodResult {
  const colliders: BoxCollider[] = [];
  const addCollider = (cx: number, cz: number, halfW: number, halfD: number) => {
    colliders.push({ minX: cx - halfW, maxX: cx + halfW, minZ: cz - halfD, maxZ: cz + halfD });
  };

  // --- Shared Plaster Wall Materials ---
  const plasterDefs: Record<HouseSpec['wall'], [string, string, number]> = {
    teal: ['#507b74', '#31402e', 55],
    mustard: ['#baa05e', '#464532', 71],
    gray: ['#71797c', '#3c4238', 93],
    cream: ['#c9bd9d', '#4f4a37', 112],
    terra: ['#9e6353', '#3d2f28', 131],
    sage: ['#6e8873', '#364436', 149],
    blue: ['#5c768a', '#313d42', 173],
  };
  const wallMats = {} as Record<HouseSpec['wall'], THREE.MeshStandardMaterial>;
  (Object.keys(plasterDefs) as HouseSpec['wall'][]).forEach((k) => {
    const [base, moss, seed] = plasterDefs[k];
    const tex = createWallPlasterTexture(base, moss, seed);
    wallMats[k] = new THREE.MeshStandardMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap,
      bumpScale: 0.02,
      roughness: 0.9,
    });
  });

  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x52616b, roughness: 0.52, metalness: 0.45 });
  const shutterWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b634b, roughness: 0.78 });
  const gateMat = new THREE.MeshStandardMaterial({ map: createIronGateTexture(), roughness: 0.65, metalness: 0.35 });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffe094 });
  const coolShopMat = new THREE.MeshBasicMaterial({ color: 0xe6f7ff });
  const darkWinMat = new THREE.MeshStandardMaterial({ color: 0x222930, roughness: 0.35 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.6, metalness: 0.5 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x767874, roughness: 0.92 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xd9b84a });
  const zebraMat = new THREE.MeshBasicMaterial({ color: 0xc9c6bd });

  // --- Base Ground Plane & Street Network ---
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(170, 170),
    new THREE.MeshStandardMaterial({ color: 0x292b2e, roughness: 0.96 }),
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.02;
  baseGround.receiveShadow = true;
  group.add(baseGround);

  // Main Asphalt Road (x: -54..54, z: -5.12..-1.48)
  const asphaltTex = mats.asphalt.map;
  if (asphaltTex) {
    asphaltTex.repeat.set(22, 1.3);
    asphaltTex.needsUpdate = true;
  }
  if (mats.asphalt.bumpMap) {
    mats.asphalt.bumpMap.repeat.set(22, 1.3);
    mats.asphalt.bumpMap.needsUpdate = true;
  }
  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(108, 3.64), mats.asphalt);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(0, 0.004, -3.30);
  mainRoad.receiveShadow = true;
  group.add(mainRoad);

  // Two Cross-Alley Lanes ("Ngõ 68" at x=-11.6, "Ngõ 72" at x=12.2)
  const alleyRoadMat = new THREE.MeshStandardMaterial({ color: 0x3f4147, roughness: 0.92 });
  [-11.6, 12.2].forEach((ax) => {
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 58), alleyRoadMat);
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(ax, 0.002, -1);
    lane.receiveShadow = true;
    group.add(lane);

    // Crosswalk zebra stripes across main road at alley mouths
    for (let s = -1.2; s <= 1.25; s += 0.6) {
      const zStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.7), zebraMat);
      zStrip.rotation.x = -Math.PI / 2;
      zStrip.position.set(ax + s, 0.007, -3.30);
      group.add(zStrip);
    }
  });

  // Yellow dashed centerline along main street
  for (let lx = -38; lx <= 38; lx += 3.2) {
    if (Math.abs(lx + 11.6) < 2.2 || Math.abs(lx - 12.2) < 2.2) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.09), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(lx, 0.007, -3.30);
    group.add(dash);
  }

  // --- Sidewalk Paving (Left/Right of central patio & along North side) ---
  const swTex = createSidewalkTexture();
  const makeSwMat = (rx: number, ry: number) =>
    new THREE.MeshStandardMaterial({
      map: (() => {
        const t = swTex.map.clone();
        t.repeat.set(rx, ry);
        t.needsUpdate = true;
        return t;
      })(),
      bumpMap: swTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.86,
    });

  // South sidewalk flanking central gạch bông patio (x: -4.3..4.3, z: -1.48..3.4)
  const swLeft = new THREE.Mesh(new THREE.BoxGeometry(46, 0.044, 6.9), makeSwMat(14, 2.2));
  swLeft.position.set(-27.3, 0.02, 1.95);
  swLeft.receiveShadow = true;
  group.add(swLeft);

  const swRight = new THREE.Mesh(new THREE.BoxGeometry(46, 0.044, 6.9), makeSwMat(14, 2.2));
  swRight.position.set(27.3, 0.02, 1.95);
  swRight.receiveShadow = true;
  group.add(swRight);

  const swBackCenter = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.044, 2.0), makeSwMat(2.6, 0.65));
  swBackCenter.position.set(0, 0.02, 4.4);
  swBackCenter.receiveShadow = true;
  group.add(swBackCenter);

  // North sidewalk across street (segments split neatly at the two alleys)
  const swNorthSegs: [number, number][] = [
    [-33.5, 40.2], // x < -13.4
    [0.3, 20.2], // x: -9.8..10.4
    [34.0, 40.0], // x > 14.0
  ];
  swNorthSegs.forEach(([cx, len]) => {
    const swN = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 2.8), makeSwMat(len / 3.2, 0.9));
    swN.position.set(cx, 0.04, -6.5);
    swN.receiveShadow = true;
    group.add(swN);

    const curbN = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.16), curbMat);
    curbN.position.set(cx, 0.045, -5.12);
    curbN.receiveShadow = true;
    group.add(curbN);
  });

  // South curbs outside central patio
  const curbSLeft = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.06, 0.16), curbMat);
  curbSLeft.position.set(-7.05, 0.03, -1.48);
  const curbSFarLeft = new THREE.Mesh(new THREE.BoxGeometry(28, 0.06, 0.16), curbMat);
  curbSFarLeft.position.set(-27.4, 0.03, -1.48);
  const curbSRight = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.06, 0.16), curbMat);
  curbSRight.position.set(7.35, 0.03, -1.48);
  const curbSFarRight = new THREE.Mesh(new THREE.BoxGeometry(28, 0.06, 0.16), curbMat);
  curbSFarRight.position.set(28.0, 0.03, -1.48);
  group.add(curbSLeft, curbSFarLeft, curbSRight, curbSFarRight);

  // --- Modular Shophouse ("Nhà Ống") Builder ---
  const waterTankMat = mats.inox;
  const laundryColors = [0xe85d5d, 0xf2c14e, 0x5dade2, 0xf4f6f7, 0x52b788];

  const buildHouse = (spec: HouseSpec) => {
    const { x, frontZ, facing, w, h, d, wall, door, sign, balcony, rooftop, noCollider } = spec;
    const hg = new THREE.Group();
    const cz = frontZ - (facing * d) / 2;
    hg.position.set(x, 0, cz);
    if (facing === -1) hg.rotation.y = Math.PI;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMats[wall]);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    hg.add(body);

    if (!noCollider) {
      addCollider(x, cz, w / 2 + 0.12, d / 2 + 0.12);
    }

    // Front corrugated iron awning
    const eave = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.24, 1.0), mats.ton);
    eave.position.set(0, 2.38, d / 2 + 0.40);
    eave.rotation.x = -Math.PI / 2 - 0.28;
    eave.castShadow = true;
    hg.add(eave);

    // Ground floor facade
    if (door === 'shutter') {
      const dr = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 2.05, 0.08), shutterMat);
      dr.position.set(0, 1.02, d / 2 + 0.02);
      hg.add(dr);
    } else if (door === 'accordion') {
      const dr = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 2.12, 0.08), gateMat);
      dr.position.set(0, 1.06, d / 2 + 0.02);
      hg.add(dr);
      const glowWin = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.24, 0.8), warmWinMat);
      glowWin.position.set(0, 1.45, d / 2 + 0.065);
      hg.add(glowWin);
    } else if (door === 'open') {
      const bay = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, 2.05), coolShopMat);
      bay.position.set(0, 1.04, d / 2 + 0.015);
      hg.add(bay);
      const innerCounter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.78, 0.35), shutterWoodMat);
      innerCounter.position.set(0, 0.4, d / 2 + 0.08);
      hg.add(innerCounter);
    } else {
      const dr = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.08), shutterWoodMat);
      dr.position.set(-w * 0.16, 1.02, d / 2 + 0.02);
      hg.add(dr);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.82), warmWinMat);
      win.position.set(w * 0.22, 1.42, d / 2 + 0.02);
      hg.add(win);
    }

    // Shop signboard above awning
    if (sign) {
      const sb = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w * 0.9, 3.3), 0.74, 0.09),
        new THREE.MeshStandardMaterial({
          map: createShopSignTexture(sign.title, sign.sub, sign.bg, sign.fg, sign.border),
          emissive: new THREE.Color(sign.bg),
          emissiveIntensity: 0.12,
          roughness: 0.6,
        }),
      );
      sb.position.set(0, 2.86, d / 2 + 0.14);
      hg.add(sb);
    }

    // AC outdoor unit
    const ac = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.44, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xd4d0c5, roughness: 0.7 }),
    );
    ac.position.set(w * 0.3, 3.1, d / 2 + 0.14);
    hg.add(ac);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), darkWinMat);
    fan.position.set(w * 0.3 - 0.08, 3.1, d / 2 + 0.285);
    hg.add(fan);

    // Upper floor windows (2nd floor + 3rd floor for taller townhouses)
    const floors = h > 6.6 ? 2 : 1;
    for (let fl = 0; fl < floors; fl++) {
      const fy = 3.65 + fl * 2.55;
      if (fy + 0.7 > h) break;
      const winL = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.88), fl === 0 ? warmWinMat : darkWinMat);
      winL.position.set(-w * 0.18, fy, d / 2 + 0.02);
      hg.add(winL);
      const shutR = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.88), shutterWoodMat);
      shutR.position.set(w * 0.22, fy, d / 2 + 0.02);
      hg.add(shutR);

      if (balcony && fl === 0) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.1, 0.65), curbMat);
        slab.position.set(0, 3.05, d / 2 + 0.32);
        hg.add(slab);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.62, 0.04), railMat);
        rail.position.set(0, 3.4, d / 2 + 0.62);
        hg.add(rail);
        // Hanging laundry shirt on balcony
        const shirtColor = laundryColors[Math.abs(Math.round(x)) % laundryColors.length];
        const shirt = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.42, 0.04),
          new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.85 }),
        );
        shirt.position.set(-w * 0.16, 3.36, d / 2 + 0.56);
        hg.add(shirt);
      }
    }

    // Rooftop details (Inox Sơn Hà water tank / antenna / corrugated tin shed)
    if (rooftop === 'tank') {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), railMat);
      stand.position.set(w * 0.16, h + 0.22, -0.2);
      hg.add(stand);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.05, 16), waterTankMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(w * 0.16, h + 0.82, -0.2);
      hg.add(tank);
    } else if (rooftop === 'antenna') {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), railMat);
      mast.position.set(-w * 0.2, h + 0.95, 0);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.03), waterTankMat);
      cross.position.set(-w * 0.2, h + 1.7, 0);
      hg.add(mast, cross);
    } else if (rooftop === 'tin') {
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.2, d + 0.3), mats.ton);
      roof.position.set(0, h + 0.14, 0);
      roof.rotation.x = -Math.PI / 2 - 0.12;
      hg.add(roof);
    }

    group.add(hg);
  };

  // --- Entire North Block (across the street, left -> right, split at Ngõ 68 & Ngõ 72) ---
  const northHouses: HouseSpec[] = [
    { x: -34.8, frontZ: -6.4, facing: 1, w: 4.8, h: 7.4, d: 3.4, wall: 'cream', door: 'accordion', rooftop: 'tank' },
    { x: -29.9, frontZ: -6.4, facing: 1, w: 4.5, h: 5.5, d: 3.3, wall: 'blue', door: 'open', sign: { title: 'GIẶT ỦI 68', sub: 'LẤY LIỀN • THƠM LỪNG', bg: '#e8f5ff', fg: '#15549c', border: '#2e86de' }, balcony: true },
    { x: -25.2, frontZ: -6.4, facing: 1, w: 4.5, h: 8.2, d: 3.5, wall: 'sage', door: 'open', sign: { title: 'NHÀ THUỐC TÂY', sub: 'DƯỢC SĨ TƯ VẤN 24/7', bg: '#f4fff6', fg: '#147a3d', border: '#26a65b' }, balcony: true, rooftop: 'tank' },
    { x: -20.6, frontZ: -6.4, facing: 1, w: 4.3, h: 6.4, d: 3.4, wall: 'gray', door: 'shutter', sign: { title: 'TIỆM NET 24H', sub: 'CẤU HÌNH MẠNH • MÁY LẠNH', bg: '#162847', fg: '#ffe066', border: '#4cc9f0' }, rooftop: 'antenna' },
    { x: -16.0, frontZ: -6.4, facing: 1, w: 4.6, h: 4.9, d: 3.4, wall: 'terra', door: 'accordion', sign: { title: 'CƠM BÌNH DÂN', sub: 'CHỈ TỪ 25.000Đ', bg: '#fff3cc', fg: '#b8251e', border: '#d97706' }, rooftop: 'tin' },
    // --- Ngõ 68 gap: x ∈ [-13.4, -9.8] ---
    { x: -7.9, frontZ: -6.4, facing: 1, w: 3.7, h: 5.8, d: 3.3, wall: 'teal', door: 'open', sign: { title: 'TẠP HÓA CÔ BA', sub: 'BIA • NƯỚC NGỌT • THẺ CÀO', bg: '#e6f2ff', fg: '#0c4a8a', border: '#e03131' }, balcony: true, rooftop: 'tank' },
    { x: -4.1, frontZ: -6.35, facing: 1, w: 3.7, h: 4.6, d: 3.1, wall: 'gray', door: 'shutter', sign: { title: 'SỬA XE ANH TÚ', sub: 'VÁ VỎ • THAY NHỚT', bg: '#fff8db', fg: '#1864ab', border: '#c92a2a' }, rooftop: 'tin' },
    { x: -0.1, frontZ: -6.5, facing: 1, w: 4.0, h: 7.4, d: 3.2, wall: 'mustard', door: 'wood', sign: { title: 'TRÀ ĐÁ • GIẢI KHÁT', sub: 'NHÂN TRẦN • NƯỚC SẤU', bg: '#f7d046', fg: '#a61b14', border: '#2c6e49' }, balcony: true, rooftop: 'tank' },
    { x: 4.1, frontZ: -6.35, facing: 1, w: 3.9, h: 5.2, d: 3.1, wall: 'teal', door: 'shutter', rooftop: 'antenna' },
    { x: 8.2, frontZ: -6.4, facing: 1, w: 4.0, h: 8.1, d: 3.3, wall: 'terra', door: 'open', sign: { title: 'CẮT TÓC NAM NỮ', sub: 'CẠO RÂU • RÁY TAI', bg: '#fff5f5', fg: '#b5171e', border: '#1d4ed8' }, balcony: true, rooftop: 'tank' },
    // --- Ngõ 72 gap: x ∈ [10.4, 14.0] ---
    { x: 16.4, frontZ: -6.4, facing: 1, w: 4.5, h: 5.5, d: 3.5, wall: 'mustard', door: 'open', sign: { title: 'PHỞ ANH HAI', sub: 'ĐAN PHƯỢNG • ĐẶC BIỆT BÒ TÁI', bg: '#f7cc38', fg: '#b31412', border: '#9c1610' }, balcony: true, rooftop: 'tin' },
    { x: 21.1, frontZ: -6.4, facing: 1, w: 4.4, h: 7.6, d: 3.4, wall: 'cream', door: 'accordion', sign: { title: 'CÀ PHÊ VỈA HÈ', sub: 'BẠC XỈU • NÂU ĐÁ', bg: '#3e2723', fg: '#ffe082', border: '#a1887f' }, balcony: true, rooftop: 'tank' },
    { x: 25.8, frontZ: -6.4, facing: 1, w: 4.5, h: 6.2, d: 3.4, wall: 'sage', door: 'shutter', rooftop: 'antenna' },
    { x: 30.6, frontZ: -6.4, facing: 1, w: 4.6, h: 8.6, d: 3.5, wall: 'blue', door: 'wood', balcony: true, rooftop: 'tank' },
    { x: 35.5, frontZ: -6.4, facing: 1, w: 4.8, h: 5.4, d: 3.5, wall: 'terra', door: 'shutter', rooftop: 'tin' },
  ];

  // --- Entire South Block (behind Em Tuyền's cart & flanking sidewalks, frontZ = +5.4) ---
  const southHouses: HouseSpec[] = [
    { x: -35.0, frontZ: 5.4, facing: -1, w: 4.8, h: 6.8, d: 3.4, wall: 'gray', door: 'shutter', rooftop: 'tank' },
    { x: -29.9, frontZ: 5.4, facing: -1, w: 4.7, h: 5.6, d: 3.3, wall: 'terra', door: 'accordion', sign: { title: 'ĐIỆN LẠNH MINH', sub: 'SỬA TỦ LẠNH • MÁY GIẶT', bg: '#e6f7ff', fg: '#0d47a1', border: '#1565c0' }, rooftop: 'tin' },
    { x: -25.0, frontZ: 5.4, facing: -1, w: 4.5, h: 8.2, d: 3.5, wall: 'cream', door: 'wood', balcony: true, rooftop: 'tank' },
    { x: -20.2, frontZ: 5.4, facing: -1, w: 4.6, h: 5.4, d: 3.4, wall: 'mustard', door: 'open', sign: { title: 'NƯỚC MÍA SIÊU SẠCH', sub: 'MÍA LAU • CỐT DỪA', bg: '#f0fff4', fg: '#1b6b33', border: '#2e7d32' }, rooftop: 'antenna' },
    { x: -15.6, frontZ: 5.4, facing: -1, w: 4.2, h: 6.9, d: 3.4, wall: 'teal', door: 'accordion', balcony: true, rooftop: 'tank' },
    // --- Ngõ 68 gap ---
    { x: -7.9, frontZ: 5.4, facing: -1, w: 3.8, h: 6.2, d: 3.3, wall: 'sage', door: 'open', sign: { title: 'MAY ĐO THANH XUÂN', sub: 'ÁO DÀI • SỬA QUẦN ÁO', bg: '#fff0f6', fg: '#9c144a', border: '#d63384' }, balcony: true },
    { x: -4.1, frontZ: 5.4, facing: -1, w: 3.8, h: 5.2, d: 3.2, wall: 'gray', door: 'wood', rooftop: 'antenna' },
    { x: 0.0, frontZ: 5.4, facing: -1, w: 4.3, h: 7.1, d: 3.4, wall: 'cream', door: 'accordion', sign: { title: 'NHÀ EM TUYỀN', sub: 'SỐ 42 • TỔ 3', bg: '#ffe8a3', fg: '#8f1d14', border: '#2b6cb0' }, balcony: true, rooftop: 'tank' },
    { x: 4.2, frontZ: 5.4, facing: -1, w: 4.0, h: 5.6, d: 3.2, wall: 'terra', door: 'shutter', rooftop: 'tin' },
    { x: 8.3, frontZ: 5.4, facing: -1, w: 3.9, h: 7.9, d: 3.3, wall: 'mustard', door: 'open', sign: { title: 'BÚN RIÊU CÔ LAN', sub: 'BÚN BÒ • CHẢ LỤA', bg: '#fff9db', fg: '#b51d14', border: '#e67700' }, balcony: true, rooftop: 'tank' },
    // --- Ngõ 72 gap ---
    { x: 16.3, frontZ: 5.4, facing: -1, w: 4.4, h: 6.4, d: 3.4, wall: 'blue', door: 'accordion', balcony: true, rooftop: 'tank' },
    { x: 21.0, frontZ: 5.4, facing: -1, w: 4.6, h: 5.2, d: 3.4, wall: 'teal', door: 'open', sign: { title: 'GỘI ĐẦU THẢO DƯỢC', sub: 'BỒ KẾT • SẢ CHANH', bg: '#f3fff6', fg: '#206b3b', border: '#2b8a3e' }, rooftop: 'tin' },
    { x: 25.8, frontZ: 5.4, facing: -1, w: 4.5, h: 8.4, d: 3.5, wall: 'cream', door: 'wood', balcony: true, rooftop: 'tank' },
    { x: 30.6, frontZ: 5.4, facing: -1, w: 4.6, h: 6.0, d: 3.4, wall: 'gray', door: 'shutter', rooftop: 'antenna' },
    { x: 35.5, frontZ: 5.4, facing: -1, w: 4.8, h: 7.2, d: 3.5, wall: 'terra', door: 'accordion', rooftop: 'tank' },
  ];

  // --- Side Alley Houses ("Trong Ngõ 68 & Ngõ 72") & Deeper Skyline Silhouettes ---
  const alleyAndSkyline: HouseSpec[] = [
    // Deep North alley inner houses framing the lane view
    { x: -15.4, frontZ: -14.0, facing: 1, w: 4.0, h: 5.6, d: 4.5, wall: 'mustard', door: 'wood', balcony: true },
    { x: -7.8, frontZ: -14.2, facing: 1, w: 4.0, h: 6.4, d: 4.5, wall: 'cream', door: 'accordion', rooftop: 'tank' },
    { x: -11.6, frontZ: -20.5, facing: 1, w: 6.2, h: 7.2, d: 4.2, wall: 'teal', door: 'wood', balcony: true, rooftop: 'tank' },
    { x: 8.4, frontZ: -14.0, facing: 1, w: 4.0, h: 6.0, d: 4.5, wall: 'blue', door: 'wood', balcony: true },
    { x: 16.0, frontZ: -14.4, facing: 1, w: 4.0, h: 5.4, d: 4.5, wall: 'terra', door: 'accordion', rooftop: 'tin' },
    { x: 12.2, frontZ: -20.5, facing: 1, w: 6.4, h: 7.8, d: 4.2, wall: 'mustard', door: 'wood', balcony: true, rooftop: 'tank' },
    // South alley inner houses
    { x: -11.6, frontZ: 17.5, facing: -1, w: 6.4, h: 6.8, d: 4.2, wall: 'sage', door: 'accordion', balcony: true, rooftop: 'tank' },
    { x: 12.2, frontZ: 17.5, facing: -1, w: 6.4, h: 7.2, d: 4.2, wall: 'cream', door: 'wood', balcony: true, rooftop: 'tank' },
    // End-of-street cap blocks closing the West & East road horizons cleanly
    { x: -41.5, frontZ: -1.5, facing: 1, w: 6.5, h: 9.0, d: 14.0, wall: 'gray', door: 'shutter', rooftop: 'tank', noCollider: true },
    { x: 42.0, frontZ: -1.5, facing: 1, w: 6.5, h: 9.2, d: 14.0, wall: 'blue', door: 'shutter', rooftop: 'tank', noCollider: true },
  ];

  // Alley compound brick walls (keeping player inside alley corridor)
  const alleyWallSpecs: [number, number, number, number][] = [
    [-13.6, -13.5, 0.35, 11.0],
    [-9.6, -13.5, 0.35, 11.0],
    [10.2, -13.5, 0.35, 11.0],
    [14.2, -13.5, 0.35, 11.0],
    [-13.6, 12.0, 0.35, 9.0],
    [-9.6, 12.0, 0.35, 9.0],
    [10.2, 12.0, 0.35, 9.0],
    [14.2, 12.0, 0.35, 9.0],
  ];
  alleyWallSpecs.forEach(([wx, wz, ww, wd]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 2.2, wd), wallMats.mustard);
    wall.position.set(wx, 1.1, wz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    addCollider(wx, wz, ww / 2 + 0.12, wd / 2);
  });

  // Distant 2nd-row neighborhood skyline silhouettes (minimal draw cost, rich city horizon)
  const skyRoofColors = [wallMats.gray, wallMats.teal, wallMats.terra, wallMats.blue, wallMats.cream];
  for (let i = -32; i <= 32; i += 6.4) {
    if (Math.abs(i + 11.6) < 3.6 || Math.abs(i - 12.2) < 3.6) continue;
    const bh = 7.5 + ((Math.abs(Math.round(i * 3)) % 4) * 1.4);
    const bN = new THREE.Mesh(new THREE.BoxGeometry(5.8, bh, 4.5), skyRoofColors[Math.abs(Math.round(i)) % skyRoofColors.length]);
    bN.position.set(i, bh / 2, -14.5);
    group.add(bN);
    const bS = new THREE.Mesh(new THREE.BoxGeometry(5.8, bh - 0.6, 4.5), skyRoofColors[(Math.abs(Math.round(i)) + 2) % skyRoofColors.length]);
    bS.position.set(i, (bh - 0.6) / 2, 14.5);
    group.add(bS);
  }

  northHouses.forEach(buildHouse);
  southHouses.forEach(buildHouse);
  alleyAndSkyline.forEach(buildHouse);

  // --- Noel Holiday Lighting Materials & Shared Ornament Builders ---
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x16161a });
  const pineGarlandMat = new THREE.MeshStandardMaterial({ color: 0x1f5c2e, roughness: 0.85 });
  const ribbonRedMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.48 });
  const baubleRedMat = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.16, metalness: 0.72 });
  const baubleGoldMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.18, metalness: 0.78 });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffe478,
    emissive: 0xffb703,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  const noelBulbs = [0xff3b3b, 0xffd43b, 0x2ecc71, 0x74d4ff].map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.25,
        roughness: 0.22,
      }),
  );
  const bulbGeo = new THREE.SphereGeometry(0.038, 8, 6);
  const baubleGeo = new THREE.SphereGeometry(0.062, 10, 8);

  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.23 : 0.10;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const sx = Math.cos(a) * r;
    const sy = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  starGeo.center();

  const createNoelWreath = (scale = 1): THREE.Group => {
    const wg = new THREE.Group();
    wg.scale.setScalar(scale);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.062, 8, 18), pineGarlandMat);
    wg.add(ring);
    // Crimson ribbon bow & tails at bottom/top of wreath
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), ribbonRedMat);
      loop.scale.set(1.25, 0.72, 0.45);
      loop.position.set(0.058 * s, 0.23, 0.055);
      loop.rotation.z = -0.35 * s;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.016), ribbonRedMat);
      tail.position.set(0.038 * s, 0.13, 0.052);
      tail.rotation.z = 0.24 * s;
      wg.add(loop, tail);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), baubleGoldMat);
    knot.position.set(0, 0.225, 0.065);
    wg.add(knot);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      const b = new THREE.Mesh(bulbGeo, noelBulbs[i % noelBulbs.length]);
      b.scale.setScalar(0.75);
      b.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.06);
      wg.add(b);
    }
    return wg;
  };

  const addNoelGarland = (
    parent: THREE.Object3D,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    sag = 0.34,
    withPineSwag = true,
    withOrnaments = false,
  ) => {
    const mid = p1.clone().lerp(p2, 0.5);
    mid.y = Math.min(p1.y, p2.y) - sag;
    const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
    const radius = withPineSwag ? 0.034 : 0.011;
    parent.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 18, radius, 6, false), withPineSwag ? pineGarlandMat : wireMat),
    );
    const len = p1.distanceTo(p2);
    const bulbCount = Math.max(6, Math.min(18, Math.round(len * 1.45)));
    for (let i = 1; i < bulbCount; i++) {
      const u = i / bulbCount;
      const pt = curve.getPoint(u);
      const b = new THREE.Mesh(bulbGeo, noelBulbs[i % noelBulbs.length]);
      b.position.copy(pt);
      b.position.y -= withPineSwag ? 0.048 : 0.035;
      parent.add(b);

      // Subtle warm glow sprites on select bulbs & hanging ornaments along main spans
      if (withOrnaments && (i === Math.floor(bulbCount / 2) || i % 4 === 0)) {
        const dropLen = i === Math.floor(bulbCount / 2) ? 0.34 : 0.22;
        const dropStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, dropLen, 5), wireMat);
        dropStem.position.set(pt.x, pt.y - dropLen * 0.5, pt.z);
        parent.add(dropStem);
        if (i === Math.floor(bulbCount / 2)) {
          const hangStar = new THREE.Mesh(starGeo, starMat);
          hangStar.scale.setScalar(0.88);
          hangStar.position.set(pt.x, pt.y - dropLen - 0.08, pt.z);
          parent.add(hangStar);
        } else {
          const orb = new THREE.Mesh(baubleGeo, i % 8 === 0 ? baubleRedMat : baubleGoldMat);
          orb.position.set(pt.x, pt.y - dropLen - 0.03, pt.z);
          parent.add(orb);
        }
      }
    }
  };

  // --- Street Utility Poles + Festive Noel Streetlight Decor + Continuous Wire Network ---
  const buildUtilityPole = (x: number, z: number, withLamp: boolean, realLight: boolean, lampDir: 1 | -1) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 5.2, 12), mats.poleFlyer);
    shaft.position.y = 2.6;
    shaft.castShadow = true;
    pg.add(shaft);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), mats.metal);
    bar.position.y = 4.6;
    pg.add(bar);
    [-0.45, 0, 0.45].forEach((ix) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.09, 8), mats.polePlain);
      ins.position.set(ix, 4.68, 0);
      pg.add(ins);
    });

    const meter = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.34, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xb0b5b8, roughness: 0.65 }),
    );
    meter.position.set(0, 1.9, 0.16);
    pg.add(meter);

    // Coiled evergreen tinsel & twinkling fairy lights spiraling around every streetlight pole!
    const spiralPts: THREE.Vector3[] = [];
    const spiralTurns = 3.5;
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      const a = t * Math.PI * 2 * spiralTurns;
      const py = 1.65 + t * 2.10;
      spiralPts.push(new THREE.Vector3(Math.cos(a) * 0.142, py, Math.sin(a) * 0.142));
    }
    const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);
    pg.add(new THREE.Mesh(new THREE.TubeGeometry(spiralCurve, 32, 0.024, 6, false), pineGarlandMat));
    for (let s = 1; s < 14; s++) {
      const pt = spiralCurve.getPoint(s / 14);
      const b = new THREE.Mesh(bulbGeo, noelBulbs[s % noelBulbs.length]);
      b.scale.setScalar(0.82);
      b.position.copy(pt).multiplyScalar(1.08);
      b.position.y = pt.y;
      pg.add(b);
    }

    // Festive Noel Wreath + Red Bow facing the street
    const wreath = createNoelWreath(0.95);
    wreath.position.set(0, 2.86, lampDir * 0.18);
    if (lampDir < 0) wreath.rotation.y = Math.PI;
    pg.add(wreath);

    if (withLamp) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.82), mats.metal);
      arm.position.set(0, 3.98, lampDir * 0.4);
      arm.rotation.x = lampDir * -0.18;
      pg.add(arm);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.36), ribbonRedMat);
      hood.position.set(0, 4.05, lampDir * 0.78);
      pg.add(hood);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd27a }),
      );
      bulb.position.set(0, 3.98, lampDir * 0.78);
      pg.add(bulb);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mats.glowSprite,
          color: 0xffbd59,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.position.copy(bulb.position);
      halo.scale.set(2.4, 2.4, 1);
      pg.add(halo);

      // Glowing golden 5-point Christmas Star crowning the streetlight!
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(0, 4.35, lampDir * 0.44);
      if (lampDir < 0) star.rotation.y = Math.PI;
      pg.add(star);
      const starHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mats.glowSprite,
          color: 0xffe066,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      starHalo.position.copy(star.position);
      starHalo.scale.set(1.45, 1.45, 1);
      pg.add(starHalo);

      // Dangling golden bauble under the lamp arm
      const bell = new THREE.Mesh(baubleGeo, baubleRedMat);
      bell.position.set(0, 3.82, lampDir * 0.52);
      pg.add(bell);

      if (realLight) {
        const streetLight = new THREE.PointLight(0xffb85c, 2.2, 11.5, 1.45);
        streetLight.position.set(0, 3.85, lampDir * 0.85);
        pg.add(streetLight);
      }
    }

    addCollider(x, z, 0.18, 0.18);
    group.add(pg);
  };

  const northPoles: [number, boolean, boolean][] = [
    [-27.5, true, false],
    [-15.2, true, true],
    [-3.85, true, true],
    [3.95, true, false],
    [15.4, true, true],
    [27.5, true, false],
  ];
  northPoles.forEach(([px, lamp, realLight]) => buildUtilityPole(px, -5.25, lamp, realLight, 1));

  // South-side poles along outer curb segments (symmetric street lamps on foreground side too!)
  buildUtilityPole(-20.0, -1.62, false, false, -1);
  buildUtilityPole(-7.2, -1.62, true, false, -1);
  buildUtilityPole(7.4, -1.62, true, false, -1);
  buildUtilityPole(20.5, -1.62, false, false, -1);

  const addWireSpan = (p1: THREE.Vector3, p2: THREE.Vector3, sag = 0.28) => {
    const mid = p1.clone().lerp(p2, 0.5);
    mid.y = Math.min(p1.y, p2.y) - sag;
    const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.011, 5, false), wireMat));
  };

  for (let i = 0; i < northPoles.length - 1; i++) {
    const x1 = northPoles[i][0];
    const x2 = northPoles[i + 1][0];
    addWireSpan(new THREE.Vector3(x1 - 0.35, 4.65, -5.25), new THREE.Vector3(x2 - 0.35, 4.65, -5.25), 0.34);
    addWireSpan(new THREE.Vector3(x1, 4.65, -5.25), new THREE.Vector3(x2, 4.65, -5.25), 0.42);
    // Festive Noel overhead pine & fairy light garland strung pole-to-pole across the north sidewalk!
    addNoelGarland(
      group,
      new THREE.Vector3(x1, 4.18, -5.20),
      new THREE.Vector3(x2, 4.18, -5.20),
      Math.abs(x2 - x1) < 10 ? 0.42 : 0.56,
      true,
      true,
    );
  }
  // Cross-street power & festive Noel overhead arches spanning across the road!
  [
    [-20.0, -15.2],
    [-7.2, -3.85],
    [7.4, 3.95],
    [20.5, 15.4],
  ].forEach(([sx, nx]) => {
    addWireSpan(new THREE.Vector3(sx, 4.55, -1.62), new THREE.Vector3(nx, 4.55, -5.25), 0.26);
    addNoelGarland(
      group,
      new THREE.Vector3(sx, 4.02, -1.62),
      new THREE.Vector3(nx, 4.02, -5.25),
      0.38,
      true,
      Math.abs(sx) < 10,
    );
  });
  addWireSpan(new THREE.Vector3(-3.85, 4.35, -5.25), new THREE.Vector3(-0.1, 3.95, -6.4), 0.18);
  addWireSpan(new THREE.Vector3(15.4, 4.35, -5.25), new THREE.Vector3(16.4, 3.95, -6.4), 0.18);

  // --- Sidewalk Street Trees ("Cây Xà Cừ / Cây Bàng") + Fairy Lights & Christmas Baubles ---
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4230, roughness: 0.92 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f5932, roughness: 0.85 });
  const canopyAltMat = new THREE.MeshStandardMaterial({ color: 0x3b693c, roughness: 0.85 });

  const buildStreetTree = (x: number, z: number, scale = 1) => {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    const pit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.95), curbMat);
    pit.position.y = 0.06;
    tg.add(pit);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * scale, 0.18 * scale, 2.5 * scale, 8), trunkMat);
    trunk.position.y = 1.25 * scale;
    trunk.castShadow = true;
    tg.add(trunk);
    const tufts: [number, number, number, number][] = [
      [0, 2.75, 0, 1.05],
      [-0.65, 2.45, 0.35, 0.82],
      [0.68, 2.5, -0.3, 0.85],
      [0.15, 2.6, 0.6, 0.78],
    ];
    tufts.forEach(([tx, ty, tz, r], idx) => {
      const leaf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * scale, 1),
        idx % 2 === 0 ? canopyMat : canopyAltMat,
      );
      leaf.position.set(tx * scale, ty * scale, tz * scale);
      leaf.castShadow = true;
      tg.add(leaf);
    });

    // Spiraled twinkling Noel fairy lights + ornaments around tree trunk & lush canopy
    for (let i = 0; i < 14; i++) {
      const a = i * 1.15;
      const inTrunk = i < 4;
      const rr = (inTrunk ? 0.21 : 0.88 + (i % 3) * 0.18) * scale;
      const yy = (inTrunk ? 1.1 + i * 0.28 : 2.15 + ((i * 3) % 5) * 0.22) * scale;
      const b = new THREE.Mesh(bulbGeo, noelBulbs[i % noelBulbs.length]);
      b.position.set(Math.cos(a) * rr, yy, Math.sin(a) * rr);
      tg.add(b);
      if (!inTrunk && i % 3 === 0) {
        const orb = new THREE.Mesh(baubleGeo, i % 6 === 0 ? baubleRedMat : baubleGoldMat);
        orb.position.set(Math.cos(a + 0.35) * rr * 1.02, yy - 0.12, Math.sin(a + 0.35) * rr * 1.02);
        tg.add(orb);
      }
    }

    addCollider(x, z, 0.52, 0.52);
    group.add(tg);
  };
  buildStreetTree(-23.5, -5.3, 1.05);
  buildStreetTree(-8.4, -1.9, 0.92);
  buildStreetTree(8.5, -1.9, 0.96);
  buildStreetTree(23.5, -5.3, 1.05);

  // --- Parked Vietnamese Scooters ("Xe Máy") & Sidewalk Cafe/Pho Stools ---
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.88 });
  const buildScooter = (x: number, z: number, yaw: number, colorHex: number) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0.04, z);
    sg.rotation.y = yaw;
    const paint = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.3 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x232226, roughness: 0.7 });
    for (const wz of [-0.48, 0.48]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 16), tireMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(0, 0.24, wz);
      wheel.castShadow = true;
      sg.add(wheel);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.26, 0.95), paint);
    frame.position.set(0, 0.48, -0.04);
    frame.castShadow = true;
    sg.add(frame);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.62), seatMat);
    seat.position.set(0, 0.66, -0.16);
    sg.add(seat);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.18), paint);
    neck.position.set(0, 0.68, 0.36);
    neck.rotation.x = -0.22;
    sg.add(neck);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), mats.inox);
    handle.position.set(0, 0.96, 0.30);
    sg.add(handle);
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.04), warmWinMat);
    headlight.position.set(0, 0.88, 0.42);
    sg.add(headlight);
    addCollider(x, z, 0.55, 0.55);
    group.add(sg);
  };
  buildScooter(-4.6, -5.45, 1.35, 0x9e2b22); // In front of Anh Tú motorbike repair
  buildScooter(15.2, -5.55, -0.8, 0x1c4e80); // Outside Phở Anh Hai
  buildScooter(1.65, 4.45, 0.45, 0x2d6a4f); // Em Tuyền's Dream scooter at home gate
  buildScooter(-16.8, -5.55, 0.9, 0x4a5568); // Outside Cơm Bình Dân

  // Street stools & tables outside Phở Anh Hai and Trà Đá
  const buildSidewalkSet = (cx: number, cz: number) => {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.50, 0.55), mats.inox);
    tbl.position.set(cx, 0.29, cz);
    tbl.castShadow = true;
    group.add(tbl);
    [[-0.52, 0], [0.52, 0]].forEach(([dx, dz], i) => {
      const st = new THREE.Mesh(
        new THREE.BoxGeometry(0.30, 0.32, 0.30),
        i === 0 ? mats.stoolBlue : mats.stoolRed,
      );
      st.position.set(cx + dx, 0.20, cz + dz);
      group.add(st);
    });
    addCollider(cx, cz, 0.65, 0.45);
  };
  buildSidewalkSet(-0.4, -5.55); // Trà Đá sidewalk table
  buildSidewalkSet(16.6, -5.55); // Phở Anh Hai sidewalk table
  buildSidewalkSet(-15.5, -5.55); // Cơm Bình Dân sidewalk table

  const updateNoelLights = (time: number) => {
    noelBulbs.forEach((mat, idx) => {
      const wave = 0.5 + 0.5 * Math.sin(time * 3.4 + idx * 1.57);
      mat.emissiveIntensity = 0.55 + wave * 1.35;
    });
    starMat.emissiveIntensity = 0.95 + Math.sin(time * 2.6) * 0.35;
  };

  return {
    colliders,
    noelBulbs,
    starMat,
    addNoelGarland,
    createNoelWreath,
    updateNoelLights,
  };
}
