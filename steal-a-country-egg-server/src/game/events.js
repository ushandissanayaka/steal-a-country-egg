// Bloxity events (Double Cash weekends and the like): Boxity runs them on the game by itself. The
// server declares its knobs (what an event may change, each with a safe range) when it starts, asks
// for the live values every ~60 s (asking also tells Boxity the game applies them), and sends them to
// every player; the client multiplies every reward earned in play through one function (see
// EggHunt.earnCash / gainStrength). Boxity draws all event UI. Without BLOXITY_REPORT_TOKEN (local
// dev) every knob stays at its default.
// Keys are permanent: never rename one.

import { BLOXITY, GAME_ID, GAME_SLUG } from '../env.js';

export const KNOBS = [
  {
    key: 'coinsMultiplier', kind: 'multiplier', group: 'reward', role: 'coins', label: 'Cash',
    describe: 'Multiplies the cash players earn in play (frame income, payouts, playtime gifts and collection rewards).',
    min: 1, max: 3, step: 0.5, default: 1, tags: ['generous', 'any'], visible: true,
  },
  {
    key: 'strengthMultiplier', kind: 'multiplier', group: 'reward', label: 'Strength',
    describe: 'Multiplies the strength players gain on the treadmill and from training.',
    min: 1, max: 3, step: 0.5, default: 1, tags: ['generous', 'any'], visible: true,
  },
];
const DEFAULTS = Object.fromEntries(KNOBS.map((k) => [k.key, k.default]));

let live = { ...DEFAULTS };
let version = '';
const listeners = new Set();
const token = () => process.env.BLOXITY_REPORT_TOKEN;
const base = () => `${BLOXITY.apiUrl}/v1/game-events/hosted/${encodeURIComponent(GAME_ID)}`;

// the live values, kept inside each knob's range (an event can never break the game)
const clamp = (knobs) => {
  const out = { ...DEFAULTS };
  for (const k of KNOBS) {
    const v = Number(knobs?.[k.key]);
    if (Number.isFinite(v)) out[k.key] = Math.max(k.min, Math.min(k.max, v));
  }
  return out;
};

export const eventKnobs = () => live;
export function onKnobs(fn) { listeners.add(fn); return () => listeners.delete(fn); }

async function declare() {
  const res = await fetch(`${base()}/declare`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameSlug: GAME_SLUG, knobs: KNOBS }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`HTTP ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  console.log('[events] knobs active:', JSON.stringify(data?.active || []), data?.rejected?.length ? `rejected: ${JSON.stringify(data.rejected)}` : '');
}

async function poll() {
  let wait = 60;
  try {
    const res = await fetch(`${base()}/active?gameSlug=${encodeURIComponent(GAME_SLUG)}`, {
      headers: { Authorization: `Bearer ${token()}` },
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const data = await res.json();
      wait = Math.max(15, Math.min(600, Number(data?.pollSeconds) || 60));
      const next = clamp(data?.knobs);
      if (JSON.stringify(next) !== JSON.stringify(live) || data?.version !== version) {
        live = next;
        version = data?.version || '';
        console.log('[events] live:', JSON.stringify(live), (data?.events || []).map((e) => e.name).join(', '));
        listeners.forEach((fn) => { try { fn(live); } catch (e) { console.error(e); } });
      }
    } else console.warn('[events] poll: HTTP', res.status);
  } catch (err) { console.warn('[events] poll failed:', err?.message || err); }
  setTimeout(poll, wait * 1000).unref();
}

export async function startEvents() {
  if (!token()) return;
  try { await declare(); } catch (err) { console.warn('[events] declare failed:', err?.message || err); }
  poll();
}
