// The egg hunt, as in the reference video:
//  1. Go up to an egg and hit it with the hammer. Each egg takes its own number of hits; every hit
//     bursts rings of magic round it and it swells, and an HP bar shows what is left.
//  2. On the last hit it shatters and a pet stands where it was, still as a statue, with its name,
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
import { ZONES, PLAZA, WORLD, PLOT, inPen, plotToWorld, formatMoney, RARITY_COLOR } from '../../shared/gameData.js';
import { buildPet, animatePet, rollPet, RARITY_MULT, ZONE_PETS, PET_BY_NAME } from '../entities/Pets.js';
import { HAMMER_BY_ID, AURA_BY_ID } from './shopData.js';
import { createHammerMesh } from '../entities/Hammer.js';
import { AuraFx } from '../entities/Aura.js';
import { sound } from './Sound.js';
import { Guide, TUTORIAL_DONE } from './Guide.js';
import { PLAYTIME_GIFTS, PASSES, DUMBBELLS, STRENGTH_PACKS, MONEY_PACKS, POTIONS, POTION_MINUTES, CODES, START_SLOTS, slotPrice } from './shopData.js';
import { Guardian } from '../util/stageKit.js';
import { makeBillboard, makeTextPlane } from '../util/canvasText.js';
import { buildDumbbell, LIFT_RADIUS } from '../entities/PlayerBase.js';
export const FRAME_SLOTS = 2; // pets each frame level adds
// Titans: hatch out of Titan Eggs, standing taller than the stage walls. In your frame they stand
// TITAN_PEN times a normal pet's size.
export const TITAN_PEN = 4.5;
const penScale = (item) => (item.titan ? TITAN_PEN : Math.min(item.scale, 1.8));
// how tall a pet's model is at scale 1 (for sizing titans and placing labels over heads)
const petHeight = (mesh) => new THREE.Box3().setFromObject(mesh).max.y || 5;
import { glowTexture } from '../util/realistic.js';
import { bloxity } from '../../bloxity/bloxity.js';

const RIDE_SPEED = 34;
const DEFAULT_PEN = 3; // the middle pen of the back row, until the server gives you one

