import {
  REALMS, REALM_MAP, REALM_ORDER, REALM_UNLOCK_LEVEL, HABITAT_TEXT_BY_REALM, REALM_TIPS, FOREST_TERRAIN, SEA_TERRAIN,
  REALM_PLANTS, REALM_BUILDINGS,
} from './realmdata.js';

// Static game data: bottles, plants, buildings, tips.
// Every text has { zh, en } so it can follow the language switch.

export const GRID = 10;               // the city is a GRID x GRID board of 1x1x1 cubes
export const ML_PER_COIN = 100;       // every 100 ml = 1 water coin
export const DRINK_FACTOR = 0.5;      // beverages (not water) count half
export const DEFAULT_GOAL = 2000;     // default daily goal in ml
export const SPROUT_EVERY_ML = 500;   // a new natural sprout every 500 ml (effective)
export const LEAF_EVERY_ML = 100;     // one more leaf every 100 ml (effective)
export const PERFECT_MIN = 0.9;       // perfect range = 90% .. 150% of the goal
export const PERFECT_MAX = 1.5;
export const DIE_AFTER_DRY_DAYS = 3;  // three full days without drinking -> plant dies
export const SEED_PRICE = 6;

// Terrain of a new town. G = grass, W = water, S = sand.
// The town starts as a tiny 2x3 plot (x 4-5, z 3-5) holding one small spring at (5,4);
// as you drink, the land expands and reveals the river, the oasis and the desert.
export const TERRAIN = [
  'GGGGGGGGGG',
  'GWGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGWWWGG',
  'GGGGGGGWGG',
  'GGGGGGGWWG',
  'SSSGGGGGWG',
  'SWSSGGGGWG',
  'SSSSGGGGWG',
];

// Map used by towns created before land expansion existed (they keep their full 10x10 land).
export const LEGACY_TERRAIN = [
  'GGGGGGWGGG',
  'GGGGGGWGGG',
  'GGGGGWWGGG',
  'GGGGGWGGGG',
  'GGGGGWGGGG',
  'GGGGWWGGGG',
  'GGGGWGGGSS',
  'GGGGWGGSSS',
  'GGGWWGGSSS',
  'GGGWGGGSSS',
];

// Land expansion. rect = [x0, z0, x1, z1] (inclusive) of open land; need = lifetime effective ml.
// Each step adds one row or column, growing outward from the starting 2x3 plot.
export const LAND_LEVELS = [
  { rect: [4, 3, 5, 5], need: 0 },      // 2x3 start, one small spring
  { rect: [3, 3, 5, 5], need: 1000 },   // 3x3
  { rect: [3, 3, 5, 6], need: 2500 },   // 3x4
  { rect: [3, 3, 6, 6], need: 4500 },   // 4x4 - the river appears
  { rect: [3, 2, 6, 6], need: 7000 },   // 4x5
  { rect: [2, 2, 6, 6], need: 10000 },  // 5x5
  { rect: [2, 2, 6, 7], need: 14000 },  // 5x6
  { rect: [2, 2, 7, 7], need: 18000 },  // 6x6
  { rect: [2, 1, 7, 7], need: 23000 },  // 6x7
  { rect: [1, 1, 7, 7], need: 28000 },  // 7x7 - a little pool
  { rect: [1, 1, 7, 8], need: 34000 },  // 7x8 - the oasis
  { rect: [1, 1, 8, 8], need: 40000 },  // 8x8
  { rect: [1, 0, 8, 8], need: 47000 },  // 8x9
  { rect: [0, 0, 8, 8], need: 54000 },  // 9x9
  { rect: [0, 0, 8, 9], need: 62000 },  // 9x10
  { rect: [0, 0, 9, 9], need: 70000 },  // 10x10 - the whole island
];

export const BOTTLE_ICONS = ['flask', 'sport', 'jug', 'cup', 'thermos'];

export const BOTTLE_PRESETS = [
  { key: 'small', name: { zh: '小水壺', en: 'Small Bottle' }, capacity: 500, icon: 'flask', color: '#7cc8ff' },
  { key: 'medium', name: { zh: '中水壺', en: 'Medium Bottle' }, capacity: 700, icon: 'sport', color: '#7be0b0' },
  { key: 'large', name: { zh: '大水壺', en: 'Large Bottle' }, capacity: 1000, icon: 'jug', color: '#ffb36b' },
];

