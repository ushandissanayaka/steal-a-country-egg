// The guide: leads a new player through the game one step at a time with the guide arrows and a
// message at the bottom of the screen, then keeps guiding them by their Strength.
//
// The tutorial (saved, so it only runs once):
//   0  go to a Stage 1 egg and hit it              4  click inside the frame to place it
//   1  hold E to climb onto the pet                5  visit the Hammer Shop
//   2  ride it back to the Starting Place          6  visit the Aura Shop
//   3  take it to your frame                       7  lift the dumbbell for 20 seconds
// After that (step 8) it tracks the player's Strength: it points at the eggs of the furthest stage
// whose pets they are strong enough to carry (a pet's weight decides the Strength it needs), tells
// them what the next stage needs, and sends them to the dumbbell when nothing is in reach.

import { GuideArrows } from '../entities/GuideArrows.js';
import { EGG_HEIGHT } from '../entities/EggSpawner.js';
import { PLAZA, PLOT, WORLD, ZONES, plotToWorld, formatMoney } from '../../shared/gameData.js';
import { isTouch } from '../../ui/responsive.js';
import { sound } from './Sound.js';

export const TUTORIAL_DONE = 8;
const LIFT_FOR = 20;
const short = (n) => formatMoney(n).slice(1);

export class Guide {
  constructor(hunt) {
    this.hunt = hunt;
    this.game = hunt.game;
    this.arrows = new GuideArrows(hunt.scene);
    this.lifted = 0;
    this.placedAt = 0;
    this.egg = null;
    this.msgT = 0;
  }

