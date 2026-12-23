export type GameMode = 'shift' | 'free';

export type ViewMode = 'counter' | 'first' | 'third';

export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'dayEnd';

export type IngredientId =
  | 'egg'
  | 'scallion'
  | 'sausage'
  | 'shrimp'
  | 'cheese'
  | 'floss'
  | 'chili'
  | 'mayo';

export type IngredientCategory = 'base' | 'topping' | 'sauce';

export type ActiveTool =
  | 'none'
  | 'paper'
  | IngredientId
  | 'tongs';

export interface IngredientDef {
  id: IngredientId;
  name: string;
  shortName: string;
  category: IngredientCategory;
  color: string;
  accentColor: string;
  unlockDay: number;
  priceBonus: number;
  hotkey: string;
  hint: string;
  minCount: number; // pieces/strokes needed to satisfy order cleanly
}

export type UpgradeId =
  | 'doubleGrill'
  | 'lanterns'
  | 'flowers'
  | 'turboFan'
  | 'premiumSauce';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  cost: number;
  benefitTag: string;
}

export interface UpgradeState {
  doubleGrill: boolean;
  lanterns: boolean;
  flowers: boolean;
  turboFan: boolean;
  premiumSauce: boolean;
}

export interface GrillSlotSnapshot {
  index: number;
  unlocked: boolean;
  hasPaper: boolean;
  cookProgress: number; // 0 = raw, 0.65-0.90 = golden sweet spot, >= 1.0 = burnt
  eggSpread: number; // 0..1 how well the egg has been spread
  evenness: number; // 0..1 from rotating
  status: 'empty' | 'raw' | 'cooking' | 'golden' | 'burning' | 'burnt' | 'folding';
  counts: Record<IngredientId, number>;
  screenPos: { x: number; y: number; visible: boolean };
}

export interface CustomerOrderSnapshot {
  id: number;
  name: string;
  required: IngredientId[];
  matched: Partial<Record<IngredientId, boolean>>;
  patience: number; // 0..1
  maxPatience: number;
  state: 'walking_in' | 'waiting' | 'happy' | 'angry' | 'leaving';
  reactionText: string;
  speechLine: string;
  price: number;
  isVip: boolean;
  screenPos: { x: number; y: number; visible: boolean };
  bubbleScale: number;
}

export interface FloatingTextEvent {
  id: number;
  text: string;
  subText?: string;
  color: string;
  x: number;
  y: number;
}

export interface DaySummary {
  day: number;
  served: number;
  missed: number;
  perfectCount: number;
  revenue: number;
  tips: number;
  totalCoins: number;
  stars: number; // 1..3
  bestCombo: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  day: number;
  dayProgress: number; // 0..1 (17:30 -> 21:30)
  timeLabel: string;
  coins: number;
  dayRevenue: number;
  servedCount: number;
  missedCount: number;
  combo: number;
  rating: number; // 1..5
  activeTool: ActiveTool;
  fanActive: boolean;
  fanBoostRemaining: number;
  selectedGrill: number;
  muted: boolean;
  musicMuted: boolean;
  nowPlaying: string;
  currentTrack: number;
  viewMode: ViewMode;
  dogHungry: boolean;
  grills: GrillSlotSnapshot[];
  orders: CustomerOrderSnapshot[];
  upgrades: UpgradeState;
  unlockedIngredients: IngredientId[];
  lastSummary: DaySummary | null;
  statusTip: string;
}
