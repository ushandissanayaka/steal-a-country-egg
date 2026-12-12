// Day and night, on the server's clock so every player has the same time of day:
//  - 5 minutes of day. Its last half minute the sun sets: the sky glows orange and pink round a big
//    low sun, the light turns golden, then red, and the lamps begin to come on.
//  - The last 2 seconds of the day everyone stands still wherever they are. Then night falls: anyone
//    out on the track is taken back to the Starting Place (Game / EggHunt.nightfall), and a big
//    see-through wall rises across the opening to the track, counting down the 10 seconds of night.
//  - Night: a black, empty sky, faint moonlight, the lamps, lanterns and torches lit (NightLights).
//  - At the end of the night the wall flies up into the sky and the sun rises: a pink and gold dawn
//    over the far end of the track that brightens into the day.

import * as THREE from 'three';
import { WORLD } from '../../shared/gameData.js';
import { sound } from './Sound.js';

export const DAY_SECS = 300;
export const NIGHT_SECS = 10;
export const FREEZE_SECS = 2; // everyone stands still for the last seconds of the day
const CYCLE = DAY_SECS + NIGHT_SECS;
const SUNSET = 32;   // the sun starts setting this many seconds before night
const DAWN = 10;     // seconds the sunrise takes after the night
const RISE = 1.3;    // seconds the wall takes to come up out of the ground
const FLY = 2.2;     // seconds it takes to fly away after the night
const H = 60;        // the wall's height
const W = WORLD.openingHalf * 2;

const look = (sky, ground, hemi, sun, sunI, fog) => ({ sky: new THREE.Color(sky), ground: new THREE.Color(ground), hemi, sun: new THREE.Color(sun), sunI, fog: new THREE.Color(fog) });
const LOOK = {
  day: look('#f2f8ff', '#b8e89a', 1.9, '#fff6e0', 1.5, '#cfe9ff'),
  dusk: look('#ffb48a', '#6a4a3a', 1.15, '#ff8040', 1.25, '#e8906a'),   // sunset: golden-orange light
  ember: look('#c85a6a', '#3a2438', 0.8, '#ff4a2a', 0.6, '#6a2a3a'),    // the last red glow before dark
  night: look('#5a6aa8', '#141a30', 0.6, '#8aa0ff', 0.28, '#020308'),
  dawn: look('#ffc4b4', '#7a6a5a', 1.25, '#ffb07a', 1.0, '#f4b8a4'),    // sunrise: pink and gold
};

const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.pow(1 - k, 3));
const smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const mixLook = (a, b, k, out) => {
  out.sky.lerpColors(a.sky, b.sky, k); out.ground.lerpColors(a.ground, b.ground, k); out.sun.lerpColors(a.sun, b.sun, k); out.fog.lerpColors(a.fog, b.fog, k);
  out.hemi = a.hemi + (b.hemi - a.hemi) * k; out.sunI = a.sunI + (b.sunI - a.sunI) * k;
  return out;
};

export class DayNight {
  constructor({ scene, sky, sun, hemi, physics }) {
    Object.assign(this, { scene, sky, sun, hemi, physics });
    this.offset = 0;  // ms between the server's clock and ours
    this.bias = 0;    // ms, for testing (?dn=)
    this.cur = look('#fff', '#fff', 1, '#fff', 1, '#fff');
    this.sunDir = new THREE.Vector3();
    this.block = null;
    this.shown = '';
    this.buildWall();
    this.applyLight();
  }

  // the server's time (ms), sent every couple of seconds
  setServerNow(ms) { this.offset = ms - Date.now(); }

  // testing: make the current time of day have `left` seconds to go (night when night is true)
  devShift(left, night = false) {
    const t = this.seconds() % CYCLE;
    const want = night ? CYCLE - left : DAY_SECS - left;
    this.bias += (want - t) * 1000;
  }

  seconds() { return (Date.now() + this.offset + this.bias) / 1000; }
  cycleT() { return ((this.seconds() % CYCLE) + CYCLE) % CYCLE; }

  // is it night, how many seconds are left of it, how long ago it began, and whether everyone is
  // standing still (the last seconds of the day)
  phase() {
    const t = this.cycleT();
    const night = t >= DAY_SECS;
    const len = night ? NIGHT_SECS : DAY_SECS;
    const into = night ? t - DAY_SECS : t;
    const left = len - into;
    return { night, left, into, t, freeze: !night && left <= FREEZE_SECS };
  }

