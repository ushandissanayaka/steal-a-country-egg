// One Starting Place: up to MAX_CLIENTS players, one frame each. The server checks who each player is
// (Boxity token), gives them a free frame, sends them their saved progress and keeps saving it, and
// shares everyone's position, look, ride and frame pets with the others.

import colyseus from 'colyseus';

const { Room } = colyseus;
import { MAX_CLIENTS, WORLD, ZONES } from '../shared/gameData.js';
import { RoomState, PlayerState } from './schema.js';
import { verifyPlayer } from '../auth/legionAuth.js';
import { loadForPlayer, saveProfile, cleanSave } from '../game/profiles.js';
import { reportScores } from '../game/leaderboardReporter.js';
import { recordScore, boards } from '../game/leaderboard.js';
import { badgesOnJoin, awardBadges, forgetBadges } from '../game/badges.js';
import { eventKnobs, onKnobs } from '../game/events.js';

const SAFE_Z = WORLD.lineZ;   // north of this line is the track; the Starting Place is safe
const TRAP_LIFE = 90_000;      // a trap stays set this long
const RECONNECT_SECONDS = 90; // a dropped player's place (and frame) is kept this long for them to come back
const BOARD_EVERY = 60; // seconds between leaderboard updates (the boards count down to it)

const short = (v, n) => String(v ?? '').slice(0, n);
const fin = (v) => { try { const n = Number(v); return Number.isFinite(n) ? n : 0; } catch { return 0; } };

export class StartingPlaceRoom extends Room {
  maxClients = MAX_CLIENTS;

