import type { IngredientDef, IngredientId, UpgradeDef } from './types';

export const MAX_EGGS_PER_PAPER = 5;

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
    hint: 'Đập 1 hoặc nhiều trứng, kéo để tráng đều',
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
    id: 'pork',
    name: 'Thịt băm',
    shortName: 'Thịt băm',
    category: 'topping',
    color: '#a8553a',
    accentColor: '#d98a6c',
    unlockDay: 1,
    priceBonus: 7000,
    hotkey: '4',
    hint: 'Rắc thịt băm xào thơm',
    minCount: 3,
  },
  {
    id: 'beef',
    name: 'Khô bò',
    shortName: 'Khô bò',
    category: 'topping',
    color: '#8c231c',
    accentColor: '#d95a4b',
    unlockDay: 1,
    priceBonus: 8000,
    hotkey: '5',
    hint: 'Rắc khô bò xé sợi cay',
    minCount: 3,
  },
  {
    id: 'corn',
    name: 'Bắp ngọt',
    shortName: 'Bắp ngọt',
    category: 'topping',
    color: '#ffd43b',
    accentColor: '#f59f00',
    unlockDay: 1,
    priceBonus: 5000,
    hotkey: '6',
    hint: 'Rắc hạt bắp Mỹ ngọt bùi',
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
    hotkey: '7',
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
    hotkey: '8',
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
    hotkey: '9',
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
    hotkey: '-',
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
    hotkey: '=',
    hint: 'Xịt sốt béo ngậy',
    minCount: 2,
  },
  {
    id: 'pepper',
    name: 'Tiêu xay',
    shortName: 'Tiêu',
    category: 'sauce',
    color: '#524942',
    accentColor: '#a89f96',
    unlockDay: 1,
    priceBonus: 2000,
    hotkey: '[',
    hint: 'Rắc tiêu đen thơm cay',
    minCount: 2,
  },
  {
    id: 'sate',
    name: 'Sa tế ớt',
    shortName: 'Sa tế',
    category: 'sauce',
    color: '#c93416',
    accentColor: '#ff7b3b',
    unlockDay: 1,
    priceBonus: 3000,
    hotkey: ']',
    hint: 'Quét sa tế ớt sả cay nồng',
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
    name: 'Đèn vàng & Bóng tuýp',
    desc: 'Thắp thêm dây đèn vàng ấm trước mái tôn quán, khách ngồi vỉa hè check-in tới bến!',
    cost: 80000,
    benefitTag: '+25% Tiền boa',
  },
  {
    id: 'flowers',
    name: 'Cúc vạn thọ đầu hẻm',
    desc: 'Đặt mấy chậu cúc vạn thọ & cây xanh bên hiên cho mát mắt, khách chờ không hề quạu.',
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
  'Bé Bo',
  'Bé Sóc',
  'Bé Na',
  'Bạn Linh',
  'Bạn Khang',
  'Bạn Vy',
  'Bạn Nhi',
  'Em My',
  'Bạn Huy',
  'Anh Minh',
  'Chị Thảo',
  'Anh Tuấn',
  'Chị Mai',
  'Anh Tài (Shipper)',
  'Chị Hương',
  'Cô Lan',
  'Chú Hùng',
  'Ông Tư',
  'Bà Bảy',
  'Bác Năm',
];

export const ARRIVING_GREETINGS = [
  'Em Tuyền ơi cho một cái giòn rụm nha!',
  'Chào em, nay quán đông vui quá ha!',
  'Đi ngang thấy thơm nức mũi luôn á!',
  'Cho anh một phần chuẩn vị quán hẻm nhé!',
  'Nay có Cậu Vàng giữ xe giùm nữa hả em?',
  'Mới ghé Phở Anh Hai xong qua tráng miệng nè!',
  'Em ơi làm giúp phần nóng hổi nha!',
  'Nghe đồn bánh tráng em Tuyền đỉnh nhất xóm!',
];

export const RIDER_ARRIVING_GREETINGS = [
  'Tấp xe vô lề cho một cái mang đi em ơi!',
  'Đang chạy ngoài đường nghe thơm quá quay xe mua liền!',
  'Đạp xe hóng gió chiều ghé làm cái bánh tráng nha em!',
  'Gói kỹ giùm để treo xe chạy về kẻo nguội nha em Tuyền!',
  'Cho đặt phần ăn vặt rồi chạy tiếp cuốc hàng nè!',
];