export const BOTTLE_COLORS = ['#7cc8ff', '#7be0b0', '#ffb36b', '#ff8fb1', '#b59cff', '#ffd75e'];

// Hydration tiers (based on the effective intake of the last 24 hours vs. goal)
export const TIERS = {
  dry: { min: 0, emoji: '🌵', name: { zh: '乾燥', en: 'Dry' } },
  low: { min: 0.4, emoji: '🌱', name: { zh: '微濕', en: 'Damp' } },
  good: { min: 0.8, emoji: '🌿', name: { zh: '滋潤', en: 'Moist' } },
  lush: { min: 1.2, emoji: '🌊', name: { zh: '豐沛', en: 'Lush' } },
};
export const TIER_ORDER = ['dry', 'low', 'good', 'lush'];

// Habitat tokens a spot can have:
//   water  - river or pond         pond  - pond only (still water)
//   shore  - grass next to water   grass - any grass
//   dry    - sand or grass away from water
//   sand   - sand only             oasis - sand next to water
//   wall   - the wall of a building
export const HABITAT_TEXT = {
  water: { zh: '水中（河流或池塘）', en: 'In water (river or pond)' },
  pond: { zh: '靜水（只有池塘）', en: 'Still water (pond only)' },
  shore: { zh: '水邊濕潤的草地', en: 'Moist grass by the water' },
  grass: { zh: '草地', en: 'Grassland' },
  dry: { zh: '遠離水邊的乾燥土地', en: 'Dry land away from water' },
  sand: { zh: '沙地', en: 'Sand' },
  oasis: { zh: '水邊的沙地（綠洲）', en: 'Sand by the water (oasis)' },
  wall: { zh: '建築物的牆面', en: 'Building walls' },
};

