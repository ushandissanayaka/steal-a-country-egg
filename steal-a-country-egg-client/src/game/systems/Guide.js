// The guide: leads a new player through the game one step at a time with the guide arrows and a
// message at the bottom of the screen, then keeps guiding them by their Strength.
//
// The tutorial (saved, so it only runs once):
//   0  go to an egg on the furthest stage the player is strong enough for, and hold E to steal it
//      (it goes up on their head, and its protector wakes up behind them)
//   1  run home with it (past the Safe Zone) into the frame, to the glowing spot, and hold E to put it
//      down there: it hatches HATCH_SECS (30 s) later
//   2  while it hatches: visit the shops (their popups open as you walk up)
//   3  run on the treadmill for MILL_SECS
//   4  back to the egg: hold E, and a country ball pops out
// After that it tracks the player's Strength: it points at the eggs of the furthest stage whose pets
// they are strong enough to carry (a pet's weight decides the Strength it needs), tells them what the
// next stage needs, and sends them to the Shop for Strength when nothing is in reach.

import { GuideArrows } from '../entities/GuideArrows.js';
import { EGG_HEIGHT } from '../entities/EggSpawner.js';
import { PLAZA, PLOT, WORLD, ZONES, plotToWorld, formatMoney } from '../../shared/gameData.js';
import { isTouch } from '../../ui/responsive.js';
import { sound } from './Sound.js';

export const TUTORIAL_DONE = 5;
const short = (n) => formatMoney(n).slice(1);
const MILL_SECS = 20;
const SHOPS = [['xmas', 'Christmas Shop', '🎄'], ['aura', 'Trails Shop', '✨']];

export class Guide {
  constructor(hunt) {
    this.hunt = hunt;
    this.game = hunt.game;
    this.arrows = new GuideArrows(hunt.scene);
    this.placedAt = 0;
    this.egg = null;
    this.msgT = 0;
    this.shopsSeen = new Set();
    this.millT = 0;
  }

  get step() { return this.hunt.tutorial; }
  set step(v) {
    this.hunt.tutorial = v;
    if (v === TUTORIAL_DONE) {
      this.hunt.toast('Tutorial complete! Now get stronger and steal heavier countries! 💪', '#ffd23a');
      sound.coins(12);
    }
    this.game.net?.save?.();
  }

  // ground height (frames stand on raised floors)
  ground(x, z) { return this.game.physics?.groundAt(x, z) || 0; }

  at(x, z, h = 10, r = 1) { return { x, z, y: this.ground(x, z), h, r }; }

  frameSpot() {
    const pen = this.hunt.pen;
    const p = plotToWorld(pen.plot, (PLOT.penMinX + PLOT.penMaxX) / 2 + 20, 0);
    return this.at(p.x, p.z, 12, 2.2);
  }

  safeZone() {
    const p = this.hunt.pos;
    return this.at(Math.max(-WORLD.openingHalf + 20, Math.min(WORLD.openingHalf - 20, p.x)), WORLD.lineZ + 14, 9, 2);
  }

  eggTarget(e) { return { x: e.x, z: e.z, y: 0, h: EGG_HEIGHT * (e.size || 1) + 16, r: 1.6 * (e.size || 1) }; }

  petTarget(w) { return { x: w.mesh.position.x, z: w.mesh.position.z, y: 0, h: (w.top || 4) * w.scale + 14, r: Math.max(1, w.scale * 0.5) }; }

  // the eggs out right now, with their zone
  eggs() {
    const out = [];
    for (const sp of this.hunt.world.spawners()) for (const e of sp.hittable()) out.push({ e, zone: sp.zone });
    return out;
  }

  // an egg on the furthest stage whose eggs the player is strong enough to carry (Stage 1 if none)
  pickEgg(str) {
    const all = this.eggs();
    const ok = all.filter((o) => o.e.power <= str + 15);
    const top = ok.length ? Math.max(...ok.map((o) => o.zone.id)) : 1;
    return (this.nearest(ok.filter((o) => o.zone.id === top), (o) => o.e) || this.nearest(all.filter((o) => o.zone.id === 1), (o) => o.e))?.e || null;
  }

