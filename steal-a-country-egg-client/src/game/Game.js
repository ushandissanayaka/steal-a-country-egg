// The game: three.js renderer, lights and sky, the world (StartingPlace), the local player and the
// camera, and the main loop. Multiplayer (Colyseus) plugs in later through net/connection.js; until
// then the world runs on its own so it can be walked round and checked.

import * as THREE from 'three';
import { InputSystem } from './systems/InputSystem.js';
import { CameraController } from './systems/CameraController.js';
import { PhysicsWorld } from './systems/PhysicsWorld.js';
import { StartingPlace } from './scenes/StartingPlace.js';
import { LocalPlayer } from './entities/Player.js';
import { EggHunt } from './systems/EggHunt.js';
import { Multiplayer } from '../net/Multiplayer.js';
import { Sky } from './entities/Sky.js';
import { preloadAvatar } from './entities/BloxityAvatar.js';
import { loadFonts } from './util/canvasText.js';
import { WORLD, PLAZA, zoneAt, formatMoney } from '../shared/gameData.js';
import { FRAME_SLOTS } from './systems/EggHunt.js';
import { FRAME_LEVELS, MAX_FRAME_LEVEL } from './entities/PlayerBase.js';
import { DUMBBELLS, FRAME_PRICES } from './systems/shopData.js';
import { bloxity } from '../bloxity/bloxity.js';
import { QualityManager } from './systems/QualityManager.js';
import { sound } from './systems/Sound.js';
import { removeBootScreen } from '../ui/boot.js';

const SUN_OFFSET = new THREE.Vector3(60, 110, 40);

export class Game {
  constructor(container, ui) {
    this.container = container;
    this.ui = ui;
    this.time = 0;
    this.running = false;
  }

  step(text, progress) {
    this.ui.set({ loading: { text, progress } });
    bloxity.loadingStep(text);
  }

