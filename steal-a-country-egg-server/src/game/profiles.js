// Every player's saved progress, keyed by their account ('legion_<id>') or guest key. In MongoDB
// (MONGODB_URI, shared by every pod) or, locally, a JSON file in DATA_DIR. Writes are batched.

import fs from 'node:fs';
import path from 'node:path';
import { MongoClient } from 'mongodb';
import { pruneKeys, prunedDone } from './prune.js';

const DATA_DIR = process.env.DATA_DIR || './data';
const FILE = path.join(DATA_DIR, 'profiles.json');
let col = null;
let file = null;
const dirty = new Map();

export async function initProfiles() {
  if (process.env.MONGODB_URI) {
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    col = client.db().collection('profiles');
    console.log('[profiles] using MongoDB');
    if (pruneKeys().size) await col.deleteMany({ _id: { $in: [...pruneKeys()] } });
  } else {
    try { file = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { file = {}; }
    if (pruneKeys().size) {
      for (const k of pruneKeys()) delete file[k];
      fs.writeFileSync(FILE, JSON.stringify(file));
    }
    console.log(`[profiles] using ${FILE}`);
  }
  prunedDone();
}

export async function loadProfile(key) {
  if (dirty.has(key)) return dirty.get(key);
  if (col) return (await col.findOne({ _id: key }))?.data || null;
  return file[key]?.data || null;
}

// The account's progress, or (first time signed in, nothing saved yet) the progress this browser
// made as a guest, moved over once; the guest save is then marked so it can't be copied again.
export async function loadForPlayer(who) {
  let data = await loadProfile(who.key);
  if (!data && who.account && who.guestKey) {
    const guest = await loadProfile(who.guestKey);
    if (guest && !guest.movedTo) {
      data = { ...guest };
      saveProfile(who.guestKey, { ...guest, movedTo: who.key });
      saveProfile(who.key, data);
    }
  }
  return data;
}

export function saveProfile(key, data) { dirty.set(key, data); }

export async function flushProfiles() {
  if (!dirty.size) return;
  const batch = [...dirty];
  dirty.clear();
  if (col) {
    await col.bulkWrite(batch.map(([k, data]) => ({ updateOne: { filter: { _id: k }, update: { $set: { data, updatedAt: new Date() } }, upsert: true } })));
  } else {
    for (const [k, data] of batch) file[k] = { data, updatedAt: Date.now() };
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(file));
  }
}

setInterval(() => flushProfiles().catch((e) => console.error('[profiles] save failed:', e)), 5000).unref();

// What a client may save: numbers kept finite and not negative, lists capped, strings short.
// (big whole numbers such as times arrive as BigInt from the wire: Number() takes those too)
const toNum = (v) => { try { return Number(v); } catch { return NaN; } };
const num = (v, max = 1e18) => { const n = toNum(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
const str = (v, n = 40) => String(v ?? '').slice(0, n);
const petItem = (p) => ({ uid: num(p?.uid, 1e9), name: str(p?.name), scale: num(p?.scale, 40), titan: !!p?.titan, money: num(p?.money), weight: num(p?.weight, 1e6), x: Number.isFinite(toNum(p?.x)) ? toNum(p.x) : 0, z: Number.isFinite(toNum(p?.z)) ? toNum(p.z) : 0 });
export function cleanSave(d) {
  if (!d || typeof d !== 'object') return null;
  const obj = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 200).map(([k, v]) => [str(k), f(v)]));
  return {
    v: 1,
    strength: num(d.strength), cash: num(d.cash),
    passes: obj(d.passes, (v) => !!v),
    potions: obj(d.potions, (v) => num(v, 1e7)),
    dumbbell: num(d.dumbbell, 50), slotsBought: num(d.slotsBought, 200), penLevel: num(d.penLevel, 500), millLevel: num(d.millLevel, 6),
    tutorial: num(d.tutorial, 20),
    stolen: num(d.stolen, 1e9), // eggs stolen all-time (for the achievements)
    auras: (Array.isArray(d.auras) ? d.auras : []).slice(0, 40).map((a) => str(a, 24)), aura: str(d.aura, 24),
    codesUsed: (Array.isArray(d.codesUsed) ? d.codesUsed : []).slice(0, 50).map((c) => str(c, 24)),
    index: obj(d.index, (r) => ({ count: num(r?.count, 1e9), max: num(r?.max, 1e6), min: num(r?.min, 1e6), claimed: !!r?.claimed })),
    zoneClaimed: obj(d.zoneClaimed, (v) => !!v),
    bats: (Array.isArray(d.bats) ? d.bats : []).slice(0, 40).map((b) => str(b, 24)), bat: str(d.bat, 24),
    income: num(d.income),
    gifts: { start: num(d.gifts?.start, 1e14), secs: num(d.gifts?.secs, 86400), claimed: (Array.isArray(d.gifts?.claimed) ? d.gifts.claimed : []).slice(0, 12).map((i) => num(i, 11)) },
    daily: { day: num(d.daily?.day, 7), last: num(d.daily?.last, 1e14) },
    bag: (Array.isArray(d.bag) ? d.bag : []).slice(0, 300).map(petItem),
    placed: (Array.isArray(d.placed) ? d.placed : []).slice(0, 60).map(petItem),
    incubating: (Array.isArray(d.incubating) ? d.incubating : []).slice(0, 60).map((i) => ({
      kind: str(i?.kind, 40), zone: num(i?.zone, 12), weight: num(i?.weight, 1e6), money: num(i?.money), power: num(i?.power),
      wf: num(i?.wf, 1), titan: !!i?.titan, x: Number(i?.x) || 0, z: Number(i?.z) || 0, readyAt: num(i?.readyAt, 1e14),
    })),
    savedAt: Date.now(),
  };
}
