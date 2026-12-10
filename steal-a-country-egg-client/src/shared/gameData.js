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

// 12 zones from Grass to Crystal, each longer than the last (world units along the track).
export const ZONE_DEPTHS = [300, 360, 420, 500, 580, 680, 800, 860, 920, 1000, 1080, 1160];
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

// In plot units: the fenced pen, its gate, the boards and the dumbbell's lifting spot.
export const PLOT = {
  penMinX: -98,     // a long, wide frame
  penMaxX: -2,
  penHalfZ: 76,
  cornerRadius: 18,               // the fence's rounded corners
  gateHalf: 8,                    // the opening in the pen's front fence
  penSign: { x: 7, z: 16 },       // "Upgrade Pen" board, beside the gate
  dumbbell: { x: 20, z: -21 },    // the lifting spot (where Grow's treadmill stands)
  bellSign: { x: 20, z: -36 },    // "Upgrade Dumbbell" board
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

// The Starting Place is Grow's layout drawn shallower and wider: the frames sit closer to the track (the track keeps its size).
// The things in the Starting Place, either side of the track opening (like Grow's shops), leaving
// the centre lane open from the spawn to the track, and a wide walkway (about 20) between them and the wall.
export const PLAZA = {
  spawn: { x: 0, z: 60 },
  // left of the opening (-x)
  hammerShop: { x: -186, z: 12 },
  friendNest: { x: -240, z: 10 },
  merger: { x: -300, z: 20 },
  // right of the opening (+x)
  auraShop: { x: 318, z: 12 },
  freeReward: { x: 166, z: 14 },
  // the two leaderboards stand side by side in front of the north wall (with a clear gap), right of the opening
  leaderboards: [
    { id: 'most_strength', title: 'MOST STRENGTH', x: 206, color: '#ffd21f' },
    { id: 'most_money', title: 'MOST MONEY', x: 266, color: '#5ff04a' },
  ],
  inviteBoard: { x: -206 },       // on the north wall's face, left of the opening
};

const zoneStart = (i) => WORLD.lineZ - ZONE_DEPTHS.slice(0, i).reduce((a, b) => a + b, 0);
const span = (i) => ({ maxZ: zoneStart(i), minZ: zoneStart(i + 1), depth: ZONE_DEPTHS[i] });

// ground: the checker's two colours; wall / grass: the walls' dirt and the grass on top
export const ZONES = [
  {
    id: 1, name: 'Grass Zone', strength: 0, ...span(0), ground: ['#c6f03e', '#44e02c'], wall: '#c8714d', grass: '#4fd23a', stone: '#c9d8e4',
    // the canal that winds across the garden, and the arched bridge over it in the middle lane
    canal: { z: -215, width: 14, wave: 14, lilies: true },
    bridge: { x: 0, span: 32, width: 12, rise: 5 },
  },
  {
    id: 2, name: 'Desert Zone', strength: 900, ...span(1), ground: ['#fbe9b8', '#f2d99a'], wall: '#e8843a', grass: '#fbe8bd', stone: '#f3e2c0',
    // sandstone walls: orange and yellow blocks, a sandy top, a red band under it, no vines
    tint: '#ffc84a', band: '#c8452a', desert: true, plain: true, nest: 'rock',
    // like Stage 1: a canal across the start of the zone with a bridge over it in the middle lane
    canal: { z: -385, width: 16, wave: 12 },
    bridge: { x: 0, span: 36, width: 14, rise: 4 },
  },
  {
    // ice walls with icicles under a thick snow top, snow underfoot, an icy canal with a wooden bridge
    id: 3, name: 'Snow Zone', strength: 5_000, ...span(2), ground: ['#f6f9fd', '#e6eef8'], wall: '#5fb4ee', grass: '#ffffff', stone: '#d8f0ff',
    tint: '#a8dcff', plain: true, icicles: true, nest: 'snow',
    canal: { z: -745, width: 16, wave: 12, edge: '#9fd8f8', edgeStone: '#ffffff', water: '#2f8ee8', deep: '#1f6fd0' },
    bridge: { x: 0, span: 36, width: 14, rise: 4 },
  },
  {
    // blue walls hung with coral and seaweed, a sea-green floor like shallow water, a canal of deep blue
    id: 4, name: 'Ocean Zone', strength: 25_000, ...span(3), ground: ['#7be8f6', '#5ed8ee'], wall: '#2f86e0', grass: '#ff7fc8', stone: '#fff0d8',
    tint: '#4fb0ff', plain: true, coral: true, nest: 'sand',
    canal: { z: -1165, width: 16, wave: 12, edge: '#f2dcae', edgeStone: '#ffffff', water: '#3a6ee8', deep: '#2a52c8' },
    bridge: { x: 0, span: 36, width: 14, rise: 4 },
  },
  {
    // layered orange and yellow cliffs with leaves on top and fossils set in them, bright grass
    id: 5, name: 'Dino Zone', strength: 120_000, ...span(4), ground: ['#c4ec46', '#98d83a'], wall: '#ec8a34', grass: '#3fbf3a', stone: '#f4ead2',
    tint: '#ffd24a', band: '#c8452a', grassy: true, nest: 'fern',
    canal: { z: -1665, width: 16, wave: 12, lilies: true },
    bridge: { x: 0, span: 36, width: 14, rise: 4 },
  },
  {
    // purple crystal walls with lava pouring over their tops, a purple floor, a canal of lava
    id: 6, name: 'Volcano Zone', strength: 600_000, ...span(5), ground: ['#8f62f2', '#7d4ee4'], wall: '#5a4ae0', grass: '#ffbe1a', stone: '#c8b8ff',
    tint: '#4a7cff', plain: true, nest: 'lava',
    canal: { z: -2245, width: 16, wave: 12, edge: '#5a3aa8', edgeStone: '#2e1d5e', water: '#ffb21a', deep: '#ff6a10', sheen: '255,90,20' },
    bridge: { x: 0, span: 36, width: 14, rise: 4, style: 'stone' },
  },
  {
    // the underworld: red and purple walls hung with chains under a jagged black top, a red floor
    id: 7, name: 'Underworld Zone', strength: 3e6, ...span(6), ground: ['#f23a3a', '#de2a30'], wall: '#d8283a', grass: '#2e1448', stone: '#ffffff',
    tint: '#7a2ae0', plain: true, nest: 'bone',
    canal: { z: -2925, width: 16, wave: 12, edge: '#3a2a7a', edgeStone: '#1e1240', water: '#ffb21a', deep: '#ff6a10', sheen: '255,90,20' },
    bridge: { x: 0, span: 36, width: 14, rise: 4, style: 'dark' },
  },
  {
    // white stone walls under pink cherry blossom, a pale pink floor, a clear blue canal
    id: 8, name: 'Sakura Zone', strength: 1.5e7, ...span(7), ground: ['#fdf2f8', '#f4dfec'], wall: '#efe9f4', grass: '#ff9ad2', stone: '#ffffff',
    tint: '#d8cfe8', plain: true, nest: 'blossom',
    canal: { z: -3725, width: 16, wave: 12, edge: '#e2dcef', edgeStone: '#ffffff', water: '#3ad4f2', deep: '#1fb6ea', lilies: true },
    bridge: { x: 0, span: 36, width: 14, rise: 6, style: 'red' },
  },
  {
    // cloud walls trimmed in gold and hung with golden frames, a white floor, a pale sky-blue canal
    id: 9, name: 'Heaven Zone', strength: 8e7, ...span(8), ground: ['#ffffff', '#e6eefc'], wall: '#f2f4fc', grass: '#ffffff', stone: '#ffffff',
    tint: '#dfe8ff', plain: true, nest: 'cloud',
    canal: { z: -4585, width: 16, wave: 12, edge: '#ffd23a', edgeStone: '#ffffff', water: '#a8dcff', deep: '#7cc6ff' },
    bridge: { x: 0, span: 36, width: 14, rise: 5, style: 'gold' },
  },
  {
    // chocolate walls with pink icing poured over their tops, candy on them, a pink and lilac floor
    id: 10, name: 'Candy Zone', strength: 4e8, ...span(9), ground: ['#ffa6dc', '#dcaaff'], wall: '#8a4a26', grass: '#ffb0dc', stone: '#ffffff',
    tint: '#c8783a', plain: true, nest: 'candy', sprinkles: true,
    canal: { z: -5505, width: 16, wave: 12, edge: '#ffffff', edgeStone: '#ff5a8a', water: '#b06aff', deep: '#9040e8', sheen: '255,220,255' },
    bridge: { x: 0, span: 36, width: 14, rise: 4, style: 'choc' },
  },
  {
    // walls of starry night sky swirled with galaxies, a magenta and indigo floor, a canal of starlight
    id: 11, name: 'Galaxy Zone', strength: 2e9, ...span(10), ground: ['#c43ae8', '#4a3ad8'], wall: '#3a2ab0', grass: '#5ae0ff', stone: '#e8e0ff',
    tint: '#d84ae8', plain: true, nest: 'space',
    canal: { z: -6505, width: 16, wave: 12, edge: '#6a5ae0', edgeStone: '#5ae0ff', water: '#3ab8ff', deep: '#7a4ae8', sheen: '200,240,255' },
    bridge: { x: 0, span: 36, width: 14, rise: 4, style: 'space' },
  },
  {
    // lilac stone-brick walls set with glowing cyan crystal, a hot pink and white floor, a cyan canal
    id: 12, name: 'Crystal Zone', strength: 1e10, ...span(11), ground: ['#ff3ad8', '#ffffff'], wall: '#c0a4f2', grass: '#d8c8ff', stone: '#5ae8ff',
    tint: '#a8d8ff', plain: true, nest: 'crystal',
    canal: { z: -7585, width: 16, wave: 12, edge: '#b8a8e8', edgeStone: '#ffffff', water: '#5ae8ff', deep: '#2ac8f0' },
    bridge: { x: 0, span: 36, width: 14, rise: 4, style: 'crystal' },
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
  1: [
    { id: 'meadow', name: 'Meadow Egg', rarity: 'Common', color: '#bff07a', spots: '#6cc93a', money: 12, weight: [1.2, 3.8] },
    { id: 'mushroom', name: 'Mushroom Egg', rarity: 'Common', color: '#ffffff', spots: '#e8332e', money: 18, weight: [1.5, 4.5] },
    { id: 'queenbee', name: 'Queen Bee Egg', rarity: 'Common', color: '#ffc928', spots: '#5a3a12', money: 25, weight: [2, 5.5] },
  ],
  2: [
    { id: 'sand', name: 'Sand Egg', rarity: 'Uncommon', color: '#f6dc96', spots: '#d39a4a', money: 60, weight: [3, 7] },
    { id: 'prickly', name: 'Prickly Egg', rarity: 'Rare', color: '#7fd65a', spots: '#e9ffe0', money: 120, weight: [4, 9.5] },
    { id: 'scorpion', name: 'Scorpion Egg', rarity: 'Rare', color: '#f2b24c', spots: '#9a561c', money: 180, weight: [6, 12] },
  ],
  3: [
    { id: 'frost', name: 'Frost Egg', rarity: 'Epic', color: '#eef8ff', spots: '#8fd2ff', money: 450, weight: [8, 16] },
    { id: 'glacier', name: 'Glacier Egg', rarity: 'Epic', color: '#9fdcff', spots: '#e8f8ff', money: 650, weight: [10, 20] },
    { id: 'yeti', name: 'Yeti Egg', rarity: 'Epic', color: '#ffffff', spots: '#7fb6e6', money: 900, weight: [12, 24] },
  ],
  4: [
    { id: 'shell', name: 'Shell Egg', rarity: 'Legendary', color: '#ffe0e6', spots: '#f49aae', money: 2_200, weight: [15, 30] },
    { id: 'pearl', name: 'Pearl Egg', rarity: 'Legendary', color: '#f6f4ff', spots: '#d8d0f4', money: 3_400, weight: [18, 34] },
    { id: 'kraken', name: 'Kraken Egg', rarity: 'Legendary', color: '#9a5ad8', spots: '#e85a6a', money: 5_000, weight: [22, 40] },
  ],
  5: [
    { id: 'amber', name: 'Amber Egg', rarity: 'Mythic', color: '#ffae22', spots: '#ffd86a', money: 12_000, weight: [30, 55] },
    { id: 'fossil', name: 'Fossil Egg', rarity: 'Mythic', color: '#f2ece0', spots: '#b8aa90', money: 18_000, weight: [35, 65] },
    { id: 'trex', name: 'T-Rex Egg', rarity: 'Mythic', color: '#5ac84a', spots: '#2f8a2a', money: 28_000, weight: [40, 80] },
  ],
  6: [
    { id: 'magma', name: 'Magma Egg', rarity: 'Cosmic', color: '#c8461a', spots: '#ffc21a', money: 65_000, weight: [50, 90] },
    { id: 'phoenix', name: 'Phoenix Egg', rarity: 'Cosmic', color: '#ffb21a', spots: '#ff5a10', money: 95_000, weight: [45, 85] },
  ],
  7: [
    { id: 'brimstone', name: 'Brimstone Egg', rarity: 'Secret', color: '#ff7a1a', spots: '#c8281a', money: 320_000, weight: [70, 130] },
    { id: 'bone', name: 'Bone Egg', rarity: 'Secret', color: '#f8f6f2', spots: '#9a9aa8', money: 480_000, weight: [80, 150] },
  ],
  8: [
    { id: 'blossom', name: 'Blossom Egg', rarity: 'Eternal', color: '#ffe4f2', spots: '#ff7fc0', money: 1_600_000, weight: [100, 180] },
    { id: 'lantern', name: 'Lantern Egg', rarity: 'Eternal', color: '#ff9a2a', spots: '#e85a10', money: 2_100_000, weight: [105, 190] },
    { id: 'kitsune', name: 'Kitsune Egg', rarity: 'Eternal', color: '#ffffff', spots: '#e0141e', money: 2_800_000, weight: [120, 210] },
  ],
  9: [
    { id: 'cloud', name: 'Cloud Egg', rarity: 'Divine', color: '#ffffff', spots: '#dce8ff', money: 7_000_000, weight: [150, 260] },
    { id: 'holo', name: 'Holo Egg', rarity: 'Divine', color: '#e8f0ff', spots: '#ffd8f4', money: 10_000_000, weight: [170, 290] },
  ],
  11: [
    { id: 'astropup', name: 'Astro Pup Egg', rarity: 'Divine', color: '#ffffff', spots: '#ff8a1a', money: 110_000_000, weight: [260, 440] },
    { id: 'solarlion', name: 'Solar Lion Egg', rarity: 'Divine', color: '#ffd23a', spots: '#ff8a1a', money: 150_000_000, weight: [280, 470] },
    { id: 'saucer', name: 'Saucer Alien Egg', rarity: 'Divine', color: '#8aff5a', spots: '#c8c8d8', money: 200_000_000, weight: [300, 500] },
  ],
  12: [
    { id: 'rubyrhino', name: 'Ruby Rhino Egg', rarity: 'Divine', color: '#ffffff', spots: '#e8284a', money: 600_000_000, weight: [380, 620] },
    { id: 'prismstag', name: 'Prism Stag Egg', rarity: 'Divine', color: '#e8e0ff', spots: '#5ae8ff', money: 850_000_000, weight: [400, 660] },
    { id: 'diamonddragon', name: 'Diamond Dragon Egg', rarity: 'Divine', color: '#d8f4ff', spots: '#b06aff', money: 1_200_000_000, weight: [450, 720] },
  ],
  10: [
    { id: 'lollipop', name: 'Lollipop Egg', rarity: 'Divine', color: '#ff5aa8', spots: '#5ac8ff', money: 30_000_000, weight: [200, 340] },
    { id: 'sprinkle', name: 'Sprinkle Egg', rarity: 'Divine', color: '#ffd8ec', spots: '#ff4a8a', money: 42_000_000, weight: [220, 380] },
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
