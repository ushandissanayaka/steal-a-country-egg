// The eggs lying around a zone's garden, each sitting in a nest of twigs with its name and rarity
// floating over it ("Meadow Egg / Common"). Smash one with your hammer and the pet inside comes out.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { WORLD, ZONE_EGGS, RARITY_COLOR, inCanal, formatMoney } from '../../shared/gameData.js';
import { ZONE_HP } from '../systems/shopData.js';
import { makeBillboard } from '../util/canvasText.js';
import { rng, shade } from '../util/geometry.js';
import { flatMaterial } from '../util/materials.js';
import { glowTexture } from '../util/realistic.js';

export const EGG_HEIGHT = 12;

// An egg built of blocks: layer by layer up its height, each layer a disc of little cubes as wide as
// the egg is there (fuller low, narrower near the top), only the outer cubes kept. Each kind is
// painted cube by cube: the Meadow Egg green with darker green spots, the Mushroom Egg a red cap with
// white dots over a white stalk, the Queen Bee Egg golden with brown bands.
const eggGeometries = new Map();
function blockEgg(egg) {
  if (eggGeometries.has(egg.id)) return eggGeometries.get(egg.id);
  const H = EGG_HEIGHT;
  const layers = 14;
  const cell = H / layers;
  const radiusAt = (yf) => {
    const a = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * yf)));
    return Math.sin(a) * (0.5 - 0.1 * (a / Math.PI)) * 0.84 * H;
  };
  const radii = Array.from({ length: layers }, (_, j) => radiusAt((j + 0.5) / layers));
  const rand = rng(egg.id.length * 977 + egg.id.charCodeAt(0));
  const vox = new Voxels();
  const n = Math.ceil(Math.max(...radii) / cell) + 1;
  const inLayer = (j, x, z) => j >= 0 && j < layers && Math.hypot(x, z) <= radii[j] + cell * 0.15;
  for (let j = 0; j < layers; j++) {
    for (let i = -n; i <= n; i++) {
      for (let k = -n; k <= n; k++) {
        const x = i * cell, z = k * cell;
        if (!inLayer(j, x, z)) continue;
        const outer = !inLayer(j, x + cell, z) || !inLayer(j, x - cell, z) || !inLayer(j, x, z + cell) || !inLayer(j, x, z - cell) || !inLayer(j + 1, x, z) || !inLayer(j - 1, x, z);
        if (!outer) continue;
        let color = egg.color;
        const yf = j / layers;
        if (egg.id === 'queenbee') {
          if (j % 4 === 2 || j % 4 === 3) color = egg.spots;
        } else if (egg.id === 'mushroom') {
          if (yf > 0.45) color = rand() < 0.16 ? '#ffffff' : egg.spots;
        } else if (egg.id === 'magma') {
          // dark crust split by glowing cracks of lava
          const ang = Math.atan2(z, x);
          const crack = Math.abs(Math.sin(ang * 3 + yf * 9)) < 0.18 || Math.abs(Math.sin(ang * 5 - yf * 6 + 1)) < 0.1;
          color = crack ? (rand() < 0.5 ? egg.spots : '#ff8a1a') : (rand() < 0.3 ? '#9a3414' : egg.color);
          if (yf < 0.12) color = '#3a2a4a';
        } else if (egg.id === 'phoenix' || egg.id === 'brimstone') {
          // flame bands, hotter (yellower) low down, redder up top, with dark flecks on brimstone
          const t = yf + (rand() - 0.5) * 0.2;
          color = t < 0.35 ? '#ffd23a' : t < 0.65 ? egg.color : egg.spots;
          if (egg.id === 'brimstone' && rand() < 0.1) color = '#4a1a1a';
        } else if (egg.id === 'bone') {
          // ribs of bone wrapped round it, with dark gaps between
          color = j % 2 ? egg.color : (rand() < 0.5 ? '#d8d6d0' : egg.spots);
          if (yf > 0.4 && yf < 0.7 && x > radii[j] * 0.6 && Math.abs(z) < cell * 2.6) color = '#ffffff'; // its skull face
        } else if (egg.id === 'blossom') {
          color = rand() < 0.2 ? egg.spots : yf > 0.55 && rand() < 0.3 ? '#ffc4e2' : egg.color;
        } else if (egg.id === 'lantern') {
          // a paper lantern: orange ribs round it, gold bands at top and bottom
          color = yf < 0.1 || yf > 0.88 ? '#ffd23a' : j % 2 ? egg.color : egg.spots;
        } else if (egg.id === 'kitsune') {
          // white, with red swirl markings and a red-tipped face
          const ang = Math.atan2(z, x);
          if (Math.abs(Math.sin(ang * 2 + yf * 8)) < 0.12 && yf > 0.2) color = egg.spots;
          else if (rand() < 0.08) color = '#ffd8e8';
        } else if (egg.id === 'cloud') {
          color = rand() < 0.3 ? egg.spots : egg.color;
          if (yf > 0.4 && yf < 0.48) color = '#ff6a8a';      // a band of rainbow round it
          else if (yf >= 0.48 && yf < 0.56) color = '#ffd23a';
          else if (yf >= 0.56 && yf < 0.64) color = '#5ad8ff';
        } else if (egg.id === 'holo') {
          const t = (Math.atan2(z, x) / (Math.PI * 2) + yf + 1) % 1;
          color = ['#ffd8f4', '#d8f0ff', '#e8ffe0', '#fff4d0', '#e8dcff'][Math.floor(t * 5)];
        } else if (egg.id === 'lollipop') {
          // a rainbow swirl
          const t = (Math.atan2(z, x) / (Math.PI * 2) + yf * 1.5 + 1) % 1;
          color = ['#ff5aa8', '#ffd23a', '#5ad84a', '#5ac8ff', '#b06aff', '#ff8a3a'][Math.floor(t * 6)];
        } else if (egg.id === 'sprinkle') {
          color = yf > 0.55 ? (rand() < 0.25 ? ['#ff4a8a', '#5ac8ff', '#ffd23a', '#5ad84a'][Math.floor(rand() * 4)] : '#ff9ad2') : egg.color; // icing on top, sprinkled
        } else if (egg.id === 'astropup') {
          color = j % 3 === 1 ? egg.spots : egg.color;                               // orange bands, like a space suit
          if (yf > 0.5 && yf < 0.75 && x > radii[j] * 0.5 && Math.abs(z) < cell * 2.4) color = '#2a4ab8'; // the visor
        } else if (egg.id === 'solarlion') {
          color = rand() < 0.3 ? egg.spots : egg.color;
        } else if (egg.id === 'saucer') {
          color = yf > 0.38 && yf < 0.5 ? egg.spots : (rand() < 0.12 ? '#c8ff8a' : egg.color); // a silver saucer ring
        } else if (egg.id === 'rubyrhino') {
          color = yf < 0.2 ? egg.spots : (rand() < 0.1 ? '#ffd0dc' : egg.color);
        } else if (egg.id === 'prismstag' || egg.id === 'diamonddragon') {
          const t = (Math.atan2(z, x) / (Math.PI * 2) + yf + 1) % 1;
          color = rand() < 0.25 ? egg.spots : ['#ffffff', '#e8e0ff', '#d0f8ff', '#ffe0f8'][Math.floor(t * 4)];
        } else if (egg.id === 'koi') {
          color = rand() < 0.35 ? egg.spots : rand() < 0.08 ? '#2a2a2a' : egg.color;
        } else if (egg.id === 'shell') {
          // ridges fanning up from the base, like a scallop
          const ang = Math.atan2(z, x);
          if (Math.abs(Math.sin(ang * 6)) > 0.75) color = egg.spots;
        } else if (egg.id === 'pearl') {
          color = rand() < 0.15 ? egg.spots : yf > 0.6 ? '#ffffff' : egg.color;
        } else if (egg.id === 'kraken') {
          if (yf < 0.3 && Math.abs(Math.sin(Math.atan2(z, x) * 4)) > 0.6) color = '#7a3ab8'; // tentacles round its foot
          else if (rand() < 0.14) color = egg.spots;
        } else if (egg.id === 'fossil') {
          // an ammonite spiral on its side, in brown
          const ang = Math.atan2(z, x);
          const spiral = (ang + Math.PI) / (Math.PI * 2) * 0.6 + yf;
          if (x > 0 && Math.abs((spiral * 3) % 1 - 0.5) < 0.12) color = egg.spots;
          else if (rand() < 0.06) color = '#ddd2bc';
        } else if (egg.id === 'amber') {
          color = rand() < 0.25 ? egg.spots : rand() < 0.1 ? '#e8780a' : egg.color;
        } else if (egg.id === 'trex') {
          if (j % 3 === 1 || rand() < 0.1) color = egg.spots;
        } else if (egg.id === 'glacier') {
          if (rand() < 0.22) color = egg.spots; // white frost cracks
          else if (rand() < 0.2) color = '#7cc8ff';
        } else if (egg.id === 'yeti') {
          if (rand() < 0.18) color = '#eaf4ff';
          if (yf > 0.35 && yf < 0.6 && x > cell && Math.abs(z) < cell * 2) color = egg.spots; // its blue face
        } else if (egg.id === 'scorpion') {
          // armoured plates: a darker band every third layer, flecked
          if (j % 3 === 2 || rand() < 0.08) color = egg.spots;
        } else if (rand() < (egg.id === 'prickly' ? 0.26 : 0.2)) color = egg.spots;
        vox.box(x, j * cell, z, cell, cell, cell, shade(color, 0.92 + rand() * 0.14));
        // the Prickly Egg's spines: little pale cubes standing out of its skin
        if (egg.id === 'prickly' && rand() < 0.14 && j > 0 && j < layers - 1) {
          const d = Math.hypot(x, z) || 1;
          vox.box(x + (x / d) * cell * 0.7, j * cell + cell * 0.3, z + (z / d) * cell * 0.7, cell * 0.35, cell * 0.35, cell * 0.35, '#f4ffe8');
        }
      }
    }
  }
  if (egg.id === 'phoenix' || egg.id === 'brimstone') { // flames licking up off its top
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, r = radii[layers - 3] * 0.7;
      vox.box(Math.cos(a) * r, H - cell * 2, Math.sin(a) * r, cell, cell * (2 + (k % 3)), cell, k % 2 ? '#ffd23a' : '#ff6a10');
    }
    vox.box(0, H - cell, 0, cell * 1.4, cell * 3.4, cell * 1.4, '#ffe680');
  }
  if (egg.id === 'phoenix') { // and little wings
    for (const s of [-1, 1]) vox.box(0, H * 0.5, s * (radii[7] + cell * 0.8), cell * 2.6, cell * 3, cell * 0.6, '#ff8a1a', { rx: s * 0.4 });
  }
  if (egg.id === 'bone') { // the skull's eyes and nose, and two curled horns
    const r = radii[8], y = H * 0.55;
    for (const s of [-1, 1]) vox.box(r + cell * 0.1, y, s * cell * 1.2, cell * 0.6, cell * 1.3, cell * 1.3, '#d81a1a');
    vox.box(r + cell * 0.1, y - cell * 1.6, 0, cell * 0.6, cell * 0.8, cell * 0.8, '#2a2a2a');
    for (const s of [-1, 1]) {
      vox.box(0, H - cell * 2.4, s * radii[layers - 3], cell * 0.9, cell * 2.2, cell * 0.9, '#3a3a44');
      vox.box(cell, H - cell * 0.4, s * (radii[layers - 3] + cell * 0.5), cell * 0.8, cell * 1.4, cell * 0.8, '#3a3a44');
    }
  }
  if (egg.id === 'blossom') { // a crown of pink flowers
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2, r = radii[layers - 2] * 0.9;
      vox.box(Math.cos(a) * r, H - cell * 1.2, Math.sin(a) * r, cell * 1.4, cell * 0.8, cell * 1.4, '#ff6fb8');
      vox.box(Math.cos(a) * r, H - cell * 0.6, Math.sin(a) * r, cell * 0.5, cell * 0.5, cell * 0.5, '#ffe14a');
    }
  }
  if (egg.id === 'solarlion') { // a mane of sun rays
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, r = radii[8] + cell; vox.box(Math.cos(a) * r, H * 0.55, Math.sin(a) * r, cell * 1.4, cell * 2.6, cell * 1.4, k % 2 ? '#ff8a1a' : '#ffb21a', { ry: -a }); }
  }
  if (egg.id === 'saucer') { // the saucer's rim and a glass dome
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, r = radii[6] + cell; vox.box(Math.cos(a) * r, H * 0.42, Math.sin(a) * r, cell * 1.4, cell * 0.8, cell * 1.4, k % 2 ? '#c8c8d8' : '#ffd23a'); }
  }
  if (egg.id === 'rubyrhino') { // a ruby horn
    vox.box(radii[9] + cell * 0.4, H * 0.62, 0, cell * 1.6, cell * 1.4, cell * 1.4, '#e8284a');
    vox.box(radii[9] + cell * 1.6, H * 0.68, 0, cell, cell * 1.6, cell, '#ff4a6a');
  }
  if (egg.id === 'prismstag') { // crystal antlers
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) vox.box(0, H - cell + k * cell * 1.2, sd * (cell * 1.4 + k * cell * 0.8), cell * 0.7, cell * 1.3, cell * 0.7, '#5ae8ff');
  }
  if (egg.id === 'diamonddragon') { // little crystal wings and spikes
    for (const sd of [-1, 1]) vox.box(0, H * 0.55, sd * (radii[8] + cell), cell * 3, cell * 2.6, cell * 0.6, '#b06aff', { rx: sd * 0.5 });
    for (let k = 3; k < 13; k += 2) vox.box(-radii[k] - cell * 0.3, k * cell, 0, cell * 0.8, cell * 1.2, cell * 0.8, '#d8f4ff');
  }
  if (egg.id === 'kitsune') { // fox ears
    for (const sd of [-1, 1]) {
      vox.box(0, H - cell * 1.6, sd * cell * 1.6, cell * 1.2, cell * 2.2, cell * 1.2, '#ffffff');
      vox.box(0, H + cell * 0.4, sd * cell * 1.6, cell * 0.8, cell * 0.8, cell * 0.8, '#e0141e');
    }
  }
  if (egg.id === 'lantern') { // a gold cap and a tassel
    vox.box(0, H - cell * 0.3, 0, cell * 2, cell * 0.8, cell * 2, '#ffd23a');
    vox.box(0, -cell * 0.2, 0, cell * 0.6, cell * 0.6, cell * 0.6, '#e0141e');
  }
  if (egg.id === 'holo') { // a golden halo over it
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; vox.box(Math.cos(a) * cell * 2.4, H + cell * 1.2, Math.sin(a) * cell * 2.4, cell, cell * 0.5, cell, '#ffd23a'); }
  }
  if (egg.id === 'sprinkle') { // a cherry on top
    vox.box(0, H - cell * 0.2, 0, cell * 1.6, cell * 1.6, cell * 1.6, '#e8141e');
    vox.box(0, H + cell * 1.3, 0, cell * 0.3, cell * 1.4, cell * 0.3, '#3a8a2a');
  }
  if (egg.id === 'lollipop') { // a stick out of the top
    vox.box(0, H - cell, 0, cell * 0.6, cell * 4, cell * 0.6, '#ffffff');
  }
  if (egg.id === 'yeti') { // two little horns
    for (const s of [-1, 1]) vox.box(s * cell * 1.4, H - cell * 1.6, 0, cell * 0.8, cell * 1.6, cell * 0.8, '#e8d8b0');
  }
  if (egg.id === 'trex') { // a row of white spikes along its back
    for (let j = 3; j < layers - 1; j += 2) {
      const r = radii[j];
      vox.box(-r - cell * 0.3, j * cell, 0, cell * 0.8, cell * 1.2, cell * 0.8, '#f4f0e0');
    }
  }
  if (egg.id === 'pearl') { // it shines
    vox.box(cell * 1.2, H * 0.62, radii[9] * 0.7, cell * 0.8, cell * 0.8, cell * 0.8, '#ffffff');
  }
  if (egg.id === 'prickly') {
    const y = H - cell * 0.4;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) vox.box(dx * cell * 0.9, y, dz * cell * 0.9, cell * 1.1, cell * 0.7, cell * 1.1, '#ff7fc8');
    vox.box(0, y + cell * 0.2, 0, cell * 0.9, cell * 0.8, cell * 0.9, '#ffe14a');
  }
  const geo = vox.geometry();
  eggGeometries.set(egg.id, geo);
  return geo;
}

