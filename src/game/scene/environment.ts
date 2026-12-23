import * as THREE from 'three';
import {
  createAwningTexture,
  createBambooWeaveTexture,
  createCobbleTextures,
  createGlowSprite,
  createMenuBoardTexture,
  createPaperBagTexture,
  createSignboardTexture,
  createTinLabelTexture,
  createWoodTextures,
} from '../textures';

export const COUNTER_Y = 0.9;

export interface StallEnvironment {
  group: THREE.Group;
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
  bagStackGroup: THREE.Group;
  coinTinGroup: THREE.Group;
  coinBurstOrigin: THREE.Vector3;
  bagSpawnOrigin: THREE.Vector3;
  update(time: number, dayProgress: number, freePlay: boolean): void;
  pulseCoinTin(): void;
  pulseTrash(): void;
  setUpgrades(lanterns: boolean, flowers: boolean): void;
}

export function buildEnvironment(scene: THREE.Scene): StallEnvironment {
  const group = new THREE.Group();
  scene.add(group);

  // --- Atmospheric Fog ---
  const fog = new THREE.FogExp2(0x1f1c38, 0.032);
  scene.fog = fog;

  // --- Sky Dome Shader (transitions sunset golden-peach -> indigo twilight -> starry night) ---
  const skyGeo = new THREE.SphereGeometry(55, 32, 24);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#222455') },
      uMid: { value: new THREE.Color('#663c6c') },
      uHorizon: { value: new THREE.Color('#ff9a62') },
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
  const skyDome = new THREE.Mesh(skyGeo, skyMaterial);
  group.add(skyDome);

  // --- Soft Glowing Moon ---
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-10, 11.5, -28);
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff5d6, fog: false }),
  );
  moonGroup.add(moonDisc);
  const moonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowSprite(),
      color: 0xffe8b0,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  moonGlow.scale.set(9.5, 9.5, 1);
  moonGroup.add(moonGlow);
  group.add(moonGroup);

  // --- Twinkling Stars ---
  const starCount = 220;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42 + 0.08;
    const r = 42;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 2;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfff6dc,
    size: 0.32,
    transparent: true,
    opacity: 0.5,
    fog: false,
    depthWrite: false,
  });
  const starsPoints = new THREE.Points(starGeo, starMat);
  group.add(starsPoints);

  // --- Lighting ---
  const hemiLight = new THREE.HemisphereLight(0x8ea6e8, 0x4b2f24, 0.85);
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffcb94, 1.35);
  sunLight.position.set(5, 8.5, 4.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 22;
  sunLight.shadow.camera.left = -4.2;
  sunLight.shadow.camera.right = 4.2;
  sunLight.shadow.camera.top = 4.2;
  sunLight.shadow.camera.bottom = -3.2;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  group.add(sunLight);

  // Cool violet rim light from behind stall for depth
  const rimLight = new THREE.DirectionalLight(0x7d92f5, 0.62);
  rimLight.position.set(-4.5, 5.2, -6.5);
  group.add(rimLight);

  // --- Shared PBR Textures ---
  const woodDark = createWoodTextures('#633a20', '#3d2211', '#85502d', 5, 11);
  const woodWarm = createWoodTextures('#9e6638', '#6b3e1c', '#c28550', 6, 22);
  const woodTop = createWoodTextures('#a86e40', '#704320', '#cc8e5a', 7, 33);
  const cobble = createCobbleTextures();
  const awningTex = createAwningTexture();
  const bambooTex = createBambooWeaveTexture();
  const glowSpriteTex = createGlowSprite();

  const matWoodDark = new THREE.MeshStandardMaterial({
    map: woodDark.map,
    bumpMap: woodDark.bumpMap,
    bumpScale: 0.015,
    roughness: 0.78,
    metalness: 0.04,
  });
  const matWoodWarm = new THREE.MeshStandardMaterial({
    map: woodWarm.map,
    bumpMap: woodWarm.bumpMap,
    bumpScale: 0.012,
    roughness: 0.68,
    metalness: 0.04,
  });
  const matWoodTop = new THREE.MeshStandardMaterial({
    map: woodTop.map,
    bumpMap: woodTop.bumpMap,
    bumpScale: 0.01,
    roughness: 0.56,
    metalness: 0.06,
  });
  const matMetal = new THREE.MeshStandardMaterial({
    color: 0x3f434a,
    roughness: 0.42,
    metalness: 0.72,
  });

  // --- Ground / Cobblestone Street ---
  const groundMat = new THREE.MeshStandardMaterial({
    map: cobble.map,
    bumpMap: cobble.bumpMap,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0.08,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(24, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle raised sidewalk curb behind the cart
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.14, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x4f4857, roughness: 0.88 }),
  );
  curb.position.set(0, 0.07, -3.55);
  curb.receiveShadow = true;
  group.add(curb);

  // --- Distant Đà Lạt Hills, Pine Forest & Twinkling Valley City Lights ---
  const hillBackMat = new THREE.MeshStandardMaterial({
    color: 0x1e2438,
    roughness: 1,
    metalness: 0,
  });
  const hillMidMat = new THREE.MeshStandardMaterial({
    color: 0x262e3d,
    roughness: 1,
    metalness: 0,
  });

  // Distant valley hills
  for (let i = 0; i < 9; i++) {
    const angle = -Math.PI + 0.18 + (i / 8) * (Math.PI - 0.36);
    const dist = 19 + (i % 3) * 4;
    const rad = 5.5 + (i % 2) * 2.5;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 12), i % 2 === 0 ? hillBackMat : hillMidMat);
    hill.position.set(Math.cos(angle) * dist, -rad * 0.52 + 1.1, Math.sin(angle) * dist - 3);
    hill.scale.set(1.6, 0.72, 1);
    group.add(hill);
  }

  // Stylized pine trees along the misty street backdrop
  const pinePositions: [number, number, number][] = [
    [-7.5, -6.2, 1.25], [-5.6, -7.8, 1.5], [-4.1, -6.4, 1.0],
    [-2.5, -9.2, 1.65], [2.8, -8.5, 1.4], [4.5, -6.5, 1.1],
    [6.1, -7.9, 1.55], [7.8, -6.0, 1.2], [-9.2, -4.5, 1.3],
    [9.4, -4.2, 1.35],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b271c, roughness: 0.9 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e4338, roughness: 0.88 });
  const pineLeafMat2 = new THREE.MeshStandardMaterial({ color: 0x265446, roughness: 0.88 });

  pinePositions.forEach(([x, z, s], idx) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(s);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.3, 7), trunkMat);
    trunk.position.y = 0.65;
    tree.add(trunk);
    for (let t = 0; t < 3; t++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.95 - t * 0.22, 1.55 - t * 0.15, 7),
        (t + idx) % 2 === 0 ? pineLeafMat : pineLeafMat2,
      );
      cone.position.y = 1.65 + t * 0.85;
      cone.rotation.y = idx * 0.7 + t * 0.4;
      tree.add(cone);
    }
    group.add(tree);
  });

  // Distant valley bokeh lights (signature Đà Lạt hillside night view!)
  const cityGeo = new THREE.BufferGeometry();
  const cityCount = 110;
  const cityPos = new Float32Array(cityCount * 3);
  const cityCol = new Float32Array(cityCount * 3);
  const warmPalette = [
    new THREE.Color('#ffd37a'),
    new THREE.Color('#ff9d57'),
    new THREE.Color('#fff2cc'),
    new THREE.Color('#ff8080'),
    new THREE.Color('#80e5ff'),
  ];
  for (let i = 0; i < cityCount; i++) {
    const x = (Math.random() - 0.5) * 28;
    const z = -9.5 - Math.random() * 14;
    const y = 0.8 + Math.random() * 3.4;
    cityPos[i * 3] = x;
    cityPos[i * 3 + 1] = y;
    cityPos[i * 3 + 2] = z;
    const c = warmPalette[i % warmPalette.length];
    cityCol[i * 3] = c.r;
    cityCol[i * 3 + 1] = c.g;
    cityCol[i * 3 + 2] = c.b;
  }
  cityGeo.setAttribute('position', new THREE.BufferAttribute(cityPos, 3));
  cityGeo.setAttribute('color', new THREE.BufferAttribute(cityCol, 3));
  const cityLights = new THREE.Points(
    cityGeo,
    new THREE.PointsMaterial({
      size: 0.52,
      map: glowSpriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  group.add(cityLights);

  // --- Cozy Đà Lạt Wooden Overlook Fence, Flower Beds & Warm Cottages ---
  const railMat = new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.84 });
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(16, 0.08, 0.09), railMat);
  railTop.position.set(0, 0.96, -3.15);
  group.add(railTop);
  const railMid = new THREE.Mesh(new THREE.BoxGeometry(16, 0.055, 0.07), railMat);
  railMid.position.set(0, 0.54, -3.15);
  group.add(railMid);
  for (let px = -7.5; px <= 7.5; px += 1.5) {
    const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.06, 0.11), railMat);
    fPost.position.set(px, 0.53, -3.15);
    fPost.castShadow = true;
    group.add(fPost);
  }
  // Twinkling warm fairy bulbs running along the wooden overlook rail!
  for (let fx = -6.8; fx <= 6.8; fx += 0.85) {
    const fBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe4a1 }),
    );
    fBulb.position.set(fx, 0.92, -3.09);
    group.add(fBulb);
    const fGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xffc966,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    fGlow.position.copy(fBulb.position);
    fGlow.scale.set(0.38, 0.38, 1);
    group.add(fGlow);
  }
  // Cozy flower hedge bushes (cẩm tú cầu & hoa dã quỳ) hugging the overlook rail!
  const hedgeLeafMat = new THREE.MeshStandardMaterial({ color: 0x29593e, roughness: 0.88 });
  const bgFlowerColors = [0x82b1ff, 0xc7a6ff, 0xffa6c9, 0xffd54f];
  for (let bx = -5.6; bx <= 5.6; bx += 0.95) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36 + Math.random() * 0.1, 1), hedgeLeafMat);
    bush.position.set(bx, 0.28, -2.92);
    bush.scale.set(1.35, 0.78, 0.9);
    group.add(bush);
    for (let f = 0; f < 3; f++) {
      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.095, 1),
        new THREE.MeshStandardMaterial({
          color: bgFlowerColors[(Math.abs(Math.round(bx * 2)) + f) % bgFlowerColors.length],
          roughness: 0.58,
        }),
      );
      bloom.position.set(bx + (f - 1) * 0.2, 0.48 + (f % 2) * 0.08, -2.84 + (Math.random() - 0.5) * 0.14);
      group.add(bloom);
    }
  }
  // Warm distant hillside wooden café cottages with glowing windows!
  const housePositions: [number, number, number, number][] = [
    [-4.8, 0.2, -7.8, 0.22],
    [3.9, 0.35, -8.2, -0.25],
    [0.2, 0.55, -10.8, 0.08],
  ];
  const houseWallMat = new THREE.MeshStandardMaterial({ color: 0x45322d, roughness: 0.9 });
  const houseRoofMat = new THREE.MeshStandardMaterial({ color: 0x5c2b27, roughness: 0.85 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  housePositions.forEach(([hx, hy, hz, hrot]) => {
    const h = new THREE.Group();
    h.position.set(hx, hy, hz);
    h.rotation.y = hrot;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 1.6), houseWallMat);
    base.position.y = 0.675;
    h.add(base);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.78, 0.95, 4), houseRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.82;
    h.add(roof);
    [-0.5, 0.5].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), winMat);
      win.position.set(wx, 0.78, 0.81);
      h.add(win);
      const wg = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowSpriteTex,
          color: 0xffc864,
          transparent: true,
          opacity: 0.35,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      wg.position.set(wx, 0.78, 0.92);
      wg.scale.set(1.1, 1.1, 1);
      h.add(wg);
    });
    group.add(h);
  });

  // Cozy neighboring street-lamp posts framing the cobblestone lane
  const lampOffsets = [-4.2, 4.2];
  lampOffsets.forEach((lx) => {
    const post = new THREE.Group();
    post.position.set(lx, 0, -3.3);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 3.6, 10), matMetal);
    pole.position.y = 1.8;
    pole.castShadow = true;
    post.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.06), matMetal);
    arm.position.set(lx < 0 ? 0.28 : -0.28, 3.55, 0);
    post.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe4a8 }),
    );
    bulb.position.set(lx < 0 ? 0.56 : -0.56, 3.4, 0);
    post.add(bulb);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xffc970,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.copy(bulb.position);
    halo.scale.set(1.9, 1.9, 1);
    post.add(halo);

    group.add(post);
  });

  // --- Classic Vietnamese Wooden Street-Food Cart ("Xe Bánh Tráng Nướng") ---
  const cart = new THREE.Group();
  group.add(cart);

  // Main cabinet body
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.74, 1.24), matWoodDark);
  body.position.set(0, 0.47, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  cart.add(body);

  // Decorative recessed red-painted trim panels on the cart body
  const redTrimMat = new THREE.MeshStandardMaterial({ color: 0xa83226, roughness: 0.58 });
  const panelGeo = new THREE.BoxGeometry(1.0, 0.44, 0.05);
  [-1.08, 0, 1.08].forEach((px) => {
    const frontPanel = new THREE.Mesh(panelGeo, redTrimMat);
    frontPanel.position.set(px, 0.47, -0.62);
    cart.add(frontPanel);
    const backPanel = new THREE.Mesh(panelGeo, redTrimMat);
    backPanel.position.set(px, 0.47, 0.62);
    cart.add(backPanel);
  });

  // Thick polished wooden counter tabletop
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.08, 1.52), matWoodTop);
  counterTop.position.set(0, COUNTER_Y - 0.04, 0);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  cart.add(counterTop);

  // Subtle brass edge molding on counter top front & back
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4a44f, roughness: 0.32, metalness: 0.78 });
  [-0.76, 0.76].forEach((tz) => {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(3.98, 0.025, 0.025), trimMat);
    edge.position.set(0, COUNTER_Y - 0.015, tz);
    cart.add(edge);
  });

  // Cart wheels (spoked charming street-cart wheels on left/right sides!)
  [-1.88, 1.88].forEach((wx) => {
    const wheel = new THREE.Group();
    wheel.position.set(wx, 0.34, 0);
    wheel.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 10, 24), matMetal);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    wheel.add(rim);
    const woodRim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.022, 8, 24), matWoodWarm);
    woodRim.rotation.x = Math.PI / 2;
    wheel.add(woodRim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), trimMat);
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

  // Four sturdy canopy posts (tall & airy so signboard and awning never clip!)
  const postCoords: [number, number][] = [
    [-1.86, -0.62],
    [1.86, -0.62],
    [-1.86, 0.62],
    [1.86, 0.62],
  ];
  postCoords.forEach(([px, pz]) => {
    const h = pz < 0 ? 2.08 : 1.94;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.1), matWoodWarm);
    post.position.set(px, COUNTER_Y + h / 2, pz);
    post.castShadow = true;
    cart.add(post);
  });

  // Canopy roof beams & striped red-cream awning slanted gracefully high above sightlines
  const backBeam = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.1, 0.1), matWoodWarm);
  backBeam.position.set(0, 2.94, -0.62);
  cart.add(backBeam);
  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.09, 0.09), matWoodWarm);
  frontBeam.position.set(0, 2.80, 0.62);
  cart.add(frontBeam);

  // Slanted striped awning roof (high enough to never block players or signboard)
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const awning = new THREE.Mesh(new THREE.PlaneGeometry(4.24, 1.85), awningMat);
  awning.position.set(0, 3.06, -0.02);
  awning.rotation.x = -Math.PI / 2 - 0.14;
  awning.castShadow = true;
  cart.add(awning);

  // Scalloped front valance curtain strip on customer side (-Z)
  const valance = new THREE.Mesh(new THREE.PlaneGeometry(4.24, 0.24), awningMat);
  valance.position.set(0, 2.86, -0.92);
  valance.rotation.y = Math.PI;
  cart.add(valance);

  // --- Glowing Vintage Signboard ("BÁNH TRÁNG NƯỚNG") mounted cleanly in full view! ---
  const signGeo = new THREE.BoxGeometry(2.68, 0.58, 0.08);
  const signTex = createSignboardTexture();
  const signSideMat = new THREE.MeshStandardMaterial({ color: 0x4d1812, roughness: 0.6 });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xffc966),
    emissiveIntensity: 0.48,
    roughness: 0.45,
  });
  const signboard = new THREE.Mesh(signGeo, [
    signSideMat, signSideMat, signSideMat, signSideMat, signFaceMat, signFaceMat,
  ]);
  signboard.position.set(0, 2.48, -0.64);
  cart.add(signboard);

  // --- Standing Wooden Menu Chalkboard clearly visible left of the stall post ---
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
    new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.8 }),
  );
  menuFace.position.set(0, 0.72, 0.028);
  menuFace.rotation.x = -0.14;
  menuGroup.add(menuFace);
  const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.04), matWoodDark);
  backLeg.position.set(0, 0.44, -0.22);
  backLeg.rotation.x = 0.25;
  menuGroup.add(backLeg);
  group.add(menuGroup);

  // --- Iconic Vietnamese Low Plastic Stools ("ghế nhựa lùn" xanh & đỏ) ---
  const stoolMatBlue = new THREE.MeshStandardMaterial({ color: 0x2673b8, roughness: 0.36, metalness: 0.08 });
  const stoolMatRed = new THREE.MeshStandardMaterial({ color: 0xd13c35, roughness: 0.36, metalness: 0.08 });
  const buildStool = (x: number, z: number, mat: THREE.Material, rot = 0) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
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
  group.add(buildStool(-2.15, -1.75, stoolMatRed, 0.3));
  group.add(buildStool(-2.65, -2.15, stoolMatBlue, -0.25));
  group.add(buildStool(2.35, -1.55, stoolMatBlue, 0.6));
  group.add(buildStool(2.95, -2.0, stoolMatRed, -0.4));

  // Cute low red plastic side table for atmosphere
  const tableG = new THREE.Group();
  tableG.position.set(2.72, 0, -1.85);
  tableG.rotation.y = 0.2;
  const tblTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.44), stoolMatBlue);
  tblTop.position.y = 0.48;
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  tableG.add(tblTop);
  [[-0.24, -0.17], [0.24, -0.17], [-0.24, 0.17], [0.24, 0.17]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.04), stoolMatBlue);
    leg.position.set(lx, 0.24, lz);
    tableG.add(leg);
  });
  group.add(tableG);

  // --- Raised Topping Rack behind the grill (`z = -0.39`) ---
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.055, 0.34), matWoodWarm);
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

  // --- Vintage Red Metal Coin Tin ("Tiền lẻ") ---
  const coinTinGroup = new THREE.Group();
  coinTinGroup.position.set(1.58, COUNTER_Y, 0.28);
  const tinMat = new THREE.MeshStandardMaterial({
    map: createTinLabelTexture(),
    roughness: 0.36,
    metalness: 0.52,
  });
  const tinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 20), tinMat);
  tinBody.position.y = 0.075;
  tinBody.castShadow = true;
  coinTinGroup.add(tinBody);
  const tinRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.011, 8, 20), trimMat);
  tinRim.rotation.x = Math.PI / 2;
  tinRim.position.y = 0.15;
  coinTinGroup.add(tinRim);
  // Shiny gold coins peeking out inside the tin
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcf40, roughness: 0.25, metalness: 0.88 });
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.008, 12), goldMat);
    c.position.set((Math.random() - 0.5) * 0.09, 0.142 + i * 0.004, (Math.random() - 0.5) * 0.09);
    c.rotation.set((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3);
    coinTinGroup.add(c);
  }
  cart.add(coinTinGroup);

  // --- Warm Hanging Edison String Lights draped across the stall ---
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe8a6 });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x261d18 });
  const warmCanopyLights: THREE.PointLight[] = [];

  const bulbCount = 9;
  const cordPts: THREE.Vector3[] = [];
  for (let i = 0; i < bulbCount; i++) {
    const t = i / (bulbCount - 1);
    const x = -1.8 + t * 3.6;
    const sag = Math.sin(t * Math.PI) * 0.14;
    const y = 2.08 - sag;
    const z = -0.54;
    cordPts.push(new THREE.Vector3(x, y, z));

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), bulbMat);
    bulb.position.set(x, y - 0.06, z);
    cart.add(bulb);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xffd07a,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.copy(bulb.position);
    halo.scale.set(0.46, 0.46, 1);
    cart.add(halo);
  }
  const cordGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 24, 0.008, 6, false);
  cart.add(new THREE.Mesh(cordGeo, cordMat));

  // Main warm stall overhead point lights illuminating the counter nicely
  const canopyL = new THREE.PointLight(0xffcb82, 2.3, 7.5, 1.35);
  canopyL.position.set(-0.9, 2.08, 0.05);
  cart.add(canopyL);
  const canopyR = new THREE.PointLight(0xffcb82, 2.3, 7.5, 1.35);
  canopyR.position.set(0.9, 2.08, 0.05);
  cart.add(canopyR);
  warmCanopyLights.push(canopyL, canopyR);

  // --- Silk Paper Lanterns ("Đèn lồng") ---
  const lanternMeshes: { pivot: THREE.Group; phase: number; mat: THREE.MeshStandardMaterial }[] = [];
  const createLantern = (x: number, y: number, z: number, colorHex: number, phase: number, scale = 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), cordMat);
    string.position.y = -0.08;
    pivot.add(string);

    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.92,
      roughness: 0.5,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.145 * scale, 16, 12), mat);
    body.scale.set(1.0, 0.86, 1.0);
    body.position.y = -0.26;
    pivot.add(body);

    const capMat = new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.7 });
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.07 * scale, 0.032, 12), capMat);
    topCap.position.y = -0.26 + 0.125 * scale;
    pivot.add(topCap);
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * scale, 0.045 * scale, 0.03, 12), capMat);
    botCap.position.y = -0.26 - 0.125 * scale;
    pivot.add(botCap);

    // Golden tassel
    const tassel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012 * scale, 0.024 * scale, 0.12 * scale, 8),
      new THREE.MeshStandardMaterial({ color: 0xffc845, emissive: 0x805010, emissiveIntensity: 0.25 }),
    );
    tassel.position.y = -0.26 - 0.19 * scale;
    pivot.add(tassel);

    const lGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: colorHex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lGlow.position.y = -0.26;
    lGlow.scale.set(0.95 * scale, 0.95 * scale, 1);
    pivot.add(lGlow);

    lanternMeshes.push({ pivot, phase, mat });
    return pivot;
  };

  // Starter lanterns on left & right eaves (framed cleanly inside camera!)
  cart.add(createLantern(-1.68, 2.38, -0.58, 0xff5a47, 0.2, 1.0));
  cart.add(createLantern(1.68, 2.38, -0.58, 0xffb732, 1.8, 1.0));

  // Upgrade Hội An silk lanterns group (visible right in the gameplay skyline!)
  const upgradeLanternGroup = new THREE.Group();
  upgradeLanternGroup.add(createLantern(-1.32, 2.24, -0.56, 0xff70a6, 0.9, 0.88));
  upgradeLanternGroup.add(createLantern(-0.88, 2.16, -0.58, 0x45d3c5, 2.2, 0.82));
  upgradeLanternGroup.add(createLantern(0.88, 2.16, -0.58, 0xff9f43, 3.1, 0.82));
  upgradeLanternGroup.add(createLantern(1.32, 2.24, -0.56, 0xffe066, 4.0, 0.88));
  upgradeLanternGroup.visible = false;
  cart.add(upgradeLanternGroup);

  // --- Cozy Potted Plants & Upgradeable Đà Lạt Hydrangeas ("Cẩm tú cầu") ---
  const potMat = new THREE.MeshStandardMaterial({ color: 0xa65a38, roughness: 0.72 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7d42, roughness: 0.65 });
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
    // Foliage clusters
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
          new THREE.DodecahedronGeometry(0.105, 1),
          new THREE.MeshStandardMaterial({ color: fc, roughness: 0.55 }),
        );
        blossom.position.set(Math.cos(a) * 0.09, 0.38 + (idx % 2) * 0.06, Math.sin(a) * 0.09);
        pg.add(blossom);
      });
    }
    return pg;
  };
  // Starter cozy plants on ground beside cart
  group.add(buildPlant(-2.12, 0, -0.52, undefined, 1.15));
  group.add(buildPlant(2.12, 0, -0.46, undefined, 1.15));

  // Upgrade hydrangeas (cẩm tú cầu xanh/tím/hồng phấn) framing BOTH sides of the counter!
  const upgradeFlowerGroup = new THREE.Group();
  upgradeFlowerGroup.add(buildPlant(-2.06, 0, 0.26, [0x74b9ff, 0xa29bfe, 0x81ecec], 1.4));
  upgradeFlowerGroup.add(buildPlant(2.08, 0, 0.28, [0xfd79a8, 0xa29bfe, 0x74b9ff], 1.4));
  upgradeFlowerGroup.add(buildPlant(-1.66, COUNTER_Y, -0.56, [0x74b9ff, 0xc7a6ff, 0x81ecec], 0.88));
  upgradeFlowerGroup.add(buildPlant(1.66, COUNTER_Y, -0.56, [0xff9ec7, 0x8cc8ff, 0xc7a6ff], 0.88));
  upgradeFlowerGroup.visible = false;
  group.add(upgradeFlowerGroup);

  // --- Ambient Floating Fireflies / Warm Moths near the lights ---
  const ffCount = 26;
  const ffPos = new Float32Array(ffCount * 3);
  const fireflyBase = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const x = (Math.random() - 0.5) * 6.5;
    const y = 1.2 + Math.random() * 1.9;
    const z = -2.8 + Math.random() * 3.8;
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
      size: 0.14,
      map: glowSpriteTex,
      color: 0xffe48f,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(fireflies);

  // Sky mood color presets for sunset -> blue hour -> cozy night
  const sunsetZ = new THREE.Color('#3b3c7d');
  const sunsetM = new THREE.Color('#9c5677');
  const sunsetH = new THREE.Color('#ffaa6b');

  const duskZ = new THREE.Color('#191f4d');
  const duskM = new THREE.Color('#4d356b');
  const duskH = new THREE.Color('#d97a6c');

  const nightZ = new THREE.Color('#0c1330');
  const nightM = new THREE.Color('#1c2a54');
  const nightH = new THREE.Color('#383e6e');

  const tmpZ = new THREE.Color();
  const tmpM = new THREE.Color();
  const tmpH = new THREE.Color();

  let tinPulse = 0;
  let trashPulse = 0;

  return {
    group,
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
    bagStackGroup,
    coinTinGroup,
    coinBurstOrigin: new THREE.Vector3(1.58, COUNTER_Y + 0.22, 0.28),
    bagSpawnOrigin: new THREE.Vector3(1.56, COUNTER_Y + 0.14, -0.22),
    pulseCoinTin() {
      tinPulse = 1;
    },
    pulseTrash() {
      trashPulse = 1;
    },
    setUpgrades(lanterns: boolean, flowers: boolean) {
      upgradeLanternGroup.visible = lanterns;
      upgradeFlowerGroup.visible = flowers;
    },
    update(time: number, dayProgress: number, freePlay: boolean) {
      // Smooth cozy blue-hour cycle in freePlay, linear sunset->night in shift
      const p = freePlay ? 0.35 + Math.sin(time * 0.03) * 0.18 : Math.min(1, Math.max(0, dayProgress));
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
      starMat.opacity = THREE.MathUtils.clamp(0.25 + p * 0.72, 0.2, 0.95);

      // Sun dims slightly as warm tungsten lanterns feel even cozier!
      sunLight.intensity = THREE.MathUtils.lerp(1.45, 0.72, p);
      hemiLight.intensity = THREE.MathUtils.lerp(0.92, 0.58, p);
      const warmBoost = 2.0 + p * 1.15 + Math.sin(time * 6.5) * 0.08;
      warmCanopyLights.forEach((l) => {
        l.intensity = warmBoost;
      });

      // Gentle breeze swaying silk lanterns
      lanternMeshes.forEach((lm) => {
        lm.pivot.rotation.z = Math.sin(time * 1.35 + lm.phase) * 0.075;
        lm.pivot.rotation.x = Math.cos(time * 1.05 + lm.phase * 1.3) * 0.035;
        lm.mat.emissiveIntensity = 0.85 + Math.sin(time * 3.1 + lm.phase) * 0.08 + p * 0.2;
      });

      // Fireflies gentle drift
      const posAttr = fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < ffCount; i++) {
        const bx = fireflyBase[i * 3];
        const by = fireflyBase[i * 3 + 1];
        const bz = fireflyBase[i * 3 + 2];
        posAttr.setXYZ(
          i,
          bx + Math.sin(time * 0.65 + i * 1.7) * 0.28,
          by + Math.sin(time * 0.95 + i * 2.3) * 0.16,
          bz + Math.cos(time * 0.55 + i * 1.3) * 0.22,
        );
      }
      posAttr.needsUpdate = true;

      // Coin tin & trash bounce feedback
      if (tinPulse > 0) {
        tinPulse = Math.max(0, tinPulse - 0.06);
        const s = 1 + Math.sin(tinPulse * Math.PI) * 0.18;
        coinTinGroup.scale.set(s, 1 / Math.sqrt(s), s);
      }
      if (trashPulse > 0) {
        trashPulse = Math.max(0, trashPulse - 0.06);
        const s = 1 + Math.sin(trashPulse * Math.PI) * 0.16;
        trashGroup.scale.set(s, 1 + Math.sin(trashPulse * Math.PI) * 0.1, s);
      }
    },
  };
}