  async start() {
    bloxity.loadingStart();
    bloxity.adScreen('lobby'); // ads only while the game loads
    this.step('Loading fonts', 0.1);
    await loadFonts();

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#cfe9ff', 420, 1300);
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(70, this.container.clientWidth / this.container.clientHeight, 0.5, 3000);

    // bright, cheerful light: a strong sun from the south-east and a sky/grass fill
    scene.add(new THREE.HemisphereLight('#f2f8ff', '#b8e89a', 1.9));
    const sun = new THREE.DirectionalLight('#fff6e0', 1.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = 90;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 400 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.4;
    scene.add(sun, sun.target);
    this.sun = sun;

    // auto quality: follows the frame rate and the signal (see QualityManager)
    this.quality = new QualityManager({ renderer, scene, camera: this.camera, sun });

    this.sky = new Sky();
    scene.add(this.sky.mesh);

    this.step('Building the world', 0.35);
    await new Promise((r) => setTimeout(r, 0));
    this.physics = new PhysicsWorld();
    this.world = new StartingPlace(scene, this.physics);
    this.world.quality = this.quality;

    this.step('Loading your avatar', 0.7);
    await preloadAvatar();
    this.input = new InputSystem();
    this.cameraCtl = new CameraController(this.camera, renderer.domElement);
    this.cameraCtl.yaw = 0; // behind the player, looking north over the plaza
    this.player = new LocalPlayer({
      name: bloxity.displayName?.() || 'Player',
      x: PLAZA.spawn.x, z: PLAZA.spawn.z,
      equipped: bloxity.equipped, proportions: bloxity.proportions, skinUrl: bloxity.skinTextureUrl?.(),
    });
    scene.add(this.player.root);
    await this.player.avatar.ready?.catch?.(() => {});

    // ?at=x,z&yaw=&pitch=&dist= starts the player and camera somewhere else (for checking the world)
    const q = new URLSearchParams(location.search);
    if (q.has('at')) {
      const [x, z] = q.get('at').split(',').map(Number);
      this.player.body.pos.set(x, 0, z);
    }
    if (q.has('yaw')) this.cameraCtl.yaw = Number(q.get('yaw'));
    if (q.has('pitch')) this.cameraCtl.pitch = Number(q.get('pitch'));
    if (q.has('dist')) this.cameraCtl.distance = this.cameraCtl.targetDistance = Number(q.get('dist'));
    if (q.has('board')) this.openUpgrade(this.world.pens.signs[Number(q.get('board'))]); // ?board=n opens a board's window
    this.hunt = new EggHunt(this);
    this.hunt.syncBag();
    this.refreshBoards();

    // online: your frame and saved progress come from the server, and you see the other players
    this.net = new Multiplayer(this);
    this.step('Joining a server', 0.85);
    await Promise.race([this.net.start(), new Promise((r) => setTimeout(r, 15000))]);

    // the top-right card: your Bloxity name and picture (or, signed out, a random name and the
    // base character's picture), the speaker and your Gems
    const refreshProfile = async () => {
      const muted = bloxity.settings.master_volume === '0';
      const card = { name: bloxity.displayName(), pfp: bloxity.pfp(), muted, gems: this.ui.get().profile?.gems ?? 0 };
      this.ui.set({ profile: card });
      this.player.setName(card.name);
      this.hunt?.showMyPin(); // your location pin over your frame
    };
    bloxity.onUser(async () => {
      refreshProfile();
      const gems = await bloxity.gemsBalance();
      this.ui.set({ profile: { ...this.ui.get().profile, gems: gems ?? 0 } });
    });
    bloxity.onAvatar(refreshProfile);
    bloxity.onSettings(refreshProfile);
    // Boxity ad breaks (it may run one at any time): the game pauses until it ends
    bloxity.onAdBreak((on) => { this.paused = on; });

    // swing the hammer: left click on the world, or 1 / F
    renderer.domElement.addEventListener('pointerup', this.onClick);
    renderer.domElement.addEventListener('pointerdown', this.onPress);
    renderer.domElement.addEventListener('pointermove', this.onHover);
    this.input.onKey((k) => {
      if (k === 'Digit1' || k === 'KeyF') this.swing();
      if (k === 'KeyE' && this.hunt?.riding) this.hunt.take(); // E gets off; climbing on is a hold (see EggHunt)
    });

    window.addEventListener('resize', this.onResize);
    this.step('Ready', 1);
    removeBootScreen();
    bloxity.loadingEnd();
    bloxity.adScreen('gameplay'); // no banners while playing (gameplay ads are off)
    bloxity.gameplayStart();
    this.ui.set({ phase: 'playing' });

    this.clock = new THREE.Clock();
    this.running = true;
    renderer.setAnimationLoop(this.frame);
  }

  // a click that did not drag the camera swings the hammer
  onPress = (e) => { this.pressAt = { x: e.clientX, y: e.clientY }; };
  onClick = (e) => {
    if (e.button !== 0 || !this.pressAt) return;
    if (Math.hypot(e.clientX - this.pressAt.x, e.clientY - this.pressAt.y) >= 6) return;
    if (this.hunt?.click(e)) return;
    const board = this.boardAt(e);
    if (board) {
      const { kind, pen } = board.userData.upgrade;
      if (pen !== this.hunt?.penIndex) this.hunt?.toast('That is not your base! Upgrade the boards in your own base.', '#ffd23a');
      else if (this.boardHit?.object.userData.isButton) this.upgradeNow(kind, pen); // the green button buys it
      else this.openUpgrade(board);
    } else this.swing();
  };

  // The upgrade board (Upgrade Pen / Upgrade Dumbbell) under the pointer, if any.
  boardAt(e) {
    const signs = this.world?.pens?.signs;
    if (!signs) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer = this.pointer || new THREE.Vector2();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster = this.raycaster || new THREE.Raycaster();
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(signs, true)[0];
    this.boardHit = hit;
    if (!hit || hit.distance > 160) return null;
    for (let o = hit.object; o; o = o.parent) if (o.userData.upgrade) return o;
    return null;
  }

  onHover = (e) => {
    if (e.buttons) return;
    const t = performance.now();
    if (t - (this.hoverAt || 0) < 80) return;
    this.hoverAt = t;
    this.renderer.domElement.style.cursor = this.boardAt(e) ? 'pointer' : '';
  };

  // Levels and prices: each level costs more than the last.
  // The frame goes up to level 6 (each level 2 steps higher and 2 more pets); the dumbbell's levels
  // are the Shop's (DUMBBELLS), so both places sell the same upgrade.
  levels = { pen: {}, dumbbell: {} };
  upgradeInfo(kind, pen) {
    const h = this.hunt;
    if (kind === 'pen') {
      const level = this.levels.pen[pen] || 1;
      const slots = h ? h.capacity() : 0;
      return {
        kind, pen, level, max: level >= MAX_FRAME_LEVEL, maxLevel: MAX_FRAME_LEVEL,
        title: 'Upgrade Frame',
        perk: level >= MAX_FRAME_LEVEL ? 'Your frame is fully upgraded!' : `Holds ${slots} → ${slots + FRAME_SLOTS} pets, rises to ${FRAME_LEVELS[level + 1].steps} steps with new colours`,
        cost: FRAME_PRICES[level] || 0,
      };
    }
    const lv = h ? h.dumbbell : 0, next = DUMBBELLS[lv + 1];
    return {
      kind, pen, level: lv + 1, max: !next, maxLevel: DUMBBELLS.length,
      title: 'Upgrade Dumbbell',
      perk: next ? `${next.name} Dumbbell: +${DUMBBELLS[lv].perRep} → +${next.perRep} Strength per lift` : 'Your dumbbell is fully upgraded!',
      cost: next ? next.price : 0,
    };
  }

  // The two leaderboards in the Starting Place: the server's top 10 and your place on each (every
  // minute), with your own numbers kept live in between. Without a server they show just you.
  refreshLeaderboards(fromServer = false) {
    const boards = this.world?.leaderboards, h = this.hunt;
    if (!boards || !h) return;
    const me = this.player?.name || 'You';
    [['strength', h.stats.strength], ['money', h.stats.income]].forEach(([field, live], i) => {
      const b = boards[i];
      if (!b) return;
      const d = this.leaders?.[field];
      if (!d) { b.setRows(live > 0 ? [{ name: me, value: live, me: true }] : []); b.setYou({ rank: live > 0 ? 1 : 0, value: live }); return; }
      if (fromServer) {
        b.setRows(d.top);
        b.setNext(this.leaders.next || 60);
      }
      b.setYou({ rank: d.you?.rank || 0, value: live });
    });
  }

  // What the boards in your base say: the level, and the price on the green button.
  refreshBoards() {
    const h = this.hunt;
    if (!h || !this.world) return;
    for (const b of this.world.pens.signs) {
      const { kind, pen } = b.userData.upgrade;
      const title = kind === 'pen' ? 'Upgrade Frame' : 'Upgrade Dumbbell';
      if (pen !== h.penIndex) { b.userData.setText(title, 'Empty plot'); b.userData.setButton?.('UPGRADE', ''); continue; }
      const u = this.upgradeInfo(kind, pen);
      // the level, where the next upgrade takes it, and what it costs
      const lvl = u.max ? `Level ${u.level} · MAX` : `Lv ${u.level} ➜ ${u.level + 1} · ${formatMoney(u.cost)}`;
      b.userData.setText(title, lvl);
      b.userData.setButton?.(u.max ? 'MAX' : 'UPGRADE', u.max ? '' : formatMoney(u.cost));
    }
  }

  // Buy the next level straight away (the green button on a board, or the window's buy button).
  upgradeNow(kind, pen) {
    const h = this.hunt;
    if (!h || pen !== h.penIndex) return false;
    const u = this.upgradeInfo(kind, pen);
    if (u.max) { h.toast('Already at max level!', '#ffd23a'); return false; }
    if (h.stats.cash < u.cost) { h.toast(`Not enough cash! You need ${formatMoney(u.cost)}.`, '#ff6a5a'); return false; }
    if (kind === 'pen') {
      h.stats.cash -= u.cost;
      this.levels.pen[pen] = u.level + 1;
      h.applyLevels();
      h.toast(`Frame Level ${u.level + 1}! It now holds ${h.capacity()} pets.`, '#8cff5a');
      sound.coins(10);
      // pop the player up onto the new floor if they were standing in the frame
      const p = this.player.body.pos;
      if (h.inMyPen(p.x, p.z, 2)) p.y = Math.max(p.y, h.penHeight());
      h.poof?.(this.world.pens.pens[pen].penSign.position, 1.4);
    } else {
      h.buy('dumbbell');
    }
    this.ui.set({ stats: { ...h.stats } });
    h.syncShop();
    this.refreshBoards();
    this.net?.save?.();
    if (this.ui.get().upgrade) this.ui.set({ upgrade: this.upgradeInfo(kind, pen) });
    return true;
  }

  openUpgrade(board) {
    const { kind, pen } = board.userData.upgrade;
    this.ui.set({ upgrade: this.upgradeInfo(kind, pen) });
  }

  buyUpgrade() {
    const u = this.ui.get().upgrade;
    if (!u) return;
    if (!this.upgradeNow(u.kind, u.pen) && !u.max && this.hunt.stats.cash < u.cost) this.ui.set({ upgrade: { ...u, error: 'Not enough cash!' } });
  }

  closeUpgrade() {
    this.ui.set({ upgrade: null });
  }

  swing() {
    if (this.hunt) this.hunt.swing();
    else this.player?.swing();
  }

  takePet() { this.hunt?.take(); }
  shop(action, ...args) { this.hunt?.[action]?.(...args); }
  placePet(uid) { this.hunt?.placeFromBag(uid); }

  setSlowMode(on) {
    if (this.player) this.player.slow = on;
    this.ui.set({ slowMode: on });
  }

  toggleAutoSwing() {
    this.autoSwing = !this.autoSwing;
    this.ui.set({ autoSwing: this.autoSwing });
  }

  onResize = () => {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  frame = () => {
    const raw = this.clock.getDelta();
    const dt = Math.min(0.05, raw);
    this.quality.update(raw);
    this.boardT = (this.boardT || 0) - raw;
    if (this.boardT <= 0) { this.boardT = 1; this.refreshLeaderboards(); }
    this.statusT = (this.statusT || 0) - raw;
    if (this.statusT <= 0) { this.statusT = 1; this.ui.set({ netStatus: this.quality.status() }); }
    if (this.paused) { this.renderer.render(this.scene, this.camera); return; }
    this.time += dt;
    this.input.update();

    this.player.update(dt, this.input, this.cameraCtl.yaw, this.physics, this.world);
    const focus = this.player.root.position.clone();
    focus.y += 3.4 + (this.player.rideHeight || 0);
    this.cameraCtl.update(dt, focus, this.input.cameraTurn(false), this.input.cameraPitch());
    // never let the camera swing into a wall: keep it inside the plaza / the track (below the wall tops)
    const cam = this.camera.position;
    if (cam.y < WORLD.trackWallHeight + 4) {
      const { startHalfX, halfX, openingHalf, southZ, lineZ } = WORLD;
      const m = 1.5;
      const before = cam.clone();
      if (cam.z > lineZ + m || Math.abs(cam.x) > openingHalf) {
        cam.x = Math.max(-startHalfX + m, Math.min(startHalfX - m, cam.x));
        cam.z = Math.min(southZ - m, cam.z);
        if (Math.abs(cam.x) > openingHalf - m) cam.z = Math.max(lineZ + m, cam.z);
      } else {
        cam.x = Math.max(-halfX + m, Math.min(halfX - m, cam.x));
      }
      if (!cam.equals(before)) this.camera.lookAt(this.cameraCtl.focus);
    }
    this.world.update(dt, this.time, this.player.root.position);
    this.hunt.update(dt, this.time);
    this.net?.update(dt);
    this.sky.update(dt, this.camera.position);

    if (this.autoSwing) {
      this.autoT = (this.autoT || 0) - dt;
      // it only swings with an egg in reach: once the egg breaks it waits until you walk up to another
      if (this.autoT <= 0 && this.hunt?.eggInReach()) { this.autoT = this.hunt.passes.swing ? 0.275 : 0.55; this.swing(); }
    }

    // the sun's shadow box follows the player
    const p = this.player.root.position;
    // snapped to whole shadow-map texels, so shadow edges stay still on the walls instead of crawling
    const texel = (2 * 90) / this.sun.shadow.mapSize.x;
    const sx = Math.round(p.x / texel) * texel, sz = Math.round(p.z / texel) * texel;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx, 0, sz).add(SUN_OFFSET);

    // entering a zone: its name shows for a few seconds
    const zone = zoneAt(p.z);
    const zoneId = zone ? zone.id : 0;
    if (zoneId !== this.zoneId) {
      const first = this.zoneId === undefined;
      this.zoneId = zoneId;
      if (zone && !first) this.ui.set({ zone: { id: zone.id, name: zone.name, strength: zone.strength, at: Date.now() } });
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.running = false;
    this.renderer?.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    this.input?.dispose();
    this.player?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
