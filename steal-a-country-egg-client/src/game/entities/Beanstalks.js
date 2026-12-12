// The giant beanstalks round the Starting Place, in a storybook cartoon look:
//  - each one is many thick vines braided together, rising from grassy high ground just outside the
//    walls up into the sky, leaning and swaying a little, with woody roots at the bottom,
//  - big heart-shaped bean leaves (light midrib and veins, darker edges) hang off it all the way up,
//    and the vines that stop short peel away from the braid and end in big curly tendrils,
//  - a ring of fluffy flat-bottomed clouds wraps each stalk part way up, and more clouds float round
//    the sky,
//  - near the ground, vines from the stalks climb over the walls and down their inner faces, and more
//    vines come out of holes in the walls, wander along them and dive back in (or climb back out over
//    the top).
// Everything is built once into a few merged meshes. The stalks are drawn with a cartoon (toon) look
// and a dark outline; they ignore the scene's fog (it would hide them) and fade into a light haze
// with distance instead.

import * as THREE from 'three';
import { WORLD } from '../../shared/gameData.js';
import { trackWallTop } from './Walls.js';
import { rng, eggGeometry } from '../util/geometry.js';
import { Voxels } from '../util/bake.js';
import { flatMaterial } from '../util/materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const SUN = V(60, 110, 40).normalize();
const C = (hex) => new THREE.Color(hex);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ geometry collection

