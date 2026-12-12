// SHARED with the server (steal-a-country-egg-server/src/shared/gameData.js): keep both copies the same.
//
// The map's shape follows Grow and Steal an Egg: north is -Z. The Starting Place is a wide walled
// square south of lineZ, with an opening in the middle of its north wall that leads onto the track.
// The track is narrower (halfX) and runs north through the zones, one after another, each longer
// than the one before. The look (dirt walls with hanging grass, fenced pens, the timer archway, the
// garden with its canal and arched bridge) follows the reference video.

export const GAME_NAME = 'Steal a Country Egg';
// The game's id on Bloxity (its hosting app, its slug and its leaderboards all use it).
export const GAME_ID = 'steal-a-country-egg';
export const ROOM_NAME = 'starting_place';

// 11 zones from Grass to the Arctic, each longer than the last (world units along the track).
// Stage 11 (the Arctic) is the last stage: the track ends in a wall right after it
export const ZONE_DEPTHS = [300, 360, 420, 500, 580, 680, 800, 860, 920, 1000, 1080];
const LINE_Z = -20;

export const WORLD = {
  avatarScale: 0.78,
  halfX: 150,         // half width of the track
  startHalfX: 450,    // half width of the Starting Place (wider than the track)
  southZ: 290,        // the Starting Place's south wall
  lineZ: LINE_Z,      // its north wall, the red line and the archway over the opening
  northZ: LINE_Z - ZONE_DEPTHS.reduce((a, b) => a + b, 0), // the far end of the last zone
  openingHalf: 150,   // half width of the opening in the north wall (= halfX)
  wallHeight: 48,     // the Starting Place walls
  trackWallHeight: 48,
  wallThickness: 40,  // walls are thick: their grassy tops read as high ground behind them
};

// Half the width you can walk in at a point along the map.
export const halfWidthAt = (z) => (z > WORLD.lineZ ? WORLD.startHalfX : WORLD.halfX);

// Seven frames (pens), placed like Grow and Steal an Egg's: five in a row along the back (south) wall
// facing the track, and one by each side wall facing the middle. Each plot has its own local frame:
// +x points out of the entrance, the pen is at -x, everything is drawn PLOT_SCALE times its local
// size, and rot turns the local frame about the vertical axis (0 = entrance faces east, PI = west,
// PI / 2 = north, towards the track).
export const PLOT_SCALE = 0.7;
// the frames are big, with a clear gap of about 30 between neighbours and 25 between a frame and the
// wall behind it
const BACK_ROW_Z = 195;
const BACK_ROW_STEP = 138;
const SIDE_Z = 100;
const SIDE_X = 356;
const FACE_TRACK = Math.PI / 2;
export const PLOTS = [
  { x: -SIDE_X, z: SIDE_Z, rot: 0 },                      // left, entrance facing the middle (east)
  ...[-2, -1, 0, 1, 2].map((i) => ({ x: i * BACK_ROW_STEP, z: BACK_ROW_Z, rot: FACE_TRACK })),
  { x: SIDE_X, z: SIDE_Z, rot: Math.PI },                 // right, entrance facing the middle (west)
];
export const MAX_CLIENTS = PLOTS.length;

// In plot units: the fenced pen, its gate and its board.
export const PLOT = {
  penMinX: -98,     // a long, wide frame
  penMaxX: -2,
  penHalfZ: 76,
  cornerRadius: 18,               // the fence's rounded corners
  gateHalf: 8,                    // the opening in the pen's front fence
  penSign: { x: 7, z: 16 },       // "Upgrade Pen" board, beside the gate
  spawn: { x: 38, z: 0 },
};

const turn = (rot) => ({ c: Math.round(Math.cos(rot) * 1e9) / 1e9, s: Math.round(Math.sin(rot) * 1e9) / 1e9 });

export function plotToWorld(plot, lx, lz) {
  const { c, s } = turn(plot.rot);
  const X = lx * PLOT_SCALE, Z = lz * PLOT_SCALE;
  return { x: plot.x + X * c + Z * s, z: plot.z - X * s + Z * c };
}

export function worldToPlot(plot, x, z) {
  const { c, s } = turn(plot.rot);
  const dx = x - plot.x, dz = z - plot.z;
  return { x: (dx * c - dz * s) / PLOT_SCALE, z: (dx * s + dz * c) / PLOT_SCALE };
}

