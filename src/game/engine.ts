import * as THREE from 'three';
import { sound } from './audio';
import {
  ANGRY_PHRASES,
  BASE_PRICE,
  COOK_BURNT,
  COOK_GOLDEN_END,
  COOK_GOLDEN_START,
  COOK_MIN_SERVE,
  CUSTOMER_NAMES,
  DAY_DURATION_SEC,
  formatVND,
  getUnlockedIngredients,
  HAPPY_PHRASES,
  INGREDIENT_MAP,
  OK_PHRASES,
  UPGRADES,
  WRONG_PHRASES,
} from './constants';
import { createCustomerEntity, type CustomerEntity } from './scene/customers';
import { buildEnvironment, COUNTER_Y, type StallEnvironment } from './scene/environment';
import { GrillStation } from './scene/grill';
import { buildCounterProps, type CounterProps } from './scene/ingredients';
import { createGlowSprite } from './textures';
import type {
  ActiveTool,
  DaySummary,
  FloatingTextEvent,
  GameMode,
  GamePhase,
  HudSnapshot,
  IngredientId,
  UpgradeId,
  UpgradeState,
} from './types';

interface FlyingBag {
  mesh: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  customerId: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  rotSpeed: THREE.Vector3;
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly env: StallEnvironment;
  private readonly props: CounterProps;
  private readonly grills: GrillStation[] = [];
  private readonly customers: CustomerEntity[] = [];
  private readonly flyingBags: FlyingBag[] = [];
  private readonly bursts: BurstParticle[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly clock = new THREE.Clock();

  private readonly onHudUpdate: (snap: HudSnapshot) => void;
  private readonly onFloatingText: (evt: FloatingTextEvent) => void;

  private rafId = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private pointerDown = false;
  private lastDragSprinkle = 0;
  private mouseParallaxX = 0;
  private mouseParallaxY = 0;
  private nextCustomerId = 1;
  private nextFloatId = 1;

  // Game state
  private phase: GamePhase = 'title';
  private mode: GameMode = 'shift';
  private day = 1;
  private dayTimer = 0;
  private coins = 0;
  private dayRevenue = 0;
  private dayTips = 0;
  private servedCount = 0;
  private missedCount = 0;
  private perfectCount = 0;
  private combo = 0;
  private bestCombo = 0;
  private rating = 4.6;
  private activeTool: ActiveTool = 'none';
  private selectedGrill = 0;
  private spawnTimer = 1.6;
  private lastSummary: DaySummary | null = null;
  private statusTip = 'Chạm vào chồng Bánh Tráng để đặt lên bếp!';
  private cameraShake = 0;
  private compactView = false;
  private readonly isTouch = window.matchMedia('(pointer: coarse)').matches;

  private upgrades: UpgradeState = {
    doubleGrill: false,
    lanterns: false,
    flowers: false,
    turboFan: false,
    premiumSauce: false,
  };

  // Prebuilt golden cursor highlight ring hovering over active grill
  private readonly selectRing: THREE.Mesh;
  private readonly glowTex: THREE.CanvasTexture;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onFloatingText: (evt: FloatingTextEvent) => void,
  ) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;
    this.onFloatingText = onFloatingText;

    // Renderer configured for crisp lush colors & smooth shadows
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isTouch ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    this.camera.position.set(0, 2.02, 4.35);
    this.camera.lookAt(0, 1.38, -0.35);

    this.glowTex = createGlowSprite();
    this.env = buildEnvironment(this.scene);
    if (this.isTouch) {
      this.env.sunLight.shadow.mapSize.set(1024, 1024);
    }
    this.props = buildCounterProps();
    this.scene.add(this.props.group);

    // Two grill slots (Slot 1 unlocks via Double Grill upgrade or free play option!)
    for (let i = 0; i < 2; i++) {
      const g = new GrillStation(i);
      g.unlocked = i === 0;
      g.group.visible = i === 0;
      g.targetX = 0;
      this.grills.push(g);
      this.scene.add(g.group);
    }