// A nest of twigs built of blocks round an egg's foot: a woven bowl of short twig blocks laid
// round and round in rings (each ring a little wider and higher than the one inside it, turned so
// the twigs cross), in browns from dark bark to pale dry wood, with straw tucked in, longer twigs
// sticking out of the rim and a few lying loose on the grass.
const TWIGS = ['#6b4423', '#7a4f2a', '#8a5a30', '#5a3a1e', '#9a6a3a', '#a87a48'];
const STRAW = ['#d9b45a', '#e6c46c', '#c9a14a'];
const SANDSTONE = ['#e8c88e', '#d9b276', '#f0d6a2', '#c99e62', '#e2bc80'];
// In the desert: a ring of sandstone rocks and pebbles on a bed of sand, with a few dry twigs.
function addRockNest(vox, x, z, rand) {
  const R = EGG_HEIGHT * 0.36;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  vox.box(x, 0, z, R * 2.2, 0.5, R * 2.2, '#efd9a4');
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.25;
    const r = R * (1.05 + rand() * 0.15);
    const s = 1.6 + rand() * 1.3;
    const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
    vox.box(cx, 0, cz, s * 1.3, s, s, pick(SANDSTONE), { ry: -a });
    if (rand() < 0.5) vox.box(cx + (rand() - 0.5), s, cz + (rand() - 0.5), s * 0.8, s * 0.55, s * 0.7, pick(SANDSTONE), { ry: rand() * 3 });
  }
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2, r = R * (1.6 + rand() * 0.8);
    vox.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0.8 + rand() * 0.8, 0.5 + rand() * 0.4, 0.8 + rand() * 0.6, pick(SANDSTONE), { ry: rand() * 3 });
  }
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2, r = R * 1.2;
    vox.box(x + Math.cos(a) * r, 1.6, z + Math.sin(a) * r, 2.6 + rand() * 2, 0.32, 0.32, pick(TWIGS), { ry: -a + 0.6, rz: 0.4 });
  }
}

