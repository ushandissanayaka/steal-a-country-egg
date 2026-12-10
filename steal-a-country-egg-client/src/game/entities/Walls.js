// The tall dirt walls round the whole world, in the reference video's look:
//  - reddish-brown dirt built of big blocks in slightly different shades,
//  - raised bricks on the face, each with a lighter rim (bevelled, like the video's brick outlines),
//  - a thick bright grass layer on top with a lighter top, its edge hanging down the face in
//    stepped pixel drips,
//  - along the track, long vines hanging from the grass in two greens with lighter leaf tips,
//    little magenta flowers on the grass edge, and pale stones set in the dirt here and there.
//
// Where they stand follows Grow and Steal an Egg: round the wide Starting Place, with an opening in
// its north wall onto the narrower track, and along both sides of the track through every zone. On
// the track the colours of one zone run into the next over a ragged stretch instead of a straight cut.

import { ChunkedVoxels } from '../util/bake.js';
import { WORLD, ZONES } from '../../shared/gameData.js';
import { rng, shade, mix } from '../util/geometry.js';

// tint: the yellow-ochre the brown dirt is mixed with, block by block
const PLAZA = { wall: '#b8683e', grass: '#45d63a', tint: '#e6b04e' };
const tintOf = (p) => p.tint || (p.id === 1 ? '#e6b04e' : null);
const FLOWERS = ['#ff3fa4', '#e8338f', '#ff6fc0'];
// the ocean wall's fringe: coral and seaweed in many colours instead of grass
const CORAL = ['#ff7fc8', '#ff9a3a', '#ffd23a', '#b46cff', '#4fd06a', '#ff5f8a', '#7fe0ff'];

// The drip length of each column (in units of k): long and short ones mixed, in little staircases.
function dripLengths(count, rand, deep = false) {
  const out = [];
  let run = 0;
  let len = 2;
  for (let i = 0; i < count; i++) {
    if (run <= 0) {
      run = 1 + Math.floor(rand() * 3);
      const r = rand();
      len = deep
        ? (r < 0.25 ? 2 : r < 0.55 ? 4.5 : r < 0.85 ? 6.5 : 9)
        : (r < 0.35 ? 1.2 : r < 0.7 ? 2.6 : r < 0.9 ? 4 : 5.6);
    }
    out.push(len + (rand() < 0.25 ? 1.2 : 0));
    run--;
  }
  return out;
}

