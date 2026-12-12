// The egg hunt, as in the reference video:
//  1. Go up to an egg and hold E (or the E button): the ring fills and the egg cracks open.
//  2. It shatters and a pet stands where it was, still as a statue, with its name,
//     rarity, $/s and weight over it and "E Take". Some are bigger than you, some smaller.
//  3. Press E (or the button) and you climb on its back and ride it. The stage's guardian gets angry
//     and chases you, kicking up dust and stones as it runs.
//  4. If your strength is more than the egg's (the 💪 on its label) you outrun it to the Safe Zone
//     (the Starting Place). If not, it catches you: it strikes, you fall, the pet is lost, and you
//     get up again where you fell.
//  5. Ride into the Safe Zone and the pet is collected: it leaves the world and waits in your bag at
//     the bottom of the screen.
//  6. Walk into your base (your frame) and the pet comes into your hands; click inside the frame to
//     put it down there (or click its slot at the bottom). It only goes down inside the frame. Placed
//     pets walk about in it and earn their $/s.

import * as THREE from 'three';
import { ZONES, ZONE_EGGS, PLAZA, WORLD, PLOT, inPen, plotToWorld, formatMoney, RARITY_COLOR } from '../../shared/gameData.js';
import { buildPet, animatePet, rollPet, RARITY_MULT, ZONE_PETS, PET_BY_NAME, ballFor } from '../entities/Pets.js';
import { makeEggMesh, EGG_HEIGHT } from '../entities/EggSpawner.js';
import { MILL_RATE, MILL_MAX } from '../entities/Treadmill.js';
import { AURA_BY_ID } from './shopData.js';
import { TrailFx as AuraFx } from '../entities/Trail.js';
import { BAT_SKINS, BAT_FOR_ZONE } from '../entities/Weapons.js';
import { sound } from './Sound.js';
import { Guide, TUTORIAL_DONE } from './Guide.js';
import { DAILY_REWARDS, PLAYTIME_GIFTS, PASSES, STRENGTH_PACKS, MONEY_PACKS, POTIONS, POTION_MINUTES, CODES, START_SLOTS, slotPrice, STRENGTH_MULT, LUCK, PACKS, CROWN_EGG, CHRISTMAS, randomCountryPrice, sellValue } from './shopData.js';
import { Guardian } from '../util/stageKit.js';
import { makeBillboard, makeTextPlane } from '../util/canvasText.js';
export const FRAME_SLOTS = 2; // pets each frame level adds
// Titans: hatch out of Titan Eggs, standing taller than the stage walls. In your frame they stand
// TITAN_PEN times a normal pet's size.
export const TITAN_PEN = 4.5;
// what the protectors shout while they chase you
const SHOUTS = {
  start: ['STOP, THIEF!', 'HEY! STOP!', 'STOP RIGHT THERE!', 'GIVE THAT BACK!'],
  chase: ['COME BACK HERE!', 'STOP!', 'YOU CAN\'T ESCAPE!', 'STOP, THIEF!', 'DROP IT!', 'GET BACK HERE!'],
  close: ['I\'VE GOT YOU NOW!', 'STOP!', 'GIVE IT BACK!', 'ALMOST GOT YOU!'],
  lunge: ['GOTCHA!', 'HYAAH!'],
  caught: ['GOTCHA!', 'HA! GOT YOU!', 'NOT SO FAST!'],
  escaped: ['NEXT TIME, THIEF!', 'GRRR... NEXT TIME!', 'I\'LL GET YOU NEXT TIME!'],
};
const penScale = (item) => (item.titan ? TITAN_PEN : item.pet?.species === 'ball' ? Math.min(item.scale, 3.6) : Math.min(item.scale, 1.8));
// An egg hatches in your frame HATCH_SECS after you put it down.
export const HATCH_SECS = 30;
// How big a country ball comes out: even the smallest stands taller than you; heavier eggs and later
// stages give bigger ones, and now and then one comes out extra large.
export function ballScale(wf, zoneId, titan) {
  if (titan) return 3.4;
  let s = 1.3 + wf * 0.8 + Math.min(0.6, (zoneId - 1) * 0.06);
  if (Math.random() < 0.14) s *= 1.45;
  return +s.toFixed(2);
}
export const sizeName = (item) => (item.titan ? 'TITAN' : item.scale < 1.7 ? 'Small' : item.scale < 2.2 ? 'Medium' : item.scale < 2.8 ? 'Large' : 'HUGE');
const TAG_Y = 5.9;
// the colours of an egg kind's flag (for the bits it bursts into)
function eggColors(kind) {
  const f = kind.flag || {};
  return [...(f.h || f.v || f.disc || f.diamond || [f.bg, f.cross].filter(Boolean)), kind.color, kind.spots, '#ffffff'].filter(Boolean);
}
// how tall a pet's model is at scale 1 (for sizing titans and placing labels over heads)
const petHeight = (mesh) => new THREE.Box3().setFromObject(mesh).max.y || 5;
import { glowTexture } from '../util/realistic.js';
import { bloxity } from '../../bloxity/bloxity.js';

const RIDE_SPEED = 34;
const DEFAULT_PEN = 3; // the middle pen of the back row, until the server gives you one

let uidSeq = 1;

const PROMPT_AT = new THREE.Vector3();

export class EggHunt {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.world = game.world;
    this.player = game.player;
    this.ui = game.ui;
    this.wild = [];    // hatched pets standing in the world
    this.bag = [];     // pets brought to the Safe Zone, waiting to be placed
    this.placed = [];  // pets in your base
    this.riding = null;
    this.chase = null;
    this.carry = null;      // the egg on your head: { kind, zone, weight, money, power, wf, titan, mesh, safe }
    this.incubating = [];   // eggs in your frame, hatching
    this.millLevel = 1;     // your treadmill's level (1..MILL_MAX)
    this.millGain = 0;      // Strength gained on it, waiting to pop up // { g, zoneId, power, strong, attackT, struck }
    this.returning = [];
    this.dust = [];
    this.stats = { strength: 28, multiplier: 1, cash: 0, income: 0, friendBoost: 0 };
    this.gifts = { start: Date.now(), secs: 0, claimed: [] }; // today's playtime and the gifts taken
    this.daily = { day: 0, last: 0 }; // Daily Rewards: days claimed in this streak, and when the last was
    // what you have bought, and the Pet Index
    this.passes = {};          // id -> true
    this.potions = {};         // id -> seconds left
    this.dumbbell = 0;         // level in DUMBBELLS
    this.slotsBought = 0;
    this.codesUsed = new Set();
    this.index = {};           // pet name -> { count, max, min, claimed }
    this.zoneClaimed = {};     // zone id -> true
    this.bats = new Set(['wood']); // bat skins you own (one per stage completed), and the one you hold
    this.bat = 'wood';
    this.auras = new Set();    // auras you own, and the one you wear ('' = none)
    this.aura = '';
    this.auraFx = null;
    this.atShop = {};
    this.tutorial = 0;         // the tutorial's step (see Guide.js); TUTORIAL_DONE once finished
    this.takeFill = 0;         // holding E: 0..1, at 1 you climb onto the pet
    this.touchHold = false;          // which shop stall you are standing at (its popup opened by itself)
    this.uiT = 0;

    // your base: its pen, and its name painted on the ground
    this.baseLabel = makeTextPlane([{ text: 'Your Base', size: 64, fill: '#ffe14a', stroke: 'rgba(0,0,0,0.45)' }], 6);
    this.setPen(DEFAULT_PEN);
    this.guide = new Guide(this);

