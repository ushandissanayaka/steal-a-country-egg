// All the game's sound, made in the browser with the Web Audio API (no sound files to download, so
// it starts instantly on any connection):
//   music   two tracks that cross-fade into each other:
//             calm   a jolly Christmas tune ("Jingle Bells", a public-domain carol) at a lively 172 BPM:
//                    sleigh bells, a glockenspiel melody, an oom-pah bass, brushes, and a sparkling
//                    counter-melody the second time round the chorus
//             chase  while a protector is after you: faster (184 BPM), in a minor key, with pumping
//                    bass, racing strings, toms and fast sleigh bells
//   click   every UI button: a little bell "ding" (a different note each time)
//   coins   upgrades and rewards: a shower of coins being collected
//   speak   the protectors shouting ("STOP, THIEF!") with a deep voice
// It follows Bloxity's master volume (the speaker button on the profile card) and music volume.
// Browsers only allow sound after the player touches the page, so it starts on the first tap / key.

import { bloxity } from '../../bloxity/bloxity.js';

// note number -> frequency (69 = A4)
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

// ---------------------------------------------------------------- the Christmas tune (calm)
// One bar = 8 eighth notes. A melody bar is "note:length" tokens (lengths in eighths, adding up to 8).
const CALM_BPM = 172;
const bar = (s) => s.trim().split(/\s+/).map((t) => t.split(':').map(Number));
const VERSE = [
  '67:2 76:2 74:2 72:2', '67:6 67:1 67:1', '67:2 76:2 74:2 72:2', '69:8',
  '69:2 77:2 76:2 74:2', '71:8', '79:2 79:2 77:2 74:2', '76:8',
  '67:2 76:2 74:2 72:2', '67:6 67:1 67:1', '67:2 76:2 74:2 72:2', '69:6 69:2',
  '69:2 77:2 76:2 74:2', '79:2 79:2 79:2 79:2', '81:2 79:2 77:2 74:2', '72:4 79:4',
].map(bar);
const VERSE_CHORDS = ['C', 'C', 'C', 'F', 'F', 'G', 'G7', 'C', 'C', 'C', 'C', 'F', 'F', 'G', 'G7', 'C'];
const CHORUS = [
  '76:2 76:2 76:4', '76:2 76:2 76:4', '76:2 79:2 72:3 74:1', '76:8',
  '77:2 77:2 77:3 77:1', '77:2 76:2 76:2 76:1 76:1', '76:2 74:2 74:2 76:2', '74:4 79:4',
  '76:2 76:2 76:4', '76:2 76:2 76:4', '76:2 79:2 72:3 74:1', '76:8',
  '77:2 77:2 77:2 77:2', '77:2 76:2 76:2 76:1 76:1', '79:2 79:2 77:2 74:2', '72:8',
].map(bar);
const CHORUS_CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G7', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'];
const CHORD = {
  C: { notes: [60, 64, 67], root: 36 }, F: { notes: [60, 65, 69], root: 41 }, G: { notes: [59, 62, 67], root: 43 },
  G7: { notes: [59, 62, 65], root: 43 }, D7: { notes: [60, 62, 66], root: 38 },
  Am: { notes: [57, 60, 64], root: 45 }, E: { notes: [56, 59, 64], root: 40 },
};
// the song: two bars of sleigh bells, then verse, chorus, chorus (with the sparkle) and round again
const INTRO = 2;
const SONG = [
  ...VERSE.map((m, i) => ({ m, c: VERSE_CHORDS[i], part: 'verse' })),
  ...CHORUS.map((m, i) => ({ m, c: CHORUS_CHORDS[i], part: 'chorus' })),
  ...CHORUS.map((m, i) => ({ m, c: CHORUS_CHORDS[i], part: 'chorus2' })),
];

