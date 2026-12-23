import * as THREE from 'three';
import {
  createAsphaltTexture,
  createBambooWeaveTexture,
  createCorrugatedMetalTexture,
  createGachBongTexture,
  createGlowSprite,
  createMenuBoardTexture,
  createPaperBagTexture,
  createPoleFlyersTexture,
  createQrStandTexture,
  createSignboardTexture,
  createTinLabelTexture,
  createWoodTextures,
} from '../textures';
import { buildNeighborhood, type BoxCollider } from './neighborhood';

export const COUNTER_Y = 0.9;

export interface DineSeat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  occupiedBy: number | null;
}

export interface StallEnvironment {
  group: THREE.Group;
  colliders: BoxCollider[];
  dineSeats: DineSeat[];
  skyMaterial: THREE.ShaderMaterial;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  warmCanopyLights: THREE.PointLight[];
  lanternMeshes: { pivot: THREE.Group; phase: number; mat: THREE.MeshStandardMaterial }[];
  upgradeLanternGroup: THREE.Group;
  upgradeFlowerGroup: THREE.Group;
  starsPoints: THREE.Points;
  fireflies: THREE.Points;
  fireflyBase: Float32Array;
  trashTarget: THREE.Mesh;
  cashTarget: THREE.Mesh;
  qrTarget: THREE.Mesh;
  bagStackGroup: THREE.Group;
  coinTinGroup: THREE.Group;
  coinBurstOrigin: THREE.Vector3;
  bagSpawnOrigin: THREE.Vector3;
  update(time: number, dayProgress: number, freePlay: boolean): void;
  pulseCoinTin(): void;
  pulseQrStand(): void;
  pulseTrash(): void;
  setDrawerOpen(open: boolean): void;
  setUpgrades(lanterns: boolean, flowers: boolean): void;
}

