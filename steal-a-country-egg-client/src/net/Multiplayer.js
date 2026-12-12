// The game online: joins a Starting Place room, gets your frame and your saved progress, keeps saving
// it, and shows everyone else: their character walking about (or riding a pet they stole), their name
// on their frame and the pets in it. Guardians are not shared: each player only ever sees their own
// guardian chasing them; other players are just seen riding their pet.
// Without a server it falls back to saving in this browser, so the game always keeps your progress.

import * as THREE from 'three';
import { joinGame, reconnect } from './connection.js';
import { bloxity } from '../bloxity/bloxity.js';
import { BloxityAvatar } from '../game/entities/BloxityAvatar.js';
import { createNameTag } from '../game/entities/NameTag.js';
import { buildPet, animatePet, PET_BY_NAME } from '../game/entities/Pets.js';
import { makeTextPlane } from '../game/util/canvasText.js';
import { TrailFx as AuraFx } from '../game/entities/Trail.js';
import { AURA_BY_ID } from '../game/systems/shopData.js';
import { makeEggMesh } from '../game/entities/EggSpawner.js';

// another player's look as they sent it: { eq: equipped ids, p: proportions, k: outfit key } (older
// clients sent the equipped ids alone)
function parseLook(str) {
  let v = {};
  try { v = JSON.parse(str || '{}') || {}; } catch {}
  if (v && typeof v.eq === 'object') return { equipped: v.eq || {}, proportions: v.p || {}, outfitKey: typeof v.k === 'string' ? v.k : '' };
  return { equipped: v || {}, proportions: {}, outfitKey: '' };
}
import { ZONE_EGGS } from '../shared/gameData.js';
import { buildBat, buildTrap } from '../game/entities/Weapons.js';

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
    // signing in (or out) while playing: save, then join the SAME room again with the new identity, so
    // the server saves to the right account (and friends in this room stay together)
    this.userId = bloxity.user?._id || null;
    bloxity.onUser((u) => {
      const id = u?._id || null;
      if (id === this.userId) return;
      this.userId = id;
      if (!this.room) return;
      // the progress so far is saved where it belongs, then the server checks the new identity and
      // switches to it in place: same room, same frame, nobody is moved
      this.save();
      try { this.room.send('auth', { token: bloxity.token(), guestKey: bloxity.guestKey(), name: bloxity.displayName() }); } catch {}
    });
  }

  async start(roomId = null) {
    try {
      const room = await joinGame({
        token: bloxity.token(), guestKey: bloxity.guestKey(),
        name: bloxity.displayName(), pfp: bloxity.pfp(), look: JSON.stringify(bloxity.look()),
        ...(Number.isInteger(this.plot) ? { plot: this.plot } : {}), // the same frame as before, if it is free
      }, roomId);
      this.attach(room);
    } catch (err) {
      console.warn('[net] playing offline:', err?.message || err);
      this.offline();
    }
  }

  offline() {
    this.game.hunt.loadProfile(this.localSave(true));
  }

  // whose progress this browser is playing (an account, or this browser's guest)
  owner() { return bloxity.user?._id ? `u:${bloxity.user._id}` : 'guest'; }

  // the copy of the progress kept in this browser; anyOwner: also another identity's (offline play)
  localSave(anyOwner = false) {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(LOCAL_SAVE) || 'null'); } catch {}
    if (!data || (!anyOwner && data.owner && data.owner !== this.owner())) return null;
    return data;
  }

  attach(room, resumed = false) {
    this.room = room;
    if (resumed) this.lastShow = {}; // send what others see again
    bloxity.updateRoom(room.roomId);
    // shared hatched pets: anyone may steal one; the first claim wins
    room.onMessage('wild', (p) => { if (p && p.id) this.game.hunt?.onWild(p, p.by === room.sessionId); });
    room.onMessage('claimed', ({ id, by } = {}) => { if (id) this.game.hunt?.onClaimed(id, by === room.sessionId); });
    // the leaderboards: the top 10 of each board and your place, every minute
    room.onMessage('leaders', (m) => { if (m) { this.game.leaders = m; this.game.leadersAt = performance.now(); this.game.refreshLeaderboards(true); } });
    // the bat and the traps (see Tools.js)
    room.onMessage('swing', (m) => { if (m) this.game.tools?.onSwing(m); });
    room.onMessage('getEgg', (m) => { if (m) this.game.hunt?.receiveEgg(m); }); // you batted someone carrying an egg: it is yours now
    room.onMessage('trap', (m) => { if (m) this.game.tools?.onTrap(m); });
    room.onMessage('trapGone', (m) => { if (m) this.game.tools?.onTrapGone(m); });
    room.onMessage('sprung', (m) => { if (m) this.game.tools?.onSprung(m); });
    room.onMessage('clock', (ms) => { if (typeof ms === 'number') this.game.dayNight?.setServerNow(ms + (this.game.quality?.ping || 0) / 2); }); // the server's time: day and night match for everyone
    room.onMessage('pong', (t) => { if (typeof t === 'number') this.game.quality?.setPing(performance.now() - t); });
    // Bloxity events: the live knob values (reward multipliers) from the server
    room.onMessage('events', ({ knobs } = {}) => { this.game.eventKnobs = knobs && typeof knobs === 'object' ? knobs : {}; });
    room.onMessage('welcome', ({ plot, profile, reauth }) => {
      const hunt = this.game.hunt;
      this.plot = plot;
      if (!reauth) hunt.setPen(plot);
      this.lastShow = {};
      this.game.tools?.refreshHand(); // others see what is in your hand
      // the newer of the server's save and this browser's (a connection lost between two saves)
      const local = this.localSave();
      if (profile && local && (local.savedAt || 0) > (profile.savedAt || 0) + 1000) { hunt.loadProfile(local); this.save(); }
      else if (profile) hunt.loadProfile(profile);
      else if (!reauth) this.offline(); // a new player here: anything saved in this browser before comes along
    });
    room.onLeave(async (code) => {
      if (this.room !== room) return;
      this.room = null;
      const consented = code === 1000 || code === 4000;
      if (!consented) {
        // lost the connection: back into the SAME room, frame and everything (the server waits for us)
        this.game.ui?.set({ reconnecting: true });
        const back = await reconnect(room);
        this.game.ui?.set({ reconnecting: false });
        if (back) { console.info('[net] reconnected to the same room'); this.attach(back, true); return; }
      }
      for (const id of [...this.others.keys()]) this.remove(id);
      for (const id of [...(this.game.tools?.traps.keys() || [])]) this.game.tools.onTrapGone({ id });
      // the room is gone (a server restart): the same room id if it still exists, else a new room,
      // asking for the same frame
      if (!consented) setTimeout(() => this.start(room.roomId), 800);
    });
  }

  save() {
    const data = this.game.hunt?.snapshot();
    if (!data) return;
    try { localStorage.setItem(LOCAL_SAVE, JSON.stringify({ ...data, owner: this.owner() })); } catch {}
    try { this.room?.send('save', data); } catch {}
  }

  sendHatch(p) { try { this.room?.send('hatch', p); } catch {} }
  claim(id) { try { this.room?.send('claim', id); } catch {} }
  giveEgg(to, egg) { try { this.room?.send('giveEgg', { to, ...egg }); } catch {} }
  // what another player in the room is doing ({ carry, ride, ... } from the room state), or null
  stateOf(id) { return this.room?.state.players?.get(id) || null; }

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
        look: JSON.stringify(bloxity.look()),
        name: bloxity.displayName(), pfp: bloxity.pfp(),
        penLevel: this.game.levels.pen[hunt.penIndex] || 1,
        gear: hunt.aura || '', // the aura you wear
        carry: hunt.carry ? `${hunt.carry.zone.id}:${hunt.carry.kind.id}` : '', // the egg on your head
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
    const look = parseLook(st.look);
    const avatar = new BloxityAvatar({ equipped: look.equipped, proportions: look.proportions, outfitKey: look.outfitKey, skinUrl: bloxity.skinTextureUrlFor(look.equipped) });
    const root = new THREE.Group();
    root.add(avatar.root);
    root.position.set(st.x, st.y, st.z);
    const tag = createNameTag(st.name || 'Player');
    tag.position.y = 5.9;
    root.add(tag);
    scene.add(root);
    const o = { id, root, avatar, lookStr: st.look, tag, name: st.name, ride: '', rideMesh: null, pets: '', petMeshes: [], plot: -1, penLabel: null };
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
    // far players: out in the fog they are not drawn; past animNear they animate every third frame
    const q = this.game.quality?.settings, me = this.game.player?.root.position;
    const dist = me ? Math.hypot(o.root.position.x - me.x, o.root.position.z - me.z) : 0;
    o.root.visible = dist < (q?.far ?? 3000) * 0.85;
    // they changed their look (or body shape): redraw it
    if (st.look !== o.lookStr) {
      o.lookStr = st.look;
      const look = parseLook(st.look);
      o.avatar.setLook({ ...look, skinUrl: bloxity.skinTextureUrlFor(look.equipped) }).catch(() => {});
    }
    o.animDt = (o.animDt || 0) + dt;
    o.skip = ((o.skip || 0) + 1) % 3;
    const animNow = o.root.visible && (dist < (q?.animNear ?? 400) || o.skip === 0);
    const adt = Math.min(o.animDt, 0.25);
    if (animNow) o.animDt = 0;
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
    if (animNow) o.avatar.update(adt);
    if (st.pfp !== o.pfp) { o.pfp = st.pfp; this.pinFor(o); }
    // their aura (older clients send "tool|aura")
    if (st.gear !== o.gear) {
      o.gear = st.gear;
      const aid = String(st.gear || '').split('|').pop();
      if (o.aura) { o.aura.dispose(); o.aura = null; }
      if (AURA_BY_ID[aid]) { o.aura = new AuraFx(AURA_BY_ID[aid].colors); o.root.add(o.aura.root); }
    }
    if (animNow) o.aura?.update(adt);
    // what is in their hand: their bat or a trap
    if (st.tool !== o.tool) {
      o.tool = st.tool;
      const [kind, skin] = String(st.tool || '').split(':');
      if (kind === 'bat') o.avatar.setTool(buildBat(skin));
      else if (kind === 'trap') { const t = buildTrap(); t.scale.setScalar(0.45); t.rotation.x = -Math.PI / 2; t.position.z = 1.2; o.avatar.setTool(t); }
      else o.avatar.setTool(null);
    }
    o.avatar.toolOut = true;
    // an egg held up over their head
    if ((st.carry || '') !== (o.carry || '')) {
      o.carry = st.carry || '';
      if (o.carryMesh) { o.root.remove(o.carryMesh); o.carryMesh = null; }
      const [zid, kid] = o.carry.split(':');
      const kind = (ZONE_EGGS[zid] || []).find((k) => k.id === kid);
      if (kind) { o.carryMesh = makeEggMesh(kind); o.carryMesh.scale.setScalar(0.36); o.carryMesh.position.y = 5.7; o.root.add(o.carryMesh); }
      o.avatar.holding = !!kind;
      o.avatar.holdAngle = kind ? -3.05 : undefined;
    }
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
      o.penLevel = -1;
    }
    // their frame's level (how high it stands)
    const pens = this.game.world.pens;
    const theirs = o.plot >= 0 && o.plot !== this.game.hunt.penIndex;
    if (theirs && st.penLevel !== o.penLevel) {
      o.penLevel = st.penLevel;
      pens.setLevel(o.plot, st.penLevel || 1);
      o.pets = null; // stand their pets on the new floor
    }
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
