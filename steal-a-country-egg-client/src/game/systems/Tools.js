// The hotbar's two weapons, slot 1 and slot 2:
//  - the Bat: swing it (click / tap the screen, or F) and a player in front of you within reach is
//    knocked flat; if they were riding a pet they stole, it drops to the ground and anyone (you!)
//    can grab it with E. The Golden Bat pass reaches further and knocks harder.
//  - the Trap: set it on the ground in front of you (out on the track only). The next other player
//    to step on it is caught by the leg and can't walk for a few seconds - long enough to catch up
//    and bat the pet off them. You carry 3 (5 with the Mega Traps pass); a new one comes every 20s.
// The server checks the reach of every swing and springs the traps; this class shows it all.

import * as THREE from 'three';
import { WORLD } from '../../shared/gameData.js';
import { buildBat, buildTrap, BAT_SKINS } from '../entities/Weapons.js';
import { sound } from './Sound.js';

const REGEN = 20;   // seconds for a new trap
const COOLDOWN = 0.55;

export class Tools {
  constructor(game) {
    this.game = game;
    this.tool = null;        // null | 'bat' | 'trap'
    this.traps = new Map();  // id -> { mesh, x, z, by }
    this.caught = [];        // closed traps on someone's leg: { mesh, t }
    this.trapsLeft = this.maxTraps();
    this.regenT = 0;
    this.cool = 0;
    this.localSeq = 0;
  }

  get hunt() { return this.game.hunt; }
  get player() { return this.game.player; }
  get room() { return this.game.net?.room || null; }
  maxTraps() { return this.game.hunt?.passes?.megatrap ? 5 : 3; }
  skin() { return this.hunt?.passes?.goldbat ? 'gold' : (this.hunt?.bat || 'wood'); }
  reach() { return this.hunt?.passes?.goldbat ? 11 : 8; }
  holdSecs() { return this.hunt?.passes?.megatrap ? 6 : 4; }

  // ------------------------------------------------------------------ equipping

  // Pick a tool from the hotbar (picking the one in your hand puts it away).
  equip(kind) {
    this.tool = this.tool === kind ? null : kind;
    this.refreshHand();
    sound.click?.();
  }

  refreshHand() {
    const av = this.player.avatar;
    if (this.tool === 'bat') av.setTool(buildBat(this.skin()));
    else if (this.tool === 'trap') { const t = buildTrap(); t.scale.setScalar(0.45); t.rotation.x = -Math.PI / 2; t.position.z = 1.2; av.setTool(t); }
    else av.setTool(null);
    this.game.net?.show?.({ tool: this.tool === 'bat' ? `bat:${this.skin()}` : this.tool || '' });
    this.push();
  }

  push() {
    this.game.ui.set({ tools: { tool: this.tool, traps: this.trapsLeft, max: this.maxTraps(), skin: this.skin(), regen: this.trapsLeft < this.maxTraps() ? Math.ceil(REGEN - this.regenT) : 0 } });
  }

  // ------------------------------------------------------------------ using

  use() {
    if (!this.tool || this.player.deadT > 0 || this.cool > 0) return false;
    if (this.tool === 'bat') return this.swing();
    return this.setTrap();
  }

  swing() {
    this.cool = COOLDOWN;
    this.player.avatar.punch();
    sound.hit(0.35);
    // who is in front of you, in reach
    const me = this.player.root.position, ry = this.player.ry;
    const fx = Math.sin(ry), fz = Math.cos(ry);
    let best = null, bd = Infinity;
    for (const [id, o] of this.game.net?.others || []) {
      const p = o.root.position, dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
      if (d > this.reach() || p.z > WORLD.lineZ) continue;
      if (d > 3 && (dx * fx + dz * fz) / d < 0.35) continue;
      if (d < bd) { bd = d; best = id; }
    }
    // turn to face them
    if (best) { const p = this.game.net.others.get(best).root.position; this.player.ry = Math.atan2(p.x - me.x, p.z - me.z); }
    try { this.room?.send('swing', { target: best || '', reach: this.reach(), power: this.hunt?.passes?.goldbat ? 2 : 1 }); } catch {}
    if (!this.room && best == null) this.whiff();
    return true;
  }

  whiff() {
    const me = this.player.root.position;
    this.hunt?.poof?.({ x: me.x + Math.sin(this.player.ry) * 4, z: me.z + Math.cos(this.player.ry) * 4 }, 0.4);
  }

  setTrap() {
    const me = this.player.root.position;
    if (me.z > WORLD.lineZ - 2) { this.hunt.toast('Traps only work out on the track!', '#ffd23a'); return false; }
    if (this.trapsLeft <= 0) { this.hunt.toast(`No traps left! A new one comes in ${Math.ceil(REGEN - this.regenT)}s`, '#ffd23a'); return false; }
    this.cool = COOLDOWN;
    this.trapsLeft -= 1;
    const x = me.x + Math.sin(this.player.ry) * 3.2, z = me.z + Math.cos(this.player.ry) * 3.2;
    this.player.avatar.punch();
    sound.click?.();
    if (this.room) { try { this.room.send('trap', { x, z, max: this.maxTraps(), hold: this.holdSecs() }); } catch {} }
    else this.onTrap({ id: `local${++this.localSeq}`, by: 'me', x, z });
    this.push();
    return true;
  }