export function buildEnvironment(scene: THREE.Scene): StallEnvironment {
  const group = new THREE.Group();
  scene.add(group);

  // --- Atmospheric Haze (Nostalgic Vietnamese suburban dusk, visible down the whole street) ---
  const fog = new THREE.FogExp2(0x323040, 0.014);
  scene.fog = fog;

  // --- Dusk Sky Dome ---
  const skyGeo = new THREE.SphereGeometry(105, 32, 24);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#1d2238') },
      uMid: { value: new THREE.Color('#4a465e') },
      uHorizon: { value: new THREE.Color('#b67d6a') },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t1 = smoothstep(-0.08, 0.25, h);
        float t2 = smoothstep(0.18, 0.85, h);
        vec3 col = mix(uHorizon, uMid, t1);
        col = mix(col, uZenith, t2);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyGeo, skyMaterial));

  // --- Hazy Pale Moon ---
  const moonGroup = new THREE.Group();
  moonGroup.position.set(22, 18, -58);
  moonGroup.add(
    new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 32),
      new THREE.MeshBasicMaterial({ color: 0xf7eed4, fog: false }),
    ),
  );
  const glowSpriteTex = createGlowSprite();
  const moonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: 0xf5dfb0,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  moonGlow.scale.set(13, 13, 1);
  moonGroup.add(moonGlow);
  group.add(moonGroup);

  // --- Sparse Faint Stars ---
  const starCount = 170;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.4 + 0.12;
    const r = 84;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 2;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf5efe0,
    size: 0.45,
    transparent: true,
    opacity: 0.35,
    fog: false,
    depthWrite: false,
  });
  const starsPoints = new THREE.Points(starGeo, starMat);
  group.add(starsPoints);

  // --- Lighting (Cool fluorescent tube contrast + dim evening fill + warm streetlight) ---
  const hemiLight = new THREE.HemisphereLight(0x8a95b5, 0x3b332c, 0.85);
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffdfb8, 1.05);
  sunLight.position.set(5, 9.5, 4.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 28;
  sunLight.shadow.camera.left = -8.5;
  sunLight.shadow.camera.right = 8.5;
  sunLight.shadow.camera.top = 7.0;
  sunLight.shadow.camera.bottom = -6.0;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  group.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x7c90bd, 0.55);
  rimLight.position.set(-4.5, 5.2, -6.5);
  group.add(rimLight);

  // --- Shared Retro Street Textures ---
  const woodDark = createWoodTextures('#57341e', '#351e0f', '#73462a', 5, 11);
  const woodWarm = createWoodTextures('#8f5d36', '#5c3719', '#ad7648', 6, 22);
  const woodTop = createWoodTextures('#9e683d', '#663e1e', '#bd8353', 7, 33);
  const asphalt = createAsphaltTexture();
  const gachBong = createGachBongTexture();
  const tonTex = createCorrugatedMetalTexture();
  const poleTex = createPoleFlyersTexture();
  const bambooTex = createBambooWeaveTexture();

  const matWoodDark = new THREE.MeshStandardMaterial({
    map: woodDark.map,
    bumpMap: woodDark.bumpMap,
    bumpScale: 0.015,
    roughness: 0.82,
    metalness: 0.03,
  });
  const matWoodWarm = new THREE.MeshStandardMaterial({
    map: woodWarm.map,
    bumpMap: woodWarm.bumpMap,
    bumpScale: 0.012,
    roughness: 0.72,
    metalness: 0.04,
  });
  const matWoodTop = new THREE.MeshStandardMaterial({
    map: woodTop.map,
    bumpMap: woodTop.bumpMap,
    bumpScale: 0.01,
    roughness: 0.60,
    metalness: 0.06,
  });
  const matMetal = new THREE.MeshStandardMaterial({
    color: 0x3b4047,
    roughness: 0.48,
    metalness: 0.68,
  });
  const inoxMat = new THREE.MeshStandardMaterial({
    color: 0xc2c9cf,
    roughness: 0.34,
    metalness: 0.82,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    bumpMap: asphalt.bumpMap,
    bumpScale: 0.02,
    roughness: 0.9,
    metalness: 0.04,
  });
  const tonMat = new THREE.MeshStandardMaterial({
    map: tonTex.map,
    bumpMap: tonTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.56,
    metalness: 0.42,
    side: THREE.DoubleSide,
  });
  const poleFlyerMat = new THREE.MeshStandardMaterial({ map: poleTex, roughness: 0.88 });
  const polePlainMat = new THREE.MeshStandardMaterial({ color: 0x7c7e7a, roughness: 0.9 });
  const stoolMatBlue = new THREE.MeshStandardMaterial({ color: 0x2268ad, roughness: 0.42, metalness: 0.05 });
  const stoolMatRed = new THREE.MeshStandardMaterial({ color: 0xc4352f, roughness: 0.42, metalness: 0.05 });

  // --- Entire Vietnamese Street & Surrounding Neighborhood ---
  const { colliders, addNoelGarland, createNoelWreath, updateNoelLights } = buildNeighborhood(group, {
    asphalt: asphaltMat,
    ton: tonMat,
    metal: matMetal,
    inox: inoxMat,
    poleFlyer: poleFlyerMat,
    polePlain: polePlainMat,
    glowSprite: glowSpriteTex,
    stoolBlue: stoolMatBlue,
    stoolRed: stoolMatRed,
  });

  // Retro patterned "gạch bông" veranda under Em Tuyền's cart & seating area
  const patio = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.045, 4.9),
    new THREE.MeshStandardMaterial({
      map: gachBong.map,
      bumpMap: gachBong.bumpMap,
      bumpScale: 0.015,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  patio.position.set(0, 0.02, 0.95);
  patio.receiveShadow = true;
  group.add(patio);

  // Curb right along Em Tuyền's patio edge
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.06, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x767874, roughness: 0.92 }),
  );
  curb.position.set(0, 0.03, -1.48);
  curb.receiveShadow = true;
  group.add(curb);

  // --- Em Tuyền's Street Food Stall Cart ("Xe Bánh Tráng Nướng") ---
  const cart = new THREE.Group();
  group.add(cart);

  // Main cabinet body
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.74, 1.24), matWoodDark);
  body.position.set(0, 0.47, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  cart.add(body);

  // Classic faded red-painted panels on cart body
  const redTrimMat = new THREE.MeshStandardMaterial({ color: 0x9e2b22, roughness: 0.65 });
  const panelGeo = new THREE.BoxGeometry(1.0, 0.44, 0.05);
  [-1.08, 0, 1.08].forEach((px) => {
    const frontPanel = new THREE.Mesh(panelGeo, redTrimMat);
    frontPanel.position.set(px, 0.47, -0.62);
    cart.add(frontPanel);
    const backPanel = new THREE.Mesh(panelGeo, redTrimMat);
    backPanel.position.set(px, 0.47, 0.62);
    cart.add(backPanel);
  });

  // Counter tabletop (warm wood + stainless inox trim edges)
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.08, 1.52), matWoodTop);
  counterTop.position.set(0, COUNTER_Y - 0.04, 0);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  cart.add(counterTop);

  [-0.76, 0.76].forEach((tz) => {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(3.98, 0.025, 0.025), inoxMat);
    edge.position.set(0, COUNTER_Y - 0.015, tz);
    cart.add(edge);
  });

  // Cart wheels
  [-1.88, 1.88].forEach((wx) => {
    const wheel = new THREE.Group();
    wheel.position.set(wx, 0.34, 0);
    wheel.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 10, 24), matMetal);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), inoxMat);
    wheel.add(hub);
    for (let s = 0; s < 8; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 6), matWoodWarm);
      spoke.rotation.z = (s / 8) * Math.PI;
      wheel.add(spoke);
    }
    cart.add(wheel);
  });

  // Support legs
  [[-1.65, -0.5], [1.65, -0.5], [-1.65, 0.5], [1.65, 0.5]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.11), matWoodDark);
    leg.position.set(lx, 0.08, lz);
    leg.castShadow = true;
    cart.add(leg);
  });

  // Metal/wood stall canopy posts supporting the corrugated iron roof
  const postCoords: [number, number][] = [
    [-1.86, -0.62],
    [1.86, -0.62],
    [-1.86, 0.62],
    [1.86, 0.62],
  ];
  postCoords.forEach(([px, pz]) => {
    const h = pz < 0 ? 2.08 : 1.94;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, h, 0.085), matMetal);
    post.position.set(px, COUNTER_Y + h / 2, pz);
    post.castShadow = true;
    cart.add(post);
  });

  const backBeam = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.09, 0.09), matMetal);
  backBeam.position.set(0, 2.94, -0.62);
  cart.add(backBeam);
  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.085, 0.085), matMetal);
  frontBeam.position.set(0, 2.80, 0.62);
  cart.add(frontBeam);

  // Corrugated metal roof ("mái tôn") instead of striped cloth!
  const awning = new THREE.Mesh(new THREE.PlaneGeometry(4.28, 1.92), tonMat);
  awning.position.set(0, 3.06, -0.02);
  awning.rotation.x = -Math.PI / 2 - 0.14;
  awning.castShadow = true;
  cart.add(awning);

  // --- Classic Bright Yellow Hand-Painted Signboard ("BÁNH TRÁNG NƯỚNG ★ EM TUYỀN ★") ---
  const signGeo = new THREE.BoxGeometry(2.68, 0.58, 0.08);
  const signTex = createSignboardTexture();
  const signSideMat = new THREE.MeshStandardMaterial({ color: 0x8a6416, roughness: 0.7 });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xffe699),
    emissiveIntensity: 0.28,
    roughness: 0.55,
  });
  const signboard = new THREE.Mesh(signGeo, [
    signSideMat, signSideMat, signSideMat, signSideMat, signFaceMat, signFaceMat,
  ]);
  signboard.position.set(0, 2.48, -0.64);
  cart.add(signboard);

  // --- Iconic White Fluorescent Tube Light ("Đèn Tuýp Huỳnh Quang") under roof! ---
  const tubeHousing = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.055, 0.075), inoxMat);
  tubeHousing.position.set(0, 2.13, -0.55);
  cart.add(tubeHousing);
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xf0f8ff });
  const tubeBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.64, 12), tubeMat);
  tubeBulb.rotation.z = Math.PI / 2;
  tubeBulb.position.set(0, 2.09, -0.55);
  cart.add(tubeBulb);

  const tubeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: 0xdcf0ff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  tubeGlow.position.set(0, 2.09, -0.55);
  tubeGlow.scale.set(2.4, 0.7, 1);
  cart.add(tubeGlow);

  // Main stall lights: stark cool-white fluorescent + warm counter bounce!
  const warmCanopyLights: THREE.PointLight[] = [];
  const tubeLightL = new THREE.PointLight(0xeef6ff, 2.4, 7.2, 1.3);
  tubeLightL.position.set(-0.75, 2.02, 0.05);
  cart.add(tubeLightL);
  const tubeLightR = new THREE.PointLight(0xffeed4, 2.0, 7.2, 1.3);
  tubeLightR.position.set(0.75, 2.02, 0.05);
  cart.add(tubeLightR);
  warmCanopyLights.push(tubeLightL, tubeLightR);

  // --- Standing Yellow Sidewalk Menu Board ("BẢNG GIÁ") ---
  const menuGroup = new THREE.Group();
  menuGroup.position.set(-2.68, 0, 0.05);
  menuGroup.rotation.y = 0.42;
  const menuTex = createMenuBoardTexture();
  const menuFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.05), matWoodWarm);
  menuFrame.position.y = 0.72;
  menuFrame.rotation.x = -0.14;
  menuFrame.castShadow = true;
  menuGroup.add(menuFrame);
  const menuFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.86),
    new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.7 }),
  );
  menuFace.position.set(0, 0.72, 0.028);
  menuFace.rotation.x = -0.14;
  menuGroup.add(menuFace);
  const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.04), matWoodDark);
  backLeg.position.set(0, 0.44, -0.22);
  backLeg.rotation.x = 0.25;
  menuGroup.add(backLeg);
  group.add(menuGroup);

  // --- Iconic Vietnamese Low Plastic Stools ("ghế nhựa") & Side Tables with Trà Đá ---
  const buildStool = (x: number, z: number, mat: THREE.Material, rot = 0, y = 0.02) => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    sg.rotation.y = rot;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.32), mat);
    seat.position.y = 0.32;
    seat.castShadow = true;
    seat.receiveShadow = true;
    sg.add(seat);
    [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.04), mat);
      leg.position.set(lx, 0.16, lz);
      leg.castShadow = true;
      sg.add(leg);
    });
    return sg;
  };

  const teaCupMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.18,
    transparent: true,
    opacity: 0.85,
  });
  const buildSideTable = (x: number, z: number, mat: THREE.Material, rotY: number) => {
    const tg = new THREE.Group();
    tg.position.set(x, 0.02, z);
    tg.rotation.y = rotY;
    const tblTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.44), mat);
    tblTop.position.y = 0.48;
    tblTop.castShadow = true;
    tblTop.receiveShadow = true;
    tg.add(tblTop);
    [[-0.24, -0.17], [0.24, -0.17], [-0.24, 0.17], [0.24, 0.17]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.04), mat);
      leg.position.set(lx, 0.24, lz);
      tg.add(leg);
    });
    // Tissue box, toothpick jar & 2 glasses of iced tea ("ly trà đá")
    const tissueBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.08, 0.10),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 }),
    );
    tissueBox.position.set(-0.14, 0.54, 0.04);
    const toothpickJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.035, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xd93838, roughness: 0.4 }),
    );
    toothpickJar.position.set(0.02, 0.545, -0.08);
    const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.09, 10), teaCupMat);
    cup1.position.set(0.16, 0.545, 0.06);
    const cup2 = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.09, 10), teaCupMat);
    cup2.position.set(0.18, 0.545, -0.08);
    tg.add(tissueBox, toothpickJar, cup1, cup2);
    group.add(tg);
  };

  // Front-Right & Front-Left patio dining tables + stools in clear view of counter camera
  buildSideTable(2.86, -0.78, stoolMatBlue, 0.12);
  buildSideTable(-3.28, -0.78, stoolMatRed, -0.14);

  const dineSeats: DineSeat[] = [
    { x: 2.46, y: 0.02, z: -1.22, yaw: 0.42, occupiedBy: null },
    { x: 3.24, y: 0.02, z: -1.18, yaw: -0.42, occupiedBy: null },
    { x: -3.62, y: 0.02, z: -1.20, yaw: 0.46, occupiedBy: null },
    { x: -2.92, y: 0.02, z: -1.28, yaw: -0.35, occupiedBy: null },
  ];
  group.add(buildStool(dineSeats[0].x, dineSeats[0].z, stoolMatBlue, dineSeats[0].yaw, 0.02));
  group.add(buildStool(dineSeats[1].x, dineSeats[1].z, stoolMatRed, dineSeats[1].yaw, 0.02));
  group.add(buildStool(dineSeats[2].x, dineSeats[2].z, stoolMatRed, dineSeats[2].yaw, 0.02));
  group.add(buildStool(dineSeats[3].x, dineSeats[3].z, stoolMatBlue, dineSeats[3].yaw, 0.02));

  // --- Raised Topping Rack behind the grill (`z = -0.39`) ---
  const rack = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.055, 0.34), matWoodWarm);
  rack.position.set(0, COUNTER_Y + 0.028, -0.39);
  rack.rotation.x = 0.14;
  rack.castShadow = true;
  rack.receiveShadow = true;
  cart.add(rack);

  // --- Woven Bamboo Trash Basket (left edge of counter) ---
  const bambooMat = new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.78 });
  const trashGroup = new THREE.Group();
  trashGroup.position.set(-1.58, COUNTER_Y + 0.005, -0.26);
  const basketWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.125, 0.21, 16, 1, true),
    new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.8, side: THREE.DoubleSide }),
  );
  basketWall.position.y = 0.105;
  basketWall.castShadow = true;
  trashGroup.add(basketWall);
  const basketRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 20), bambooMat);
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.y = 0.21;
  trashGroup.add(basketRim);
  const basketBase = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16), bambooMat);
  basketBase.rotation.x = -Math.PI / 2;
  basketBase.position.y = 0.01;
  trashGroup.add(basketBase);
  const trashTarget = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.16, 0.28, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  trashTarget.position.y = 0.14;
  trashTarget.userData = { action: 'trash' };
  trashGroup.add(trashTarget);
  cart.add(trashGroup);

  // --- Craft Paper Bags Stack ("Túi giấy") on far right ---
  const bagStackGroup = new THREE.Group();
  bagStackGroup.position.set(1.56, COUNTER_Y, -0.22);
  const bagMat = new THREE.MeshStandardMaterial({
    map: createPaperBagTexture(),
    roughness: 0.85,
  });
  for (let i = 0; i < 6; i++) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.30), bagMat);
    bag.position.set((Math.random() - 0.5) * 0.012, 0.008 + i * 0.015, (Math.random() - 0.5) * 0.012);
    bag.rotation.y = -0.15 + (Math.random() - 0.5) * 0.06;
    bag.castShadow = true;
    bag.receiveShadow = true;
    bagStackGroup.add(bag);
  }
  cart.add(bagStackGroup);

  // --- Interactive Cash Register Drawer ("Két Thối Tiền") + Vintage Coin Tin ("Tiền Lẻ") ---
  const cashBoxGroup = new THREE.Group();
  cashBoxGroup.position.set(1.42, COUNTER_Y, 0.28);
  const cashOuter = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.11, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x2c343d, roughness: 0.45, metalness: 0.65 }),
  );
  cashOuter.position.y = 0.055;
  cashOuter.castShadow = true;
  cashBoxGroup.add(cashOuter);

  const cashDrawer = new THREE.Group();
  cashDrawer.position.set(0, 0.05, 0);
  const drawerTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.06, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x4b2f1d, roughness: 0.7 }),
  );
  const drawerKnob = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.02), inoxMat);
  drawerKnob.position.set(0, 0.0, 0.135);
  // Colorful VND polymer note stacks visible when the drawer slides open!
  const noteColors = [0xd97757, 0x4b9b6a, 0xc8738e, 0x3e8ed0, 0xc5a147];
  noteColors.forEach((nc, idx) => {
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.02, 0.14),
      new THREE.MeshStandardMaterial({ color: nc, roughness: 0.65 }),
    );
    stack.position.set(-0.10 + idx * 0.05, 0.036, 0.02);
    cashDrawer.add(stack);
  });
  cashDrawer.add(drawerTray, drawerKnob);
  cashBoxGroup.add(cashDrawer);

  const cashTarget = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.24, 0.36),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  cashTarget.position.set(0, 0.10, 0.04);
  cashTarget.userData = { action: 'cashRegister' };
  cashBoxGroup.add(cashTarget);
  cart.add(cashBoxGroup);

  const coinTinGroup = new THREE.Group();
  coinTinGroup.position.set(1.74, COUNTER_Y, 0.32);
  const tinMat = new THREE.MeshStandardMaterial({
    map: createTinLabelTexture(),
    roughness: 0.36,
    metalness: 0.52,
  });
  const tinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.15, 20), tinMat);
  tinBody.position.y = 0.075;
  tinBody.castShadow = true;
  coinTinGroup.add(tinBody);
  const tinRim = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.011, 8, 20), inoxMat);
  tinRim.rotation.x = Math.PI / 2;
  tinRim.position.y = 0.15;
  coinTinGroup.add(tinRim);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcf40, roughness: 0.25, metalness: 0.88 });
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 12), goldMat);
    c.position.set((Math.random() - 0.5) * 0.08, 0.142 + i * 0.004, (Math.random() - 0.5) * 0.08);
    c.rotation.set((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3);
    coinTinGroup.add(c);
  }
  cart.add(coinTinGroup);

  // --- Acrylic VietQR Counter Stand ("Mã QR Chuyển Khoản") ---
  const qrStandGroup = new THREE.Group();
  qrStandGroup.position.set(1.12, COUNTER_Y, 0.44);
  qrStandGroup.rotation.y = -0.24;
  const qrBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.08), inoxMat);
  qrBase.position.y = 0.008;
  const qrMat = new THREE.MeshStandardMaterial({
    map: createQrStandTexture(),
    emissive: new THREE.Color(0x22c55e),
    emissiveIntensity: 0.08,
    roughness: 0.35,
  });
  const qrCard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.012), qrMat);
  qrCard.position.set(0, 0.10, 0);
  qrCard.rotation.x = -0.18;
  qrCard.castShadow = true;
  const qrTarget = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.24, 0.16),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  qrTarget.position.y = 0.11;
  qrTarget.userData = { action: 'cashRegister' };
  qrStandGroup.add(qrBase, qrCard, qrTarget);
  cart.add(qrStandGroup);

  // --- Starter Warm Hanging Bulbs & Upgradeable Vietnamese Lanterns ("Đèn Lồng") ---
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe8a6 });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x201d1c });
  const bulbPts: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const x = -1.65 + t * 3.3;
    const y = 2.00 - Math.sin(t * Math.PI) * 0.10;
    const z = -0.58;
    bulbPts.push(new THREE.Vector3(x, y, z));
    if (i === 0 || i === 4) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), bulbMat);
      bulb.position.set(x, y - 0.04, z);
      cart.add(bulb);
    }
  }

  const lanternMeshes: { pivot: THREE.Group; phase: number; mat: THREE.MeshStandardMaterial }[] = [];
  const createLantern = (x: number, y: number, z: number, colorHex: number, phase: number, scale = 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6), cordMat);
    string.position.y = -0.07;
    pivot.add(string);

    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.88,
      roughness: 0.5,
    });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.135 * scale, 16, 12), mat);
    b.scale.set(1.0, 0.86, 1.0);
    b.position.y = -0.23;
    pivot.add(b);

    const capMat = new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.7 });
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.065 * scale, 0.03, 12), capMat);
    topCap.position.y = -0.23 + 0.115 * scale;
    pivot.add(topCap);
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.042 * scale, 0.028, 12), capMat);
    botCap.position.y = -0.23 - 0.115 * scale;
    pivot.add(botCap);

    const tassel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01 * scale, 0.022 * scale, 0.11 * scale, 8),
      new THREE.MeshStandardMaterial({ color: 0xffc845, emissive: 0x805010, emissiveIntensity: 0.25 }),
    );
    tassel.position.y = -0.23 - 0.17 * scale;
    pivot.add(tassel);

    const lGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: colorHex,
        transparent: true,
        opacity: 0.30,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lGlow.position.y = -0.23;
    lGlow.scale.set(0.85 * scale, 0.85 * scale, 1);
    pivot.add(lGlow);

    lanternMeshes.push({ pivot, phase, mat });
    return pivot;
  };

  // Starter lanterns on far sides
  cart.add(createLantern(-1.72, 2.38, -0.58, 0xe84838, 0.2, 0.92));
  cart.add(createLantern(1.72, 2.38, -0.58, 0xf2b035, 1.8, 0.92));

  // Festive Noel pine garland across canopy beam + cozy corner wreaths & street-to-stall fairy light drops
  addNoelGarland(cart, new THREE.Vector3(-1.95, 2.94, -0.68), new THREE.Vector3(1.95, 2.94, -0.68), 0.14, true, false);
  addNoelGarland(group, new THREE.Vector3(-7.2, 3.88, -1.62), new THREE.Vector3(-1.98, 2.94, -0.64), 0.34, true, true);
  addNoelGarland(group, new THREE.Vector3(7.4, 3.88, -1.62), new THREE.Vector3(1.98, 2.94, -0.64), 0.34, true, true);
  [-1.86, 1.86].forEach((wx) => {
    const w = createNoelWreath(0.65);
    w.position.set(wx, 2.55, -0.54);
    cart.add(w);
  });

  // Upgrade lanterns group
  const upgradeLanternGroup = new THREE.Group();
  upgradeLanternGroup.add(createLantern(-1.32, 2.24, -0.56, 0xff5e7e, 0.9, 0.82));
  upgradeLanternGroup.add(createLantern(-0.88, 2.16, -0.58, 0x3ec6b8, 2.2, 0.76));
  upgradeLanternGroup.add(createLantern(0.88, 2.16, -0.58, 0xff9f43, 3.1, 0.76));
  upgradeLanternGroup.add(createLantern(1.32, 2.24, -0.56, 0xffe066, 4.0, 0.82));
  upgradeLanternGroup.visible = false;
  cart.add(upgradeLanternGroup);

  // --- Sidewalk Potted Plants & Upgrade Marigolds ("Chậu Cúc Vàng / Cây Cảnh") ---
  const potMat = new THREE.MeshStandardMaterial({ color: 0xa65a38, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x346b3b, roughness: 0.72 });
  const buildPlant = (x: number, y: number, z: number, flowerColors?: number[], scale = 1) => {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    pg.scale.setScalar(scale);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.22, 12), potMat);
    pot.position.y = 0.11;
    pot.castShadow = true;
    pg.add(pot);
    const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 14), potMat);
    potRim.rotation.x = Math.PI / 2;
    potRim.position.y = 0.21;
    pg.add(potRim);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 1), leafMat);
      leaf.position.set(Math.cos(a) * 0.11, 0.27 + (i % 2) * 0.05, Math.sin(a) * 0.11);
      leaf.castShadow = true;
      pg.add(leaf);
    }
    if (flowerColors) {
      flowerColors.forEach((fc, idx) => {
        const a = (idx / flowerColors.length) * Math.PI * 2 + 0.3;
        const blossom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.095, 1),
          new THREE.MeshStandardMaterial({ color: fc, roughness: 0.58 }),
        );
        blossom.position.set(Math.cos(a) * 0.09, 0.38 + (idx % 2) * 0.05, Math.sin(a) * 0.09);
        pg.add(blossom);
      });
    }
    return pg;
  };
  group.add(buildPlant(-2.12, 0.04, -0.52, undefined, 1.1));
  group.add(buildPlant(2.12, 0.04, -0.46, undefined, 1.1));

  const upgradeFlowerGroup = new THREE.Group();
  upgradeFlowerGroup.add(buildPlant(-2.06, 0.04, 0.26, [0xffc300, 0xff9f1c, 0xffe066], 1.32));
  upgradeFlowerGroup.add(buildPlant(2.08, 0.04, 0.28, [0xffc300, 0xff595e, 0xffe066], 1.32));
  upgradeFlowerGroup.add(buildPlant(-1.66, COUNTER_Y, -0.56, [0xffca3a, 0xff924c], 0.85));
  upgradeFlowerGroup.add(buildPlant(1.66, COUNTER_Y, -0.56, [0xffca3a, 0xff595e], 0.85));
  upgradeFlowerGroup.visible = false;
  group.add(upgradeFlowerGroup);

  // --- Street Night Insects / Motes around the Fluorescent Tube & Streetlight ---
  const ffCount = 22;
  const ffPos = new Float32Array(ffCount * 3);
  const fireflyBase = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const x = i < 12 ? (Math.random() - 0.5) * 2.2 : -3.0 + (Math.random() - 0.5) * 1.4;
    const y = i < 12 ? 1.8 + Math.random() * 0.6 : 3.2 + Math.random() * 0.9;
    const z = i < 12 ? -0.55 + (Math.random() - 0.5) * 0.6 : -2.4 + (Math.random() - 0.5) * 0.8;
    fireflyBase[i * 3] = x;
    fireflyBase[i * 3 + 1] = y;
    fireflyBase[i * 3 + 2] = z;
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = y;
    ffPos[i * 3 + 2] = z;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(
    ffGeo,
    new THREE.PointsMaterial({
      size: 0.08,
      map: glowSpriteTex,
      color: 0xfff5d6,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(fireflies);

  // Mood sky presets for authentic Vietnamese late-afternoon -> streetlamp dusk -> quiet night
  const sunsetZ = new THREE.Color('#2d334d');
  const sunsetM = new THREE.Color('#6a586c');
  const sunsetH = new THREE.Color('#c78769');

  const duskZ = new THREE.Color('#191f34');
  const duskM = new THREE.Color('#3a384c');
  const duskH = new THREE.Color('#825c5a');

  const nightZ = new THREE.Color('#0c101d');
  const nightM = new THREE.Color('#181d2c');
  const nightH = new THREE.Color('#2d2e3d');

  const tmpZ = new THREE.Color();
  const tmpM = new THREE.Color();
  const tmpH = new THREE.Color();

  let tinPulse = 0;
  let qrPulse = 0;
  let trashPulse = 0;
  let drawerTargetOpen = false;
  let drawerSlide = 0;

  return {
    group,
    colliders,
    dineSeats,
    skyMaterial,
    sunLight,
    hemiLight,
    warmCanopyLights,
    lanternMeshes,
    upgradeLanternGroup,
    upgradeFlowerGroup,
    starsPoints,
    fireflies,
    fireflyBase,
    trashTarget,
    cashTarget,
    qrTarget,
    bagStackGroup,
    coinTinGroup,
    coinBurstOrigin: new THREE.Vector3(1.52, COUNTER_Y + 0.22, 0.30),
    bagSpawnOrigin: new THREE.Vector3(1.56, COUNTER_Y + 0.14, -0.22),
    pulseCoinTin() {
      tinPulse = 1;
    },
    pulseQrStand() {
      qrPulse = 1;
    },
    pulseTrash() {
      trashPulse = 1;
    },
    setDrawerOpen(open: boolean) {
      drawerTargetOpen = open;
    },
    setUpgrades(lanterns: boolean, flowers: boolean) {
      upgradeLanternGroup.visible = lanterns;
      upgradeFlowerGroup.visible = flowers;
    },
    update(time: number, dayProgress: number, freePlay: boolean) {
      const p = freePlay ? 0.35 + Math.sin(time * 0.03) * 0.16 : Math.min(1, Math.max(0, dayProgress));
      if (p < 0.5) {
        const t = p * 2;
        tmpZ.copy(sunsetZ).lerp(duskZ, t);
        tmpM.copy(sunsetM).lerp(duskM, t);
        tmpH.copy(sunsetH).lerp(duskH, t);
      } else {
        const t = (p - 0.5) * 2;
        tmpZ.copy(duskZ).lerp(nightZ, t);
        tmpM.copy(duskM).lerp(nightM, t);
        tmpH.copy(duskH).lerp(nightH, t);
      }
      skyMaterial.uniforms.uZenith.value.copy(tmpZ);
      skyMaterial.uniforms.uMid.value.copy(tmpM);
      skyMaterial.uniforms.uHorizon.value.copy(tmpH);
      skyMaterial.uniforms.uTime.value = time;

      fog.color.copy(tmpM).lerp(tmpH, 0.35);
      starMat.opacity = THREE.MathUtils.clamp(0.15 + p * 0.58, 0.15, 0.78);

      sunLight.intensity = THREE.MathUtils.lerp(1.15, 0.52, p);
      hemiLight.intensity = THREE.MathUtils.lerp(0.88, 0.54, p);

      // Authentic subtle fluorescent tube micro-flicker every ~11s (retro Vietnamese street charm!)
      const cycle = time % 11.3;
      const flicker = cycle > 11.12 && cycle < 11.22 ? 0.65 : 1.0;
      tubeMat.color.setHex(flicker < 1 ? 0xb5c9db : 0xf0f8ff);
      tubeLightL.intensity = (2.15 + p * 0.75) * flicker;
      tubeLightR.intensity = (1.85 + p * 0.7) * flicker;

      lanternMeshes.forEach((lm) => {
        lm.pivot.rotation.z = Math.sin(time * 1.35 + lm.phase) * 0.065;
        lm.pivot.rotation.x = Math.cos(time * 1.05 + lm.phase * 1.3) * 0.03;
        lm.mat.emissiveIntensity = 0.78 + Math.sin(time * 3.1 + lm.phase) * 0.06 + p * 0.2;
      });
      updateNoelLights(time);

      const posAttr = fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < ffCount; i++) {
        const bx = fireflyBase[i * 3];
        const by = fireflyBase[i * 3 + 1];
        const bz = fireflyBase[i * 3 + 2];
        posAttr.setXYZ(
          i,
          bx + Math.sin(time * 2.4 + i * 1.7) * 0.14,
          by + Math.sin(time * 3.1 + i * 2.3) * 0.09,
          bz + Math.cos(time * 2.1 + i * 1.3) * 0.14,
        );
      }
      posAttr.needsUpdate = true;

      if (tinPulse > 0) {
        tinPulse = Math.max(0, tinPulse - 0.06);
        const s = 1 + Math.sin(tinPulse * Math.PI) * 0.18;
        coinTinGroup.scale.set(s, 1 / Math.sqrt(s), s);
      }
      if (qrPulse > 0) {
        qrPulse = Math.max(0, qrPulse - 0.04);
        const s = 1 + Math.sin(qrPulse * Math.PI) * 0.14;
        qrStandGroup.scale.setScalar(s);
        qrMat.emissiveIntensity = 0.08 + Math.sin(qrPulse * Math.PI) * 0.7;
      }
      const targetSlide = drawerTargetOpen ? 0.18 : 0;
      drawerSlide += (targetSlide - drawerSlide) * 0.18;
      cashDrawer.position.z = drawerSlide;
      if (trashPulse > 0) {
        trashPulse = Math.max(0, trashPulse - 0.06);
        const s = 1 + Math.sin(trashPulse * Math.PI) * 0.16;
        trashGroup.scale.set(s, 1 + Math.sin(trashPulse * Math.PI) * 0.1, s);
      }
    },
  };
}
