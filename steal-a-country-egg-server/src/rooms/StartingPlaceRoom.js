// One Starting Place: up to MAX_CLIENTS players, one frame each. The server checks who each player is
// (Boxity token), gives them a free frame, sends them their saved progress and keeps saving it, and
// shares everyone's position, look, ride and frame pets with the others.

import colyseus from 'colyseus';

const { Room } = colyseus;
import { MAX_CLIENTS } from '../shared/gameData.js';
import { RoomState, PlayerState } from './schema.js';
import { verifyPlayer } from '../auth/legionAuth.js';
import { loadForPlayer, saveProfile, cleanSave } from '../game/profiles.js';
import { reportScores } from '../game/leaderboardReporter.js';
import { recordScore, boards } from '../game/leaderboard.js';

const BOARD_EVERY = 60; // seconds between leaderboard updates (the boards count down to it)

const short = (v, n) => String(v ?? '').slice(0, n);
const fin = (v) => { try { const n = Number(v); return Number.isFinite(n) ? n : 0; } catch { return 0; } };

export class StartingPlaceRoom extends Room {
  maxClients = MAX_CLIENTS;

  onCreate() {
    this.setState(new RoomState());
    this.setPatchRate(66);
    this.who = new Map(); // sessionId -> { key, account }

    this.onMessage('move', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m) return;
      p.x = fin(m.x); p.y = fin(m.y); p.z = fin(m.z); p.ry = fin(m.ry); p.anim = short(m.anim, 12);
    });
    this.onMessage('show', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m) return;
      if ('ride' in m) p.ride = short(m.ride, 200);
      if ('pets' in m) p.pets = short(m.pets, 4000);
      if ('look' in m) p.look = short(m.look, 2000);
      if ('name' in m && !this.who.get(client.sessionId)?.account) p.name = short(m.name, 24); // guests pick their shown name
      if ('pfp' in m) p.pfp = short(m.pfp, 400);
      if ('penLevel' in m) p.penLevel = Math.max(1, Math.min(6, Math.floor(Number(m.penLevel)) || 1));
      if ('gear' in m) p.gear = short(m.gear, 48);
      if ('bell' in m) p.bell = Math.max(0, Math.min(11, Math.floor(Number(m.bell)) || 0));
    });
    // Hatched pets are shared: when a player breaks an egg, everyone in the room sees its egg burst and
    // its pet standing there, and ANY player may steal it (hold E). The first claim wins.
    this.wild = new Map(); // id -> { pet data, at }
    this.onMessage('hatch', (client, m) => {
      if (!m || typeof m !== 'object') return;
      const id = `${client.sessionId}:${short(m.uid, 12)}`;
      const pet = {
        id, by: client.sessionId, name: short(m.name, 40), zone: Math.max(1, Math.min(12, Math.floor(fin(m.zone)) || 1)),
        egg: Math.max(0, Math.floor(fin(m.egg))), titan: !!m.titan, scale: Math.max(0.1, Math.min(200, fin(m.scale))),
        money: Math.max(0, fin(m.money)), weight: Math.max(0, fin(m.weight)), power: Math.max(0, fin(m.power)), x: fin(m.x), z: fin(m.z),
      };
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
    this.onMessage('ping', (client, t) => { if (typeof t === 'number') client.send('pong', t); });
    this.onMessage('save', (client, data) => {
      try {
        const who = this.who.get(client.sessionId);
        const clean = cleanSave(data);
        if (!who || !clean) return;
        saveProfile(who.key, clean);
        reportScores(who.key, clean);
        recordScore(who.key, this.state.players.get(client.sessionId)?.name, clean);
      } catch (err) {
        console.warn('[room] bad save from', client.sessionId, err?.message || err); // one bad message never stops the server
      }
    });
  }

  async onAuth(client, options) {
    return verifyPlayer(options || {}, client.sessionId);
  }

  async onJoin(client, options, who) {
    this.who.set(client.sessionId, who);
    // a free frame
    const taken = new Set([...this.state.players.values()].map((p) => p.plot));
    let plot = 0;
    while (taken.has(plot)) plot++;
    const p = new PlayerState();
    p.plot = plot;
    p.name = who.name || short(options?.name, 24) || 'Player';
    p.pfp = short(options?.pfp, 400);
    p.look = short(options?.look, 2000);
    this.state.players.set(client.sessionId, p);
    const profile = await loadForPlayer(who);
    client.send('welcome', { plot, profile, account: who.account, name: p.name });
    if (profile) recordScore(who.key, p.name, profile);
    this.sendBoards(client);
  }

  sendBoards(client) {
    const who = this.who.get(client.sessionId);
    const next = Math.max(1, Math.round(BOARD_EVERY - (Date.now() - this.boardAt) / 1000));
    client.send('leaders', { ...boards(who?.key), next });
  }

  onLeave(client) {
    this.state.players.delete(client.sessionId);
    this.who.delete(client.sessionId);
  }
}