export const WAITING_CHATTER = [
  'Trứng tráng đều nhìn đã con mắt ghê...',
  'Mùi bơ hành bay thơm cả con phố luôn!',
  'Cậu Vàng mông tròn dễ thương xỉu á!',
  'Từ từ nướng cho giòn nha em, anh không vội!',
  'Chiều hóng gió ngồi ăn bánh tráng là nhất!',
  'Lần nào đi làm về cũng phải ghé làm một cái.',
  'Rắc thêm miếng topping nhìn hấp dẫn quá trời!',
  'Tương ớt rim nhà làm thơm lừng luôn ha em?',
  'Gió chiều mát rượi, đứng đây ngửi mùi thôi đã đói!',
  'Đợi xíu ăn nóng giòn mới đã cái nư!',
];

export const GOLDEN_CHATTER = [
  'Ôi vàng giòn rụm rồi kìa em Tuyền ơi!',
  'Nhìn viền bánh cong giòn thấy thèm quá trời!',
  'Chín vàng đều tăm tắp luôn, giao luôn đi em!',
  'Thơm phức rồi đó em ơi, gấp lại thôi!',
];

export const BURNING_CHATTER = [
  'Ê khoan em ơi! Hình như hơi khét rồi kìa!',
  'Ui khói lên kìa, coi chừng cháy bánh đó!',
  'Quá lửa xíu rồi em Tuyền ơi, lẹ tay!',
  'Thấy hơi đen mép rồi đó nha!',
];

export const DOG_CHATTER = [
  'Cậu Vàng ơi, lại đây chú nựng cái coi!',
  'Cậu Vàng ngoan ghê ta, đứng canh quán giỏi dữ!',
  'Ủa Cậu Vàng nhìn gì đó, đói bụng hả cưng?',
  'Nhìn Cậu Vàng vẫy đuôi cưng muốn xỉu!',
];

export const PHOTO_CHATTER = [
  'Quán hẻm dễ thương xỉu, chụp tấm up Story liền!',
  'Đợi xíu cho chụp pô hình xe bánh tráng em Tuyền nha!',
  'Ké một tấm check-in với Cậu Vàng luôn nè!',
];

export const AROMA_CHATTER = [
  'Hít hà... mùi trứng hành nướng thơm nức cả ngõ!',
  'Trời ơi khói lên thơm quá chịu hết nổi rồi!',
  'Mùi bơ hành xèo xèo trên bếp than nghe đã quá!',
];

export const PHONE_CHATTER = [
  'Để lướt tin nhắn bạn xíu nha, xong cứ kêu anh!',
  'Đang rủ thêm đứa bạn tấp vô ăn chung nè!',
  'Check lịch xíu rồi nhận bánh nóng hổi là vừa đẹp!',
];

export const FAN_CHATTER = [
  'Chiều nay hơi oi, đứng cạnh bếp than ấm sực luôn ha!',
  'Quạt tay xíu cho mát mẻ rồi ăn bánh tráng nóng!',
  'Trời chiều Sài Gòn đứng hóng gió xíu là mát ngay!',
];

export const EATING_CHATTER = [
  'Ngồi vỉa hè ăn bánh tráng nóng giòn đúng bài luôn!',
  'Trứng béo với hành phi thơm nức, ngon bá cháy!',
  'Gió chiều mát rượi, nhâm nhi bánh tráng chill hết nấc!',
  'Cậu Vàng đừng nhìn chú ăn thèm nha cưng!',
  'Chút nữa ăn xong làm thêm cái nữa mang về mới được!',
];

export const MID_PATIENCE_CHATTER = [
  'Sắp xong chưa em ơi, bụng đánh trống rồi nè!',
  'Nhanh nhẹ giùm xíu nha em, bạn đang chờ ngoài ngõ!',
  'Hơi đói rồi á em Tuyền ơi...',
  'Cho mình sớm xíu nhé, thơm quá chịu hết nổi!',
  'Xíu nữa kịp không em ơi?',
];

export const LOW_PATIENCE_CHATTER = [
  'Trời ơi lâu quá rồi em Tuyền ơi!!',
  'Chờ muốn rụng hai chân luôn rồi nè!',
  'Nhanh giùm đi bạn ơi, sắp trễ giờ rồi!!',
  'Đứng nãy giờ đói hoa cả mắt rồi á!',
  'Gấp lẹ giúp cái em ơi!',
];

