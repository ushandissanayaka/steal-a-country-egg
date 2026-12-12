// A walking route for the guide arrows: from the player to the goal round the walls, fences, stalls
// and trees, turning only where it has to.
//
// findPath(physics, ax, az, bx, bz) -> [{ x, z }, ...] (the player's spot first, the goal last)
//
// It lays a grid over the ground between the two (finer for short trips, coarser for long ones, so
// it never gets too big), marks the cells you cannot stand in (the physics world's boxes, taller than
// a step, and its circles, padded by the player's size), finds the shortest way through with A*,
// then pulls the route straight wherever there is a clear line, so the arrows run in straight runs
// and only turn at corners. If there is no way through it falls back to the straight line.
//
// On the track it keeps to the middle path (the main path, up the centre at x = 0): every step off it
// costs more the further out it is, so the route goes to the path, runs along it, and only leaves it
// for the goal at the end.

import { WORLD } from '../../shared/gameData.js';

const PAD = 1.7;       // the player's size plus a little room, kept clear of every obstacle
const STEP_UP = 1.6;   // the highest ledge you walk straight up (PhysicsWorld)
const MAX_CELLS = 16000; // a coarser grid on long routes: it is worked out again (finer) as you get closer
const PATH_HALF = 6;   // the middle path's half width on the track
// how much dearer a step is out at x on the track (none on the path or in the Starting Place)
const offPath = (x, z) => (z < WORLD.lineZ ? Math.min(3, Math.max(0, (Math.abs(x) - PATH_HALF) / 10)) : 0); // a long trip gets coarser cells, so planning stays a few ms