// ---------------------------------------------------------------- the chase track
// One bar = 16 sixteenth notes, four bars round Am - F - G - E.
const CHASE_BPM = 184;
const CHASE_CHORDS = ['Am', 'F', 'G', 'E'];
const CHASE_LEAD = [
  '76:2 81:2 84:2 83:2 81:4 76:4', '77:2 81:2 84:2 86:2 84:4 81:4',
  '79:2 83:2 86:2 84:2 83:4 79:4', '80:2 83:2 86:2 88:4 86:2 83:2 80:2',
].map(bar);
const CHASE_LEAD_B = [
  '88:3 86:1 84:2 83:2 84:2 81:2 76:4', '89:3 88:1 86:2 84:2 81:2 77:2 81:4',
  '91:3 89:1 88:2 86:2 83:2 79:2 83:4', '88:2 87:2 88:2 83:2 80:4 76:4',
].map(bar);

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.mode = 'calm';
    this.nextBar = 0;
    this.barNo = 0;      // bars played of the current track
    this.calmAt = 0;     // where the Christmas tune was, to carry on there after a chase
    this.lastRoar = 0;
    this.lastSpeak = 0;
  }

  // Create the audio graph on the first touch / click / key (browsers block sound before that).
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.adPaused) this.ctx.resume(); return; }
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
    // each track on its own fader, so they can cross-fade
    this.calmBus = ctx.createGain();
    this.chaseBus = ctx.createGain();
    this.chaseBus.gain.value = 0;
    this.calmBus.connect(this.musicBus);
    this.chaseBus.connect(this.musicBus);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    // a short noise buffer for drums, bells, cracks and splashes
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    bloxity.onSettings?.(() => this.applyVolume());
    this.applyVolume();
    this.startMusic();
    try { window.speechSynthesis?.getVoices(); } catch { /* the voices load in the background */ }
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else if (!this.adPaused) this.ctx.resume();
    });
  }

  volumes() {
    const s = bloxity.settings || {};
    return {
      master: Math.max(0, Math.min(1, Number(s.master_volume ?? 80) / 100)),
      music: Math.max(0, Math.min(1, Number(s.music_volume ?? 80) / 100)),
    };
  }

  applyVolume() {
    if (!this.ctx) return;
    const { master, music } = this.volumes();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(music * 0.4, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(0.9, t, 0.05);
  }

  // A Bloxity ad break: everything goes quiet until it ends (the music carries on where it was).
  setPaused(on) {
    this.adPaused = !!on;
    try { if (on) window.speechSynthesis?.cancel(); } catch {}
    if (!this.ctx) return;
    if (on) this.ctx.suspend(); else if (!document.hidden) this.ctx.resume();
  }

  // an achievement earned: a short fanfare of bells, grander for rarer ones
  fanfare(rarity = 'common') {
    if (!this.ctx) return;
    const t = this.now(), big = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 }[rarity] ?? 0;
    const notes = [72, 76, 79, 84, 88, 91].slice(0, 3 + Math.min(3, big));
    notes.forEach((n, i) => { this.bell(this.sfxBus, hz(n), t + i * 0.09, 0.14, 1.1); this.tone(this.sfxBus, 'triangle', hz(n), t + i * 0.09, 0.3, 0.06); });
    const end = t + notes.length * 0.09;
    for (const n of [72, 76, 79, 84]) this.tone(this.sfxBus, 'sawtooth', hz(n), end, 0.8, 0.03, { cutoff: 2400 });
    this.sleigh(this.sfxBus, end, 0.14, 0.4);
  }

  // ---------------------------------------------------------------- music

  startMusic() {
    if (this.started) return;
    this.started = true;
    this.nextBar = this.ctx.currentTime + 0.15;
    if (this.mode === 'chase') { this.chaseBus.gain.value = 1; this.calmBus.gain.value = 0; } // already being chased
    // schedule a little ahead, a bar at a time
    const tick = () => {
      if (!this.ctx) return;
      while (this.nextBar < this.ctx.currentTime + 0.6) {
        const len = this.mode === 'chase' ? this.chaseBar(this.nextBar, this.barNo) : this.calmBar(this.nextBar, this.barNo);
        this.nextBar += len;
        this.barNo++;
      }
    };
    tick();
    this.timer = setInterval(tick, 100);
  }

  // A protector is after you (true) or not: the chase track cuts in at once with a crash, and the
  // Christmas tune comes back (where it left off) when you get away.
  setChase(on) {
    const mode = on ? 'chase' : 'calm';
    if (mode === this.mode) return;
    this.mode = mode;
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const [inBus, outBus] = on ? [this.chaseBus, this.calmBus] : [this.calmBus, this.chaseBus];
    outBus.gain.cancelScheduledValues(t);
    outBus.gain.setTargetAtTime(0, t, 0.07);
    inBus.gain.cancelScheduledValues(t);
    inBus.gain.setValueAtTime(0.0001, t);
    inBus.gain.linearRampToValueAtTime(1, t + 0.12);
    if (on) { this.calmAt = this.barNo; this.barNo = 0; } else this.barNo = this.calmAt;
    this.nextBar = t + 0.06;
    if (on) this.stinger(t + 0.04); else this.relief(t);
  }

  // one bar of the Christmas tune; returns how long it is
  calmBar(t0, n) {
    const STEP = 60 / CALM_BPM / 2, bus = this.calmBus;
    if (n < INTRO) { // sleigh bells and a bass walk-in
      for (let s = 0; s < 8; s++) this.sleigh(bus, t0 + s * STEP, s % 2 ? 0.05 : 0.09, STEP);
      if (n === 1) [43, 45, 47, 48].forEach((b, i) => this.pluck(bus, hz(b), t0 + i * STEP * 2, STEP * 1.8, 0.2));
      return STEP * 8;
    }
    const k = (n - INTRO) % SONG.length, b = SONG[k], ch = CHORD[b.c];
    const verse = b.part === 'verse', sparkle = b.part === 'chorus2';
    for (let s = 0; s < 8; s++) {
      const t = t0 + s * STEP;
      // oom-pah: kick and bass on the beats (root, then fifth), brush snare and chord on the off-beats
      if (s % 4 === 0) { this.kick(bus, t, verse ? 0.45 : 0.6); this.pluck(bus, hz(ch.root + (s === 4 ? 7 : 0)), t, STEP * 1.7, 0.24); }
      if (s % 4 === 2) {
        this.brush(bus, t, verse ? 0.12 : 0.18);
        for (const c of ch.notes) this.tone(bus, 'triangle', hz(c), t, STEP * 1.2, 0.05, { cutoff: 2400 });
        for (const c of ch.notes) this.tone(bus, 'square', hz(c + 12), t, STEP * 0.5, 0.012, { cutoff: 3000 });
      }
      // sleigh bells all the way through, shaking on the beat
      this.sleigh(bus, t, s % 2 ? 0.045 : 0.085, STEP);
      if (!verse) this.sleigh(bus, t + STEP / 2, 0.03, STEP / 2);
      // the sparkle: a glockenspiel running up and down the chord, an octave up
      if (sparkle) this.bell(bus, hz(ch.notes[[0, 1, 2, 1][s % 4]] + 24), t, 0.035, 0.5);
    }
    // the melody: a warm flute-like voice with a glockenspiel on top
    let s = 0;
    for (const [note, len] of b.m) {
      const t = t0 + s * STEP, dur = STEP * len;
      this.tone(bus, 'triangle', hz(note), t, dur * 0.95, 0.13, { vibrato: len >= 4 });
      this.tone(bus, 'square', hz(note), t, dur * 0.9, 0.025, { cutoff: 2200 });
      this.bell(bus, hz(note + 12), t, verse ? 0.06 : 0.09, Math.min(1.2, dur + 0.3));
      s += len;
    }
    // a little crash and a big shake at the start of each part
    if (k % 16 === 0) { this.crash(bus, t0, 0.08); this.sleigh(bus, t0, 0.16, STEP * 3); }
    return STEP * 8;
  }

  // one bar of the chase track; returns how long it is
  chaseBar(t0, n) {
    const STEP = 60 / CHASE_BPM / 4, bus = this.chaseBus;
    const i = n % 4, ch = CHORD[CHASE_CHORDS[i]];
    const lead = (Math.floor(n / 4) % 2 ? CHASE_LEAD_B : CHASE_LEAD)[i];
    for (let s = 0; s < 16; s++) {
      const t = t0 + s * STEP;
      if (s % 4 === 0) this.kick(bus, t, 0.75);
      if (s === 4 || s === 12) this.snare(bus, t, 0.3);
      if (s === 14 || (i === 3 && s >= 12)) this.tom(bus, t, 110 - (s - 12) * 10);
      this.hat(bus, t, s % 2 ? 0.03 : 0.05);
      if (s % 2 === 0) this.sleigh(bus, t, 0.05, STEP * 2);
      // pumping octave bass on every eighth
      if (s % 2 === 0) this.tone(bus, 'sawtooth', hz(ch.root + (s % 4 === 2 ? 12 : 0)), t, STEP * 1.6, 0.13, { cutoff: 700 });
      // racing strings: the chord broken up in sixteenths
      const arp = [0, 1, 2, 1][s % 4];
      this.tone(bus, 'sawtooth', hz(ch.notes[arp] + 12), t, STEP * 0.8, 0.03, { cutoff: 2600 });
    }
    // a brass stab on the one
    for (const c of ch.notes) this.tone(bus, 'sawtooth', hz(c), t0, STEP * 3, 0.05, { cutoff: 1800 });
    if (n >= 2) { // the alarm-like lead from the third bar
      let s = 0;
      for (const [note, len] of lead) {
        const t = t0 + s * STEP;
        this.tone(bus, 'square', hz(note), t, STEP * len * 0.9, 0.05, { cutoff: 3200 });
        this.bell(bus, hz(note + 12), t, 0.03, STEP * len + 0.15);
        s += len;
      }
    }
    if (i === 0) this.crash(bus, t0, 0.1);
    return STEP * 16;
  }

  tone(bus, type, freq, t, dur, vol, { cutoff = 0, vibrato = false } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    let node = o;
    if (vibrato) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.5; lg.gain.value = freq * 0.01;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t + 0.12); lfo.stop(t + dur + 0.05);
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

  // a bell / glockenspiel: a few slightly inharmonic sine partials ringing away at different speeds
  bell(bus, freq, t, vol, dur = 0.8) {
    const ctx = this.ctx;
    for (const [r, v, d] of [[1, 1, 1], [2.01, 0.45, 0.6], [3.02, 0.25, 0.4], [4.17, 0.12, 0.25], [5.43, 0.08, 0.18]]) {
      const f = freq * r;
      if (f > 16000) continue;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      const end = t + dur * d;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(g).connect(bus);
      o.start(t); o.stop(end + 0.02);
    }
  }

  // a plucked bass note (a sine with a little bite on top)
  pluck(bus, freq, t, dur, vol) {
    this.tone(bus, 'sine', freq, t, dur, vol);
    this.tone(bus, 'triangle', freq * 2, t, dur * 0.4, vol * 0.25, { cutoff: 1200 });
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

  // sleigh bells: a quick shake of tiny bells (bright ringing noise with a few metal tones in it)
  sleigh(bus, t, vol, len = 0.15) {
    const dur = Math.min(0.22, len * 1.4);
    this.noiseHit(bus, t, dur, vol, { type: 'bandpass', freq: 7600 + Math.random() * 1200, q: 2.5 });
    this.noiseHit(bus, t + 0.012, dur * 0.7, vol * 0.6, { type: 'highpass', freq: 10000 });
    if (vol > 0.06) for (const f of [5280, 6650]) this.tone(bus, 'sine', f * (0.98 + Math.random() * 0.04), t, dur, vol * 0.08);
  }

  kick(bus, t, vol = 0.7) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + 0.24);
  }
  snare(bus, t, vol = 0.32) {
    this.noiseHit(bus, t, 0.16, vol, { type: 'bandpass', freq: 2200, q: 0.6 });
    this.tone(bus, 'triangle', 190, t, 0.1, vol * 0.6);
  }
  brush(bus, t, vol) { this.noiseHit(bus, t, 0.12, vol, { type: 'bandpass', freq: 3600, q: 0.5 }); }
  tom(bus, t, f) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + 0.27);
  }
  hat(bus, t, vol) { this.noiseHit(bus, t, 0.04, vol, { type: 'highpass', freq: 8000 }); }
  crash(bus, t, vol = 0.12) { this.noiseHit(bus, t, 1.2, vol, { type: 'highpass', freq: 5000 }); }

  // the chase starts: a big hit and a falling brass "dun-dun!"
  stinger(t) {
    const bus = this.chaseBus;
    this.crash(bus, t, 0.2);
    this.kick(bus, t, 0.9);
    [[57, 0], [56, 0.18]].forEach(([n, d]) => { for (const o of [0, 3, 7, 12]) this.tone(bus, 'sawtooth', hz(n + o), t + d, 0.3, 0.06, { cutoff: 2000 }); });
  }

  // you got away: a happy run of bells up into the Christmas tune
  relief(t) {
    [72, 76, 79, 84, 88].forEach((n, i) => this.bell(this.calmBus, hz(n), t + 0.04 + i * 0.07, 0.1, 0.9));
    this.sleigh(this.calmBus, t + 0.04, 0.15, 0.4);
  }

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

  // a button: a little bell "ding" (a different note of a happy chord each time), with a tiny jingle
  click() {
    if (!this.ctx) return;
    const t = this.now();
    const notes = [84, 88, 91, 93, 96];
    const n = notes[Math.floor(Math.random() * notes.length)];
    this.bell(this.sfxBus, hz(n), t, 0.22, 0.7);
    this.bell(this.sfxBus, hz(n + 7), t + 0.045, 0.07, 0.45);
    this.sleigh(this.sfxBus, t, 0.08, 0.1);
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

  // an upgrade / a reward: coins being collected, one after another - each a bright two-note
  // "cha-ching" with a metallic clink - rising, then a sparkle and a cash-register bell
  coins(count = 7) {
    if (!this.ctx) return;
    const t = this.now(), bus = this.sfxBus;
    for (let i = 0; i < count; i++) {
      const at = t + i * 0.07 + Math.random() * 0.015;
      const n = 83 + Math.min(12, i);                                 // each coin a little higher
      this.tone(bus, 'square', hz(n), at, 0.05, 0.07, { cutoff: 6000 }); // the classic coin: B then E
      this.tone(bus, 'square', hz(n + 5), at + 0.045, 0.2, 0.07, { cutoff: 6000 });
      this.bell(bus, hz(n + 24), at, 0.05, 0.25);                     // the clink of metal
      this.noiseHit(bus, at, 0.03, 0.08, { type: 'highpass', freq: 9000 });
    }
    const end = t + count * 0.07 + 0.04;
    this.bell(bus, hz(96), end, 0.14, 1.0);                           // the register's bell
    this.bell(bus, hz(100), end + 0.06, 0.08, 0.8);
    this.sleigh(bus, end, 0.1, 0.3);
  }

  // A protector shouting at you ("STOP, THIEF!"): spoken by the browser's voice, deep and fast. If the
  // browser has no voice, a gruff babble of the same length instead.
  speak(text, { pitch = 0.55, rate = 1.15 } = {}) {
    if (document.hidden || this.adPaused) return;
    const { master } = this.volumes();
    if (master <= 0) return;
    const said = text.toLowerCase().replace(/(^|[.!?]\s*)([a-z])/g, (m, a, b) => a + b.toUpperCase()); // "STOP" would be spelled out
    const synth = window.speechSynthesis;
    if (synth && window.SpeechSynthesisUtterance && synth.getVoices().length) { // no voices on this device: the babble
      try {
        synth.cancel();
        const u = new SpeechSynthesisUtterance(said);
        const voice = this.voice();
        if (voice) u.voice = voice;
        u.lang = voice?.lang || 'en-US';
        u.pitch = pitch; u.rate = rate; u.volume = Math.min(1, master * 1.1);
        synth.speak(u);
        return;
      } catch { /* fall through to the babble */ }
    }
    this.babble(said);
  }

  // a deep English voice (a man's, if the browser has one)
  voice() {
    const synth = window.speechSynthesis;
    if (this.pickedVoice !== undefined && this.pickedVoice) return this.pickedVoice;
    const list = synth.getVoices().filter((v) => /^en/i.test(v.lang));
    if (!list.length) { synth.onvoiceschanged = () => { this.pickedVoice = undefined; }; return null; }
    this.pickedVoice = list.find((v) => /male|david|daniel|guy|fred|alex|george|mark|ryan|uk english male/i.test(v.name) && !/female/i.test(v.name)) || list[0];
    return this.pickedVoice;
  }

  // a gruff wordless voice: one short vowel-ish sound per syllable
  babble(text) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = this.now();
    const syl = Math.max(1, Math.min(8, Math.round(text.replace(/[^a-z]/gi, '').length / 2.5)));
    for (let i = 0; i < syl; i++) {
      const t = t0 + i * 0.13, f = 105 + Math.random() * 45 + (i === syl - 1 ? 30 : 0);
      const o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 1.1, t);
      o.frequency.linearRampToValueAtTime(f * 0.85, t + 0.11);
      bp.type = 'bandpass'; bp.frequency.value = 500 + Math.random() * 600; bp.Q.value = 1.5;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(bp).connect(g).connect(this.sfxBus);
      o.start(t); o.stop(t + 0.14);
    }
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

// Start on the first touch / click / key, and give every button its bell "ding".
export function startSound() {
  const unlock = () => sound.unlock();
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  window.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (b && !b.disabled) sound.click();
  }, { capture: true });
}