export function inPen(plot, x, z, margin = 0) {
  const l = worldToPlot(plot, x, z);
  const m = margin / PLOT_SCALE;
  return l.x >= PLOT.penMinX - m && l.x <= PLOT.penMaxX + m && Math.abs(l.z) <= PLOT.penHalfZ + m;
}

// The things in the Starting Place, after the new reference video: one row along the north wall,
// against the north wall, either side of the track opening (left to right looking north: the
// '???' board, the Fuse Machine, the Sell stall, the FREE gift and the King Egg; then past the
// opening the Limited country balls, the Christmas Shop, the Trails Shop and the leaderboards in the
// corner). The centre lane stays open from the spawn to the track.
// auraShop is where the Aura Shop popup opens (EggHunt.updateShops): the Trails Shop stands there.
export const PLAZA = {
  spawn: { x: 0, z: 60 },
  // left of the opening (-x)
  kingEgg: { x: -176, z: -4 },
  freeGift: { x: -208, z: -4 },
  sellStall: { x: -250, z: -4 },
  fuseMachine: { x: -310, z: -4 },
  mysteryBoard: { x: -362, z: -4 },
  // right of the opening (+x)
  limitedEggs: [
    { x: 174, z: -4, name: 'Greece', income: '$30M/s', flag: 'greece', price: '499', left: '883 / 1,000' },
    { x: 206, z: -4, name: 'Portugal', income: '$500M/s', flag: 'portugal', price: '999', left: '435 / 500' },
  ],
  christmasShop: { x: 256, z: -4 }, // the Christmas Shop stall
  auraShop: { x: 310, z: -4 },      // the Trails Shop stall
  // the two leaderboards side by side against the north wall, in the right-hand corner
  leaderboards: [
    { id: 'most_strength', title: 'Top Strength', x: 393, color: '#3a9aff' },
    { id: 'most_money', title: 'Top Money/s', x: 357, color: '#5ae84a' },
  ],
};

const zoneStart = (i) => WORLD.lineZ - ZONE_DEPTHS.slice(0, i).reduce((a, b) => a + b, 0);
const span = (i) => ({ maxZ: zoneStart(i), minZ: zoneStart(i + 1), depth: ZONE_DEPTHS[i] });