// Plants. size = footprint (1 or 2). kind 'wall' = flat texture on a wall.
// tiers = hydration tiers under which it can sprout naturally.
// requires = a building that must exist in the city for it to sprout.
const TOWN_PLANTS = [
  // --- water ---
  { id: 'duckweed', habitat: ['water'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '浮萍', en: 'Duckweed' },
    desc: { zh: '漂浮在水面的小圓葉，是許多小魚的遮陽傘。', en: 'Tiny floating leaves that shade the little fish.' } },
  { id: 'waterlily', habitat: ['water'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '睡蓮', en: 'Water Lily' },
    desc: { zh: '葉子平貼水面，喝水完美的日子會開出粉紅色的花。', en: 'Flat pads on the water; blooms pink on perfect days.' } },
  { id: 'lotus', habitat: ['pond'], tiers: ['lush'], size: 1, bloom: true, fruit: true,
    name: { zh: '荷花', en: 'Lotus' },
    desc: { zh: '只喜歡平靜的池塘，水分非常充足時才會出現，最後會結出蓮蓬。', en: 'Loves still ponds only. Appears when you are very hydrated and later grows seed pods.' } },
  // --- shore ---
  { id: 'fern', habitat: ['shore'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '螢光蕨', en: 'Glow Fern' },
    desc: { zh: '恐龍時代就存在的古老蕨類，捲曲的葉尖在潮濕的水邊發出幽幽藍光。', en: 'An ancient fern whose curled tips glow softly on damp, shady banks.' } },
  { id: 'reed', habitat: ['shore'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '香蒲', en: 'Cattail' },
    desc: { zh: '長在水岸邊，能幫忙淨化水質，開花時像一根根熱狗。', en: 'Grows on banks and cleans the water. Its flowers look like hot dogs!' } },
  { id: 'iris', habitat: ['shore'], tiers: ['lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '捕蠅草', en: 'Venus Flytrap' },
    desc: { zh: '沼澤邊的一圈小陷阱，開花時張開血紅的夾子和尖刺，需要非常充足的水分。', en: 'A ring of bog traps that gape blood-red and bristling when it blooms. Needs plenty of water.' } },
  { id: 'mushroom', habitat: ['shore'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '螢光蘑菇', en: 'Glowcap Mushroom' },
    desc: { zh: '潮濕的土地上冒出紫色和青色的蘑菇，菌褶和斑點會在夜裡發光。', en: 'Violet and teal caps pop up on damp ground; their gills and freckles glow at night.' } },
  { id: 'willow', habitat: ['shore'], tiers: ['lush'], size: 2, bloom: false, fruit: false,
    name: { zh: '幽魂垂柳', en: 'Ghost Willow' },
    desc: { zh: '2×2 的黑暗大樹，泛著微光的枝條垂到水邊，樹幹上有一雙眼睛。只在水分豐沛時出現。', en: 'A 2×2 dark giant with faintly glowing strands drooping to the water and eyes in its bark. Appears only when lush.' } },
  // --- grass ---
  { id: 'clover', habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '幸運草', en: 'Clover' },
    desc: { zh: '綠油油的三葉草，聽說找到四葉的會有好運。', en: 'Fresh three-leaf clover. Find a four-leaf one for luck!' } },
  { id: 'dandelion', habitat: ['grass'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: true,
    name: { zh: '幽光蒲公英', en: 'Wisp Dandelion' },
    desc: { zh: '很堅強，喝水少也能長，最後會變成一顆顆發光的鬼火毛球。', en: 'Tough even when you drink little; turns into a puffball of glowing wisps.' } },
  { id: 'pine', habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: true,
    name: { zh: '暗影松', en: 'Shadow Pine' },
    desc: { zh: '樹幹扭曲、針葉墨綠的松樹，最後會結出發紫光的松果。', en: 'A twisted pine with ink-green needles that eventually bears violet-glowing cones.' } },
  { id: 'berry', habitat: ['grass'], tiers: ['good'], size: 1, bloom: true, fruit: true,
    name: { zh: '暗影莓叢', en: 'Shadowberry Bush' },
    desc: { zh: '深藍色的灌木，完美喝水的日子會結出發光的莓果。', en: 'A midnight-blue bush that grows glowing berries on perfect days.' } },
  { id: 'tulip', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false, requires: 'greenhouse',
    name: { zh: '食人花', en: 'Man-eating Flower' },
    desc: { zh: '需要溫室培育的怪異球根。花苞緊閉時很安靜，開花時會張開長滿尖牙的大嘴。', en: 'Strange bulbs raised in a greenhouse. Quiet while the pods are shut; in bloom they gape with fangs.' } },
  { id: 'sunflower', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: true, requires: 'windmill',
    name: { zh: '向日葵', en: 'Sunflower' },
    desc: { zh: '風車旁的農田最適合向日葵，花謝後會結出瓜子。', en: 'Grows near windmill farms and makes seeds after blooming.' } },
  { id: 'apple', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: true, requires: 'beehive',
    name: { zh: '毒蘋果樹', en: 'Poison Apple Tree' },
    desc: { zh: '需要蜜蜂幫忙授粉，開花之後會結出發光的毒蘋果。只能看，不能吃！', en: 'Needs bees to pollinate; glowing poison apples follow the blossoms. Look, don’t eat!' } },
  { id: 'sakura', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false, requires: 'teahouse',
    name: { zh: '夜櫻', en: 'Night Blossom' },
    desc: { zh: '茶屋旁最美的夜景，盛開時枝頭亮起一片粉紫色的光。', en: 'The loveliest night view by a tea house: in bloom its branches light up pink and violet.' } },
  { id: 'oak', habitat: ['grass'], tiers: ['lush'], size: 2, bloom: false, fruit: true,
    name: { zh: '黑暗古樹', en: 'Dark Elder Tree' },
    desc: { zh: '2×2 的古老黑暗樹，樹皮裡睜著一雙琥珀色的眼睛。需要非常多的水，會結出發光的橡實。', en: 'A 2×2 ancient dark tree with amber eyes in its bark. Drinks a lot and drops glowing acorns.' } },
  // --- dry / sand ---
  { id: 'cactus', habitat: ['dry'], tiers: ['dry'], size: 1, bloom: true, fruit: true,
    name: { zh: '仙人掌', en: 'Cactus' },
    desc: { zh: '喝水太少時會長出來。不會長在水邊，因為根會爛掉！', en: 'Appears when you drink too little. Never near water — its roots would rot!' } },
  { id: 'barrel', habitat: ['sand'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: false,
    name: { zh: '仙人球', en: 'Barrel Cactus' },
    desc: { zh: '只住在沙地上的圓滾滾仙人球，會開出黃色的花冠。', en: 'A round cactus that only lives on sand. Wears a yellow flower crown.' } },
  { id: 'aloe', habitat: ['dry'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: false,
    name: { zh: '蘆薈', en: 'Aloe' },
    desc: { zh: '肥厚的葉子能儲存水分，適合乾燥的土地。', en: 'Stores water in its chunky leaves; suits dry land.' } },
  { id: 'succulent', habitat: ['dry'], tiers: ['low'], size: 1, bloom: true, fruit: false,
    name: { zh: '多肉植物', en: 'Succulent' },
    desc: { zh: '像玫瑰一樣的蓮座，很好養。', en: 'A rosette like a little rose — easy to keep.' } },
  { id: 'palm', habitat: ['oasis'], tiers: ['good', 'lush'], size: 1, bloom: false, fruit: true,
    name: { zh: '椰棗樹', en: 'Date Palm' },
    desc: { zh: '沙漠綠洲的代表：一定要長在靠近水的沙地上。', en: 'The oasis tree: it must grow on sand right next to water.' } },
  // --- wall (flat textures, 1x1 or 1x2) ---
  { id: 'ivy', habitat: ['wall'], tiers: ['dry', 'low', 'good'], size: 1, kind: 'wall', bloom: false, fruit: false,
    name: { zh: '荊棘藤', en: 'Thorn Vine' },
    desc: { zh: '長滿尖刺的藤蔓攀上牆壁，替建築穿上一件帶刺的外套。', en: 'A thorny vine that climbs walls and gives buildings a prickly coat.' } },
  { id: 'morningglory', habitat: ['wall'], tiers: ['good'], size: 1, kind: 'wall', bloom: true, fruit: false,
    name: { zh: '月光牽牛', en: 'Moonlight Glory' },
    desc: { zh: '在牆上攀爬，完美喝水的日子會開出發光的紫色喇叭花。', en: 'Climbs walls and opens glowing violet trumpets on perfect days.' } },
  { id: 'grape', habitat: ['wall'], tiers: ['lush'], size: 1, kind: 'wall', bloom: false, fruit: true,
    name: { zh: '葡萄藤', en: 'Grapevine' },
    desc: { zh: '水分豐沛時爬上牆壁，最後掛滿一串串紫色葡萄。', en: 'Climbs walls when you are well hydrated and fills with purple grapes.' } },
];

const FLOATING = new Set(['duckweed', 'waterlily', 'lotus']);
export const PLANTS = [
  ...TOWN_PLANTS.map((p) => ({ realm: 'town', ...(FLOATING.has(p.id) ? { float: true } : {}), ...p })),
  ...REALM_PLANTS,
];
export const PLANT_MAP = Object.fromEntries(PLANTS.map((p) => [p.id, p]));

// Buildings / decorations. size = footprint, height = 1 or 2 cubes (never above 2x2x2).
// walls: climbing plants can grow on its walls.
// placeOn: 'land' (grass/sand) or 'river'.
const TOWN_BUILDINGS = [
  { id: 'cottage', price: 25, size: 1, height: 1, walls: true, placeOn: 'land', cat: 'building',
    name: { zh: '女巫小屋', en: 'Witch Cottage' },
    desc: { zh: '歪斜的尖屋頂、亮著燈的窗戶，煙囪還冒著綠色的火光。牆面可以讓藤蔓攀爬。', en: 'A crooked pointed roof, lamplit windows and green witch-fire from the chimney. Vines can climb its walls.' } },
  { id: 'house2', price: 70, size: 2, height: 2, walls: true, placeOn: 'land', cat: 'building',
    name: { zh: '歪斜洋館', en: 'Crooked Manor' },
    desc: { zh: '2×2×2 的大宅，屋頂歪向一邊，高牆可以長出 1×2 的爬藤。', en: 'A 2×2×2 manor with a leaning roof; its tall walls host 1×2 vines.' } },
  { id: 'clocktower', price: 55, size: 1, height: 2, walls: true, placeOn: 'land', cat: 'building',
    name: { zh: '歪斜鐘塔', en: 'Crooked Clock Tower' },
    desc: { zh: '尖頂扭成螺旋的鐘塔，發光的鐘面提醒你按時喝水。', en: 'A clock tower with a twisted spire; its glowing face reminds you to drink on time.' } },
  { id: 'windmill', price: 60, size: 1, height: 2, walls: true, placeOn: 'land', cat: 'building', unlocks: 'sunflower',
    name: { zh: '風車', en: 'Windmill' },
    desc: { zh: '轉呀轉的風車。城市有風車時會長出向日葵。', en: 'A spinning windmill. Sunflowers start to grow.' } },
  { id: 'teahouse', price: 65, size: 2, height: 1, walls: true, placeOn: 'land', cat: 'building', unlocks: 'sakura',
    name: { zh: '茶屋', en: 'Tea House' },
    desc: { zh: '安靜的和風茶屋，紙窗透出暖光。會吸引夜櫻生長。', en: 'A calm tea house with lamplit paper windows that invites night blossoms.' } },
  { id: 'greenhouse', price: 50, size: 2, height: 1, walls: false, placeOn: 'land', cat: 'building', unlocks: 'tulip',
    name: { zh: '玻璃溫室', en: 'Greenhouse' },
    desc: { zh: '培育怪異球根的溫室，會讓食人花出現。玻璃牆無法攀爬。', en: 'Raises strange bulbs so man-eating flowers appear. Glass walls cannot be climbed.' } },
  { id: 'beehive', price: 20, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'building', unlocks: 'apple',
    name: { zh: '蜂箱', en: 'Beehive' },
    desc: { zh: '蜜蜂幫忙授粉，毒蘋果樹才會出現。', en: 'Bees pollinate flowers, so poison apple trees can appear.' } },
  { id: 'well', price: 20, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'building', moist: true,
    name: { zh: '水井', en: 'Well' },
    desc: { zh: '讓周圍一格的土地變得濕潤，水邊植物也能在這裡生長。', en: 'Moistens the land around it so waterside plants can grow.' } },
  { id: 'fountain', price: 45, size: 2, height: 1, walls: false, placeOn: 'land', cat: 'building', moist: true,
    name: { zh: '噴水池', en: 'Fountain' },
    desc: { zh: '2×2 的噴水池，讓周圍變成濕潤的土地。', en: 'A 2×2 fountain that moistens the land around it.' } },
  { id: 'pond', price: 35, size: 2, height: 1, walls: false, placeOn: 'grass', cat: 'building', pond: true, unlocks: 'lotus',
    name: { zh: '小池塘', en: 'Pond' },
    desc: { zh: '2×2 的靜水池塘，水生植物可以種在裡面，荷花只長在池塘。', en: 'A 2×2 still pond. Aquatic plants live in it; lotus grows only here.' } },
  { id: 'watertower', price: 50, size: 1, height: 2, walls: false, placeOn: 'land', cat: 'building', bonus: 0.1,
    name: { zh: '水塔', en: 'Water Tower' },
    desc: { zh: '儲水的高塔，每次喝水多得 10% 水源幣。', en: 'Stores water: +10% water coins every drink.' } },
  { id: 'bridge', price: 15, size: 1, height: 1, walls: false, placeOn: 'river', cat: 'deco',
    name: { zh: '小木橋', en: 'Little Bridge' },
    desc: { zh: '只能放在河上的小橋。', en: 'Can only be placed over the river.' } },
  { id: 'lamp', price: 8, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '鬼火路燈', en: 'Wisp Lamp' },
    desc: { zh: '燈罩裡住著一團搖曳的鬼火。', en: 'A flickering will-o’-the-wisp lives in the lantern.' } },
  { id: 'bench', price: 8, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '長椅', en: 'Bench' },
    desc: { zh: '坐下來喝口水吧。', en: 'Sit down and have a sip.' } },
  { id: 'mailbox', price: 6, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '郵筒', en: 'Mailbox' },
    desc: { zh: '寄一封信給明天的自己：記得喝水。', en: 'A letter to tomorrow-you: drink water.' } },
];