// A ring nest of chunky blocks: a base slab, a ring of lumps, and a few loose pieces, in the
// given colours. glow: a second colour glowing in the cracks (the lava nest).
function ringNest(vox, x, z, rand, { base, lumps, loose = lumps, glow = null, n = 11 }) {
  const R = EGG_HEIGHT * 0.36;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  vox.box(x, 0, z, R * 2.2, 0.6, R * 2.2, base);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.2, r = R * (1.05 + rand() * 0.12), s = 1.6 + rand() * 1.2;
    vox.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, s * 1.3, s, s, pick(lumps), { ry: -a });
    if (glow && rand() < 0.6) vox.box(x + Math.cos(a + 0.15) * r, 0, z + Math.sin(a + 0.15) * r, 0.5, s * 0.9, s * 1.05, glow, { ry: -a });
  }
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2, r = R * (1.6 + rand() * 0.7), s = 0.8 + rand() * 0.8;
    vox.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, s * 1.4, s * 0.7, s, pick(loose), { ry: rand() * 3 });
  }
}
const addLavaNest = (v, x, z, r) => ringNest(v, x, z, r, { base: '#2a1d48', lumps: ['#3a2a5a', '#2e2048', '#4a3570'], glow: '#ff7a1a' });
const addBoneNest = (v, x, z, r) => ringNest(v, x, z, r, { base: '#1e1430', lumps: ['#f8f6f0', '#e8e4dc', '#ffffff'], loose: ['#f8f6f0', '#2e1448'], n: 13 });
const addCloudNest = (v, x, z, r) => {
  ringNest(v, x, z, r, { base: '#ffffff', lumps: ['#ffffff', '#f2f6ff', '#e6eefc'], loose: ['#ffffff'], n: 14 });
  const R = EGG_HEIGHT * 0.36; // a little rainbow arching over the back of the cloud
  ['#ff6a8a', '#ffd23a', '#5ad84a', '#5ac8ff'].forEach((c, k) => {
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI, rr = R * 1.25 - k * 0.7;
      v.box(x + Math.cos(a) * rr, Math.sin(a) * rr + 1, z - R * 1.2, 1, 0.9, 0.9, c);
    }
  });
};
const addCandyNest = (v, x, z, r) => {
  ringNest(v, x, z, r, { base: '#ffd8ec', lumps: ['#ff9ad2', '#ffffff', '#ffb8e0'], loose: ['#5ac8ff', '#ffd23a', '#5ad84a', '#ff4a8a'], n: 12 });
  const R = EGG_HEIGHT * 0.36;
  for (let i = 0; i < 18; i++) { // sprinkles
    const a = r() * Math.PI * 2, rr = R * (0.8 + r() * 1.4);
    v.box(x + Math.cos(a) * rr, 0.7 + r() * 1.6, z + Math.sin(a) * rr, 0.9, 0.3, 0.3, ['#5ac8ff', '#ffd23a', '#5ad84a', '#ff4a8a', '#b06aff'][i % 5], { ry: r() * 3 });
  }
};
const addSpaceNest = (v, x, z, r) => ringNest(v, x, z, r, { base: '#2a1a6a', lumps: ['#3a2a8a', '#5a3ab8', '#2a1a5a'], loose: ['#ffd23a', '#5ae0ff'], glow: '#5ae0ff' });
const addCrystalNest = (v, x, z, r) => ringNest(v, x, z, r, { base: '#e8e0f8', lumps: ['#5ae8ff', '#ff8ad8', '#c8b8ff', '#ffffff'], loose: ['#5ae8ff', '#ffd23a'], n: 12 });
const addBlossomNest = (v, x, z, r) => ringNest(v, x, z, r, { base: '#ffd4ea', lumps: ['#ffffff', '#efe9f4', '#ff9ad2', '#ffb8de'], loose: ['#ff9ad2', '#ffc4e2'] });

