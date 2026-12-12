// The game server: Express (GET /health for Boxity, nothing else public) + Colyseus. Every player's
// progress is saved on the way out (SIGTERM: a redeploy or scale-down).

import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import colyseus from 'colyseus';
import wsTransport from '@colyseus/ws-transport';

const { Server } = colyseus;
const { WebSocketTransport } = wsTransport;
import { ROOM_NAME } from './shared/gameData.js';
import { StartingPlaceRoom } from './rooms/StartingPlaceRoom.js';
import { initProfiles, flushProfiles } from './game/profiles.js';
import { flushScores } from './game/leaderboardReporter.js';
import { declareBadges } from './game/badges.js';
import { startEvents } from './game/events.js';
import { installRoomReporter } from './game/roomReporter.js';

const PORT = Number(process.env.PORT || 2567);
const origins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

const app = express();
app.use(cors(origins.length ? { origin: origins } : undefined));
app.get('/health', (req, res) => res.json({ ok: true, version: process.env.APP_VERSION || 'dev' }));

await initProfiles();
const server = http.createServer(app);
const gameServer = new Server({
  // a player whose connection goes quiet (a phone switched to another app, a weak signal) is not
  // dropped for ~30 s, and even then keeps their place for RECONNECT_SECONDS (see the room's onLeave)
  transport: new WebSocketTransport({ server, pingInterval: 5000, pingMaxRetries: 6 }),
});
// 7 players a room (one per frame). A newcomer joins the fullest room that still has a seat, so rooms fill
// up instead of everyone being spread thin; when every room is full Colyseus opens a new one.
gameServer.define(ROOM_NAME, StartingPlaceRoom).sortBy({ clients: -1 });
await gameServer.listen(PORT);
console.log(`[server] listening on ${PORT}`);
// Bloxity: the achievements (badges) and the event knobs, declared once at start (no-ops without BLOXITY_REPORT_TOKEN)
declareBadges();
startEvents();
installRoomReporter(); // tells Bloxity how full this pod is, so it adds/removes pods

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log('[server] saving everything before stopping');
  try { await flushProfiles(); await flushScores(); } catch (e) { console.error(e); }
  try { await gameServer.gracefullyShutdown(false); } catch {}
  process.exit(0);
}
process.on('uncaughtException', (err) => console.error('[server] uncaught:', err)); // keep serving everyone else
process.on('unhandledRejection', (err) => console.error('[server] unhandled:', err));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