let uidSeq = 1;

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
    this.chase = null; // { g, zoneId, power, strong, attackT, struck }
    this.returning = [];
    this.dust = [];
    this.hitCool = 0;
    this.stats = { strength: 28, multiplier: 1, cash: 0, income: 0, friendBoost: 0 };
    this.gifts = { start: Date.now(), secs: 0, claimed: [] }; // today's playtime and the gifts taken
    // what you have bought, and the Pet Index
    this.passes = {};          // id -> true
    this.potions = {};         // id -> seconds left
    this.dumbbell = 0;         // level in DUMBBELLS
    this.slotsBought = 0;
    this.codesUsed = new Set();
    this.index = {};           // pet name -> { count, max, min, claimed }
    this.zoneClaimed = {};     // zone id -> true
    this.hammers = new Set(['starter']); // hammers you own, and the one in your hand
    this.hammer = 'starter';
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
    if (this.pen) { this.pen.label.visible = true; this.world.pens.setOwner(this.penIndex, null); }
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

  // Your frame and dumbbell as their levels are: the frame stands higher (with your pets on it).
  penHeight() { return this.world.pens.heightOf(this.penIndex); }
  applyLevels() {
    const pens = this.world.pens;
    pens.setLevel(this.penIndex, this.game.levels.pen[this.penIndex] || 1);
    pens.setDumbbell(this.penIndex, this.dumbbell);
    this.baseLabel.position.copy(this.pen.label.position);
    const h = this.penHeight();
    for (const p of this.placed) p.mesh.position.y = h;
    if (this.lifting) { this.lifting.hand.parent?.remove(this.lifting.hand); this.lifting = null; this.player.avatar.lifting = false; } // pick up the new one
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
      penLevel: this.game.levels.pen[this.penIndex] || 1,
      hammers: [...this.hammers], hammer: this.hammer, auras: [...this.auras], aura: this.aura, tutorial: this.tutorial,
      codesUsed: [...this.codesUsed], index, zoneClaimed: { ...this.zoneClaimed },
      income: this.stats.income, savedAt: Date.now(),
      gifts: { start: this.gifts.start, secs: this.gifts.secs, claimed: [...this.gifts.claimed] },
      bag: this.bag.map(item),
      placed: this.placed.map((p) => ({ ...item(p), x: p.mesh.position.x, z: p.mesh.position.z })),
    };
  }

  // Back where you left off: your progress as it was saved.
  loadProfile(d) {
    if (!d) return;
    for (const p of this.placed) { this.scene.remove(p.mesh); this.scene.remove(p.label); }
    this.placed = [];
    this.stats.strength = d.strength ?? this.stats.strength;
    this.stats.cash = d.cash ?? 0;
    this.passes = { ...(d.passes || {}) };
    this.potions = { ...(d.potions || {}) };
    this.dumbbell = d.dumbbell || 0;
    this.slotsBought = d.slotsBought || 0;
    this.game.levels.pen[this.penIndex] = Math.min(6, d.penLevel || 1);
    this.codesUsed = new Set(d.codesUsed || []);
    this.hammers = new Set(['starter', ...(d.hammers || []).filter((id) => HAMMER_BY_ID[id])]);
    this.hammer = this.hammers.has(d.hammer) ? d.hammer : 'starter';
    this.auras = new Set((d.auras || []).filter((id) => AURA_BY_ID[id]));
    this.aura = this.auras.has(d.aura) ? d.aura : '';
    this.applyGear();
    // the tutorial carries on where it was (players from before it existed, with pets placed, skip it)
    this.tutorial = Number.isFinite(d.tutorial) ? d.tutorial : (d.placed?.length ? TUTORIAL_DONE : 0);
    this.index = {};
    for (const [k, r] of Object.entries(d.index || {})) if (PET_BY_NAME[k]) this.index[k] = { ...r };
    this.zoneClaimed = { ...(d.zoneClaimed || {}) };
    if (d.gifts?.start) this.gifts = { start: d.gifts.start, secs: d.gifts.secs || 0, claimed: [...(d.gifts.claimed || [])] };
    this.resetGiftsIfNewDay();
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
    uidSeq = Math.max(uidSeq, ...[...this.bag, ...this.placed].map((b) => b.uid + 1), uidSeq);
    this.applyLevels();
    this.push({ stats: { ...this.stats } });
    this.syncBag();
  }

  push(patch) { this.ui.set(patch); }
  toast(text, color = '#ffffff') { this.ui.set({ toast: { text, color, at: Date.now() } }); }
  get pos() { return this.player.body.pos; }

  // ------------------------------------------------------------------ hitting eggs

  // Is there an egg close enough to hit? (Auto Swing only swings while there is.)
  eggInReach() {
    if (this.player.deadT > 0 || this.riding || this.held) return false;
    const p = this.pos;
    return this.world.spawners().some((sp) => sp.hittable().some((e) => Math.hypot(e.x - p.x, e.z - p.z) - 4.4 * e.grow < 7));
  }

  swing() {
    if (this.player.deadT > 0 || this.riding || this.held) return;
    this.player.swing();
    if (this.hitCool > 0) return;
    const p = this.pos;
    let best = null, bestD = Infinity, bestSp = null;
    for (const sp of this.world.spawners()) {
      for (const e of sp.hittable()) {
        const d = Math.hypot(e.x - p.x, e.z - p.z) - 4.4 * e.grow;
        if (d < 7 && d < bestD) { best = e; bestD = d; bestSp = sp; }
      }
    }
    if (!best) return;
    this.hitCool = this.passes.swing ? 0.11 : 0.22;
    this.player.ry = Math.atan2(best.x - p.x, best.z - p.z); // turn to face it
    const zone = bestSp.zone;
    // a hit takes your hammer's damage off the egg (and a little more the stronger you are)
    const damage = Math.max(1, (HAMMER_BY_ID[this.hammer]?.damage || 5) + Math.floor(this.stats.strength / 40));
    // swinging the hammer makes you stronger: your dumbbell's strength per rep, doubled by the potion
    // and multiplied by your aura
    this.stats.strength += DUMBBELLS[this.dumbbell].perRep * (this.potions.strength > 0 ? 2 : 1) * this.auraMult();
    if (bestSp.hit(best, damage)) { sound.smash(); this.hatch(best, zone); } else sound.hit();
  }

  // The egg broke: its pet stands where it was, still as a statue.
  hatch(egg, zone) {
    const pet = rollPet(zone.id);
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
    const pet = PET_BY_NAME[p.name];
    const zone = ZONES[p.zone - 1];
    if (!pet || !zone) return;
    const sp = this.world.spawners().find((x) => x.zone?.id === zone.id);
    const e = sp?.eggs[p.egg];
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
    if (!w) return;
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
      this.chase = { g, zoneId: w.zone.id, power: w.power, strong, attackT: 0, struck: false };
      sound.roar(w.titan ? 1.5 : 1); // the guardian roars behind you as it comes after you
    }
    this.toast(strong ? `You're strong enough! Ride to the Safe Zone!` : `Too weak (💪 ${w.power} needed)! Run!`, strong ? '#8cff5a' : '#ff6a5a');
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

  endChase() {
    if (!this.chase) return;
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
      const speed = this.player.rideSpeed * (c.strong ? 0.72 : 1.3) * (this.player.slow ? 0.5 : 1);
      const d = Math.hypot(g.pos.x - this.pos.x, g.pos.z - this.pos.z);
      const reach = 10 + 6 * (g.root.scale.x || 1);
      // it keeps roaring behind you all through the chase (louder up close)
      c.roarT = (c.roarT ?? 4) - dt;
      if (c.roarT <= 0) { c.roarT = 3.5 + Math.random() * 1.5; sound.roar(d < reach * 2 ? 1.3 : 1); }
      if (c.attackT > 0) {
        c.attackT += dt / 0.9;
        this.setStrike(g, c.attackT);
        if (!c.struck && c.attackT > 0.45) {
          c.struck = true;
          if (d < reach * 1.5) this.caught(g);
        }
        if (c.attackT >= 1) { c.attackT = 0; c.struck = false; this.setStrike(g, 0); }
        this.driveGuardian(g, dt, time, this.pos, speed * 0.3, 'chase');
      } else {
        this.driveGuardian(g, dt, time, this.pos, d < reach * 0.8 ? 0 : speed, 'chase');
        if (!c.strong && d < reach) { c.attackT = 0.001; c.struck = false; sound.roar(1.4); } // it lunges
      }
      this.kickUpDust(g, dt, Math.min(1, g.speed / 10));
      this.push({ chased: true });
    } else this.push({ chased: false });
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
    const cols = ['#f2c79a', '#5ab83a', '#3a6ad8', '#2a2a3a', '#e8b98a', '#ffffff'];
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
    const w = this.riding;
    this.riding = null;
    this.player.rideHeight = 0;
    this.titanCam(false);
    this.player.deadT = 2.4;
    this.shatter();
    if (w) {
      this.scene.remove(w.mesh);
      this.poof(w.mesh.position, w.scale);
    }
    this.endChase();
    this.toast('You got caught! The pet ran away…', '#ff6a5a');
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
    if (this.placed.length >= this.capacity()) { this.toast('Your frame is full! Upgrade your Frame.', '#ffd23a'); return; }
    this.bag = this.bag.filter((b) => b !== item);
    const mesh = buildPet(item.pet);
    mesh.scale.setScalar(penScale(item));
    mesh.position.set(x, this.penHeight(), z);
    this.scene.add(mesh);
    const label = makeBillboard([
      { text: `${formatMoney(item.money)}/s`, size: 46, fill: '#5ff04a', stroke: 'rgba(0,0,0,0.6)' },
      { text: item.pet.rarity, size: 40, fill: RARITY_COLOR[item.pet.rarity], stroke: 'rgba(0,0,0,0.6)' },
    ], 3.2);
    this.scene.add(label);
    this.placed.push({ ...item, mesh, label, target: null, wait: Math.random() * 2 });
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
        hammers: [...this.hammers], hammer: this.hammer, auras: [...this.auras], aura: this.aura,
        slots: this.capacity(), slotPrice: slotPrice(this.slotsBought),
        index: JSON.parse(JSON.stringify(this.index)), zoneClaimed: { ...this.zoneClaimed }, unclaimed,
      },
    });
  }

  // ------------------------------------------------------------------ the Hammer Shop and the Aura Shop

  auraMult() { return AURA_BY_ID[this.aura]?.mult || 1; }

  buyHammer(id) {
    const h = HAMMER_BY_ID[id];
    if (!h || this.hammers.has(id) || !this.pay(h.price)) return;
    this.hammers.add(id);
    this.toast(`${h.name} bought! ${formatMoney(h.damage).slice(1)} Damage`, '#8cff5a');
    this.equipHammer(id);
  }

  equipHammer(id) {
    if (!this.hammers.has(id)) return;
    this.hammer = id;
    this.applyGear();
    this.push({ stats: { ...this.stats } });
    this.syncShop();
    this.game.net?.save?.();
  }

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

  // the hammer in your hand and the aura round you, as equipped
  applyGear() {
    this.player.avatar.setTool(createHammerMesh(this.hammer));
    if (this.auraFx) { this.auraFx.dispose(); this.auraFx = null; }
    const a = AURA_BY_ID[this.aura];
    if (a) { this.auraFx = new AuraFx(a.colors); this.player.root.add(this.auraFx.root); }
    this.stats.multiplier = this.auraMult();
  }

  // Walk up to a shop stall in the Starting Place and its popup opens; walk away and it closes.
  updateShops() {
    const p = this.pos;
    for (const [kind, at] of [['hammer', PLAZA.hammerShop], ['aura', PLAZA.auraShop]]) {
      const inside = !this.riding && this.player.deadT <= 0 && Math.hypot(p.x - at.x, p.z - (at.z + 13)) < 13;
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
    } else if (kind === 'dumbbell') {
      const next = DUMBBELLS[this.dumbbell + 1];
      if (!next || !this.pay(next.price)) return;
      this.dumbbell += 1;
      this.applyLevels();
      sound.coins();
      this.toast(`${next.name} Dumbbell! +${formatMoney(next.perRep).slice(1)} Strength per hit`, '#8cff5a');
    } else if (kind === 'strength') {
      const p = STRENGTH_PACKS.find((x) => x.id === id);
      if (!p || !this.pay(p.price)) return;
      this.stats.strength += p.amount;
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
    } else if (kind === 'slot') {
      if (!this.pay(slotPrice(this.slotsBought))) return;
      this.slotsBought += 1;
      this.toast(`Your frame now holds ${this.capacity()} pets!`, '#8cff5a');
    }
    this.push({ stats: { ...this.stats } });
    this.syncShop();
  }

  redeem(code) {
    const key = String(code || '').trim().toUpperCase();
    const c = CODES[key];
    if (!c) { this.toast('That code is not valid.', '#ff6a5a'); return; }
    if (this.codesUsed.has(key)) { this.toast('You already used that code.', '#ffd23a'); return; }
    this.codesUsed.add(key);
    if (c.cash) this.stats.cash += c.cash;
    if (c.strength) this.stats.strength += c.strength;
    if (c.potion) this.potions[c.potion] = (this.potions[c.potion] || 0) + c.minutes * 60;
    this.toast(`Code redeemed: ${c.text}`, '#8cff5a');
    this.push({ stats: { ...this.stats } });
    this.syncShop();
  }

  growAll() { this.toast('No eggs growing! Merge 3 of the same pets at the Animal Merger.', '#ffd23a'); }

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
    this.stats.cash += g.cash;
    this.push({ stats: { ...this.stats }, cashPop: { amount: g.cash, at: performance.now() } });
    this.toast(`Playtime Gift: +${formatMoney(g.cash)}!`, '#8cff5a');
    this.syncGifts();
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
    this.stats.cash += rw.cash;
    this.stats.strength += rw.strength;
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
    this.stats.cash += this.zoneReward(zoneId);
    this.toast(`Zone complete! +${formatMoney(this.zoneReward(zoneId))}`, '#ffd23a');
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

  // ------------------------------------------------------------------ training on the dumbbell

  // Stand in the shining ring in your base and you pick up the dumbbell and lift it, over and over;
  // every rep adds your dumbbell's strength per rep. Strength decides which stage's pets you can
  // steal (each egg's label shows the 💪 it needs).
  updateLifting(dt) {
    const p = this.pos, spot = this.pen.spot;
    const on = Math.hypot(p.x - spot.x, p.z - spot.z) < LIFT_RADIUS && !this.riding && !this.held && this.player.deadT <= 0;
    const av = this.player.avatar;
    if (on && !this.lifting) {
      const hand = new THREE.Group();
      const bell = buildDumbbell(this.dumbbell);
      bell.scale.multiplyScalar(0.55);
      bell.position.set(0, -0.75 * 0.55 - 0.2, 0.3);
      hand.add(bell);
      if (av.holdInHand(hand)) {
        this.lifting = { hand, phase: 0 };
        av.lifting = true;
        this.pen.bell.visible = false;
      }
    } else if (!on && this.lifting) {
      this.lifting.hand.parent?.remove(this.lifting.hand);
      this.lifting = null;
      av.lifting = false;
      av.liftK = 0;
      this.pen.bell.visible = true;
    }
    if (!this.lifting) return;
    const L = this.lifting;
    const before = L.phase;
    L.phase += dt / 0.9; // one rep every 0.9 s
    av.liftK = (1 - Math.cos(L.phase * Math.PI * 2)) / 2;
    if (Math.floor(L.phase + 0.5) > Math.floor(before + 0.5)) { // at the top of each rep
      const gain = Math.round(DUMBBELLS[this.dumbbell].perRep * (this.potions.strength > 0 ? 2 : 1) * this.auraMult());
      this.stats.strength += gain;
      this.push({ strengthPop: { amount: gain, at: performance.now() } });
      const pop = makeBillboard([{ text: `+${gain} 💪`, size: 56, fill: '#8cff5a', stroke: 'rgba(0,0,0,0.8)' }], 1.6);
      pop.position.set(p.x, 7.5, p.z);
      this.scene.add(pop);
      this.dust.push({ m: pop, t: 0, life: 0.9, v: new THREE.Vector3(0, 4, 0), text: true });
    }
  }

  // ------------------------------------------------------------------ every frame

  update(dt, time) {
    this.hitCool = Math.max(0, this.hitCool - dt);
    const p = this.pos;
    this.updateLifting(dt);
    this.updateShops();
    if (this.shattered && this.player.deadT <= 0.3) {
      this.shattered = false;
      this.player.avatar.root.visible = true;
      if (this.player.tag) this.player.tag.visible = true;
      this.poof(this.pos, 1);
    }
    this.auraFx?.update(dt);
    // the base pays out: $20 every 2 seconds, shown popping up next to your cash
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
      const pay = 20 * (this.passes.cash ? 2 : 1) * (this.potions.cash > 0 ? 2 : 1);
      this.stats.cash += pay;
      this.push({ cashPop: { amount: pay, at: performance.now() } });
    }

    // pets just hatched pop up; they stand still as statues until taken (or wander off after a while)
    this.wild = this.wild.filter((w) => {
      w.born += dt;
      w.life -= dt;
      const k = Math.min(1, w.born / 0.45);
      w.mesh.scale.setScalar(w.scale * (k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.25 * Math.sin(k * Math.PI)) : 1));
      animatePet(w.mesh, dt, 0);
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
    const near = !this.riding && this.player.deadT <= 0 ? this.nearestWild() : null;
    const holding = this.touchHold || this.game.input?.keys.has('KeyE');
    if (!near || !holding) { this.takeFill = 0; this.tookTooHeavy = false; }
    else if (!this.tookTooHeavy) {
      this.takeFill = Math.min(1, this.takeFill + dt / 0.8);
      if (this.takeFill >= 1) {
        this.takeFill = 0; this.take();
      }
    }
    const heavy = near && this.stats.strength < near.power;
    this.push({ prompt: near ? { key: 'E', verb: heavy ? 'Too weak! Hold to risk it' : 'Hold to climb on', title: near.pet.name, fill: +this.takeFill.toFixed(2), need: near.power, heavy } : null, riding: !!this.riding });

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
    if (inBase && this.bag.length && !this.held) {
      const item = this.bag[0];
      const mesh = buildPet(item.pet);
      mesh.scale.setScalar(0.42);
      mesh.position.set(0, 4.6, 1.2);
      this.player.root.add(mesh);
      this.player.avatar.holding = true;
      this.held = { item, mesh };
    } else if (this.held && (!inBase || !this.bag.includes(this.held.item))) this.dropHeld();
    this.guide.update(dt); // the guide arrows and the message at the bottom of the screen

    // your pets wander about their frame, earning
    // potions run down
    for (const k of Object.keys(this.potions)) {
      const before = Math.ceil(this.potions[k]);
      this.potions[k] = Math.max(0, this.potions[k] - dt);
      if (Math.ceil(this.potions[k]) !== before) this.potionsDirty = true;
    }
    this.player.speedBoost = this.potions.speed > 0 ? 1.25 : 1;
    const cashMult = (this.passes.cash ? 2 : 1) * (this.potions.cash > 0 ? 2 : 1);
    let income = 0;
    for (const pet of this.placed) {
      income += pet.money * cashMult;
      if (pet.wait > 0) { pet.wait -= dt; animatePet(pet.mesh, dt, 0); }
      else {
        if (!pet.target) pet.target = this.randomPenSpot();
        const m = pet.mesh.position;
        const dx = pet.target.x - m.x, dz = pet.target.z - m.z, d = Math.hypot(dx, dz);
        if (d < 1) { pet.target = null; pet.wait = 1 + Math.random() * 3; }
        else {
          const sp = 5;
          m.x += (dx / d) * sp * dt; m.z += (dz / d) * sp * dt;
          pet.mesh.rotation.y = Math.atan2(dx, dz);
          animatePet(pet.mesh, dt, sp);
        }
      }
      pet.label.position.set(pet.mesh.position.x, pet.mesh.position.y + pet.mesh.userData.back * pet.mesh.scale.x + 3.5, pet.mesh.position.z);
    }
    this.stats.income = income;
    this.stats.cash += income * dt;
    this.uiT -= dt;
    if (this.uiT <= 0) {
      this.uiT = 0.2;
      this.push({ stats: { ...this.stats } });
      if (this.potionsDirty) { this.potionsDirty = false; this.syncShop(); }
    }
  }
}