  // ---------------------------------------------------------------- the wall

  buildWall() {
    const g = new THREE.Group();
    g.position.set(0, -H - 4, WORLD.lineZ);
    g.visible = false;
    // the see-through glass
    this.glassMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dff0ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.38, depthWrite: false, roughness: 0.2 });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(W, H, 2.4), this.glassMat);
    glass.position.y = H / 2;
    glass.renderOrder = 2;
    g.add(glass);
    // a bright white frame round it (nothing across the middle)
    this.frameMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
    const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3.2), this.frameMat); m.position.set(x, y, 0); g.add(m); };
    bar(W + 4, 3, 0, H + 1.5);
    bar(W + 4, 2, 0, 1);
    bar(3, H + 2, -W / 2 - 0.5, H / 2);
    bar(3, H + 2, W / 2 + 0.5, H / 2);
    // the sign on both faces: the coming time's icon and the countdown
    this.cv = document.createElement('canvas');
    this.cv.width = 512; this.cv.height = 256;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.signMat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false });
    for (const side of [1, -1]) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.22, W * 0.11), this.signMat);
      s.position.set(0, H * 0.55, side * 1.8);
      if (side < 0) s.rotation.y = Math.PI;
      s.renderOrder = 3;
      g.add(s);
    }
    // a soft glow along its foot where it comes out of the ground
    this.dustMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    const dust = new THREE.Mesh(new THREE.BoxGeometry(W + 10, 2.5, 8), this.dustMat);
    dust.position.set(0, 1.25, WORLD.lineZ);
    this.dust = dust;
    this.scene.add(dust);
    this.wall = g;
    this.scene.add(g);
  }

  // the sign: a small card with the moon and the seconds left (0: a little sun as it flies away)
  drawSign(nextNight, n) {
    const key = `${n}`;
    if (key === this.shown) return;
    this.shown = key;
    const c = this.cv.getContext('2d');
    c.clearRect(0, 0, 512, 256);
    c.fillStyle = 'rgba(16,20,56,0.82)';
    c.beginPath(); c.roundRect(8, 8, 496, 240, 70); c.fill();
    c.lineWidth = 10; c.strokeStyle = '#ffffff'; c.stroke();
    const ix = n === 0 ? 256 : 150, iy = 128;
    if (n === 0) {
      c.save(); c.translate(ix, iy);
      c.fillStyle = '#fff07a';
      for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(-12, 56); c.lineTo(0, 90); c.lineTo(12, 56); c.fill(); }
      c.shadowColor = '#ffe14a'; c.shadowBlur = 30;
      c.fillStyle = '#ffd21a'; c.beginPath(); c.arc(0, 0, 50, 0, Math.PI * 2); c.fill();
      c.restore();
      this.tex.needsUpdate = true;
      return;
    }
    // the moon
    c.fillStyle = '#fff4c2';
    c.shadowColor = '#fff4c2'; c.shadowBlur = 36;
    c.beginPath(); c.arc(ix, iy, 76, 0, Math.PI * 2); c.fill();
    c.shadowBlur = 0;
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.arc(ix + 40, iy - 26, 66, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#ffffff';
    for (const [x, y, sz] of [[ix + 66, iy - 66, 9], [ix + 86, iy + 28, 6]]) star(c, x, y, sz);
    // the countdown
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 180px Fredoka, sans-serif';
    c.lineWidth = 18; c.strokeStyle = '#16131f';
    c.strokeText(String(n), 370, 140);
    c.fillStyle = n <= 3 ? '#ff5a4a' : '#9ad8ff';
    c.fillText(String(n), 370, 140);
    this.tex.needsUpdate = true;
  }

  updateWall(p) {
    const g = this.wall;
    let y = null, alpha = 1, closed = false;
    const standing = p.night || p.left <= FREEZE_SECS; // up from the freeze to the end of the night
    if (standing) {
      // rising out of the ground as everyone stops, then standing through the night
      const since = p.night ? p.into + FREEZE_SECS : FREEZE_SECS - p.left;
      const k = ease(since / RISE);
      y = -H - 4 + (H + 4) * k;
      closed = k > 0.55;
      // the sign: the sunrise counting down (during the freeze: "NIGHT IN 2, 1")
      if (p.night) this.drawSign(false, Math.max(1, Math.ceil(p.left)));
      else this.drawSign(true, Math.max(1, Math.ceil(p.left)));
      this.dustMat.opacity = k < 1 ? 0.55 * Math.sin(k * Math.PI) : 0;
      const n = Math.ceil(p.left) + (p.night ? 0 : 100);
      if (n !== this.lastTick) { this.lastTick = n; sound.countTick?.(p.night && p.left <= 3); }
    } else if (p.into < FLY) {
      // the night is over: up and away into the sunrise, fading out
      const k = p.into / FLY;
      y = ease(k) * 150;
      alpha = 1 - ease(k);
      this.drawSign(false, 0);
      this.dustMat.opacity = 0;
      if (this.lastTick !== 0) { this.lastTick = 0; sound.whoosh?.(); }
    } else this.lastTick = null;
    g.visible = y !== null;
    if (g.visible) {
      g.position.y = y;
      this.glassMat.opacity = 0.38 * alpha;
      this.frameMat.opacity = 0.9 * alpha;
      this.signMat.opacity = alpha;
    }
    this.dust.visible = this.dustMat.opacity > 0.01;
    // it blocks the opening while it stands
    if (closed && !this.block) this.block = this.physics.addBox(-WORLD.openingHalf, WORLD.openingHalf, WORLD.lineZ - 1.6, WORLD.lineZ + 1.6);
    else if (!closed && this.block) { this.physics.remove([this.block]); this.block = null; }
  }

  // ---------------------------------------------------------------- the light and the sky

  // How the world looks at a moment of the cycle: day, the sunset (dusk then a red ember glow), the
  // night, then the dawn brightening into day. Also how much of a sunset / sunrise the sky shows, where
  // the sun is, how dark it is and how far the lamps are lit.
  lookAt(t) {
    const L = LOOK, c = this.cur;
    let glow = 0, night = 0, lamps = 0, sunY = 0.2, west = true;
    const s0 = DAY_SECS - SUNSET, s1 = DAY_SECS - 8, s2 = DAY_SECS + 1;
    if (t < DAWN) {
      // sunrise: from the night through pink and gold into the day, the sun climbing out of the horizon
      const a = smooth(t / 3), b = smooth((t - 3) / (DAWN - 3));
      if (t < 3) mixLook(L.night, L.dawn, a, c); else mixLook(L.dawn, L.day, b, c);
      night = 1 - a;
      glow = t < 3 ? a : 1 - b;
      lamps = 1 - smooth(t / 5);
      sunY = -0.05 + 0.2 * smooth(t / DAWN);
      west = false;
    } else if (t < s0) mixLook(L.day, L.day, 0, c);
    else if (t < s1) {
      // the sun going down: golden, then orange
      const k = smooth((t - s0) / (s1 - s0));
      mixLook(L.day, L.dusk, k, c);
      glow = k; lamps = smooth((t - s0 - 12) / 12) * 0.6; sunY = 0.16 - 0.14 * k;
    } else if (t < DAY_SECS - 2) {
      // the last of it: a deep red glow
      const k = smooth((t - s1) / 6);
      mixLook(L.dusk, L.ember, k, c);
      glow = 1; lamps = 0.6 + 0.3 * k; sunY = 0.02 - 0.05 * k;
    } else if (t < s2) {
      const k = smooth((t - (DAY_SECS - 2)) / 3);
      mixLook(L.ember, L.night, k, c);
      glow = 1 - k; night = k; lamps = 0.9 + 0.1 * k; sunY = -0.03 - 0.05 * k;
    } else { mixLook(L.night, L.night, 0, c); night = 1; lamps = 1; glow = 0; }
    // the sun sets ahead and to the left of the track, and rises ahead and to the right
    this.sunDir.set(west ? -0.55 : 0.55, sunY, -0.83).normalize();
    return { glow, night, lamps };
  }

  applyLight() {
    const { glow, night, lamps } = this.lookAt(this.cycleT());
    const c = this.cur;
    this.hemi.color.copy(c.sky);
    this.hemi.groundColor.copy(c.ground);
    this.hemi.intensity = c.hemi;
    this.sun.color.copy(c.sun);
    this.sun.intensity = c.sunI;
    if (this.scene.fog) this.scene.fog.color.copy(c.fog);
    this.sky.setNight?.(night);
    this.sky.setSunset?.(glow, this.sunDir);
    this.night = night;
    this.onNight?.(lamps, night);
  }

  update() {
    const p = this.phase();
    this.applyLight();
    this.updateWall(p);
    return p;
  }
}


function star(c, x, y, s) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = i % 2 ? s * 0.4 : s * 1.6;
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.fill();
}
