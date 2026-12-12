// Bloxity load balancing: every 2 s this pod tells the Bloxity matchmaker which rooms it holds and how
// full each one is. Bloxity uses that to send new players to a pod with free seats, start more pods
// when every pod is full, and stop empty ones. A no-op without the env vars Bloxity injects (local dev).

import colyseus from 'colyseus';

const { matchMaker } = colyseus;
const URL_BASE = process.env.MATCHMAKER_REPORT_URL;
const TOKEN = process.env.BLOXITY_REPORT_TOKEN;
const GAME_ID = process.env.BLOXITY_GAME_ID;
const POD = process.env.POD_NAME || process.env.HOSTNAME || 'local';
const EVERY_MS = 2000;

async function report() {
  try {
    const listings = await matchMaker.query({});
    const rooms = listings.map((r) => ({
      colyseusRoomId: r.roomId,
      name: r.name,
      clients: r.clients,
      maxClients: r.maxClients,
      locked: !!r.locked,
      private: !!r.private,
      started: !!r.metadata?.started,
      metadata: r.metadata || {},
    }));
    const players = rooms.reduce((n, r) => n + (r.clients || 0), 0);
    await fetch(`${URL_BASE.replace(/\/$/, '')}/${GAME_ID}/rooms`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify({ podName: POD, players, rooms }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // the matchmaker being briefly unreachable must never hurt the game; the next tick retries
  }
}

export function installRoomReporter() {
  if (!URL_BASE || !TOKEN || !GAME_ID) return;
  report();
  setInterval(report, EVERY_MS).unref();
  console.log(`[rooms] reporting to the Bloxity matchmaker as ${POD}`);
}