// One straight wall. along = 'z' (it runs north-south) or 'x' (east-west). at = where its inner face
// is; side = which way is INTO the wall from that face (+1 / -1 along the other axis).
// palette(u) gives the dirt and grass colours at u along the wall (so zones can blend).
// Sizes scale with the wall's height (k), so a tall wall has big blocks, bricks and drips.
// steps: optional [{ u0, u1, extra }] along the wall: each stretch stands `extra` taller than height
// (stretches start on the wall's block grid, so whole blocks step up and down).
export function buildWall(vox, { along, side, from, to, at, height, palette = () => PLAZA, vines = false, deep = !vines, seed = 1, steps = null }) {
  const rand = rng(seed);
  const H = height;
  const T = WORLD.wallThickness;
  const k = H / 30;
  const CELL = 14 * k, ROW = 10 * k, DRIP = (deep ? 2.8 : 2) * k, OVERHANG = 1.1 * k;
  const length = to - from;
  if (length <= 0) return;
  const segs = steps || [{ u0: from, u1: to, extra: 0 }];
  const hAt = (u) => H + (segs.find((sg) => u < sg.u1) || segs[segs.length - 1]).extra;

  const put = (u, v, w, su, sv, sw, c) => {
    const n = at + side * w; // w > 0 goes into the wall, w < 0 sticks out of the face
    if (along === 'z') vox.box(n, v, u, sw, sv, su, c);
    else vox.box(u, v, n, su, sv, sw, c);
  };

  // the bulk of the wall (in pieces, so its colour can change along it), then face blocks
  const cells = Math.ceil(length / CELL);
  for (let i = 0; i < cells; i++) {
    const u0 = from + i * CELL;
    const len = Math.min(CELL, to - u0);
    const p = palette(u0 + len / 2);
    const { wall } = p;
    const tint = tintOf(p);
    const HH = hAt(u0 + len / 2);
    put(u0 + len / 2, 0, T / 2 + 0.5, len, HH, T - 1, shade(wall, 0.9));
    for (let r = 0; r * ROW < HH; r++) {
      const h = Math.min(ROW, HH - r * ROW);
      const kk = 0.96 + rand() * 0.06 - (r === 0 ? 0.03 : 0);
      // each block brown, some more yellow, in patches
      const y = tint ? (rand() < 0.45 ? 0.15 + rand() * 0.45 : rand() * 0.12) : 0;
      put(u0 + len / 2, r * ROW, 0.5, len, h, 1, shade(tint ? mix(wall, tint, y) : wall, kk));
    }
  }

  // raised bricks: a lighter rim with the brick's face just inside it, in ones and stacked pairs
  const bricks = Math.floor(length / (6 * k));
  for (let i = 0; i < bricks; i++) {
    const u = from + 3 * k + rand() * (length - 6 * k);
    const v = 2 * k + rand() * (hAt(u) - 10 * k);
    const standing = rand() < 0.3;
    const w = standing ? (1.3 + rand() * 0.6) * k : (3 + rand() * 2.6) * k;
    const h = standing ? (3 + rand() * 2) * k : (1.4 + rand() * 0.8) * k;
    const pb = palette(u);
    const { stone } = pb;
    const wall = tintOf(pb) && rand() < 0.4 ? mix(pb.wall, tintOf(pb), 0.3 + rand() * 0.3) : pb.wall;
    const drawBrick = (bu, bv, bw, bh) => {
      const out = 0.45 * k;
      put(bu, bv, -out / 2, bw, bh, out + 0.1, shade(wall, 1.06));
      put(bu, bv + bh - 0.28 * k, -out / 2 - 0.02, bw + 0.04, 0.28 * k, out + 0.16, shade(wall, 1.26));   // lit top
      put(bu - bw / 2 + 0.14 * k, bv, -out / 2 - 0.02, 0.28 * k, bh, out + 0.16, shade(wall, 1.16));       // lit side
      put(bu, bv, -out / 2 - 0.01, bw, 0.22 * k, out + 0.12, shade(wall, 0.84));                          // shaded foot
    };
    if (vines && stone && rand() < 0.22) {
      // a pale stone block set in the dirt instead
      put(u, v, -0.4 * k, w * 0.8, h * 1.3, 0.8 * k + 0.1, shade(stone, 0.95 + rand() * 0.1));
      put(u, v + h * 1.3, -0.4 * k, w * 0.8, 0.3 * k, 0.8 * k + 0.1, shade(stone, 1.12));
      continue;
    }
    drawBrick(u, v, w, h);
    if (!standing && rand() < 0.3) drawBrick(u + w * 0.5, v + h + 0.4 * k, w * 0.8, h);
  }

  // a desert wall: a red band of stepped blocks just under its sandy top, like a painted frieze
  for (const sg of segs) for (let u0 = sg.u0; u0 < sg.u1 - 0.01; u0 += 3 * k) {
    const p = palette(u0);
    if (!p.band) continue;
    const len = Math.min(3 * k, sg.u1 - u0);
    const top = height + sg.extra;
    const tall = (Math.floor((u0 - from) / (3 * k)) % 4) < 2 ? 2.4 * k : 1.4 * k; // stepped teeth
    put(u0 + len / 2, top - 5.5 * k, -0.3 * k, len, tall, 0.6 * k + 0.1, shade(p.band, 0.92 + rand() * 0.14));
    put(u0 + len / 2, top - 7.6 * k, -0.2 * k, len, 0.6 * k, 0.4 * k + 0.1, shade(p.band, 1.15));
  }

  // the grass layer on top, overhanging the inner face, with a lighter top
  const GRASS_STEP = 6 * k;
  for (const sg of segs) for (let u0 = sg.u0; u0 < sg.u1 - 0.01; u0 += GRASS_STEP) {
    const len = Math.min(GRASS_STEP, sg.u1 - u0);
    const H = height + sg.extra; // this stretch's top
    // the grass in mixed greens: its own, a darker and a lighter, sunny one, block by block
    const pg = palette(u0 + len / 2);
    const base = pg.grass;
    const r = rand();
    const grass = pg.plain ? shade(base, 0.92 + r * 0.12)
      : r < 0.3 ? shade(base, 0.86) : r < 0.6 ? mix(base, '#8cf24a', 0.45) : r < 0.75 ? mix(base, '#c8f04a', 0.3) : base;
    put(u0 + len / 2, H, T / 2 - OVERHANG / 2, len, 3 * k, T + OVERHANG, grass);
    put(u0 + len / 2, H + 3 * k, T / 2 - OVERHANG / 2 + 0.3, len, 0.7 * k, T + OVERHANG - 0.6, shade(grass, 1.14));
  }

  // ...and its edge hanging down the face in drips
  dripLengths(Math.ceil(length / DRIP), rand, deep).forEach((len, i) => {
    const u0 = from + i * DRIP;
    const w = Math.min(DRIP, to - u0);
    if (w <= 0) return;
    const pd = palette(u0);
    const g0 = pd.grass;
    const r = rand();
    const grass = pd.coral ? CORAL[Math.floor(rand() * CORAL.length)]
      : pd.plain ? shade(g0, 0.9 + r * 0.12)
      : r < 0.3 ? shade(g0, 0.84) : r < 0.6 ? mix(g0, '#8cf24a', 0.4) : r < 0.72 ? mix(g0, '#c8f04a', 0.3) : g0;
    const top = hAt(u0 + w / 2);
    const L = pd.coral ? len * 1.6 : len;
    put(u0 + w / 2, top - L * k, -OVERHANG / 2, w, L * k, OVERHANG, grass);
    // under the snow: icicles, pale blue, thinning down to a point
    if (pd.icicles && rand() < 0.75) {
      const il = (2 + rand() * 6) * k, iw = w * (0.45 + rand() * 0.3);
      put(u0 + w / 2, top - len * k - il, -OVERHANG / 2, iw, il, OVERHANG * 0.6, rand() < 0.5 ? '#d8f2ff' : '#a8dcff');
      put(u0 + w / 2, top - len * k - il * 1.4, -OVERHANG / 2, iw * 0.4, il * 0.4, OVERHANG * 0.35, '#eaf8ff');
    }
  });

  // magenta flowers on the grass edge (plaza walls get a few, the track a lot)
  const flowers = vines ? Math.floor(length / (9 * k)) : 0;
  for (let i = 0; i < flowers; i++) {
    const u = from + rand() * length;
    if (palette(u).plain) continue; // nothing grows on sandstone, ice or under the sea
    const c = FLOWERS[Math.floor(rand() * FLOWERS.length)];
    const top = rand() < 0.5;
    const v = top ? hAt(u) + 3.7 * k : hAt(u) - (0.5 + rand() * 1.6) * k;
    put(u, v, top ? 1.2 * k : -OVERHANG - 0.25 * k, 1.1 * k, 1.1 * k, 0.6 * k, c);
    put(u, v + 0.3 * k, top ? 1.2 * k : -OVERHANG - 0.45 * k, 0.45 * k, 0.45 * k, 0.4 * k, '#ffe0f2');
  }

  if (!vines) return;
  // long vines hanging from the grass: strips of different lengths, a darker and a lighter green,
  // each ending in a leafy tip that sticks out a little more
  for (let u = from + rand() * 3 * k; u < to - 1.5 * k; u += (2.2 + rand() * 3.2) * k) {
    if (rand() < 0.18 || palette(u).plain) continue;
    const { grass } = palette(u);
    const H = hAt(u); // the top of the wall here
    const light = rand() < 0.45;
    const color = light ? shade(grass, 1.22) : shade(grass, 0.92);
    const len = (3 + rand() * rand() * 12) * k;
    const w = (0.9 + rand() * 0.8) * k;
    const out = -OVERHANG - 0.15 * k;
    put(u, H - len, out, w, len, 0.5 * k, color);
    // a leaf or two sticking out sideways part way down, and the tip
    if (rand() < 0.6) put(u + w * 0.6, H - len * (0.3 + rand() * 0.4), out - 0.2 * k, w * 0.9, 1.1 * k, 0.5 * k, shade(grass, 1.1));
    put(u, H - len - 0.9 * k, out - 0.2 * k, w * 1.5, 1.4 * k, 0.7 * k, light ? shade(grass, 1.32) : shade(grass, 1.05));
    if (rand() < 0.12) {
      const c = FLOWERS[Math.floor(rand() * FLOWERS.length)];
      put(u, H - len * 0.5, out - 0.5 * k, 1 * k, 1 * k, 0.4 * k, c);
    }
  }
}