// In the snow: a ring of snow lumps and ice chunks, with a few snowballs.
function addSnowNest(vox, x, z, rand) {
  const R = EGG_HEIGHT * 0.36;
  vox.box(x, 0, z, R * 2.2, 0.6, R * 2.2, '#f2f8ff');
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.2, r = R * (1.05 + rand() * 0.12), s = 1.5 + rand() * 1.2;
    const ice = rand() < 0.3;
    vox.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, s * 1.3, s * (ice ? 1.4 : 1), s, ice ? '#a8dcff' : (rand() < 0.5 ? '#ffffff' : '#e8f2fc'), { ry: -a });
  }
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2, r = R * (1.7 + rand() * 0.6), s = 1 + rand() * 0.8;
    vox.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, s, s, s, '#ffffff', { ry: rand() * 3 });
  }
}

// Under the sea: a bed of pale sand ringed with shells, little pink corals and pebbles.
function addSandNest(vox, x, z, rand) {
  const R = EGG_HEIGHT * 0.36;
  vox.box(x, 0, z, R * 2.4, 0.6, R * 2.4, '#f6e4b8');
  vox.box(x, 0.6, z, R * 1.8, 0.5, R * 1.8, '#efd8a2');
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.25, r = R * (1.1 + rand() * 0.15);
    const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
    const kind = rand();
    if (kind < 0.4) { // a scallop shell
      vox.box(cx, 0.6, cz, 2, 0.6, 1.8, '#ffd0dc', { ry: -a });
      vox.box(cx, 1.2, cz, 1.4, 0.4, 1.2, '#ffe6ee', { ry: -a });
    } else if (kind < 0.7) { // a little branch of coral
      const c = ['#ff6fb0', '#ff9a4a', '#b46cff'][Math.floor(rand() * 3)];
      vox.box(cx, 0.6, cz, 0.7, 2.6, 0.7, c);
      vox.box(cx + 0.6, 1.8, cz, 0.6, 1.4, 0.6, c, { rz: -0.5 });
    } else vox.box(cx, 0.6, cz, 1.4, 1, 1.2, ['#e8d4a8', '#ffffff', '#cfe4ff'][Math.floor(rand() * 3)], { ry: rand() * 3 });
  }
}

