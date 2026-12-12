// Pictures for the Aura Shop cards: each aura's 3D model rendered once into an image, with a soft
// light from the front.

import * as THREE from 'three';
import { buildAuraFigure } from '../game/entities/Aura.js';

const SIZE = 320;
const cache = new Map();
let renderer = null, scene = null, camera = null;

function setup() {
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#7a7a9a', 2.4));
  const sun = new THREE.DirectionalLight('#ffffff', 2.0);
  sun.position.set(4, 6, 8);
  scene.add(sun);
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
}

function render(key, object, { tilt = 0 } = {}) {
  if (cache.has(key)) return cache.get(key);
  if (!renderer) setup();
  const holder = new THREE.Group();
  holder.add(object);
  holder.rotation.z = tilt;
  scene.add(holder);
  holder.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(holder);
  const c = bounds.getCenter(new THREE.Vector3()), s = bounds.getSize(new THREE.Vector3());
  const r = Math.max(s.x, s.y) * 0.62;
  camera.position.set(c.x + r * 0.35, c.y + r * 0.35, c.z + r * 3.6);
  camera.lookAt(c);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(holder);
  holder.traverse((o) => { o.geometry?.dispose(); });
  cache.set(key, url);
  return url;
}

export function auraIcon(aura) {
  const g = buildAuraFigure(aura.colors);
  g.rotation.y = 0.35;
  return render(`a:${aura.id}`, g);
}
