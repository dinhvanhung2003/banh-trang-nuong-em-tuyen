import type { IngredientDef, IngredientId, UpgradeDef } from './types';

export const INGREDIENTS: IngredientDef[] = [
  {
    id: 'egg',
    name: 'Trứng gà',
    shortName: 'Trứng',
    category: 'base',
    color: '#ffcf48',
    accentColor: '#f59e0b',
    unlockDay: 1,
    priceBonus: 5000,
    hotkey: '1',
    hint: 'Đập trứng & khuấy đều',
    minCount: 1,
  },
  {
    id: 'scallion',
    name: 'Mỡ hành',
    shortName: 'Hành',
    category: 'topping',
    color: '#52c445',
    accentColor: '#2d8a2e',
    unlockDay: 1,
    priceBonus: 3000,
    hotkey: '2',
    hint: 'Rắc hành xanh thơm',
    minCount: 3,
  },
  {
    id: 'sausage',
    name: 'Xúc xích',
    shortName: 'Xúc xích',
    category: 'topping',
    color: '#d9534f',
    accentColor: '#f2b8a2',
    unlockDay: 1,
    priceBonus: 6000,
    hotkey: '3',
    hint: 'Rắc lát xúc xích',
    minCount: 3,
  },
  {
    id: 'shrimp',
    name: 'Tép khô',
    shortName: 'Tép khô',
    category: 'topping',
    color: '#f2785c',
    accentColor: '#ffd1bd',
    unlockDay: 2,
    priceBonus: 6000,
    hotkey: '4',
    hint: 'Rắc tép khô rang',
    minCount: 3,
  },
  {
    id: 'cheese',
    name: 'Phô mai',
    shortName: 'Phô mai',
    category: 'topping',
    color: '#ffe27a',
    accentColor: '#f5b82e',
    unlockDay: 2,
    priceBonus: 8000,
    hotkey: '5',
    hint: 'Rắc phô mai tan chảy',
    minCount: 3,
  },
  {
    id: 'floss',
    name: 'Chà bông',
    shortName: 'Chà bông',
    category: 'topping',
    color: '#d89b52',
    accentColor: '#f3d19c',
    unlockDay: 3,
    priceBonus: 7000,
    hotkey: '6',
    hint: 'Phủ ruốc heo bông xốp',
    minCount: 3,
  },
  {
    id: 'chili',
    name: 'Tương ớt',
    shortName: 'Tương ớt',
    category: 'sauce',
    color: '#e03131',
    accentColor: '#ff6b6b',
    unlockDay: 1,
    priceBonus: 2000,
    hotkey: '7',
    hint: 'Xịt tương ớt cay',
    minCount: 2,
  },
  {
    id: 'mayo',
    name: 'Mayonnaise',
    shortName: 'Mayo',
    category: 'sauce',
    color: '#fff6da',
    accentColor: '#f2d99b',
    unlockDay: 1,
    priceBonus: 2000,
    hotkey: '8',
    hint: 'Xịt sốt béo ngậy',
    minCount: 2,
  },
];

export const INGREDIENT_MAP: Record<IngredientId, IngredientDef> = Object.fromEntries(
  INGREDIENTS.map((i) => [i.id, i]),
) as Record<IngredientId, IngredientDef>;

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'doubleGrill',
    name: 'Bếp đôi than hồng',
    desc: 'Mở thêm vỉ nướng thứ 2 ngay trên xe để nướng song song 2 bánh lúc đông khách.',
    cost: 120000,
    benefitTag: '+1 Vỉ nướng',
  },
  {
    id: 'lanterns',
    name: 'Đèn lồng Hội An',
    desc: 'Treo thêm dãy đèn lồng lụa nhiều màu lung linh quanh mái bạt, khách thích chụp ảnh check-in!',
    cost: 80000,
    benefitTag: '+25% Tiền boa',
  },
  {
    id: 'flowers',
    name: 'Cẩm tú cầu Đà Lạt',
    desc: 'Đặt thêm chậu cẩm tú cầu xanh tím & dương xỉ tươi mát giúp khách chờ vui vẻ hơn.',
    cost: 65000,
    benefitTag: '+25% Kiên nhẫn',
  },
  {
    id: 'turboFan',
    name: 'Quạt nan thêu hoa',
    desc: 'Quạt than cực mạnh giúp than hồng rực lâu hơn và nướng bánh giòn nhanh gấp rưỡi.',
    cost: 90000,
    benefitTag: 'Nướng nhanh hơn',
  },
  {
    id: 'premiumSauce',
    name: 'Sốt nhà làm đặc biệt',
    desc: 'Nâng cấp tương ớt rim Đà Lạt & phô mai béo ngậy, mỗi chiếc bánh bán được giá cao hơn.',
    cost: 140000,
    benefitTag: '+8.000đ / bánh',
  },
];

export const BASE_PRICE = 15000;
export const DAY_DURATION_SEC = 105; // 17:30 -> 21:30 cozy evening shift

export const CUSTOMER_NAMES = [
  'Bạn Linh',
  'Anh Minh',
  'Chị Thảo',
  'Bé Bo',
  'Bạn Khang',
  'Cô Lan',
  'Chú Hùng',
  'Bạn Vy',
  'Bạn Nhi',
  'Anh Tuấn',
  'Chị Mai',
  'Bé Sóc',
];

export const HAPPY_PHRASES = [
  'Ngon xuất sắc!',
  'Giòn rụm luôn!',
  'Thơm lừng à!',
  'Đỉnh quá cô ơi!',
  'Chuẩn vị Đà Lạt!',
  'Ăn dính quá!',
  'Cho 10 điểm!',
];

export const OK_PHRASES = [
  'Cũng ngon nha!',
  'Cảm ơn nha!',
  'Tạm ổn rồi!',
  'Chúc đắt khách!',
];

export const WRONG_PHRASES = [
  'Ơ thiếu topping rồi...',
  'Hơi khét chút xíu!',
  'Chưa đúng ý lắm...',
];

export const ANGRY_PHRASES = [
  'Chờ lâu quá rồi!',
  'Hẹn hôm khác nha...',
  'Thôi đi về vậy!',
];

export function formatVND(amount: number): string {
  const rounded = Math.round(amount / 1000) * 1000;
  return `${rounded.toLocaleString('vi-VN')}đ`;
}

export function getUnlockedIngredients(day: number, freePlay: boolean): IngredientId[] {
  if (freePlay) return INGREDIENTS.map((i) => i.id);
  return INGREDIENTS.filter((i) => i.unlockDay <= day).map((i) => i.id);
}

// Golden cook zone constants
export const COOK_MIN_SERVE = 0.48;
export const COOK_GOLDEN_START = 0.64;
export const COOK_GOLDEN_END = 0.90;
export const COOK_BURNT = 1.04;
