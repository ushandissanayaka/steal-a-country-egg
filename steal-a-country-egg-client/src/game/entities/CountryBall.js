// Country balls: what hatches out of a country egg in your frame. A round ball painted with its
// country's flag, a cartoon face (big eyes, a nose, a mouth), a tuft of hair, and something its
// country wears (a beret for France, a sombrero for Mexico, a viking helmet for Norway, a fez for
// Morocco...). They bounce about the frame and now and then roll right over.
//
// buildBall(kind) -> Group, feet (the ball's bottom) on y = 0, facing +z. kind is the egg kind from
// ZONE_EGGS (id, flag or color/spots). userData: { ball: true, body, R, back } for animatePet.

import * as THREE from 'three';

export const BALL_R = 2.2; // radius at scale 1 (so a scale 1.3 ball already stands taller than you)

// ----------------------------------------------------------------- shared bits (built once)

const geo = {
  body: new THREE.SphereGeometry(BALL_R, 30, 22),
  eye: new THREE.SphereGeometry(0.5, 16, 12),
  pupil: new THREE.SphereGeometry(0.24, 12, 10),
  shine: new THREE.SphereGeometry(0.09, 8, 6),
  nose: new THREE.SphereGeometry(0.26, 12, 10),
  ball: new THREE.SphereGeometry(1, 12, 10),
  cone: new THREE.ConeGeometry(1, 1, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  box: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.22, 8, 22),
  half: new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  mouth: new THREE.TorusGeometry(0.42, 0.075, 6, 16, Math.PI),
  open: new THREE.CircleGeometry(0.42, 16, Math.PI, Math.PI),
};
const mats = new Map();
const mat = (c, rough = 0.6, extra) => {
  const k = c + rough + (extra ? JSON.stringify(extra) : '');
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, ...(extra || {}) }));
  return mats.get(k);
};

function part(parent, g, color, x, y, z, sx = 1, sy = sx, sz = sx, rot) {
  const m = new THREE.Mesh(g, typeof color === 'string' ? mat(color) : color);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ----------------------------------------------------------------- the flag, painted round the ball

// The flag is drawn across the front half of the ball (u 0..0.5) and again round the back, so it
// reads from both sides. Canvas x 0..128 = left..right across the front, y = top..bottom.
function drawFlag(g, f, x0, W, H) {
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x0 + x, y, w, h); };
  if (f.flag?.h) { const n = f.flag.h.length; f.flag.h.forEach((c, i) => rect(c, 0, (H / n) * i, W, H / n + 1)); return; }
  if (f.flag?.v) { const n = f.flag.v.length; f.flag.v.forEach((c, i) => rect(c, (W / n) * i, 0, W / n + 1, H)); return; }
  if (f.flag?.cross) {
    rect(f.flag.bg, 0, 0, W, H);
    rect(f.flag.cross, 0, H * 0.42, W, H * 0.16);
    rect(f.flag.cross, W * 0.3, 0, W * 0.12, H);
    return;
  }
  if (f.flag?.disc) {
    const [bg, disc, lower] = f.flag.disc;
    rect(bg, 0, 0, W, H);
    if (lower) rect(lower, 0, H * 0.5, W, H * 0.5);
    g.fillStyle = disc; g.beginPath(); g.arc(x0 + W / 2, H * 0.5, H * 0.2, 0, Math.PI * 2); g.fill();
    return;
  }
  if (f.flag?.diamond) {
    const [bg, dia, globe] = f.flag.diamond;
    rect(bg, 0, 0, W, H);
    g.fillStyle = dia; g.beginPath();
    g.moveTo(x0 + W * 0.08, H / 2); g.lineTo(x0 + W / 2, H * 0.18); g.lineTo(x0 + W * 0.92, H / 2); g.lineTo(x0 + W / 2, H * 0.82); g.fill();
    g.fillStyle = globe; g.beginPath(); g.arc(x0 + W / 2, H / 2, H * 0.17, 0, Math.PI * 2); g.fill();
    return;
  }
  // no flag (the Crystal Zone's gem eggs): its colour with gem spots
  rect(f.color || '#ffffff', 0, 0, W, H);
  if (f.spots) {
    g.fillStyle = f.spots;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(x0 + ((i * 37) % W), ((i * 53) % H) * 0.9 + 8, 7 + (i % 3) * 3, 0, Math.PI * 2); g.fill(); }
  }
}

const textures = new Map();
function flagTexture(kind) {
  if (textures.has(kind.id)) return textures.get(kind.id);
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  drawFlag(g, kind, 0, 128, 128);
  drawFlag(g, kind, 128, 128, 128);
  // a soft shine on the top
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textures.set(kind.id, tex);
  return tex;
}

