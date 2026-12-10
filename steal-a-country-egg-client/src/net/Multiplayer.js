// The game online: joins a Starting Place room, gets your frame and your saved progress, keeps saving
// it, and shows everyone else: their character walking about (or riding a pet they stole), their name
// on their frame and the pets in it. Guardians are not shared: each player only ever sees their own
// guardian chasing them; other players are just seen riding their pet.
// Without a server it falls back to saving in this browser, so the game always keeps your progress.

import * as THREE from 'three';
import { joinGame } from './connection.js';
import { bloxity } from '../bloxity/bloxity.js';
import { BloxityAvatar } from '../game/entities/BloxityAvatar.js';
import { createNameTag } from '../game/entities/NameTag.js';
import { buildPet, animatePet, PET_BY_NAME } from '../game/entities/Pets.js';
import { makeTextPlane } from '../game/util/canvasText.js';
import { createHammerMesh } from '../game/entities/Hammer.js';
import { AuraFx } from '../game/entities/Aura.js';
import { HAMMER_BY_ID, AURA_BY_ID } from '../game/systems/shopData.js';

const LOCAL_SAVE = 'sase_save_v1';
const SEND_EVERY = 0.1, SAVE_EVERY = 10;

export class Multiplayer {
  constructor(game) {
    this.game = game;
    this.others = new Map(); // sessionId -> remote
    this.room = null;
    this.sendT = 0;
    this.saveT = SAVE_EVERY;
    this.lastShow = {};
    window.addEventListener('beforeunload', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }

  async start() {
    try {
      const room = await joinGame({
        token: bloxity.token(), guestKey: bloxity.guestKey(),
        name: bloxity.displayName(), pfp: bloxity.pfp(), look: JSON.stringify(bloxity.equipped || {}),
      });
      this.attach(room);
    } catch (err) {
      console.warn('[net] playing offline:', err?.message || err);
      this.offline();
    }
  }

  offline() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(LOCAL_SAVE) || 'null'); } catch {}
    this.game.hunt.loadProfile(data);
  }

  attach(room) {
    this.room = room;
    bloxity.updateRoom(room.roomId);
    // shared hatched pets: anyone may steal one; the first claim wins
    room.onMessage('wild', (p) => { if (p && p.id) this.game.hunt?.onWild(p, p.by === room.sessionId); });
    room.onMessage('claimed', ({ id, by } = {}) => { if (id) this.game.hunt?.onClaimed(id, by === room.sessionId); });
    // the leaderboards: the top 10 of each board and your place, every minute
    room.onMessage('leaders', (m) => { if (m) { this.game.leaders = m; this.game.leadersAt = performance.now(); this.game.refreshLeaderboards(true); } });
    room.onMessage('pong', (t) => { if (typeof t === 'number') this.game.quality?.setPing(performance.now() - t); });
    room.onMessage('welcome', ({ plot, profile }) => {
      const hunt = this.game.hunt;
      hunt.setPen(plot);
      if (profile) hunt.loadProfile(profile);
      else this.offline(); // a new player here: anything saved in this browser before comes along
    });
    room.onLeave((code) => {
      this.room = null;
      for (const id of [...this.others.keys()]) this.remove(id);
      if (code > 1000) setTimeout(() => this.start(), 1500); // unexpected: find a server again
    });
  }

  save() {
    const data = this.game.hunt?.snapshot();
    if (!data) return;
    try { localStorage.setItem(LOCAL_SAVE, JSON.stringify(data)); } catch {}
    try { this.room?.send('save', data); } catch {}
  }

  sendHatch(p) { try { this.room?.send('hatch', p); } catch {} }
  claim(id) { try { this.room?.send('claim', id); } catch {} }

  // what others see of you, sent only when it changes
  show(patch) {
    const changed = Object.entries(patch).filter(([k, v]) => this.lastShow[k] !== v);
    if (!changed.length || !this.room) return;
    changed.forEach(([k, v]) => { this.lastShow[k] = v; });
    this.room.send('show', Object.fromEntries(changed));
  }

  update(dt) {
    this.saveT -= dt;
    if (this.saveT <= 0) { this.saveT = SAVE_EVERY; this.save(); }
    const room = this.room;
    if (!room) return;
    const hunt = this.game.hunt, me = this.game.player;
    // the ping to the server tells the quality manager how good the signal is
    this.pingT = (this.pingT || 0) - dt;
    if (this.pingT <= 0) { this.pingT = 2; room.send('ping', performance.now()); }
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = (this.game.quality?.signal() ?? 2) === 0 ? SEND_EVERY * 2 : SEND_EVERY; // a weak signal sends less often
      const p = me.root.position;
      room.send('move', { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), ry: +me.ry.toFixed(3), anim: me.avatar.anim });
      this.show({
        ride: hunt.riding ? JSON.stringify({ name: hunt.riding.pet.name, scale: +hunt.riding.scale.toFixed(2) }) : '',
        pets: JSON.stringify(hunt.placed.map((q) => ({ name: q.pet.name, scale: +q.mesh.scale.x.toFixed(2), x: Math.round(q.mesh.position.x), z: Math.round(q.mesh.position.z) }))),
        look: JSON.stringify(bloxity.equipped || {}),
        name: bloxity.displayName(), pfp: bloxity.pfp(),
        penLevel: this.game.levels.pen[hunt.penIndex] || 1, bell: hunt.dumbbell,
        gear: `${hunt.hammer}|${hunt.aura}`, // the hammer in your hand and the aura you wear
      });
    }
    // everyone else
    const seen = new Set();
    room.state.players?.forEach((st, id) => {
      if (id === room.sessionId) return;
      seen.add(id);
      let o = this.others.get(id);
      if (!o) o = this.add(id, st);
      this.sync(o, st, dt);
    });
    for (const id of [...this.others.keys()]) if (!seen.has(id)) this.remove(id);
  }

  add(id, st) {
    const scene = this.game.scene;
    let look = {};
    try { look = JSON.parse(st.look || '{}'); } catch {}
    const avatar = new BloxityAvatar({ equipped: look, skinUrl: bloxity.skinTextureUrlFor(look) });
    const root = new THREE.Group();
    root.add(avatar.root);
    root.position.set(st.x, st.y, st.z);
    const tag = createNameTag(st.name || 'Player');
    tag.position.y = 5.9;
    root.add(tag);
    scene.add(root);
    const o = { id, root, avatar, tag, name: st.name, ride: '', rideMesh: null, pets: '', petMeshes: [], plot: -1, penLabel: null };
    this.others.set(id, o);
    bloxity.playerInRoom(st.name);
    return o;
  }

  sync(o, st, dt) {
    const scene = this.game.scene;
    // glide to where they are
    const k = 1 - Math.exp(-dt * 12);
    const prev = o.root.position.clone();
    o.root.position.lerp(new THREE.Vector3(st.x, st.y, st.z), k);
    let d = st.ry - o.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    o.root.rotation.y += d * k;
    const speed = prev.distanceTo(o.root.position) / Math.max(dt, 1e-3);
    // riding the pet they stole
    if (st.ride !== o.ride) {
      o.ride = st.ride;
      if (o.rideMesh) { scene.remove(o.rideMesh); o.rideMesh = null; }
      let r = null;
      try { r = st.ride ? JSON.parse(st.ride) : null; } catch {}
      if (r && PET_BY_NAME[r.name]) {
        o.rideMesh = buildPet(PET_BY_NAME[r.name]);
        o.rideMesh.scale.setScalar(r.scale || 1);
        scene.add(o.rideMesh);
      }
    }
    if (o.rideMesh) {
      o.rideMesh.position.set(o.root.position.x, 0, o.root.position.z);
      o.rideMesh.rotation.y = o.root.rotation.y;
      animatePet(o.rideMesh, dt, speed);
    }
    o.avatar.anim = o.rideMesh ? 'ride' : st.anim || 'idle';
    o.avatar.speed = speed;
    o.avatar.toolOut = true;
    o.avatar.update(dt);
    if (st.pfp !== o.pfp) { o.pfp = st.pfp; this.pinFor(o); }
    // their hammer and aura
    if (st.gear !== o.gear) {
      o.gear = st.gear;
      const [hid = 'starter', aid = ''] = String(st.gear || '').split('|');
      o.avatar.setTool(createHammerMesh(HAMMER_BY_ID[hid] ? hid : 'starter'));
      if (o.aura) { o.aura.dispose(); o.aura = null; }
      if (AURA_BY_ID[aid]) { o.aura = new AuraFx(AURA_BY_ID[aid].colors); o.root.add(o.aura.root); }
    }
    o.aura?.update(dt);
    if (st.name !== o.name) {
      o.name = st.name;
      this.pinFor(o);
      o.root.remove(o.tag);
      o.tag = createNameTag(st.name || 'Player');
      o.tag.position.y = 5.9;
      o.root.add(o.tag);
    }
    // their frame: their name on it, and their pets standing in it
    if (st.plot !== o.plot) {
      this.resetPen(o);
      o.plot = st.plot;
      this.penName(o);
      o.penLevel = o.bell = -1;
    }
    // their frame's level (how high it stands) and their dumbbell
    const pens = this.game.world.pens;
    const theirs = o.plot >= 0 && o.plot !== this.game.hunt.penIndex;
    if (theirs && st.penLevel !== o.penLevel) {
      o.penLevel = st.penLevel;
      pens.setLevel(o.plot, st.penLevel || 1);
      o.pets = null; // stand their pets on the new floor
    }
    if (theirs && st.bell !== o.bell) { o.bell = st.bell; pens.setDumbbell(o.plot, st.bell || 0); }
    if (st.pets !== o.pets) {
      o.pets = st.pets;
      o.petMeshes.forEach((m) => scene.remove(m));
      o.petMeshes = [];
      let list = [];
      try { list = JSON.parse(st.pets || '[]'); } catch {}
      for (const q of list.slice(0, 40)) {
        if (!PET_BY_NAME[q.name]) continue;
        const m = buildPet(PET_BY_NAME[q.name]);
        m.scale.setScalar(Math.min(q.scale || 1, 5));
        m.position.set(q.x, pens.heightOf(o.plot), q.z);
        m.rotation.y = Math.random() * Math.PI * 2;
        scene.add(m);
        o.petMeshes.push(m);
      }
    }
  }

  // their location pin over their frame
  pinFor(o) {
    if (o.plot < 0 || o.plot === this.game.hunt.penIndex) return;
    this.game.world.pens.setOwner(o.plot, { name: o.name || 'Player', pfp: o.pfp || '', mine: false });
  }

  penName(o) {
    this.pinFor(o);
    const pens = this.game.world.pens.pens;
    if (o.penLabel) { o.penLabel.parent?.remove(o.penLabel); o.penLabel = null; }
    const pen = pens[o.plot];
    if (!pen || o.plot === this.game.hunt.penIndex) return;
    o.penLabel = makeTextPlane([{ text: `${o.name}'s Base`, size: 64, fill: '#ffffff', stroke: 'rgba(0,0,0,0.45)' }], 5);
    o.penLabel.rotation.copy(pen.label.rotation);
    o.penLabel.position.copy(pen.label.position);
    pen.label.parent.add(o.penLabel);
    pen.label.visible = false;
  }

  // a frame its owner left goes back to the plain level-1 frame
  resetPen(o) {
    if (o.plot < 0 || o.plot === this.game.hunt.penIndex) return;
    this.game.world.pens.setOwner(o.plot, null);
    this.game.world.pens.setLevel(o.plot, 1);
    this.game.world.pens.setDumbbell(o.plot, 0);
  }

  remove(id) {
    const o = this.others.get(id);
    if (!o) return;
    this.resetPen(o);
    const scene = this.game.scene;
    scene.remove(o.root);
    if (o.rideMesh) scene.remove(o.rideMesh);
    o.petMeshes.forEach((m) => scene.remove(m));
    if (o.penLabel) {
      o.penLabel.parent?.remove(o.penLabel);
      const pen = this.game.world.pens.pens[o.plot];
      if (pen && o.plot !== this.game.hunt.penIndex) pen.label.visible = true;
    }
    o.avatar.dispose?.();
    this.others.delete(id);
  }
}