    // the pet in your hands while you are in your base
    this.held = null;
    this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.push({ stats: { ...this.stats } });
  }

  // Which frame is yours (the server gives each player a free one). Your pets move there with you.
  setPen(index) {
    if (this.pen) { this.pen.label.visible = true; this.world.pens.setOwner(this.penIndex, null); this.pen.mill?.setLevel(1); }
    this.penIndex = index;
    this.pen = this.world.pens.pens[index];
    const lbl = this.pen.label;
    this.baseLabel.rotation.copy(lbl.rotation);
    this.baseLabel.position.copy(lbl.position);
    lbl.parent.add(this.baseLabel);
    lbl.visible = false;
    this.applyLevels();
    this.showMyPin();
    for (const p of this.placed) { const s = this.randomPenSpot(); p.mesh.position.set(s.x, this.penHeight(), s.z); p.target = null; }
  }

  // Your location pin over your frame: your profile picture and name.
  showMyPin() {
    this.world.pens.setOwner(this.penIndex, { name: bloxity.displayName?.() || 'You', pfp: bloxity.pfp?.() || '', mine: true });
  }

  // Your frame as its level is: the frame stands higher (with your pets on it).
  penHeight() { return this.world.pens.heightOf(this.penIndex); }
  applyLevels() {
    const pens = this.world.pens;
    pens.setLevel(this.penIndex, this.game.levels.pen[this.penIndex] || 1);
    pens.pens[this.penIndex]?.mill?.setLevel(this.millLevel);
    this.baseLabel.position.copy(this.pen.label.position);
    const h = this.penHeight();
    for (const p of this.placed) p.mesh.position.y = h;
    this.game.refreshBoards?.();
  }

  // ------------------------------------------------------------------ saving

  // Everything to keep: strength, cash, what you bought, the Pet Index, and every pet you own.
  snapshot() {
    const item = (b) => ({ uid: b.uid, name: b.pet.name, scale: b.scale, titan: !!b.titan, money: b.money, weight: b.weight });
    const index = {};
    for (const [k, r] of Object.entries(this.index)) index[k] = { ...r, min: Number.isFinite(r.min) ? r.min : r.max };
    return {
      strength: this.stats.strength, cash: this.stats.cash,
      passes: { ...this.passes }, potions: { ...this.potions }, dumbbell: this.dumbbell, slotsBought: this.slotsBought,
      penLevel: this.game.levels.pen[this.penIndex] || 1, millLevel: this.millLevel,
      auras: [...this.auras], aura: this.aura, tutorial: this.tutorial, stolen: this.stolen || 0, bats: [...this.bats], bat: this.bat,
      codesUsed: [...this.codesUsed], index, zoneClaimed: { ...this.zoneClaimed },
      income: this.stats.income, savedAt: Date.now(),
      gifts: { start: this.gifts.start, secs: this.gifts.secs, claimed: [...this.gifts.claimed] },
      daily: { ...this.daily },
      bag: this.bag.map(item),
      placed: this.placed.map((p) => ({ ...item(p), x: p.mesh.position.x, z: p.mesh.position.z })),
      incubating: this.incubating.map((i) => ({ kind: i.kind.id, zone: i.zoneId, weight: i.weight, money: i.money, power: i.power, wf: i.wf, titan: !!i.titan, x: i.x, z: i.z, readyAt: i.readyAt })),
    };
  }

  // Back where you left off: your progress as it was saved.
  loadProfile(d) {
    if (!d) { this.syncDaily(true); return; }
    for (const p of this.placed) { this.scene.remove(p.mesh); this.scene.remove(p.label); }
    this.placed = [];
    this.stats.strength = d.strength ?? this.stats.strength;
    this.stats.cash = d.cash ?? 0;
    this.passes = { ...(d.passes || {}) };
    this.potions = { ...(d.potions || {}) };
    this.dumbbell = d.dumbbell || 0;
    this.slotsBought = d.slotsBought || 0;
    this.game.levels.pen[this.penIndex] = Math.min(6, d.penLevel || 1);
    this.millLevel = Math.max(1, Math.min(MILL_MAX, d.millLevel || 1));
    this.codesUsed = new Set(d.codesUsed || []);
    this.auras = new Set((d.auras || []).filter((id) => AURA_BY_ID[id]));
    this.aura = this.auras.has(d.aura) ? d.aura : '';
    this.bats = new Set(['wood', ...(d.bats || []).filter((b) => BAT_SKINS[b])]);
    this.bat = this.bats.has(d.bat) ? d.bat : 'wood';
    this.game.tools?.skinChanged();
    this.applyGear();
    // the tutorial carries on where it was (players from before it existed, with pets placed, skip it)
    this.tutorial = Number.isFinite(d.tutorial) ? d.tutorial : (d.placed?.length ? TUTORIAL_DONE : 0);
    this.stolen = Number(d.stolen) || 0; // eggs stolen all-time (the server awards the achievements from it)
    this.index = {};
    for (const [k, r] of Object.entries(d.index || {})) if (PET_BY_NAME[k]) this.index[k] = { ...r };
    this.zoneClaimed = { ...(d.zoneClaimed || {}) };
    if (d.gifts?.start) this.gifts = { start: d.gifts.start, secs: d.gifts.secs || 0, claimed: [...(d.gifts.claimed || [])] };
    this.resetGiftsIfNewDay();
    this.daily = { day: Math.min(7, d.daily?.day || 0), last: d.daily?.last || 0 };
    // Offline Cash: what your frame earned while you were away (up to 12 hours), to claim
    const away = Math.min(12 * 3600, Math.max(0, (Date.now() - (d.savedAt || Date.now())) / 1000));
    const amount = Math.floor(away * ((d.income || 0) + 10));
    if (away > 60 && amount > 0) this.push({ offline: { amount, away, price: Math.ceil(amount / 2) } });
    const revive = (b) => (PET_BY_NAME[b.name] ? { uid: b.uid || uidSeq++, pet: PET_BY_NAME[b.name], scale: b.scale || 1, titan: !!b.titan, money: b.money || 0, weight: b.weight || 1 } : null);
    this.bag = (d.bag || []).map(revive).filter(Boolean);
    for (const b of d.placed || []) {
      const item = revive(b);
      if (!item) continue;
      this.bag.push(item);
      const s = this.inMyPen(b.x, b.z, -6) ? b : this.randomPenSpot();
      this.place(item, s.x, s.z, true);
    }
    for (const i of this.incubating) this.removeIncubator(i);
    this.incubating = [];
    for (const d2 of d.incubating || []) {
      const kind = (ZONE_EGGS[d2.zone] || []).find((k) => k.id === d2.kind);
      if (kind) this.addIncubator({ ...d2, kind, zoneId: d2.zone, x: this.inMyPen(d2.x, d2.z, -6) ? d2.x : this.randomPenSpot().x, z: this.inMyPen(d2.x, d2.z, -6) ? d2.z : this.randomPenSpot().z });
    }
    uidSeq = Math.max(uidSeq, ...[...this.bag, ...this.placed].map((b) => b.uid + 1), uidSeq);
    this.applyLevels();
    this.push({ stats: { ...this.stats } });
    this.syncBag();
    this.syncDaily(true);
  }

  push(patch) { this.ui.set(patch); }
  toast(text, color = '#ffffff') { this.ui.set({ toast: { text, color, at: Date.now() } }); }
  get pos() { return this.player.body.pos; }

  // ------------------------------------------------------------------ opening eggs

  // The closest egg you are standing next to (to hold E on), with its spawner.
  nearestEgg() {
    if (this.player.deadT > 0 || this.riding || this.held || this.carry) return null;
    const p = this.pos;
    let best = null, bd = Infinity;
    for (const sp of this.world.spawners()) {
      for (const e of sp.hittable()) {
        const d = Math.hypot(e.x - p.x, e.z - p.z) - 4.4 * e.grow;
        if (d < 7 && d < bd) { best = { e, sp }; bd = d; }
      }
    }
    return best;
  }

  // The ring filled while holding E next to an egg: it cracks open and its pet comes out.
  // (Now the egg is lifted whole onto your head instead: see liftEgg.)
  openEgg({ e, sp }) { this.liftEgg({ e, sp }); }

  // ------------------------------------------------------------------ stealing an egg

  // The ring filled: up comes the egg onto your head, and its protector wakes up raging.
  liftEgg({ e, sp }) {
    if (e.broken || this.carry) return;
    this.player.ry = Math.atan2(e.x - this.pos.x, e.z - this.pos.z);
    sp.lift(e);
    const c = this.carryEgg({ kind: e.kind, zone: sp.zone, weight: e.weight, money: e.money, power: e.power, wf: e.wf ?? Math.random(), titan: !!e.titan });
    // everyone in the room sees it leave its nest
    this.game.net?.sendHatch?.({ uid: c.uid, lift: true, name: 'egg:' + e.kind.id, zone: sp.zone.id, egg: sp.eggs.indexOf(e), titan: c.titan, scale: 1, money: c.money, weight: c.weight, power: c.power, x: e.x, z: e.z });
  }

  // An egg goes up onto your head (from its nest, or off the ground): hands up, holding it high.
  carryEgg(d, netId = null) {
    const mesh = makeEggMesh(d.kind);
    mesh.scale.setScalar(d.titan ? 0.48 : 0.36);
    this.scene.add(mesh);
    this.player.avatar.holding = true;
    this.player.avatar.holdAngle = -3.05;
    if (this.player.tag) this.player.tag.position.y = TAG_Y + EGG_HEIGHT * mesh.scale.y + 0.6;
    this.carry = { ...d, mesh, uid: uidSeq++, netId, safe: this.pos.z > WORLD.lineZ };
    this.dropHeld();
    sound.hit(0.5);
    this.game.net?.show?.({ carry: d.zone.id + ':' + d.kind.id });
    if (!this.carry.safe) this.startChase(d.zone, d.power, d.titan);
    return this.carry;
  }

  // the egg comes off your head (placed, dropped, lost)
  clearCarry() {
    const c = this.carry;
    if (!c) return null;
    this.scene.remove(c.mesh);
    this.carry = null;
    this.player.avatar.holding = false;
    this.player.avatar.holdAngle = undefined;
    if (this.player.tag) this.player.tag.position.y = TAG_Y;
    this.game.net?.show?.({ carry: '' });
    return c;
  }

  // The protector of the egg's stage wakes up, turns red with rage and comes after you.
  startChase(zone, power, titan) {
    const g = this.world.guardianFor(zone.id);
    const strong = this.stats.strength > power;
    if (g) {
      this.returning = this.returning.filter((r) => r.g !== g);
      if (!g.hunted) g.home = g.pos.clone();
      g.hunted = true;
      g.setAngry?.(true);
      this.chase = { g, zoneId: zone.id, power, strong, attackT: 0, struck: false, roarT: 2.4 };
      this.shout(g, 'start');
    }
    this.toast(strong ? 'The protector woke up! RUN to the Safe Zone!' : `Too weak (💪 ${formatMoney(power).slice(1)} needed)! RUN!`, strong ? '#ffd23a' : '#ff6a5a');
  }

  // Into the Safe Zone with a stolen egg: confetti everywhere, the protector gives up.
  celebrate(c) {
    this.stolen = (this.stolen || 0) + 1;
    if (this.chase) this.shout(this.chase.g, 'escaped', Math.hypot(this.chase.g.pos.x - this.pos.x, this.chase.g.pos.z - this.pos.z));
    this.endChase();
    sound.coins(16);
    const p = this.pos;
    const cols = ['#ff3a5a', '#ffd23a', '#3ad85a', '#3a9aff', '#c86aff', '#ff8a2a', '#ffffff', ...eggColors(c.kind)];
    const pieces = Math.round(46 * (this.game.quality?.settings?.fx ?? 1)); // fewer on slow devices
    for (let k = 0; k < pieces; k++) {
      const s = 0.5 + Math.random() * 0.5;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.2, s), new THREE.MeshBasicMaterial({ color: cols[k % cols.length] }));
      m.position.set(p.x, p.y + 9, p.z);
      const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 14;
      this.scene.add(m);
      this.dust.push({ m, t: 0, life: 2.4, v: new THREE.Vector3(Math.cos(a) * sp, 18 + Math.random() * 18, Math.sin(a) * sp), stone: true });
    }
    this.push({ win: { at: Date.now(), title: 'EGG STOLEN!', sub: c.kind.name, rarity: c.kind.rarity, color: RARITY_COLOR[c.kind.rarity] || '#ffffff' } });
    this.toast(`${c.kind.name} is safe! Take it to your frame 🏡`, '#8cff5a');
  }

  // Hit by a bat with an egg on your head: it falls off and lies on the ground for anyone to grab.
  dropCarry(fromX, fromZ) {
    const c = this.clearCarry();
    if (!c) return false;
    this.endChase();
    const a = Math.atan2(this.pos.x - fromX, this.pos.z - fromZ);
    const x = this.pos.x + Math.sin(a) * 5, z = this.pos.z + Math.cos(a) * 5;
    const w = this.spawnLooseEgg({ ...c, x, z });
    this.game.net?.sendHatch?.({ uid: w.uid, drop: true, name: 'egg:' + c.kind.id, zone: c.zone.id, egg: 0, titan: c.titan, scale: 1, money: c.money, weight: c.weight, power: c.power, x, z });
    this.toast('You dropped the egg!', '#ff6a5a');
    return true;
  }

  // Batted with an egg on your head: it flies off onto the head of the player who hit you (toId).
  giveCarry(toId, name) {
    const c = this.clearCarry();
    if (!c) return false;
    this.endChase();
    this.poof(c.mesh.position, 0.5);
    this.game.net?.giveEgg?.(toId, { k: c.kind.id, z: c.zone.id, weight: c.weight, money: c.money, power: c.power, wf: c.wf, titan: !!c.titan, x: this.pos.x, y: this.pos.y, zz: this.pos.z });
    this.toast(`💥 ${name || 'A player'} knocked the egg off your head and stole it!`, '#ff6a5a');
    return true;
  }

  // You batted someone carrying an egg: it flies through the air onto YOUR head (and its protector
  // now chases you). Hands already full: it lands on the ground beside you instead.
  receiveEgg(m) {
    const zone = ZONES[m.z - 1];
    const kind = (ZONE_EGGS[m.z] || []).find((k) => k.id === m.k);
    if (!zone || !kind) return;
    const egg = { kind, zone, weight: m.weight, money: m.money, power: m.power, wf: m.wf, titan: !!m.titan };
    if (this.carry || this.riding || this.player.deadT > 0) {
      const x = this.pos.x + 4, z = this.pos.z;
      const w = this.spawnLooseEgg({ ...egg, x, z });
      this.game.net?.sendHatch?.({ uid: w.uid, drop: true, name: 'egg:' + kind.id, zone: zone.id, egg: 0, titan: egg.titan, scale: 1, money: egg.money, weight: egg.weight, power: egg.power, x, z });
      return;
    }
    const c = this.carryEgg(egg);
    c.flyFrom = new THREE.Vector3(m.x, (m.y || 0) + 5.7, m.zz);
    c.flyT = 0;
    sound.coin?.();
    this.toast(`🥚 You stole the ${kind.name}! RUN to the Safe Zone!`, '#8cff5a');
  }

  // An egg lying on the ground (knocked off someone's head): hold E to grab it.
  spawnLooseEgg({ kind, zone, weight, money, power, wf = 0.5, titan = false, x, z, netId = null, remote = false }) {
    const mesh = makeEggMesh(kind);
    mesh.position.set(x, 0, z);
    mesh.scale.setScalar(0.001);
    this.scene.add(mesh);
    const label = makeBillboard([
      { text: kind.name, size: 50, fill: '#ffffff', stroke: 'rgba(0,0,0,0.6)' },
      { text: kind.rarity, size: 40, fill: RARITY_COLOR[kind.rarity] || '#ffffff', stroke: 'rgba(0,0,0,0.6)' },
      { text: `${formatMoney(money)}/s`, size: 40, fill: '#5ff04a', stroke: 'rgba(0,0,0,0.6)' },
      { text: `${weight.toFixed(1)} KG · 💪 ${formatMoney(power).slice(1)}`, size: 40, fill: '#ffe14a', stroke: 'rgba(0,0,0,0.7)' },
      { text: '[E]  Steal Egg', size: 46, fill: '#ffffff', stroke: 'rgba(0,0,0,0.8)' },
    ], 6.5);
    this.scene.add(label);
    const w = { uid: uidSeq++, egg: true, kind, pet: { name: kind.name, rarity: kind.rarity }, zone, weight, money, power, wf, titan, scale: titan ? 0.6 : 0.45, top: EGG_HEIGHT, mesh, label, born: 0, life: 30, timer: null, netId, remote };
    this.wild.push(w);
    return w;
  }

  // ------------------------------------------------------------------ eggs hatching in your frame

  addIncubator(d) {
    const mesh = makeEggMesh(d.kind);
    mesh.scale.setScalar(d.titan ? 0.8 : 0.55);
    mesh.position.set(d.x, this.penHeight(), d.z);
    this.scene.add(mesh);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.6, 40), new THREE.MeshBasicMaterial({ color: RARITY_COLOR[d.kind.rarity] || '#ffd23a', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(d.x, this.penHeight() + 0.15, d.z);
    this.scene.add(ring);
    const inc = { ...d, uid: uidSeq++, mesh, ring, label: null, shown: null, t: Math.random() * 5 };
    this.incubating.push(inc);
    return inc;
  }

  removeIncubator(i) {
    this.scene.remove(i.mesh); this.scene.remove(i.ring);
    i.ring.geometry.dispose(); i.ring.material.dispose();
    if (i.label) { this.scene.remove(i.label); i.label.material.map?.dispose(); i.label.material.dispose(); }
  }

  // Hold E in your frame with an egg on your head: it goes down there to hatch.
  placeEgg() {
    const c = this.carry;
    if (!c) return;
    if (this.placed.length + this.incubating.length >= this.capacity()) { this.toast('Your frame is full! Upgrade it or sell some countries.', '#ffd23a'); return; }
    this.clearCarry();
    const at = this.placeSpot() || this.randomPenSpot();
    this.addIncubator({ kind: c.kind, zoneId: c.zone.id, weight: c.weight, money: c.money, power: c.power, wf: c.wf, titan: c.titan, x: at.x, z: at.z, readyAt: Date.now() + HATCH_SECS * 1000 });
    this.poof({ x: at.x, z: at.z }, 0.7);
    sound.click?.();
    this.toast(`${c.kind.name} placed! It hatches in ${HATCH_SECS} seconds 🥚`, '#8cff5a');
    this.game.net?.save?.();
  }

  // where an egg you put down goes: the tutorial's glowing spot when you are at it, else just ahead of you
  // (null when that is outside the frame)
  placeSpot() {
    if (this.tutorial === 1) {
      const g = this.guide.frameSpot();
      if (Math.hypot(g.x - this.pos.x, g.z - this.pos.z) < 16) return { x: g.x, z: g.z };
    }
    if (!this.inMyPen(this.pos.x, this.pos.z, -6)) return null;
    const at = { x: this.pos.x + Math.sin(this.player.ry) * 4, z: this.pos.z + Math.cos(this.player.ry) * 4 };
    return this.inMyPen(at.x, at.z, -6) ? at : null;
  }

  nearestIncubator() {
    let best = null, bd = 11;
    for (const i of this.incubating) { const d = Math.hypot(i.x - this.pos.x, i.z - this.pos.z); if (d < bd) { bd = d; best = i; } }
    return best;
  }

  // Ready, and the ring filled: it bursts and a country ball pops out, bouncing.
  hatchIncubator(inc) {
    if (Date.now() < inc.readyAt) return;
    this.incubating = this.incubating.filter((i) => i !== inc);
    this.removeIncubator(inc);
    const cols = eggColors(inc.kind);
    const y = this.penHeight();
    for (let k = 0; k < 30; k++) {
      const s = 0.6 + Math.random() * 0.7;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshLambertMaterial({ color: cols[k % cols.length] }));
      m.position.set(inc.x + (Math.random() - 0.5) * 3, y + 1 + Math.random() * 5, inc.z + (Math.random() - 0.5) * 3);
      const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 10;
      this.scene.add(m);
      this.dust.push({ m, t: 0, life: 1.6, v: new THREE.Vector3(Math.cos(a) * sp, 14 + Math.random() * 14, Math.sin(a) * sp), stone: true });
    }
    this.poof({ x: inc.x, z: inc.z }, 1);
    const pet = ballFor(inc.kind.id) || rollPet(inc.zoneId);
    const item = { uid: uidSeq++, pet, scale: ballScale(inc.wf, inc.zoneId, inc.titan), titan: !!inc.titan, money: inc.money, weight: inc.weight };
    this.record(item);
    this.place(item, inc.x, inc.z, true);
    const p = this.placed[this.placed.length - 1];
    if (p?.uid === item.uid) { p.pop = 0; p.mesh.userData.vy = 26; p.mesh.userData.y = 0.01; }
    this.syncBag();
    sound.smash();
    sound.coins(10);
    this.push({ win: { at: Date.now(), title: 'HATCHED!', sub: `${sizeName(item)} ${pet.name}`, rarity: pet.rarity, color: RARITY_COLOR[pet.rarity] || '#ffffff', small: true } });
    this.toast(`${sizeName(item)} ${pet.name} hatched! +${formatMoney(item.money)}/s`, '#8cff5a');
    this.game.net?.save?.();
  }

  updateIncubating(dt) {
    const now = Date.now();
    // the Eggs panel's list, sent when a countdown moves
    const list = this.incubating.map((i) => ({ uid: i.uid, name: i.kind.name, icon: `eggkind:${i.zoneId}.${i.kind.id}`, rarity: i.kind.rarity, money: i.money, left: Math.max(0, Math.ceil((i.readyAt - now) / 1000)) }));
    const key = list.map((x) => x.uid + ':' + x.left).join(',');
    if (key !== this.incKey) { this.incKey = key; this.push({ incubating: list, growPrice: this.growPrice() }); }
    for (const i of this.incubating) {
      i.t += dt;
      const left = Math.max(0, Math.ceil((i.readyAt - now) / 1000));
      const ready = left === 0;
      const wob = ready ? 0.16 : left <= 5 ? 0.09 : 0.03;
      i.mesh.rotation.z = Math.sin(i.t * (ready ? 14 : 5)) * wob;
      i.mesh.position.y = this.penHeight() + (ready ? Math.abs(Math.sin(i.t * 7)) * 0.6 : 0);
      i.ring.material.opacity = ready ? 0.55 + 0.4 * Math.abs(Math.sin(i.t * 5)) : 0.45;
      i.ring.scale.setScalar(ready ? 1 + 0.12 * Math.sin(i.t * 5) : 1);
      i.ring.position.y = this.penHeight() + 0.15;
      if (left !== i.shown) {
        i.shown = left;
        if (i.label) { this.scene.remove(i.label); i.label.material.map?.dispose(); i.label.material.dispose(); }
        i.label = makeBillboard(ready
          ? [{ text: '✨ READY! ✨', size: 54, fill: '#ffe14a', stroke: 'rgba(60,30,0,0.85)' }, { text: '[E]  Hold to Hatch', size: 44, fill: '#ffffff', stroke: 'rgba(0,0,0,0.8)' }]
          : [{ text: i.kind.name, size: 44, fill: '#ffffff', stroke: 'rgba(0,0,0,0.7)' }, { text: `🥚 Hatching in ${left}s`, size: 48, fill: left <= 5 ? '#ffd23a' : '#8cff5a', stroke: 'rgba(0,0,0,0.8)' }], 3.6);
        this.scene.add(i.label);
      }
      i.label.position.set(i.x, this.penHeight() + EGG_HEIGHT * i.mesh.scale.y + 3, i.z);
    }
  }

  // The egg broke: its pet stands where it was, still as a statue.
  hatch(egg, zone) {
    let pet = rollPet(zone.id);
    // luck (the Server Luck boost or the x2 Luck pass): roll twice and keep the rarer pet
    if (this.lucky()) { const b = rollPet(zone.id); if (RARITY_MULT[b.rarity] > RARITY_MULT[pet.rarity]) pet = b; }
    const money = egg.money * RARITY_MULT[pet.rarity];
    const h = petHeight(buildPet(pet));
    // light eggs: small pets; heavy eggs: bigger than you; a titan stands taller than the walls
    // the size goes with the egg's weight and the stage: in the first stages light eggs hatch pets
    // smaller than you and heavy ones bigger; the further the stage, the bigger they all get, until
    // from Stage 5 on every pet is bigger than you. A titan stands taller than the walls.
    const minS = Math.min(1.35, 0.65 + (zone.id - 1) * 0.16), maxS = 2.2 + Math.min(1.3, (zone.id - 1) * 0.12);
    const scale = egg.titan ? (WORLD.trackWallHeight * 1.2 + egg.wf * 14) / h : minS + egg.wf * (maxS - minS);
    const w = this.spawnWild({ pet, x: egg.x, z: egg.z, scale, titan: !!egg.titan, money, weight: egg.weight, power: egg.power, zone });
    if (egg.titan) this.toast(`⚡ TITAN ${pet.name.toUpperCase()} hatched!`, '#ff8a3a');
    // everyone in the room sees it, and anyone may steal it
    const sp = this.world.spawners().find((x) => x.zone?.id === zone.id);
    this.game.net?.sendHatch?.({ uid: w.uid, name: pet.name, zone: zone.id, egg: sp ? sp.eggs.indexOf(egg) : 0, titan: w.titan, scale, money, weight: w.weight, power: w.power, x: egg.x, z: egg.z });
  }

  // A hatched pet standing where its egg was, still as a statue, waiting to be taken (by anyone).
  spawnWild({ pet, x, z, scale, titan, money, weight, power, zone, netId = null, remote = false }) {
    const mesh = buildPet(pet);
    const h = petHeight(mesh);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = Math.atan2(this.pos.x - x, this.pos.z - z);
    mesh.scale.setScalar(0.001);
    this.scene.add(mesh);
    const label = makeBillboard([
      ...(titan ? [{ text: '⚡ TITAN ⚡', size: 60, fill: '#ff5a3a', stroke: 'rgba(40,0,0,0.85)' }] : []),
      { text: pet.name, size: 50, fill: '#ffffff', stroke: 'rgba(0,0,0,0.6)' },
      { text: pet.rarity, size: 40, fill: RARITY_COLOR[pet.rarity], stroke: 'rgba(0,0,0,0.6)' },
      { text: `${formatMoney(money)}/s`, size: 40, fill: '#5ff04a', stroke: 'rgba(0,0,0,0.6)' },
      { text: `${weight.toFixed(1)} KG · 💪 ${formatMoney(power).slice(1)}`, size: 40, fill: '#ffe14a', stroke: 'rgba(0,0,0,0.7)' },
      { text: remote ? '[E]  Steal' : '[E]  Take', size: 46, fill: '#ffffff', stroke: 'rgba(0,0,0,0.8)' },
    ], titan ? 10 : 6.5);
    this.scene.add(label);
    const w = { uid: uidSeq++, pet, scale, titan, top: h, money, weight, zone, power, mesh, label, born: 0, life: 30, timer: null, netId, remote };
    this.wild.push(w);
    return w;
  }

  // ---------------------------------------------------------------- shared pets (multiplayer)

  // The room told us about a pet: ours (now it has its room id) or another player's (its egg bursts here too).
  onWild(p, mine) {
    if (mine) {
      const w = this.wild.find((x) => x.uid === Number(String(p.id).split(':')[1])) || (this.riding?.uid === Number(String(p.id).split(':')[1]) ? this.riding : null);
      if (!w) return;
      w.netId = p.id;
      if (w === this.riding) this.game.net?.claim?.(p.id); // already climbed on before the room heard about it
      return;
    }
    const zone = ZONES[p.zone - 1];
    if (!zone) return;
    if (p.lift) { // someone picked an egg up out of its nest: it is gone from here too
      const sp0 = this.world.spawners().find((x) => x.zone?.id === zone.id);
      const e0 = sp0?.eggs[p.egg];
      if (e0 && !e0.broken) sp0.lift(e0);
      return;
    }
    if (String(p.name).startsWith('egg:')) { // an egg knocked off someone's head, lying there
      const kind = (ZONE_EGGS[zone.id] || []).find((k) => k.id === String(p.name).slice(4));
      if (kind) this.spawnLooseEgg({ kind, zone, weight: p.weight, money: p.money, power: p.power, titan: p.titan, x: p.x, z: p.z, netId: p.id, remote: true });
      return;
    }
    const pet = PET_BY_NAME[p.name];
    if (!pet) return;
    const sp = this.world.spawners().find((x) => x.zone?.id === zone.id);
    const e = p.drop ? null : sp?.eggs[p.egg]; // a pet knocked off its rider: no egg bursts
    if (e && !e.broken) {
      sp.hit(e, 1e30);
      if (Math.hypot(e.x - this.pos.x, e.z - this.pos.z) < 120) sound.smash();
    }
    this.spawnWild({ pet, x: p.x, z: p.z, scale: p.scale, titan: p.titan, money: p.money, weight: p.weight, power: p.power, zone, netId: p.id, remote: true });
  }

  // Somebody took a pet (or it wandered off): it goes from here; if we were riding it, someone beat us.
  onClaimed(id, mine) {
    if (mine) return;
    for (const w of this.wild.filter((x) => x.netId === id)) {
      this.scene.remove(w.mesh); this.scene.remove(w.label); if (w.timer) this.scene.remove(w.timer);
      this.poof(w.mesh.position, w.scale);
    }
    this.wild = this.wild.filter((x) => x.netId !== id);
    if (this.carry?.netId && this.carry.netId === id) {
      this.clearCarry();
      this.endChase();
      this.toast('Another player grabbed it first!', '#ff6a5a');
    }
    if (this.riding?.netId === id) {
      const w = this.riding;
      this.riding = null;
      this.player.rideHeight = 0;
      this.titanCam(false);
      this.scene.remove(w.mesh);
      this.poof(w.mesh.position, w.scale);
      this.endChase();
      this.toast('Another player stole it first!', '#ff6a5a');
    }
  }


  // ------------------------------------------------------------------ riding

  take() {
    if (this.player.deadT > 0) return;
    if (this.riding) { this.getOff(); return; }
    const w = this.nearestWild();
    if (!w || this.carry) return;
    if (w.egg) { // an egg on the ground: up onto your head
      this.wild = this.wild.filter((x) => x !== w);
      this.scene.remove(w.mesh); this.scene.remove(w.label);
      if (w.timer) this.scene.remove(w.timer);
      if (w.netId) this.game.net?.claim?.(w.netId);
      this.carryEgg({ kind: w.kind, zone: w.zone, weight: w.weight, money: w.money, power: w.power, wf: w.wf, titan: w.titan }, w.netId);
      return;
    }
    // its weight decides the Strength you need to carry it: too weak, and you can still try, but its
    // guardian is faster than you and will smash you to pieces
    if (this.stats.strength < w.power) this.toast(`Too weak! Needs 💪 ${formatMoney(w.power).slice(1)} - RUN!`, '#ff6a5a');
    this.wild = this.wild.filter((x) => x !== w);
    this.scene.remove(w.label);
    if (w.timer) { this.scene.remove(w.timer); w.timer = null; w.shown = null; }
    this.riding = w;
    if (w.netId) this.game.net?.claim?.(w.netId); // tell the room: the first claim wins
    w.mesh.scale.setScalar(w.scale);
    this.player.rideHeight = w.mesh.userData.back * w.scale;
    this.player.rideSpeed = RIDE_SPEED * (w.titan ? 1.25 : 1);
    this.titanCam(w.titan);
    // the guardian of its stage comes after you
    const g = this.world.guardianFor(w.zone.id);
    const strong = this.stats.strength > w.power;
    if (g) {
      this.returning = this.returning.filter((r) => r.g !== g);
      if (!g.hunted) g.home = g.pos.clone();
      g.hunted = true;
      this.chase = { g, zoneId: w.zone.id, power: w.power, strong, attackT: 0, struck: false, roarT: 2.4 };
      this.shout(g, 'start'); // the protector shouts after you as it comes running
    }
    this.toast(strong ? `You're strong enough! Ride to the Safe Zone!` : `Too weak (💪 ${w.power} needed)! Run!`, strong ? '#8cff5a' : '#ff6a5a');
  }

  // A bat knocked you down while riding: the pet lands a few steps away, a wild pet again that
  // anyone may grab (the room hears about it as a new pet). Returns whether you dropped one.
  dropRide(fromX, fromZ) {
    if (this.carry) return this.dropCarry(fromX, fromZ);
    const w = this.riding;
    if (!w) return false;
    this.riding = null;
    this.player.rideHeight = 0;
    this.titanCam(false);
    this.endChase();
    const a = Math.atan2(this.pos.x - fromX, this.pos.z - fromZ);
    w.mesh.position.set(this.pos.x + Math.sin(a) * 5, 0, this.pos.z + Math.cos(a) * 5);
    w.uid = uidSeq++;
    w.netId = null;
    w.born = 1;
    w.life = 30;
    this.wild.push(w);
    this.scene.add(w.label);
    this.game.net?.sendHatch?.({ uid: w.uid, drop: true, name: w.pet.name, zone: w.zone.id, egg: 0, titan: w.titan, scale: w.scale, money: w.money, weight: w.weight, power: w.power, x: w.mesh.position.x, z: w.mesh.position.z });
    return true;
  }

  getOff() {
    const w = this.riding;
    if (!w) return;
    this.riding = null;
    this.player.rideHeight = 0;
    this.titanCam(false);
    // it stays where you left it, still as a statue, and the guardian goes home
    w.mesh.position.set(this.pos.x + 4, 0, this.pos.z);
    this.wild.push(w);
    this.scene.add(w.label);
    this.endChase();
  }

  // The E button on touch screens (and the HUD's take button): held like the E key.
  setTakeHold(down) {
    if (down && this.riding) { this.getOff(); return; }
    this.touchHold = down;
  }

  // Riding a titan, the camera pulls back so you can see it (and goes back after).
  titanCam(on) {
    const cam = this.game.cameraCtl;
    if (!cam) return;
    if (on && this.camBefore == null) { this.camBefore = cam.targetDistance; cam.targetDistance = Math.max(cam.targetDistance, 90); }
    else if (!on && this.camBefore != null) { cam.targetDistance = this.camBefore; this.camBefore = null; }
  }

  nearestWild() {
    let best = null, bd = Infinity;
    for (const w of this.wild) {
      const d = Math.hypot(w.mesh.position.x - this.pos.x, w.mesh.position.z - this.pos.z) - 2 * w.scale;
      if (d < 7 && d < bd) { best = w; bd = d; }
    }
    return best;
  }

  // A protector shouts at you: the words in a speech bubble over its head, and its voice (quieter
  // and skipped when it is far away). Monsters that cannot talk roar instead.
  shout(g, kind, dist = 0) {
    if (!g) return;
    if (!g.say) { if (kind !== 'caught' && kind !== 'escaped') sound.roar(kind === 'lunge' ? 1.4 : 1); return; }
    const list = SHOUTS[kind] || SHOUTS.chase;
    let line = list[Math.floor(Math.random() * list.length)];
    if (line === this.lastShout && list.length > 1) line = list[(list.indexOf(line) + 1) % list.length];
    this.lastShout = line;
    g.say(line, kind === 'escaped' ? 3 : 2.2);
    if (dist < 150) sound.speak(line, { pitch: kind === 'caught' || kind === 'escaped' ? 0.45 : 0.6, rate: kind === 'start' || kind === 'lunge' ? 1.25 : 1.15 });
  }

  endChase() {
    if (!this.chase) return;
    this.chase.g.setAngry?.(false);
    this.returning.push({ g: this.chase.g });
    this.chase = null;
  }

  // ------------------------------------------------------------------ the guardian's chase

  driveGuardian(g, dt, time, goal, speed, mode) {
    const p = g.pos;
    const desired = Math.atan2(goal.x - p.x, goal.z - p.z);
    const dh = Math.atan2(Math.sin(desired - g.heading), Math.cos(desired - g.heading));
    g.heading += Math.max(-4 * dt, Math.min(4 * dt, dh));
    g.speed += (speed - g.speed) * Math.min(1, dt * 3);
    p.x += Math.sin(g.heading) * g.speed * dt;
    p.z += Math.cos(g.heading) * g.speed * dt;
    p.x = Math.max(-WORLD.halfX + 8, Math.min(WORLD.halfX - 8, p.x));
    p.z = Math.min(WORLD.lineZ - 6, p.z);                 // it can't come into the Safe Zone
    g.root.position.set(p.x, 0, p.z);
    g.root.rotation.y = g.heading;
    g.mode = mode;
    const target = this.player.root.position;
    if (g instanceof Guardian) {
      g.phase += dt * (g.speed * 0.22 + 0.4);
      g.animate(dt, time, target);
    } else if ('roar' in g) { // the tiger
      g.roar = Math.max(0, g.roar - dt);
      g.animate(dt, time, target);
    } else { // the scorpion
      g.strike = Math.max(0, g.strike - dt);
      g.animate(dt, time);
    }
  }

  // A strike's animation, whatever kind of guardian it is; t counts 0 -> 1.
  setStrike(g, t) {
    if (g instanceof Guardian) g.strike = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    else if ('roar' in g) g.roar = t > 0 && t < 1 ? 1.5 * (1 - t) : 0;
    else g.strike = t > 0 && t < 1 ? 1.1 * (1 - t) : 0;
  }

  updateChase(dt, time) {
    const c = this.chase;
    if (c) {
      const g = c.g;
      const base = this.riding ? this.player.rideSpeed : this.player.walkSpeed * (this.player.speedBoost || 1);
      const speed = base * (c.strong ? 0.72 : 1.3) * (this.player.slow ? 0.5 : 1);
      const d = Math.hypot(g.pos.x - this.pos.x, g.pos.z - this.pos.z);
      const reach = 8 + 3.2 * (g.root.scale.x || 1);
      // it keeps shouting after you all through the chase
      c.roarT = (c.roarT ?? 2.4) - dt;
      if (c.roarT <= 0) { c.roarT = 2.8 + Math.random() * 1.6; this.shout(g, d < reach * 2.5 ? 'close' : 'chase', d); }
      if (c.attackT > 0) {
        c.attackT += dt / 0.9;
        this.setStrike(g, c.attackT);
        // the blow lands at the top of the swing: anyone still within reach is smashed to pieces. Too
        // weak for this stage, you can't outrun it; strong enough, you only get away if you keep running.
        if (!c.struck && c.attackT > 0.45) {
          c.struck = true;
          if (d < reach * (c.strong ? 1.4 : 2)) this.caught(g);
        }
        if (c.attackT >= 1) { c.attackT = 0; c.struck = false; this.setStrike(g, 0); }
        // it throws itself forward with the swing (it used to stop dead, so the blow never reached you)
        this.driveGuardian(g, dt, time, this.pos, speed * (c.strong ? 1 : 1.5), 'chase');
      } else {
        this.driveGuardian(g, dt, time, this.pos, d < reach * 0.6 ? 0 : speed, 'chase');
        // within reach it swings, weak or strong: strong players are safe only while they outrun it,
        // stop (or slow down) and it catches up and smashes you
        if (d < reach) { c.attackT = 0.001; c.struck = false; this.shout(g, 'lunge', d); }
      }
      this.kickUpDust(g, dt, Math.min(1, g.speed / 10));
      this.push({ chased: true });
    } else this.push({ chased: false });
    sound.setChase(!!c); // the music races while you are chased
    // guardians walking back home after a chase
    this.returning = this.returning.filter((r) => {
      const g = r.g, home = g.home || g.pos;
      this.setStrike(g, 0);
      this.driveGuardian(g, dt, time, home, 14, 'patrol');
      if (Math.hypot(g.pos.x - home.x, g.pos.z - home.z) < 4) { g.hunted = false; g.speed = 0; return false; }
      return true;
    });
  }

  // Dust and bits of stone flung up round a running guardian's feet.
  kickUpDust(g, dt, k) {
    this.dustT = (this.dustT || 0) - dt;
    if (k < 0.2 || this.dustT > 0) return;
    this.dustT = 0.04;
    const size = 4 * (g.root.scale.x || 1);
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2, r = size * (0.6 + Math.random() * 0.8);
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: ['#d8c8a8', '#bfae90', '#e8dcc4', '#a89a80'][Math.floor(Math.random() * 4)], transparent: true, opacity: 0.8, depthWrite: false }));
      puff.position.set(g.pos.x + Math.cos(a) * r, 1, g.pos.z + Math.sin(a) * r);
      puff.scale.setScalar(size * 0.8);
      this.scene.add(puff);
      this.dust.push({ m: puff, t: 0, life: 1 + Math.random() * 0.5, v: new THREE.Vector3(Math.cos(a) * 3, 4 + Math.random() * 4, Math.sin(a) * 3), grow: size * 1.6 });
    }
    if (Math.random() < 0.6) { // a stone
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshLambertMaterial({ color: Math.random() < 0.5 ? '#8a7a6a' : '#6a5a4a' }));
      const a = Math.random() * Math.PI * 2;
      stone.position.set(g.pos.x + Math.cos(a) * size, 0.5, g.pos.z + Math.sin(a) * size);
      this.scene.add(stone);
      this.dust.push({ m: stone, t: 0, life: 1.1, v: new THREE.Vector3(Math.cos(a) * 8, 14 + Math.random() * 10, Math.sin(a) * 8), stone: true });
    }
  }

  // Smashed by a guardian: you burst into blocks of your colours that fly up and tumble down, and you
  // put yourself back together a moment later.
  shatter() {
    const p = this.pos, av = this.player.avatar.root;
    av.visible = false;
    this.player.tag && (this.player.tag.visible = false);
    // the blocks take the colours of your own character (skin, clothes, hair), so it is really you breaking apart
    const seen = new Set();
    av.traverse((o) => { const m = o.isMesh && (Array.isArray(o.material) ? o.material[0] : o.material); if (m?.color && seen.size < 12) seen.add('#' + m.color.getHexString()); });
    const cols = seen.size >= 3 ? [...seen] : ['#f2c79a', '#5ab83a', '#3a6ad8', '#2a2a3a', '#e8b98a', '#ffffff'];
    for (let k = 0; k < 34; k++) {
      const s = 0.45 + Math.random() * 0.6;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshLambertMaterial({ color: cols[k % cols.length], transparent: true }));
      m.position.set(p.x + (Math.random() - 0.5) * 1.6, p.y + 0.6 + Math.random() * 4.2, p.z + (Math.random() - 0.5) * 1.6);
      const a = Math.random() * Math.PI * 2, sp = 8 + Math.random() * 14;
      this.scene.add(m);
      this.dust.push({ m, t: 0, life: 2.2, v: new THREE.Vector3(Math.cos(a) * sp, 14 + Math.random() * 16, Math.sin(a) * sp), stone: true });
    }
    sound.smash();
    this.push({ smashed: Date.now() });
    this.shattered = true; // put back together when the knock-down ends (see update)
  }

  updateDust(dt) {
    this.dust = this.dust.filter((d) => {
      d.t += dt;
      if (d.t > d.life) { this.scene.remove(d.m); if (!d.text) d.m.material.dispose(); return false; }
      const k = d.t / d.life;
      if (d.stone) {
        d.v.y -= 50 * dt;
        d.m.position.addScaledVector(d.v, dt);
        if (d.m.position.y < 0.4) { d.m.position.y = 0.4; d.v.multiplyScalar(0.4); }
        d.m.rotation.x += dt * 8;
      } else if (d.text) {
        d.m.position.addScaledVector(d.v, dt);
        d.m.material.opacity = 1 - k * k;
      } else {
        d.m.position.addScaledVector(d.v, dt);
        d.v.multiplyScalar(1 - dt * 1.5);
        d.m.scale.setScalar(d.grow * (0.5 + k));
        d.m.material.opacity = 0.8 * (1 - k);
      }
      return true;
    });
  }

  // The guardian got you: you fall, the pet runs off, and you get up again where you fell.
  caught(g) {
    this.shout(g, 'caught');
    const w = this.riding;
    this.riding = null;
    this.player.rideHeight = 0;
    this.titanCam(false);
    this.player.deadT = 2.4;
    this.player.body.vel.set(0, 0, 0); // smashed where you stand (no sliding off in pieces)
    this.shatter();
    if (this.carry) { // the egg flies back to its nest (it grows back there)
      this.poof(this.carry.mesh.position, 0.6);
      this.clearCarry();
      this.endChase();
      this.toast('The protector caught you! The egg went back…', '#ff6a5a');
      return;
    }
    if (w) {
      this.scene.remove(w.mesh);
      this.poof(w.mesh.position, w.scale);
    }
    this.endChase();
    this.toast('The protector caught you! The country ran away…', '#ff6a5a');
  }

  // Night falls: out on the track you are taken back to the Starting Place (an egg on your head flies
  // back to its nest, a pet you ride runs home). Already in the Starting Place, you stay where you are.
  nightfall() {
    if (this.pos.z > WORLD.lineZ) return;
    let lost = '';
    if (this.carry) { this.poof(this.carry.mesh.position, 0.6); this.clearCarry(); lost = ' The egg went back to its nest.'; }
    if (this.riding) {
      const w = this.riding;
      this.riding = null;
      this.player.rideHeight = 0;
      this.titanCam(false);
      this.scene.remove(w.mesh);
      this.poof(w.mesh.position, w.scale);
      lost = ' The country ran home.';
    }
    this.endChase();
    this.poof(this.pos, 1);
    const a = Math.random() * Math.PI * 2, r = 16 + Math.random() * 18;
    this.player.body.pos.set(PLAZA.spawn.x + Math.cos(a) * r, 0, PLAZA.spawn.z + Math.sin(a) * r);
    this.player.body.vel.set(0, 0, 0);
    this.player.root.position.copy(this.player.body.pos);
    this.poof(this.pos, 1);
    sound.whoosh?.();
    this.push({ nightfall: Date.now() });
    this.toast(`🌙 Night fell! Back to the Starting Place.${lost}`, '#9ad8ff');
  }

  poof(at, s = 1) {
    for (let i = 0; i < 12; i++) {
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
      const a = (i / 12) * Math.PI * 2;
      puff.position.set(at.x, 2 * s, at.z);
      this.scene.add(puff);
      this.dust.push({ m: puff, t: 0, life: 0.8, v: new THREE.Vector3(Math.cos(a) * 10, 3 + Math.random() * 6, Math.sin(a) * 10), grow: 4 * s });
    }
  }

  // ------------------------------------------------------------------ your base

  capacity() { return START_SLOTS + this.slotsBought + ((this.game.levels.pen[this.penIndex] || 1) - 1) * FRAME_SLOTS; }
  inMyPen(x, z, margin = 0) { return inPen(this.pen.plot, x, z, margin); }

  // A click in the world: while you hold a pet in your base, it goes down where you clicked (only
  // inside your frame). Returns true if the click was used.
  click(e) {
    if (!this.held) return false;
    const rect = this.game.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.game.camera);
    const hit = new THREE.Vector3();
    this.ground.constant = -this.penHeight();
    if (!ray.ray.intersectPlane(this.ground, hit)) return true;
    if (!this.inMyPen(hit.x, hit.z, -4)) { this.toast('Place it inside your frame!', '#ffd23a'); return true; }
    this.place(this.held.item, hit.x, hit.z);
    return true;
  }

  // A click on a pet's slot at the bottom of the screen.
  placeFromBag(uid) {
    const item = this.bag.find((b) => b.uid === uid);
    if (!item) return;
    if (!this.inMyPen(this.pos.x, this.pos.z, 6)) { this.toast('Go into your base to place it!', '#ffd23a'); return; }
    const p = this.randomPenSpot();
    this.place(item, p.x, p.z);
  }

  randomPenSpot() {
    const lx = PLOT.penMinX + 10 + Math.random() * (PLOT.penMaxX - PLOT.penMinX - 20);
    const lz = (Math.random() * 2 - 1) * (PLOT.penHalfZ - 10);
    return plotToWorld(this.pen.plot, lx, lz);
  }

  place(item, x, z, quiet = false) {
    if (this.placed.length + this.incubating.length >= this.capacity()) { this.toast('Your frame is full! Upgrade your Frame.', '#ffd23a'); return; }
    this.bag = this.bag.filter((b) => b !== item);
    const mesh = buildPet(item.pet);
    mesh.scale.setScalar(penScale(item));
    mesh.position.set(x, this.penHeight(), z);
    this.scene.add(mesh);
    const ball = item.pet.species === 'ball';
    const label = makeBillboard([
      ...(ball ? [{ text: item.pet.name, size: 44, fill: '#ffffff', stroke: 'rgba(0,0,0,0.6)' }] : []),
      { text: `${formatMoney(item.money)}/s`, size: 46, fill: '#5ff04a', stroke: 'rgba(0,0,0,0.6)' },
      { text: ball ? `${item.pet.rarity} · ${sizeName(item)}` : item.pet.rarity, size: 40, fill: RARITY_COLOR[item.pet.rarity] || '#ffffff', stroke: 'rgba(0,0,0,0.6)' },
    ], ball ? 4.2 : 3.2);
    this.scene.add(label);
    this.placed.push({ ...item, mesh, label, target: null, wait: Math.random() * 2, base: penScale(item), pop: 1 });
    if (quiet) return;
    this.poof({ x, z }, 0.6);
    this.dropHeld();
    this.syncBag();
    this.toast(`${item.pet.name} placed! +${formatMoney(item.money)}/s`, '#8cff5a');
  }

  syncBag() {
    const card = (b) => ({ uid: b.uid, titan: !!b.titan, icon: b.pet.icon, name: b.pet.name, kg: Math.round(b.weight), rarity: b.pet.rarity, money: b.money });
    this.push({ bag: this.bag.map(card), placedPets: this.placed.map(card) });
    this.syncShop();
  }

  // ------------------------------------------------------------------ the shop, the Pet Index, the Pets panel

  syncShop() {
    const potions = {};
    for (const [k, v] of Object.entries(this.potions)) if (v > 0) potions[k] = Math.ceil(v);
    const unclaimed = Object.values(this.index).filter((r) => !r.claimed).length;
    this.push({
      econ: {
        passes: { ...this.passes }, potions, dumbbell: this.dumbbell, codesUsed: [...this.codesUsed],
        auras: [...this.auras], aura: this.aura, bats: [...this.bats], bat: this.bat,
        topZone: this.topZone(), randomPrice: randomCountryPrice(this.topZone()),
        slots: this.capacity(), slotPrice: slotPrice(this.slotsBought),
        index: JSON.parse(JSON.stringify(this.index)), zoneClaimed: { ...this.zoneClaimed }, unclaimed,
      },
    });
  }

  // ------------------------------------------------------------------ the Aura Shop

  auraMult() { return AURA_BY_ID[this.aura]?.mult || 1; }

  buyAura(id) {
    const a = AURA_BY_ID[id];
    if (!a || this.auras.has(id) || !this.pay(a.price)) return;
    this.auras.add(id);
    this.toast(`${a.name} bought! x${a.mult} Strength`, '#8cff5a');
    this.equipAura(id);
  }

  equipAura(id) {
    if (!this.auras.has(id)) return;
    this.aura = id;
    this.applyGear();
    this.push({ stats: { ...this.stats } });
    this.syncShop();
    this.game.net?.save?.();
  }

  // the aura round you, as equipped
  applyGear() {
    if (this.auraFx) { this.auraFx.dispose(); this.auraFx = null; }
    const a = AURA_BY_ID[this.aura];
    if (a) { this.auraFx = new AuraFx(a.colors); this.player.root.add(this.auraFx.root); }
    this.stats.multiplier = this.auraMult();
  }

  // Walk up to a shop stall in the Starting Place and its popup opens; walk away and it closes.
  updateShops() {
    const p = this.pos;
    for (const [kind, at] of [['aura', PLAZA.auraShop], ['xmas', PLAZA.christmasShop], ['sell', PLAZA.sellStall]]) {
      const inside = !this.riding && this.player.deadT <= 0 && Math.hypot(p.x - at.x, p.z - (at.z + 20)) < 13;
      if (inside === !!this.atShop[kind]) continue;
      this.atShop[kind] = inside;
      const open = this.ui.get().popup;
      if (inside && !open) this.push({ popup: kind });
      else if (!inside && open === kind) this.push({ popup: null });
    }
  }

  pay(cash, strength = 0) {
    if (this.stats.cash < cash) { this.toast('Not enough cash!', '#ff6a5a'); return false; }
    if (this.stats.strength < strength) { this.toast('Not enough Strength!', '#ff6a5a'); return false; }
    this.stats.cash -= cash;
    this.stats.strength -= strength;
    return true;
  }

  buy(kind, id) {
    if (kind === 'pass') {
      const p = PASSES.find((x) => x.id === id);
      if (!p || this.passes[id]) return;
      if (!this.pay(p.price)) return;
      this.passes[id] = true;
      this.toast(`${p.title} unlocked!`, '#8cff5a');
      this.game.tools?.skinChanged();
    } else if (kind === 'strength') {
      const p = STRENGTH_PACKS.find((x) => x.id === id);
      if (!p || !this.pay(p.price)) return;
      this.gainStrength(p.amount, false); // bought: not an event reward
      this.toast(`+${formatMoney(p.amount).slice(1)} Strength!`, '#8cff5a');
    } else if (kind === 'money') {
      const p = MONEY_PACKS.find((x) => x.id === id);
      if (!p || !this.pay(0, p.strength)) return;
      this.stats.cash += p.amount;
      this.toast(`+${formatMoney(p.amount)}!`, '#8cff5a');
    } else if (kind === 'potion') {
      const p = POTIONS.find((x) => x.id === id);
      if (!p || !this.pay(p.price)) return;
      this.potions[id] = (this.potions[id] > 0 ? this.potions[id] : 0) + POTION_MINUTES * 60;
      this.toast(`x${p.mult} ${p.label} for ${POTION_MINUTES} minutes!`, '#8cff5a');
    } else if (kind === 'mult') {
      if (this.passes.strength || !this.pay(STRENGTH_MULT.price)) return;
      this.passes.strength = true;
      this.toast('Strength Multiplier x2 unlocked!', '#8cff5a');
    } else if (kind === 'luck') {
      if (!this.pay(LUCK.price)) return;
      this.boost('luck', LUCK.minutes);
      this.toast(`x2 Luck for ${LUCK.minutes} minutes!`, '#8cff5a');
    } else if (kind === 'pack') {
      this.buyPack(id);
    } else if (kind === 'crown') {
      this.buyCrown(id);
    } else if (kind === 'random') {
      this.buyRandom();
    } else if (kind === 'xmas') {
      this.buyXmas(id);
    } else if (kind === 'slot') {
      if (!this.pay(slotPrice(this.slotsBought))) return;
      this.slotsBought += 1;
      this.toast(`Your frame now holds ${this.capacity()} countries!`, '#8cff5a');
    }
    this.push({ stats: { ...this.stats } });
    this.syncShop();
  }

  // ------------------------------------------------------------------ the new Shop, the stalls

  cashMult() {
    return (this.passes.cash ? 2 : 1) * (this.potions.cash3 > 0 ? 3 : this.potions.cash > 0 ? 2 : 1);
  }
  lucky() { return !!this.passes.luck || this.potions.luck > 0; }
  // Strength you are given: doubled by the Strength Multiplier
  // Every reward earned in play goes through these two, so a Bloxity event (Double Cash, Double
  // Strength...) multiplies all of it. The values come from the server (never from the client).
  eventMult(key) { const v = Number(this.game.eventKnobs?.[key]); return Number.isFinite(v) && v > 0 ? Math.min(10, v) : 1; }
  earnCash(n) { this.stats.cash += n * this.eventMult('coinsMultiplier'); }
  gainStrength(n, event = true) { this.stats.strength += n * (this.passes.strength ? 2 : 1) * (event ? this.eventMult('strengthMultiplier') : 1); }

  // the furthest stage you have brought a pet back from (at least 1)
  topZone() {
    let top = 1;
    for (const [z, list] of Object.entries(ZONE_PETS)) if (list.some((p) => this.index[p.name])) top = Math.max(top, Number(z));
    return top;
  }

  // A pet of a stage at (or nearest under) a rarity, for packs and eggs bought in the shop.
  petFor(zoneId, rarity) {
    const list = ZONE_PETS[zoneId] || ZONE_PETS[1];
    const want = RARITY_MULT[rarity] || 1;
    const fits = list.filter((p) => RARITY_MULT[p.rarity] === want);
    if (fits.length) return fits[Math.floor(Math.random() * fits.length)];
    return [...list].sort((a, b) => Math.abs(RARITY_MULT[a.rarity] - want) - Math.abs(RARITY_MULT[b.rarity] - want))[0];
  }

  // A pet straight into your bag (bought, not stolen): it earns like one from a middling egg of its stage.
  grantPet(pet, zoneId) {
    const eggs = ZONE_EGGS[zoneId] || ZONE_EGGS[1];
    const egg = eggs[Math.floor(eggs.length / 2)];
    const weight = +(egg.weight[0] + Math.random() * (egg.weight[1] - egg.weight[0])).toFixed(1);
    const ball = pet.species === 'ball' && pet.kind;
    const item = { uid: uidSeq++, pet, scale: ball ? ballScale(Math.random(), zoneId, false) : 1.2 + Math.random() * 0.8, titan: false, money: ball ? Math.round(pet.kind.money * (0.85 + 0.3 * Math.random())) : egg.money * (RARITY_MULT[pet.rarity] || 1), weight };
    this.bag.push(item);
    this.record(item);
    this.syncBag();
    return item;
  }

  boost(id, mins) { this.potions[id] = (this.potions[id] > 0 ? this.potions[id] : 0) + mins * 60; }

  buyPack(id) {
    const p = PACKS.find((x) => x.id === id);
    if (!p || (p.once && this.passes[`pack_${id}`]) || !this.pay(p.price)) return;
    if (p.once) this.passes[`pack_${id}`] = true;
    const item = this.grantPet(this.petFor(p.pet.zone, p.pet.rarity), p.pet.zone);
    this.boost(p.boost.id, p.boost.mins);
    this.gainStrength(p.strength, false); // bought: not an event reward
    this.toast(`${p.title.replace('!', '')}: ${item.pet.name}, ${p.boost.label} and +${formatMoney(p.strength).slice(1)} Strength!`, '#8cff5a');
  }

  buyCrown(n = 1, price = null) {
    const b = CROWN_EGG.buys.find((x) => x.n === n) || CROWN_EGG.buys[CROWN_EGG.buys.length - 1];
    if (Date.now() > CROWN_EGG.ends) { this.toast('The Crown Egg is gone!', '#ffd23a'); return; }
    if (!this.pay(price ?? b.price)) return;
    const got = [];
    for (let i = 0; i < b.n; i++) {
      let r = Math.random() * 100, e = CROWN_EGG.pool[0];
      for (const x of CROWN_EGG.pool) { if (r < x.chance) { e = x; break; } r -= x.chance; }
      got.push(this.grantPet(this.petFor(e.zone, e.rarity), e.zone));
    }
    sound.coins(12);
    this.push({ opened: { pets: got.map((g) => ({ name: g.pet.name, rarity: g.pet.rarity })), at: Date.now() } });
    this.toast(`👑 Crown Egg: ${got.map((g) => g.pet.name).join(', ')}!`, '#ffd23a');
  }

  buyRandom() {
    const top = this.topZone();
    if (!this.pay(randomCountryPrice(top))) return;
    const zone = 1 + Math.floor(Math.random() * top);
    const item = this.grantPet(rollPet(zone), zone);
    sound.coins(8);
    this.push({ opened: { pets: [{ name: item.pet.name, rarity: item.pet.rarity }], at: Date.now() } });
    this.toast(`🎲 Random Country: ${item.pet.name} (${item.pet.rarity})!`, '#8cff5a');
  }

  buyXmas(id) {
    const it = CHRISTMAS.find((x) => x.id === id);
    if (!it) return;
    if (it.kind === 'random') return this.buyRandom();
    if (it.kind === 'crown') return this.buyCrown(1, it.price);
    if (it.kind === 'pass') return this.buy('pass', it.id);
    if (!this.pay(it.price)) return;
    this.boost(it.potion, it.mins);
    this.toast(`${it.title} for ${it.mins} minutes!`, '#8cff5a');
  }

  // The Sell stall: sell pets (from your bag or your frame) for cash.
  sell(uids) {
    const want = new Set(uids || []);
    for (const p of [...this.placed]) if (want.has(p.uid)) this.unequip(p.uid);
    const sold = this.bag.filter((b) => want.has(b.uid));
    if (!sold.length) return;
    const total = sold.reduce((a, b) => a + sellValue(b), 0);
    this.bag = this.bag.filter((b) => !want.has(b.uid));
    this.stats.cash += total;
    this.syncBag();
    sound.coins(10);
    this.toast(`Sold ${sold.length} countr${sold.length > 1 ? 'ies' : 'y'} for ${formatMoney(total)}!`, '#8cff5a');
    this.push({ stats: { ...this.stats } });
    this.game.net?.save?.();
  }

  equipBat(skin) {
    if (!this.bats.has(skin)) return;
    this.bat = skin;
    this.game.tools?.skinChanged();
    this.syncShop();
  }

  redeem(code) {
    const key = String(code || '').trim().toUpperCase();
    const c = CODES[key];
    if (!c) { this.toast('That code is not valid.', '#ff6a5a'); return; }
    if (this.codesUsed.has(key)) { this.toast('You already used that code.', '#ffd23a'); return; }
    this.codesUsed.add(key);
    if (c.cash) this.stats.cash += c.cash;
    if (c.strength) this.gainStrength(c.strength);
    if (c.potion) this.potions[c.potion] = (this.potions[c.potion] || 0) + c.minutes * 60;
    this.toast(`Code redeemed: ${c.text}`, '#8cff5a');
    this.push({ stats: { ...this.stats } });
    this.syncShop();
  }

  // Grow All (the Eggs panel): pay to make every egg in your frame ready to hatch right now.
  growPrice() {
    const now = Date.now();
    return this.incubating.filter((i) => i.readyAt > now).reduce((a, i) => a + Math.max(500, Math.round(i.money * 12 * Math.ceil((i.readyAt - now) / 1000) / HATCH_SECS)), 0);
  }
  growAll() {
    const waiting = this.incubating.filter((i) => i.readyAt > Date.now());
    if (!waiting.length) { this.toast(this.incubating.length ? 'Your eggs are ready! Hold E next to them to hatch.' : 'No eggs on your plot yet!', '#ffd23a'); return; }
    if (!this.pay(this.growPrice())) return;
    for (const i of waiting) i.readyAt = Date.now();
    sound.coins(8);
    this.toast('All eggs are ready to hatch! ✨', '#8cff5a');
    this.push({ stats: { ...this.stats } });
  }

  // ------------------------------------------------------------------ offline cash

  // double = pay Strength (at the Money Pack rate, $2 per 💪) to take twice as much
  claimOffline(double = false) {
    const o = this.ui.get().offline;
    if (!o) return;
    if (double && !this.pay(0, o.price)) return;
    const got = o.amount * (double ? 2 : 1);
    this.stats.cash += got;
    this.push({ offline: null, stats: { ...this.stats }, cashPop: { amount: got, at: performance.now() } });
    this.toast(`+${formatMoney(got)} Offline Cash!`, '#8cff5a');
  }

  // ------------------------------------------------------------------ playtime gifts

  // 12 gifts a day, each unlocked by your playtime today (it keeps counting across visits); all reset
  // 24 hours after the day's first play.
  resetGiftsIfNewDay() {
    if (Date.now() - this.gifts.start > 24 * 3600 * 1000) this.gifts = { start: Date.now(), secs: 0, claimed: [] };
  }

  syncGifts() {
    this.push({ gifts: { secs: Math.floor(this.gifts.secs), claimed: [...this.gifts.claimed], resetIn: Math.max(0, this.gifts.start + 24 * 3600 * 1000 - Date.now()) } });
  }

  claimGift(i) {
    const g = PLAYTIME_GIFTS[i];
    if (!g || this.gifts.claimed.includes(i) || this.gifts.secs < g.at) return;
    this.gifts.claimed.push(i);
    this.earnCash(g.cash);
    this.push({ stats: { ...this.stats }, cashPop: { amount: g.cash, at: performance.now() } });
    this.toast(`Playtime Gift: +${formatMoney(g.cash)}!`, '#8cff5a');
    this.syncGifts();
  }

  // ------------------------------------------------------------------ daily rewards

  // Days between two times by the calendar here (0 = the same day).
  static daysBetween(a, b) {
    const mid = (t) => { const x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); };
    return Math.round((mid(b) - mid(a)) / 86_400_000);
  }

  // A new streak if a day was missed or all 7 were taken. open: show the popup if today's is waiting.
  syncDaily(open = false) {
    const gap = this.daily.last ? EggHunt.daysBetween(this.daily.last, Date.now()) : 1;
    if (gap > 1 || (gap >= 1 && this.daily.day >= 7)) this.daily = { day: 0, last: this.daily.last };
    const ready = gap >= 1;
    const next = new Date(); next.setHours(24, 0, 0, 0);
    this.push({ daily: { day: this.daily.day, ready, nextIn: ready ? 0 : next.getTime() - Date.now() } });
    if (open && ready && !this.ui.get().popup) this.push({ popup: 'daily' });
  }

  claimDaily() {
    this.syncDaily();
    if (!this.ui.get().daily?.ready) return;
    const r = DAILY_REWARDS[this.daily.day];
    if (!r) return;
    if (r.kind === 'boost') this.boost(r.boost, r.mins);
    else if (r.kind === 'strength') this.gainStrength(r.amount);
    else if (r.kind === 'pet' && PET_BY_NAME[r.pet]) this.grantPet(PET_BY_NAME[r.pet], PET_BY_NAME[r.pet].zone);
    this.daily = { day: this.daily.day + 1, last: Date.now() };
    sound.coins?.(8);
    this.toast(`Day ${r.day} reward: ${r.label}!`, '#8cff5a');
    this.push({ stats: { ...this.stats } });
    this.syncShop();
    this.syncDaily();
    this.game.net?.save?.();
  }

  gift() { this.toast('Gifts can be sent when a friend is in your server!', '#ffd23a'); }

  // The Pet Index: a pet is unlocked when you first bring one back. Each unlocked pet has a reward to
  // claim once; a whole zone's pets give a bigger one.
  record(item) {
    const r = this.index[item.pet.name] || (this.index[item.pet.name] = { count: 0, max: 0, min: Infinity, claimed: false });
    r.count += 1;
    r.max = Math.max(r.max, item.weight);
    r.min = Math.min(r.min, item.weight);
  }

  indexReward(name) {
    const pet = Object.entries(ZONE_PETS).find(([, l]) => l.some((p) => p.name === name));
    const zone = pet ? Number(pet[0]) : 1;
    const k = RARITY_MULT[pet[1].find((p) => p.name === name).rarity] * Math.pow(5, zone - 1);
    return { cash: Math.round(1200 * k), strength: Math.round(2 * k) };
  }

  claimIndex(name) {
    const r = this.index[name];
    if (!r || r.claimed) return;
    r.claimed = true;
    const rw = this.indexReward(name);
    this.earnCash(rw.cash);
    this.gainStrength(rw.strength);
    this.toast(`${name}: +${formatMoney(rw.cash)} and +${rw.strength} Strength!`, '#8cff5a');
    this.push({ stats: { ...this.stats } });
    this.syncShop();
  }

  claimAll() {
    for (const [name, r] of Object.entries(this.index)) if (!r.claimed) this.claimIndex(name);
  }

  zoneReward(zoneId) { return Math.round(25_000 * Math.pow(6, zoneId - 1)); }

  claimZone(zoneId) {
    const all = ZONE_PETS[zoneId] || [];
    if (this.zoneClaimed[zoneId] || !all.every((p) => this.index[p.name])) return;
    this.zoneClaimed[zoneId] = true;
    this.earnCash(this.zoneReward(zoneId));
    const skin = BAT_FOR_ZONE[zoneId];
    if (skin) this.bats.add(skin);
    this.toast(`Zone complete! +${formatMoney(this.zoneReward(zoneId))}${skin ? ` and the ${BAT_SKINS[skin].name}!` : ''}`, '#ffd23a');
    this.push({ stats: { ...this.stats } });
    this.syncShop();
  }

  // The Pets panel: equip puts a pet from your bag into your frame; unequip takes it back out.
  equip(uid) {
    const item = this.bag.find((b) => b.uid === uid);
    if (!item) return;
    const p = this.randomPenSpot();
    this.place(item, p.x, p.z);
  }

  unequip(uid) {
    const pet = this.placed.find((p) => p.uid === uid);
    if (!pet) return;
    this.placed = this.placed.filter((p) => p !== pet);
    this.scene.remove(pet.mesh);
    this.scene.remove(pet.label);
    this.poof(pet.mesh.position, 0.6);
    this.bag.push({ uid: pet.uid, pet: pet.pet, scale: pet.scale, titan: pet.titan, money: pet.money, weight: pet.weight });
    this.syncBag();
  }

  equipBest() {
    // swap in whichever pets earn the most, best first
    const all = [...this.placed.map((p) => ({ p, placed: true })), ...this.bag.map((b) => ({ p: b, placed: false }))]
      .sort((a, b) => b.p.money - a.p.money);
    const keep = new Set(all.slice(0, this.capacity()).map((x) => x.p.uid));
    for (const p of [...this.placed]) if (!keep.has(p.uid)) this.unequip(p.uid);
    for (const b of [...this.bag].sort((a, c) => c.money - a.money)) if (keep.has(b.uid) && this.placed.length < this.capacity()) this.equip(b.uid);
  }

  dropHeld() {
    if (!this.held) return;
    this.player.root.remove(this.held.mesh);
    this.player.avatar.holding = false;
    this.held = null;
  }

  // For checking the game (?balls=n&inc=n&carry=1&cash=n&popup=&panel=): country balls in your frame,
  // eggs hatching there, an egg on your head.
  devDemo(q) {
    if (q.has('cash')) this.stats.cash = Number(q.get('cash'));
    const n = Number(q.get('balls') || 0);
    for (let i = 0; i < n; i++) {
      const z = 1 + (i * 3) % 11, list = ZONE_PETS[z];
      const it = this.grantPet(list[(i * 5) % list.length], z);
      this.equip(it.uid);
    }
    const m = Number(q.get('inc') || 0);
    for (let i = 0; i < m; i++) {
      const z = 1 + i, kind = ZONE_EGGS[z][i % ZONE_EGGS[z].length], s = this.randomPenSpot();
      this.addIncubator({ kind, zoneId: z, weight: 5, money: kind.money, power: 10, wf: 0.5, titan: false, x: s.x, z: s.z, readyAt: Date.now() + (i % 2 ? 20000 : 0) });
    }
    if (q.has('carry')) this.carryEgg({ kind: ZONE_EGGS[2][0], zone: ZONES[1], weight: 4, money: 40, power: 50, wf: 0.5, titan: false });
    if (q.has('mill')) this.millLevel = Number(q.get('mill'));
    if (q.has('frame')) this.game.levels.pen[this.penIndex] = Number(q.get('frame'));
    if (q.has('mill') || q.has('frame')) { this.applyLevels(); this.game.refreshBoards(); }
    if (q.has('home')) { const c = plotToWorld(this.pen.plot, -30, 0); this.player.body.pos.set(c.x, this.penHeight(), c.z); }
    if (q.has('onmill')) { const c = this.pen.mill.center; this.player.body.pos.set(c.x, this.pen.mill.floor + 2, c.z); }
    if (q.has('popup')) this.push({ popup: q.get('popup') });
    if (q.has('panel')) this.push({ panel: q.get('panel') });
    if (q.has('win')) this.celebrate({ kind: ZONE_EGGS[2][0] });
    this.push({ stats: { ...this.stats } });
    this.syncBag();
  }

  // ------------------------------------------------------------------ every frame

  update(dt, time) {
    const p = this.pos;
    this.updateShops();
    if (this.shattered && this.player.deadT <= 0.3) {
      this.shattered = false;
      this.player.avatar.root.visible = true;
      if (this.player.tag) this.player.tag.visible = true;
      this.poof(this.pos, 1);
    }
    this.auraFx?.update(dt);
    // the base pays out: $20 every 2 seconds, shown popping up next to your cash
    // past midnight a new daily reward is waiting
    this.dailyT = (this.dailyT || 0) - dt;
    if (this.dailyT <= 0) { this.dailyT = 30; this.syncDaily(); }
    // playtime for today's gifts
    this.gifts.secs += dt;
    if (Math.floor(this.gifts.secs) !== this.giftShown) {
      this.giftShown = Math.floor(this.gifts.secs);
      this.resetGiftsIfNewDay();
      this.syncGifts();
    }
    this.payT = (this.payT || 0) + dt;
    if (this.payT >= 2) {
      this.payT -= 2;
      const pay = 20 * this.cashMult();
      this.earnCash(pay);
      this.push({ cashPop: { amount: pay, at: performance.now() } });
    }

    // pets just hatched pop up; they stand still as statues until taken (or wander off after a while)
    this.wild = this.wild.filter((w) => {
      w.born += dt;
      w.life -= dt;
      const k = Math.min(1, w.born / 0.45);
      w.mesh.scale.setScalar(w.scale * (k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.25 * Math.sin(k * Math.PI)) : 1));
      if (w.egg) w.mesh.rotation.y += dt * 0.8; else animatePet(w.mesh, dt, 0);
      w.label.position.set(w.mesh.position.x, (w.top || w.mesh.userData.back) * w.scale + (w.titan ? 10 : 5), w.mesh.position.z);
      // a countdown under its label: take it before it runs out, or it vanishes and the egg grows back
      const secs = Math.max(0, Math.ceil(w.life));
      if (secs !== w.shown) {
        w.shown = secs;
        if (w.timer) this.scene.remove(w.timer);
        w.timer = makeBillboard([{ text: `⏰ ${secs}s`, size: 48, fill: secs <= 10 ? '#ff4a3a' : '#ffffff', stroke: 'rgba(0,0,0,0.8)' }], 1.8);
        this.scene.add(w.timer);
      }
      w.timer.position.set(w.mesh.position.x, (w.top || w.mesh.userData.back) * w.scale + 1.6, w.mesh.position.z);
      if (w.life <= 0) { this.scene.remove(w.mesh); this.scene.remove(w.label); this.scene.remove(w.timer); this.poof(w.mesh.position, w.scale); return false; }
      return true;
    });
    // hold E (or the E button) next to a hatched pet: the ring fills, and when it is full you climb on
    // (or next to an egg: when the ring is full the egg cracks open)
    const able = !this.riding && this.player.deadT <= 0;
    const holding = this.touchHold || this.game.input?.keys.has('KeyE');
    // with an egg on your head in your frame: hold E to put it down; next to a hatching egg: hold E
    // to hatch it once it is ready
    const placeHere = able && this.carry && this.inMyPen(p.x, p.z, 2);
    const inc = able && !this.carry ? this.nearestIncubator() : null;
    const incReady = inc && Date.now() >= inc.readyAt;
    const near = able && !this.carry && !inc ? this.nearestWild() : null;
    const egg = near || inc || this.carry ? null : this.nearestEgg();
    const target = placeHere ? 'place' : incReady ? inc : near || egg?.e || null;
    if (target !== this.holdTarget) this.takeFill = 0; // a new pet or egg starts the ring again
    this.holdTarget = target;
    if (!target || !holding) { this.takeFill = 0; this.tookTooHeavy = false; }
    else if (!this.tookTooHeavy) {
      this.takeFill = Math.min(1, this.takeFill + dt / (placeHere ? 0.5 : 0.8));
      if (this.takeFill >= 1) {
        this.takeFill = 0;
        if (placeHere) this.placeEgg(); else if (incReady) this.hatchIncubator(inc); else if (near) this.take(); else this.openEgg(egg);
      }
    }
    const heavy = near && this.stats.strength < near.power;
    // (the egg may have just gone down this frame: then there is nothing left to place)
    const prompt = placeHere && this.carry
      ? { key: 'E', verb: 'Hold to place the egg', title: this.carry.kind.name, fill: +this.takeFill.toFixed(2) }
      : inc ? (incReady
        ? { key: 'E', verb: 'Hold to hatch!', title: inc.kind.name, fill: +this.takeFill.toFixed(2) }
        : { verb: `Hatching in ${Math.ceil((inc.readyAt - Date.now()) / 1000)}s`, title: inc.kind.name, fill: 1 - (inc.readyAt - Date.now()) / (HATCH_SECS * 1000), wait: true })
      : near && near.egg
        ? { key: 'E', verb: this.stats.strength < near.power ? 'Too weak! Hold to risk it' : 'Hold to steal', title: near.kind.name, fill: +this.takeFill.toFixed(2), need: near.power, heavy: this.stats.strength < near.power }
      : near
      ? { key: 'E', verb: heavy ? 'Too weak! Hold to risk it' : 'Hold to climb on', title: near.pet.name, fill: +this.takeFill.toFixed(2), need: near.power, heavy }
      : egg ? { key: 'E', verb: this.stats.strength < egg.e.power ? 'Too weak! Hold to risk it' : 'Hold to steal', title: egg.e.kind?.name || 'Egg', fill: +this.takeFill.toFixed(2), need: egg.e.power, heavy: false }
        : null;
    // the prompt floats over what you are next to (the egg, the pet, the hatching egg): where that is on
    // the screen, in % of its width and height (null when it is behind the camera)
    if (prompt) {
      const spot = placeHere && this.carry ? this.placeSpot() || p : null;
      const at = spot ? { x: spot.x, y: this.penHeight() + EGG_HEIGHT * 0.6, z: spot.z }
        : egg ? { x: egg.e.x, y: (egg.e.mesh?.position.y || 0) + EGG_HEIGHT * (egg.e.size || 1) * 0.7, z: egg.e.z }
        : near ? { x: near.mesh.position.x, y: near.mesh.position.y + (near.top || near.mesh.userData.back || 4) * (near.scale || 1) * 0.75, z: near.mesh.position.z }
          : inc ? { x: inc.x, y: this.penHeight() + EGG_HEIGHT * 0.45, z: inc.z } : null;
      if (at && this.game.camera) {
        const v = PROMPT_AT.set(at.x, at.y, at.z).project(this.game.camera);
        if (v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1) prompt.at = { x: +((v.x + 1) * 50).toFixed(1), y: +((1 - v.y) * 50).toFixed(1) };
      }
    }
    this.push({ prompt, riding: !!this.riding, carrying: this.carry ? { name: this.carry.kind.name, safe: this.carry.safe } : null });

    // the egg on your head, bobbing as you run; into the Safe Zone and it is yours
    if (this.carry) {
      const c = this.carry, r = this.player.root.position;
      c.mesh.position.set(r.x, r.y + 5.7 + Math.abs(Math.sin((this.player.avatar.walkPhase || 0) * 2)) * 0.15, r.z);
      c.mesh.rotation.y = this.player.ry;
      // just stolen off someone's head: it sails over in an arc, spinning, and drops onto yours
      if (c.flyFrom && c.flyT < 1) {
        c.flyT = Math.min(1, c.flyT + dt / 0.5);
        const e = 1 - (1 - c.flyT) ** 3;
        c.mesh.position.lerpVectors(c.flyFrom, c.mesh.position, e);
        c.mesh.position.y += Math.sin(c.flyT * Math.PI) * 7;
        c.mesh.rotation.y += (1 - c.flyT) * 12;
        if (c.flyT >= 1) { c.flyFrom = null; this.poof(c.mesh.position, 0.4); }
      }
      if (!c.safe && p.z > WORLD.lineZ + 2) { c.safe = true; this.celebrate(c); }
    }
    this.updateIncubating(dt);

    // riding: the pet carries you, its legs going
    if (this.riding) {
      const m = this.riding.mesh;
      m.position.set(p.x, 0, p.z);
      m.rotation.y = this.player.ry;
      animatePet(m, dt, Math.hypot(this.player.body.vel.x, this.player.body.vel.z));
      this.player.rideHeight = (m.userData.back + (m.userData.lift || 0)) * this.riding.scale; // birds carry you up as they fly
      // into the Safe Zone: the pet is collected
      if (p.z > WORLD.lineZ + 2) {
        const w = this.riding;
        this.stolen = (this.stolen || 0) + 1;
        this.riding = null;
        this.player.rideHeight = 0;
        this.titanCam(false);
        this.scene.remove(w.mesh);
        this.poof(w.mesh.position, w.scale);
        const item = { uid: w.uid, pet: w.pet, scale: w.scale, titan: w.titan, money: w.money, weight: w.weight };
        this.bag.push(item);
        this.record(item);
        this.syncBag();
        this.endChase();
        this.toast(`${w.pet.name} collected! Take it to your base.`, '#8cff5a');
      }
    }

    this.updateChase(dt, time);
    this.updateDust(dt);

    // in your base: the first pet in the bag comes into your hands
    const inBase = this.inMyPen(p.x, p.z, 2) && !this.riding;
    if (inBase && this.bag.length && !this.held && !this.carry) {
      const item = this.bag[0];
      const mesh = buildPet(item.pet);
      mesh.scale.setScalar(0.42);
      mesh.position.set(0, 4.6, 1.2);
      this.player.root.add(mesh);
      this.player.avatar.holding = true;
      this.held = { item, mesh };
    } else if (this.held && (!inBase || this.carry || !this.bag.includes(this.held.item))) this.dropHeld();
    this.guide.update(dt); // the guide arrows and the message at the bottom of the screen

    // your treadmill: stand on its belt and you run, gaining Strength every second
    const mill = this.pen?.mill;
    const onMill = !!mill && !this.carry && !this.riding && this.player.deadT <= 0 && mill.onBelt(p.x, p.z, p.y);
    const mult = (this.stats.multiplier || 1) * (this.potions.strength > 0 ? 2 : 1);
    this.player.treadmill = onMill ? { ry: mill.facing } : null;
    this.world.pens.millRun = { pen: this.penIndex, running: onMill, mult: mult * (this.passes.strength ? 2 : 1) };
    if (onMill) {
      const got = MILL_RATE[this.millLevel] * mult * dt;
      this.gainStrength(got);
      this.millGain += got * (this.passes.strength ? 2 : 1);
      this.millT = (this.millT || 0) + dt;
      if (this.millT >= 1) { this.millT = 0; this.push({ strengthPop: { amount: Math.round(this.millGain), at: performance.now() } }); this.millGain = 0; }
    } else { this.millT = 0; this.millGain = 0; }

    // your pets wander about their frame, earning
    // potions run down
    for (const k of Object.keys(this.potions)) {
      const before = Math.ceil(this.potions[k]);
      this.potions[k] = Math.max(0, this.potions[k] - dt);
      if (Math.ceil(this.potions[k]) !== before) this.potionsDirty = true;
    }
    this.player.speedBoost = this.potions.speed > 0 ? 1.25 : 1;
    const cashMult = this.cashMult();
    let income = 0;
    for (const pet of this.placed) {
      income += pet.money * cashMult;
      if (pet.pop < 1) { // just hatched: it pops up out of its egg
        pet.pop = Math.min(1, pet.pop + dt / 0.6);
        const k = pet.pop, back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
        pet.mesh.scale.setScalar(pet.base * Math.max(0.05, back));
      }
      const ballPet = pet.mesh.userData.ball;
      if (pet.wait > 0) { pet.wait -= dt; animatePet(pet.mesh, dt, 0); }
      else {
        if (!pet.target) pet.target = this.randomPenSpot();
        const m = pet.mesh.position;
        const dx = pet.target.x - m.x, dz = pet.target.z - m.z, d = Math.hypot(dx, dz);
        if (d < 1) { pet.target = null; pet.wait = ballPet ? 0.5 + Math.random() * 2 : 1 + Math.random() * 3; }
        else {
          const sp = ballPet ? 9 : 5;
          m.x += (dx / d) * sp * dt; m.z += (dz / d) * sp * dt;
          pet.mesh.rotation.y = Math.atan2(dx, dz);
          animatePet(pet.mesh, dt, sp);
        }
      }
      pet.label.position.set(pet.mesh.position.x, pet.mesh.position.y + pet.mesh.userData.back * pet.mesh.scale.x + 3.5, pet.mesh.position.z);
    }
    this.stats.income = income;
    this.earnCash(income * dt);
    this.uiT -= dt;
    if (this.uiT <= 0) {
      this.uiT = 0.2;
      this.push({ stats: { ...this.stats } });
      if (this.potionsDirty) { this.potionsDirty = false; this.syncShop(); }
    }
  }
}