// ----------------------------------------------------------------- what each country wears

// item, and its colours (a: main, b: second); hair: its hair (style, colour)
const WEAR = {
  // Europe
  russia: ['ushanka', '#6a4a32', '#d8c8b0'], poland: ['crown', '#ffd23a', '#dc143c'], netherlands: ['cap', '#ff7a1a', '#ffffff'],
  spain: ['matador', '#1a1a1a', '#c60b1e'], germany: ['alpine', '#3a6a3a', '#c8282e'], france: ['beret', '#1a2238', '#1a2238'],
  italy: ['chef', '#ffffff', '#e8e8e8'], sweden: ['viking', '#9aa4b4', '#fff6e0'],
  // North America
  usa: ['cowboy', '#8a5a2e', '#5a3a1a'], canada: ['beanie', '#d52b1e', '#ffffff'], mexico: ['sombrero', '#e8c46a', '#c8282e'],
  guatemala: ['straw', '#e8c88a', '#4997d0'], honduras: ['sombrero', '#e0c080', '#0073cf'], cuba: ['fedora', '#f0e6d0', '#2a2a2a'],
  costarica: ['straw', '#e8d0a0', '#ce1126'],
  // South America
  brazil: ['headband', '#ffdf00', '#009c3b'], argentina: ['gaucho', '#2a2a34', '#74acdf'], colombia: ['vueltiao', '#f4ead0', '#1a1a1a'],
  venezuela: ['cap', '#cf142b', '#ffcc00'], peru: ['chullo', '#d91023', '#ffd23a'], uruguay: ['gaucho', '#1a1a24', '#7bafd4'],
  chile: ['straw', '#e8d0a0', '#d52b1e'],
  // East and Central Asia
  japan: ['hachimaki', '#ffffff', '#bc002d'], southkorea: ['gat', '#1a1a1a', '#1a1a1a'], china: ['conical', '#e8c88a', '#c8a060'],
  vietnam: ['conical', '#f0d898', '#d8b070'], mongolia: ['ushanka', '#c8282e', '#ffd23a'], kazakhstan: ['ushanka', '#00afca', '#fec50c'],
  uzbekistan: ['doppa', '#1a1a1a', '#ffffff'],
  // Southeast Asia
  thailand: ['chada', '#ffd23a', '#e8282e'], indonesia: ['songkok', '#1a1a1a', '#1a1a1a'], philippines: ['conical', '#c89a5a', '#8a5a2e'],
  malaysia: ['songkok', '#1a1a2a', '#ffd23a'], myanmar: ['wrap', '#ffcc00', '#ffffff'], cambodia: ['scarf', '#d8282e', '#ffffff'],
  laos: ['scarf', '#ce1126', '#002868'],
  // North Africa
  egypt: ['pharaoh', '#2a5ad8', '#ffd23a'], morocco: ['fez', '#c1272d', '#1a1a1a'], algeria: ['fez', '#d21034', '#1a1a1a'],
  tunisia: ['fez', '#e70013', '#1a1a1a'], libya: ['fez', '#c8282e', '#1a1a1a'], sudan: ['turban', '#ffffff', '#e8e8e8'],
  kenya: ['beads', '#e8282e', '#2a8ae8'],
  // Africa
  southafrica: ['safari', '#c8b07a', '#5a3a1a'], nigeria: ['kufi', '#008751', '#ffffff'], ghana: ['kente', '#ffd23a', '#2a8a3a'],
  ethiopia: ['scarf', '#078930', '#fcdd09'], senegal: ['kufi', '#00853f', '#fdef42'], cameroon: ['kufi', '#ce1126', '#fcd116'],
  tanzania: ['beads', '#1eb53a', '#00a3dd'],
  // Oceania
  australia: ['cork', '#a8784a', '#5a3a1a'], newzealand: ['bucket', '#1a1a1a', '#ffffff'], fiji: ['lei', '#ff5a8a', '#ffd23a'],
  papuanewguinea: ['feathers', '#ffd23a', '#e8282e'], samoa: ['lei', '#ff8a3a', '#ffffff'], tonga: ['lei', '#e8282e', '#ffffff'],
  palau: ['lei', '#ffd23a', '#4aaede'],
  // South Asia
  india: ['turban', '#ff9933', '#ffffff'], pakistan: ['jinnah', '#3a3a3a', '#5a5a5a'], bangladesh: ['kufi', '#ffffff', '#006a4e'],
  srilanka: ['turban', '#ffffff', '#ffbe29'], nepal: ['topi', '#c8282e', '#2a3a8a'], bhutan: ['scarf', '#ffd520', '#ff4e12'],
  maldives: ['lei', '#ffffff', '#d21034'],
  // West Asia
  saudiarabia: ['ghutra', '#ffffff', '#1a1a1a'], uae: ['ghutra', '#ffffff', '#1a1a1a'], turkey: ['fez', '#c8102e', '#1a1a1a'],
  iran: ['turban', '#f0f0f0', '#1a1a1a'], iraq: ['ghutra', '#ffffff', '#1a1a1a'], jordan: ['shemagh', '#ffffff', '#ce1126'],
  qatar: ['ghutra', '#ffffff', '#1a1a1a'],
  // Arctic
  norway: ['viking', '#9aa4b4', '#fff6e0'], denmark: ['viking', '#a8b0c0', '#fff6e0'], finland: ['beanie', '#ffffff', '#002f6c'],
  iceland: ['viking', '#8a94a8', '#fff6e0'], estonia: ['beanie', '#0072ce', '#ffffff'], latvia: ['scarf', '#9e3039', '#ffffff'],
  lithuania: ['beanie', '#fdb913', '#006a44'],
  // Crystal Zone
  rubyrhino: ['crown', '#ffd23a', '#e8284a'], prismstag: ['crown', '#e8f4ff', '#5ae8ff'], diamonddragon: ['crown', '#ffd23a', '#b06aff'],
};
// hair, by where the country is: style and colour
const HAIR = {
  blond: ['#f4d27a', 'tuft'], brown: ['#6a4426', 'tuft'], dark: ['#2a1c14', 'spiky'], black: ['#16121a', 'bowl'], red: ['#c8582a', 'curly'], curly: ['#1e1612', 'curly'],
};
const HAIR_FOR = {
  sweden: 'blond', norway: 'blond', denmark: 'blond', finland: 'blond', iceland: 'red', estonia: 'blond', latvia: 'brown', lithuania: 'brown',
  netherlands: 'blond', germany: 'blond', poland: 'brown', russia: 'brown', france: 'dark', italy: 'dark', spain: 'dark',
  usa: 'brown', canada: 'red', japan: 'black', southkorea: 'black', china: 'black', vietnam: 'black', mongolia: 'black',
  kazakhstan: 'black', uzbekistan: 'black', thailand: 'black', indonesia: 'black', philippines: 'black', malaysia: 'black',
  myanmar: 'black', cambodia: 'black', laos: 'black', nigeria: 'curly', ghana: 'curly', ethiopia: 'curly', senegal: 'curly',
  cameroon: 'curly', tanzania: 'curly', kenya: 'curly', southafrica: 'curly', fiji: 'curly', papuanewguinea: 'curly',
  samoa: 'curly', tonga: 'curly', australia: 'blond', newzealand: 'brown',
};

