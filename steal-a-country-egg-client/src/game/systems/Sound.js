// All the game's sound, made in the browser with the Web Audio API (no sound files to download, so
// it starts instantly on any connection):
//   music   a fast, bouncy background tune (about 150 BPM) that loops: drums, a bass line, chords and
//           a bright lead melody over four chords
//   hit     an egg cracking open: a heavy thump with a crack
//   click   every UI button: a water-drop "bloop"
//   coins   upgrades: a shower of coins being collected
//   roar    the guardian's deep growling roar when you steal its egg's pet and it comes after you
// It follows Bloxity's master volume (the speaker button on the profile card) and music volume.
// Browsers only allow sound after the player touches the page, so it starts on the first tap / key.

import { bloxity } from '../../bloxity/bloxity.js';

const BPM = 150;
const STEP = 60 / BPM / 4;        // one 16th note
const BAR = STEP * 16;

// note number -> frequency (69 = A4)
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

// The tune: four bars over I-V-vi-IV in C (C, G, Am, F). Each bar: its chord, a bass pattern and a
// lead melody (16 steps; null = rest, a number = note held one step, [n, len] = held longer).
const CHORDS = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
const BASS_ROOT = [36, 43, 45, 41];
const BASS_PATTERN = [0, null, 12, 0, null, 0, 12, null, 0, null, 12, 0, 7, null, 12, null];
const LEAD = [
  [[72, 2], null, 76, 79, [84, 2], null, 79, 76, 74, 76, [79, 2], null, 76, 74, 72],
  [[74, 2], null, 79, 83, [86, 2], null, 83, 79, 81, 79, [74, 2], null, 71, 74, 79],
  [[76, 2], null, 81, 84, [88, 2], null, 84, 81, 79, 81, [84, 2], null, 81, 79, 76],
  [[77, 2], null, 81, 84, 86, 84, 81, 77, [79, 3], null, null, 81, [83, 3], null, null],
];
const LEAD_B = [ // every other time round, a busier answer
  [84, 83, 84, 79, 76, 79, 84, 86, [88, 2], null, 86, 84, [79, 2], null, 76, 79],
  [86, 84, 83, 79, 74, 79, 83, 86, [86, 2], null, 83, 79, [81, 2], null, 79, 81],
  [88, 86, 84, 81, 76, 81, 84, 88, [88, 2], null, 86, 84, [81, 2], null, 84, 86],
  [89, 88, 86, 84, 81, 84, 86, 89, [91, 4], null, null, null, [86, 2], null, 83, 79],
];

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.nextBar = 0;
    this.barNo = 0;
    this.lastRoar = 0;
  }

  // Create the audio graph on the first touch / click / key (browsers block sound before that).
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();               // keeps loud moments from clipping
    comp.threshold.value = -12; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    // a short noise buffer for drums, cracks and splashes
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    bloxity.onSettings?.(() => this.applyVolume());
    this.applyVolume();
    this.startMusic();
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }

  applyVolume() {
    if (!this.ctx) return;
    const s = bloxity.settings || {};
    const master = Math.max(0, Math.min(1, Number(s.master_volume ?? 80) / 100));
    const music = Math.max(0, Math.min(1, Number(s.music_volume ?? 80) / 100));
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(music * 0.38, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(0.9, t, 0.05);
  }

  // ---------------------------------------------------------------- music

  startMusic() {
    if (this.started) return;
    this.started = true;
    this.nextBar = this.ctx.currentTime + 0.15;
    // schedule a little ahead, a bar at a time
    const tick = () => {
      if (!this.ctx) return;
      while (this.nextBar < this.ctx.currentTime + 0.6) {
        this.scheduleBar(this.nextBar, this.barNo);
        this.nextBar += BAR;
        this.barNo++;
      }
    };
    tick();
    this.timer = setInterval(tick, 120);
  }

  scheduleBar(t0, n) {
    const i = n % 4;
    const section = Math.floor(n / 4) % 4;      // 0: intro-ish, 1-3: full; every other round the busier lead
    const lead = section % 2 ? LEAD_B[i] : LEAD[i];
    for (let s = 0; s < 16; s++) {
      const t = t0 + s * STEP;
      // drums: four-on-the-floor kick, snare on 2 and 4, 16th hats, an open hat on the off-beats
      if (s % 4 === 0) this.kick(t);
      if (s === 4 || s === 12) this.snare(t);
      if (section > 0 || s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.09 : 0.045, s % 4 === 2 ? 0.08 : 0.03);
      // bass
      const b = BASS_PATTERN[s];
      if (b !== null) this.tone(this.musicBus, 'square', hz(BASS_ROOT[i] + b), t, STEP * 0.9, 0.16, { cutoff: 900 });
      // chords: short bright stabs on the off-beats
      if (s % 4 === 2) for (const c of CHORDS[i]) this.tone(this.musicBus, 'sawtooth', hz(c), t, STEP * 0.8, 0.035, { cutoff: 2600 });
      // lead (from the second time round)
      const L = lead[s];
      if (L !== null && L !== undefined && n >= 2) {
        const [note, len] = Array.isArray(L) ? L : [L, 1];
        this.tone(this.musicBus, 'square', hz(note), t, STEP * len * 0.92, 0.07, { cutoff: 3800, vibrato: len > 1 });
        this.tone(this.musicBus, 'triangle', hz(note + 12), t, STEP * len * 0.9, 0.035);
      }
    }
    // a crash and a little riser at the start of each round of four bars
    if (i === 0 && n > 0) this.crash(t0);
  }

  tone(bus, type, freq, t, dur, vol, { cutoff = 0, vibrato = false } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    let node = o;
    if (vibrato) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 6; lg.gain.value = freq * 0.012;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t + 0.08); lfo.stop(t + dur + 0.05);
    }
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; node.connect(f); node = f; }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(vol * 0.6, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g).connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noiseHit(bus, t, dur, vol, { type = 'highpass', freq = 7000, q = 0.7 } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  kick(t) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.musicBus);
    o.start(t); o.stop(t + 0.24);
  }
  snare(t) {
    this.noiseHit(this.musicBus, t, 0.16, 0.32, { type: 'bandpass', freq: 2200, q: 0.6 });
    this.tone(this.musicBus, 'triangle', 190, t, 0.1, 0.2);
  }
  hat(t, dur, vol) { this.noiseHit(this.musicBus, t, dur, vol, { type: 'highpass', freq: 8000 }); }
  crash(t) { this.noiseHit(this.musicBus, t, 1.2, 0.12, { type: 'highpass', freq: 5000 }); }

  // ---------------------------------------------------------------- sound effects

  now() { return this.ctx ? this.ctx.currentTime : 0; }

  // an egg cracking open: a deep thud, a woody knock and a sharp crack of shell
  hit(strength = 1) {
    if (!this.ctx) return;
    const t = this.now(), ctx = this.ctx, bus = this.sfxBus;
    const pitch = 0.9 + Math.random() * 0.2;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    g.gain.setValueAtTime(0.9 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + 0.32);
    this.tone(bus, 'square', 320 * pitch, t, 0.07, 0.22, { cutoff: 1400 });          // the knock
    this.noiseHit(bus, t, 0.09, 0.55 * strength, { type: 'bandpass', freq: 3200, q: 1.2 }); // the crack
    this.noiseHit(bus, t + 0.02, 0.05, 0.3, { type: 'highpass', freq: 6000 });
  }

  // an egg bursting open: a bigger crack and a sparkle
  smash() {
    if (!this.ctx) return;
    const t = this.now();
    this.hit(1.3);
    this.noiseHit(this.sfxBus, t + 0.03, 0.4, 0.5, { type: 'bandpass', freq: 1800, q: 0.5 });
    [84, 88, 91, 96].forEach((n, i) => this.tone(this.sfxBus, 'triangle', hz(n), t + 0.08 + i * 0.05, 0.25, 0.12));
  }

  // a button: a water drop falling into water ("bloop"), a little different every time
  click() {
    if (!this.ctx) return;
    const t = this.now(), ctx = this.ctx;
    const base = 520 + Math.random() * 140;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 2.6, t + 0.07);   // the rising "bloop" of a drop
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(g).connect(this.sfxBus);
    o.start(t); o.stop(t + 0.15);
    // a tiny splash ring after it
    const o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(base * 1.9, t + 0.05);
    o2.frequency.exponentialRampToValueAtTime(base * 3.2, t + 0.11);
    g2.gain.setValueAtTime(0.0001, t + 0.05);
    g2.gain.exponentialRampToValueAtTime(0.14, t + 0.06);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o2.connect(g2).connect(this.sfxBus);
    o2.start(t + 0.05); o2.stop(t + 0.18);
  }

  // the day/night countdown: a clock tick each second, a brighter beep for the last three
  countTick(big = false) {
    if (!this.ctx) return;
    const t = this.now();
    this.tone(this.sfxBus, 'square', big ? hz(84) : hz(76), t, big ? 0.16 : 0.06, big ? 0.12 : 0.07, { cutoff: 3000 });
    this.noiseHit(this.sfxBus, t, 0.03, 0.12, { type: 'highpass', freq: 6000 });
  }

  // the day/night wall flying away: a rising whoosh and a bright chord
  whoosh() {
    if (!this.ctx) return;
    const t = this.now();
    this.noiseHit(this.sfxBus, t, 0.9, 0.35, { type: 'bandpass', freq: 900, q: 0.6 });
    [72, 76, 79, 84].forEach((n, i) => this.tone(this.sfxBus, 'triangle', hz(n), t + 0.05 + i * 0.06, 0.6, 0.08));
  }

  // an upgrade: a cascade of coins being collected (bright two-note "ka-ching"s rising)
  coins(count = 7) {
    if (!this.ctx) return;
    const t = this.now();
    for (let i = 0; i < count; i++) {
      const at = t + i * 0.065 + Math.random() * 0.02;
      const n = 83 + (i % 4) * 2 + Math.floor(i / 4) * 5;
      this.tone(this.sfxBus, 'square', hz(n), at, 0.06, 0.09, { cutoff: 5000 });
      this.tone(this.sfxBus, 'square', hz(n + 5), at + 0.05, 0.22, 0.09, { cutoff: 5000 });
      this.tone(this.sfxBus, 'sine', hz(n + 17), at + 0.05, 0.3, 0.05);
    }
    this.tone(this.sfxBus, 'triangle', hz(96), t + count * 0.065 + 0.05, 0.5, 0.12);   // the final shine
  }

  // the guardian's roar: a deep, rough, wobbling growl that swells and dies away (behind you)
  roar(big = 1) {
    if (!this.ctx) return;
    const t = this.now(), ctx = this.ctx;
    if (t - this.lastRoar < 2.5) return;
    this.lastRoar = t;
    const dur = 1.6 + big * 0.4;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(1.0, t + 0.18);
    out.gain.setValueAtTime(1.0, t + dur * 0.55);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // it sounds from behind: a little panned and muffled
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1300, t + 0.25); lp.frequency.linearRampToValueAtTime(500, t + dur);
    if (pan) { pan.pan.value = (Math.random() < 0.5 ? -1 : 1) * 0.25; out.connect(lp).connect(pan).connect(this.sfxBus); } else out.connect(lp).connect(this.sfxBus);
    // the voice: detuned saws gliding down, with a fast rough wobble
    const wob = ctx.createOscillator(), wg = ctx.createGain();
    wob.frequency.value = 26; wg.gain.value = 18;
    wob.connect(wg);
    for (const [f, v] of [[92, 0.3], [95, 0.25], [61, 0.3], [138, 0.12]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 1.25, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.3);
      o.frequency.linearRampToValueAtTime(f * 0.72, t + dur);
      wg.connect(o.frequency);
      g.gain.value = v;
      o.connect(g).connect(out);
      o.start(t); o.stop(t + dur + 0.05);
    }
    wob.start(t); wob.stop(t + dur + 0.05);
    // breath and rasp
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8;
    const ng = ctx.createGain(); ng.gain.value = 0.7;
    src.connect(bp).connect(ng).connect(out);
    src.start(t); src.stop(t + dur + 0.05);
    // a ground-shaking rumble under it
    const sub = ctx.createOscillator(), sg = ctx.createGain();
    sub.type = 'sine'; sub.frequency.setValueAtTime(48, t); sub.frequency.linearRampToValueAtTime(34, t + dur);
    sg.gain.value = 0.5;
    sub.connect(sg).connect(out);
    sub.start(t); sub.stop(t + dur + 0.05);
  }
}

export const sound = new SoundSystem();

// Start on the first touch / click / key, and give every button its water-drop click.
export function startSound() {
  const unlock = () => sound.unlock();
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  window.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (b && !b.disabled) sound.click();
  }, { capture: true });
}