// In the dino zone: a nest of twigs lined with big fern fronds.
function addFernNest(vox, x, z, rand) {
  addNest(vox, x, z, rand);
  const R = EGG_HEIGHT * 0.36;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.3, r = R * 1.25;
    const g = ['#3fbf3a', '#56d24a', '#2fa33a'][i % 3];
    vox.box(x + Math.cos(a) * (r + 1.4), 2.2, z + Math.sin(a) * (r + 1.4), 4.2, 0.35, 1.6, g, { ry: -a, rz: 0.35 });
    vox.box(x + Math.cos(a) * (r + 3.6), 1.4, z + Math.sin(a) * (r + 3.6), 2.6, 0.3, 1.2, g, { ry: -a, rz: 0.6 });
  }
}

function addNest(vox, x, z, rand) {
  const R = EGG_HEIGHT * 0.36; // about the egg's widest radius
  const pick = (list) => list[Math.floor(rand() * list.length)];
  // the floor of the nest under the egg
  vox.box(x, 0, z, R * 1.6, 0.6, R * 1.6, '#5a3a1e');
  // the rings of the bowl
  const rings = [[R * 0.95, 0.3], [R * 1.1, 1.1], [R * 1.22, 1.9], [R * 1.3, 2.7]];
  rings.forEach(([r, y], ri) => {
    const n = Math.round(r * 2.2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ri * 0.35 + rand() * 0.15;
      const len = 2.4 + rand() * 1.4;
      const t = 0.55 + rand() * 0.3;
      // along the ring (tangent), tipped a little so they cross
      vox.box(x + Math.cos(a) * r, y + (rand() - 0.5) * 0.3, z + Math.sin(a) * r, len, t, t * 1.3, pick(TWIGS),
        { ry: -a + Math.PI / 2 + (rand() - 0.5) * 0.6, rz: (rand() - 0.5) * 0.35 });
    }
  });
  // straw tucked into the rim
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2, r = R * (1.05 + rand() * 0.25);
    vox.box(x + Math.cos(a) * r, 2 + rand() * 1.4, z + Math.sin(a) * r, 1.6 + rand(), 0.22, 0.32, pick(STRAW), { ry: rand() * 3, rz: (rand() - 0.5) * 0.8 });
  }
  // longer twigs poking out of the rim
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2, r = R * 1.35;
    vox.box(x + Math.cos(a) * r, 2.6 + rand() * 0.8, z + Math.sin(a) * r, 3 + rand() * 2.5, 0.4, 0.4, pick(TWIGS),
      { ry: -a + (rand() - 0.5) * 0.9, rz: 0.3 + rand() * 0.4 });
  }
  // and a few loose on the grass round it
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2, r = R * (1.7 + rand() * 0.8);
    vox.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 1.8 + rand() * 1.8, 0.35, 0.35, pick(TWIGS), { ry: rand() * 3 });
  }
}

