// What the Shop sells, laid out like the reference game's Shop, but paid for with the cash you earn in
// the game instead of real money. Money Packs can't be bought with money, so they cost Strength: you
// trade some of your strength for cash.
//
// Prices are set against what the game pays: Stage 1's pets earn about $10-$50/s each, so the
// cheapest things cost a few minutes of a full Stage 1 frame, and the dearest need the later stages.

// Game passes (permanent). Bought with cash, like everything in the game.
export const PASSES = [
  { id: 'cash', title: 'x2 Money', price: 60_000, theme: 'money', icon: 'cash' },
  { id: 'luck', title: 'x2 Luck', price: 400_000, theme: 'luck', icon: 'clover' },
  { id: 'goldbat', title: 'Golden Bat', price: 1_500_000, theme: 'bat', icon: 'goldbat', line: 'Reach further, hit harder!' },
  { id: 'megatrap', title: 'Mega Traps', price: 900_000, theme: 'trap', icon: 'trap', line: '5 traps, 6s hold!' },
];
// the Strength Multiplier card: a pass of its own (every bit of Strength you get is doubled)
export const STRENGTH_MULT = { id: 'strength', price: 250_000 };
// Server Luck: for 15 minutes every egg you open rolls twice and keeps the rarer pet
export const LUCK = { id: 'luck', minutes: 15, price: 50_000 };

// Packs: a pet, a Money boost and Strength in one. The Starter Pack can be bought once.
export const PACKS = [
  { id: 'starter', title: 'STARTER PACK!', tag: 'ONE-TIME', once: true, pet: { zone: 2, rarity: 'Rare' }, boost: { id: 'cash', mins: 30, label: 'x2 Money' }, strength: 150_000, price: 75_000, theme: 'aqua' },
  { id: 'pro', title: 'PRO PACK!', tag: 'POPULAR', pet: { zone: 4, rarity: 'Epic' }, boost: { id: 'cash', mins: 120, label: 'x2 Money' }, strength: 2_000_000, price: 2_500_000, theme: 'sky' },
  { id: 'secret', title: 'SECRET PACK!', tag: 'BEST VALUE', pet: { zone: 6, rarity: 'Legendary' }, boost: { id: 'cash3', mins: 120, label: 'x3 Money' }, strength: 100_000_000, price: 150_000_000, theme: 'violet' },
];

// The Crown Egg (limited time): opens into one of five rare pets, by chance
export const CROWN_EGG = {
  ends: Date.UTC(2027, 0, 1),
  pool: [
    { zone: 5, rarity: 'Epic', chance: 50 },
    { zone: 6, rarity: 'Epic', chance: 30 },
    { zone: 7, rarity: 'Legendary', chance: 14 },
    { zone: 8, rarity: 'Legendary', chance: 5 },
    { zone: 9, rarity: 'Mythic', chance: 1 },
  ],
  buys: [{ n: 10, price: 9_000_000, label: '10 Eggs' }, { n: 3, price: 3_000_000, label: '3 Eggs' }, { n: 1, price: 1_100_000, label: '1 Egg' }],
};

// Random Country: a random pet from any stage you have reached; dearer the further you have got
export const randomCountryPrice = (topZone) => Math.round(15_000 * Math.pow(4, Math.max(0, topZone - 1)));

// The old dumbbell levels (no longer sold: the lifting spot is gone). Kept for old saves' levels.
export const DUMBBELLS = [
  { name: 'Basic', perRep: 1, price: 0, plates: '#3a3a44', bar: '#c8c8d0' },
  { name: 'Desert', perRep: 5, price: 5_000, plates: '#e8843a', bar: '#ffd23a' },
  { name: 'Snow', perRep: 15, price: 60_000, plates: '#8fd4ff', bar: '#ffffff' },
  { name: 'Ocean', perRep: 50, price: 750_000, plates: '#2f86e0', bar: '#ff7fc8' },
  { name: 'Dino', perRep: 150, price: 12_000_000, plates: '#4cc63a', bar: '#f4f0d8' },
  { name: 'Volcano', perRep: 500, price: 1e9, plates: '#2e2048', bar: '#ff7a10' },
  { name: 'Underworld', perRep: 1_500, price: 1e10, plates: '#c8141e', bar: '#4a36a0' },
  { name: 'Sakura', perRep: 5_000, price: 1e11, plates: '#ff9ad2', bar: '#e0141e' },
  { name: 'Heaven', perRep: 15_000, price: 1e12, plates: '#ffffff', bar: '#ffd23a' },
  { name: 'Candy', perRep: 50_000, price: 1e13, plates: '#ff5aa8', bar: '#5ac8ff' },
  { name: 'Galaxy', perRep: 150_000, price: 1e14, plates: '#3a2ab0', bar: '#5ae0ff' },
  { name: 'Crystal', perRep: 500_000, price: 1e15, plates: '#c4a8f4', bar: '#5ae8ff' },
];