// Along the track: the zone at u, except near a border, where it wanders either side of it by a
// few blocks at random so the walls change colour raggedly, like the ground.
function trackPalette(rand) {
  return (u) => {
    let z = u;
    for (const zone of ZONES) {
      if (zone.id > 1 && Math.abs(u - zone.maxZ) < 30) { z = u + (rand() - 0.5) * 40; break; }
    }
    const zone = ZONES.find((zn) => z > zn.minZ) || ZONES[ZONES.length - 1];
    return zone;
  };
}

// The track's side walls are not level: they step up and down in stretches of whole blocks, each
// a different height (never lower than trackWallHeight). side: -1 = the west wall, 1 = the east.
const LEVELS = [0, 6, 12, 18, 26];
const stepCache = new Map();
export function trackWallSteps(side) {
  if (stepCache.has(side)) return stepCache.get(side);
  const { northZ, lineZ, wallThickness: T, trackWallHeight: TH } = WORLD;
  const k = TH / 30, CELL = 14 * k;
  const rand = rng(900 + side);
  const to = lineZ - T;
  const out = [];
  let u = northZ, last = -1;
  while (u < to - 0.01) {
    const u1 = Math.min(to, u + (1 + Math.floor(rand() * 3)) * CELL);
    let i;
    do i = Math.floor(rand() * LEVELS.length); while (i === last);
    last = i;
    out.push({ u0: u, u1, extra: LEVELS[i] * k });
    u = u1;
  }
  stepCache.set(side, out);
  return out;
}
// The height of the track wall's dirt (under its grass) at z.
export function trackWallTop(side, z) {
  const steps = trackWallSteps(side);
  return WORLD.trackWallHeight + (steps.find((sg) => z < sg.u1) || steps[steps.length - 1]).extra;
}