// The Strength needed to climb onto (and carry off) a pet of this weight in this zone: Stage 1 needs
// 10 per kg; later stages scale from the zone's own Strength level, in step with how heavy the pet is
// against that zone's usual weight.
export function strengthForWeight(zone, weight) {
  if (zone.id === 1) return Math.max(5, Math.round(weight * 10));
  const kinds = ZONE_EGGS[zone.id] || [];
  const mid = kinds.length ? kinds.reduce((a, k) => a + ((k.weight?.[0] || 1) + (k.weight?.[1] || 3)) / 2, 0) / kinds.length : weight;
  return Math.round(zone.strength * (weight / mid));
}

export class EggSpawner {
  static RESPAWN = 30; // seconds until a broken egg grows back (its pet waits this long to be taken)

  // avoid(x, z, pad): true where no egg may go (buildings and so on)
  // The eggs come in two sets that take turns: every SWAP seconds one set shrinks away (nests,
  // labels and all) and the other grows in where its own nests are.
  constructor(scene, zone, { count = 24, avoid = () => false } = {}) {
    this.eggs = [];
    this.zone = zone;
    this.scene = scene;
    this.rings = [];
    this.shards = [];
    const kinds = ZONE_EGGS[zone.id] || [];
    if (!kinds.length) return;
    const rand = rng(zone.id * 1311);
    const nestSets = [new Voxels(), new Voxels()];
    const H = WORLD.halfX - 14;
    let tries = 0;
    while (this.eggs.length < count && tries++ < 400) {
      const x = (rand() * 2 - 1) * H;
      const z = zone.maxZ - 20 - rand() * (zone.depth - 40);
      if ((zone.canal && inCanal(zone, x, z, 12)) || avoid(x, z, 12)) continue;
      if (this.eggs.some((e) => Math.hypot(e.x - x, e.z - z) < 32)) continue;
      const kind = kinds[Math.floor(rand() * kinds.length)];
      const set = this.eggs.length % 2;
      // the first egg of each set is a Titan Egg: bigger, tougher, and a titan pet (taller than the
      // walls) hatches out of it
      const titan = this.eggs.length < 2;
      const size = titan ? 1.75 : 1;
      const nests = nestSets[set];
      const mesh = new THREE.Mesh(blockEgg(kind), flatMaterial());
      mesh.position.set(x, 0.5, z); // sitting down in the nest
      mesh.rotation.set(0, rand() * Math.PI * 2, 0);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);
      // the nest it sits in
      ({ rock: addRockNest, snow: addSnowNest, sand: addSandNest, fern: addFernNest, lava: addLavaNest, bone: addBoneNest, blossom: addBlossomNest, cloud: addCloudNest, candy: addCandyNest, space: addSpaceNest, crystal: addCrystalNest }[zone.nest] || addNest)(nests, x, z, rand);
      // what it weighs, and what the pet inside will earn (heavier eggs earn a little more)
      const [w0, w1] = kind.weight || [1, 3];
      const wf = rand();
      const weight = (w0 + (w1 - w0) * wf) * (titan ? 6 : 1);
      const money = (kind.money || 10) * (0.85 + 0.3 * wf) * (titan ? 5 : 1);
      // how many hits it takes (each egg its own), and the strength you need to get its pet past the
      // stage's guardian
      // a number of hits of the hammer meant for this stage (ZONE_HP): only a few in the first stages
      // (Stage 1: 4 to 9), more as the stages go on (up to 8 to 30); a better hammer breaks it sooner
      const hitsMin = Math.min(8, 3 + zone.id), hitsMax = Math.min(30, 6 + zone.id * 3);
      const maxHp = Math.round((hitsMin + rand() * (hitsMax - hitsMin) * 0.8 + wf * (hitsMax - hitsMin) * 0.2) * (titan ? 3 : 1) * (ZONE_HP[zone.id - 1] || 5));
      // the Strength you need to climb onto its pet comes from its weight: heavier pets need more, and
      // each stage's pets are heavier (and need a lot more) than the last
      const power = strengthForWeight(zone, weight);
      const label = makeBillboard([
        ...(titan ? [{ text: '⚡ TITAN EGG ⚡', size: 56, fill: '#ff5a3a', stroke: 'rgba(40,0,0,0.85)' }] : []),
        { text: kind.name, size: 46, fill: '#ffffff', stroke: 'rgba(0,0,0,0.6)' },
        { text: kind.rarity, size: 40, fill: RARITY_COLOR[kind.rarity], stroke: 'rgba(0,0,0,0.6)' },
        { text: `${formatMoney(money)}/s`, size: 40, fill: '#5ff04a', stroke: 'rgba(0,0,0,0.6)' },
        { text: `${weight.toFixed(1)} KG`, size: 50, fill: '#ffe14a', stroke: 'rgba(0,0,0,0.7)' },
        { text: `💪 ${formatMoney(power).slice(1)}`, size: 38, fill: '#8cff5a', stroke: 'rgba(0,0,0,0.7)' },
      ], titan ? 8 : 6.2);
      label.position.set(x, EGG_HEIGHT * size + (titan ? 9 : 6.2), z);
      scene.add(label);
      // a titan egg sits in a ring of gold and red light
      let aura = null;
      if (titan) {
        aura = new THREE.Group();
        for (const [r, c] of [[7.5, '#ffd23a'], [9, '#ff4a3a']]) {
          const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.35, 8, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
          m.rotation.x = Math.PI / 2;
          aura.add(m);
        }
        aura.position.set(x, 1, z);
        scene.add(aura);
      }
      this.eggs.push({ x, z, kind, mesh, label, weight, wf, money, power, maxHp, hp: maxHp, titan, size, aura, grow: size, shake: 0, broken: false, set, vis: 1, phase: rand() * 6 });
    }
    this.nestMeshes = nestSets.map((v) => {
      const m = v.mesh({ flat: true });
      m.castShadow = true;
      scene.add(m);
      return m;
    });

