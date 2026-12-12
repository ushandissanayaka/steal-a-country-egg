// The one small offscreen renderer every UI icon is drawn with (icons3d, petIcons, gearIcons).
// Browsers allow only a few WebGL contexts at a time and drop the oldest when there are too many (or
// when the GPU resets); a dropped context draws nothing, and the icons came out as empty pictures.
// So: one shared context, made again whenever the browser drops it, and every picture checked
// before it is kept - an empty one returns null and is simply drawn again next time it is asked for.

import * as THREE from 'three';
import { uiStore } from './store.js';


let renderer = null;
let lost = false;
let checked = false; // the first picture from a new context is checked for being empty
let retryT = 0;
// a picture failed: the UI draws again a moment later (and so asks for it again)
function retrySoon() {
  if (retryT) return;
  retryT = setTimeout(() => { retryT = 0; uiStore.set({ iconsTick: Date.now() }); }, 800);
}

function get() {
  if (renderer && !lost && !renderer.getContext().isContextLost()) return renderer;
  try { renderer?.dispose(); renderer?.forceContextLoss?.(); } catch {}
  renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch (err) {
    console.warn('[icons] no WebGL for the icons right now', err?.message || err);
    return null;
  }
  lost = false;
  checked = false;
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }, false);
  return renderer;
}

// Draws scene through camera at size x size; the picture as a data URL, or null if nothing came out.
export function renderIcon(scene, camera, size) {
  const r = get();
  if (!r) { retrySoon(); return null; }
  if (r.domElement.width !== size || r.domElement.height !== size) r.setSize(size, size, false);
  r.setClearColor(0x000000, 0);
  r.clear();
  r.render(scene, camera);
  const gl = r.getContext();
  if (gl.isContextLost()) { lost = true; retrySoon(); return null; }
  // the first picture of a new context: empty (dropped, or it can't draw)? don't keep it. Reading the
  // pixels back stalls the GPU, so only this first one is checked, not every icon.
  if (!checked) {
    const px = new Uint8Array(size * size * 4);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let seen = 0;
    for (let i = 3; i < px.length; i += 4 * 7) if (px[i] > 8 && ++seen > 20) break;
    if (seen <= 20) { retrySoon(); return null; }
    checked = true;
  }
  return r.domElement.toDataURL('image/png');
}

// ------------------------------------------------------------------ drawing without freezing
// Drawing one icon takes 10-30 ms (building its model, rendering, reading it back). Drawn straight
// away inside a React render, a panel full of them froze the game for seconds when it opened. So icons
// are never drawn on the spot: an icon not drawn yet is queued and its <img> stays empty for a moment;
// a few are drawn each frame within a small time budget, then the UI is told to show them. And in the
// game's spare moments (requestIdleCallback) every icon is drawn ahead of time, so most panels open
// with all their pictures already there.
const urgent = new Map();  // key -> draw(): asked for by the UI right now
const spare = new Map();   // key -> draw(): drawn ahead of time, when there is nothing else to do
const BUDGET = 8;          // ms of icon drawing per frame while the UI waits for some
let ticking = false, idling = false, notifyT = 0;

function notify() {
  if (notifyT) return;
  notifyT = setTimeout(() => { notifyT = 0; uiStore.set({ iconsTick: Date.now() }); }, 90);
}

function runOne(map) {
  const [key, draw] = map.entries().next().value;
  map.delete(key);
  spare.delete(key);
  try { draw(); } catch (err) { console.warn('[icons]', key, err?.message || err); }
}

function tick() {
  ticking = false;
  if (!urgent.size) return;
  const t0 = performance.now();
  do runOne(urgent); while (urgent.size && performance.now() - t0 < BUDGET);
  notify();
  if (urgent.size) { ticking = true; requestAnimationFrame(tick); }
}

const idle = typeof requestIdleCallback === 'function' ? requestIdleCallback : (fn) => setTimeout(() => fn({ timeRemaining: () => 12, didTimeout: false }), 120);
function idleTick(deadline) {
  idling = false;
  if (!spare.size) return;
  if (!urgent.size && deadline.timeRemaining() > 10) { runOne(spare); notify(); }
  idling = true;
  idle(idleTick, { timeout: 1500 });
}

// key: unique per icon; draw(): draws it and keeps it in its module's cache. now: the UI is waiting.
export function scheduleIcon(key, draw, now = true) {
  if (now) {
    urgent.set(key, draw);
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  } else if (!urgent.has(key)) {
    spare.set(key, draw);
    if (!idling) { idling = true; idle(idleTick, { timeout: 1500 }); }
  }
}
