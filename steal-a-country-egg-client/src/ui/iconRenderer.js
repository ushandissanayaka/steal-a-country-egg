// The one small offscreen renderer every UI icon is drawn with (icons3d, petIcons, gearIcons).
// Browsers allow only a few WebGL contexts at a time and drop the oldest when there are too many (or
// when the GPU resets); a dropped context draws nothing, and the icons came out as empty pictures.
// So: one shared context, made again whenever the browser drops it, and every picture checked
// before it is kept - an empty one returns null and is simply drawn again next time it is asked for.

import * as THREE from 'three';
import { uiStore } from './store.js';


let renderer = null;
let lost = false;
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
  // empty (the context was dropped, or it failed to draw): don't keep it
  const px = new Uint8Array(size * size * 4);
  gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let seen = 0;
  for (let i = 3; i < px.length; i += 4 * 7) if (px[i] > 8 && ++seen > 20) break;
  if (seen <= 20) { retrySoon(); return null; }
  return r.domElement.toDataURL('image/png');
}
