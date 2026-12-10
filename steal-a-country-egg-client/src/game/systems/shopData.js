// What the Shop sells, laid out like the reference game's Shop, but paid for with the cash you earn in
// the game instead of real money. Money Packs can't be bought with money, so they cost Strength: you
// trade some of your strength for cash.
//
// Prices are set against what the game pays: Stage 1's pets earn about $10-$50/s each, so the
// cheapest things cost a few minutes of a full Stage 1 frame, and the dearest need the later stages.

export const PASSES = [
  { id: 'swing', title: 'x2 Swing', line1: 'Swing hammer', line2: ['2x', ' Faster!'], price: 25_000, theme: 'blue', art: 'hammer' },
  { id: 'cash', title: 'x2 Cash', line1: '', line2: ['Earn ', '2x', ' Money!'], price: 60_000, theme: 'green', art: 'cash' },
];

// The dumbbell: each level adds this much strength to every hammer hit ("per rep").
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
  { id: 's1', amount: 150_000, price: 250_000, art: 'one' },
  { id: 's2', amount: 1_000_000, price: 1_500_000, art: 'two', tag: 'BEST SELLING!' },
  { id: 's3', amount: 10_000_000, price: 12_000_000, art: 'three' },
  { id: 's4', amount: 50_000_000, price: 50_000_000, art: 'pile' },
  { id: 's5', amount: 250_000_000, price: 200_000_000, art: 'rack' },
  { id: 's6', amount: 1_000_000_000, price: 650_000_000, art: 'chest', tag: 'BEST DEAL!' },
];

// paid in strength (💪), not cash
export const MONEY_PACKS = [
  { id: 'm1', amount: 100_000, strength: 50_000, art: 'stack' },
  { id: 'm2', amount: 500_000, strength: 200_000, art: 'stacks' },
  { id: 'm3', amount: 2_000_000, strength: 700_000, art: 'heap' },
  { id: 'm4', amount: 20_000_000, strength: 6_000_000, art: 'bag', wide: true },
  { id: 'm5', amount: 100_000_000, strength: 25_000_000, art: 'treasure', wide: true },
];

export const POTION_MINUTES = 15;
export const POTIONS = [
  { id: 'speed', mult: '1.25', label: 'WalkSpeed', price: 20_000, theme: 'blue' },
  { id: 'cash', mult: '2', label: 'Cash', price: 50_000, theme: 'green' },
  { id: 'strength', mult: '2', label: 'Strength', price: 40_000, theme: 'red' },
];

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

// ---------------------------------------------------------------- the Hammer Shop (by the Starting Place's left stall)
// damage: what one hit takes off an egg (plus a little from your Strength). Each stage's eggs are as
// tough as that stage's hammer hits (ZONE_HP), so a better hammer is how you break later eggs quickly.
// bg: the card's colours; the 3D model is built in entities/Hammer.js.
export const HAMMER_SHOP = [
  { id: 'starter', name: 'Starter Hammer', rarity: 'Common', damage: 5, price: 0, bg: ['#7ad83a', '#2f9a2a'] },
  { id: 'tiki', name: 'Tiki Hammer', rarity: 'Uncommon', damage: 50, price: 2_500, bg: ['#3ad8a0', '#1a7a5a'] },
  { id: 'gorilla', name: 'Gorilla Fist Hammer', rarity: 'Uncommon', damage: 225, price: 155_000, bg: ['#c8a83a', '#3a8a3a'] },
  { id: 'scarab', name: 'Scarab Hammer', rarity: 'Rare', damage: 4_500, price: 7_500_000, bg: ['#3ab8c8', '#e8b83a'] },
  { id: 'frost', name: 'Frost Hammer', rarity: 'Epic', damage: 20_500, price: 36_000_000, bg: ['#8ad0ff', '#2a6ad8'] },
  { id: 'narwhal', name: 'Narwhal Hammer', rarity: 'Epic', damage: 92_300, price: 110_000_000, bg: ['#c8f4ff', '#3ab8d8'] },
  { id: 'coral', name: 'Coral Hammer', rarity: 'Legendary', damage: 415_000, price: 470_000_000, bg: ['#3a8af0', '#1a3aa8'] },
  { id: 'megalodon', name: 'Megalodon Hammer', rarity: 'Legendary', damage: 1_800_000, price: 1_500_000_000, bg: ['#e8f4ff', '#2a5ad8'] },
  { id: 'fossil', name: 'Fossil Hammer', rarity: 'Mythic', damage: 8_400_000, price: 6_300_000_000, bg: ['#ffa83a', '#e83a4a'] },
  { id: 'magma', name: 'Magma Hammer', rarity: 'Cosmic', damage: 38_000_000, price: 27e9, bg: ['#ff6a1a', '#8a1a0a'] },
  { id: 'hellfire', name: 'Hellfire Hammer', rarity: 'Secret', damage: 170_000_000, price: 120e9, bg: ['#8a0a1a', '#1a0a10'] },
  { id: 'blossom', name: 'Blossom Hammer', rarity: 'Eternal', damage: 760_000_000, price: 520e9, bg: ['#ffb0d8', '#e85aa0'] },
  { id: 'halo', name: 'Halo Hammer', rarity: 'Divine', damage: 3.4e9, price: 2.3e12, bg: ['#fff4c0', '#ffc23a'] },
  { id: 'candy', name: 'Candy Hammer', rarity: 'Divine', damage: 15e9, price: 10e12, bg: ['#ff8ad0', '#5ac8ff'] },
  { id: 'galaxy', name: 'Galaxy Hammer', rarity: 'Divine', damage: 68e9, price: 45e12, bg: ['#6a3ad8', '#1a0a4a'] },
  { id: 'crystal', name: 'Crystal Hammer', rarity: 'Divine', damage: 300e9, price: 200e12, bg: ['#c8b8ff', '#5ae8ff'] },
];
export const HAMMER_BY_ID = Object.fromEntries(HAMMER_SHOP.map((h) => [h.id, h]));