  // ------------------------------------------------------------------ what the room says

  onTrap(t) {
    if (this.traps.has(t.id)) return;
    const mesh = buildTrap();
    mesh.position.set(t.x, 0.05, t.z);
    mesh.rotation.y = Math.random() * Math.PI;
    this.game.scene.add(mesh);
    this.traps.set(t.id, { mesh, x: t.x, z: t.z, by: t.by });
  }

  onTrapGone({ id }) {
    const t = this.traps.get(id);
    if (!t) return;
    this.game.scene.remove(t.mesh);
    this.traps.delete(id);
  }

  onSprung({ id, victim, by, hold = 4, x, z }) {
    this.onTrapGone({ id });
    const mine = victim === this.room?.sessionId;
    const host = mine ? this.player.root : this.game.net?.others.get(victim)?.root;
    if (host) {
      const shut = buildTrap();
      shut.userData.close();
      shut.position.set(0, 0.05, 0);
      host.add(shut);
      this.caught.push({ mesh: shut, host, t: hold });
    }
    const near = Math.hypot(x - this.player.root.position.x, z - this.player.root.position.z) < 80;
    if (near) sound.smash?.();
    if (mine) {
      this.player.frozenT = hold;
      this.hunt.toast('🪤 Your leg is caught in a trap!', '#ff6a5a');
    } else if (by === this.room?.sessionId) {
      this.hunt.toast(`🪤 ${this.game.net?.others.get(victim)?.name || 'Someone'} stepped in your trap! Bat them!`, '#8cff5a');
    }
  }

  onSwing({ by, target, x, z, power = 1 }) {
    const net = this.game.net, myId = this.room?.sessionId;
    if (by !== myId) net?.others.get(by)?.avatar.punch();
    if (!target) { if (by === myId) this.whiff(); return; }
    const near = Math.hypot(x - this.player.root.position.x, z - this.player.root.position.z) < 80;
    if (near) sound.hit?.(1.4);
    if (target === myId) this.gotHit(x, z, power, net?.others.get(by)?.name, by);
    else {
      const o = net?.others.get(target);
      if (o) this.hunt?.poof?.(o.root.position, 0.6);
      if (by === myId) this.hunt.toast(`💥 You hit ${o?.name || 'them'}!`, '#8cff5a');
    }
  }

  // Someone batted you: you fly back and fall flat, and the pet you were riding drops. With an egg on
  // your head, the egg flies over onto the head of the player who hit you (if their hands are free),
  // and you are sent flying, spinning, much further.
  gotHit(fromX, fromZ, power, name, by) {
    const p = this.player.body, hunt = this.hunt;
    const them = by ? this.game.net?.stateOf(by) : null;
    const stolen = !!(hunt?.carry && them && !them.carry && !them.ride && hunt.giveCarry(by, name));
    const dropped = stolen || hunt?.dropRide?.(fromX, fromZ);
    const dx = p.pos.x - fromX, dz = p.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
    const push = (stolen ? 46 : 30) * power;
    p.vel.x = (dx / d) * push;
    p.vel.z = (dz / d) * push;
    p.vel.y = stolen ? 30 : 18;
    p.grounded = false;
    this.player.deadT = stolen ? 2 : 1.6;
    if (stolen) { this.player.spinT = 0.9; hunt.poof?.(p.pos, 0.8); }
    if (!stolen) hunt.toast(dropped ? `💥 ${name || 'A player'} hit you! You dropped your pet!` : `💥 ${name || 'A player'} hit you with a bat!`, '#ff6a5a');
  }

  // ------------------------------------------------------------------ every frame

  update(dt) {
    this.cool = Math.max(0, this.cool - dt);
    const max = this.maxTraps();
    if (this.trapsLeft < max) {
      this.regenT += dt;
      if (this.regenT >= REGEN) { this.regenT = 0; this.trapsLeft += 1; this.push(); }
      else if (Math.ceil(REGEN - this.regenT) !== this.game.ui.get().tools?.regen) this.push();
    } else this.regenT = 0;
    if (this.trapsLeft > max) { this.trapsLeft = max; this.push(); }
    // the closed traps on legs come off when the time is up
    this.caught = this.caught.filter((c) => {
      c.t -= dt;
      c.mesh.rotation.y += Math.sin(c.t * 30) * 0.02;
      if (c.t > 0) return true;
      c.host.remove(c.mesh);
      return false;
    });
    // offline: nobody to step in your traps; they still go after a while
    if (!this.room) for (const [id, t] of this.traps) { t.age = (t.age || 0) + dt; if (t.age > 90) this.onTrapGone({ id }); }
  }

  // the bat you hold changed (a new skin, or the Golden Bat)
  skinChanged() { if (this.tool === 'bat') this.refreshHand(); else this.push(); }
}

export const BAT_NAME = (skin) => BAT_SKINS[skin]?.name || 'Bat';