// Every wall of the map. Returns the meshes.
export function buildWalls(scene, physics) {
  const vox = new ChunkedVoxels(320);
  const { startHalfX: S, halfX: X, southZ, lineZ, northZ, openingHalf: O, wallHeight: H, trackWallHeight: TH, wallThickness: T } = WORLD;

  // ---- the Starting Place: side walls, the south wall, and the north wall either side of the opening
  buildWall(vox, { along: 'z', side: -1, from: lineZ - T, to: southZ + T, at: -S, height: H, seed: 11 });
  buildWall(vox, { along: 'z', side: 1, from: lineZ - T, to: southZ + T, at: S, height: H, seed: 23 });
  buildWall(vox, { along: 'x', side: 1, from: -S, to: S, at: southZ, height: H, seed: 37 });
  buildWall(vox, { along: 'x', side: -1, from: -S, to: -O, at: lineZ, height: H, seed: 41 });
  buildWall(vox, { along: 'x', side: -1, from: O, to: S, at: lineZ, height: H, seed: 43 });
  physics.addBox(-S - T, -S, lineZ - T, southZ + T);
  physics.addBox(S, S + T, lineZ - T, southZ + T);
  physics.addBox(-S, S, southZ, southZ + T);
  physics.addBox(-S, -O, lineZ - T, lineZ);
  physics.addBox(O, S, lineZ - T, lineZ);

  // ---- the track: one long wall down each side, its colours following the zones
  for (const side of [-1, 1]) {
    buildWall(vox, {
      along: 'z', side, from: northZ, to: lineZ - T, at: side * X, height: TH,
      palette: trackPalette(rng(500 + side)), vines: true, seed: 200 + side, steps: trackWallSteps(side),
    });
  }
  // the far end of the last zone
  const last = ZONES[ZONES.length - 1];
  buildWall(vox, { along: 'x', side: -1, from: -X - T, to: X + T, at: northZ, height: TH, palette: () => last, vines: true, seed: 99 });
  physics.addBox(-X - T, -X, northZ - T, lineZ);
  physics.addBox(X, X + T, northZ - T, lineZ);
  physics.addBox(-X, X, northZ - T, northZ);

  const meshes = vox.meshes((v) => v.mesh({ flat: true }));
  meshes.forEach((m) => scene.add(m));
  return meshes;
}