export const HAPPY_PHRASES = [
  'Ngon bá cháy!',
  'Giòn rụm luôn á!',
  'Hết nước chấm!',
  'Đỉnh quá em Tuyền ơi!',
  'Chuẩn vị quán hẻm!',
  'Cậu Vàng dễ thương xỉu!',
  'Cho 10 điểm không nói nhiều!',
  'Quá đã cái nư luôn!',
  'Mai rủ cả xóm sang ủng hộ tiếp!',
];

export const OK_PHRASES = [
  'Cũng ngon nha!',
  'Ăn tạm ổn áp rồi!',
  'Cảm ơn quán nhé!',
  'Chúc buôn may bán đắt!',
  'Okila, ăn nóng cho giòn!',
  'Nhìn cũng hấp dẫn phết!',
];

export const WRONG_PHRASES = [
  'Ủa thiếu topping rồi...',
  'Khoan... không giống order lắm!',
  'Hình như quên bỏ món này hả em?',
  'Chưa đúng ý lắm nhưng thôi tạm ăn...',
];

export const BURNT_PHRASES = [
  'Hơi khét nhẹ nha bạn!',
  'Ôi cháy đen mép luôn rồi trời...',
  'Đắng nghét luôn em Tuyền ơi!',
  'Bị quá lửa rồi, lần sau để ý nha!',
];

export const ANGRY_PHRASES = [
  'Chờ lâu quá rồi!',
  'Đợi mỏi cổ luôn á, thôi bái bai!',
  'Chậm quá trời, qua ăn Phở Anh Hai đây!',
  'Quên tui luôn hả trời? Đi về nha!',
  'Thôi hẹn hôm khác vậy!',
];

export function pickRandomLine(list: string[], avoid?: string): string {
  if (list.length <= 1) return list[0] ?? '';
  const pool = avoid ? list.filter((s) => s !== avoid) : list;
  const src = pool.length > 0 ? pool : list;
  return src[Math.floor(Math.random() * src.length)];
}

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

export interface BanknoteSpec {
  value: number;
  label: string;
  bg: string;
  accent: string;
  fg: string;
}

export const BANKNOTES: BanknoteSpec[] = [
  { value: 200000, label: '200k', bg: '#d97757', accent: '#9e2b25', fg: '#fff8f0' },
  { value: 100000, label: '100k', bg: '#4b9b6a', accent: '#235e3a', fg: '#f4fff6' },
  { value: 50000, label: '50k', bg: '#c8738e', accent: '#83324d', fg: '#fff0f6' },
  { value: 20000, label: '20k', bg: '#3e8ed0', accent: '#1d4f7a', fg: '#f0f8ff' },
  { value: 10000, label: '10k', bg: '#c5a147', accent: '#755a16', fg: '#fff9e6' },
  { value: 5000, label: '5k', bg: '#5a7ea6', accent: '#2d4663', fg: '#f1f5f9' },
  { value: 2000, label: '2k', bg: '#8a857e', accent: '#4f4a45', fg: '#fafaf9' },
  { value: 1000, label: '1k', bg: '#a38970', accent: '#5c4734', fg: '#fef3c7' },
];

export const BANK_NAMES = ['MB Bank', 'Vietcombank', 'Techcombank', 'MoMo', 'BIDV', 'ACB'];

export const TRANSFER_GOOD_NOTES = [
  'Tra tien banh trang Em Tuyen',
  'Ung ho quan hem ngon ba chay',
  'Banh trang nuong them xiu bo',
  'Chuyen khoan khong tien mat nha em',
  'Cam on Em Tuyen nha',
];

export const TRANSFER_FUNNY_NOTES = [
  'Tra tien no hom qua',
  'Gop tien mua xuong cho Cau Vang',
  'An banh trang quen mang vi hihi',
  'Chuyen khoan cho Anh Hai Pho',
];

export const CHANGE_OK_PHRASES = [
  'Đủ tiền thối rồi, cảm ơn em!',
  'Tính nhanh quá ha, chuẩn không cần chỉnh!',
  'Nhận đủ tiền thối nha, chúc em đắt hàng!',
];

export const CHANGE_SHORT_PHRASES = [
  'Ủa sao thiếu tiền thối vậy em?',
  'Đếm kỹ lại giùm đi em ơi, thiếu rồi!',
  'Khoan... hình như đưa thiếu tiền thối nha!',
];

export const CHANGE_OVER_PHRASES = [
  'Ủa em thối dư rồi nè, lời quá ta!',
  'Nay em Tuyền hào phóng thối dư luôn!',
  'Hơi dư rồi á nha, cảm ơn em nhiều!',
];