// How tough each stage's eggs are: the damage of the hammer meant for that stage (an egg takes about
// 8 to 30 of its hits). Stage 1 is the Starter Hammer's.
export const ZONE_HP = [5, 225, 4_500, 20_500, 415_000, 8_400_000, 38e6, 170e6, 760e6, 3.4e9, 15e9, 68e9];

// ---------------------------------------------------------------- the Aura Shop (by the right stall)
// mult: every bit of Strength you gain (lifting and hitting) is multiplied by it. colors: its flames.
export const AURA_SHOP = [
  { id: 'meadow', name: 'Meadow Aura', rarity: 'Common', mult: 1.5, price: 5_000, bg: ['#7ad83a', '#2f9a2a'], colors: ['#8aff5a', '#d8ff9a', '#3fd83a'] },
  { id: 'jungle', name: 'Jungle Aura', rarity: 'Uncommon', mult: 2, price: 300_000, bg: ['#3ad8a0', '#1a7a5a'], colors: ['#3ae8a8', '#a8ffe0', '#1fb878'] },
  { id: 'pharaoh', name: 'Pharaoh Aura', rarity: 'Rare', mult: 2.5, price: 4_400_000, bg: ['#ffd23a', '#e89a1a'], colors: ['#ffd23a', '#fff2a8', '#ffae1a'] },
  { id: 'frost', name: 'Frost Aura', rarity: 'Epic', mult: 3, price: 57_000_000, bg: ['#a8dcff', '#3a8ae8'], colors: ['#ffffff', '#bfe8ff', '#7ad0ff'] },
  { id: 'tidal', name: 'Tidal Aura', rarity: 'Legendary', mult: 3.5, price: 830_000_000, bg: ['#3ab0ff', '#1a4ab8'], colors: ['#5ae0ff', '#2a9aff', '#d8f8ff'] },
  { id: 'primal', name: 'Primal Aura', rarity: 'Mythic', mult: 4, price: 11e9, bg: ['#ff9a2a', '#d8641a'], colors: ['#ff9a2a', '#ffd23a', '#ff5a1a'] },
  { id: 'magma', name: 'Magma Aura', rarity: 'Cosmic', mult: 5, price: 170e9, bg: ['#ff3a2a', '#8a0a0a'], colors: ['#ff3a1a', '#ff8a1a', '#ffd23a'] },
  { id: 'hellfire', name: 'Hellfire Aura', rarity: 'Secret', mult: 7, price: 2.2e12, bg: ['#6a0a14', '#1a0408'], colors: ['#ff1a3a', '#ff5a6a', '#8a0a1a'] },
  { id: 'sakura', name: 'Sakura Aura', rarity: 'Eternal', mult: 10, price: 28e12, bg: ['#ff8ac8', '#e84a98'], colors: ['#ffffff', '#ffc0e0', '#ff7ab8'] },
  { id: 'heaven', name: 'Heaven Aura', rarity: 'Divine', mult: 14, price: 360e12, bg: ['#fff8d8', '#ffc83a'], colors: ['#fff4c0', '#ffffff', '#ffd23a'] },
  { id: 'candy', name: 'Candy Aura', rarity: 'Divine', mult: 20, price: 4.6e15, bg: ['#ff8ad0', '#5ac8ff'], colors: ['#ff5aa8', '#5ac8ff', '#ffd23a'] },
  { id: 'galaxy', name: 'Galaxy Aura', rarity: 'Divine', mult: 28, price: 60e15, bg: ['#5a2ab8', '#120830'], colors: ['#8a5aff', '#5ae0ff', '#ff5ad8'] },
  { id: 'crystal', name: 'Crystal Aura', rarity: 'Divine', mult: 40, price: 800e15, bg: ['#d8c8ff', '#5ae8ff'], colors: ['#c8b8ff', '#5ae8ff', '#ffffff'] },
];
export const AURA_BY_ID = Object.fromEntries(AURA_SHOP.map((a) => [a.id, a]));
