import * as THREE from 'three';
import { sound } from './audio';
import {
  ANGRY_PHRASES,
  AROMA_CHATTER,
  ARRIVING_GREETINGS,
  BANK_NAMES,
  BANKNOTES,
  BASE_PRICE,
  BURNING_CHATTER,
  BURNT_PHRASES,
  CHANGE_OK_PHRASES,
  CHANGE_OVER_PHRASES,
  CHANGE_SHORT_PHRASES,
  COOK_BURNT,
  COOK_GOLDEN_END,
  COOK_GOLDEN_START,
  COOK_MIN_SERVE,
  CUSTOMER_NAMES,
  DAY_DURATION_SEC,
  DOG_CHATTER,
  EATING_CHATTER,
  FAN_CHATTER,
  formatVND,
  getUnlockedIngredients,
  GOLDEN_CHATTER,
  HAPPY_PHRASES,
  INGREDIENT_MAP,
  LOW_PATIENCE_CHATTER,
  MAX_EGGS_PER_PAPER,
  MID_PATIENCE_CHATTER,
  OK_PHRASES,
  PHONE_CHATTER,
  PHOTO_CHATTER,
  pickRandomLine,
  RIDER_ARRIVING_GREETINGS,
  TRANSFER_FUNNY_NOTES,
  TRANSFER_GOOD_NOTES,
  UPGRADES,
  WAITING_CHATTER,
  WRONG_PHRASES,
} from './constants';
import { Corgi, insideCart } from './scene/corgi';
import {
  createCustomerEntity,
  createPasserbyNpc,
  type CustomerEntity,
  type CustomerWaitAction,
  type PasserbyNpc,
} from './scene/customers';
import { buildEnvironment, COUNTER_Y, type StallEnvironment } from './scene/environment';
import { GrillStation } from './scene/grill';
import { applyHumanExpression, type HumanExpression } from './scene/human';
import { buildCounterProps, type CounterProps } from './scene/ingredients';
import { createFirstPersonHands, createVendor, type FpHands, type VendorRig } from './scene/vendor';
import { createGlowSprite } from './textures';
import type {
  ActiveTool,
  BankTransferIssue,
  DaySummary,
  FloatingTextEvent,
  GameMode,
  GamePhase,
  HudSnapshot,
  IngredientId,
  PaymentKind,
  PendingPayment,
  UpgradeId,
  UpgradeState,
  ViewMode,
} from './types';