    // Glowing diegetic ring showing selected grill
    this.selectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.37, 0.40, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    this.selectRing.rotation.x = -Math.PI / 2;
    this.selectRing.position.set(0, COUNTER_Y + 0.008, 0.2);
    this.scene.add(this.selectRing);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientation);
    document.addEventListener('visibilitychange', this.handleVisibility);
    window.addEventListener('keydown', this.handleKeyDown);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    // Spawn 1 friendly showcase customer on the title screen so the diorama feels alive!
    const showcase = createCustomerEntity(99, 1, 'Bạn Linh', ['egg', 'scallion', 'chili'], 25000, 999, false);
    showcase.group.position.set(0, 0, -1.62);
    showcase.state = 'waiting';
    this.customers.push(showcase);
    this.scene.add(showcase.group);

    this.emitHud();
    this.loop();
  }

  public startGame(mode: GameMode, resetProgress = true): void {
    this.tryLandscapeFullscreen();
    sound.unlock();
    sound.playClick();
    this.mode = mode;

    if (resetProgress) {
      this.day = 1;
      this.coins = mode === 'free' ? 300000 : 0;
      this.rating = 4.7;
      this.upgrades = {
        doubleGrill: mode === 'free',
        lanterns: mode === 'free',
        flowers: mode === 'free',
        turboFan: false,
        premiumSauce: false,
      };
    }

    this.applyUpgradesToScene();
    this.startDayShift();
  }

  public startNextDay(): void {
    sound.unlock();
    sound.playClick();
    this.day += 1;
    this.applyUpgradesToScene();
    this.startDayShift();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      sound.setSizzleIntensity(0);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
    }
    this.emitHud();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    sound.setSizzleIntensity(0);
    this.clearCustomersAndOrders();
    this.grills.forEach((g) => {
      g.clearPaper();
      g.fanBoost = 0;
    });
    const showcase = createCustomerEntity(99, 1, 'Bạn Linh', ['egg', 'scallion', 'chili'], 25000, 999, false);
    showcase.group.position.set(0, 0, -1.62);
    showcase.state = 'waiting';
    this.customers.push(showcase);
    this.scene.add(showcase.group);
    this.emitHud();
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def || this.upgrades[id] || this.coins < def.cost) {
      sound.playError();
      return false;
    }
    this.coins -= def.cost;
    this.upgrades[id] = true;
    sound.playUpgradeBuy();
    this.applyUpgradesToScene();
    this.emitHud();
    return true;
  }

  public selectTool(tool: ActiveTool): void {
    sound.unlock();
    if (tool !== 'none' && tool !== 'paper' && tool !== 'tongs') {
      const unlocked = getUnlockedIngredients(this.day, this.mode === 'free');
      if (!unlocked.includes(tool)) {
        sound.playError();
        this.statusTip = `Mở khóa ${INGREDIENT_MAP[tool].name} vào Ngày ${INGREDIENT_MAP[tool].unlockDay}!`;
        this.emitHud();
        return;
      }
    }
    this.activeTool = tool;
    this.props.setActiveTool(tool);
    sound.playClick();
    if (tool === 'paper') {
      this.tryPlacePaperOnEmptyGrill();
    } else if (tool === 'tongs') {
      this.serveSelectedGrill();
    } else if (tool !== 'none') {
      this.statusTip = `Chạm hoặc kéo lên bánh trên vỉ để ${INGREDIENT_MAP[tool].hint.toLowerCase()}!`;
    }
    this.emitHud();
  }

  public selectGrill(idx: number): void {
    if (this.grills[idx]?.unlocked) {
      this.selectedGrill = idx;
      this.emitHud();
    }
  }

  public triggerFan(): void {
    sound.unlock();
    if (this.phase !== 'playing') return;
    const g = this.grills[this.selectedGrill];
    if (!g || !g.unlocked) return;
    g.fanBoost = this.upgrades.turboFan ? 4.8 : 3.5;
    g.burstFanSparks();
    this.props.triggerFanWave(g.targetX + 0.3);
    sound.playFanWhoosh();
    const twoGrills = this.grills[1].unlocked;
    this.statusTip = twoGrills
      ? `Đang quạt bếp ${g.index === 0 ? 'trái' : 'phải'} — than hồng rực cháy!`
      : 'Than hồng rực cháy! Bánh đang giòn nhanh hơn!';
    this.emitHud();
  }

  public rotateSelectedGrill(): void {
    sound.unlock();
    if (this.phase !== 'playing') return;
    const g = this.grills[this.selectedGrill];
    if (!g || !g.hasPaper) {
      this.statusTip = 'Chưa có bánh trên bếp để xoay!';
      this.emitHud();
      return;
    }
    g.paper.rotateStep();
    sound.playRotate();
    this.emitHud();
  }

  public serveSelectedGrill(): void {
    sound.unlock();
    if (this.phase !== 'playing') return;
    const g = this.grills[this.selectedGrill];
    if (!g || !g.hasPaper) {
      this.statusTip = 'Hãy đặt bánh tráng và rắc nhân trước khi giao nhé!';
      sound.playError();
      this.emitHud();
      return;
    }
    if (g.paper.cookProgress < COOK_MIN_SERVE && this.mode === 'shift') {
      this.statusTip = 'Bánh còn hơi sống! Nướng thêm chút hoặc bấm Quạt than (F).';
      sound.playError();
      this.emitHud();
      return;
    }

    // Match waiting customer with the best topping overlap!
    const waiting = this.customers.filter((c) => c.state === 'waiting');
    if (waiting.length === 0) {
      this.statusTip = 'Chưa có khách chờ ở quầy — đợi một chút nhé!';
      sound.playError();
      this.emitHud();
      return;
    }

    let bestCustomer = waiting[0];
    let bestScore = -1;
    for (const c of waiting) {
      const score = this.evaluateOrderMatch(g, c).matchRatio;
      if (score > bestScore) {
        bestScore = score;
        bestCustomer = c;
      }
    }

    this.completeServe(g, bestCustomer);
  }

  public trashSelectedGrill(): void {
    sound.unlock();
    if (this.phase !== 'playing') return;
    const g = this.grills[this.selectedGrill];
    if (!g || !g.hasPaper) return;
    const wp = new THREE.Vector3();
    g.group.getWorldPosition(wp);
    wp.y += 0.28;
    this.spawnFloatingAtWorld(wp, 'Đã bỏ bánh', undefined, '#e8e8e8');
    this.spawnParticleBurst(wp, 0x998c84, 8);
    g.clearPaper();
    this.env.pulseTrash();
    sound.playTrash();
    this.statusTip = 'Sẵn sàng nướng chiếc mới thơm giòn!';
    this.emitHud();
  }

  public toggleMute(): void {
    sound.unlock();
    sound.toggleMute();
    this.emitHud();
  }

  public toggleMusic(): void {
    sound.unlock();
    sound.toggleMusic();
    this.emitHud();
  }

  public nextMusicTrack(): void {
    sound.unlock();
    sound.nextTrack();
    this.emitHud();
  }

  public selectMusicTrack(i: number): void {
    sound.unlock();
    if (sound.isMuted()) sound.toggleMute();
    if (sound.isMusicMuted()) sound.toggleMusic();
    sound.playTrack(i);
    this.emitHud();
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientation);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.dispose();
  }

  private applyUpgradesToScene(): void {
    this.env.setUpgrades(this.upgrades.lanterns, this.upgrades.flowers);
    const hasDouble = this.upgrades.doubleGrill;
    this.grills[0].unlocked = true;
    this.grills[0].group.visible = true;
    this.grills[0].targetX = hasDouble ? -0.44 : 0;

    this.grills[1].unlocked = hasDouble;
    this.grills[1].group.visible = hasDouble;
    this.grills[1].targetX = 0.44;
    if (!hasDouble) {
      this.grills[1].clearPaper();
      this.selectedGrill = 0;
    }
    this.props.setUnlocked(getUnlockedIngredients(this.day, this.mode === 'free'));
  }

  private startDayShift(): void {
    this.clearCustomersAndOrders();
    this.grills.forEach((g) => {
      g.clearPaper();
      g.fanBoost = 0;
    });
    this.phase = 'playing';
    this.dayTimer = 0;
    this.dayRevenue = 0;
    this.dayTips = 0;
    this.servedCount = 0;
    this.missedCount = 0;
    this.perfectCount = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.activeTool = 'paper';
    this.props.setActiveTool('none');
    this.spawnTimer = 0.5;
    this.statusTip = 'Chạm chồng Bánh Tráng bên trái (hoặc vỉ nướng) để đặt bánh lên bếp!';
    this.spawnCustomer();
    this.emitHud();
  }

  private clearCustomersAndOrders(): void {
    this.customers.forEach((c) => this.scene.remove(c.group));
    this.customers.length = 0;
    this.flyingBags.forEach((b) => this.scene.remove(b.mesh));
    this.flyingBags.length = 0;
  }

  private tryPlacePaperOnEmptyGrill(preferredIndex?: number): boolean {
    if (preferredIndex !== undefined) {
      const g = this.grills[preferredIndex];
      if (g && g.unlocked && !g.hasPaper) {
        g.placePaper();
        this.selectedGrill = preferredIndex;
        sound.playPaperPlace();
        this.statusTip = 'Tuyệt! Giờ chọn Trứng gà (1) đập lên bánh nhé!';
        this.activeTool = 'egg';
        this.props.setActiveTool('egg');
        return true;
      }
    }
    const empty = this.grills.find((g) => g.unlocked && !g.hasPaper);
    if (empty) {
      empty.placePaper();
      this.selectedGrill = empty.index;
      sound.playPaperPlace();
      this.statusTip = 'Tuyệt! Chạm/kéo Trứng gà (1) lên bánh rồi rắc thêm topping!';
      this.activeTool = 'egg';
      this.props.setActiveTool('egg');
      return true;
    }
    this.statusTip = 'Bếp đang có bánh! Chờ chín hoặc bấm Gấp & Giao (Space).';
    return false;
  }

  private evaluateOrderMatch(grill: GrillStation, customer: CustomerEntity) {
    let matchedCount = 0;
    const req = customer.required;
    for (const id of req) {
      const need = id === 'egg' ? 1 : id === 'chili' || id === 'mayo' ? 1 : 2;
      if ((grill.paper.counts[id] || 0) >= need) {
        matchedCount++;
      }
    }
    const matchRatio = req.length > 0 ? matchedCount / req.length : 1;
    const isGolden =
      grill.paper.cookProgress >= COOK_GOLDEN_START && grill.paper.cookProgress <= COOK_GOLDEN_END;
    const isBurnt = grill.paper.cookProgress >= COOK_BURNT;
    return { matchedCount, total: req.length, matchRatio, isGolden, isBurnt };
  }

  private completeServe(grill: GrillStation, customer: CustomerEntity): void {
    const evalRes = this.evaluateOrderMatch(grill, customer);
    const perfect = evalRes.matchRatio >= 0.99 && evalRes.isGolden && !evalRes.isBurnt;
    const good = evalRes.matchRatio >= 0.65 && !evalRes.isBurnt;

    let pay = customer.price;
    let tip = 0;
    let reaction = '';
    let color = '#ffe066';

    if (evalRes.isBurnt) {
      pay = Math.round(pay * 0.35);
      this.combo = 0;
      reaction = WRONG_PHRASES[1];
      color = '#ff8a80';
      this.rating = Math.max(2.0, this.rating - 0.18);
    } else if (perfect) {
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.perfectCount += 1;
      tip = 5000 + Math.min(this.combo, 5) * 2000 + (customer.isVip ? 8000 : 0);
      if (this.upgrades.lanterns) tip = Math.round(tip * 1.25);
      reaction = HAPPY_PHRASES[Math.floor(Math.random() * HAPPY_PHRASES.length)];
      color = '#ffe066';
      this.rating = Math.min(5.0, this.rating + 0.08);
    } else if (good) {
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      tip = this.upgrades.lanterns ? 3000 : 2000;
      reaction = OK_PHRASES[Math.floor(Math.random() * OK_PHRASES.length)];
      color = '#a9f59d';
      this.rating = Math.min(5.0, this.rating + 0.03);
    } else {
      pay = Math.round(pay * 0.55);
      this.combo = 0;
      reaction = WRONG_PHRASES[0];
      color = '#ffb07c';
      this.rating = Math.max(2.0, this.rating - 0.1);
    }

    const totalGain = pay + tip;
    this.coins += totalGain;
    this.dayRevenue += pay;
    this.dayTips += tip;
    this.servedCount += 1;

    sound.playCrunchFold();
    sound.playCoinChime(this.combo);
    this.env.pulseCoinTin();
    this.cameraShake = 0.025;

    // Launch cute folded craft paper bag toward the happy customer!
    const bagMesh = this.buildFlyingBagMesh();
    const start = new THREE.Vector3();
    grill.group.getWorldPosition(start);
    start.y += 0.28;
    const end = customer.group.position.clone();
    end.y += 1.08;
    bagMesh.position.copy(start);
    this.scene.add(bagMesh);
    this.flyingBags.push({ mesh: bagMesh, start, end, t: 0, customerId: customer.id });

    // Golden sparkle burst at grill + coin tin!
    this.spawnParticleBurst(start, perfect ? 0xffe066 : 0xffb366, perfect ? 18 : 10);
    this.spawnParticleBurst(this.env.coinBurstOrigin, 0xffd43b, 10);

    // Clear grill right away so player can seamlessly grill the next bánh tráng!
    grill.clearPaper();
    this.activeTool = 'paper';
    this.props.setActiveTool('none');

    // Customer celebrates & reacts!
    customer.state = evalRes.isBurnt ? 'angry' : 'happy';
    customer.stateTimer = 1.65;
    customer.reactionText = reaction;
    customer.bubbleScale = 1.25;

    const popupPos = customer.group.position.clone();
    popupPos.y += 1.85;
    this.spawnFloatingAtWorld(
      popupPos,
      `+${formatVND(totalGain)}`,
      perfect ? (this.combo > 1 ? `Hoàn hảo • x${this.combo}!` : 'Vàng giòn hoàn hảo!') : undefined,
      color,
    );

    this.statusTip = perfect
      ? `Quá đỉnh! Khách khen "${reaction}" (+${formatVND(totalGain)})`
      : `Đã giao cho ${customer.name} (+${formatVND(totalGain)})`;

    this.emitHud();
  }

  private buildFlyingBagMesh(): THREE.Group {
    const g = new THREE.Group();
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.24, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.8 }),
    );
    const peekingPaper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.035, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe8ab4f, roughness: 0.6 }),
    );
    peekingPaper.rotation.z = Math.PI / 2;
    peekingPaper.position.y = 0.12;
    const labelDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 14),
      new THREE.MeshBasicMaterial({ color: 0xb83227 }),
    );
    labelDot.position.z = 0.048;
    g.add(bag, peekingPaper, labelDot);
    return g;
  }

  private spawnParticleBurst(origin: THREE.Vector3, colorHex: number, count: number): void {
    const geo = new THREE.OctahedronGeometry(0.036, 0);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      this.scene.add(m);
      this.bursts.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.1,
          1.4 + Math.random() * 1.9,
          (Math.random() - 0.5) * 1.4,
        ),
        life: 0.7 + Math.random() * 0.45,
        maxLife: 1.15,
        rotSpeed: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
      });
    }
  }

  private spawnFloatingAtWorld(pos: THREE.Vector3, text: string, subText: string | undefined, color: string): void {
    const sp = this.projectToScreen(pos);
    if (!sp.visible) return;
    this.onFloatingText({
      id: this.nextFloatId++,
      text,
      subText,
      color,
      x: sp.x,
      y: sp.y,
    });
  }

  private spawnCustomer(): void {
    const occupied = new Set(
      this.customers.filter((c) => c.state !== 'leaving').map((c) => c.slotIndex),
    );
    const freeSlots = [1, 0, 2].filter((s) => !occupied.has(s));
    if (freeSlots.length === 0) return;

    const slot = freeSlots[0];
    const unlocked = getUnlockedIngredients(this.day, this.mode === 'free');
    const toppings = unlocked.filter((i) => i !== 'egg' && i !== 'chili' && i !== 'mayo');
    const sauces = unlocked.filter((i) => i === 'chili' || i === 'mayo');

    const isVip = this.day >= 2 && Math.random() < 0.22;
    const req: IngredientId[] = ['egg'];
    const numToppings = isVip
      ? Math.min(3, toppings.length)
      : Math.min(toppings.length, this.day === 1 ? 1 + (Math.random() > 0.45 ? 1 : 0) : 2);
    const shuffled = [...toppings].sort(() => Math.random() - 0.5);
    for (let i = 0; i < numToppings; i++) req.push(shuffled[i]);
    if (sauces.length > 0 && (isVip || Math.random() > 0.2)) {
      req.push(sauces[Math.floor(Math.random() * sauces.length)]);
      if (isVip && sauces.length > 1) {
        const other = sauces.find((s) => !req.includes(s));
        if (other) req.push(other);
      }
    }

    let price = BASE_PRICE + (this.upgrades.premiumSauce ? 8000 : 0);
    req.forEach((id) => {
      price += INGREDIENT_MAP[id].priceBonus;
    });
    if (isVip) price = Math.round(price * 1.25);

    const basePatience = this.mode === 'free' ? 999 : isVip ? 54 : 62 - Math.min(12, this.day * 2.5);
    const maxPatience = this.upgrades.flowers ? basePatience * 1.25 : basePatience;

    const name = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];
    const entity = createCustomerEntity(
      this.nextCustomerId++,
      slot,
      name,
      req,
      price,
      maxPatience,
      isVip,
    );
    this.customers.push(entity);
    this.scene.add(entity.group);
    sound.playCustomerBell();
  }

  private tryLandscapeFullscreen(): void {
    if (!this.isTouch) return;
    try {
      const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      p?.then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
        .catch(() => {});
    } catch { /* iPhone không hỗ trợ */ }
  }

  private handleOrientation = (): void => {
    window.setTimeout(this.handleResize, 250);
  };

  private handleVisibility = (): void => {
    if (document.hidden && this.phase === 'playing') {
      this.togglePause();
    }
  };

  private handleResize = (): void => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    this.compactView = h < 520;
    this.camera.aspect = aspect;
    // Automatically widen vertical FOV on narrower or short phone landscape windows!
    this.camera.fov = aspect < 1.35 ? 58 : aspect < 1.55 ? 52 : this.compactView ? 50 : 46;
    this.camera.updateProjectionMatrix();

    const portraitBlocked = window.matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)').matches;
    if (portraitBlocked && this.phase === 'playing' && !document.documentElement.classList.contains('force-landscape')) {
      this.togglePause();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.key === ' ') {
      e.preventDefault();
      this.serveSelectedGrill();
    } else if (e.key === 'f' || e.key === 'F') {
      this.triggerFan();
    } else if (e.key === 'r' || e.key === 'R') {
      this.rotateSelectedGrill();
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      this.trashSelectedGrill();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (this.grills[1].unlocked) {
        this.selectedGrill = this.selectedGrill === 0 ? 1 : 0;
        this.emitHud();
      }
    } else if (e.key === 'Escape') {
      this.togglePause();
    } else {
      const idx = Number.parseInt(e.key, 10) - 1;
      const map: IngredientId[] = ['egg', 'scallion', 'sausage', 'shrimp', 'cheese', 'floss', 'chili', 'mayo'];
      if (idx >= 0 && idx < map.length) {
        this.selectTool(map[idx]);
      } else if (e.key === '0' || e.key === 'p' || e.key === 'P') {
        this.selectTool('paper');
      }
    }
  };

  private updatePointerCoords(e: PointerEvent): void {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    let lx: number;
    let ly: number;
    if (document.documentElement.classList.contains('force-landscape')) {
      lx = e.clientY;
      ly = window.innerWidth - e.clientX;
    } else {
      const rect = this.canvas.getBoundingClientRect();
      lx = e.clientX - rect.left;
      ly = e.clientY - rect.top;
    }
    this.pointer.x = (lx / w) * 2 - 1;
    this.pointer.y = -(ly / h) * 2 + 1;
    if (e.pointerType === 'mouse') {
      this.mouseParallaxX = this.pointer.x;
      this.mouseParallaxY = this.pointer.y;
    }
  }

  private getInteractiveObjects(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [this.props.paperStack, this.props.fanGroup, this.env.trashTarget];
    this.props.trays.forEach((t) => list.push(t));
    this.grills.forEach((g) => {
      if (g.unlocked) {
        list.push(g.hitDisc);
        if (g.hasPaper) list.push(g.paper.hitMesh);
      }
    });
    return list;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    sound.unlock();
    this.updatePointerCoords(e);
    if (this.phase !== 'playing') return;
    this.pointerDown = true;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractiveObjects(), true);
    if (hits.length === 0) return;

    const hit = hits[0];
    const data = hit.object.userData;

    if (data.action === 'paperStack') {
      this.tryPlacePaperOnEmptyGrill();
      this.emitHud();
      return;
    }
    if (data.action === 'ingredient') {
      this.selectTool(data.ingredientId as IngredientId);
      return;
    }
    if (data.action === 'fan') {
      this.triggerFan();
      return;
    }
    if (data.action === 'trash') {
      this.trashSelectedGrill();
      return;
    }
    if (data.action === 'grill' || data.action === 'paper') {
      const idx = data.grillIndex as number;
      this.selectedGrill = idx;
      const g = this.grills[idx];
      if (!g.hasPaper) {
        this.tryPlacePaperOnEmptyGrill(idx);
      } else if (this.activeTool !== 'none' && this.activeTool !== 'paper' && this.activeTool !== 'tongs') {
        this.applyIngredientAtHit(g, this.activeTool, hit.point, false);
      } else {
        // Quick tap on cooking paper rotates it lightly for even toasting!
        g.paper.rotateStep();
        sound.playRotate();
      }
      this.emitHud();
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.updatePointerCoords(e);
    if (!this.pointerDown || this.phase !== 'playing') return;
    if (
      this.activeTool === 'none' ||
      this.activeTool === 'paper' ||
      this.activeTool === 'tongs'
    ) {
      return;
    }
    const now = performance.now();
    const minInterval = this.activeTool === 'egg' ? 55 : 150;
    if (now - this.lastDragSprinkle < minInterval) return;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const activePaperHits = this.grills
      .filter((g) => g.unlocked && g.hasPaper)
      .map((g) => g.paper.hitMesh);
    const hits = this.raycaster.intersectObjects(activePaperHits, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const idx = hit.object.userData.grillIndex as number;
      const g = this.grills[idx];
      this.selectedGrill = idx;
      this.applyIngredientAtHit(g, this.activeTool, hit.point, true);
      this.lastDragSprinkle = now;
    }
  };

  private handlePointerUp = (): void => {
    this.pointerDown = false;
  };

  private applyIngredientAtHit(
    grill: GrillStation,
    id: IngredientId,
    worldPoint: THREE.Vector3,
    isDrag: boolean,
  ): void {
    const local = grill.paper.root.worldToLocal(worldPoint.clone());
    if (id === 'egg') {
      const hadEgg = grill.paper.counts.egg > 0;
      if (isDrag || hadEgg) {
        grill.paper.spreadEgg(local.x, local.z);
        if (Math.random() > 0.45) sound.playSwirl();
      } else {
        grill.paper.addEgg(local.x, local.z);
        sound.playEggCrack();
        this.spawnParticleBurst(worldPoint, 0xffe066, 6);
        this.statusTip = 'Kéo nhẹ chuột trên bánh để tráng đều trứng!';
      }
      return;
    }

    grill.paper.addTopping(id, local.x, local.z);
    if (id === 'chili' || id === 'mayo') {
      sound.playSauce();
    } else {
      sound.playSprinkle(grill.paper.counts[id]);
    }
    const def = INGREDIENT_MAP[id];
    this.spawnParticleBurst(worldPoint, new THREE.Color(def.color).getHex(), 3);
  }

  private endDayShift(): void {
    this.phase = 'dayEnd';
    sound.setSizzleIntensity(0);
    const total = this.dayRevenue + this.dayTips;
    const stars =
      this.servedCount >= 6 && this.missedCount === 0
        ? 3
        : this.servedCount >= 4
          ? 2
          : 1;
    this.lastSummary = {
      day: this.day,
      served: this.servedCount,
      missed: this.missedCount,
      perfectCount: this.perfectCount,
      revenue: this.dayRevenue,
      tips: this.dayTips,
      totalCoins: total,
      stars,
      bestCombo: this.bestCombo,
    };
    sound.playUpgradeBuy();
    this.emitHud();
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Smooth camera choreography: hero wide diorama on title -> full cozy counter framing in play!
    if (this.phase === 'title') {
      const a = Math.sin(this.elapsed * 0.22) * 0.26;
      const targetPos = new THREE.Vector3(Math.sin(a) * 4.5, 2.02 + Math.sin(this.elapsed * 0.35) * 0.06, 4.35 + Math.cos(a) * 0.35);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 3));
      this.camera.lookAt(0, 1.34, -0.35);
    } else {
      const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
      const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 0.14);

      const aspect = this.camera.aspect || 1.77;
      const pullBack = aspect < 1.35 ? 0.55 : aspect < 1.55 ? 0.28 : 0.0;
      const camY = this.compactView ? 2.24 : 2.12;
      const camZ = this.compactView ? 3.0 : 3.26 + pullBack;
      const lookY = this.compactView ? 1.12 : 1.24;
      const targetPos = new THREE.Vector3(
        this.mouseParallaxX * 0.16 + shakeX,
        camY + this.mouseParallaxY * 0.05 + shakeY,
        camZ,
      );
      this.camera.position.lerp(targetPos, Math.min(1, dt * 6));
      this.camera.lookAt(this.mouseParallaxX * 0.05, lookY, -0.36);
    }

    const dayProgress =
      this.phase === 'title' ? 0.28 : this.dayTimer / DAY_DURATION_SEC;

    this.env.update(this.elapsed, dayProgress, this.mode === 'free');
    this.props.update(dt, this.elapsed);

    if (this.phase === 'playing') {
      if (this.mode === 'shift') {
        this.dayTimer += dt;
        if (this.dayTimer >= DAY_DURATION_SEC) {
          this.endDayShift();
        }
      }

      // Spawn customers at a cozy steady rhythm
      this.spawnTimer -= dt;
      const activeCustomers = this.customers.filter((c) => c.state !== 'leaving').length;
      const maxSlots = this.mode === 'free' ? 2 : Math.min(3, this.day === 1 ? 2 : 3);
      if (this.spawnTimer <= 0 && activeCustomers < maxSlots) {
        this.spawnCustomer();
        this.spawnTimer = this.mode === 'free' ? 6 : Math.max(5.5, 11.5 - this.day * 1.1);
      }

      // Update grills & dynamic sizzle audio!
      let maxHeatAudio = 0;
      let anyBoost = false;
      for (const g of this.grills) {
        if (!g.unlocked) continue;
        if (g.fanBoost > 0) g.fanBoost = Math.max(0, g.fanBoost - dt);
        g.update(dt, this.elapsed, g.fanBoost > 0, this.upgrades.turboFan);
        if (g.hasPaper) {
          maxHeatAudio = Math.max(maxHeatAudio, 0.42 + g.paper.cookProgress * 0.55);
          if (g.fanBoost > 0) anyBoost = true;
        }
      }
      sound.setSizzleIntensity(maxHeatAudio, anyBoost);
    } else {
      // Gentle living world animation on title / pause
      for (const g of this.grills) {
        if (g.unlocked) g.update(dt, this.elapsed, false, false);
      }
      sound.setSizzleIntensity(0);
    }

    // Selected grill pulsing ring
    const selG = this.grills[this.selectedGrill];
    this.selectRing.visible = this.phase === 'playing' && !!selG?.unlocked;
    if (selG) {
      this.selectRing.position.x = selG.group.position.x;
      const s = 1 + Math.sin(this.elapsed * 4.5) * 0.035;
      this.selectRing.scale.set(s, s, 1);
      (this.selectRing.material as THREE.MeshBasicMaterial).color.setHex(
        selG.hasPaper && selG.paper.getStatus() === 'golden'
          ? 0x69f0ae
          : selG.hasPaper && (selG.paper.getStatus() === 'burning' || selG.paper.getStatus() === 'burnt')
            ? 0xff5252
            : 0xffe066,
      );
    }

    // Update customers (walking, breathing, blinking, patience!)
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      c.walkPhase += dt * 7.2;

      // Blink eyes naturally
      c.blinkTimer -= dt;
      if (c.blinkTimer <= 0) {
        c.blinkTimer = 2.6 + Math.random() * 2.5;
      }
      const blinking = c.blinkTimer < 0.12;
      c.eyeL.scale.y = blinking ? 0.15 : 1;
      c.eyeR.scale.y = blinking ? 0.15 : 1;

      if (c.state === 'walking_in') {
        const dx = c.targetX - c.group.position.x;
        const dz = c.targetZ - c.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.05) {
          c.group.position.set(c.targetX, 0, c.targetZ);
          c.group.rotation.y = 0;
          c.state = 'waiting';
          c.bubbleScale = 0.01;
        } else {
          const speed = 2.1 * dt;
          c.group.position.x += (dx / dist) * Math.min(speed, dist);
          c.group.position.z += (dz / dist) * Math.min(speed, dist);
          c.group.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.055;
          c.group.rotation.y = Math.atan2(dx, dz) * 0.45;
        }
      } else if (c.state === 'waiting') {
        c.group.position.y = Math.sin(this.elapsed * 2.3 + c.id) * 0.018;
        c.headGroup.rotation.z = Math.sin(this.elapsed * 1.4 + c.id) * 0.035;
        c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 10);

        if (this.phase === 'playing' && this.mode === 'shift') {
          c.patience -= dt;
          if (c.patience <= 0) {
            c.patience = 0;
            c.state = 'angry';
            c.stateTimer = 1.4;
            c.reactionText = ANGRY_PHRASES[Math.floor(Math.random() * ANGRY_PHRASES.length)];
            this.missedCount += 1;
            this.combo = 0;
            this.rating = Math.max(2.0, this.rating - 0.22);
            sound.playError();
          }
        }
      } else if (c.state === 'happy' || c.state === 'angry') {
        c.stateTimer -= dt;
        if (c.state === 'happy') {
          c.group.position.y = Math.abs(Math.sin(this.elapsed * 9.5)) * 0.12;
          c.armL.rotation.z = 0.75 + Math.sin(this.elapsed * 12) * 0.25;
          c.armR.rotation.z = -0.75 - Math.sin(this.elapsed * 12) * 0.25;
        } else {
          c.headGroup.rotation.y = Math.sin(this.elapsed * 18) * 0.2;
        }
        c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 8);
        if (c.stateTimer <= 0) {
          c.state = 'leaving';
          c.armL.rotation.z = 0.25;
          c.armR.rotation.z = -0.25;
        }
      } else if (c.state === 'leaving') {
        const dir = c.id % 2 === 0 ? 1 : -1;
        c.group.position.x += dir * 2.4 * dt;
        c.group.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.05;
        c.group.rotation.y = dir * 0.9;
        if (Math.abs(c.group.position.x) > 5.4) {
          this.scene.remove(c.group);
          this.customers.splice(i, 1);
        }
      }
    }

    // Update flying craft paper bags
    for (let i = this.flyingBags.length - 1; i >= 0; i--) {
      const b = this.flyingBags[i];
      b.t += dt * 2.2;
      if (b.t >= 1) {
        this.scene.remove(b.mesh);
        this.flyingBags.splice(i, 1);
      } else {
        b.mesh.position.lerpVectors(b.start, b.end, b.t);
        b.mesh.position.y += Math.sin(b.t * Math.PI) * 0.58;
        b.mesh.rotation.y += dt * 5;
      }
    }

    // Update sparkle/confetti burst particles
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const p = this.bursts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.bursts.splice(i, 1);
      } else {
        p.vel.y -= 5.2 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.rotSpeed.x * dt;
        p.mesh.rotation.y += p.rotSpeed.y * dt;
        const sc = Math.max(0.01, p.life / p.maxLife);
        p.mesh.scale.setScalar(sc);
      }
    }

    // Slight warm subtle glow on title screen
    void this.glowTex;

    this.renderer.render(this.scene, this.camera);

    // Emit HUD snapshot smoothly at ~20Hz so projected bubbles & rings stay silky!
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private projectToScreen(worldPos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = worldPos.clone().project(this.camera);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const visible = v.z >= -1 && v.z <= 1;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible,
    };
  }

  private formatClockLabel(dayProgress: number): string {
    // Shift runs 17:30 -> 21:30 (240 in-game minutes)
    const totalMin = Math.floor(17 * 60 + 30 + Math.min(1, Math.max(0, dayProgress)) * 240);
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  private emitHud(): void {
    const activeGrill = this.grills[this.selectedGrill];
    const dayProgress = this.mode === 'free' ? 0.35 : this.dayTimer / DAY_DURATION_SEC;

    const orders = this.customers
      .filter((c) => c.state !== 'leaving' && c.state !== 'walking_in')
      .map((c) => {
        const anchor = c.group.position.clone();
        anchor.y += 1.66;
        const matched: Partial<Record<IngredientId, boolean>> = {};
        if (activeGrill?.hasPaper) {
          c.required.forEach((id) => {
            const need = id === 'egg' ? 1 : id === 'chili' || id === 'mayo' ? 1 : 2;
            matched[id] = (activeGrill.paper.counts[id] || 0) >= need;
          });
        }
        return {
          id: c.id,
          name: c.name,
          required: c.required,
          matched,
          patience: c.maxPatience > 0 ? c.patience / c.maxPatience : 1,
          maxPatience: c.maxPatience,
          state: c.state,
          reactionText: c.reactionText,
          price: c.price,
          isVip: c.isVip,
          screenPos: this.projectToScreen(anchor),
          bubbleScale: c.bubbleScale,
        };
      });

    const grills = this.grills.map((g) => {
      const anchor = g.group.position.clone();
      anchor.y += 0.03;
      anchor.z += 0.62;
      return {
        index: g.index,
        unlocked: g.unlocked,
        hasPaper: g.hasPaper,
        cookProgress: g.paper.cookProgress,
        eggSpread: g.paper.eggSpread,
        evenness: g.paper.evenness,
        status: g.hasPaper ? g.paper.getStatus() : ('empty' as const),
        counts: { ...g.paper.counts },
        screenPos: this.projectToScreen(anchor),
      };
    });

    const selG = this.grills[this.selectedGrill];
    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      day: this.day,
      dayProgress,
      timeLabel: this.mode === 'free' ? 'Tự do' : this.formatClockLabel(dayProgress),
      coins: this.coins,
      dayRevenue: this.dayRevenue,
      servedCount: this.servedCount,
      missedCount: this.missedCount,
      combo: this.combo,
      rating: this.rating,
      activeTool: this.activeTool,
      fanActive: (selG?.fanBoost ?? 0) > 0,
      fanBoostRemaining: selG?.fanBoost ?? 0,
      selectedGrill: this.selectedGrill,
      muted: sound.isMuted(),
      musicMuted: sound.isMusicMuted(),
      nowPlaying: sound.getNowPlaying(),
      currentTrack: sound.getCurrentTrackIndex(),
      grills,
      orders,
      upgrades: { ...this.upgrades },
      unlockedIngredients: getUnlockedIngredients(this.day, this.mode === 'free'),
      lastSummary: this.lastSummary,
      statusTip: this.statusTip,
    });
  }
}