  get step() { return this.hunt.tutorial; }
  set step(v) {
    this.hunt.tutorial = v;
    this.lifted = 0;
    if (v === TUTORIAL_DONE) {
      this.hunt.toast('Tutorial complete! Now get stronger and steal heavier pets! 💪', '#ffd23a');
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
      case 0: { // go to an egg and hit it
        if (h.wild.length) { this.step = 1; break; }
        if (!this.egg || this.egg.broken || this.egg.vis < 0.9) {
          // a Stage 1 egg the player will be strong enough to carry off
          const ok = this.eggs().filter(({ e, zone }) => zone.id === 1 && e.power <= str + 15);
          this.egg = (this.nearest(ok, (o) => o.e) || this.nearest(this.eggs().filter((o) => o.zone.id === 1), (o) => o.e))?.e || null;
        }
        if (this.egg) target = this.eggTarget(this.egg);
        const close = this.egg && Math.hypot(this.egg.x - p.x, this.egg.z - p.z) < 14 * (this.egg.size || 1);
        msg = close
          ? { text: touch ? 'Tap to hit the egg! 🔨' : 'Click to hit the egg! 🔨', sub: 'Or turn on Auto Swing', cursor: touch ? 'tap' : 'click' }
          : { text: 'Follow the arrows to an egg! 🥚' };
        break;
      }
      case 1: { // hold E to climb onto the pet
        if (h.riding) { this.step = 2; break; }
        if (!wild) { this.step = 0; break; }
        target = this.petTarget(wild);
        const heavy = wild.power > str;
        msg = heavy
          ? { text: `Too heavy! Needs 💪 ${short(wild.power)}`, sub: 'Lift the dumbbell to get stronger' }
          : { text: `Hold E to ${wild.remote ? 'steal' : 'climb on'}!`, sub: `${wild.weight.toFixed(1)} KG · 💪 ${short(wild.power)}`, key: 'E' };
        break;
      }
      case 2: { // ride it home
        if (h.bag.length) { this.step = 3; break; }
        if (!h.riding) { this.step = h.wild.length ? 1 : 0; break; }
        target = this.safeZone();
        msg = { text: 'Ride back to the Safe Zone! 🏃', sub: 'Cross the red line' };
        break;
      }
      case 3: { // to your frame
        if (h.held) { this.step = 4; this.placedAt = h.placed.length; break; }
        if (!h.bag.length) { this.step = h.placed.length ? 5 : 0; break; }
        target = this.frameSpot();
        msg = { text: 'Take your pet to your frame! 🏡' };
        break;
      }
      case 4: { // place it
        if (h.placed.length > this.placedAt) { this.step = 5; break; }
        if (!h.held) { this.step = h.bag.length ? 3 : 5; break; }
        target = this.frameSpot();
        msg = { text: touch ? 'Tap inside your frame to place it!' : 'Click inside your frame to place it!', cursor: touch ? 'tap' : 'click' };
        break;
      }
      case 5: case 6: { // the two shops
        const kind = this.step === 5 ? 'hammer' : 'aura';
        if (h.atShop[kind]) { this.step += 1; break; }
        const at = kind === 'hammer' ? PLAZA.hammerShop : PLAZA.auraShop;
        target = this.at(at.x, at.z + 13, 14, 2.2);
        msg = kind === 'hammer'
          ? { text: 'Visit the Hammer Shop! 🔨' }
          : { text: 'Visit the Aura Shop! ✨' };
        break;
      }
      case 7: { // lift the dumbbell for 20 seconds
        if (h.lifting) this.lifted += dt;
        const left = Math.max(0, Math.ceil(LIFT_FOR - this.lifted));
        if (left <= 0) { this.step = TUTORIAL_DONE; break; }
        const spot = h.pen.spot;
        target = this.at(spot.x, spot.z, 11, 1.8);
        msg = h.lifting
          ? { text: `Keep lifting! 💪 ${left}s`, progress: this.lifted / LIFT_FOR }
          : { text: 'Lift the dumbbell for 20s! 🏋️', sub: 'Stand in the shining ring' };
        break;
      }
      default: ({ target, msg } = this.free(str, wild, touch));
    }
    this.arrows.set(target);
    this.arrows.update(dt, p, (x, z) => this.ground(x, z));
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
    if (h.riding) return { target: this.safeZone(), msg: { text: 'Ride back to the Safe Zone! 🏃' } };
    if (h.held) return { target: this.frameSpot(), msg: { text: touch ? 'Tap inside your frame to place it!' : 'Click inside your frame to place it!', cursor: touch ? 'tap' : 'click' } };
    if (h.bag.length) return { target: this.frameSpot(), msg: { text: 'Take your pets to your frame! 🏡' } };
    if (wild && Math.hypot(wild.mesh.position.x - h.pos.x, wild.mesh.position.z - h.pos.z) < 60) {
      return wild.power <= str
        ? { target: this.petTarget(wild), msg: { text: `Hold E to ${wild.remote ? 'steal' : 'climb on'}!`, sub: `${wild.weight.toFixed(1)} KG · 💪 ${short(wild.power)}`, key: 'E' } }
        : { target: this.dumbbell(), msg: { text: `Too heavy! Needs 💪 ${short(wild.power)}`, sub: 'Lift the dumbbell' } };
    }
    // the furthest stage with eggs whose pets the player can carry
    const ok = this.eggs().filter(({ e }) => e.power <= str);
    if (!ok.length) return { target: this.dumbbell(), msg: { text: 'Lift the dumbbell to get stronger! 💪' } };
    const top = Math.max(...ok.map((o) => o.zone.id));
    const best = this.nearest(ok.filter((o) => o.zone.id === top), (o) => o.e);
    const zone = ZONES[top - 1];
    const next = ZONES[top];
    const maxKg = Math.max(...ok.filter((o) => o.zone.id === top).map((o) => o.e.weight));
    return {
      target: this.eggTarget(best.e),
      msg: {
        text: `Smash eggs in the ${zone.name}! 🥚`,
        sub: `Up to ${maxKg.toFixed(0)} KG` + (next ? ` · ${next.name.replace(' Zone', '')}: 💪 ${short(next.strength)}` : ''),
      },
    };
  }

  dumbbell() { const s = this.hunt.pen.spot; return this.at(s.x, s.z, 11, 1.8); }
}
