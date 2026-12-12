// Achievements: Bloxity Game Ribbons (badges). The server declares them once at start, asks Boxity
// which ones each signed-in player already has when they join, and awards the ones their saved
// progress has reached (on join, so old players get what they already earned, and on every save).
// A browser can never award a badge. Guests earn theirs when they sign in (their progress moves
// into the account). Without BLOXITY_REPORT_TOKEN (local dev) it does nothing.
// Keys are permanent: never rename one (players who have it keep it; a dropped key can't be earned).

import { BLOXITY, GAME_ID, GAME_SLUG } from '../env.js';
import { ZONES } from '../shared/gameData.js';

const icon = (key) => `/badges/${key}.png`;
const stages = ZONES.length;
const countries = (p) => Object.keys(p.index || {}).length;
const stagesDone = (p) => Object.values(p.zoneClaimed || {}).filter(Boolean).length;

// key, name, description, rarity, and when it is earned (from the saved progress)
export const BADGES = [
  ['welcome', 'Welcome, Thief!', 'Join Steal a Country Egg.', 'common', () => true],
  ['first_steal', 'First Heist', 'Steal your first egg and get it to the Safe Zone.', 'common', (p) => (p.stolen || 0) >= 1],
  ['egg_bandit', 'Egg Bandit', 'Steal 25 eggs.', 'uncommon', (p) => (p.stolen || 0) >= 25],
  ['master_thief', 'Master Thief', 'Steal 100 eggs.', 'rare', (p) => (p.stolen || 0) >= 100],
  ['first_hatch', "It's Hatching!", 'Hatch your first country ball.', 'common', (p) => countries(p) >= 1],
  ['globetrotter', 'Globetrotter', 'Discover 10 different countries.', 'uncommon', (p) => countries(p) >= 10],
  ['world_traveler', 'World Traveler', 'Discover 30 different countries.', 'rare', (p) => countries(p) >= 30],
  ['stage_master', 'Stage Master', 'Collect every country of a stage.', 'rare', (p) => stagesDone(p) >= 1],
  ['world_conqueror', 'World Conqueror', 'Collect every country of every stage.', 'legendary', (p) => stagesDone(p) >= stages],
  ['getting_strong', 'Getting Strong', 'Reach 10K strength.', 'common', (p) => (p.strength || 0) >= 1e4],
  ['powerhouse', 'Powerhouse', 'Reach 1M strength.', 'rare', (p) => (p.strength || 0) >= 1e6],
  ['titan', 'Titan', 'Reach 1B strength.', 'epic', (p) => (p.strength || 0) >= 1e9],
  ['millionaire', 'Millionaire', 'Have $1M cash.', 'uncommon', (p) => (p.cash || 0) >= 1e6],
  ['billionaire', 'Billionaire', 'Have $1B cash.', 'epic', (p) => (p.cash || 0) >= 1e9],
  ['grand_frame', 'Grand Frame', 'Upgrade your frame to the top level.', 'epic', (p) => (p.penLevel || 1) >= 6],
  ['lightning_legs', 'Lightning Legs', 'Upgrade your treadmill to the top level.', 'epic', (p) => (p.millLevel || 1) >= 6],
].map(([key, name, description, rarity, earned]) => ({ key, name, description, rarity, icon: icon(key), earned }));

const token = () => process.env.BLOXITY_REPORT_TOKEN;
const owned = new Map(); // "legion_<id>" -> Set of badge keys (what Boxity told us, plus what we awarded)

async function call(path, body) {
  const res = await fetch(`${BLOXITY.apiUrl}/v1/game-badges/hosted/${encodeURIComponent(GAME_ID)}/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  return data;
}

export async function declareBadges() {
  if (!token()) return;
  try {
    const data = await call('declare', { gameSlug: GAME_SLUG, badges: BADGES.map(({ key, name, description, icon: i, rarity }) => ({ key, name, description, icon: i, rarity })) });
    console.log('[badges] declared', BADGES.length, data?.rejected ? `rejected: ${JSON.stringify(data.rejected)}` : '');
  } catch (err) { console.warn('[badges] declare failed:', err?.message || err); }
}

// A player joined: what they already have (this is also how Boxity counts who played), then
// whatever their progress has reached.
export async function badgesOnJoin(key, profile) {
  if (!token() || !key?.startsWith('legion_')) return;
  const userId = key.split('#')[0];
  try {
    const data = await call('owned', { userIds: [userId] });
    const list = data?.owned?.[userId] || data?.owned?.[userId.replace(/^legion_/, '')] || [];
    owned.set(userId, new Set(list));
  } catch (err) {
    console.warn('[badges] owned failed:', err?.message || err);
    owned.set(userId, owned.get(userId) || new Set());
  }
  await awardBadges(key, profile || {});
}

// Award every badge the progress has reached that the player does not have yet.
export async function awardBadges(key, profile) {
  if (!token() || !key?.startsWith('legion_')) return;
  const userId = key.split('#')[0];
  const have = owned.get(userId) || new Set();
  owned.set(userId, have);
  const now = BADGES.filter((b) => !have.has(b.key) && b.earned(profile || {}));
  if (!now.length) return;
  now.forEach((b) => have.add(b.key)); // sending twice is harmless, but don't spam
  try {
    const data = await call('award', { awards: now.map((b) => ({ userId, key: b.key })) });
    const rejected = data?.rejected && Object.values(data.rejected).some((v) => (Array.isArray(v) ? v.length : v)) ? data.rejected : null;
    if (rejected) console.warn('[badges] rejected:', JSON.stringify(rejected));
  } catch (err) {
    now.forEach((b) => have.delete(b.key)); // try again on the next save
    console.warn('[badges] award failed:', err?.message || err);
  }
}

export function forgetBadges(key) { if (key) owned.delete(key.split('#')[0]); }
