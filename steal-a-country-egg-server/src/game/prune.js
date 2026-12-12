// A one-off clean-up of saved players (test accounts and the like): list their keys in
// DATA_DIR/remove.json (["guest_…", …]) and on the next start they are dropped from the saved
// profiles and the leaderboard; the list is then renamed to removed.json so it only runs once.

import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = process.env.DATA_DIR || './data';
const FILE = path.join(DATA_DIR, 'remove.json');
let keys = null;

// the keys to drop (empty when there is no list)
export function pruneKeys() {
  if (keys) return keys;
  try { keys = new Set(JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch { keys = new Set(); }
  return keys;
}

// the list has been applied: keep it as removed.json, so it does not run again
export function prunedDone() {
  if (!pruneKeys().size) return;
  try { fs.renameSync(FILE, path.join(DATA_DIR, 'removed.json')); } catch { /* already moved */ }
  console.log(`[prune] removed ${keys.size} saved players`);
}