export const STRENGTH_PACKS = [
  { id: 's1', amount: 50_000, price: 75_000, art: 1 },
  { id: 's2', amount: 150_000, price: 200_000, art: 2 },
  { id: 's3', amount: 500_000, price: 600_000, art: 3 },
  { id: 's4', amount: 2_000_000, price: 2_200_000, art: 4 },
  { id: 's5', amount: 10_000_000, price: 10_000_000, art: 5 },
  { id: 's6', amount: 100_000_000, price: 80_000_000, art: 6 },
  { id: 's7', amount: 1_000_000_000, price: 650_000_000, art: 7 },
];

// paid in strength (💪), not cash
export const MONEY_PACKS = [
  { id: 'm1', amount: 10_000, strength: 5_000, art: 1 },
  { id: 'm2', amount: 100_000, strength: 40_000, art: 2 },
  { id: 'm3', amount: 1_000_000, strength: 350_000, art: 3 },
  { id: 'm4', amount: 10_000_000, strength: 3_000_000, art: 4 },
  { id: 'm5', amount: 100_000_000, strength: 25_000_000, art: 5 },
  { id: 'm6', amount: 1_000_000_000, strength: 200_000_000, art: 6 },
  { id: 'm7', amount: 10_000_000_000, strength: 1_600_000_000, art: 7 },
];

export const POTION_MINUTES = 15;
export const POTIONS = [
  { id: 'speed', mult: '1.25', label: 'WalkSpeed', price: 20_000, theme: 'blue' },
  { id: 'cash', mult: '2', label: 'Cash', price: 50_000, theme: 'green' },
  { id: 'strength', mult: '2', label: 'Strength', price: 40_000, theme: 'red' },
];

// The Christmas Shop stall
export const CHRISTMAS = [
  { id: 'xcash', title: '2X Money', kind: 'potion', potion: 'cash', mins: 30, price: 40_000, icon: 'cash', note: 'Lasts 30 mins' },
  { id: 'xstrength', title: '2X Strength', kind: 'potion', potion: 'strength', mins: 30, price: 30_000, icon: 'dumbbell', note: 'Lasts 30 mins' },
  { id: 'king', title: 'King Egg', kind: 'crown', price: 1_100_000, icon: 'kingegg' },
  { id: 'random', title: 'Random Country', kind: 'random', icon: 'mystery' },
  { id: 'goldbat', title: 'Golden Bat', kind: 'pass', price: 1_500_000, icon: 'goldbat', note: 'PERMANENT!' },
  { id: 'megatrap', title: 'Mega Traps', kind: 'pass', price: 900_000, icon: 'trap', note: 'PERMANENT!' },
];

// Selling a pet at the Sell stall pays this much
export const sellValue = (item) => Math.max(10, Math.round((item.money || 0) * 90));

// Codes: each works once.
export const CODES = {
  SMASH: { cash: 10_000, text: '+$10K!' },
  STEAL: { strength: 500, text: '+500 Strength!' },
  EGGS: { potion: 'strength', minutes: 5, text: 'x2 Strength for 5 minutes!' },
};

// Your frame: how many pets it holds at first, and what one more slot costs (each one dearer).
export const START_SLOTS = 5;

// Frame upgrades: the price of going from level n to n+1 (index n). Level 6 is the top.
export const FRAME_PRICES = [0, 2_500, 30_000, 400_000, 8_000_000, 120_000_000];
export const slotPrice = (bought) => Math.round(25_000 * Math.pow(3, bought));

// Playtime Gifts: unlocked by minutes played today (at, in seconds), each worth this much cash.
export const PLAYTIME_GIFTS = [
  [5, 2_800, 'pink'], [10, 4_200, 'pink'], [15, 5_600, 'pink'], [20, 8_400, 'orange'],
  [30, 11_200, 'orange'], [40, 16_900, 'orange'], [50, 22_500, 'orange'], [60, 28_200, 'red'],
  [90, 39_400, 'red'], [120, 56_400, 'red'], [165, 67_600, 'gold'], [210, 84_600, 'gold'],
].map(([min, cash, color]) => ({ at: min * 60, cash, color }));