const WEAR_BUILD = {
  // a flat round hat tilted to one side with a little stalk
  beret(h, a) { part(h, geo.cyl, a, 0.25, 0, 0, 1.75, 0.32, 1.75, [0, 0, -0.22]); part(h, geo.cyl, a, 0.35, 0.25, 0, 0.12, 0.3, 0.12, [0, 0, -0.22]); },
  // fur hat with ear flaps
  ushanka(h, a, b) {
    part(h, geo.cyl, a, 0, 0.35, 0, 1.55, 0.9, 1.55);
    part(h, geo.cyl, b, 0, 0.05, 0, 1.7, 0.45, 1.7);
    for (const s of [-1, 1]) part(h, geo.box, b, s * 1.55, -0.55, 0.1, 0.4, 1.3, 1.1);
    part(h, geo.box, b, 0, 0.3, 1.45, 1.6, 0.9, 0.25);
  },
  sombrero(h, a, b) {
    part(h, geo.cyl, a, 0, -0.1, 0, 3.6, 0.16, 3.6);
    part(h, geo.cone, a, 0, 0.9, 0, 1.25, 1.9, 1.25);
    part(h, geo.cyl, b, 0, 0.15, 0, 1.22, 0.3, 1.22);
  },
  cowboy(h, a, b) {
    const brim = part(h, geo.cyl, a, 0, -0.05, 0, 2.9, 0.14, 2.3);
    brim.rotation.x = 0.1;
    for (const s of [-1, 1]) part(h, geo.box, a, s * 2.4, 0.25, 0, 0.9, 0.14, 3.2, [0, 0, s * 0.55]);
    part(h, geo.cyl, a, 0, 0.75, 0, 1.25, 1.4, 1.1);
    part(h, geo.cyl, b, 0, 0.2, 0, 1.28, 0.28, 1.13);
  },
  viking(h, a, b) {
    part(h, geo.half, a, 0, -0.5, 0, 2.0, 1.55, 2.0);
    part(h, geo.cyl, '#7a6a4a', 0, -0.45, 0, 2.05, 0.3, 2.05);
    for (const s of [-1, 1]) {
      part(h, geo.cone, b, s * 2.0, 0.55, 0, 0.36, 1.6, 0.36, [0, 0, -s * 0.9]);
      part(h, geo.cone, b, s * 2.55, 1.35, 0, 0.2, 0.9, 0.2, [0, 0, -s * 0.25]);
    }
  },
  beanie(h, a, b) {
    part(h, geo.half, a, 0, -0.4, 0, 1.95, 1.75, 1.95);
    part(h, geo.cyl, b, 0, -0.35, 0, 2.0, 0.5, 2.0);
    part(h, geo.ball, b, 0, 1.55, 0, 0.55);
  },
  crown(h, a, b) {
    part(h, geo.cyl, a, 0, 0.3, 0, 1.45, 0.8, 1.45);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; part(h, geo.cone, a, Math.sin(t) * 1.35, 1.05, Math.cos(t) * 1.35, 0.32, 0.8, 0.32); part(h, geo.ball, b, Math.sin(t) * 1.35, 1.5, Math.cos(t) * 1.35, 0.17); }
    part(h, geo.ball, b, 0, 0.35, 1.45, 0.3);
  },
  chef(h, a) {
    part(h, geo.cyl, a, 0, 0.5, 0, 1.3, 1.2, 1.3);
    part(h, geo.ball, a, 0, 1.55, 0, 1.6, 0.9, 1.6);
    for (const [x, z] of [[-0.8, 0.4], [0.8, 0.4], [0, -0.8]]) part(h, geo.ball, a, x, 1.75, z, 0.85);
  },
  alpine(h, a, b) {
    part(h, geo.cyl, a, 0, -0.05, 0, 2.1, 0.14, 1.9);
    part(h, geo.cyl, a, 0, 0.55, 0, 1.3, 1.1, 1.15);
    part(h, geo.cyl, b, 0, 0.15, 0, 1.33, 0.25, 1.18);
    part(h, geo.box, '#f4f0e0', -1.1, 1.1, -0.3, 0.12, 1.4, 0.3, [0, 0, 0.4]);
  },
  cap(h, a, b) {
    part(h, geo.half, a, 0, -0.3, 0, 1.85, 1.35, 1.85);
    part(h, geo.cyl, b, 0, -0.25, 1.6, 1.3, 0.12, 1.2, [0.15, 0, 0]);
    part(h, geo.ball, b, 0, 1.0, 0, 0.25);
  },
  matador(h, a, b) {
    part(h, geo.ball, a, 0, 0.2, 0, 2.0, 0.75, 1.4);
    for (const s of [-1, 1]) part(h, geo.ball, a, s * 1.6, 0.25, 0, 0.7, 0.7, 0.7);
    part(h, geo.ball, b, 0, 0.6, 0.9, 0.3);
  },
  fedora(h, a, b) {
    part(h, geo.cyl, a, 0, -0.05, 0, 2.3, 0.14, 2.1, [0.12, 0, 0]);
    part(h, geo.cyl, a, 0, 0.6, 0, 1.25, 1.2, 1.1);
    part(h, geo.cyl, b, 0, 0.2, 0, 1.28, 0.3, 1.13);
    part(h, geo.box, a, 0, 1.18, 0, 0.3, 0.1, 1.6);
  },
  straw(h, a, b) {
    part(h, geo.cyl, a, 0, -0.05, 0, 2.9, 0.12, 2.9);
    part(h, geo.cyl, a, 0, 0.5, 0, 1.25, 1.0, 1.25);
    part(h, geo.cyl, b, 0, 0.15, 0, 1.28, 0.3, 1.28);
  },
  vueltiao(h, a, b) {
    part(h, geo.cyl, a, 0, -0.05, 0, 2.8, 0.14, 2.8);
    part(h, geo.cyl, a, 0, 0.55, 0, 1.2, 1.1, 1.2);
    for (let i = 0; i < 4; i++) part(h, geo.cyl, b, 0, 0.1 + i * 0.28, 0, 1.23, 0.08, 1.23);
    part(h, geo.cyl, b, 0, 0, 0, 2.5, 0.16, 2.5);
  },
  gaucho(h, a, b) {
    part(h, geo.cyl, a, 0.2, 0.1, 0, 1.75, 0.35, 1.75, [0, 0, -0.18]);
    part(h, geo.box, b, 0, -1.4, 1.3, 2.4, 0.4, 0.5); // a neckerchief
  },
  headband(h, a, b) {
    part(h, geo.cyl, a, 0, -0.6, 0, 2.05, 0.45, 2.05);
    part(h, geo.ball, b, 0, -0.6, 2.05, 0.35);
  },
  chullo(h, a, b) {
    part(h, geo.half, a, 0, -0.45, 0, 1.95, 1.9, 1.95);
    for (let i = 0; i < 3; i++) part(h, geo.cyl, i % 2 ? b : '#ffffff', 0, -0.3 + i * 0.4, 0, 1.98 - i * 0.15, 0.14, 1.98 - i * 0.15);
    for (const s of [-1, 1]) { part(h, geo.box, a, s * 1.75, -1.2, 0.2, 0.35, 1.3, 0.9); part(h, geo.ball, b, s * 1.75, -2.0, 0.2, 0.25); }
    part(h, geo.ball, b, 0, 1.5, 0, 0.4);
  },
  hachimaki(h, a, b) {
    part(h, geo.cyl, a, 0, -0.65, 0, 2.08, 0.38, 2.08);
    part(h, geo.cyl, b, 0, -0.65, 2.05, 0.3, 0.06, 0.3, [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) part(h, geo.box, a, s * 0.4, -0.9, -2.1, 0.35, 0.9, 0.1, [0, 0, s * 0.4]);
  },
  gat(h, a) {
    const brim = part(h, geo.cyl, new THREE.MeshStandardMaterial({ color: a, transparent: true, opacity: 0.88, roughness: 0.3 }), 0, -0.1, 0, 3.2, 0.06, 3.2);
    brim.castShadow = false;
    part(h, geo.cyl, a, 0, 0.75, 0, 1.0, 1.5, 1.0);
    for (const s of [-1, 1]) part(h, geo.box, a, s * 1.95, -1.6, 0.4, 0.06, 2.6, 0.06);
  },
  conical(h, a, b) {
    part(h, geo.cone, a, 0, 0.55, 0, 3.0, 1.6, 3.0);
    part(h, geo.cyl, b, 0, -0.2, 0, 2.95, 0.06, 2.95);
  },
  doppa(h, a, b) {
    part(h, geo.box, a, 0, 0.2, 0, 2.3, 0.9, 2.3);
    for (const s of [-1, 1]) part(h, geo.box, b, s * 0.55, 0.2, 1.16, 0.4, 0.6, 0.05);
  },
  chada(h, a, b) {
    part(h, geo.cyl, a, 0, 0.1, 0, 1.6, 0.5, 1.6);
    for (let i = 0; i < 4; i++) part(h, geo.cyl, a, 0, 0.55 + i * 0.55, 0, 1.3 - i * 0.28, 0.5, 1.3 - i * 0.28);
    part(h, geo.cone, a, 0, 3.0, 0, 0.3, 1.4, 0.3);
    part(h, geo.ball, b, 0, 0.15, 1.6, 0.25);
  },
  songkok(h, a, b) {
    part(h, geo.cyl, a, 0, 0.35, 0, 1.45, 0.95, 1.2);
    part(h, geo.cyl, b, 0, -0.05, 0, 1.47, 0.12, 1.22);
  },
  wrap(h, a, b) {
    part(h, geo.cyl, a, 0, 0, 0, 1.85, 0.7, 1.85);
    part(h, geo.ball, a, 1.5, 0.2, 0, 0.55, 0.45, 0.45);
    part(h, geo.cyl, b, 0, 0.35, 0, 1.6, 0.2, 1.6);
  },
  scarf(h, a, b) { scarf(h, a, b); },
  pharaoh(h, a, b) {
    part(h, geo.half, a, 0, -0.55, 0, 2.15, 1.9, 2.15);
    for (let i = 0; i < 4; i++) part(h, geo.cyl, b, 0, -0.35 + i * 0.4, 0, 2.17 - i * 0.18, 0.12, 2.17 - i * 0.18);
    for (const s of [-1, 1]) { part(h, geo.box, a, s * 1.9, -2.0, 0.7, 0.55, 2.4, 1.0); for (let i = 0; i < 4; i++) part(h, geo.box, b, s * 1.92, -1.1 - i * 0.55, 0.7, 0.58, 0.14, 1.03); }
    part(h, geo.box, b, 0, 0.6, 2.0, 0.3, 0.6, 0.25); // the cobra
  },
  fez(h, a, b) {
    part(h, new THREE.CylinderGeometry(0.85, 1.05, 1, 18), a, 0, 0.5, 0, 1, 1.3, 1);
    part(h, geo.box, b, 0.7, 0.5, 0.2, 0.08, 1.2, 0.08, [0, 0, -0.35]);
    part(h, geo.ball, b, 0.95, -0.1, 0.25, 0.18, 0.3, 0.18);
  },
  turban(h, a, b) {
    part(h, geo.ball, a, 0, 0.4, 0, 2.0, 1.2, 2.0);
    for (let i = 0; i < 3; i++) part(h, geo.torus, a, 0, 0 + i * 0.45, 0, 1.75 - i * 0.3, 1.75 - i * 0.3, 1.3, [Math.PI / 2, 0, i * 0.4]);
    part(h, geo.ball, b, 0, 0.35, 1.85, 0.32);
  },
  kufi(h, a, b) {
    part(h, geo.cyl, a, 0, 0.3, 0, 1.55, 0.85, 1.55);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; part(h, geo.box, b, Math.sin(t) * 1.56, 0.3, Math.cos(t) * 1.56, 0.25, 0.25, 0.25, [0, t, Math.PI / 4]); }
  },
  kente(h, a, b) { scarf(h, a, b, '#e8282e'); part(h, geo.cyl, a, 0, -0.1, 0, 1.9, 1.0, 1.9); part(h, geo.ball, b, 1.4, 0.4, 0.6, 0.6, 0.5, 0.5); },
  beads(h, a, b) {
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; part(h.userData.neck, geo.ball, i % 3 === 0 ? b : i % 3 === 1 ? a : '#ffffff', Math.sin(t) * 1.95, 0, Math.cos(t) * 1.95, 0.26); }
  },
  safari(h, a, b) {
    part(h, geo.half, a, 0, -0.3, 0, 1.9, 1.5, 1.9);
    part(h, geo.cyl, a, 0, -0.3, 0, 2.6, 0.12, 2.6);
    part(h, geo.cyl, b, 0, -0.1, 0, 1.92, 0.25, 1.92);
  },
  cork(h, a, b) {
    part(h, geo.cyl, a, 0, -0.05, 0, 2.7, 0.14, 2.7);
    part(h, geo.cyl, a, 0, 0.55, 0, 1.3, 1.1, 1.3);
    for (let i = 0; i < 7; i++) { const t = (i / 7) * Math.PI * 2; part(h, geo.box, '#6a4a2a', Math.sin(t) * 2.4, -0.7, Math.cos(t) * 2.4, 0.05, 1.0, 0.05); part(h, geo.ball, '#8a6a3a', Math.sin(t) * 2.4, -1.25, Math.cos(t) * 2.4, 0.16, 0.3, 0.16); }
  },
  bucket(h, a, b) {
    part(h, new THREE.CylinderGeometry(1.4, 1.9, 1, 20, 1, true), new THREE.MeshStandardMaterial({ color: a, side: THREE.DoubleSide, roughness: 0.7 }), 0, 0.1, 0, 1, 1.2, 1);
    part(h, geo.cyl, a, 0, 0.7, 0, 1.4, 0.1, 1.4);
    part(h, geo.ball, b, 1.6, -0.25, 0.5, 0.2, 0.35, 0.12); // a silver fern
  },
  lei(h, a, b) {
    const colors = [a, b, '#ffffff', '#ff8ad8'];
    for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; part(h.userData.neck, geo.ball, colors[i % 4], Math.sin(t) * 2.0, 0, Math.cos(t) * 2.0, 0.36, 0.28, 0.36); }
    part(h, geo.ball, a, 1.2, -0.2, 1.2, 0.5, 0.5, 0.25); part(h, geo.ball, '#ffd23a', 1.2, -0.2, 1.35, 0.18);
  },
  feathers(h, a, b) {
    part(h, geo.cyl, b, 0, -0.5, 0, 2.05, 0.4, 2.05);
    for (let i = 0; i < 7; i++) part(h, geo.ball, i % 2 ? a : b, -1.2 + i * 0.4, 1.0, -0.3, 0.2, 1.4, 0.08, [0, 0, (i - 3) * 0.18]);
  },
  jinnah(h, a, b) {
    part(h, geo.box, a, 0, 0.35, 0, 2.3, 0.95, 1.7);
    for (let i = 0; i < 5; i++) part(h, geo.ball, b, -0.9 + i * 0.45, 0.85, 0, 0.25, 0.12, 0.8);
  },
  topi(h, a, b) {
    part(h, new THREE.CylinderGeometry(0.9, 1.35, 1, 4), a, 0, 0.45, 0, 1, 1.1, 1, [0, Math.PI / 4, 0.12]);
    for (let i = 0; i < 6; i++) part(h, geo.box, b, -0.6 + i * 0.24, 0.45, 1.05, 0.12, 0.6, 0.05);
  },
  ghutra(h, a, b) {
    part(h, geo.half, a, 0, -0.55, -0.1, 2.15, 1.75, 2.15);
    part(h, geo.box, a, 0, -1.7, -0.8, 3.6, 2.6, 2.0);
    for (let i = 0; i < 2; i++) part(h, geo.torus, b, 0, 0.0 + i * 0.3, 0, 1.55, 1.55, 1.5, [Math.PI / 2, 0, 0]);
  },
  shemagh(h, a, b) {
    WEAR_BUILD.ghutra(h, a, '#1a1a1a');
    for (let i = 0; i < 5; i++) part(h, geo.box, b, -1.6 + i * 0.8, -1.2, 0.25, 0.3, 1.6, 0.06);
  },
};
// a scarf round the bottom of the face, its ends hanging down
function scarf(h, a, b, c) {
  const n = h.userData.neck;
  part(n, geo.torus, a, 0, 0, 0, 2.0, 2.0, 2.2, [Math.PI / 2, 0, 0]);
  part(n, geo.box, a, 1.0, -0.9, 1.5, 0.7, 1.6, 0.25, [0.2, 0, 0.12]);
  for (let i = 0; i < 3; i++) part(n, geo.box, i % 2 ? b : c || b, 1.0, -0.4 - i * 0.5, 1.56, 0.72, 0.14, 0.27, [0.2, 0, 0.12]);
}

