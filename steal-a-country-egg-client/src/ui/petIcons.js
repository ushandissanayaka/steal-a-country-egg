// Thumbnails of the pets for the UI: each pet's 3D model rendered once into a small picture, from the
// front and a little to the side, the way the reference game's Index and Pets panel show them.

import * as THREE from 'three';
import { renderIcon, scheduleIcon } from './iconRenderer.js';
import { buildPet, PET_BY_NAME } from '../game/entities/Pets.js';

const SIZE = 160;
const cache = new Map();
let scene = null, camera = null; // drawn with the shared icon renderer (iconRenderer.js)

function setup() {
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8aa0', 2.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
}

// straight from the cache, or '' for a moment while it is drawn (queued: never freezes the game)
export function petIcon(name) {
  if (cache.has(name)) return cache.get(name);
  if (!PET_BY_NAME[name]) return '';
  scheduleIcon('pet:' + name, () => drawPet(name));
  return '';
}

export function preloadPetIcon(name) {
  if (!cache.has(name) && PET_BY_NAME[name]) scheduleIcon('pet:' + name, () => drawPet(name), false);
}

function drawPet(name) {
  if (cache.has(name)) return;
  const pet = PET_BY_NAME[name];
  if (!scene) setup();
  const g = buildPet(pet);
  g.rotation.y = 0.6;
  scene.add(g);
  const bounds = new THREE.Box3().setFromObject(g);
  const c = bounds.getCenter(new THREE.Vector3()), s = bounds.getSize(new THREE.Vector3());
  const r = Math.max(s.x, s.y, s.z) * 0.62;
  camera.position.set(c.x + r * 0.6, c.y + r * 0.9, c.z + r * 3.1);
  camera.lookAt(c);
  const url = renderIcon(scene, camera, SIZE);
  scene.remove(g);
  if (url) cache.set(name, url); // nothing came out: drawn again when asked
}