  zoneName(e) {
    const z = this.eggs().find((o) => o.e === e)?.zone;
    return z ? z.name.replace(' Zone', '') : 'Stage 1';
  }

  nearest(list, f = (x) => x) {
    const p = this.hunt.pos;
    let best = null, bd = Infinity;
    for (const it of list) { const o = f(it); const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = it; } }
    return best;
  }

  update(dt) {
    const h = this.hunt, p = h.pos, str = h.stats.strength;
    const touch = isTouch();
    let target = null, msg = null;
    const wild = this.nearest(h.wild, (w) => w.mesh.position);

    switch (this.step) {
      case 0: { // go to an egg and steal it
        if (h.carry) { this.step = 1; break; }
        if (h.incubating.length) { this.step = 2; break; }
        if (!this.egg || this.egg.broken || this.egg.vis < 0.9 || this.egg.power > str + 15) this.egg = this.pickEgg(str);
        if (this.egg) target = this.eggTarget(this.egg);
        const close = this.egg && Math.hypot(this.egg.x - p.x, this.egg.z - p.z) < 14 * (this.egg.size || 1);
        msg = close
          ? { text: 'Hold E to steal the egg! 🥚', key: 'E' }
          : { text: 'Follow the arrows to an egg! 🥚', sub: this.egg ? `${this.zoneName(this.egg)} · matches your 💪 ${short(str)}` : undefined };
        break;
      }
      case 1: { // home with it, into the frame, and down on the glowing spot
        if (h.incubating.length && !h.carry) { this.step = 2; break; }
        if (!h.carry) { this.step = 0; break; }
        if (!h.carry.safe) {
          target = this.safeZone();
          msg = { text: 'RUN home to your frame! 🏃', sub: 'The protector is right behind you!' };
          break;
        }
        target = this.frameSpot();
        const there = Math.hypot(target.x - p.x, target.z - p.z) < 10;
        msg = there ? { text: 'Hold E to place your egg here! 🥚', key: 'E' }
          : h.inMyPen(p.x, p.z, 2) ? { text: 'Put it down on the glowing spot! ✨' } : { text: 'Take the egg into your frame! 🏡' };
        break;
      }
      case 2: { // the shops while it hatches
        for (const [k] of SHOPS) if (h.atShop[k]) this.shopsSeen.add(k);
        const next = SHOPS.find(([k]) => !this.shopsSeen.has(k));
        if (!next) { this.step = 3; this.millT = 0; break; }
        const at = next[0] === 'aura' ? PLAZA.auraShop : PLAZA.christmasShop;
        target = this.at(at.x, at.z + 20, 14, 2.2);
        msg = { text: `Visit the ${next[1]}! ${next[2]}`, sub: `Shop ${this.shopsSeen.size + 1} of ${SHOPS.length} · your egg is hatching` };
        break;
      }
      case 3: { // the treadmill
        const mill = h.pen?.mill;
        if (!mill) { this.step = 4; break; }
        const on = !!h.player.treadmill;
        if (on) this.millT += dt;
        if (this.millT >= MILL_SECS) { this.step = 4; break; }
        target = on ? null : this.at(mill.center.x, mill.center.z, 12, 2.2);
        const left = Math.ceil(MILL_SECS - this.millT);
        msg = on ? { text: `Keep running! ${left}s ⚡`, sub: 'The treadmill makes you faster', progress: +(this.millT / MILL_SECS).toFixed(2) }
          : { text: 'Run on your treadmill! ⚡', sub: `Stay on it for ${MILL_SECS} seconds`, progress: this.millT > 0 ? +(this.millT / MILL_SECS).toFixed(2) : undefined };
        break;
      }
      case 4: { // back to the egg: hatch it
        if (!h.incubating.length) { this.step = h.placed.length ? TUTORIAL_DONE : h.carry ? 1 : 0; break; }
        const inc = h.incubating[0];
        target = this.at(inc.x, inc.z, 12, 1.8);
        const left = Math.ceil((inc.readyAt - Date.now()) / 1000);
        const close = Math.hypot(inc.x - p.x, inc.z - p.z) < 11;
        msg = left > 0 ? { text: `Back to your egg! It hatches in ${left}s 🥚` }
          : close ? { text: 'Hold E to hatch your egg! ✨', key: 'E' } : { text: 'Your egg is ready! Go hatch it 🥚' };
        break;
      }
      default: ({ target, msg } = this.free(str, wild, touch));
    }
    this.arrows.set(target);
    this.arrows.update(dt, p, (x, z) => this.ground(x, z), this.game.physics);
    // the message only goes to the screen when it changes (or its countdown moves)
    const key = msg ? JSON.stringify(msg) : '';
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.hunt.push({ guide: msg ? { ...msg, step: Math.min(this.step, TUTORIAL_DONE), of: TUTORIAL_DONE, tutorial: this.step < TUTORIAL_DONE } : null });
    }
  }

  // After the tutorial: lead by Strength.
  free(str, wild, touch) {
    const h = this.hunt;
    if (h.carry) return h.carry.safe
      ? { target: this.frameSpot(), msg: h.inMyPen(h.pos.x, h.pos.z, 2) ? { text: 'Hold E to place your egg! 🥚', key: 'E' } : { text: 'Take the egg to your frame! 🏡' } }
      : { target: this.safeZone(), msg: { text: 'RUN to the Safe Zone! 🏃', sub: 'The protector is awake!' } };
    const ready = h.incubating.find((i) => Date.now() >= i.readyAt);
    if (ready) return { target: this.at(ready.x, ready.z, 12, 1.8), msg: { text: 'An egg is ready! Hold E to hatch it ✨', key: 'E' } };
    if (h.riding) return { target: this.safeZone(), msg: { text: 'Ride back to the Safe Zone! 🏃' } };
    if (h.held) return { target: this.frameSpot(), msg: { text: touch ? 'Tap inside your frame to place it!' : 'Click inside your frame to place it!', cursor: touch ? 'tap' : 'click' } };
    if (h.bag.length) return { target: this.frameSpot(), msg: { text: 'Take your countries to your frame! 🏡' } };
    if (wild && Math.hypot(wild.mesh.position.x - h.pos.x, wild.mesh.position.z - h.pos.z) < 60) {
      return wild.power <= str
        ? { target: this.petTarget(wild), msg: { text: `Hold E to ${wild.remote ? 'steal' : 'climb on'}!`, sub: `${wild.weight.toFixed(1)} KG · 💪 ${short(wild.power)}`, key: 'E' } }
        : { target: null, msg: { text: `Too heavy! Needs 💪 ${short(wild.power)}`, sub: 'Get Strength in the Shop' } };
    }
    // the furthest stage with eggs whose pets the player can carry
    const ok = this.eggs().filter(({ e }) => e.power <= str);
    if (!ok.length) return { target: null, msg: { text: 'Get stronger in the Shop! 💪' } };
    const top = Math.max(...ok.map((o) => o.zone.id));
    const best = this.nearest(ok.filter((o) => o.zone.id === top), (o) => o.e);
    const zone = ZONES[top - 1];
    const next = ZONES[top];
    const maxKg = Math.max(...ok.filter((o) => o.zone.id === top).map((o) => o.e.weight));
    return {
      target: this.eggTarget(best.e),
      msg: {
        text: `Steal eggs in the ${zone.name}! 🥚`,
        sub: `Up to ${maxKg.toFixed(0)} KG` + (next ? ` · ${next.name.replace(' Zone', '')}: 💪 ${short(next.strength)}` : ''),
      },
    };
  }

}