export const BUILDINGS = [...TOWN_BUILDINGS.map((b) => ({ realm: 'town', ...b })), ...REALM_BUILDINGS];
export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
export {
  REALMS, REALM_MAP, REALM_ORDER, REALM_UNLOCK_LEVEL, HABITAT_TEXT_BY_REALM, REALM_TIPS, FOREST_TERRAIN, SEA_TERRAIN,
};
// habitat label for a token in a realm
export function habitatText(token, realm = 'town') {
  return (HABITAT_TEXT_BY_REALM[realm] || {})[token] || HABITAT_TEXT[token];
}

// Tips for the loading screen: environment & health
export const TIPS = [
  { icon: '💧', zh: '成人每天大約需要「體重(公斤) × 30 ml」的水分。', en: 'Adults need roughly 30 ml of water per kg of body weight each day.' },
  { icon: '♻️', zh: '一個塑膠瓶需要約 450 年才能分解，自備水壺吧！', en: 'A plastic bottle takes ~450 years to break down. Bring your own bottle!' },
  { icon: '🧠', zh: '只要輕微脫水，注意力與心情就可能下降。', en: 'Even mild dehydration can lower focus and mood.' },
  { icon: '🌍', zh: '地球上只有約 2.5% 是淡水，能直接使用的不到 1%。', en: 'Only ~2.5% of Earth’s water is fresh, and less than 1% is easy to use.' },
  { icon: '🌅', zh: '起床先喝一杯水，幫身體溫柔開機。', en: 'A glass of water after waking up gently boots your body.' },
  { icon: '🚰', zh: '一個滴水的水龍頭，一年可能浪費上千公升的水。', en: 'A dripping tap can waste thousands of litres a year.' },
  { icon: '🌾', zh: '洗米水可以拿來澆花，植物很喜歡。', en: 'Rice-washing water makes a great drink for plants.' },
  { icon: '🍋', zh: '尿液呈淡黃色，代表補水充足。', en: 'Pale yellow urine means you are well hydrated.' },
  { icon: '🥵', zh: '覺得口渴時，身體其實已經有點缺水了。', en: 'When you feel thirsty, you are already a little dehydrated.' },
  { icon: '🧋', zh: '含糖飲料熱量高，白開水才是最好的補水選擇。', en: 'Sugary drinks add calories; plain water is the best choice.' },
  { icon: '🪥', zh: '刷牙時關掉水龍頭，每次可以省下好幾公升的水。', en: 'Turning off the tap while brushing saves litres every time.' },
  { icon: '👕', zh: '生產一件棉質 T 恤大約需要 2,700 公升的水。', en: 'Making one cotton T-shirt takes about 2,700 litres of water.' },
  { icon: '🏃', zh: '運動時每 15～20 分鐘補充一些水分。', en: 'During exercise, sip some water every 15–20 minutes.' },
  { icon: '🍉', zh: '西瓜大約有 92% 是水，蔬果也能幫忙補水。', en: 'Watermelon is ~92% water — fruit and veggies hydrate you too.' },
  { icon: '🚿', zh: '淋浴少 1 分鐘，大約可以省下 10 公升的水。', en: 'One minute less in the shower saves about 10 litres.' },
  { icon: '🧍', zh: '人體大約有 60% 是由水組成的。', en: 'About 60% of your body is water.' },
  { icon: '🥤', zh: '小口慢慢喝，比一次大口灌更容易吸收。', en: 'Small, steady sips absorb better than big gulps.' },
  { icon: '🌧️', zh: '收集雨水來澆花，是簡單的節水方法。', en: 'Collecting rainwater for plants is an easy way to save water.' },
  { icon: '☕', zh: '咖啡和茶也能補水，但記得不要過量。', en: 'Coffee and tea hydrate too — just don’t overdo it.' },
  { icon: '⚠️', zh: '短時間喝下大量的水可能造成水中毒，分散喝最好。', en: 'Too much water too fast can be harmful — spread it out.' },
  { icon: '🐢', zh: '海洋中的塑膠垃圾會傷害海龜等海洋生物。', en: 'Plastic waste in the ocean harms turtles and other sea life.' },
  { icon: '🌳', zh: '一棵大樹一天可以蒸散數百公升的水，幫城市降溫。', en: 'A big tree can release hundreds of litres a day, cooling the city.' },
];