  onCreate() {
    this.setState(new RoomState());
    this.setPatchRate(66);
    this.who = new Map(); // sessionId -> { key, account }
    // Bloxity events: the live knob values go to everyone as they change
    this.offKnobs = onKnobs((knobs) => this.broadcast('events', { knobs }));

    this.onMessage('move', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m) return;
      p.x = fin(m.x); p.y = fin(m.y); p.z = fin(m.z); p.ry = fin(m.ry); p.anim = short(m.anim, 12);
      this.checkTraps(client.sessionId, p);
    });

    // ---- the bat and the traps
    // A bat swing: everyone sees it; a player in reach of the swing is hit (knocked down, and drops
    // the pet they are riding, for anyone to steal). The server checks the reach and the cool-down.
    this.swungAt = new Map();
    this.lastHit = new Map(); // victim id -> { by, at }: who may take the egg off their head
    this.onMessage('swing', (client, m) => {
      const me = this.state.players.get(client.sessionId);
      if (!me) return;
      const now = Date.now();
      if (now - (this.swungAt.get(client.sessionId) || 0) < 450) return;
      this.swungAt.set(client.sessionId, now);
      const reach = Math.min(14, Math.max(6, fin(m?.reach) || 8));
      const target = m && typeof m.target === 'string' ? this.state.players.get(m.target) : null;
      let hit = '';
      if (target && m.target !== client.sessionId && target.z < SAFE_Z && Math.hypot(target.x - me.x, target.z - me.z) <= reach + 2) hit = m.target;
      if (hit) this.lastHit.set(hit, { by: client.sessionId, at: now });
      this.broadcast('swing', { by: client.sessionId, target: hit, x: me.x, z: me.z, power: Math.min(3, Math.max(1, fin(m?.power) || 1)) });
    });
    // Batted with an egg on your head: your client hands the egg to the player who hit you, and it
    // lands on THEIR head. Only the player who really just hit you can get it.
    this.onMessage('giveEgg', (client, m) => {
      const h = this.lastHit.get(client.sessionId);
      if (!m || !h || h.by !== m.to || Date.now() - h.at > 3000) return;
      this.lastHit.delete(client.sessionId);
      const to = this.clients.find((c) => c.sessionId === m.to);
      if (!to) return;
      to.send('getEgg', { from: client.sessionId, k: short(m.k, 40), z: fin(m.z), weight: fin(m.weight), money: fin(m.money), power: fin(m.power), wf: fin(m.wf), titan: !!m.titan, x: fin(m.x), y: fin(m.y), zz: fin(m.zz) });
    });
    // Traps: set on the ground out on the track (never in the Starting Place); up to MAX_TRAPS each,
    // gone after TRAP_LIFE. The first other player to step on one is caught by the leg.
    this.traps = new Map(); // id -> { id, by, x, z, at, hold }
    this.trapSeq = 0;
    this.onMessage('trap', (client, m) => {
      const me = this.state.players.get(client.sessionId);
      if (!me || !m) return;
      const x = fin(m.x), z = fin(m.z);
      if (z > SAFE_Z || Math.hypot(x - me.x, z - me.z) > 12) return;
      const mine = [...this.traps.values()].filter((t) => t.by === client.sessionId).sort((a, b) => a.at - b.at);
      const max = Math.min(6, Math.max(1, Math.floor(fin(m.max)) || 3));
      while (mine.length >= max) { const old = mine.shift(); this.traps.delete(old.id); this.broadcast('trapGone', { id: old.id }); }
      const t = { id: `t${++this.trapSeq}`, by: client.sessionId, x, z, at: Date.now(), hold: Math.min(8, Math.max(2, fin(m.hold) || 4)) };
      this.traps.set(t.id, t);
      this.broadcast('trap', t);
    });
    this.clock.setInterval(() => {
      const now = Date.now();
      for (const [id, t] of this.traps) if (now - t.at > TRAP_LIFE) { this.traps.delete(id); this.broadcast('trapGone', { id }); }
    }, 3000);
    this.onMessage('show', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m) return;
      if ('ride' in m) p.ride = short(m.ride, 200);
      if ('pets' in m) p.pets = short(m.pets, 4000);
      if ('look' in m) p.look = short(m.look, 4000);
      if ('name' in m && !this.who.get(client.sessionId)?.account) p.name = short(m.name, 24); // guests pick their shown name
      if ('pfp' in m) p.pfp = short(m.pfp, 400);
      if ('penLevel' in m) p.penLevel = Math.max(1, Math.min(6, Math.floor(Number(m.penLevel)) || 1));
      if ('gear' in m) p.gear = short(m.gear, 48);
      if ('tool' in m) p.tool = short(m.tool, 32);
      if ('carry' in m) p.carry = short(m.carry, 40);
      if ('bell' in m) p.bell = Math.max(0, Math.min(11, Math.floor(Number(m.bell)) || 0));
    });
    // Hatched pets are shared: when a player breaks an egg, everyone in the room sees its egg burst and
    // its pet standing there, and ANY player may steal it (hold E). The first claim wins.
    this.wild = new Map(); // id -> { pet data, at }
    this.onMessage('hatch', (client, m) => {
      if (!m || typeof m !== 'object') return;
      const id = `${client.sessionId}:${short(m.uid, 12)}`;
      const pet = {
        id, by: client.sessionId, name: short(m.name, 40), zone: Math.max(1, Math.min(ZONES.length, Math.floor(fin(m.zone)) || 1)),
        egg: Math.max(0, Math.floor(fin(m.egg))), titan: !!m.titan, scale: Math.max(0.1, Math.min(200, fin(m.scale))),
        drop: !!m.drop, money: Math.max(0, fin(m.money)), weight: Math.max(0, fin(m.weight)), power: Math.max(0, fin(m.power)), x: fin(m.x), z: fin(m.z),
      };
      // an egg lifted out of its nest onto someone's head: everyone sees it leave, nobody can take it
      if (m.lift) { this.broadcast('wild', { ...pet, lift: true }); return; }
      if (this.wild.size > 200) return;
      this.wild.set(id, { pet, at: Date.now() });
      this.broadcast('wild', pet);   // the hatcher learns its pet's room id too
    });
    this.onMessage('claim', (client, id) => {
      const w = this.wild.get(String(id));
      if (!w) { client.send('claimed', { id: String(id), by: '' }); return; } // gone already: nobody's now
      this.wild.delete(String(id));
      this.broadcast('claimed', { id: w.pet.id, by: client.sessionId });
    });
    this.clock.setInterval(() => { // pets nobody took wander off after a while
      const now = Date.now();
      for (const [id, w] of this.wild) if (now - w.at > 40_000) { this.wild.delete(id); this.broadcast('claimed', { id, by: '' }); }
    }, 5000);

    // the leaderboards: every player gets the top 10 of both boards and their own place, every minute
    this.boardAt = Date.now();
    this.clock.setInterval(() => {
      this.boardAt = Date.now();
      for (const c of this.clients) this.sendBoards(c);
    }, BOARD_EVERY * 1000);

    // ping: sent straight back, so the client can measure its round trip (its signal)
    this.onMessage('ping', (client, t) => { if (typeof t === 'number') { client.send('pong', t); client.send('clock', Date.now()); } }); // clock: everyone's day and night match
    // signed in (or out) while playing: who they are changes in place, in the same room and frame
    this.onMessage('auth', async (client, m) => {
      try {
        const who = await verifyPlayer({ token: m?.token, guestKey: m?.guestKey }, client.sessionId);
        const prev = this.who.get(client.sessionId);
        const p = this.state.players.get(client.sessionId);
        if (!p || !client || (prev && prev.key === who.key)) return;
        this.who.set(client.sessionId, who);
        if (who.name) p.name = who.name;
        else if (m?.name) p.name = short(m.name, 24);
        const profile = await loadForPlayer(who);
        client.send('welcome', { plot: p.plot, profile, account: who.account, name: p.name, reauth: true });
        badgesOnJoin(who.key, profile);
        if (profile) recordScore(who.key, p.name, profile);
        this.sendBoards(client);
      } catch (err) { console.warn('[room] re-auth failed:', err?.message || err); }
    });

    this.onMessage('save', (client, data) => {
      try {
        const who = this.who.get(client.sessionId);
        const clean = cleanSave(data);
        if (!who || !clean) return;
        saveProfile(who.key, clean);
        reportScores(who.key, clean);
        awardBadges(who.key, clean); // achievements the progress has reached
        recordScore(who.key, this.state.players.get(client.sessionId)?.name, clean);
      } catch (err) {
        console.warn('[room] bad save from', client.sessionId, err?.message || err); // one bad message never stops the server
      }
    });
  }

  // A player moved: the first trap of someone else's they step on snaps shut on their leg.
  checkTraps(id, p) {
    for (const [tid, t] of this.traps || []) {
      if (t.by === id || Math.hypot(t.x - p.x, t.z - p.z) > 2.4) continue;
      this.traps.delete(tid);
      this.broadcast('sprung', { id: tid, victim: id, by: t.by, hold: t.hold, x: t.x, z: t.z });
      return;
    }
  }

  async onAuth(client, options) {
    return verifyPlayer(options || {}, client.sessionId);
  }

  async onJoin(client, options, who) {
    this.who.set(client.sessionId, who);
    // a free frame
    const taken = new Set([...this.state.players.values()].map((p) => p.plot));
    // the frame they had before (coming back after a lost connection), if it is free; else the first free one
    const want = Math.floor(Number(options?.plot));
    let plot = 0;
    if (Number.isFinite(want) && want >= 0 && want < MAX_CLIENTS && !taken.has(want)) plot = want;
    else while (taken.has(plot)) plot++;
    const p = new PlayerState();
    p.plot = plot;
    p.name = who.name || short(options?.name, 24) || 'Player';
    p.pfp = short(options?.pfp, 400);
    p.look = short(options?.look, 4000);
    // the look Bloxity verified beats the one the client sent
    if (who.outfitKey) { try { const l = JSON.parse(p.look || '{}'); if (l && typeof l.eq === 'object') p.look = short(JSON.stringify({ ...l, k: who.outfitKey }), 4000); } catch {} }
    this.state.players.set(client.sessionId, p);
    const profile = await loadForPlayer(who);
    client.send('welcome', { plot, profile, account: who.account, name: p.name });
    client.send('events', { knobs: eventKnobs() });
    badgesOnJoin(who.key, profile);
    if (profile) recordScore(who.key, p.name, profile);
    this.sendBoards(client);
  }

  sendBoards(client) {
    const who = this.who.get(client.sessionId);
    const next = Math.max(1, Math.round(BOARD_EVERY - (Date.now() - this.boardAt) / 1000));
    client.send('leaders', { ...boards(who?.key), next });
  }

  async onLeave(client, consented) {
    // lost the connection without leaving: their place, frame and progress wait for them to come back
    if (!consented && this.state.players.has(client.sessionId)) {
      try {
        await this.allowReconnection(client, RECONNECT_SECONDS);
        return; // back in, as if nothing happened
      } catch { /* did not come back in time */ }
    }
    this.state.players.delete(client.sessionId);
    for (const [id, t] of this.traps) if (t.by === client.sessionId) { this.traps.delete(id); this.broadcast('trapGone', { id }); }
    this.swungAt.delete(client.sessionId);
    const who = this.who.get(client.sessionId);
    if (who && ![...this.who.entries()].some(([id, w]) => id !== client.sessionId && w.key === who.key)) forgetBadges(who.key);
    this.who.delete(client.sessionId);
  }

  onDispose() { this.offKnobs?.(); }
}