export function findPath(physics, ax, az, bx, bz) {
  const straight = [{ x: ax, z: az }, { x: bx, z: bz }];
  if (!physics) return straight;
  const margin = 50;
  const minX = Math.min(ax, bx) - margin, maxX = Math.max(ax, bx) + margin;
  const minZ = Math.min(az, bz) - margin, maxZ = Math.max(az, bz) + margin;
  const cell = Math.max(2.2, Math.sqrt(((maxX - minX) * (maxZ - minZ)) / MAX_CELLS));
  const W = Math.ceil((maxX - minX) / cell) + 1, H = Math.ceil((maxZ - minZ) / cell) + 1;
  const N = W * H;
  const cx = (i) => minX + (i % W) * cell, cz = (i) => minZ + Math.floor(i / W) * cell;
  const colOf = (x) => Math.round((x - minX) / cell), rowOf = (z) => Math.round((z - minZ) / cell);
  const range = (lo, hi, base, n) => [Math.max(0, Math.ceil((lo - base) / cell)), Math.min(n - 1, Math.floor((hi - base) / cell))];
  // a step can be climbed in one cell if the stairs are steep and the cells wide
  const climb = Math.max(STEP_UP, STEP_UP * (cell / 1.6)) + 0.2;

  // the ground's height in every cell (raised floors: the frames, the bridge)
  const ground = new Float32Array(N);
  for (const s of physics.surfaces) {
    if (s.maxX < minX || s.minX > maxX || s.maxZ < minZ || s.minZ > maxZ) continue;
    const [c0, c1] = range(s.minX, s.maxX, minX, W), [r0, r1] = range(s.minZ, s.maxZ, minZ, H);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * W + c;
      const h = typeof s.height === 'function' ? s.height(cx(i), cz(i)) : s.height;
      if (h > ground[i]) ground[i] = h;
    }
  }
  // the cells you cannot stand in
  const blocked = new Uint8Array(N);
  for (const b of physics.boxes) {
    if (b.maxX + PAD < minX || b.minX - PAD > maxX || b.maxZ + PAD < minZ || b.minZ - PAD > maxZ) continue;
    const [c0, c1] = range(b.minX - PAD, b.maxX + PAD, minX, W), [r0, r1] = range(b.minZ - PAD, b.maxZ + PAD, minZ, H);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * W + c;
      if (b.top - ground[i] > STEP_UP) blocked[i] = 1;
    }
  }
  for (const o of physics.circles) {
    if (!o.active) continue;
    const reach = o.r + PAD;
    if (o.x + reach < minX || o.x - reach > maxX || o.z + reach < minZ || o.z - reach > maxZ) continue;
    const [c0, c1] = range(o.x - reach, o.x + reach, minX, W), [r0, r1] = range(o.z - reach, o.z + reach, minZ, H);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * W + c;
      if (Math.hypot(cx(i) - o.x, cz(i) - o.z) < reach) blocked[i] = 1;
    }
  }

  // the nearest free cell to a spot (the player may brush a wall; the goal may sit on a stall)
  const free = (x, z) => {
    const c = Math.max(0, Math.min(W - 1, colOf(x))), r = Math.max(0, Math.min(H - 1, rowOf(z)));
    if (!blocked[r * W + c]) return r * W + c;
    for (let d = 1; d < 30; d++) {
      let best = -1, bd = Infinity;
      for (let rr = r - d; rr <= r + d; rr++) for (let cc = c - d; cc <= c + d; cc++) {
        if (rr < 0 || cc < 0 || rr >= H || cc >= W || (Math.abs(rr - r) !== d && Math.abs(cc - c) !== d)) continue;
        const i = rr * W + cc;
        if (blocked[i]) continue;
        const dd = (rr - r) ** 2 + (cc - c) ** 2;
        if (dd < bd) { bd = dd; best = i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  };
  const start = free(ax, az), goal = free(bx, bz);
  findPath.last = { W, H, cell, start, goal, blocked: blocked.reduce((a, v) => a + v, 0) };
  if (start < 0 || goal < 0) { findPath.last.why = 'no free start / goal'; return straight; }
  const canStep = (i, j) => !blocked[j] && ground[j] - ground[i] <= climb;

  // A* over the grid (8 ways; no cutting a corner past a blocked cell)
  const g = new Float32Array(N).fill(Infinity);
  const from = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const gc = goal % W, gr = Math.floor(goal / W);
  const hOf = (i) => { const dx = Math.abs((i % W) - gc), dz = Math.abs(Math.floor(i / W) - gr); return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)); };
  const heap = new Heap();
  g[start] = 0;
  heap.push(start, hOf(start));
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  let found = false;
  while (heap.size) {
    const i = heap.pop();
    if (closed[i]) continue;
    if (i === goal) { found = true; break; }
    closed[i] = 1;
    const c = i % W, r = Math.floor(i / W);
    for (const [dc, dr, cost] of DIRS) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= W || nr >= H) continue;
      const j = nr * W + nc;
      if (closed[j] || !canStep(i, j)) continue;
      if (dc && dr && (blocked[r * W + nc] || blocked[nr * W + c])) continue;
      const ng = g[i] + cost * (1 + offPath(cx(j), cz(j)));
      if (ng < g[j]) { g[j] = ng; from[j] = i; heap.push(j, ng + hOf(j)); }
    }
  }
  findPath.last.found = found;
  if (!found) return straight;
  const cells = [];
  for (let i = goal; i >= 0; i = from[i]) cells.push(i);
  cells.reverse();

  // pull it straight: from each corner, run on to the furthest point in clear sight
  const clear = (i, j) => {
    const x0 = cx(i), z0 = cz(i), x1 = cx(j), z1 = cz(j);
    // a run along the middle path stays on it (no cutting across the fields beside it)
    if (!offPath(x0, z0) && !offPath(x1, z1)) {
      const n2 = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / cell);
      for (let k = 1; k < n2; k++) { const t = k / n2; if (offPath(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; }
    }
    // and a run that leaves it must not cost more than the route it replaces
    else if (Math.max(offPath(x0, z0), offPath(x1, z1)) > 0 && Math.abs(x1 - x0) > cell * 6 && Math.abs(z1 - z0) > cell * 6) return false;
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (cell * 0.5));
    let prev = i;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const c = colOf(x0 + (x1 - x0) * t), r = rowOf(z0 + (z1 - z0) * t);
      const q = r * W + c;
      if (q !== prev) { if (!canStep(prev, q)) return false; prev = q; }
    }
    return true;
  };
  const pts = [{ x: ax, z: az }];
  let a = 0;
  while (a < cells.length - 1) {
    let b = a + 1;
    while (b + 1 < cells.length && clear(cells[a], cells[b + 1])) b++;
    if (b < cells.length - 1) pts.push({ x: cx(cells[b]), z: cz(cells[b]) });
    a = b;
  }
  pts.push({ x: bx, z: bz });
  return pts;
}

// a small binary heap of (index, priority)
class Heap {
  constructor() { this.i = []; this.p = []; }
  get size() { return this.i.length; }
  push(i, p) {
    const I = this.i, P = this.p;
    let k = I.length; I.push(i); P.push(p);
    while (k > 0) {
      const up = (k - 1) >> 1;
      if (P[up] <= p) break;
      I[k] = I[up]; P[k] = P[up]; k = up;
    }
    I[k] = i; P[k] = p;
  }
  pop() {
    const I = this.i, P = this.p, top = I[0];
    const li = I.pop(), lp = P.pop();
    if (I.length) {
      let k = 0;
      const n = I.length;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && P[c + 1] < P[c]) c++;
        if (P[c] >= lp) break;
        I[k] = I[c]; P[k] = P[c]; k = c;
      }
      I[k] = li; P[k] = lp;
    }
    return top;
  }
}
if (typeof window !== 'undefined') window.__findPath = findPath; // testing, from the console