    // magic dust: sparkles spiralling up round every egg, in gold, pink, cyan and white
    const PER = 16;
    this.dustPer = PER;
    const n = this.eggs.length * PER;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    this.dustBase = [];
    const cols = ['#ffd23a', '#ff8ad8', '#5ae8ff', '#ffffff', '#c89aff'].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) this.dustBase.push({ phase: rand(), turn: rand() * Math.PI * 2, speed: 0.22 + rand() * 0.2, r: 4.5 + rand() * 2.5, col: cols[i % cols.length] });
    // each sparkle a bright star-shaped glint (a cross with a soft core) that fades by its alpha
    this.dust = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: glowTexture() } },
      transparent: true, depthWrite: false,
      vertexShader: `attribute float aAlpha; varying float vA; varying vec3 vC;
        void main() { vA = aAlpha; vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = min(64.0, 1100.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; varying float vA; varying vec3 vC;
        void main() { vec2 p = gl_PointCoord - 0.5;
          float core = texture2D(uMap, gl_PointCoord).a;
          float cross = max(0.0, 1.0 - abs(p.x) * 14.0) * (1.0 - abs(p.y) * 2.0) + max(0.0, 1.0 - abs(p.y) * 14.0) * (1.0 - abs(p.x) * 2.0);
          float a = clamp(core + cross * 0.8, 0.0, 1.0) * vA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(mix(vC, vec3(1.0), core * 0.5), a); }`,
      vertexColors: true,
    }));
    this.dust.frustumCulled = false;
    scene.add(this.dust);
  }

  update(dt, time) {
    if (!this.eggs.length) return;
    // which set is out: they swap every SWAP seconds, shrinking out and growing in over GROW seconds
    const SWAP = 60, GROW = 0.7; // each set stays out for a minute
    const active = Math.floor(time / SWAP) % 2;
    const since = time % SWAP;
    const visOf = (set) => (set === active ? Math.min(1, since / GROW) : Math.max(0, 1 - since / GROW));
    this.nestMeshes.forEach((m, set) => { m.visible = visOf(set) > 0.5; });
    for (const e of this.eggs) {
      let v = visOf(e.set);
      // a set coming back out comes back whole
      if (e.set === active && since < GROW && e.broken) { e.broken = false; e.hp = e.maxHp; this.hpBar(e, false); }
      // a broken egg grows back in its nest after RESPAWN seconds (popping up again)
      if (e.broken) {
        e.respawn -= dt;
        if (e.respawn <= 0) { e.broken = false; e.hp = e.maxHp; e.regrow = 0; this.hpBar(e, false); }
      }
      e.regrow = Math.min(1, (e.regrow ?? 1) + dt / 0.6);
      if (e.broken) v = 0;
      else v *= e.regrow < 1 ? Math.sin(e.regrow * Math.PI / 2) : 1;
      e.vis = v;
      const pop = v < 1 ? Math.sin(v * Math.PI) * 0.15 : 0; // a little overshoot as it pops
      // hits never make it bigger: it stays its own size and just shakes, until enough hits break it
      e.shake = Math.max(0, e.shake - dt * 4);
      e.mesh.scale.setScalar(Math.max(0.001, (v + pop) * e.size));
      e.mesh.visible = v > 0.01;
      if (e.aura) {
        e.aura.visible = v > 0.05;
        e.aura.scale.setScalar(Math.max(0.001, v) * (1 + Math.sin(time * 3) * 0.05));
        e.aura.rotation.y += dt * 0.6;
        e.aura.children[1].material.opacity = 0.45 + 0.3 * Math.sin(time * 4);
      }
      e.label.visible = v > 0.6 && e.hp === e.maxHp;
      if (e.bar) e.bar.visible = v > 0.6 && e.hp < e.maxHp;
      // a little wobble now and then, as if something inside wants out
      const w = Math.max(0, Math.sin(time * 1.3 + e.phase) - 0.8) * 0.35;
      e.mesh.rotation.z = Math.sin(time * 18 + e.phase) * w + Math.sin(time * 45) * 0.09 * e.shake;
    }
    // the dust: each sparkle rises in a spiral round its egg, widening and fading as it goes; while an
    // egg is popping in or out, its dust bursts brighter
    const P = this.dust.geometry.getAttribute('position'), C = this.dust.geometry.getAttribute('color'), A = this.dust.geometry.getAttribute('aAlpha');
    const H = EGG_HEIGHT + 8;
    this.eggs.forEach((e, ei) => {
      const flash = e.vis > 0 && e.vis < 1 ? 1.8 : 1;
      for (let k = 0; k < this.dustPer; k++) {
        const i = ei * this.dustPer + k, d = this.dustBase[i];
        const t = (time * d.speed + d.phase) % 1;
        const a = d.turn + time * 1.8 + t * 6;
        const r = d.r * (0.7 + t * 0.6) * e.size;
        P.setXYZ(i, e.x + Math.cos(a) * r, 0.5 + t * H * e.size, e.z + Math.sin(a) * r);
        const b = e.vis * Math.sin(t * Math.PI) * flash * (0.75 + 0.25 * Math.sin(time * 9 + i));
        C.setXYZ(i, d.col.r, d.col.g, d.col.b);
        A.setX(i, Math.min(1, b));
      }
    });
    P.needsUpdate = true;
    C.needsUpdate = true;
    A.needsUpdate = true;
    // the magic rings from hits rise and widen and fade; the shards of broken eggs fly and fall
    this.rings = this.rings.filter((r) => {
      r.t += dt;
      const k = r.t / 0.9;
      if (k >= 1) { this.scene.remove(r.mesh); return false; }
      r.mesh.scale.setScalar(r.size * (1 + k * 1.6));
      r.mesh.position.y = r.y + k * 2;
      r.mesh.rotation.z += dt * 3;
      r.mesh.material.opacity = (1 - k) * 0.9;
      return true;
    });
    this.shards = this.shards.filter((sh) => {
      sh.t += dt;
      if (sh.t > 1.4) { this.scene.remove(sh.mesh); return false; }
      sh.v.y -= 60 * dt;
      sh.mesh.position.addScaledVector(sh.v, dt);
      if (sh.mesh.position.y < 0.3) { sh.mesh.position.y = 0.3; sh.v.set(sh.v.x * 0.5, -sh.v.y * 0.3, sh.v.z * 0.5); }
      sh.mesh.rotation.x += dt * 6; sh.mesh.rotation.z += dt * 4;
      sh.mesh.scale.setScalar(Math.max(0.01, 1 - Math.max(0, sh.t - 1) * 2.5));
      return true;
    });
  }

  // The eggs out right now that can be hit.
  hittable() { return this.eggs.filter((e) => !e.broken && e.vis > 0.9); }

  // A hit for (damage). Rings of magic burst round the egg and it swells. Returns true when it breaks.
  hit(e, damage = 1) {
    if (e.broken) return false;
    e.hp = Math.max(0, e.hp - damage);
    e.shake = 1;
    const RING_COLORS = ['#ffd23a', '#ff8ad8', '#5ae8ff', '#c89aff', '#ffffff'];
    // one big ring of magic round the egg's middle, widening and fading
    {
      const c = RING_COLORS[(e.maxHp - e.hp) % RING_COLORS.length];
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.14, 8, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = Math.PI / 2;
      const y = EGG_HEIGHT * 0.4 * e.grow;
      m.position.set(e.x, y, e.z);
      this.scene.add(m);
      this.rings.push({ mesh: m, t: 0, y, size: 8.5 * e.grow });
    }
    if (e.hp > 0) { this.hpBar(e, true); return false; }
    // it breaks: the egg bursts into shards of its colours, and grows back in RESPAWN seconds
    e.broken = true;
    e.respawn = EggSpawner.RESPAWN;
    this.hpBar(e, false);
    const colors = [e.kind.color, e.kind.spots, '#ffffff'];
    for (let k = 0; k < (e.titan ? 44 : 26); k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.4 * e.size, 1.4 * e.size, 1.4 * e.size), new THREE.MeshLambertMaterial({ color: colors[k % 3] }));
      m.position.set(e.x + (Math.random() - 0.5) * 6, 2 + Math.random() * EGG_HEIGHT * e.size, e.z + (Math.random() - 0.5) * 6);
      const a = Math.random() * Math.PI * 2;
      this.scene.add(m);
      this.shards.push({ mesh: m, t: 0, v: new THREE.Vector3(Math.cos(a) * (10 + Math.random() * 14), 18 + Math.random() * 20, Math.sin(a) * (10 + Math.random() * 14)) });
    }
    return true;
  }

  // The health bar over an egg that has been hit: "7/16 HP" over a bar draining from green to red.
  hpBar(e, show) {
    if (!e.bar) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      e.bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      e.bar.scale.set(12, 3, 1);
      e.bar.renderOrder = 6;
      e.bar.userData.cv = cv;
      this.scene.add(e.bar);
    }
    e.bar.visible = show;
    if (!show) return;
    e.bar.position.set(e.x, EGG_HEIGHT * e.grow + 5, e.z);
    const cv = e.bar.userData.cv, g = cv.getContext('2d');
    const f = e.hp / e.maxHp;
    g.clearRect(0, 0, 256, 64);
    g.fillStyle = 'rgba(20,18,30,0.85)'; g.fillRect(4, 26, 248, 30);
    g.fillStyle = f > 0.5 ? '#5ff04a' : f > 0.25 ? '#ffd23a' : '#ff4a3a'; g.fillRect(8, 30, 240 * f, 22);
    g.font = 'bold 26px Fredoka, sans-serif'; g.textAlign = 'center';
    g.lineWidth = 5; g.strokeStyle = '#16131f'; g.fillStyle = '#ffffff';
    const hp = `${formatMoney(Math.ceil(e.hp)).slice(1)}/${formatMoney(e.maxHp).slice(1)} HP`;
    g.strokeText(hp, 128, 24); g.fillText(hp, 128, 24);
    e.bar.material.map.needsUpdate = true;
  }
}