// ---------------------------------------------------------------- Daily Rewards
// One reward a day, 7 days in a row (the popup opens by itself when you join and today's is waiting).
// Miss a day and the streak starts again from Day 1; after Day 7 it goes round again.
export const DAILY_REWARDS = [
  { day: 1, kind: 'boost', boost: 'cash', mins: 30, label: 'x2 Money 30m', icon: 'cash', theme: 'pink' },
  { day: 2, kind: 'pet', pet: 'Japan', label: 'Japan', theme: 'magenta' },
  { day: 3, kind: 'strength', amount: 100_000, label: '+100K Strength', icon: 'dumbbell', theme: 'cyan' },
  { day: 4, kind: 'boost', boost: 'cash3', mins: 120, label: 'x3 Money 2h', icon: 'cash', theme: 'cyan' },
  { day: 5, kind: 'pet', pet: 'China', label: 'China', theme: 'orange' },
  { day: 6, kind: 'strength', amount: 500_000, label: '+500K Strength', icon: 'dumbbell', theme: 'orange' },
  { day: 7, kind: 'pet', pet: 'India', label: 'Divine India', theme: 'grand' },
];

// ---------------------------------------------------------------- the Trail Shop (by the right stall)
// A trail streams out behind you as you run. mult: every bit of Strength you gain is multiplied by it.
// (The ids are the old auras', so trails bought before carry over.)
export const AURA_SHOP = [
  { id: 'meadow', name: 'Grey Trail', rarity: 'Common', mult: 1.5, price: 100, bg: ['#e8eaf0', '#9aa0ac'], colors: ['#ffffff', '#c8ccd8'] },
  { id: 'jungle', name: 'Green Trail', rarity: 'Uncommon', mult: 2, price: 5_000, bg: ['#a8ff8a', '#3fd83a'], colors: ['#c8ff9a', '#5ae84a'] },
  { id: 'pharaoh', name: 'Blue Trail', rarity: 'Rare', mult: 2.5, price: 75_000, bg: ['#a8e8ff', '#3aa8f0'], colors: ['#bff0ff', '#4ab8ff'] },
  { id: 'frost', name: 'Purple Trail', rarity: 'Epic', mult: 3, price: 1_500_000, bg: ['#f0c8ff', '#a86af8'], colors: ['#f8d8ff', '#b07aff'] },
  { id: 'tidal', name: 'Gold Trail', rarity: 'Legendary', mult: 3.5, price: 30_000_000, bg: ['#fff4b0', '#ffc928'], colors: ['#fff8c8', '#ffd23a'] },
  { id: 'primal', name: 'Red Trail', rarity: 'Mythic', mult: 4, price: 750_000_000, bg: ['#ffc880', '#ff4a3a'], colors: ['#ffd88a', '#ff4a3a'] },
  { id: 'magma', name: 'Cosmic Trail', rarity: 'Cosmic', mult: 5, price: 20e9, bg: ['#c8e8ff', '#6a7aff'], colors: ['#d8f0ff', '#7a8aff'] },
  { id: 'hellfire', name: 'Rainbow Trail', rarity: 'Secret', mult: 7, price: 500e9, bg: ['#5affc8', '#ff8ad8'], colors: ['#ff5a5a', '#ffd23a', '#5aff7a', '#5ac8ff', '#c86aff'] },
  { id: 'sakura', name: 'Ice Trail', rarity: 'Eternal', mult: 10, price: 12.5e12, bg: ['#ffffff', '#9ae8ff'], colors: ['#ffffff', '#a8f0ff'] },
  { id: 'heaven', name: 'Shadow Trail', rarity: 'Divine', mult: 14, price: 300e12, bg: ['#c86aff', '#3a3448'], colors: ['#e8b8ff', '#4a4058'] },
  { id: 'candy', name: 'Aurora Trail', rarity: 'Celestial', mult: 20, price: 5e15, bg: ['#ffb8f0', '#5affe8'], colors: ['#ffc8f0', '#a8b8ff', '#5affe8'] },
];
export const AURA_BY_ID = Object.fromEntries(AURA_SHOP.map((a) => [a.id, a]));