const HAIR_BUILD = {
  tuft(h, c) { for (let i = 0; i < 5; i++) part(h, geo.cone, c, -0.6 + i * 0.3, 2.05, 0.55 - Math.abs(i - 2) * 0.15, 0.28, 0.9, 0.28, [0.5, 0, (i - 2) * -0.25]); },
  spiky(h, c) { for (let i = 0; i < 9; i++) { const t = (i / 9) * Math.PI * 2; part(h, geo.cone, c, Math.sin(t) * 0.9, 2.1, Math.cos(t) * 0.9, 0.32, 1.0, 0.32, [Math.cos(t) * 0.5, 0, -Math.sin(t) * 0.5]); } },
  bowl(h, c) { part(h, geo.half, c, 0, 0.55, -0.15, 2.3, 1.8, 2.3, [-0.18, 0, 0]); },
  curly(h, c) { for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2, r = i % 2 ? 1.25 : 0.6; part(h, geo.ball, c, Math.sin(t) * r, 1.9 + (i % 3) * 0.12, Math.cos(t) * r - 0.2, 0.5); } },
};

// ----------------------------------------------------------------- the ball

const FACES = ['smile', 'grin', 'open', 'smile', 'cheeky'];

export function buildBall(kind) {
  const R = BALL_R;
  const root = new THREE.Group();
  const body = new THREE.Group();   // bounces and rolls (everything on the ball goes with it)
  body.position.y = R;
  root.add(body);
  const seed = [...kind.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const pick = (arr, k = 0) => arr[(seed >>> k) % arr.length]; // >>>: never a negative index (the seed can be negative)

  const ball = new THREE.Mesh(geo.body, new THREE.MeshStandardMaterial({ map: flagTexture(kind), roughness: 0.42 }));
  ball.castShadow = true;
  body.add(ball);
  // (no black outline round the ball)

  // the face, on the front
  const face = new THREE.Group();
  body.add(face);
  for (const s of [-1, 1]) {
    const eye = part(face, geo.eye, '#ffffff', s * 0.72, 0.42, R * 0.86, 1, 1.25, 0.55);
    eye.rotation.y = s * 0.33;
    part(face, geo.pupil, '#16121a', s * 0.66, 0.36, R * 0.86 + 0.24, 1, 1.25, 0.6);
    part(face, geo.shine, '#ffffff', s * 0.6, 0.5, R * 0.86 + 0.42);
    // a brow
    part(face, geo.box, '#16121a', s * 0.72, 1.12, R * 0.8, 0.62, 0.12, 0.14, [0.2, 0, s * -0.18]);
  }
  part(face, geo.nose, '#f4a888', 0, -0.12, R * 0.97, 1, 0.85, 1);
  const style = pick(FACES, 3);
  if (style === 'open' || style === 'grin') {
    const m = part(face, geo.open, '#3a0a10', 0, -0.62, R * 0.93, style === 'grin' ? 1.25 : 1, 1, 1, [-0.4, 0, 0]);
    m.castShadow = false;
    if (style === 'open') part(face, geo.ball, '#ff6a7a', 0, -0.88, R * 0.9, 0.22, 0.1, 0.1);
    else part(face, geo.box, '#ffffff', 0, -0.7, R * 0.93, 0.8, 0.14, 0.05, [-0.4, 0, 0]);
  } else {
    const m = part(face, geo.mouth, '#16121a', style === 'cheeky' ? 0.25 : 0, -0.55, R * 0.93, 1, 1, 1, [-0.35, 0, Math.PI + (style === 'cheeky' ? 0.25 : 0)]);
    m.castShadow = false;
  }
  for (const s of [-1, 1]) part(face, geo.ball, '#ff8a9a', s * 1.3, -0.35, R * 0.8, 0.32, 0.18, 0.08).material = mat('#ff8a9a', 0.8, { transparent: true, opacity: 0.6 });

  // the top of the head (hair and hat ride on it), and the neck ring (scarves, beads, leis)
  const head = new THREE.Group();
  head.position.y = R * 0.78;
  body.add(head);
  const neck = new THREE.Group();
  neck.position.y = -R * 0.55;
  neck.scale.set(R / 2, 1, R / 2);
  body.add(neck);
  head.userData.neck = neck;

  const [hairC, hairStyle] = HAIR[HAIR_FOR[kind.id] || pick(['brown', 'dark', 'black'], 5)];
  const wear = WEAR[kind.id] || ['beanie', kind.color || '#e8282e', '#ffffff'];
  const hatOnTop = !['scarf', 'beads', 'lei', 'kente', 'headband', 'hachimaki', 'gaucho', 'feathers'].includes(wear[0]) || wear[0] === 'kente';
  // hair: under a hat only a fringe shows at the front
  const hair = new THREE.Group();
  hair.position.y = -R * 0.78;
  head.add(hair);
  if (hatOnTop) for (let i = 0; i < 4; i++) part(hair, geo.cone, hairC, -0.6 + i * 0.4, R * 0.78 + 0.7, 1.45, 0.3, 0.7, 0.3, [2.2, 0, (i - 1.5) * 0.3]);
  else HAIR_BUILD[hairStyle](hair, hairC);
  const hat = new THREE.Group();
  hat.position.y = 0.55;
  head.add(hat);
  hat.userData.neck = neck;
  WEAR_BUILD[wear[0]]?.(hat, wear[1], wear[2]);

  root.userData = { ball: true, body, R, back: R * 2, legs: [], walk: 0, seed: (seed % 600) / 100, hop: 0, roll: 0, rollT: 3 + (seed % 5), squash: 0, vy: 0, y: 0 };
  return root;
}

// Step a ball: bouncing along when it moves (squashing as it lands), a gentle wobble when it
// stands, and now and then a full roll forward.
export function animateBall(g, dt, speed) {
  const u = g.userData;
  u.clock = (u.clock || 0) + dt;
  const t = u.clock + u.seed;
  const R = u.R;
  // hopping: up and down, faster and higher when it moves
  const moving = speed > 0.5;
  u.hop += dt * (moving ? 5.5 : 2.2);
  const s = Math.abs(Math.sin(u.hop));
  const height = moving ? R * 0.55 : R * 0.08;
  // an extra bounce (when it pops out of its egg): vy and y, falling back down
  if (u.y > 0 || u.vy > 0) { u.vy -= 60 * dt; u.y = Math.max(0, u.y + u.vy * dt); if (u.y === 0) { u.squash = 1; u.vy = Math.max(0, -u.vy * 0.0); } }
  const land = Math.pow(1 - s, 6);
  u.squash = Math.max(0, u.squash - dt * 4);
  const sq = Math.max(land * (moving ? 0.18 : 0.05), u.squash * 0.3);
  u.body.position.y = R * (1 - sq) + s * height + u.y;
  u.body.scale.set(1 + sq * 0.7, 1 - sq, 1 + sq * 0.7);
  // a roll forward every few seconds when moving (or a little side to side wobble standing)
  u.rollT -= dt;
  if (u.rollT <= 0 && moving && u.roll === 0) u.roll = 0.0001;
  if (u.roll > 0) {
    u.roll += dt / 0.7;
    u.body.rotation.x = Math.min(1, u.roll) * Math.PI * 2;
    if (u.roll >= 1) { u.roll = 0; u.body.rotation.x = 0; u.rollT = 3 + Math.random() * 5; }
  } else {
    u.body.rotation.x = moving ? 0.12 : 0;
    u.body.rotation.z = Math.sin(t * (moving ? 6 : 1.6)) * (moving ? 0.12 : 0.06);
  }
}