// ground: the checker's two colours; wall / grass: the walls' dirt and the grass on top
export const ZONES = [
  {
    id: 1, name: 'Europe', strength: 0, ...span(0), ground: ['#c6f03e', '#44e02c'], wall: '#c8714d', grass: '#4fd23a', stone: '#c9d8e4',
    // the canal that winds across the garden, and the arched bridge over it in the middle lane
    canal: { z: -215, width: 14, wave: 14, lilies: true },
    bridge: { x: 0, span: 32, width: 12, rise: 5 },
  },
  {
    // Stage 2, North America: a farm on bright mint-green grass, the same dirt walls as Stage 1
    id: 2, name: 'North America', strength: 900, ...span(1), ground: ['#3ae88a', '#26d878'], wall: '#c8714d', grass: '#4fd23a', stone: '#c9d8e4',
  },
  {
    // Stage 3, South America: a jungle village round a stepped stone pyramid, the same dirt walls
    id: 3, name: 'South America', strength: 10_000, ...span(2), ground: ['#2ee05a', '#22d050'], wall: '#c8714d', grass: '#4fd23a', stone: '#c9d8e4',
  },
  {
    // Stage 4, East and Central Asia: a Japanese garden on pink sakura petals; the dirt walls topped pink
    id: 4, name: 'East and Central Asia', strength: 40_000, ...span(3), ground: ['#f8b8dc', '#f2a8d2'], wall: '#c8714d', grass: '#ff9ad0', stone: '#c9d8e4',
  },
  {
    // Stage 5, Southeast Asia: shallow turquoise water everywhere, a boardwalk, houses on stilts, a
    // white and gold temple; peach walls topped turquoise
    id: 5, name: 'Southeast Asia', strength: 170_000, ...span(4), ground: ['#3ee6ec', '#30dae4'], wall: '#e8a070', grass: '#3ee6ec', stone: '#f4ead2',
  },
  {
    // Stage 6, North Africa: bright yellow desert sand round an oasis, mud-brick houses, obelisks and a
    // pyramid; peach walls topped yellow
    id: 6, name: 'North Africa', strength: 700_000, ...span(5), ground: ['#ffe24a', '#f8d63c'], wall: '#e8a070', grass: '#ffe24a', stone: '#f4ead2',
  },
  {
    // Stage 7, Africa: golden savanna grass, round houses, a safari lodge, giraffes and elephants under
    // acacias; peach walls topped yellow
    id: 7, name: 'Africa', strength: 2_500_000, ...span(6), ground: ['#ffe02a', '#f8d420'], wall: '#e8a070', grass: '#ffe02a', stone: '#f4ead2',
  },
  {
    // Stage 8, Oceania: the orange outback, red rock spires and mesas with a waterfall, windmills, utes,
    // and a red and white lighthouse; peach walls topped orange
    id: 8, name: 'Oceania', strength: 18_000_000, ...span(7), ground: ['#ffb830', '#f8a828'], wall: '#e8a070', grass: '#ff9a2a', stone: '#f4ead2',
  },
  {
    // Stage 9, South Asia: bright lime grass, banyan trees, a pink house with a wooden balcony, prayer
    // flags; peach walls topped green
    id: 9, name: 'South Asia', strength: 700_000_000, ...span(8), ground: ['#d8f040', '#c8e838'], wall: '#e8a070', grass: '#9ae040', stone: '#f4ead2',
  },
  {
    // Stage 10, West Asia: pale desert sand, sandstone houses and forts with blue doors, blue domes,
    // lanterns strung over the path, palms, olives and camels; peach walls topped sand
    id: 10, name: 'West Asia', strength: 7_000_000_000, ...span(9), ground: ['#fae6a8', '#f4dc98'], wall: '#e8a070', grass: '#fae6a8', stone: '#f4ead2',
  },
  {
    // Stage 11, the Arctic: deep snow, a giant Christmas tree, wrecked ships frozen in the ice, igloos
    // round a campfire, ice crystals and frosted trees; slate-blue walls topped with snow
    id: 11, name: 'Arctic', strength: 9_000_000_000, ...span(10), ground: ['#f8fbff', '#eef4fc'], wall: '#7480a4', grass: '#ffffff', stone: '#e8eef8',
    plain: true,
  },
];

export const zoneAt = (z) => (z > WORLD.lineZ ? null : ZONES.find((zone) => z > zone.minZ) || ZONES[ZONES.length - 1]);

// The canal winds across the garden in a blocky zigzag, like the video's: straight runs of water
// along x, each a few steps north or south of the one before, joined by short north-south pieces.
// runs: [{ x0, x1, z }] from wall to wall; the run under the bridge is kept long and straight.
const canalCache = new Map();
export function canalRuns(zone) {
  if (canalCache.has(zone.id)) return canalCache.get(zone.id);
  const c = zone.canal;
  let seed = zone.id * 7919 + 13;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const H = WORLD.halfX;
  const runs = [];
  let x = -H - 4, z = c.z;
  while (x < H + 4) {
    let len = 18 + rand() * 26;
    let x1 = x + len;
    // no step near the bridge: the run that reaches it carries on past it
    const keep = (zone.bridge?.width || 0) / 2 + c.width + 4;
    if (zone.bridge && x1 > zone.bridge.x - keep && x < zone.bridge.x + keep) x1 = Math.max(x1, zone.bridge.x + keep);
    if (x1 > H - 12) x1 = H + 4;
    runs.push({ x0: x, x1, z });
    x = x1;
    const dz = (5 + rand() * 7) * (rand() < 0.5 ? -1 : 1);
    z = Math.max(c.z - c.wave, Math.min(c.z + c.wave, z + dz));
    if (Math.abs(z - runs[runs.length - 1].z) < 4) z = runs[runs.length - 1].z + (z > c.z ? -6 : 6);
  }
  canalCache.set(zone.id, runs);
  return runs;
}

// The canal's centre line (z) at a given x.
export function canalZ(zone, x) {
  const runs = canalRuns(zone);
  return (runs.find((r) => x < r.x1) || runs[runs.length - 1]).z;
}

