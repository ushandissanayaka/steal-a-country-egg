// Every UI icon drawn ahead of time, in the game's spare moments after it starts (see scheduleIcon in
// iconRenderer.js), so panels open with their pictures already there. HUD icons first, then the
// shop's, then the eggs and countries.

import { ZONE_EGGS } from '../shared/gameData.js';
import { PET_BY_NAME } from '../game/entities/Pets.js';
import { BAT_SKINS } from '../game/entities/Weapons.js';
import * as SHOP from '../game/systems/shopData.js';
import { preloadIcon3d } from './icons3d.js';
import { preloadPetIcon } from './petIcons.js';

const FIRST = ['cash', 'egg', 'globe', 'cart', 'book', 'gift', 'mystery', 'fitness', 'dumbbell', 'trap', 'bat:wood',
  'crown', 'pin', 'clover', 'coin', 'kingegg', 'goldbat'];

export function warmIcons() {
  const names = new Set(FIRST);
  for (let i = 1; i <= 7; i++) { names.add(`strength:${i}`); names.add(`money:${i}`); }
  // any `icon` named in the shop data (passes, daily rewards, gifts...)
  const scan = (v) => {
    if (Array.isArray(v)) v.forEach(scan);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'icon' && typeof x === 'string') names.add(x); else scan(x); }
  };
  scan(Object.values(SHOP));
  for (const it of SHOP.AURA_SHOP || []) names.add(`trail:${it.colors[0]},${it.colors[it.colors.length - 1]}`);
  for (const skin of Object.keys(BAT_SKINS)) names.add(`bat:${skin}`);
  for (const [z, list] of Object.entries(ZONE_EGGS)) for (const k of list) names.add(`eggkind:${z}.${k.id}`);
  for (const n of names) preloadIcon3d(n);
  for (const n of Object.keys(PET_BY_NAME)) preloadPetIcon(n);
}
