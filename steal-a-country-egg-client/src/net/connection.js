// Joining a game server. On Boxity (VITE_BLOXITY_HOSTING_ID set) every connect resolves an endpoint
// through Legion.SDK.net.resolveEndpoint and builds a NEW Client for it (never <id>.host.bloxity.io);
// locally it uses VITE_SERVER_URL. ?roomId= (Boxity's Join button, friend invites) joins that room,
// and falls back to normal matchmaking if it is gone or full. A failed resolve or join is retried
// with a backoff for up to a minute (a cold start can take ~45 s).

import { Client } from 'colyseus.js';
import { ROOM_NAME } from '../shared/gameData.js';
import { bloxity } from '../bloxity/bloxity.js';
import { boxityEnv } from '../bloxity/boxityEnv.js';

const HOSTING_ID = import.meta.env.VITE_BLOXITY_HOSTING_ID || '';
const LOCAL_URL = import.meta.env.VITE_SERVER_URL || 'ws://localhost:2567';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// A hosted room lives on one pod: ask Bloxity's directory where it is (GET {playUrl}/v1/dir/<id>/list
// gives each room's joinUrl), because a bare joinById on a freshly resolved endpoint can land on
// another pod. Returns null when the room is not listed (gone): then normal matchmaking.
async function roomEndpoint(roomId) {
  if (!HOSTING_ID) return LOCAL_URL;
  try {
    const res = await fetch(`${boxityEnv().playUrl}/v1/dir/${encodeURIComponent(HOSTING_ID)}/list`);
    if (!res.ok) return null;
    const data = await res.json();
    const rooms = Array.isArray(data) ? data : data?.rooms || [];
    const room = rooms.find((r) => [r.roomId, r.id, r.colyseusRoomId].includes(roomId) || String(r.joinUrl || '').includes(roomId));
    return room?.joinUrl || null;
  } catch { return null; }
}

async function endpoint() {
  if (HOSTING_ID) return bloxity.resolveEndpoint(HOSTING_ID);
  return LOCAL_URL;
}

// the Client a room was joined with (its endpoint is pinned to that room's pod)
const keep = (room, client) => { room.client = client; return room; };

// Back into the SAME room after the connection dropped (the server keeps the player's place, frame and
// progress for 90 s): the same session, nothing changes for the player. Retries for up to a minute;
// resolves null if the room is gone.
export async function reconnect(room) {
  const token = room?.reconnectionToken, client = room?.client;
  if (!token || !client) return null;
  const started = Date.now();
  let delay = 600;
  while (Date.now() - started < 60000) {
    try { return keep(await client.reconnect(token), client); } catch (err) {
      // the server said the seat is gone: no point trying again
      if (/expired|not found|invalid|reconnection token/i.test(String(err?.message || err))) return null;
    }
    await wait(delay);
    delay = Math.min(5000, delay * 1.6);
  }
  return null;
}

// preferRoom: rejoin this room (signing in mid-game); else ?roomId= from the page URL
export async function joinGame(options, preferRoom = null) {
  const roomId = preferRoom || new URLSearchParams(location.search).get('roomId');
  const started = Date.now();
  let delay = 1000;
  let triedRoom = false;
  for (;;) {
    try {
      if (roomId && !triedRoom) {
        triedRoom = true; // once: if it is gone or full, normal matchmaking from here on
        try {
          const url = await roomEndpoint(roomId);
          if (url) { const c = new Client(url); return keep(await c.joinById(roomId, options), c); }
        } catch { /* gone or full: matchmake below */ }
      }
      const client = new Client(await endpoint());
      return keep(await client.joinOrCreate(ROOM_NAME, options), client);
    } catch (err) {
      if (Date.now() - started > 60000) throw err;
      console.warn('[net] join failed, retrying:', err?.message || err);
      await wait(delay);
      delay = Math.min(8000, delay * 1.7);
    }
  }
}