// Is (x, z) in the canal's water (a run or one of the pieces joining two runs)?
export function inCanal(zone, x, z, pad = 0) {
  const h = zone.canal.width / 2 + pad;
  const runs = canalRuns(zone);
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    if (x >= r.x0 - pad && x <= r.x1 + pad && Math.abs(z - r.z) <= h) return true;
    const n = runs[i + 1];
    if (n && Math.abs(x - r.x1) <= h && z >= Math.min(r.z, n.z) - h && z <= Math.max(r.z, n.z) + h) return true;
  }
  return false;
}

export const EGG_TIMERS = [
  { id: 'gargantuan', name: 'Gargantuan Egg', every: 15 * 60 },
  { id: 'giant', name: 'Giant Egg', every: 20 * 60 },
];

// Eggs that sit around a zone's garden (common ones); the giant eggs come on the timers above.
// money: what the pet inside earns, in $ a second (each egg a little more or less, with its weight);
// weight: the range an egg of the kind weighs, in kg.
export const ZONE_EGGS = {
  // Stage 1 (Europe): country eggs painted in their flag's colours. flag.h: stripes top to bottom;
  // flag.v: stripes running round the egg (left to right); flag.cross: a Nordic cross on flag.bg.
  1: [
    { id: 'russia', name: 'Russia Egg', rarity: 'Common', color: '#ffffff', flag: { h: ['#ffffff', '#1c57c9', '#d52b1e'] }, money: 10, weight: [1, 3] },
    { id: 'poland', name: 'Poland Egg', rarity: 'Common', color: '#ffffff', flag: { h: ['#ffffff', '#dc143c'] }, money: 12, weight: [1.2, 3.4] },
    { id: 'netherlands', name: 'Netherlands Egg', rarity: 'Common', color: '#ae1c28', flag: { h: ['#ae1c28', '#ffffff', '#21468b'] }, money: 14, weight: [1.2, 3.8] },
    { id: 'spain', name: 'Spain Egg', rarity: 'Common', color: '#c60b1e', flag: { h: ['#c60b1e', '#ffc400', '#ffc400', '#c60b1e'] }, money: 17, weight: [1.5, 4.2] },
    { id: 'germany', name: 'Germany Egg', rarity: 'Common', color: '#1a1a1a', flag: { h: ['#1a1a1a', '#dd0000', '#ffce00'] }, money: 20, weight: [1.6, 4.6] },
    { id: 'france', name: 'France Egg', rarity: 'Common', color: '#0055a4', flag: { v: ['#0055a4', '#ffffff', '#ef4135'] }, money: 23, weight: [1.8, 5] },
    { id: 'italy', name: 'Italy Egg', rarity: 'Common', color: '#009246', flag: { v: ['#009246', '#ffffff', '#ce2b37'] }, money: 26, weight: [2, 5.2] },
    { id: 'sweden', name: 'Sweden Egg', rarity: 'Common', color: '#006aa7', flag: { bg: '#006aa7', cross: '#fecc00' }, money: 30, weight: [2, 5.5] },
  ],
  // Stage 2 (North America): country eggs in their flags' colours, as in Stage 1.
  2: [
    { id: 'usa', name: 'USA Egg', rarity: 'Uncommon', color: '#b22234', flag: { h: ['#3c3b6e', '#ffffff', '#b22234', '#ffffff', '#b22234'] }, money: 40, weight: [2.5, 6] },
    { id: 'canada', name: 'Canada Egg', rarity: 'Uncommon', color: '#d52b1e', flag: { v: ['#d52b1e', '#ffffff', '#d52b1e'] }, money: 48, weight: [2.8, 6.5] },
    { id: 'mexico', name: 'Mexico Egg', rarity: 'Uncommon', color: '#006847', flag: { v: ['#006847', '#ffffff', '#ce1126'] }, money: 56, weight: [3, 7] },
    { id: 'guatemala', name: 'Guatemala Egg', rarity: 'Uncommon', color: '#4997d0', flag: { v: ['#4997d0', '#ffffff', '#4997d0'] }, money: 66, weight: [3.2, 7.6] },
    { id: 'honduras', name: 'Honduras Egg', rarity: 'Uncommon', color: '#0073cf', flag: { h: ['#0073cf', '#ffffff', '#0073cf'] }, money: 78, weight: [3.5, 8.2] },
    { id: 'cuba', name: 'Cuba Egg', rarity: 'Uncommon', color: '#002a8f', flag: { h: ['#002a8f', '#ffffff', '#002a8f', '#ffffff', '#002a8f'] }, money: 92, weight: [4, 9] },
    { id: 'costarica', name: 'Costa Rica Egg', rarity: 'Uncommon', color: '#002b7f', flag: { h: ['#002b7f', '#ffffff', '#ce1126', '#ce1126', '#ffffff', '#002b7f'] }, money: 110, weight: [4.5, 10] },
  ],
  // Stage 3 (South America): country eggs in their flags' colours. flag.diamond: Brazil's yellow
  // diamond and blue globe on green, front and back.
  3: [
    { id: 'brazil', name: 'Brazil Egg', rarity: 'Rare', color: '#009c3b', flag: { diamond: ['#009c3b', '#ffdf00', '#002776'] }, money: 150, weight: [5, 11] },
    { id: 'argentina', name: 'Argentina Egg', rarity: 'Rare', color: '#74acdf', flag: { h: ['#74acdf', '#ffffff', '#74acdf'] }, money: 180, weight: [5.5, 12] },
    { id: 'colombia', name: 'Colombia Egg', rarity: 'Rare', color: '#fcd116', flag: { h: ['#fcd116', '#fcd116', '#003893', '#ce1126'] }, money: 215, weight: [6, 13] },
    { id: 'venezuela', name: 'Venezuela Egg', rarity: 'Rare', color: '#ffcc00', flag: { h: ['#ffcc00', '#00247d', '#cf142b'] }, money: 255, weight: [6.5, 14] },
    { id: 'peru', name: 'Peru Egg', rarity: 'Rare', color: '#d91023', flag: { v: ['#d91023', '#ffffff', '#d91023'] }, money: 300, weight: [7, 15] },
    { id: 'uruguay', name: 'Uruguay Egg', rarity: 'Rare', color: '#0038a8', flag: { h: ['#ffffff', '#0038a8', '#ffffff', '#0038a8', '#ffffff'] }, money: 350, weight: [7.5, 16] },
    { id: 'chile', name: 'Chile Egg', rarity: 'Rare', color: '#d52b1e', flag: { h: ['#ffffff', '#d52b1e'] }, money: 410, weight: [8, 17] },
  ],
  // Stage 4 (East and Central Asia): country eggs in their flags' colours. flag.disc: [ground, disc,
  // optional lower half of the disc] (a round emblem on the front and back).
  4: [
    { id: 'japan', name: 'Japan Egg', rarity: 'Legendary', color: '#ffffff', flag: { disc: ['#ffffff', '#bc002d'] }, money: 600, weight: [10, 20] },
    { id: 'southkorea', name: 'South Korea Egg', rarity: 'Legendary', color: '#ffffff', flag: { disc: ['#ffffff', '#cd2e3a', '#0047a0'] }, money: 720, weight: [11, 22] },
    { id: 'china', name: 'China Egg', rarity: 'Legendary', color: '#de2910', flag: { disc: ['#de2910', '#ffde00'] }, money: 860, weight: [12, 24] },
    { id: 'vietnam', name: 'Vietnam Egg', rarity: 'Legendary', color: '#da251d', flag: { disc: ['#da251d', '#ffff00'] }, money: 1_000, weight: [13, 26] },
    { id: 'mongolia', name: 'Mongolia Egg', rarity: 'Legendary', color: '#c4272f', flag: { v: ['#c4272f', '#015197', '#c4272f'] }, money: 1_200, weight: [14, 28] },
    { id: 'kazakhstan', name: 'Kazakhstan Egg', rarity: 'Legendary', color: '#00afca', flag: { disc: ['#00afca', '#fec50c'] }, money: 1_450, weight: [15, 30] },
    { id: 'uzbekistan', name: 'Uzbekistan Egg', rarity: 'Legendary', color: '#0099b5', flag: { h: ['#0099b5', '#ffffff', '#1eb53a'] }, money: 1_700, weight: [16, 32] },
  ],
  // Stage 5 (Southeast Asia): country eggs in their flags' colours
  5: [
    { id: 'thailand', name: 'Thailand Egg', rarity: 'Mythic', color: '#a51931', flag: { h: ['#a51931', '#f4f5f8', '#2d2a4a', '#2d2a4a', '#f4f5f8', '#a51931'] }, money: 2_200, weight: [18, 34] },
    { id: 'indonesia', name: 'Indonesia Egg', rarity: 'Mythic', color: '#ce1126', flag: { h: ['#ce1126', '#ffffff'] }, money: 2_700, weight: [19, 36] },
    { id: 'philippines', name: 'Philippines Egg', rarity: 'Mythic', color: '#0038a8', flag: { h: ['#0038a8', '#ce1126'] }, money: 3_200, weight: [20, 38] },
    { id: 'malaysia', name: 'Malaysia Egg', rarity: 'Mythic', color: '#cc0001', flag: { h: ['#cc0001', '#ffffff', '#cc0001', '#ffffff', '#cc0001', '#ffffff', '#cc0001'] }, money: 3_800, weight: [21, 40] },
    { id: 'myanmar', name: 'Myanmar Egg', rarity: 'Mythic', color: '#fecb00', flag: { h: ['#fecb00', '#34b233', '#ea2839'] }, money: 4_500, weight: [22, 42] },
    { id: 'cambodia', name: 'Cambodia Egg', rarity: 'Mythic', color: '#032ea1', flag: { h: ['#032ea1', '#e00025', '#e00025', '#032ea1'] }, money: 5_300, weight: [23, 44] },
    { id: 'laos', name: 'Laos Egg', rarity: 'Mythic', color: '#002868', flag: { disc: ['#002868', '#ffffff'] }, money: 6_200, weight: [24, 46] },
  ],
  // Stage 6 (North Africa): country eggs in their flags' colours
  6: [
    { id: 'egypt', name: 'Egypt Egg', rarity: 'Cosmic', color: '#ce1126', flag: { h: ['#ce1126', '#ffffff', '#000000'] }, money: 8_000, weight: [26, 48] },
    { id: 'morocco', name: 'Morocco Egg', rarity: 'Cosmic', color: '#c1272d', flag: { disc: ['#c1272d', '#006233'] }, money: 9_500, weight: [27, 50] },
    { id: 'algeria', name: 'Algeria Egg', rarity: 'Cosmic', color: '#006233', flag: { v: ['#006233', '#ffffff'] }, money: 11_000, weight: [28, 52] },
    { id: 'tunisia', name: 'Tunisia Egg', rarity: 'Cosmic', color: '#e70013', flag: { disc: ['#e70013', '#ffffff'] }, money: 13_000, weight: [29, 54] },
    { id: 'libya', name: 'Libya Egg', rarity: 'Cosmic', color: '#239e46', flag: { h: ['#e70013', '#000000', '#000000', '#239e46'] }, money: 15_000, weight: [30, 56] },
    { id: 'sudan', name: 'Sudan Egg', rarity: 'Cosmic', color: '#d21034', flag: { h: ['#d21034', '#ffffff', '#000000'] }, money: 17_500, weight: [31, 58] },
    { id: 'kenya', name: 'Kenya Egg', rarity: 'Cosmic', color: '#bb0000', flag: { h: ['#000000', '#ffffff', '#bb0000', '#ffffff', '#006600'] }, money: 20_000, weight: [32, 60] },
  ],
  // Stage 7 (Africa): country eggs in their flags' colours
  7: [
    { id: 'southafrica', name: 'South Africa Egg', rarity: 'Secret', color: '#007749', flag: { h: ['#e03c31', '#ffffff', '#007749', '#ffffff', '#001489'] }, money: 26_000, weight: [34, 62] },
    { id: 'nigeria', name: 'Nigeria Egg', rarity: 'Secret', color: '#008751', flag: { v: ['#008751', '#ffffff', '#008751'] }, money: 30_000, weight: [35, 64] },
    { id: 'ghana', name: 'Ghana Egg', rarity: 'Secret', color: '#fcd116', flag: { h: ['#ce1126', '#fcd116', '#006b3f'] }, money: 35_000, weight: [36, 66] },
    { id: 'ethiopia', name: 'Ethiopia Egg', rarity: 'Secret', color: '#078930', flag: { h: ['#078930', '#fcdd09', '#da121a'] }, money: 40_000, weight: [37, 68] },
    { id: 'senegal', name: 'Senegal Egg', rarity: 'Secret', color: '#fdef42', flag: { v: ['#00853f', '#fdef42', '#e31b23'] }, money: 46_000, weight: [38, 70] },
    { id: 'cameroon', name: 'Cameroon Egg', rarity: 'Secret', color: '#ce1126', flag: { v: ['#007a5e', '#ce1126', '#fcd116'] }, money: 53_000, weight: [39, 72] },
    { id: 'tanzania', name: 'Tanzania Egg', rarity: 'Secret', color: '#1eb53a', flag: { h: ['#1eb53a', '#fcd116', '#000000', '#fcd116', '#00a3dd'] }, money: 60_000, weight: [40, 74] },
  ],
  // Stage 8 (Oceania): country eggs in their flags' colours
  8: [
    { id: 'australia', name: 'Australia Egg', rarity: 'Eternal', color: '#012169', flag: { h: ['#012169', '#ffffff', '#e4002b', '#012169', '#012169'] }, money: 70_000, weight: [42, 76] },
    { id: 'newzealand', name: 'New Zealand Egg', rarity: 'Eternal', color: '#012169', flag: { h: ['#012169', '#c8102e', '#012169', '#ffffff', '#012169'] }, money: 82_000, weight: [43, 78] },
    { id: 'fiji', name: 'Fiji Egg', rarity: 'Eternal', color: '#68bfe5', flag: { h: ['#68bfe5', '#ffffff', '#68bfe5'] }, money: 95_000, weight: [44, 80] },
    { id: 'papuanewguinea', name: 'Papua New Guinea Egg', rarity: 'Eternal', color: '#ce1126', flag: { v: ['#000000', '#ce1126'] }, money: 110_000, weight: [45, 82] },
    { id: 'samoa', name: 'Samoa Egg', rarity: 'Eternal', color: '#ce1126', flag: { h: ['#002b7f', '#ce1126', '#ce1126'] }, money: 125_000, weight: [46, 84] },
    { id: 'tonga', name: 'Tonga Egg', rarity: 'Eternal', color: '#c10000', flag: { h: ['#c10000', '#ffffff', '#c10000'] }, money: 142_000, weight: [47, 86] },
    { id: 'palau', name: 'Palau Egg', rarity: 'Eternal', color: '#4aadd6', flag: { disc: ['#4aadd6', '#ffde00'] }, money: 160_000, weight: [48, 88] },
  ],
  // Stage 9 (South Asia): country eggs in their flags' colours
  9: [
    { id: 'india', name: 'India Egg', rarity: 'Divine', color: '#ff9933', flag: { h: ['#ff9933', '#ffffff', '#138808'] }, money: 220_000, weight: [50, 90] },
    { id: 'pakistan', name: 'Pakistan Egg', rarity: 'Divine', color: '#01411c', flag: { v: ['#ffffff', '#01411c', '#01411c', '#01411c'] }, money: 260_000, weight: [51, 92] },
    { id: 'bangladesh', name: 'Bangladesh Egg', rarity: 'Divine', color: '#006a4e', flag: { disc: ['#006a4e', '#f42a41'] }, money: 300_000, weight: [52, 94] },
    { id: 'srilanka', name: 'Sri Lanka Egg', rarity: 'Divine', color: '#8d153a', flag: { v: ['#00534e', '#eb7400', '#8d153a', '#8d153a', '#8d153a'] }, money: 350_000, weight: [53, 96] },
    { id: 'nepal', name: 'Nepal Egg', rarity: 'Divine', color: '#dc143c', flag: { h: ['#dc143c', '#003893', '#dc143c', '#003893'] }, money: 400_000, weight: [54, 98] },
    { id: 'bhutan', name: 'Bhutan Egg', rarity: 'Divine', color: '#ffd520', flag: { h: ['#ffd520', '#ffd520', '#ff4e12', '#ff4e12'] }, money: 460_000, weight: [55, 100] },
    { id: 'maldives', name: 'Maldives Egg', rarity: 'Divine', color: '#d21034', flag: { disc: ['#d21034', '#007e3a'] }, money: 520_000, weight: [56, 102] },
  ],
  // Stage 11 (the Arctic): Nordic and Baltic country eggs in their flags' colours
  11: [
    { id: 'norway', name: 'Norway Egg', rarity: 'Divine', color: '#ba0c2f', flag: { bg: '#ba0c2f', cross: '#00205b' }, money: 1_600_000, weight: [66, 118] },
    { id: 'denmark', name: 'Denmark Egg', rarity: 'Divine', color: '#c8102e', flag: { bg: '#c8102e', cross: '#ffffff' }, money: 1_850_000, weight: [67, 120] },
    { id: 'finland', name: 'Finland Egg', rarity: 'Divine', color: '#ffffff', flag: { bg: '#ffffff', cross: '#002f6c' }, money: 2_100_000, weight: [68, 122] },
    { id: 'iceland', name: 'Iceland Egg', rarity: 'Divine', color: '#02529c', flag: { bg: '#02529c', cross: '#dc1e35' }, money: 2_450_000, weight: [69, 124] },
    { id: 'estonia', name: 'Estonia Egg', rarity: 'Divine', color: '#0072ce', flag: { h: ['#0072ce', '#000000', '#ffffff'] }, money: 2_850_000, weight: [70, 126] },
    { id: 'latvia', name: 'Latvia Egg', rarity: 'Divine', color: '#9e3039', flag: { h: ['#9e3039', '#9e3039', '#ffffff', '#9e3039', '#9e3039'] }, money: 3_350_000, weight: [71, 128] },
    { id: 'lithuania', name: 'Lithuania Egg', rarity: 'Divine', color: '#fdb913', flag: { h: ['#fdb913', '#006a44', '#c1272d'] }, money: 4_000_000, weight: [72, 130] },
  ],
  // Stage 10 (West Asia): country eggs in their flags' colours
  10: [
    { id: 'saudiarabia', name: 'Saudi Arabia Egg', rarity: 'Divine', color: '#006c35', flag: { h: ['#006c35', '#ffffff', '#006c35', '#006c35'] }, money: 600_000, weight: [58, 104] },
    { id: 'uae', name: 'UAE Egg', rarity: 'Divine', color: '#00732f', flag: { h: ['#00732f', '#ffffff', '#000000'] }, money: 700_000, weight: [59, 106] },
    { id: 'turkey', name: 'Turkey Egg', rarity: 'Divine', color: '#e30a17', flag: { disc: ['#e30a17', '#ffffff'] }, money: 800_000, weight: [60, 108] },
    { id: 'iran', name: 'Iran Egg', rarity: 'Divine', color: '#239f40', flag: { h: ['#239f40', '#ffffff', '#da0000'] }, money: 920_000, weight: [61, 110] },
    { id: 'iraq', name: 'Iraq Egg', rarity: 'Divine', color: '#ce1126', flag: { h: ['#ce1126', '#ffffff', '#000000'] }, money: 1_050_000, weight: [62, 112] },
    { id: 'jordan', name: 'Jordan Egg', rarity: 'Divine', color: '#007a3d', flag: { h: ['#000000', '#ffffff', '#007a3d'] }, money: 1_200_000, weight: [63, 114] },
    { id: 'qatar', name: 'Qatar Egg', rarity: 'Divine', color: '#8a1538', flag: { v: ['#ffffff', '#8a1538', '#8a1538'] }, money: 1_400_000, weight: [64, 116] },
  ],
};

// $ a second, written short: 950 -> $950/s, 2300 -> $2.3K/s.
export function formatMoney(n) {
  const units = [[1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [v, u] of units) if (n >= v) return `$${(n / v).toFixed(n / v < 10 ? 1 : 0).replace(/\.0$/, '')}${u}`;
  return `$${Math.round(n)}`;
}

export const RARITY_COLOR = {
  Common: '#d7dde3', Uncommon: '#5ff04a', Rare: '#3fb6ff', Epic: '#c45cff', Legendary: '#ffb21f', Mythic: '#ff3f6c',
  Cosmic: '#a77bff', Secret: '#ffffff', Eternal: '#3fe6ea', Divine: '#ffe14a',
};