const VENDOR_HOME = new THREE.Vector3(0, 0, 1.15);
const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
const PROP_COLLIDERS: [number, number, number][] = [
  [-2.68, 0.05, 0.4],
  [2.72, -1.85, 0.4],
];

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
  private nextPasserbyId = 1;
  private nextFloatId = 1;
  private passersby: PasserbyNpc[] = [];
  private passerbyTimer = 2.4;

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
  private viewMode: ViewMode = 'counter';
  private readonly vendor: VendorRig;
  private readonly fpHands: FpHands;
  private readonly corgi: Corgi;
  private readonly vendorPos = VENDOR_HOME.clone();
  private vendorYaw = 0;
  private fpPitch = -0.22;
  private tpPitch = 0;
  private vendorWalkPhase = 0;
  private vendorPatTimer = 0;
  private readonly keys = new Set<string>();
  private moveInputX = 0;
  private moveInputY = 0;
  private lookDragging = false;
  private lookLastX = 0;
  private lookLastY = 0;
  private lastLocalX = 0;
  private lastLocalY = 0;
  private canvasPointerId: number | null = null;
  private counterFov = 46;
  private cashDrawerOpen = false;
  private pendingPayments: PendingPayment[] = [];
  private activePaymentIndex = 0;
  private changeTray: number[] = [];
  private cashEarnedToday = 0;
  private qrEarnedToday = 0;
  private nextPaymentId = 1;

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
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 180);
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

    this.vendor = createVendor();
    this.vendor.group.visible = false;
    this.scene.add(this.vendor.group);
    this.fpHands = createFirstPersonHands();
    this.fpHands.group.visible = false;
    this.camera.add(this.fpHands.group);
    this.scene.add(this.camera);
    this.corgi = new Corgi({
      onBark: (hungry) => {
        sound.playBark();
        const p = this.corgi.headWorldPos(new THREE.Vector3());
        p.y += 0.35;
        this.spawnFloatingAtWorld(
          p,
          hungry ? 'Gâu! Cậu Vàng đói rồi...' : 'Gâu gâu!',
          hungry ? 'Bấm 🦴 Cho ăn' : undefined,
          '#ffe8a3',
        );
      },
      onPetted: () => {
        sound.playDogHappy();
        if (this.viewMode === 'first') this.fpHands.pat();
        this.vendorPatTimer = 1.6;
        const p = this.corgi.headWorldPos(new THREE.Vector3());
        p.y += 0.35;
        this.spawnFloatingAtWorld(p, '❤️ ❤️', 'Cậu Vàng thích lắm!', '#ff8fab');
        if (Math.random() < 0.5) window.setTimeout(() => this.corgi.bark(), 500);
      },
      onEatStart: () => sound.playDogEat(),
      onAte: () => {
        const p = this.corgi.headWorldPos(new THREE.Vector3());
        p.y += 0.35;
        this.spawnFloatingAtWorld(p, '❤️ No rồi!', undefined, '#ff8fab');
        window.setTimeout(() => this.corgi.bark(), 300);
      },
    });
    this.scene.add(this.corgi.group);
    this.scene.add(this.corgi.bowl);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientation);
    document.addEventListener('visibilitychange', this.handleVisibility);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    // Spawn 1 friendly showcase customer on the title screen so the diorama feels alive!
    const showcase = createCustomerEntity(99, 1, 'Bạn Linh', ['egg', 'scallion', 'chili'], 25000, 999, false, false);
    showcase.group.position.set(0, 0, -1.62);
    showcase.state = 'waiting';
    showcase.speechLine = ARRIVING_GREETINGS[0];
    showcase.waitAction = 'look_grill';
    this.customers.push(showcase);
    this.scene.add(showcase.group);

    // Spawn 2 initial ambient passersby so the street looks lived-in immediately!
    this.spawnPasserby(-6.5);
    this.spawnPasserby(7.5);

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

  public cycleViewMode(): void {
    if (this.phase === 'title') return;
    sound.unlock();
    sound.playClick();
    this.viewMode = this.viewMode === 'counter' ? 'first' : this.viewMode === 'first' ? 'third' : 'counter';
    if (this.viewMode === 'counter') {
      this.vendorPos.copy(VENDOR_HOME);
      this.vendorYaw = 0;
    }
    if (this.viewMode === 'first') this.fpPitch = -0.22;
    this.keys.clear();
    this.moveInputX = 0;
    this.moveInputY = 0;
    const walkHint = this.isTouch
      ? 'cần điều khiển để đi, kéo màn hình để nhìn'
      : 'WASD để đi, Q/E hoặc kéo chuột để xoay';
    this.statusTip =
      this.viewMode === 'counter'
        ? 'Góc quầy: tập trung nướng bánh!'
        : this.viewMode === 'first'
          ? `Góc thứ nhất: ${walkHint}`
          : `Góc thứ ba: ${walkHint}`;
    this.emitHud();
  }

  public setMoveInput(x: number, y: number): void {
    this.moveInputX = THREE.MathUtils.clamp(x, -1, 1);
    this.moveInputY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public petDog(): void {
    if (this.phase !== 'playing') return;
    sound.unlock();
    if (this.viewMode === 'counter') {
      this.corgi.comeToPet(new THREE.Vector3(-2.35, 0, -1.25), new THREE.Vector3(-2.0, 0, 3.0));
    } else {
      this.corgi.comeToPet(this.findSpotNearVendor(), this.vendorPos.clone());
    }
    this.statusTip = 'Cậu Vàng đang chạy lại cho bạn nựng!';
    this.emitHud();
  }

  public feedDog(): void {
    if (this.phase !== 'playing') return;
    sound.unlock();
    sound.playPaperPlace();
    this.corgi.feed();
    if (this.viewMode === 'first') this.fpHands.reach();
    this.statusTip = 'Đã đổ hạt vào bát — Cậu Vàng chạy tới ăn ngon lành!';
    this.emitHud();
  }

  public dogBark(): void {
    if (this.phase !== 'playing') return;
    sound.unlock();
    this.corgi.bark();
  }

  public openCashDrawer(paymentIndex?: number): void {
    if (this.phase !== 'playing') return;
    sound.unlock();
    sound.playDrawerOpen();
    this.cashDrawerOpen = true;
    this.env.setDrawerOpen(true);
    if (paymentIndex !== undefined && paymentIndex >= 0 && paymentIndex < this.pendingPayments.length) {
      this.activePaymentIndex = paymentIndex;
    } else if (this.activePaymentIndex >= this.pendingPayments.length) {
      this.activePaymentIndex = Math.max(0, this.pendingPayments.length - 1);
    }
    this.changeTray = [];
    this.emitHud();
  }

  public openCashDrawerForCustomer(customerId: number): void {
    const idx = this.pendingPayments.findIndex((p) => p.customerId === customerId);
    this.openCashDrawer(idx >= 0 ? idx : undefined);
  }

  public closeCashDrawer(): void {
    if (!this.cashDrawerOpen) return;
    sound.playClick();
    this.cashDrawerOpen = false;
    this.env.setDrawerOpen(false);
    this.changeTray = [];
    this.emitHud();
  }

  public selectPendingPayment(index: number): void {
    if (index < 0 || index >= this.pendingPayments.length) return;
    sound.playClick();
    this.activePaymentIndex = index;
    this.changeTray = [];
    this.emitHud();
  }

  public addChangeBill(value: number): void {
    if (!this.cashDrawerOpen) return;
    sound.unlock();
    sound.playCashRustle();
    this.changeTray.push(value);
    this.emitHud();
  }

  public removeChangeBill(trayIndex: number): void {
    if (!this.cashDrawerOpen || trayIndex < 0 || trayIndex >= this.changeTray.length) return;
    sound.playClick();
    this.changeTray.splice(trayIndex, 1);
    this.emitHud();
  }

  public clearChangeBills(): void {
    if (!this.cashDrawerOpen) return;
    sound.playClick();
    this.changeTray = [];
    this.emitHud();
  }

  private finalizeCustomerPayment(
    payment: PendingPayment,
    earnedCoins: number,
    happy: boolean,
    reaction: string,
    floatSub?: string,
    floatColor = '#ffe066',
  ): void {
    this.coins += earnedCoins;
    this.dayRevenue += Math.min(earnedCoins, payment.orderPrice);
    this.dayTips += Math.max(0, earnedCoins - payment.orderPrice);
    if (payment.kind === 'cash_change') this.cashEarnedToday += earnedCoins;
    else this.qrEarnedToday += earnedCoins;

    const cust = this.customers.find((c) => c.id === payment.customerId);
    if (cust) {
      cust.heldCash.visible = false;
      cust.heldPhone.visible = false;
      cust.state = happy ? 'happy' : 'angry';
      cust.angryLeave = !happy;
      cust.stateTimer = 1.75;
      cust.reactionText = reaction;
      cust.speechLine = reaction;
      cust.bubbleScale = 1.2;
      const popupPos = cust.group.position.clone();
      popupPos.y += 1.85;
      this.spawnFloatingAtWorld(
        popupPos,
        earnedCoins > 0 ? `+${formatVND(earnedCoins)}` : '0đ!',
        floatSub,
        floatColor,
      );
    }

    const idx = this.pendingPayments.findIndex((p) => p.id === payment.id);
    if (idx >= 0) this.pendingPayments.splice(idx, 1);
    this.changeTray = [];
    this.activePaymentIndex = Math.min(this.activePaymentIndex, Math.max(0, this.pendingPayments.length - 1));
    if (this.pendingPayments.length === 0) {
      this.cashDrawerOpen = false;
      this.env.setDrawerOpen(false);
    }
    this.emitHud();
  }

  public confirmCashChange(): void {
    const p = this.pendingPayments[this.activePaymentIndex];
    if (!p || p.kind !== 'cash_change') return;
    sound.unlock();
    const given = this.changeTray.reduce((acc, v) => acc + v, 0);
    const diff = given - p.needChange;

    if (diff === 0) {
      sound.playCoinChime(this.combo);
      this.env.pulseCoinTin();
      this.spawnParticleBurst(this.env.coinBurstOrigin, 0xffd43b, 12);
      const react = pickRandomLine(CHANGE_OK_PHRASES);
      this.statusTip = `Thối chuẩn ${formatVND(p.needChange)}! Thu đủ ${formatVND(p.totalDue)}.`;
      this.finalizeCustomerPayment(p, p.totalDue, true, react, 'Thối tiền chuẩn xác!', '#69f0ae');
    } else if (diff < 0) {
      sound.playError();
      const short = -diff;
      const react = pickRandomLine(CHANGE_SHORT_PHRASES);
      const kept = Math.max(0, p.totalDue - short);
      this.rating = Math.max(2.0, this.rating - 0.12);
      this.statusTip = `Thối thiếu ${formatVND(short)} — bị trừ vào phần thu còn ${formatVND(kept)}!`;
      this.finalizeCustomerPayment(p, kept, false, react, `Thiếu thối -${formatVND(short)}`, '#ff8787');
    } else {
      sound.playCoinChime(1);
      this.env.pulseCoinTin();
      const kept = Math.max(0, p.totalDue - diff);
      const react = pickRandomLine(CHANGE_OVER_PHRASES);
      this.statusTip = `Ối thối dư mất ${formatVND(diff)}! Còn thu ${formatVND(kept)}.`;
      this.finalizeCustomerPayment(p, kept, true, react, `Thối dư ${formatVND(diff)}`, '#ffd43b');
    }
  }

  public confirmBankTransfer(accepted: boolean): void {
    const p = this.pendingPayments[this.activePaymentIndex];
    if (!p || p.kind !== 'bank_qr') return;
    sound.unlock();
    const hasProblem =
      p.issue === 'short_zero' ||
      p.issue === 'short_amount' ||
      p.issue === 'wrong_recipient' ||
      p.issue === 'pending_status' ||
      p.issue === 'old_date';

    if (accepted) {
      if (!hasProblem) {
        const earned = p.issue === 'bonus_tip' ? p.transferAmount : p.totalDue;
        sound.playTingTing();
        this.env.pulseQrStand();
        this.spawnParticleBurst(this.env.coinBurstOrigin, 0x69f0ae, 12);
        const react =
          p.issue === 'bonus_tip'
            ? 'Khỏi thối nha, mua thêm xương cho Cậu Vàng!'
            : 'Ting ting chuẩn rồi, cảm ơn em Tuyền!';
        this.statusTip = `Đã nhận chuyển khoản +${formatVND(earned)} (${p.bankName})!`;
        this.finalizeCustomerPayment(
          p,
          earned,
          true,
          react,
          p.issue === 'bonus_tip' ? 'Khách boa thêm qua QR!' : `Ting ting ${p.bankName}!`,
          '#69f0ae',
        );
      } else if (p.issue === 'short_zero' || p.issue === 'short_amount') {
        sound.playError();
        this.rating = Math.max(2.0, this.rating - 0.14);
        this.statusTip = `Ối! Khách chuyển thiếu còn ${formatVND(p.transferAmount)} mà đã bấm nhận rồi!`;
        this.finalizeCustomerPayment(
          p,
          p.transferAmount,
          true,
          'Hihi đi lẹ kẻo em Tuyền phát hiện!',
          `Bị hụt -${formatVND(p.totalDue - p.transferAmount)}!`,
          '#ff8787',
        );
      } else {
        sound.playError();
        this.rating = Math.max(2.0, this.rating - 0.22);
        this.statusTip = 'Ôi toang! Chưa vào tiền (bill cũ / sai tên / đang chờ) — mất đơn rồi!';
        this.finalizeCustomerPayment(
          p,
          0,
          false,
          'Ủa cảm ơn em nha, bái bai!',
          'Dính bill giả / chưa ting!',
          '#ff5252',
        );
      }
      return;
    }

    // Player clicked "Báo sai / Chưa nhận"
    if (hasProblem) {
      sound.playTingTing();
      this.env.pulseQrStand();
      p.fixedOnce = true;
      p.issue = 'none';
      p.tipAmount += 5000;
      p.totalDue += 5000;
      p.transferAmount = p.totalDue;
      p.recipientName = 'NGUYEN THI TUYEN';
      p.transferStatus = 'Giao dịch thành công';
      p.transferTimeLabel = 'Vừa chuyển lại • Hôm nay';
      p.transferNote = 'Xin loi em Tuyen nhe, chuyen du +5k ne!';
      p.feedbackMsg =
        'Bắt bài chuẩn quá! Khách xin lỗi và vừa chuyển bù đủ (tặng thêm +5.000đ) — bấm Đã nhận nhé!';
      this.statusTip = 'Khách chuyển lại đúng bill rồi! Kiểm tra lại rồi bấm ✓ Đã nhận!';
      this.emitHud();
    } else {
      sound.playError();
      this.rating = Math.max(2.0, this.rating - 0.04);
      p.feedbackMsg = 'Ơ bill này đúng tên NGUYEN THI TUYEN, đủ tiền và Thành công rồi mà em! Bấm ✓ Đã nhận nhé.';
      this.emitHud();
    }
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientation);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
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
    this.cashDrawerOpen = false;
    this.env.setDrawerOpen(false);
    this.pendingPayments = [];
    this.activePaymentIndex = 0;
    this.changeTray = [];
    this.cashEarnedToday = 0;
    this.qrEarnedToday = 0;
    this.grills.forEach((g) => {
      g.clearPaper();
      g.fanBoost = 0;
    });
    this.vendorPos.copy(VENDOR_HOME);
    this.vendorYaw = 0;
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
    this.env.dineSeats.forEach((s) => {
      s.occupiedBy = null;
    });
    this.flyingBags.forEach((b) => this.scene.remove(b.mesh));
    this.flyingBags.length = 0;
    this.pendingPayments = [];
    this.changeTray = [];
    this.cashDrawerOpen = false;
    this.env.setDrawerOpen(false);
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

  private getRequiredIngredientCount(customer: CustomerEntity, id: IngredientId): number {
    if (id === 'egg') return customer.requiredCounts.egg ?? 1;
    return INGREDIENT_MAP[id].category === 'sauce' ? 1 : 2;
  }

  private evaluateOrderMatch(grill: GrillStation, customer: CustomerEntity) {
    let matchedCount = 0;
    const req = customer.required;
    for (const id of req) {
      const need = this.getRequiredIngredientCount(customer, id);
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
    const extraEggs = Math.max(0, (grill.paper.counts.egg || 0) - (customer.requiredCounts.egg ?? 1));

    let pay = customer.price;
    let tip = 0;
    let reaction = '';
    let color = '#ffe066';

    if (evalRes.isBurnt) {
      pay = Math.round(pay * 0.35);
      this.combo = 0;
      reaction = pickRandomLine(BURNT_PHRASES);
      color = '#ff8a80';
      this.rating = Math.max(2.0, this.rating - 0.18);
    } else if (perfect) {
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.perfectCount += 1;
      tip = 5000 + Math.min(this.combo, 5) * 2000 + (customer.isVip ? 8000 : 0);
      if (this.upgrades.lanterns) tip = Math.round(tip * 1.25);
      reaction = extraEggs > 0 && Math.random() < 0.65
        ? 'Nhiều trứng béo ngậy ngon xỉu!'
        : pickRandomLine(HAPPY_PHRASES);
      color = '#ffe066';
      this.rating = Math.min(5.0, this.rating + 0.08);
    } else if (good) {
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      tip = this.upgrades.lanterns ? 3000 : 2000;
      reaction = pickRandomLine(OK_PHRASES);
      color = '#a9f59d';
      this.rating = Math.min(5.0, this.rating + 0.03);
    } else {
      pay = Math.round(pay * 0.55);
      this.combo = 0;
      reaction = pickRandomLine(WRONG_PHRASES);
      color = '#ffb07c';
      this.rating = Math.max(2.0, this.rating - 0.1);
    }

    if (!evalRes.isBurnt && extraEggs > 0) {
      tip += extraEggs * 4000;
    }

    const totalGain = Math.round((pay + tip) / 1000) * 1000;
    this.servedCount += 1;
    sound.playCrunchFold();
    this.cameraShake = 0.025;

    // Launch cute folded craft paper bag toward the customer!
    const bagMesh = this.buildFlyingBagMesh();
    const start = new THREE.Vector3();
    grill.group.getWorldPosition(start);
    start.y += 0.28;
    const end = customer.group.position.clone();
    end.y += customer.vehicleType !== 'none' ? 0.92 : 1.08;
    bagMesh.position.copy(start);
    this.scene.add(bagMesh);
    this.flyingBags.push({ mesh: bagMesh, start, end, t: 0, customerId: customer.id });

    this.spawnParticleBurst(start, perfect ? 0xffe066 : 0xffb366, perfect ? 18 : 10);

    // Clear grill right away so player can seamlessly grill the next bánh tráng!
    grill.clearPaper();
    this.activeTool = 'paper';
    this.props.setActiveTool('none');

    customer.angryLeave = evalRes.isBurnt;
    customer.bubbleScale = 1.2;

    if (evalRes.isBurnt) {
      this.coins += totalGain;
      this.dayRevenue += pay;
      this.cashEarnedToday += totalGain;
      sound.playCoinChime(0);
      this.env.pulseCoinTin();
      customer.state = 'angry';
      customer.stateTimer = 1.9;
      customer.reactionText = reaction;
      customer.speechLine = reaction;
      const popupPos = customer.group.position.clone();
      popupPos.y += 1.85;
      this.spawnFloatingAtWorld(popupPos, `+${formatVND(totalGain)}`, 'Hơi khét!', color);
      this.statusTip = `Đã giao cho ${customer.name} (+${formatVND(totalGain)})`;
      this.emitHud();
      return;
    }

    const r = Math.random();
    const payKind: PaymentKind = r < 0.45 ? 'cash_change' : r < 0.85 ? 'bank_qr' : 'exact';

    if (payKind === 'exact') {
      this.coins += totalGain;
      this.dayRevenue += pay;
      this.dayTips += tip;
      this.cashEarnedToday += totalGain;
      sound.playCoinChime(this.combo);
      this.env.pulseCoinTin();
      this.spawnParticleBurst(this.env.coinBurstOrigin, 0xffd43b, 10);
      customer.state = 'happy';
      customer.paymentKind = 'exact';
      customer.stateTimer = 1.9;
      customer.reactionText = reaction;
      customer.speechLine = `${reaction} (Tiền lẻ vừa đủ!)`;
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
      return;
    }

    // Defer payment to Cash Register Drawer or QR Bank Check!
    customer.state = 'paying';
    customer.paymentKind = payKind;
    customer.reactionText = reaction;

    if (payKind === 'cash_change') {
      const bills = [50000, 100000, 200000, 500000].filter((b) => b > totalGain);
      const pickPool = bills.length > 0 ? bills.slice(0, 3) : [500000];
      const cashGiven = pickPool[Math.floor(Math.random() * pickPool.length)];
      const noteSpec = BANKNOTES.find((n) => n.value === cashGiven);
      const billColor = cashGiven === 500000 ? 0x3b82f6 : new THREE.Color(noteSpec?.bg ?? '#4b9b6a').getHex();
      (customer.heldCash.material as THREE.MeshStandardMaterial).color.setHex(billColor);
      customer.heldCash.visible = true;
      customer.heldPhone.visible = false;
      customer.speechLine = `${reaction} Thối giùm tờ ${formatVND(cashGiven)} nha!`;

      this.pendingPayments.push({
        id: this.nextPaymentId++,
        customerId: customer.id,
        customerName: customer.name,
        kind: 'cash_change',
        orderPrice: pay,
        tipAmount: tip,
        totalDue: totalGain,
        cashGiven,
        needChange: cashGiven - totalGain,
        bankName: '',
        transferAmount: 0,
        recipientName: 'NGUYEN THI TUYEN',
        transferStatus: '',
        transferTimeLabel: '',
        transferNote: '',
        issue: 'none',
        fixedOnce: false,
        feedbackMsg: '',
      });
      this.statusTip = `${customer.name} đưa ${formatVND(cashGiven)}! Bấm 💵 Két tiền (C) hoặc chạm Két trên quầy để thối tiền!`;
    } else {
      customer.heldCash.visible = false;
      customer.heldPhone.visible = true;
      const qrP = this.buildBankTransferPayment(customer.id, customer.name, pay, tip, totalGain);
      this.pendingPayments.push(qrP);
      this.env.pulseQrStand();
      if (qrP.issue === 'none' || qrP.issue === 'bonus_tip') {
        sound.playTingTing();
      }
      customer.speechLine = `${reaction} Em check ${qrP.bankName} giùm nhé!`;
      this.statusTip = `${customer.name} quét QR ${qrP.bankName}! Bấm 💵 Két tiền (C) hoặc chạm Mã QR để kiểm tra!`;
    }

    this.emitHud();
  }

  private buildBankTransferPayment(
    customerId: number,
    customerName: string,
    orderPrice: number,
    tipAmount: number,
    totalDue: number,
  ): PendingPayment {
    const bankName = BANK_NAMES[Math.floor(Math.random() * BANK_NAMES.length)];
    const ir = Math.random();
    let issue: BankTransferIssue = 'none';
    if (ir < 0.40) issue = 'none';
    else if (ir < 0.55) issue = 'bonus_tip';
    else if (ir < 0.67) issue = 'short_zero';
    else if (ir < 0.77) issue = 'short_amount';
    else if (ir < 0.85) issue = 'pending_status';
    else if (ir < 0.93) issue = 'wrong_recipient';
    else issue = 'old_date';

    let transferAmount = totalDue;
    let recipientName = 'NGUYEN THI TUYEN';
    let transferStatus = 'Giao dịch thành công';
    let transferTimeLabel = 'Vừa xong • Hôm nay';
    let transferNote = pickRandomLine(TRANSFER_GOOD_NOTES);

    if (issue === 'bonus_tip') {
      transferAmount = Math.ceil((totalDue + 10000) / 10000) * 10000;
      transferNote = 'Boa em Tuyen mua xuong cho Cau Vang!';
    } else if (issue === 'short_zero') {
      transferAmount = Math.max(2000, Math.round(totalDue / 10000) * 1000);
    } else if (issue === 'short_amount') {
      transferAmount = Math.max(5000, totalDue - 10000);
    } else if (issue === 'pending_status') {
      transferStatus = 'Đang chờ xử lý...';
      transferNote = pickRandomLine(TRANSFER_FUNNY_NOTES);
    } else if (issue === 'wrong_recipient') {
      recipientName = Math.random() < 0.5 ? 'TIEM PHO ANH HAI' : 'TRAN VAN HAI';
      transferNote = 'Tra tien an sang hihi';
    } else if (issue === 'old_date') {
      transferTimeLabel = '14/08/2025 • 18:12 (Cũ)';
    }

    return {
      id: this.nextPaymentId++,
      customerId,
      customerName,
      kind: 'bank_qr',
      orderPrice,
      tipAmount,
      totalDue,
      cashGiven: 0,
      needChange: 0,
      bankName,
      transferAmount,
      recipientName,
      transferStatus,
      transferTimeLabel,
      transferNote,
      issue,
      fixedOnce: false,
      feedbackMsg: '',
    };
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
      this.customers
        .filter(
          (c) =>
            c.state === 'walking_in' ||
            c.state === 'waiting' ||
            c.state === 'paying' ||
            c.state === 'happy' ||
            c.state === 'angry',
        )
        .map((c) => c.slotIndex),
    );
    const freeSlots = [1, 0, 2].filter((s) => !occupied.has(s));
    if (freeSlots.length === 0) return;

    const slot = freeSlots[0];
    const unlocked = getUnlockedIngredients(this.day, this.mode === 'free');
    const toppings = unlocked.filter((i) => INGREDIENT_MAP[i].category === 'topping');
    const sauces = unlocked.filter((i) => INGREDIENT_MAP[i].category === 'sauce');

    const isVip = this.day >= 2 && Math.random() < 0.22;
    const allowMultiEgg = this.servedCount >= 1 || this.customers.length > 0;
    const eggNeed = !allowMultiEgg
      ? 1
      : isVip
        ? (this.day >= 2 && Math.random() < 0.22 ? 3 : Math.random() < 0.62 ? 2 : 1)
        : Math.random() < 0.28
          ? 2
          : 1;
    const req: IngredientId[] = ['egg'];
    const reqCounts: Partial<Record<IngredientId, number>> = { egg: eggNeed };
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
      const qty = id === 'egg' ? eggNeed : 1;
      price += INGREDIENT_MAP[id].priceBonus * qty;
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
      true,
      reqCounts,
    );
    this.customers.push(entity);
    this.scene.add(entity.group);
    if (entity.vehicleType === 'bicycle') sound.playBikeBell();
    else if (entity.vehicleType === 'scooter') sound.playScooterHonk();
    else sound.playCustomerBell();
    if (Math.random() < 0.25) this.corgi.bark();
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
    this.keys.clear();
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
    this.counterFov = aspect < 1.35 ? 58 : aspect < 1.55 ? 52 : this.compactView ? 50 : 46;
    this.camera.updateProjectionMatrix();

    const portraitBlocked = window.matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)').matches;
    if (portraitBlocked && this.phase === 'playing' && !document.documentElement.classList.contains('force-landscape')) {
      this.togglePause();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handleBlur = (): void => {
    this.keys.clear();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    if (MOVE_KEYS.has(k)) {
      this.keys.add(k);
      if (this.viewMode !== 'counter' && this.phase === 'playing') e.preventDefault();
      return;
    }
    if (k === 'v') {
      this.cycleViewMode();
      return;
    }
    if (this.phase !== 'playing') return;
    if (k === 'g') {
      this.petDog();
      return;
    }
    if (k === 'h') {
      this.feedDog();
      return;
    }
    if (k === 'b') {
      this.dogBark();
      return;
    }
    if (k === 'c') {
      if (this.cashDrawerOpen) this.closeCashDrawer();
      else this.openCashDrawer();
      return;
    }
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
      if (this.cashDrawerOpen) this.closeCashDrawer();
      else this.togglePause();
    } else {
      const idx = Number.parseInt(e.key, 10) - 1;
      const map: IngredientId[] = ['egg', 'scallion', 'sausage', 'pork', 'beef', 'corn', 'shrimp', 'cheese', 'floss'];
      if (idx >= 0 && idx < map.length) {
        this.selectTool(map[idx]);
      } else if (e.key === '-') {
        this.selectTool('chili');
      } else if (e.key === '=' || e.key === '+') {
        this.selectTool('mayo');
      } else if (e.key === '[') {
        this.selectTool('pepper');
      } else if (e.key === ']') {
        this.selectTool('sate');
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
    this.lastLocalX = lx;
    this.lastLocalY = ly;
    if (e.pointerType === 'mouse') {
      this.mouseParallaxX = this.pointer.x;
      this.mouseParallaxY = this.pointer.y;
    }
  }

  private getInteractiveObjects(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [
      this.props.paperStack,
      this.props.fanGroup,
      this.env.trashTarget,
      this.env.cashTarget,
      this.env.qrTarget,
    ];
    this.props.trays.forEach((t) => list.push(t));
    this.grills.forEach((g) => {
      if (g.unlocked) {
        list.push(g.hitDisc);
        if (g.hasPaper) list.push(g.paper.hitMesh);
      }
    });
    list.push(this.corgi.hitbox, this.corgi.bowlHitbox);
    return list;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    sound.unlock();
    this.updatePointerCoords(e);
    if (this.phase !== 'playing') return;
    this.pointerDown = true;
    this.canvasPointerId = e.pointerId;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractiveObjects(), true);
    if (hits.length === 0) {
      if (this.viewMode !== 'counter') {
        this.lookDragging = true;
        this.lookLastX = this.lastLocalX;
        this.lookLastY = this.lastLocalY;
      }
      return;
    }

    const hit = hits[0];
    const data = hit.object.userData;
    if (this.viewMode === 'first') this.fpHands.reach();
    if (data.action === 'dog') {
      this.petDog();
      return;
    }
    if (data.action === 'dogBowl') {
      this.feedDog();
      return;
    }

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
    if (data.action === 'cashRegister') {
      this.openCashDrawer();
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
        this.lastDragSprinkle = performance.now();
      } else {
        // Quick tap on cooking paper rotates it lightly for even toasting!
        g.paper.rotateStep();
        sound.playRotate();
      }
      this.emitHud();
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.canvasPointerId !== null && e.pointerId !== this.canvasPointerId) return;
    this.updatePointerCoords(e);
    if (this.lookDragging) {
      const dx = this.lastLocalX - this.lookLastX;
      const dy = this.lastLocalY - this.lookLastY;
      this.lookLastX = this.lastLocalX;
      this.lookLastY = this.lastLocalY;
      this.applyLookDelta(dx, dy);
      return;
    }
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

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.canvasPointerId !== null && e.pointerId !== this.canvasPointerId) return;
    this.pointerDown = false;
    this.lookDragging = false;
    this.canvasPointerId = null;
  };

  private resolveAabb(p: THREE.Vector3, minX: number, maxX: number, minZ: number, maxZ: number, rad: number): void {
    const x0 = minX - rad;
    const x1 = maxX + rad;
    const z0 = minZ - rad;
    const z1 = maxZ + rad;
    if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) {
      const pushes = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z];
      const m = Math.min(...pushes);
      if (m === pushes[0]) p.x = x0;
      else if (m === pushes[1]) p.x = x1;
      else if (m === pushes[2]) p.z = z0;
      else p.z = z1;
    }
  }

  private isBlocked(x: number, z: number, rad = 0.2): boolean {
    if (insideCart(x, z, rad)) return true;
    for (const c of this.env.colliders) {
      if (x > c.minX - rad && x < c.maxX + rad && z > c.minZ - rad && z < c.maxZ + rad) return true;
    }
    return false;
  }

  private findSpotNearVendor(): THREE.Vector3 {
    const f = new THREE.Vector3(-Math.sin(this.vendorYaw), 0, -Math.cos(this.vendorYaw));
    const r = new THREE.Vector3(Math.cos(this.vendorYaw), 0, -Math.sin(this.vendorYaw));
    const cands = [
      f.clone().multiplyScalar(0.65),
      r.clone().multiplyScalar(0.65),
      r.clone().multiplyScalar(-0.65),
      f.clone().multiplyScalar(-0.65),
    ];
    for (const c of cands) {
      const p = this.vendorPos.clone().add(c);
      if (!this.isBlocked(p.x, p.z, 0.22) && Math.abs(p.x) < 27 && p.z > -6.1 && p.z < 5.0) return p;
    }
    return this.vendorPos.clone().add(new THREE.Vector3(0, 0, 0.6));
  }

  private moveVendor(dx: number, dz: number): void {
    const p = this.vendorPos;
    p.x = THREE.MathUtils.clamp(p.x + dx, -28.5, 28.5);
    p.z = THREE.MathUtils.clamp(p.z + dz, -11.0, 10.5);
    const rad = 0.28;
    this.resolveAabb(p, -2.05, 2.05, -0.85, 0.85, rad);
    for (const c of this.env.colliders) {
      this.resolveAabb(p, c.minX, c.maxX, c.minZ, c.maxZ, rad);
    }
    for (const [cx, cz, cr] of PROP_COLLIDERS) {
      const ddx = p.x - cx;
      const ddz = p.z - cz;
      const d = Math.hypot(ddx, ddz);
      const min = cr + 0.25;
      if (d < min && d > 1e-4) {
        p.x = cx + (ddx / d) * min;
        p.z = cz + (ddz / d) * min;
      }
    }
  }

  private applyLookDelta(dx: number, dy: number): void {
    this.vendorYaw -= dx * 0.006;
    if (this.viewMode === 'first') this.fpPitch = THREE.MathUtils.clamp(this.fpPitch - dy * 0.005, -1.2, 0.65);
    else this.tpPitch = THREE.MathUtils.clamp(this.tpPitch + dy * 0.006, -0.9, 1.4);
  }

  private updatePlayer(dt: number): boolean {
    const walkMode = this.viewMode !== 'counter' && this.phase !== 'title';
    this.vendor.group.visible = this.viewMode === 'third' && this.phase !== 'title';
    this.fpHands.group.visible = this.viewMode === 'first' && this.phase !== 'title';
    let moving = false;
    if (walkMode && this.phase === 'playing') {
      const k = this.keys;
      let fwd = this.moveInputY;
      let strafe = this.moveInputX;
      let turn = 0;
      if (k.has('w') || k.has('arrowup')) fwd += 1;
      if (k.has('s') || k.has('arrowdown')) fwd -= 1;
      if (k.has('a')) strafe -= 1;
      if (k.has('d')) strafe += 1;
      if (k.has('q') || k.has('arrowleft')) turn += 1;
      if (k.has('e') || k.has('arrowright')) turn -= 1;
      this.vendorYaw += turn * 2.2 * dt;
      const len = Math.hypot(fwd, strafe);
      if (len > 0.05) {
        const mag = Math.min(1, len);
        fwd /= len;
        strafe /= len;
        const s = Math.sin(this.vendorYaw);
        const c = Math.cos(this.vendorYaw);
        this.moveVendor((-s * fwd + c * strafe) * 3.0 * mag * dt, (-c * fwd - s * strafe) * 3.0 * mag * dt);
        moving = true;
      }
    }
    this.vendorWalkPhase += dt * (moving ? 9 : 0);
    const v = this.vendor;
    v.group.position.copy(this.vendorPos);
    v.group.position.y = moving ? Math.abs(Math.sin(this.vendorWalkPhase)) * 0.03 : 0;
    v.group.rotation.y = this.vendorYaw + Math.PI;
    const swing = moving ? Math.sin(this.vendorWalkPhase) * 0.52 : 0;
    v.legL.rotation.x = swing;
    v.legR.rotation.x = -swing;
    // Natural knee bend when leg swings backward/lifts!
    v.kneeL.rotation.x = moving ? Math.max(0, Math.sin(this.vendorWalkPhase + 0.6)) * 0.65 : 0;
    v.kneeR.rotation.x = moving ? Math.max(0, -Math.sin(this.vendorWalkPhase + 0.6)) * 0.65 : 0;
    this.vendorPatTimer = Math.max(0, this.vendorPatTimer - dt);
    if (moving) {
      v.armL.rotation.x = -swing * 0.72;
      v.armR.rotation.x = swing * 0.72;
      v.elbowL.rotation.x = -0.25 - Math.max(0, swing) * 0.35;
      v.elbowR.rotation.x = -0.25 - Math.max(0, -swing) * 0.35;
    } else if (this.vendorPatTimer > 0) {
      v.armR.rotation.x = -0.65 + Math.sin(this.vendorPatTimer * 20) * 0.22;
      v.armL.rotation.x = -0.2;
      v.elbowR.rotation.x = -0.55;
      v.elbowL.rotation.x = -0.25;
    } else {
      const atCounter = this.vendorPos.distanceTo(VENDOR_HOME) < 0.6;
      const base = atCounter ? -0.55 : 0;
      const elbowBase = atCounter ? -0.65 : -0.16;
      v.armL.rotation.x += (base - v.armL.rotation.x) * Math.min(1, dt * 8);
      v.armR.rotation.x += (base - v.armR.rotation.x) * Math.min(1, dt * 8);
      v.elbowL.rotation.x += (elbowBase - v.elbowL.rotation.x) * Math.min(1, dt * 8);
      v.elbowR.rotation.x += (elbowBase - v.elbowR.rotation.x) * Math.min(1, dt * 8);
    }
    this.fpHands.update(dt, this.elapsed, moving);
    return moving;
  }

  private applyIngredientAtHit(
    grill: GrillStation,
    id: IngredientId,
    worldPoint: THREE.Vector3,
    isDrag: boolean,
  ): void {
    const local = grill.paper.root.worldToLocal(worldPoint.clone());
    if (id === 'egg') {
      if (isDrag) {
        if (grill.paper.counts.egg === 0) {
          grill.paper.addEgg(local.x, local.z);
          sound.playEggCrack();
          this.spawnParticleBurst(worldPoint, 0xffe066, 6);
        } else {
          grill.paper.spreadEgg(local.x, local.z);
          if (Math.random() > 0.45) sound.playSwirl();
        }
      } else {
        const cracked = grill.paper.addEgg(local.x, local.z);
        if (cracked) {
          sound.playEggCrack();
          this.spawnParticleBurst(worldPoint, 0xffe066, 6);
          const count = grill.paper.counts.egg;
          this.statusTip =
            count === 1
              ? 'Đã đập 1 trứng! Chạm thêm để đập nhiều trứng hoặc kéo để tráng đều!'
              : count >= MAX_EGGS_PER_PAPER
                ? `Đã đập tối đa ${MAX_EGGS_PER_PAPER} quả trứng! Kéo nhẹ để tráng đều hoặc thêm nhân!`
                : `Đã đập ${count} quả trứng! Chạm thêm trứng hoặc kéo để tráng đều!`;
        } else {
          sound.playSwirl();
          this.statusTip = `Đã đủ ${MAX_EGGS_PER_PAPER} quả trứng rồi! Kéo nhẹ để tráng đều hoặc thêm nhân!`;
        }
      }
      return;
    }

    grill.paper.addTopping(id, local.x, local.z);
    if (id === 'chili' || id === 'mayo' || id === 'sate') {
      sound.playSauce();
    } else {
      sound.playSprinkle(grill.paper.counts[id]);
    }
    const def = INGREDIENT_MAP[id];
    this.spawnParticleBurst(worldPoint, new THREE.Color(def.color).getHex(), 3);
  }

  private endDayShift(): void {
    // Auto-settle any uncollected cash/QR checkouts at closing time so revenue is never lost
    for (const p of [...this.pendingPayments]) {
      this.coins += p.totalDue;
      this.dayRevenue += p.orderPrice;
      this.dayTips += p.tipAmount;
      if (p.kind === 'cash_change') this.cashEarnedToday += p.totalDue;
      else this.qrEarnedToday += p.totalDue;
    }
    this.pendingPayments = [];
    this.changeTray = [];
    this.cashDrawerOpen = false;
    this.env.setDrawerOpen(false);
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

  private pickCustomerSpeech(c: CustomerEntity, patRatio: number, corgiNear: boolean): string {
    const selG = this.grills[this.selectedGrill];
    const gStatus = selG?.hasPaper ? selG.paper.getStatus() : 'empty';
    if (patRatio < 0.26) return pickRandomLine(LOW_PATIENCE_CHATTER, c.speechLine);
    if (gStatus === 'burning' && Math.random() < 0.85) return pickRandomLine(BURNING_CHATTER, c.speechLine);
    if (c.waitAction === 'take_photo' && Math.random() < 0.85) return pickRandomLine(PHOTO_CHATTER, c.speechLine);
    if (c.waitAction === 'sniff_aroma' && Math.random() < 0.85) return pickRandomLine(AROMA_CHATTER, c.speechLine);
    if (c.waitAction === 'check_phone' && Math.random() < 0.78) return pickRandomLine(PHONE_CHATTER, c.speechLine);
    if (c.waitAction === 'fan_self' && Math.random() < 0.78) return pickRandomLine(FAN_CHATTER, c.speechLine);
    if (patRatio < 0.54) return pickRandomLine(MID_PATIENCE_CHATTER, c.speechLine);
    if (gStatus === 'golden' && Math.random() < 0.72) return pickRandomLine(GOLDEN_CHATTER, c.speechLine);
    if (corgiNear && Math.random() < 0.65) return pickRandomLine(DOG_CHATTER, c.speechLine);
    return pickRandomLine(WAITING_CHATTER, c.speechLine);
  }

  private chooseWaitAction(c: CustomerEntity, patRatio: number, corgiNear: boolean): CustomerWaitAction {
    if (patRatio < 0.26) {
      const pool: CustomerWaitAction[] = ['tap_foot', 'cross_arms', 'check_watch', 'fan_self'];
      return pool[Math.floor(Math.random() * pool.length)] ?? 'tap_foot';
    }
    if (patRatio < 0.54) {
      const pool: CustomerWaitAction[] = ['check_watch', 'rub_belly', 'cross_arms', 'tap_foot', 'look_grill'];
      return pool[Math.floor(Math.random() * pool.length)] ?? 'check_watch';
    }
    const selG = this.grills[this.selectedGrill];
    const isSizzling = selG?.hasPaper && selG.paper.cookProgress > 0.35;
    if (corgiNear && Math.random() < 0.55) return Math.random() < 0.3 ? 'take_photo' : 'look_dog';
    const pool: CustomerWaitAction[] = [
      'look_grill',
      isSizzling ? 'sniff_aroma' : 'idle',
      'take_photo',
      'sniff_aroma',
      'check_phone',
      'fan_self',
      'rub_belly',
      'stretch',
      'wave_order',
    ];
    const filtered = pool.filter((a) => a !== c.waitAction);
    return filtered[Math.floor(Math.random() * filtered.length)] ?? 'look_grill';
  }

  private tickWaitingDialogue(c: CustomerEntity, dt: number): boolean {
    const patRatio = c.maxPatience > 0 ? c.patience / c.maxPatience : 1;
    const corgiDist = this.corgi.group.position.distanceTo(c.group.position);
    const corgiNear = corgiDist < 2.65;

    c.greetWaveTimer = Math.max(0, c.greetWaveTimer - dt);
    c.actionTimer -= dt;
    if (c.actionTimer <= 0 && c.greetWaveTimer <= 0) {
      c.waitAction = this.chooseWaitAction(c, patRatio, corgiNear);
      c.actionTimer = 2.2 + Math.random() * 1.9;
    }

    const selG = this.grills[this.selectedGrill];
    const gStatus = selG?.hasPaper ? selG.paper.getStatus() : 'empty';
    if (gStatus === 'burning' && c.quoteTimer > 1.2) c.quoteTimer = 1.1;
    c.quoteTimer -= dt;
    if (c.quoteTimer <= 0 && this.phase === 'playing') {
      c.speechLine = this.pickCustomerSpeech(c, patRatio, corgiNear);
      c.talkTimer = 1.4;
      c.quoteTimer = 4.2 + Math.random() * 2.2;
    }

    if (this.phase === 'playing' && this.mode === 'shift' && !this.cashDrawerOpen) {
      c.patience -= dt;
      if (c.patience <= 0) {
        c.patience = 0;
        c.state = 'angry';
        c.angryLeave = true;
        c.stateTimer = 1.6;
        c.reactionText = pickRandomLine(ANGRY_PHRASES);
        c.speechLine = c.reactionText;
        this.missedCount += 1;
        this.combo = 0;
        this.rating = Math.max(2.0, this.rating - 0.22);
        sound.playError();
      }
    }
    return corgiNear;
  }

  private updateVehicleCustomer(
    c: CustomerEntity,
    dt: number,
    lerpTo: (cur: number, dst: number) => number,
    t: number,
  ): boolean {
    const isScooter = c.vehicleType === 'scooter';
    const stallHeadYaw = c.fromLeft ? -Math.PI / 2 : Math.PI / 2;
    const baseSeatY = isScooter ? -0.14 : -0.10;

    if (c.state === 'walking_in') {
      const dx = c.targetX - c.group.position.x;
      const dist = Math.abs(dx);
      const speed = isScooter ? 4.6 : 3.3;
      if (dist < 0.08) {
        c.group.position.set(c.targetX, 0, c.targetZ);
        c.state = 'waiting';
        c.bubbleScale = 0.01;
        c.greetWaveTimer = 1.05;
        c.waitAction = 'wave_order';
        c.actionTimer = 2.4;
        c.quoteTimer = 4.2 + Math.random() * 2.0;
        const eggNeed = c.requiredCounts.egg ?? 1;
        c.speechLine =
          eggNeed >= 2 && Math.random() < 0.78
            ? `Cho phần ${eggNeed} trứng béo ngậy mang đi nha em!`
            : pickRandomLine(RIDER_ARRIVING_GREETINGS);
        c.talkTimer = 1.4;
      } else {
        const dir = dx > 0 ? 1 : -1;
        const step = Math.min(dist, speed * dt);
        c.group.position.x += dir * step;
        const spin = step * (isScooter ? 4.8 : 3.8);
        if (c.wheelF) c.wheelF.rotation.x += spin;
        if (c.wheelR) c.wheelR.rotation.x += spin;
        if (c.pedalGroup) c.pedalGroup.rotation.x += spin;
        const pedalOsc = isScooter ? 0 : Math.sin(c.walkPhase * 1.15) * 0.22;
        c.legL.rotation.x = lerpTo(c.legL.rotation.x, -0.58 + pedalOsc);
        c.legL.rotation.z = lerpTo(c.legL.rotation.z, 0);
        c.legR.rotation.x = lerpTo(c.legR.rotation.x, -0.58 - pedalOsc);
        c.kneeL.rotation.x = lerpTo(c.kneeL.rotation.x, 0.88 - pedalOsc * 1.1);
        c.kneeR.rotation.x = lerpTo(c.kneeR.rotation.x, 0.88 + pedalOsc * 1.1);
        c.armL.rotation.x = lerpTo(c.armL.rotation.x, -0.68);
        c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.68);
        c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, -0.25);
        c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -0.25);
        c.headGroup.rotation.y = lerpTo(c.headGroup.rotation.y, 0);
        c.bodyRoot.position.y = baseSeatY + (isScooter ? Math.sin(t * 28) * 0.0025 : 0);
      }
      return false;
    }

    if (c.state === 'waiting') {
      this.tickWaitingDialogue(c, dt);
      let headY = stallHeadYaw + Math.sin(t * 0.8) * 0.1;
      let headX = Math.sin(t * 1.3) * 0.04;
      let headZ = 0;
      let armLX = -0.68;
      let armLZ = 0;
      let elbowLX = -0.25;
      let armRX = -0.68;
      let armRZ = -0.04;
      let elbowRX = -0.25;
      let leanSide = 0.045;

      if (c.waitAction === 'wave_order') {
        armRX = -0.92 + Math.sin(t * 7.2) * 0.16;
        armRZ = -0.22;
        elbowRX = -0.82;
        headX = Math.sin(t * 3.5) * 0.06;
      } else if (c.waitAction === 'look_grill') {
        leanSide = 0.075;
        headX = 0.14;
        armRX = -0.42;
        elbowRX = -0.62;
      } else if (c.waitAction === 'look_dog') {
        headX = 0.25;
        headY = stallHeadYaw * 0.82;
        armRX = -0.58 + Math.sin(t * 6.5) * 0.15;
        elbowRX = -0.52;
      } else if (c.waitAction === 'check_watch') {
        armRX = -0.78;
        elbowRX = -1.18;
        headX = 0.26;
      } else if (c.waitAction === 'tap_foot' || c.waitAction === 'cross_arms') {
        headY = stallHeadYaw + Math.sin(t * 4.0) * 0.14;
        armLX = -0.48;
        armLZ = -0.24;
        elbowLX = -1.08;
        armRZ = 0.24;
        armRX = -0.48;
        elbowRX = -1.08;
      } else if (c.waitAction === 'take_photo') {
        armLX = -0.96;
        armLZ = 0.06;
        elbowLX = -1.16;
        headZ = Math.sin(t * 2.3) * 0.12;
        headY = stallHeadYaw * 0.92;
      } else if (c.waitAction === 'check_phone') {
        armLX = -0.72;
        armLZ = -0.14;
        elbowLX = -1.04;
        armRX = -0.60;
        elbowRX = -0.95 + Math.sin(t * 6.5) * 0.07;
        headX = 0.30;
      } else if (c.waitAction === 'sniff_aroma') {
        leanSide = 0.085;
        headX = -0.05 + Math.sin(t * 3.5) * 0.05;
        armRX = -0.84;
        elbowRX = -1.05 + Math.sin(t * 5.2) * 0.16;
      } else if (c.waitAction === 'fan_self') {
        armRX = -0.94;
        armRZ = -0.22;
        elbowRX = -1.14 + Math.sin(t * 10.5) * 0.24;
        headX = -0.08;
      } else if (c.waitAction === 'rub_belly') {
        headX = 0.22;
        armRX = -0.50 + Math.sin(t * 4.5) * 0.07;
        armRZ = 0.26;
        elbowRX = -1.02;
      }

      c.group.rotation.z = lerpTo(c.group.rotation.z, leanSide);
      c.bodyRoot.position.y = baseSeatY + (isScooter ? Math.sin(t * 28) * 0.0025 : 0);
      // Plant left foot on asphalt ("chống chân") while right foot stays on footrest!
      c.legL.rotation.x = lerpTo(c.legL.rotation.x, -0.18);
      c.legL.rotation.z = lerpTo(c.legL.rotation.z, -0.22);
      c.kneeL.rotation.x = lerpTo(c.kneeL.rotation.x, 0.20);
      c.legR.rotation.x = lerpTo(c.legR.rotation.x, -0.58);
      c.kneeR.rotation.x = lerpTo(c.kneeR.rotation.x, 0.88);
      c.armL.rotation.x = lerpTo(c.armL.rotation.x, armLX);
      c.armL.rotation.z = lerpTo(c.armL.rotation.z, armLZ);
      c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, elbowLX);
      c.armR.rotation.x = lerpTo(c.armR.rotation.x, armRX);
      c.armR.rotation.z = lerpTo(c.armR.rotation.z, armRZ);
      c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, elbowRX);
      c.headGroup.rotation.x = lerpTo(c.headGroup.rotation.x, headX);
      c.headGroup.rotation.y = lerpTo(c.headGroup.rotation.y, headY);
      c.headGroup.rotation.z = lerpTo(c.headGroup.rotation.z, headZ);
      c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 10);
      return false;
    }

    if (c.state === 'paying') {
      c.group.rotation.z = lerpTo(c.group.rotation.z, 0.045);
      c.bodyRoot.position.y = baseSeatY + (isScooter ? Math.sin(t * 28) * 0.0025 : 0);
      c.legL.rotation.x = lerpTo(c.legL.rotation.x, -0.18);
      c.legL.rotation.z = lerpTo(c.legL.rotation.z, -0.22);
      c.kneeL.rotation.x = lerpTo(c.kneeL.rotation.x, 0.20);
      c.legR.rotation.x = lerpTo(c.legR.rotation.x, -0.58);
      c.kneeR.rotation.x = lerpTo(c.kneeR.rotation.x, 0.88);
      c.armL.rotation.x = lerpTo(c.armL.rotation.x, -0.78 + Math.sin(t * 2.5) * 0.05);
      c.armL.rotation.z = lerpTo(c.armL.rotation.z, -0.15);
      c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, -0.82);
      c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.68);
      c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -0.25);
      c.headGroup.rotation.y = lerpTo(c.headGroup.rotation.y, stallHeadYaw);
      c.headGroup.rotation.x = lerpTo(c.headGroup.rotation.x, Math.sin(t * 2.4) * 0.05);
      c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 10);
      return false;
    }

    if (c.state === 'happy' || c.state === 'angry') {
      c.stateTimer -= dt;
      c.headGroup.rotation.y = lerpTo(
        c.headGroup.rotation.y,
        c.state === 'happy' ? stallHeadYaw : stallHeadYaw + Math.sin(t * 16) * 0.24,
      );
      if (c.state === 'happy') {
        c.armR.rotation.x = lerpTo(c.armR.rotation.x, -1.2 + Math.sin(t * 10) * 0.16);
        c.armR.rotation.z = lerpTo(c.armR.rotation.z, -0.28);
        c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -0.45);
        c.headGroup.rotation.x = Math.sin(t * 9) * 0.12;
      } else {
        c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.68);
        c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -0.35);
      }
      c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 8);
      if (c.stateTimer <= 0) c.state = 'leaving';
      return false;
    }

    // Leaving down the street in original riding direction!
    const dir = c.fromLeft ? 1 : -1;
    const speed = isScooter ? 5.2 : 3.6;
    const step = speed * dt;
    c.group.position.x += dir * step;
    c.group.rotation.z = lerpTo(c.group.rotation.z, 0);
    c.headGroup.rotation.y = lerpTo(c.headGroup.rotation.y, 0);
    c.headGroup.rotation.x = lerpTo(c.headGroup.rotation.x, 0);
    c.armL.rotation.x = lerpTo(c.armL.rotation.x, -0.68);
    c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.68);
    c.armR.rotation.z = lerpTo(c.armR.rotation.z, 0);
    c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, -0.25);
    c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -0.25);
    const spin = step * (isScooter ? 4.8 : 3.8);
    if (c.wheelF) c.wheelF.rotation.x += spin;
    if (c.wheelR) c.wheelR.rotation.x += spin;
    if (c.pedalGroup) c.pedalGroup.rotation.x += spin;
    const pedalOsc = isScooter ? 0 : Math.sin(c.walkPhase * 1.15) * 0.22;
    c.legL.rotation.x = lerpTo(c.legL.rotation.x, -0.58 + pedalOsc);
    c.legL.rotation.z = lerpTo(c.legL.rotation.z, 0);
    c.legR.rotation.x = lerpTo(c.legR.rotation.x, -0.58 - pedalOsc);
    c.kneeL.rotation.x = lerpTo(c.kneeL.rotation.x, 0.88 - pedalOsc * 1.1);
    c.kneeR.rotation.x = lerpTo(c.kneeR.rotation.x, 0.88 + pedalOsc * 1.1);
    c.bodyRoot.position.y = baseSeatY + (isScooter ? Math.sin(t * 28) * 0.0025 : 0);
    return Math.abs(c.group.position.x) > 18.0;
  }

  private pickFreeDineSeatIndex(nearX: number): number {
    let bestIdx = -1;
    let bestDist = Infinity;
    this.env.dineSeats.forEach((s, idx) => {
      if (s.occupiedBy !== null) return;
      const d = Math.abs(s.x - nearX);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }

  private computeCustomerExpression(c: CustomerEntity, t: number): HumanExpression {
    if (c.state === 'eating_seated') {
      const bitePhase = (t * 0.72) % 1;
      return bitePhase < 0.28 ? 'curious' : 'happy';
    }
    if (c.state === 'happy') return 'happy';
    if (c.state === 'angry' || c.angryLeave) return 'angry';
    if (c.state === 'waiting') {
      const patRatio = c.maxPatience > 0 ? c.patience / c.maxPatience : 1;
      if (patRatio < 0.24) return 'angry';
      if (
        patRatio < 0.54 ||
        c.waitAction === 'check_watch' ||
        c.waitAction === 'tap_foot' ||
        c.waitAction === 'cross_arms' ||
        c.waitAction === 'rub_belly'
      ) {
        return 'impatient';
      }
      if (
        c.waitAction === 'sniff_aroma' ||
        c.waitAction === 'look_grill' ||
        c.waitAction === 'look_dog' ||
        c.waitAction === 'take_photo'
      ) {
        return 'curious';
      }
    }
    return 'neutral';
  }

  private updateCustomer(c: CustomerEntity, dt: number): boolean {
    c.walkPhase += dt * (c.angryLeave ? 8.8 : 7.4);
    c.talkTimer = Math.max(0, c.talkTimer - dt);

    // Natural eye blink & dynamic 3D facial expression
    c.blinkTimer -= dt;
    if (c.blinkTimer <= 0) c.blinkTimer = 2.6 + Math.random() * 2.5;
    const blinking = c.blinkTimer < 0.12;
    const k = Math.min(1, dt * 8);
    const lerpTo = (cur: number, dst: number) => cur + (dst - cur) * k;
    const t = this.elapsed + c.id * 1.13;

    const expr = this.computeCustomerExpression(c, t);
    c.expression = expr;
    const bitePhase = (t * 0.72) % 1;
    const chewing = c.state === 'eating_seated' && bitePhase >= 0.28 && bitePhase < 0.78;
    const isTalking =
      chewing ||
      c.talkTimer > 0 ||
      (c.state === 'waiting' && c.waitAction === 'wave_order') ||
      (c.state === 'angry' && c.stateTimer > 0.6);
    applyHumanExpression(c, expr, t, blinking, isTalking);

    if (c.state !== 'paying') {
      c.heldPhone.visible = c.state === 'waiting' && (c.waitAction === 'take_photo' || c.waitAction === 'check_phone');
    }

    if (c.vehicleType !== 'none') {
      return this.updateVehicleCustomer(c, dt, lerpTo, t);
    }

    if (c.state === 'walking_in') {
      const dx = c.targetX - c.group.position.x;
      const dz = c.targetZ - c.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.05) {
        c.group.position.set(c.targetX, 0, c.targetZ);
        c.state = 'waiting';
        c.bubbleScale = 0.01;
        c.greetWaveTimer = 0.9;
        c.waitAction = 'wave_order';
        c.actionTimer = 2.4;
        c.quoteTimer = 4.2 + Math.random() * 2.0;
        const eggNeed = c.requiredCounts.egg ?? 1;
        c.speechLine =
          eggNeed >= 2 && Math.random() < 0.78
            ? `Em Tuyền ơi cho phần ${eggNeed} trứng béo ngậy nha!`
            : pickRandomLine(ARRIVING_GREETINGS);
        c.talkTimer = 1.4;
      } else {
        const speed = 2.35 * dt;
        c.group.position.x += (dx / dist) * Math.min(speed, dist);
        c.group.position.z += (dz / dist) * Math.min(speed, dist);
        c.group.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.032;
        c.group.rotation.y = lerpTo(c.group.rotation.y, Math.atan2(dx, dz) * 0.48);
        c.group.rotation.x = lerpTo(c.group.rotation.x, 0);
        const sw = Math.sin(c.walkPhase) * 0.5;
        c.legL.rotation.x = sw;
        c.legR.rotation.x = -sw;
        c.kneeL.rotation.x = Math.max(0, Math.sin(c.walkPhase + 0.6)) * 0.6;
        c.kneeR.rotation.x = Math.max(0, -Math.sin(c.walkPhase + 0.6)) * 0.6;
        c.armL.rotation.x = -sw * 0.7;
        c.armR.rotation.x = sw * 0.7;
        c.elbowL.rotation.x = -0.25;
        c.elbowR.rotation.x = -0.25;
      }
      return false;
    }

    if (c.state === 'waiting') {
      this.tickWaitingDialogue(c, dt);
      const selG = this.grills[this.selectedGrill];

      // Compute detailed upper-body / limb pose per waiting action
      let bodyX = 0;
      let bodyY = 0;
      let headX = Math.sin(t * 1.3) * 0.03;
      let headY = 0;
      let headZ = Math.sin(t * 1.4) * 0.035;
      let armLX = 0;
      let armLZ = 0.05;
      let armRX = 0;
      let armRZ = -0.05;
      let elbowLX = -0.24;
      let elbowRX = -0.24;
      let legRX = 0;
      let kneeRX = 0;

      if (c.waitAction === 'wave_order') {
        armRX = -0.82 + Math.sin(t * 7.2) * 0.16;
        armRZ = -0.18;
        elbowRX = -0.85 + Math.sin(t * 7.2) * 0.12;
        headX = Math.sin(t * 3.5) * 0.06;
      } else if (c.waitAction === 'look_grill') {
        const gx = selG ? selG.group.position.x : 0;
        const lookAngle = THREE.MathUtils.clamp(Math.atan2(gx - c.group.position.x, 1.8), -0.55, 0.55);
        bodyX = 0.055;
        headX = 0.14 + Math.sin(t * 2.2) * 0.04;
        headY = lookAngle;
        armLX = -0.25;
        elbowLX = -0.68;
        armRX = -0.28;
        elbowRX = -0.72;
      } else if (c.waitAction === 'look_dog') {
        const dogPos = this.corgi.group.position;
        const ang = THREE.MathUtils.clamp(
          Math.atan2(dogPos.x - c.group.position.x, Math.max(0.5, dogPos.z - c.group.position.z + 1.8)),
          -0.65,
          0.65,
        );
        bodyY = ang * 0.45;
        bodyX = 0.07;
        headY = ang * 0.6;
        headX = 0.22;
        headZ = 0.12;
        armRX = -0.52 + Math.sin(t * 6.5) * 0.16;
        elbowRX = -0.55;
      } else if (c.waitAction === 'check_watch') {
        armLX = -0.82;
        armLZ = -0.35;
        elbowLX = -1.25;
        headX = 0.26;
        headY = 0.36;
        armRX = 0.04;
        armRZ = -0.14;
        elbowRX = -0.55;
      } else if (c.waitAction === 'tap_foot') {
        armLZ = 0.26;
        armRZ = -0.26;
        elbowLX = -0.95;
        elbowRX = -0.95;
        legRX = -0.12;
        kneeRX = 0.22 + Math.abs(Math.sin(t * 9.5)) * 0.22;
        headY = Math.sin(t * 3.8) * 0.12;
      } else if (c.waitAction === 'cross_arms') {
        armLX = -0.46;
        armRX = -0.46;
        armLZ = -0.32;
        armRZ = 0.32;
        elbowLX = -1.15;
        elbowRX = -1.15;
        headZ = 0.08 + Math.sin(t * 1.4) * 0.04;
        headY = Math.sin(t * 1.8) * 0.15;
      } else if (c.waitAction === 'take_photo') {
        bodyX = 0.03;
        armLX = -0.94;
        armLZ = 0.08;
        elbowLX = -1.18;
        armRX = -0.72;
        armRZ = -0.12;
        elbowRX = -0.98;
        headZ = Math.sin(t * 2.4) * 0.14;
        headY = Math.sin(t * 1.5) * 0.14;
      } else if (c.waitAction === 'check_phone') {
        armLX = -0.68;
        armLZ = -0.14;
        elbowLX = -1.05;
        armRX = -0.58;
        armRZ = 0.18;
        elbowRX = -0.98 + Math.sin(t * 6.5) * 0.07;
        headX = 0.32;
      } else if (c.waitAction === 'sniff_aroma') {
        bodyX = 0.10;
        headX = -0.06 + Math.sin(t * 3.5) * 0.06;
        headZ = Math.sin(t * 2.2) * 0.08;
        armLX = -0.16;
        elbowLX = -0.45;
        armRX = -0.82;
        elbowRX = -1.05 + Math.sin(t * 5.2) * 0.18;
      } else if (c.waitAction === 'fan_self') {
        headX = -0.08;
        armRX = -0.95;
        armRZ = -0.24;
        elbowRX = -1.15 + Math.sin(t * 10.5) * 0.25;
        armLZ = 0.22;
        elbowLX = -0.65;
      } else if (c.waitAction === 'rub_belly') {
        headX = 0.24;
        armLZ = 0.30;
        elbowLX = -0.92;
        armRX = -0.52 + Math.sin(t * 4.5) * 0.08;
        armRZ = 0.28 + Math.cos(t * 4.5) * 0.06;
        elbowRX = -1.05;
      } else if (c.waitAction === 'stretch') {
        const breathe = Math.sin(t * 1.9);
        armLX = -0.18 + breathe * 0.12;
        armRX = -0.18 + breathe * 0.12;
        armLZ = 0.16;
        armRZ = -0.16;
        elbowLX = -0.45;
        elbowRX = -0.45;
        headX = -0.06 + breathe * 0.04;
      } else {
        // Track Em Tuyền if she walks nearby outside the counter!
        if (this.viewMode !== 'counter' && this.vendorPos.distanceTo(c.group.position) < 4.2) {
          const ang = Math.atan2(this.vendorPos.x - c.group.position.x, this.vendorPos.z - c.group.position.z);
          headY = THREE.MathUtils.clamp(ang, -0.65, 0.65);
        } else {
          headY = Math.sin(t * 0.75) * 0.18;
        }
        elbowLX = -0.24 + Math.sin(t * 1.7) * 0.05;
        elbowRX = -0.24 - Math.sin(t * 1.7) * 0.05;
      }

      c.group.position.y = Math.sin(t * 2.3) * 0.012;
      c.group.rotation.x = lerpTo(c.group.rotation.x, bodyX);
      c.group.rotation.y = lerpTo(c.group.rotation.y, bodyY);
      c.headGroup.rotation.x = lerpTo(c.headGroup.rotation.x, headX);
      c.headGroup.rotation.y = lerpTo(c.headGroup.rotation.y, headY);
      c.headGroup.rotation.z = lerpTo(c.headGroup.rotation.z, headZ);
      c.armL.rotation.x = lerpTo(c.armL.rotation.x, armLX);
      c.armL.rotation.z = lerpTo(c.armL.rotation.z, armLZ);
      c.armR.rotation.x = lerpTo(c.armR.rotation.x, armRX);
      c.armR.rotation.z = lerpTo(c.armR.rotation.z, armRZ);
      c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, elbowLX);
      c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, elbowRX);
      c.legL.rotation.x = lerpTo(c.legL.rotation.x, 0);
      c.legR.rotation.x = lerpTo(c.legR.rotation.x, legRX);
      c.kneeL.rotation.x = lerpTo(c.kneeL.rotation.x, 0);
      c.kneeR.rotation.x = lerpTo(c.kneeR.rotation.x, kneeRX);
      c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 10);
      return false;
    }

    if (c.state === 'paying') {
      c.group.position.y = Math.sin(t * 2.3) * 0.012;
      c.group.rotation.x = lerpTo(c.group.rotation.x, 0.04);
      c.group.rotation.y = lerpTo(c.group.rotation.y, 0);
      c.headGroup.rotation.x = lerpTo(c.headGroup.rotation.x, Math.sin(t * 2.5) * 0.05);
      c.headGroup.rotation.y = lerpTo(c.headGroup.rotation.y, Math.sin(t * 1.1) * 0.08);
      // Left hand holds out crisp banknote or bright QR phone toward counter
      c.armL.rotation.x = lerpTo(c.armL.rotation.x, -0.78 + Math.sin(t * 2.8) * 0.05);
      c.armL.rotation.z = lerpTo(c.armL.rotation.z, -0.10);
      c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, -0.82);
      c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.15);
      c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -0.45);
      c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 10);
      return false;
    }

    if (c.state === 'happy' || c.state === 'angry') {
      c.stateTimer -= dt;
      c.group.rotation.x = lerpTo(c.group.rotation.x, c.state === 'happy' ? -0.03 : 0.04);
      if (c.state === 'happy') {
        c.group.position.y = Math.abs(Math.sin(t * 9.5)) * 0.085;
        c.armL.rotation.z = 0.72 + Math.sin(t * 12) * 0.24;
        c.armL.rotation.x = lerpTo(c.armL.rotation.x, -0.35);
        c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, -0.75);
        // Right hand lifts & admires the warm craft snack bag!
        c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.68);
        c.armR.rotation.z = lerpTo(c.armR.rotation.z, -0.18);
        c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -1.08 + Math.sin(t * 7) * 0.08);
        c.headGroup.rotation.x = Math.sin(t * 9) * 0.12;
      } else {
        c.headGroup.rotation.y = Math.sin(t * 18) * 0.24;
        c.armL.rotation.z = lerpTo(c.armL.rotation.z, 0.36);
        c.armR.rotation.z = lerpTo(c.armR.rotation.z, -0.36);
        c.armL.rotation.x = lerpTo(c.armL.rotation.x, -0.45);
        c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.45);
        c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, -1.05);
        c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -1.05);
      }
      c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 8);
      if (c.stateTimer <= 0) {
        c.group.rotation.x = 0;
        c.headGroup.rotation.set(0, 0, 0);
        c.armL.rotation.z = 0.05;
        c.armR.rotation.z = -0.05;
        if (c.state === 'happy' && !c.angryLeave) {
          const freeIdx = this.pickFreeDineSeatIndex(c.group.position.x);
          const seatedCount = this.env.dineSeats.filter((s) => s.occupiedBy !== null).length;
          if (freeIdx >= 0 && (seatedCount < 2 || Math.random() < 0.72)) {
            this.env.dineSeats[freeIdx].occupiedBy = c.id;
            c.seatIndex = freeIdx;
            c.state = 'walking_to_seat';
            c.speechLine = '';
            return false;
          }
        }
        c.state = 'leaving';
      }
      return false;
    }

    if (c.state === 'walking_to_seat') {
      const seat = this.env.dineSeats[c.seatIndex];
      if (!seat) {
        c.state = 'leaving';
        return false;
      }
      const needCorridor = Math.abs(seat.x - c.group.position.x) > 0.65;
      const goalX = seat.x;
      const goalZ = needCorridor ? -1.52 : seat.z;
      const dx = goalX - c.group.position.x;
      const dz = goalZ - c.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (!needCorridor && dist < 0.06) {
        c.group.position.set(seat.x, seat.y, seat.z);
        c.state = 'eating_seated';
        c.stateTimer = 10 + Math.random() * 5.5;
        c.quoteTimer = 1.8 + Math.random() * 1.5;
        c.heldBag.visible = false;
        c.heldSnack.visible = true;
        c.speechLine = pickRandomLine(EATING_CHATTER);
        c.talkTimer = 1.4;
        c.bubbleScale = 0.9;
      } else {
        const speed = 2.1 * dt;
        c.group.position.x += (dx / dist) * Math.min(speed, dist);
        c.group.position.z += (dz / dist) * Math.min(speed, dist);
        c.group.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.028;
        c.group.rotation.y = lerpTo(c.group.rotation.y, Math.atan2(dx, dz));
        const sw = Math.sin(c.walkPhase) * 0.45;
        c.legL.rotation.x = sw;
        c.legR.rotation.x = -sw;
        c.kneeL.rotation.x = Math.max(0, Math.sin(c.walkPhase + 0.6)) * 0.55;
        c.kneeR.rotation.x = Math.max(0, -Math.sin(c.walkPhase + 0.6)) * 0.55;
        c.armL.rotation.x = -sw * 0.65;
        c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.35 + Math.sin(c.walkPhase) * 0.08);
        c.elbowL.rotation.x = -0.25;
        c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -1.05);
      }
      return false;
    }

    if (c.state === 'eating_seated') {
      const seat = this.env.dineSeats[c.seatIndex];
      const seatYaw = seat?.yaw ?? 0;
      c.stateTimer -= dt;
      c.quoteTimer -= dt;
      if (c.quoteTimer <= 0 && this.phase === 'playing') {
        c.speechLine = pickRandomLine(EATING_CHATTER, c.speechLine);
        c.talkTimer = 1.3;
        c.quoteTimer = 4.6 + Math.random() * 2.5;
      }

      const takingBite = bitePhase < 0.28;
      c.group.position.y = lerpTo(c.group.position.y, seat?.y ?? 0.02);
      c.group.rotation.x = lerpTo(c.group.rotation.x, takingBite ? 0.08 : 0.02);
      c.group.rotation.y = lerpTo(c.group.rotation.y, seatYaw);
      c.bodyRoot.position.y = lerpTo(c.bodyRoot.position.y, -0.35);

      c.legL.rotation.x = lerpTo(c.legL.rotation.x, -1.42);
      c.legR.rotation.x = lerpTo(c.legR.rotation.x, -1.40);
      c.legL.rotation.z = lerpTo(c.legL.rotation.z, 0.10);
      c.legR.rotation.z = lerpTo(c.legR.rotation.z, -0.10);
      c.kneeL.rotation.x = lerpTo(c.kneeL.rotation.x, 1.24);
      c.kneeR.rotation.x = lerpTo(c.kneeR.rotation.x, 1.22);

      // Raise folded bánh tráng to take a bite, then lower & chew joyfully!
      c.armR.rotation.x = lerpTo(c.armR.rotation.x, takingBite ? -1.04 : -0.62);
      c.armR.rotation.z = lerpTo(c.armR.rotation.z, takingBite ? 0.18 : -0.05);
      c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, takingBite ? -1.24 : -0.94);

      const sipGesture = (t * 0.31) % 1 > 0.78;
      c.armL.rotation.x = lerpTo(c.armL.rotation.x, sipGesture ? -0.78 : -0.42);
      c.armL.rotation.z = lerpTo(c.armL.rotation.z, sipGesture ? -0.12 : 0.08);
      c.elbowL.rotation.x = lerpTo(c.elbowL.rotation.x, sipGesture ? -0.92 : -0.68);

      c.headGroup.rotation.x = lerpTo(c.headGroup.rotation.x, takingBite ? 0.16 : Math.sin(t * 2.2) * 0.06);
      c.headGroup.rotation.y = lerpTo(c.headGroup.rotation.y, takingBite ? 0 : Math.sin(t * 0.75) * 0.28);
      c.headGroup.rotation.z = lerpTo(c.headGroup.rotation.z, Math.sin(t * 1.4) * 0.04);
      c.bubbleScale += (1 - c.bubbleScale) * Math.min(1, dt * 8);

      if (c.stateTimer <= 0) {
        if (seat && seat.occupiedBy === c.id) seat.occupiedBy = null;
        c.heldSnack.visible = false;
        c.state = 'leaving';
      }
      return false;
    }

    // Leaving down the street (happily carrying snack bag or stomping away)
    const dir = c.seatIndex >= 0 ? (c.group.position.x >= 0 ? 1 : -1) : c.id % 2 === 0 ? 1 : -1;
    const walkSpeed = c.angryLeave ? 2.85 : 2.35;
    c.bodyRoot.position.y = lerpTo(c.bodyRoot.position.y, 0);
    c.legL.rotation.z = lerpTo(c.legL.rotation.z, 0);
    c.legR.rotation.z = lerpTo(c.legR.rotation.z, 0);
    c.group.rotation.x = lerpTo(c.group.rotation.x, 0);
    if (c.group.position.z > -1.58) {
      c.group.position.z = lerpTo(c.group.position.z, -1.68);
    }
    c.group.position.x += dir * walkSpeed * dt;
    c.group.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.032;
    c.group.rotation.y = lerpTo(c.group.rotation.y, dir * 1.15);
    const sw = Math.sin(c.walkPhase) * 0.5;
    c.legL.rotation.x = sw;
    c.legR.rotation.x = -sw;
    c.kneeL.rotation.x = Math.max(0, Math.sin(c.walkPhase + 0.6)) * 0.6;
    c.kneeR.rotation.x = Math.max(0, -Math.sin(c.walkPhase + 0.6)) * 0.6;
    c.armL.rotation.x = -sw * 0.72;
    c.elbowL.rotation.x = -0.25;
    if (c.heldBag.visible) {
      c.armR.rotation.x = lerpTo(c.armR.rotation.x, -0.36 + Math.sin(c.walkPhase) * 0.08);
      c.elbowR.rotation.x = lerpTo(c.elbowR.rotation.x, -1.05);
    } else {
      c.armR.rotation.x = sw * 0.72;
      c.elbowR.rotation.x = -0.25;
    }
    return Math.abs(c.group.position.x) > 11.2;
  }

  private spawnPasserby(spawnX?: number): void {
    const id = this.nextPasserbyId++;
    const name = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];
    const npc = createPasserbyNpc(id, name, spawnX);
    this.passersby.push(npc);
    this.scene.add(npc.group);
  }

  private updatePasserby(p: PasserbyNpc, dt: number): boolean {
    p.group.position.x += p.dir * p.speed * dt;
    p.walkPhase += dt * (p.vehicleType === 'none' ? p.speed * 4.8 : p.speed * 2.2);

    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) p.blinkTimer = 2.5 + Math.random() * 2.8;
    const blinking = p.blinkTimer < 0.12;

    const nearStall = Math.abs(p.group.position.x) < 4.5;
    if (nearStall && !p.waved && p.vehicleType === 'none') {
      p.waved = true;
      if (Math.random() < 0.52) p.waveTimer = 1.65;
    }
    p.waveTimer = Math.max(0, p.waveTimer - dt);

    const k = Math.min(1, dt * 8);
    const lerpTo = (cur: number, dst: number) => cur + (dst - cur) * k;
    const t = this.elapsed + p.id * 1.37;

    applyHumanExpression(
      p,
      p.waveTimer > 0 ? 'happy' : nearStall ? 'curious' : 'neutral',
      t,
      blinking,
      false,
    );

    if (p.vehicleType !== 'none') {
      const isScooter = p.vehicleType === 'scooter';
      const spin = p.speed * dt * (isScooter ? 4.8 : 3.8);
      if (p.wheelF) p.wheelF.rotation.x += spin;
      if (p.wheelR) p.wheelR.rotation.x += spin;
      if (p.pedalGroup) p.pedalGroup.rotation.x += spin;
      const pedalOsc = isScooter ? 0 : Math.sin(p.walkPhase) * 0.22;
      p.legL.rotation.x = lerpTo(p.legL.rotation.x, -0.58 + pedalOsc);
      p.legR.rotation.x = lerpTo(p.legR.rotation.x, -0.58 - pedalOsc);
      p.kneeL.rotation.x = lerpTo(p.kneeL.rotation.x, 0.88 - pedalOsc * 1.1);
      p.kneeR.rotation.x = lerpTo(p.kneeR.rotation.x, 0.88 + pedalOsc * 1.1);
      p.armL.rotation.x = lerpTo(p.armL.rotation.x, -0.68);
      p.armR.rotation.x = lerpTo(p.armR.rotation.x, -0.68);
      p.elbowL.rotation.x = lerpTo(p.elbowL.rotation.x, -0.25);
      p.elbowR.rotation.x = lerpTo(p.elbowR.rotation.x, -0.25);
      p.headGroup.rotation.y = lerpTo(p.headGroup.rotation.y, nearStall ? -0.35 * p.dir : 0);
      p.bodyRoot.position.y = p.baseSeatY + (isScooter ? Math.sin(t * 28) * 0.0025 : 0);
    } else {
      const sw = Math.sin(p.walkPhase) * 0.48;
      p.group.position.y = p.baseY + Math.abs(Math.sin(p.walkPhase)) * 0.028;
      p.legL.rotation.x = sw;
      p.legR.rotation.x = -sw;
      p.kneeL.rotation.x = Math.max(0, Math.sin(p.walkPhase + 0.6)) * 0.55;
      p.kneeR.rotation.x = Math.max(0, -Math.sin(p.walkPhase + 0.6)) * 0.55;
      p.armL.rotation.x = -sw * 0.72;
      p.elbowL.rotation.x = -0.22;
      if (p.waveTimer > 0) {
        p.armR.rotation.x = lerpTo(p.armR.rotation.x, -1.1 + Math.sin(t * 10) * 0.16);
        p.armR.rotation.z = lerpTo(p.armR.rotation.z, -0.25);
        p.elbowR.rotation.x = lerpTo(p.elbowR.rotation.x, -0.75);
      } else {
        p.armR.rotation.x = lerpTo(p.armR.rotation.x, sw * 0.72);
        p.armR.rotation.z = lerpTo(p.armR.rotation.z, -0.05);
        p.elbowR.rotation.x = lerpTo(p.elbowR.rotation.x, -0.22);
      }
      p.headGroup.rotation.y = lerpTo(p.headGroup.rotation.y, nearStall ? -0.62 * p.dir : Math.sin(t * 0.7) * 0.1);
    }

    return Math.abs(p.group.position.x) > 22.5;
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    const playerMoving = this.updatePlayer(dt);
    const wantFov =
      this.phase === 'title' || this.viewMode === 'counter'
        ? this.counterFov
        : this.viewMode === 'first'
          ? this.compactView
            ? 62
            : 70
          : this.compactView
            ? 52
            : 58;
    if (Math.abs(this.camera.fov - wantFov) > 0.01) {
      this.camera.fov = wantFov;
      this.camera.updateProjectionMatrix();
    }

    // Smooth camera choreography: hero wide diorama on title -> counter / first-person / third-person!
    if (this.phase === 'title') {
      const a = Math.sin(this.elapsed * 0.22) * 0.26;
      const targetPos = new THREE.Vector3(
        Math.sin(a) * 4.5,
        2.02 + Math.sin(this.elapsed * 0.35) * 0.06,
        4.35 + Math.cos(a) * 0.35,
      );
      this.camera.position.lerp(targetPos, Math.min(1, dt * 3));
      this.camera.lookAt(0, 1.34, -0.35);
    } else if (this.viewMode === 'first') {
      this.camera.position.set(
        this.vendorPos.x,
        1.52 + (playerMoving ? Math.abs(Math.sin(this.vendorWalkPhase)) * 0.025 : 0),
        this.vendorPos.z,
      );
      this.camera.rotation.set(this.fpPitch, this.vendorYaw, 0, 'YXZ');
    } else if (this.viewMode === 'third') {
      const f = new THREE.Vector3(-Math.sin(this.vendorYaw), 0, -Math.cos(this.vendorYaw));
      const r = new THREE.Vector3(Math.cos(this.vendorYaw), 0, -Math.sin(this.vendorYaw));
      let dist = 2.55;
      let target = this.vendorPos.clone().addScaledVector(f, -dist).addScaledVector(r, 0.45);
      while (dist > 0.9 && this.isBlocked(target.x, target.z, 0.18)) {
        dist -= 0.25;
        target = this.vendorPos.clone().addScaledVector(f, -dist).addScaledVector(r, 0.35);
      }
      target.y = 2.08 + this.tpPitch;
      this.camera.position.lerp(target, Math.min(1, dt * 8));
      const look = this.vendorPos.clone().addScaledVector(f, 1.35).addScaledVector(r, 0.2);
      look.y = 1.08;
      this.camera.lookAt(look);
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
    this.corgi.update(dt, this.elapsed, this.phase === 'playing');

    if (this.phase === 'playing') {
      const worldDt = this.cashDrawerOpen ? 0 : dt;
      if (this.mode === 'shift') {
        this.dayTimer += worldDt;
        if (this.dayTimer >= DAY_DURATION_SEC) {
          this.endDayShift();
        }
      }

      // Spawn customers at a cozy steady rhythm (paused while checking cash/QR)
      this.spawnTimer -= worldDt;
      const activeCustomers = this.customers.filter(
        (c) =>
          c.state === 'walking_in' ||
          c.state === 'waiting' ||
          c.state === 'paying' ||
          c.state === 'happy' ||
          c.state === 'angry',
      ).length;
      const maxSlots = this.mode === 'free' ? 2 : Math.min(3, this.day === 1 ? 2 : 3);
      if (this.spawnTimer <= 0 && activeCustomers < maxSlots) {
        this.spawnCustomer();
        this.spawnTimer = this.mode === 'free' ? 6 : Math.max(5.5, 11.5 - this.day * 1.1);
      }

      // Update grills & pause heat while counting change / checking bank transfer!
      let maxHeatAudio = 0;
      let anyBoost = false;
      for (const g of this.grills) {
        if (!g.unlocked) continue;
        if (g.fanBoost > 0) g.fanBoost = Math.max(0, g.fanBoost - worldDt);
        g.update(worldDt, this.elapsed, !this.cashDrawerOpen && g.fanBoost > 0, this.upgrades.turboFan);
        if (g.hasPaper && !this.cashDrawerOpen) {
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

    // Update customers (walking, expressive waiting actions, multi-line dialogue, eating/leaving!)
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      if (this.updateCustomer(c, dt)) {
        this.scene.remove(c.group);
        this.customers.splice(i, 1);
      }
    }

    // Spawn & update ambient street passersby strolling/riding past the neighborhood
    this.passerbyTimer -= dt;
    if (this.passerbyTimer <= 0 && this.passersby.length < 4) {
      this.spawnPasserby();
      this.passerbyTimer = 4.2 + Math.random() * 4.5;
    }
    for (let i = this.passersby.length - 1; i >= 0; i--) {
      const p = this.passersby[i];
      if (this.updatePasserby(p, dt)) {
        this.scene.remove(p.group);
        this.passersby.splice(i, 1);
      }
    }

    // Update flying craft paper bags (lands right in customer's hand!)
    for (let i = this.flyingBags.length - 1; i >= 0; i--) {
      const b = this.flyingBags[i];
      b.t += dt * 2.2;
      if (b.t >= 1) {
        const cust = this.customers.find((cu) => cu.id === b.customerId);
        if (cust && !cust.angryLeave) {
          if (cust.bagInVehicle) cust.bagInVehicle.visible = true;
          else cust.heldBag.visible = true;
        }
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
        anchor.y += c.state === 'eating_seated' ? 1.42 : 1.76;
        const matched: Partial<Record<IngredientId, boolean>> = {};
        if (activeGrill?.hasPaper) {
          c.required.forEach((id) => {
            const need = this.getRequiredIngredientCount(c, id);
            matched[id] = (activeGrill.paper.counts[id] || 0) >= need;
          });
        }
        return {
          id: c.id,
          name: c.name,
          required: c.required,
          requiredCounts: { ...c.requiredCounts },
          matched,
          patience: c.maxPatience > 0 ? c.patience / c.maxPatience : 1,
          maxPatience: c.maxPatience,
          state: c.state,
          paymentKind: c.paymentKind,
          reactionText: c.reactionText,
          speechLine: c.speechLine,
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
      viewMode: this.viewMode,
      dogHungry: this.corgi.isHungry(),
      cashDrawerOpen: this.cashDrawerOpen,
      pendingPayments: this.pendingPayments.map((p) => ({ ...p })),
      activePaymentIndex: this.activePaymentIndex,
      changeTray: [...this.changeTray],
      cashEarnedToday: this.cashEarnedToday,
      qrEarnedToday: this.qrEarnedToday,
      grills,
      orders,
      upgrades: { ...this.upgrades },
      unlockedIngredients: getUnlockedIngredients(this.day, this.mode === 'free'),
      lastSummary: this.lastSummary,
      statusTip: this.statusTip,
    });
  }
}