class Mesher {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.out = []; this.idx = []; }
  get count() { return this.pos.length / 3; }

  vert(p, n, c, o = 0) {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(c.r, c.g, c.b);
    this.out.push(o);
  }

  // A tube through pts (dense), radius(t) and color(t, around) with t 0..1 along it. Parallel-transport
  // frames, so it never twists. outline: the width of the cartoon outline drawn round it.
  tube(pts, radius, color, { radial = 8, outline = 0 } = {}) {
    const n = pts.length;
    if (n < 2) return;
    const tan = pts.map((p, i) => pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
    const nrm = Math.abs(tan[0].y) < 0.9 ? V().crossVectors(tan[0], UP).normalize() : V(1, 0, 0);
    const axis = V(), bin = V(), dir = V(), p = V();
    const base = this.count;
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        axis.crossVectors(tan[i - 1], tan[i]);
        const len = axis.length();
        if (len > 1e-6) nrm.applyAxisAngle(axis.divideScalar(len), Math.acos(Math.min(1, Math.max(-1, tan[i - 1].dot(tan[i])))));
        nrm.addScaledVector(tan[i], -nrm.dot(tan[i])).normalize();
      }
      bin.crossVectors(tan[i], nrm);
      const t = i / (n - 1);
      const r = radius(t);
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        dir.copy(nrm).multiplyScalar(Math.cos(a)).addScaledVector(bin, Math.sin(a));
        p.copy(pts[i]).addScaledVector(dir, r);
        this.vert(p, dir, color(t, j / radial, p, dir), Math.min(outline, r * 0.3));
      }
    }
    const row = radial + 1;
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < radial; j++) {
        const a = base + i * row + j, b = a + row;
        this.idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }

  // Any three geometry, placed by matrix, coloured per vertex by color(localPos, localNormal).
  geometry(geo, matrix, color, outline = 0) {
    const g = geo;
    const P = g.getAttribute('position'), N = g.getAttribute('normal');
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = this.count;
    const lp = V(), ln = V(), wp = V(), wn = V();
    for (let i = 0; i < P.count; i++) {
      lp.fromBufferAttribute(P, i);
      ln.fromBufferAttribute(N, i);
      wp.copy(lp).applyMatrix4(matrix);
      wn.copy(ln).applyMatrix3(nm).normalize();
      this.vert(wp, wn, color(lp, ln), outline);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
  }

  build(withOutline = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (withOutline) g.setAttribute('aOutline', new THREE.Float32BufferAttribute(this.out, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// Points along a smooth curve through the given control points, about `step` apart.
function along(points, step) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  return curve.getSpacedPoints(Math.max(2, Math.ceil(curve.getLength() / step)));
}

// ------------------------------------------------------------------ materials

const TIME = { value: 0 };
const HAZE = { value: new THREE.Vector3(0.81, 0.91, 1.0) }; // the scene fog's colour, in output (sRGB) space
// where the haze starts, where it is thickest, and how thick it gets: set by the quality tier, so on
// a weak device or signal the far stalks melt fully into the mist before they are cut off
const HAZE_RANGE = { value: new THREE.Vector3(320, 2300, 0.62) };
export function setBeanstalkHaze(near, far, max) { HAZE_RANGE.value.set(near, far, max); }

// The tall stalks sway: more the higher up (nothing at all near the ground).
const SWAY = /* glsl */ `
  float swayK = pow(max(position.y - 60.0, 0.0) / 900.0, 2.0);
  transformed.x += sin(uTime * 0.33 + position.z * 0.004 + position.y * 0.0015) * 9.0 * swayK;
  transformed.z += cos(uTime * 0.27 + position.x * 0.004) * 6.0 * swayK;
`;

// outline: push the vertex out along its normal (the inverted-hull outline). sway / haze as above.
// cut: nothing closer to the camera than this is drawn, so a vine or leaf right against the camera
// (when it is pushed up to a wall) never fills the screen.
function patch(material, { sway = false, outline = false, haze = false, cut = 9 }) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = TIME;
    sh.uniforms.uHaze = HAZE;
    sh.uniforms.uHazeRange = HAZE_RANGE;
    sh.vertexShader = `uniform float uTime;\nvarying float vHazeDist;\n${outline ? 'attribute float aOutline;\n' : ''}${sh.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${outline ? 'transformed += normal * aOutline;' : ''}\n${sway ? SWAY : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHazeDist = length(mvPosition.xyz);');
    sh.fragmentShader = `uniform vec3 uHaze;\nuniform vec3 uHazeRange;\nvarying float vHazeDist;\n${sh.fragmentShader}`
      .replace('void main() {', `void main() {\n  if (vHazeDist < ${cut.toFixed(1)}) discard;`);
    if (haze) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <fog_fragment>',
        'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, clamp((vHazeDist - uHazeRange.x) / max(1.0, uHazeRange.y - uHazeRange.x), 0.0, uHazeRange.z));',
      );
    }
  };
  material.customProgramCacheKey = () => `beanstalk-${sway}-${outline}-${haze}-${cut}`;
  return material;
}

// Realistic shading: lit with the sun's highlight; leaves a little glossier than the stalks.
const plant = (roughness, opts) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0, side: THREE.DoubleSide, fog: !opts.haze }), opts);

// ------------------------------------------------------------------ the parts

const STALK_GREENS = ['#4f8f2c', '#5a9a32', '#467f28', '#62a438', '#53932e'];
const LEAF_GREENS = ['#3f8f2a', '#4a9b2e', '#56a834', '#3a8426', '#4fa031'];
const WOOD = C('#7a5a2c');
const VEIN = C('#a8d878');
const LEAF_TIP = C('#8cc24a');

// A curly tendril: out from `start` along `dir` a little, then rolling up into a spiral.
function curl(m, start, dir, size, r0, color, outline, rand) {
  const d = dir.clone().normalize();
  let side = V().crossVectors(d, UP);
  if (side.lengthSq() < 1e-4) side = V(1, 0, 0);
  side.normalize();
  const flip = rand() < 0.5 ? 1 : -1;
  const up2 = V().crossVectors(side, d).normalize().multiplyScalar(flip);
  const lead = size * (0.45 + rand() * 0.3);
  const R = size * (0.32 + rand() * 0.12);
  const turns = 1.4 + rand() * 0.9;
  const pts = [];
  const N = 46;
  for (let k = 0; k <= N; k++) {
    const s = k / N;
    let a, b;
    if (s < 0.3) {
      const q = s / 0.3;
      a = lead * q;
      b = Math.sin(q * Math.PI) * size * 0.06;
    } else {
      const q = (s - 0.3) / 0.7;
      const th = q * turns * Math.PI * 2;
      const rr = R * (1 - 0.82 * q);
      a = lead + rr * Math.sin(th);
      b = R - rr * Math.cos(th);
    }
    pts.push(start.clone().addScaledVector(d, a).addScaledVector(up2, b).addScaledVector(side, s * size * 0.18));
  }
  m.tube(pts, (t) => r0 * (1 - 0.88 * t) + 0.08, color, { radial: 6, outline });
}

// One big bean leaf. origin = where it joins its stalk, d = which way it points; it droops, its
// halves fold up a little from the midrib, its edge waves, and its base has the heart's two lobes.
// avoid: give up (and return false) if any of it would hang low over the walkable area.
function leaf(m, origin, d, size, rand, avoid = false) {
  const zA = d.clone().normalize();
  let xA = V().crossVectors(UP, zA);
  if (xA.lengthSq() < 1e-4) xA = V(1, 0, 0);
  xA.normalize();
  let yA = V().crossVectors(zA, xA);
  const roll = (rand() - 0.5) * 0.7;
  xA.applyAxisAngle(zA, roll); yA.applyAxisAngle(zA, roll);

  const green = C(LEAF_GREENS[Math.floor(rand() * LEAF_GREENS.length)]);
  const dark = green.clone().multiplyScalar(0.72);
  const L = size, W = size * (1.25 + rand() * 0.2);
  const fold = 0.08 + rand() * 0.1, droop = 0.18 + rand() * 0.2, wave = 0.025 + rand() * 0.02;
  const NU = 10, NV = 14;
  const grid = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    const w = 0.5 * (1 + 0.75 * Math.sin(Math.PI * Math.pow(v, 0.8))) * Math.pow(1 - v, 0.55);
    for (let i = 0; i <= NU; i++) {
      const u = -1 + (2 * i) / NU;
      const au = Math.abs(u);
      const lx = u * w * W;
      const lz = v * L - 0.3 * L * au * (1 - v) * (1 - v);
      const ly = au * w * W * fold - droop * L * v * v + wave * L * Math.sin(v * 11 + u * 3) * au * au;
      grid.push(origin.clone().addScaledVector(xA, lx).addScaledVector(yA, ly).addScaledVector(zA, lz));
    }
  }
  if (avoid && grid.some((p) => p.y < 280 && overPlay(p))) return false;
  const row = NU + 1;
  const base = m.count;
  const du = V(), dv = V(), n = V();
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    for (let i = 0; i <= NU; i++) {
      const u = -1 + (2 * i) / NU, au = Math.abs(u);
      const g = (ii, jj) => grid[Math.min(NV, Math.max(0, jj)) * row + Math.min(NU, Math.max(0, ii))];
      du.subVectors(g(i + 1, j), g(i - 1, j));
      dv.subVectors(g(i, j + 1), g(i, j - 1));
      n.crossVectors(dv, du);
      if (n.lengthSq() < 1e-8) n.copy(yA); else n.normalize();
      // colour: midrib, side veins slanting to the tip, a darker rim
      const c = green.clone().multiplyScalar(0.85).lerp(LEAF_TIP, v * 0.3);
      if (au < 0.1) c.lerp(VEIN, 0.6);
      else if (au < 0.85 && ((v * 4.5 + au * 1.6) % 1) < 0.16) c.lerp(VEIN, 0.3);
      if (au > 0.85 || v > 0.92) c.lerp(dark, 0.4);
      c.multiplyScalar(0.94 + rand() * 0.1);
      m.vert(g(i, j), n, c);
    }
  }
  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NU; i++) {
      const a = base + j * row + i, b = a + row;
      m.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return true;
}

// A leaf on a short stalk (the petiole), sticking out of `at` towards `d`.
function leafOnStem(tubes, leaves, at, d, size, rand, outline, avoid = false) {
  const dir = d.clone().normalize();
  const end = at.clone().addScaledVector(dir, size * 0.28).addScaledVector(UP, size * 0.06);
  const mid = at.clone().lerp(end, 0.5).addScaledVector(UP, size * 0.05);
  const stem = C(STALK_GREENS[Math.floor(rand() * STALK_GREENS.length)]);
  const leafDir = dir.clone().setY(dir.y * 0.3 - 0.3).normalize();
  if (!leaf(leaves, end, leafDir, size, rand, avoid)) return;
  tubes.tube(along([at, mid, end], Math.max(0.5, size * 0.04)), (t) => size * (0.045 - 0.02 * t), () => stem, { radial: 5, outline });
}

// A cloud puff: a sphere, flat on the bottom, coloured with the sun baked in (white where lit, soft
// blue in its shade), cartoon style.
const SPHERE = new THREE.SphereGeometry(1, 16, 11);
const FLAT_SPHERE = SPHERE.clone();
{
  const P = FLAT_SPHERE.getAttribute('position');
  for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) P.setY(i, P.getY(i) * 0.35);
}
const CLOUD_LIT = C('#ffffff'), CLOUD_MID = C('#eaf1ff'), CLOUD_SHADE = C('#aebde4');
function puff(m, center, r, squash = 0.75) {
  const mat = new THREE.Matrix4().compose(center, new THREE.Quaternion(), V(r, r * squash, r));
  m.geometry(FLAT_SPHERE, mat, (lp, ln) => {
    const lit = ln.dot(SUN);
    const c = CLOUD_SHADE.clone().lerp(CLOUD_MID, smooth(-0.55, -0.1, lit + ln.y * 0.3));
    return c.lerp(CLOUD_LIT, smooth(0.15, 0.4, lit + ln.y * 0.2));
  });
}

// A cumulus: a row of puffs, big in the middle and smaller at the ends, with a few on top.
function cumulus(m, center, size, rand, axis = null) {
  const ax = axis || V(Math.cos(rand() * 6.3), 0, Math.sin(rand() * 6.3));
  const count = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < count; i++) {
    const s = count === 1 ? 0 : i / (count - 1) - 0.5;
    const r = size * (0.55 + 0.45 * Math.cos(s * Math.PI)) * (0.8 + rand() * 0.35);
    const p = center.clone().addScaledVector(ax, s * size * 2.6).add(V((rand() - 0.5) * size * 0.4, r * 0.15, (rand() - 0.5) * size * 0.4));
    puff(m, p, r, 0.7 + rand() * 0.15);
    if (rand() < 0.55) puff(m, p.clone().add(V((rand() - 0.5) * r, r * 0.55, (rand() - 0.5) * r)), r * 0.6, 0.8);
  }
}

// ------------------------------------------------------------------ branches

// Is p over the Starting Place or the track (with a margin)?
function overPlay(p) {
  const { startHalfX, halfX, southZ, lineZ, wallThickness } = WORLD;
  if (p.z > lineZ - wallThickness - 10) return Math.abs(p.x) < startHalfX + 10 && p.z < southZ + 10;
  return Math.abs(p.x) < halfX + 10;
}

// A thick branch: three vines braided round a path that reaches far out from the stalk, rising,
// then sagging, with big leaves along it and a big curl at its end.
function branch(far, farLeaves, start, d, len, r0, rand, OUT, color) {
  const up = len * (0.22 + rand() * 0.18);
  const ctrl = [
    start,
    start.clone().addScaledVector(d, len * 0.25).add(V(0, up * 0.7, 0)),
    start.clone().addScaledVector(d, len * 0.6).add(V(0, up, 0)),
    start.clone().addScaledVector(d, len * 0.88).add(V(0, up * 0.6, 0)),
    start.clone().addScaledVector(d, len).add(V(0, up * 0.2, 0)),
  ];
  const path = along(ctrl, 6);
  const n = path.length;
  const turns = 1.5 + rand() * 1.5;
  const frames = path.map((p, i) => {
    const tan = path[Math.min(n - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
    const side = V().crossVectors(tan, UP).normalize();
    return { side, up2: V().crossVectors(side, tan) };
  });
  for (let k = 0; k < 3; k++) {
    const pts = path.map((p, i) => {
      const s = i / (n - 1);
      const a = (k / 3) * Math.PI * 2 + s * turns * Math.PI * 2;
      const off = r0 * 0.55 * (1 - 0.6 * s);
      return p.clone().addScaledVector(frames[i].side, Math.cos(a) * off).addScaledVector(frames[i].up2, Math.sin(a) * off);
    });
    far.tube(pts, (s) => r0 * 0.58 * (1 - 0.72 * s), color, { radial: 7, outline: OUT });
  }
  const end = path[n - 1];
  curl(far, end, end.clone().sub(path[n - 4]).normalize().add(V(0, 0.2, 0)), len * (0.2 + rand() * 0.08), r0 * 0.2, color, OUT * 0.8, rand);
  // leaves along it, hanging off both sides
  const count = 3 + Math.floor(len / 70);
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(lerp(0.15, 0.92, (i + rand() * 0.6) / count) * (n - 1));
    const s = idx / (n - 1);
    const sideDir = frames[idx].side.clone().multiplyScalar(i % 2 ? 1 : -1).addScaledVector(d, 0.35).add(V(0, 0.15, 0));
    const size = r0 * lerp(3.2, 2, s) * (0.8 + rand() * 0.4);
    leafOnStem(far, farLeaves, path[idx], sideDir, size, rand, OUT * 0.7, true); // nothing big hangs low over the walkable area
  }
  // and a curl or two
  for (let i = 0; i < 2; i++) {
    const idx = Math.floor((0.3 + rand() * 0.5) * (n - 1));
    curl(far, path[idx], frames[idx].up2.clone().addScaledVector(frames[idx].side, rand() - 0.5), 16 + rand() * 18, r0 * 0.12, color, OUT * 0.5, rand);
  }
}

// ------------------------------------------------------------------ the little lit windows and the golden egg

// An arched window shape: 1 wide, 1.25 tall, its bottom middle at the origin.
const ARCH = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.75);
  s.absarc(0, 0.75, 0.5, 0, Math.PI, false);
  s.lineTo(-0.5, 0);
  return new THREE.ShapeGeometry(s, 10);
})();
const BOX = new THREE.BoxGeometry(1, 1, 1);
const HALF_RING = new THREE.TorusGeometry(0.5, 0.075, 6, 14, Math.PI);
const FRAME = C('#6a4223'), FRAME_LIGHT = C('#8c5c32'), RECESS = C('#2e1d0f');
const GLOW_LOW = C('#ff9a2e'), GLOW_HIGH = C('#ffe39a');

// A placement facing f (horizontal) at c, scaled.
function placed(c, f, sx, sy, sz) {
  const right = V(f.z, 0, -f.x);
  return new THREE.Matrix4().makeBasis(right, UP, f).scale(V(sx, sy, sz)).setPosition(c);
}
const at = (c, f, right, up, out) => c.clone().addScaledVector(V(f.z, 0, -f.x), right).addScaledVector(UP, up).addScaledVector(f, out);

let glowTexture = null;
function glowMap() {
  if (!glowTexture) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowTexture = new THREE.CanvasTexture(cv);
    glowTexture.colorSpace = THREE.SRGBColorSpace;
  }
  return glowTexture;
}
function glowSprite(color, size, opacity) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowMap(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sp.scale.setScalar(size);
  sp.userData.base = opacity;
  return sp;
}

// A little house window set into the stalk: a dark recess, a warm lit arched pane with a cross of
// glazing bars, a wooden frame and sill, and a soft glow in front of it.
function houseWindow(wood, glow, sprites, c, f, s, rand) {
  wood.geometry(BOX, placed(at(c, f, 0, s * 0.62, -s * 0.55), f, s * 1.3, s * 1.6, s * 1.3), () => RECESS);
  glow.geometry(ARCH, placed(at(c, f, 0, s * 0.06, s * 0.12), f, s * 0.9, s * 0.9, 1), (lp) => GLOW_LOW.clone().lerp(GLOW_HIGH, Math.min(1, lp.y / 1.1)));
  const wcol = (lp, ln) => (ln.y > 0.5 ? FRAME_LIGHT : FRAME);
  wood.geometry(BOX, placed(at(c, f, 0, -s * 0.04, s * 0.22), f, s * 1.25, s * 0.14, s * 0.4), wcol);                      // sill
  for (const side of [-1, 1]) wood.geometry(BOX, placed(at(c, f, side * s * 0.5, s * 0.36, s * 0.16), f, s * 0.13, s * 0.75, s * 0.22), wcol); // posts
  wood.geometry(HALF_RING, placed(at(c, f, 0, s * 0.735, s * 0.16), f, s * 1.0, s * 1.0, s * 2.2), wcol);                 // arched top
  wood.geometry(BOX, placed(at(c, f, 0, s * 0.55, s * 0.17), f, s * 0.07, s * 1.05, s * 0.08), () => FRAME);             // glazing bars
  wood.geometry(BOX, placed(at(c, f, 0, s * 0.5, s * 0.17), f, s * 0.9, s * 0.07, s * 0.08), () => FRAME);
  const sp = glowSprite('#ffb44a', s * (3.4 + rand() * 0.8), 0.75);
  sp.position.copy(at(c, f, 0, s * 0.6, s * 0.6));
  sprites.push(sp);
}

// A golden egg glowing in a nest of woody coils at the foot of the stalk.
function goldenEgg(wood, gold, sprites, c, size, rand) {
  const egg = eggGeometry(size, 20);
  gold.geometry(egg, new THREE.Matrix4().makeRotationY(rand() * 6).setPosition(c.clone().add(V(0, -size * 0.12, 0))), () => C('#ffc531'));
  const ring = new THREE.TorusGeometry(1, 0.22, 7, 20);
  for (let i = 0; i < 3; i++) {
    const r = size * (0.5 + i * 0.12);
    const m = new THREE.Matrix4().compose(c.clone().add(V(0, -size * 0.1 + i * size * 0.08, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + (rand() - 0.5) * 0.3, 0, rand() * 6)), V(r, r, r * 0.9));
    wood.geometry(ring, m, (lp, ln) => (ln.z > 0.3 ? C('#8a6236') : C('#5e3f1f')));
  }
  const sp = glowSprite('#ffc23a', size * 3.4, 0.7);
  sp.position.copy(c).add(V(0, size * 0.4, 0));
  sprites.push(sp);
}

// ------------------------------------------------------------------ one beanstalk

// The colour of one of the braid's vines, painted to look real: fine ridges running along it,
// brown bark low down where it turns woody, and darker where it faces into the braid (where little
// light reaches). center(t) is the middle of the braid at t, for that shading.
function strandColor(hex, i, center = null) {
  const base = C(hex);
  const ridge = base.clone().lerp(C('#c4e27a'), 0.3);
  const groove = base.clone().multiplyScalar(0.7);
  const bark = C('#5e4022'), barkLight = C('#8e6a3e');
  const tmp = V();
  return (t, a, p, n) => {
    const r = 0.5 + 0.5 * Math.sin(a * Math.PI * 2 * 3 + i * 1.7);
    const c = groove.clone().lerp(ridge, 0.25 + 0.6 * r);
    const w = 1 - smooth(0.04, 0.2, t);
    if (w > 0) c.lerp(bark.clone().lerp(barkLight, r * 0.8), w * 0.9);
    if (center && p && n) {
      const m = center(t);
      tmp.set(p.x - m.x, 0, p.z - m.z);
      if (tmp.lengthSq() > 1e-4) {
        tmp.normalize();
        c.multiplyScalar(0.5 + 0.5 * smooth(-0.7, 0.45, n.x * tmp.x + n.z * tmp.z));
      }
    }
    return c;
  };
}

// base: { x, y, z } where it stands; h = height; r = the braid's radius at the bottom;
// leanTo = the point it bends over towards; mound = [x0, x1, z0, z1], the high ground its roots spread over.
function buildStalk(parts, { x, y, z, h: H, r: R0, seed, leanTo, mound }) {
  const { far, farLeaves, clouds, glow, gold, sprites } = parts;
  const rand = rng(seed);
  const ph1 = rand() * 6.3, ph2 = rand() * 6.3;
  // it bends: leaning out over the Starting Place, with a big S-curve sideways and a smaller one along
  const toward = V(leanTo.x - x, 0, leanTo.z - z).normalize();
  const side = V(-toward.z, 0, toward.x);
  const leanA = Math.atan2(toward.z, toward.x);
  const leanAmt = H * (0.1 + rand() * 0.06), bendA = H * 0.08, bendB = H * 0.04;
  const spine = (t) => V(x, y - 6 + t * H, z)
    .addScaledVector(toward, leanAmt * Math.pow(t, 1.6) + Math.sin(t * Math.PI * 3 + ph2) * bendB * t)
    .addScaledVector(side, Math.sin(t * Math.PI * 2.2 + ph1) * bendA * Math.pow(t, 0.8));
  const radiusAt = (t) => R0 * (1 - 0.78 * t);
  const flare = (t) => 1 + 2.1 * Math.pow(Math.max(0, 1 - t / 0.16), 2); // much wider at the foot
  const bulge = (t) => 1 + 1.1 * Math.max(0, 1 - t / 0.12);               // and its vines thicker there
  const outerAt = (t) => radiusAt(t) * (0.66 * flare(t) + 0.46 * bulge(t));
  const twist = (2 + rand() * 1.2) * (rand() < 0.5 ? 1 : -1);

  // the braid: a core and a ring of vines twisting round it; some stop short and peel off into curls
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const core = i === N;
    const phase = (i / N) * Math.PI * 2 + rand() * 0.4;
    const offK = core ? 0.05 : 0.55 + rand() * 0.22;
    const thick = core ? 0.5 : 0.38 + rand() * 0.16;
    const tEnd = core || i < 2 ? 1 : 0.35 + rand() * 0.55;
    const steps = Math.ceil((H * tEnd) / 7);
    const pts = [];
    for (let k = 0; k <= steps; k++) {
      const t = (tEnd * k) / steps;
      const a = phase + twist * Math.PI * 2 * t + 0.25 * Math.sin(t * 9 + i);
      const peel = tEnd < 1 ? smooth(tEnd - 0.08, tEnd, t) : 0;
      const off = radiusAt(t) * offK * (1 + 0.15 * Math.sin(t * 13 + i * 2)) * flare(t) * (1 + 3 * peel * peel);
      const c = spine(t);
      c.y += peel * peel * H * 0.02;
      pts.push(c.add(V(Math.cos(a) * off, 0, Math.sin(a) * off)));
    }
    const color = strandColor(STALK_GREENS[(i + Math.floor(rand() * 3)) % STALK_GREENS.length], i, core ? null : spine);
    const tipK = tEnd < 1 ? 0.3 : 0.04;
    const rad = (s) => {
      const t = s * tEnd;
      return radiusAt(t) * thick * lerp(1, tipK, smooth(tEnd - 0.14, tEnd, t)) * bulge(t);
    };
    far.tube(pts, rad, (s, a, p, n) => color(s * tEnd, a, p, n), { radial: 10 });
    if (tEnd < 1) {
      const end = pts[pts.length - 1];
      const dir = end.clone().sub(pts[pts.length - 4]).setY(0).normalize().add(V(0, 0.35, 0));
      curl(far, end, dir, radiusAt(tEnd) * (2.3 + rand() * 1.5) + 14, rad(1), (s, a) => color(0.5, a), 0, rand);
    }
  }

  // roots: thick woody vines spreading out over the high ground from the foot, diving into it
  const [mx0, mx1, mz0, mz1] = mound;
  const groundY = y - 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.5;
    const d = V(Math.cos(a), 0, Math.sin(a));
    let dist = 0;
    while (dist < 160) {
      const px = x + d.x * (dist + 10), pz = z + d.z * (dist + 10);
      if (px < mx0 + 6 || px > mx1 - 6 || pz < mz0 + 6 || pz > mz1 - 6) break;
      dist += 10;
    }
    if (dist < 50) continue;
    const r = R0 * (0.2 + rand() * 0.1);
    const base = V(x, groundY, z);
    const ctrl = [
      spine(0.1).addScaledVector(d, radiusAt(0.1) * 0.6),
      base.clone().addScaledVector(d, dist * 0.3).add(V(0, r * 1.6 + 6, 0)),
      base.clone().addScaledVector(d, dist * 0.65).add(V(0, r * 0.9, 0)),
      base.clone().addScaledVector(d, dist * 0.85).add(V(d.z * 10, r * 0.6, -d.x * 10)),
      base.clone().addScaledVector(d, dist).add(V(0, -r * 2.5, 0)),
    ];
    const color = strandColor('#55702a', i);
    far.tube(along(ctrl, 5), (s) => r * (1.3 - 0.8 * s), (t, aa, p, n) => color(0.02, aa, p, n), { radial: 9 });
  }

  // a few branches reaching out, all round it and all the way up
  const branches = 5;
  for (let i = 0; i < branches; i++) {
    const t0 = lerp(0.22, 0.82, (i + rand() * 0.7) / branches);
    const a = leanA + Math.PI + (i * 2.4) + rand() * 0.6;
    const d = V(Math.cos(a), 0, Math.sin(a));
    const start = spine(t0).addScaledVector(d, radiusAt(t0) * 0.3);
    const len = lerp(300, 140, t0) * (H / 1000) * (0.8 + rand() * 0.4);
    const bc = strandColor(STALK_GREENS[i % STALK_GREENS.length], i + 2);
    branch(far, farLeaves, start, d, len, radiusAt(t0) * 0.6, rand, 0, (u, aa, p, n) => bc(0.5, aa, p, n));
  }

  // big leaves the whole way up, biggest at the bottom (none hang low over the walkable area)
  const leaves = Math.round(H / 12);
  for (let i = 0; i < leaves; i++) {
    const t = 0.08 + Math.pow(rand(), 0.85) * 0.88;
    const a = rand() * Math.PI * 2;
    const radial = V(Math.cos(a), 0, Math.sin(a));
    const attach = spine(t).addScaledVector(radial, outerAt(t) * 0.85);
    const size = lerp(R0 * 2.8, R0 * 1.2, t) * (0.75 + rand() * 0.5);
    leafOnStem(far, farLeaves, attach, radial.clone().add(V(0, 0.25 + rand() * 0.55, 0)), size, rand, 0, true);
  }

  // curls sticking out between the leaves
  const curls = Math.round(H / 40);
  for (let i = 0; i < curls; i++) {
    const t = 0.12 + rand() * 0.84;
    const a = rand() * Math.PI * 2;
    const radial = V(Math.cos(a), 0, Math.sin(a));
    const c0 = spine(t).addScaledVector(radial, outerAt(t) * 0.8);
    const tc = strandColor('#5c9a34', i);
    curl(far, c0, radial.clone().add(V(0, 0.4, 0)), 20 + rand() * 24 * (1 - t * 0.5), 1.3 + R0 * 0.045, (s, aa) => tc(0.5, aa), 0, rand);
  }

  // little lit windows in its woody foot, on the side facing the Starting Place
  const windows = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < windows; i++) {
    const t = 0.035 + (i / windows) * 0.13 + rand() * 0.02;
    const a = leanA + (i - (windows - 1) / 2) * 0.75 + (rand() - 0.5) * 0.25;
    const f = V(Math.cos(a), 0, Math.sin(a));
    houseWindow(far, glow, sprites, spine(t).addScaledVector(f, outerAt(t) * 0.9), f, R0 * (0.36 + rand() * 0.08), rand);
  }
  // and a golden egg glowing in a nest among its roots
  const eggAt = V(x, y + R0 * 0.12, z).addScaledVector(toward, outerAt(0.02) * 0.75).addScaledVector(side, (rand() - 0.5) * R0);
  goldenEgg(far, gold, sprites, eggAt, R0 * 0.95, rand);

  // a big ring of cloud round it part way up, and a thinner one higher
  const ck = R0 / 30;
  for (const [t, k] of [[0.42 + rand() * 0.08, 1.3 * ck], [0.74 + rand() * 0.08, 0.8 * ck]]) {
    const c = spine(t);
    const count = Math.round(8 + 6 * k);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.4;
      const ring = radiusAt(t) + (24 + rand() * 30) * k;
      const r = (26 + rand() * 26) * k;
      puff(clouds, c.clone().add(V(Math.cos(a) * ring, (rand() - 0.5) * 18 * k, Math.sin(a) * ring)), r, 0.72);
      if (rand() < 0.5) puff(clouds, c.clone().add(V(Math.cos(a) * ring * 1.5, -8 + rand() * 10, Math.sin(a) * ring * 1.5)), r * 0.65, 0.7);
    }
    cumulus(clouds, c.clone().add(V(Math.cos(leanA + 2) * (radiusAt(t) + 90 * k), -10, Math.sin(leanA + 2) * (radiusAt(t) + 90 * k))), 30 * k, rand);
  }

  return spine;
}

// ------------------------------------------------------------------ the vines on the walls

const { startHalfX: S, halfX: X, southZ, lineZ, openingHalf: O, wallHeight: H, wallThickness: T } = WORLD;
const OH = 1.1 * (H / 30); // how far the grass on top overhangs the wall's face (see Walls.js)
const TOP = H + 3.7 * (H / 30); // the top of the grass on the walls

// Each inner wall face: p(u, v, o) gives the point u along it, v up, o out of the face into the
// walkable area (o < 0 is inside the wall). n points out of the face.
const FACES = {
  west: { p: (u, v, o) => V(-S + o, v, u), n: V(1, 0, 0), top: () => TOP, uOf: (q) => q.z, min: lineZ + 8, max: southZ - 8 },
  east: { p: (u, v, o) => V(S - o, v, u), n: V(-1, 0, 0), top: () => TOP, uOf: (q) => q.z, min: lineZ + 8, max: southZ - 8 },
  south: { p: (u, v, o) => V(u, v, southZ - o), n: V(0, 0, -1), top: () => TOP, uOf: (q) => q.x, min: -S + 8, max: S - 8 },
  northL: { p: (u, v, o) => V(u, v, lineZ + o), n: V(0, 0, 1), top: () => TOP, uOf: (q) => q.x, min: -S + 8, max: -O - 8 },
  northR: { p: (u, v, o) => V(u, v, lineZ + o), n: V(0, 0, 1), top: () => TOP, uOf: (q) => q.x, min: O + 8, max: S - 8 },
  trackW: { p: (u, v, o) => V(-X + o, v, u), n: V(1, 0, 0), top: (u) => trackWallTop(-1, u) + TOP - H, uOf: (q) => q.z, min: -330, max: lineZ - T - 8 },
  trackE: { p: (u, v, o) => V(X - o, v, u), n: V(-1, 0, 0), top: (u) => trackWallTop(1, u) + TOP - H, uOf: (q) => q.z, min: -330, max: lineZ - T - 8 },
};
const clampU = (f, u) => Math.min(f.max, Math.max(f.min, u));

const DIRT = C('#8e4a28'), DIRT_LIGHT = C('#b0623a'), HOLE = C('#2a150a'), HOLE_DEEP = C('#120804');
const RING = new THREE.TorusGeometry(1, 0.42, 8, 18);
const DISC = new THREE.CircleGeometry(1, 18);

// A dark hole in the wall's face with a lumpy dirt rim, where a vine goes in or comes out.
function hole(m, face, u, v, r, rand) {
  const look = new THREE.Matrix4().lookAt(V(), face.n.clone().negate(), UP);
  const q = new THREE.Quaternion().setFromRotationMatrix(look);
  const disc = (s, o, c) => m.geometry(DISC, new THREE.Matrix4().compose(face.p(u, v, o), q, V(s * 1.15, s, 1)), () => c);
  disc(r * 1.75, 0.95, HOLE);
  disc(r * 1.2, 1.0, HOLE_DEEP);
  m.geometry(RING, new THREE.Matrix4().compose(face.p(u, v, 0.9), q, V(r * 1.95, r * 1.75, r * 1.2)), (lp, ln) => (ln.z > 0.3 ? DIRT_LIGHT : DIRT), 0.25);
  for (let i = 0; i < 4; i++) { // a few clods of dirt round the rim
    const a = rand() * Math.PI * 2;
    const c = face.p(u + Math.cos(a) * r * 2.1, v + Math.sin(a) * r * 1.9, 1.2);
    m.geometry(SPHERE, new THREE.Matrix4().compose(c, q, V(r * 0.45, r * 0.38, r * 0.4)), (lp, ln) => (ln.y > 0.2 ? DIRT_LIGHT : DIRT), 0.2);
  }
}

// Decorates a vine path on a wall: leaves and the odd curl pointing out of the face.
function dressVine(tubes, leaves, pts, face, r, rand, every = 13) {
  const along = V();
  for (let i = 3; i < pts.length - 3; i++) {
    if (i % Math.max(1, Math.round(every / 3.5)) !== 0) continue;
    // only where the vine is out in front of the face
    if (pts[i].clone().sub(face.p(0, 0, 0)).dot(face.n) < OH) continue;
    if (pts[i].y > face.top(face.uOf(pts[i])) + 2 || pts[i].y < 3) continue;
    along.subVectors(pts[i + 1], pts[i - 1]).normalize();
    const sideways = along.clone().multiplyScalar(rand() < 0.5 ? 1 : -1);
    const roll = rand();
    if (roll < 0.55) {
      const d = face.n.clone().multiplyScalar(0.45).addScaledVector(sideways, 0.9).add(V(0, (rand() - 0.35) * 0.8, 0));
      leafOnStem(tubes, leaves, pts[i].clone().addScaledVector(face.n, r * 0.5), d, 8 + rand() * 6 + r, rand, 0.25);
    } else if (roll < 0.72) {
      curl(tubes, pts[i].clone().addScaledVector(face.n, r * 0.5), face.n.clone().addScaledVector(sideways, 0.8).add(V(0, 0.3, 0)), 7 + rand() * 6, r * 0.35, () => C('#5c9a34'), 0.2, rand);
    }
  }
}

const vineColor = (rand) => {
  const c = strandColor(STALK_GREENS[Math.floor(rand() * STALK_GREENS.length)], Math.floor(rand() * 9));
  return (t, a, p, n) => c(0.5, a, p, n);
};

// A vine from a beanstalk's foot, over the top of the wall and down its face, ending in a hole
// in the wall or along the ground in a curl.
function runner(tubes, leaves, face, from, u0, r, rand) {
  const f = FACES[face];
  u0 = clampU(f, u0);
  const lift = r + 0.6;
  const TOP = f.top(u0); // this wall's top here
  const ctrl = [
    from.clone(),
    f.p(u0 + (rand() - 0.5) * 10, TOP + lift + 3, -T - 10),
    f.p(u0 + (rand() - 0.5) * 8, TOP + lift - 0.6, -T * 0.5),
    f.p(u0, TOP + lift - 1.2, -2),
    f.p(u0, TOP - 2, OH + lift),
  ];
  const ph = rand() * 6.3, amp = 4 + rand() * 7;
  const toGround = rand() < 0.45;
  const vEnd = toGround ? lift : 8 + rand() * 18;
  const steps = 4;
  for (let k = 1; k <= steps; k++) {
    const v = lerp(TOP - 8, vEnd + 6, k / steps);
    ctrl.push(f.p(u0 + Math.sin(k * 1.4 + ph) * amp, v, OH + lift));
  }
  let tail = null;
  if (toGround) {
    const uE = u0 + Math.sin(ph) * amp;
    ctrl.push(f.p(uE, lift, OH + lift + 4), f.p(uE + (rand() - 0.5) * 14, lift, OH + lift + 16));
    tail = (pts) => {
      const end = pts[pts.length - 1];
      curl(tubes, end, end.clone().sub(pts[pts.length - 3]).setY(0).normalize().add(V(0, 0.9, 0)), 10 + rand() * 6, r * 0.5, () => C('#5a9632'), 0.25, rand);
    };
  } else {
    const uE = u0 + Math.sin(steps * 1.4 + ph) * amp + (rand() - 0.5) * 8;
    ctrl.push(f.p(uE, vEnd, OH * 0.5), f.p(uE, vEnd, -10));
    hole(tubes, f, uE, vEnd, r, rand);
  }
  const pts = along(ctrl, 3.5);
  const color = vineColor(rand);
  tubes.tube(pts, (t) => r * (1.25 - 0.4 * t), color, { radial: 8, outline: 0.32 });
  tail?.(pts);
  dressVine(tubes, leaves, pts, f, r, rand);
}

// A vine that comes out of a hole in the face, wanders along it, and either dives back into
// another hole or climbs back over the top and away.
function weaver(tubes, leaves, face, u1, rand) {
  const f = FACES[face];
  u1 = clampU(f, u1);
  const r = 1.8 + rand() * 1.6;
  const lift = r + 0.6;
  const dir = rand() < 0.5 ? 1 : -1;
  const v1 = 6 + rand() * (H - 30);
  const ctrl = [f.p(u1, v1, -10), f.p(u1, v1, OH * 0.5)];
  hole(tubes, f, u1, v1, r, rand);
  const overTop = rand() < 0.35;
  const span = 30 + rand() * 50;
  const u2 = clampU(f, u1 + dir * span);
  const TOP = f.top(u2); // the wall's top where it climbs over
  const ph = rand() * 6.3;
  const mids = 3;
  if (overTop) {
    for (let k = 1; k <= mids; k++) {
      const s = k / (mids + 1);
      ctrl.push(f.p(lerp(u1, u2, s), lerp(v1, TOP - 4, s) + Math.sin(s * 6 + ph) * 5, OH + lift));
    }
    ctrl.push(f.p(u2, TOP + lift - 1.2, -2), f.p(u2 + dir * 6, TOP + lift - 0.6, -T * 0.5), f.p(u2 + dir * 10, TOP + lift, -T - 6), f.p(u2 + dir * 12, TOP - 20, -T - 14));
  } else {
    const v2 = 6 + rand() * (H - 30);
    const bump = (rand() < 0.5 ? 1 : -1) * (8 + rand() * 12);
    for (let k = 1; k <= mids; k++) {
      const s = k / (mids + 1);
      ctrl.push(f.p(lerp(u1, u2, s), lerp(v1, v2, s) + Math.sin(s * Math.PI) * bump + Math.sin(s * 9 + ph) * 3, OH + lift));
    }
    ctrl.push(f.p(u2, v2, OH * 0.5), f.p(u2, v2, -10));
    hole(tubes, f, u2, v2, r, rand);
  }
  const pts = along(ctrl, 3);
  tubes.tube(pts, () => r, vineColor(rand), { radial: 7, outline: 0.28 });
  dressVine(tubes, leaves, pts, f, r, rand, 11);
}

// ------------------------------------------------------------------ all of it

// The beanstalks: where each stands, on high ground outside the walls, and which wall faces its
// roots climb over.
const PLAZA_MIDDLE = { x: 0, z: 90 }; // the stalks lean out over it
const STALKS = [
  { x: -290, z: -150, h: 880, r: 30, runners: [['northL', -285], ['northL', -235], ['trackW', -110]] },
  { x: 305, z: -165, h: 960, r: 32, runners: [['northR', 345], ['trackE', -150], ['trackE', -95]] },
  { x: -490, z: 95, h: 800, r: 28, runners: [['west', 95], ['west', 30], ['west', 150]] },
  { x: 495, z: 115, h: 840, r: 29, runners: [['east', 115], ['east', 60], ['east', 170]] },
  { x: -165, z: 340, h: 760, r: 27, runners: [['south', -165], ['south', -120]] },
  { x: 220, z: 355, h: 920, r: 31, runners: [['south', 220], ['south', 275], ['south', 160]] },
  { x: -450, z: 310, h: 680, r: 24, runners: [['west', 185], ['south', -330]] },
];

// The high ground round a stalk: a square round it, cut back so it never reaches into the
// Starting Place or the track (it may run into the walls, which hide it).
function moundOf({ x, z }) {
  let [x0, x1, z0, z1] = [x - 125, x + 125, z - 125, z + 125];
  if (x < -S) x1 = Math.min(x1, -S);
  else if (x > S) x0 = Math.max(x0, S);
  else if (z > southZ) z0 = Math.max(z0, southZ);
  else {
    if (x < 0) x1 = Math.min(x1, -X); else x0 = Math.max(x0, X);
    if (x0 < S && x1 > -S) z1 = Math.min(z1, lineZ);
  }
  return [x0, x1, z0, z1];
}

// The vines that weave in and out of each wall face: [face, u] where each starts.
const WEAVERS = [
  ['west', 0], ['west', 60], ['west', 125], ['west', 175],
  ['east', 5], ['east', 85], ['east', 145], ['east', 190],
  ['south', -300], ['south', -230], ['south', -60], ['south', 10], ['south', 90], ['south', 310],
  ['northL', -340], ['northL', -160],
  ['northR', 340],
  ['trackW', -60], ['trackW', -280], ['trackE', -260], ['trackE', -40],
];

// stalks: false leaves out the beanstalks, their high ground and every vine over the walls, and
// builds only the sky's clouds.
export function buildBeanstalks(scene, { stalks = true } = {}) {
  const parts = {
    far: new Mesher(), farLeaves: new Mesher(), clouds: new Mesher(), glow: new Mesher(), gold: new Mesher(), sprites: [],
  };
  const sky = new Mesher();
  const near = new Mesher(), nearLeaves = new Mesher();
  const ground = new Voxels();
  const rand = rng(777);

  if (stalks) STALKS.forEach((s, i) => {
    // the high ground it grows from: a grassy block the height of the walls, right up against them
    const y = H;
    const mound = moundOf(s);
    const [x0, x1, z0, z1] = mound;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    ground.box(cx, 0, cz, x1 - x0, y, z1 - z0, '#a85c36');
    ground.box(cx, y, cz, x1 - x0, 4.5, z1 - z0, '#45d63a');
    ground.box(s.x, y + 4.5, s.z, Math.min(150, x1 - x0), 2.5, Math.min(140, z1 - z0), '#5ae24a');
    const spine = buildStalk(parts, { x: s.x, y: y + 4, z: s.z, h: s.h, r: s.r, seed: 100 + i * 37, leanTo: PLAZA_MIDDLE, mound });
    for (const [face, u] of s.runners) {
      const from = spine(0.04).add(V((rand() - 0.5) * s.r, 0, (rand() - 0.5) * s.r));
      runner(near, nearLeaves, face, from, u + (rand() - 0.5) * 12, 2.8 + rand() * 1.6, rand);
    }
  });
  if (stalks) for (const [face, u] of WEAVERS) weaver(near, nearLeaves, face, u + (rand() - 0.5) * 10, rand);

  // The sky's clouds, in the same style as the rings round the beanstalks (fluffy, flat-bottomed,
  // white where the sun hits them, soft blue in their shade) and at the same heights, so the stalks
  // rise up into a sky full of them. They stand still.
  // a ring of them all round the map, out towards the horizon
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.2;
    const d = 700 + rand() * 1000;
    cumulus(sky, V(Math.cos(a) * d, 230 + rand() * 380, -250 + Math.sin(a) * d * 1.2), 28 + rand() * 30, rand);
  }
  // and overhead: scattered over the Starting Place and along the track, at the beanstalks' cloud
  // heights, kept clear of the stalks themselves (their own rings are there)
  const clearOfStalks = (x, z, pad) => STALKS.every((st) => Math.hypot(st.x - x, st.z - z) > pad);
  for (let gx = -1200; gx <= 1200; gx += 300) {
    for (let gz = -2600; gz <= 1300; gz += 300) {
      if (rand() < 0.3) continue;
      const x = gx + (rand() - 0.5) * 220, z = gz + (rand() - 0.5) * 220;
      if (!clearOfStalks(x, z, 190)) continue;
      const size = 34 + rand() * 36;
      cumulus(sky, V(x, 290 + rand() * 260, z), size, rand);
      // now and then a second, smaller one beside it, so they gather in banks
      if (rand() < 0.4) cumulus(sky, V(x + (rand() - 0.5) * size * 5, 280 + rand() * 200, z + (rand() - 0.5) * size * 5), size * 0.6, rand);
    }
  }

  const cloudMat = (sway) => patch(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), { sway, haze: true });
  const skyClouds = new THREE.Mesh(sky.build(), cloudMat(false));
  const meshes = [
    new THREE.Mesh(parts.far.build(), plant(0.62, { sway: true, haze: true })),
    new THREE.Mesh(parts.farLeaves.build(), plant(0.45, { sway: true, haze: true })),
    new THREE.Mesh(parts.clouds.build(), cloudMat(false)), // the rings stand still (the stalks sway inside them)
    // the lit windows (they shine: no shading) and the golden eggs
    new THREE.Mesh(parts.glow.build(), patch(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), { sway: true, haze: true })),
    new THREE.Mesh(parts.gold.build(), patch(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.28, metalness: 0.35, emissive: '#ff9a10', emissiveIntensity: 0.55, fog: false,
    }), { haze: true })),
    skyClouds,
  ];
  const nearMat = plant(0.55, { cut: 16 });
  const nearMeshes = [new THREE.Mesh(near.build(), nearMat), new THREE.Mesh(nearLeaves.build(), nearMat)];
  nearMeshes.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  const groundMesh = ground.mesh({ flat: true, castShadow: false });
  groundMesh.material = flatMaterial();

  for (const m of [...meshes, ...nearMeshes, groundMesh]) {
    m.frustumCulled = true;
    scene.add(m);
  }
  parts.sprites.forEach((sp) => scene.add(sp));

  return {
    // at night the clouds fade away, leaving the sky empty and black
    setNight(k) {
      skyClouds.material.transparent = k > 0;
      skyClouds.material.opacity = 1 - k;
      skyClouds.visible = k < 0.99;
    },
    update(dt, time, viewer = null) {
      TIME.value = time;
      // the window lights and the eggs' glow flicker gently, like lamps, and fade into the mist far away
      const [hn, hf, hm] = HAZE_RANGE.value.toArray();
      parts.sprites.forEach((sp, i) => {
        let fade = 1;
        if (viewer) {
          const d = Math.hypot(sp.position.x - viewer.x, sp.position.y - (viewer.y || 0), sp.position.z - viewer.z);
          fade = 1 - Math.min(hm, Math.max(0, (d - hn) / Math.max(1, hf - hn)));
        }
        sp.material.opacity = fade * sp.userData.base * (0.85 + 0.15 * Math.sin(time * (2.1 + (i % 5) * 0.37) + i * 1.3));
        sp.visible = fade > 0.02;
      });
    },
  };
}
