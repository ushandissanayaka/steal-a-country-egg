// Builds the world. The shape follows Grow and Steal an Egg: the wide walled Starting Place with the
// 7 frames (five along the back wall, one by each side wall), the shops either side of the opening
// in its north wall, the leaderboards against the north wall, and the long track running north
// through the zones. The look follows the reference video: dirt walls with hanging grass, fenced pens
// with dumbbells, the Christmas Shop / Trails Shop / Sell stall / Fuse Machine / FREE gift / King
// Egg / Limited eggs (see PlazaShops.js) with Christmas lights along the walls and the red line across
// the opening. The track's stages are being rebuilt from scratch: for now they hold only their eggs.

import * as THREE from 'three';
import { WORLD, PLAZA, ZONES, PLOTS, plotToWorld } from '../../shared/gameData.js';
import { Voxels } from '../util/bake.js';
import { addLamp, addSearchlights } from '../systems/NightLights.js';
import { buildWalls } from '../entities/Walls.js';
import { buildGround } from '../entities/Zones.js';
import { Pens } from '../entities/PlayerBase.js';
import { buildRedLine } from '../entities/ZoneGate.js';
import { EggSpawner } from '../entities/EggSpawner.js';
import { buildEuropeFarm } from '../entities/EuropeFarm.js';
import { buildAmericaFarm } from '../entities/AmericaFarm.js';
import { buildSouthAmerica } from '../entities/SouthAmerica.js';
import { buildEastAsia } from '../entities/EastAsia.js';
import { buildSoutheastAsia } from '../entities/SoutheastAsia.js';
import { buildNorthAfrica } from '../entities/NorthAfrica.js';
import { buildAfrica } from '../entities/Africa.js';
import { buildOceania } from '../entities/Oceania.js';
import { buildSouthAsia } from '../entities/SouthAsia.js';
import { buildWestAsia } from '../entities/WestAsia.js';
import { buildArctic } from '../entities/Arctic.js';
import { CountryGuard } from '../entities/CountryGuard.js';
import { buildBeanstalks } from '../entities/Beanstalks.js';
import { glowRing, shineRing, updateShineRings } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';
import { BlockLeaderboard } from '../entities/BlockLeaderboard.js';
import {
  buildChristmasShop, buildTrailsShop, buildSellStall, buildFuseMachine, buildFreeGift, buildKingEggSpot,
  buildBlockEgg, buildLimitedEgg, buildWallLights, buildMysteryBoard,
} from '../entities/PlazaShops.js';
import { addShopkeeper } from '../entities/Shopkeeper.js';

// The shops and props are built in small local units and drawn this much bigger, to suit the wide
// Starting Place; the shopkeepers are drawn NPC_SCALE times the player's size.
const SHOP_SCALE = 3.4;
const NPC_SCALE = 2.7;
const LIMITED_SCALE = 2.8;

function place(scene, object, { x, z }, ry = 0, scale = SHOP_SCALE) {
  object.position.set(x, 0, z);
  object.rotation.y = ry;
  object.scale.setScalar(scale);
  scene.add(object);
  return object;
}

// A plaza street lamp: a white stone foot, a dark green fluted iron post with gold bands, and a
// crown of three round glowing globes on curled arms, a gold finial on top.
function plazaLamp(v, glow, x, z) {
  const IRON = '#1f3a2e', GOLD = '#e8b830';
  v.box(x, 0, z, 3.2, 0.8, 3.2, '#e8e8ea');
  v.box(x, 0.8, z, 2.4, 1, 2.4, '#d8d8dc');
  v.box(x, 1.8, z, 1.4, 0.6, 1.4, IRON);
  v.box(x, 2.4, z, 0.8, 11, 0.8, IRON);
  for (const y of [2.6, 7, 12.6]) v.box(x, y, z, 1.15, 0.4, 1.15, GOLD);
  v.box(x, 13.4, z, 1.3, 0.6, 1.3, IRON);
  const globe = (gx, gy, gz) => {
    v.box(gx, gy - 0.4, gz, 1.2, 0.4, 1.2, GOLD);
    glow.box(gx, gy, gz, 1.9, 1.9, 1.9, '#fff2c0');
    glow.box(gx, gy + 0.3, gz, 1.5, 2.3, 1.5, '#fff8d8');
    v.box(gx, gy + 2.2, gz, 0.9, 0.35, 0.9, GOLD);
    addLamp(gx, gy + 1, gz, '#ffe6a8', { r: 12, size: 0.6 });
  };
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2, dx = Math.cos(a) * 2.2, dz = Math.sin(a) * 2.2;
    v.box(x + dx / 2, 13.6, z + dz / 2, Math.abs(dx) + 0.3, 0.3, Math.abs(dz) + 0.3, IRON);
    globe(x + dx, 14.2, z + dz);
  }
  glow.box(x, 14.6, z, 1.3, 2.4, 1.3, '#fff8d8');
  v.box(x, 17, z, 1, 0.5, 1, GOLD);
  v.box(x, 17.5, z, 0.4, 1.2, 0.4, GOLD);
}

// The round paved floor round the spawn, like a patterned mat laid on the grass, that the ring of
// street lamps stands on: a gold-edged border of blue tiles inside, then three rows of tiles in a
// cream / sand / terracotta pattern with thin gold lines between the rows, a round medallion under
// each lamp (a gold eight-pointed star on blue), little gold diamonds between them, and a dark stone
// rim with a gold line round the outside. It is flat (you walk straight over it) and lit like the
// ground, so it darkens at night under the lamps.
const MAT_IN = 26, MAT_OUT = 60, LAMP_R = 44, LAMPS = 8;
const lampAngle = (i) => (i / LAMPS) * Math.PI * 2 + Math.PI / LAMPS;
function spawnMat(scene, { x, z }) {
  const N = 2048, C = N / 2, k = C / MAT_OUT; // canvas px per world unit
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const ring = (r0, r1, fill) => { g.beginPath(); g.arc(C, C, r1 * k, 0, Math.PI * 2); g.arc(C, C, r0 * k, 0, Math.PI * 2, true); g.fillStyle = fill; g.fill(); };
  const circle = (r, stroke, w) => { g.beginPath(); g.arc(C, C, r * k, 0, Math.PI * 2); g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); };
  // the tiles: three rows, each cut into segments, in a staggered pattern of three colours
  const ROWS = [[30, 37.3, 40], [37.3, 50.7, 56], [50.7, 56, 64]]; // [from, to, segments]
  const COLS = ['#f6ecd2', '#e8cfa0', '#d8794a', '#f0e0bc', '#c8643a'];
  ROWS.forEach(([r0, r1, n], row) => {
    for (let i = 0; i < n; i++) {
      const a0 = ((i + (row % 2) * 0.5) / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n;
      g.beginPath();
      g.arc(C, C, r1 * k, a0, a1);
      g.arc(C, C, r0 * k, a1, a0, true);
      g.closePath();
      g.fillStyle = COLS[(i + row * 2) % (row === 1 ? 2 : 5)] ?? COLS[0];
      if (row === 1) g.fillStyle = i % 2 ? '#f6ecd2' : '#ead6ae';
      g.fill();
      g.strokeStyle = 'rgba(90,60,30,0.35)'; g.lineWidth = 3; g.stroke();
      // a soft light top-left on each tile
      const m = (a0 + a1) / 2, rm = (r0 + r1) / 2;
      const grd = g.createRadialGradient(C + Math.cos(m) * rm * k, C + Math.sin(m) * rm * k, 0, C + Math.cos(m) * rm * k, C + Math.sin(m) * rm * k, (r1 - r0) * k);
      grd.addColorStop(0, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fill();
    }
  });
  // the inner border: blue tiles between gold lines
  ring(MAT_IN, 30, '#2a6ad8');
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, r = 28 * k;
    g.save(); g.translate(C + Math.cos(a) * r, C + Math.sin(a) * r); g.rotate(a + Math.PI / 4);
    g.fillStyle = i % 2 ? '#ffd23a' : '#8ad0ff'; g.fillRect(-12, -12, 24, 24); g.restore();
  }
  // the outer rim: dark stone
  ring(56, MAT_OUT, '#4a4458');
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    g.beginPath(); g.moveTo(C + Math.cos(a) * 56 * k, C + Math.sin(a) * 56 * k); g.lineTo(C + Math.cos(a) * MAT_OUT * k, C + Math.sin(a) * MAT_OUT * k);
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.stroke();
  }
  // gold lines between the bands
  for (const r of [MAT_IN + 0.4, 30, 37.3, 50.7, 56, MAT_OUT - 0.5]) circle(r, '#e8b830', 10);
  // a medallion under each lamp: a gold eight-pointed star on a blue disc in a gold ring
  const star = (cx, cy, R, r, pts, fill) => {
    g.beginPath();
    for (let i = 0; i < pts * 2; i++) { const a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r : R; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = '#7a4a10'; g.lineWidth = 4; g.stroke();
  };
  for (let i = 0; i < LAMPS; i++) {
    const a = lampAngle(i), cx = C + Math.cos(a) * LAMP_R * k, cy = C + Math.sin(a) * LAMP_R * k;
    g.beginPath(); g.arc(cx, cy, 7.6 * k, 0, Math.PI * 2); g.fillStyle = '#e8b830'; g.fill();
    g.beginPath(); g.arc(cx, cy, 6.6 * k, 0, Math.PI * 2); g.fillStyle = '#1e4aa8'; g.fill();
    star(cx, cy, 6 * k, 2.6 * k, 8, '#ffd23a');
    star(cx, cy, 3.2 * k, 1.4 * k, 4, '#fff4c0');
    // a gold diamond half way to the next lamp
    const b = a + Math.PI / LAMPS, dx = C + Math.cos(b) * LAMP_R * k, dy = C + Math.sin(b) * LAMP_R * k;
    g.save(); g.translate(dx, dy); g.rotate(b);
    g.beginPath(); g.moveTo(0, -3.2 * k); g.lineTo(1.8 * k, 0); g.lineTo(0, 3.2 * k); g.lineTo(-1.8 * k, 0); g.closePath();
    g.fillStyle = '#ffd23a'; g.fill(); g.strokeStyle = '#7a4a10'; g.lineWidth = 4; g.stroke(); g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(MAT_IN, MAT_OUT, 128, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.06, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// The golden ring in the middle of the plaza where everyone appears.
function spawnCircle(scene, { x, z }, y = 0) {
  const ring = glowRing(y ? 8.5 : 10, '#ffe14a', { width: 1.2, opacity: 0.9 });
  ring.position.set(x, y, z);
  scene.add(ring);
  // the spawn ring shines: an aurora light column rises from it with magic dust spiralling up
  const shine = shineRing(8.2, '#ffc21a', '#fff6b0', { beamHeight: 34, beamOpacity: 0.85 });
  shine.position.set(x, y + 0.02, z);
  scene.add(shine);
  // at night a pillar of gold light rises from it into the sky, searchlights sweeping round it
  addSearchlights(x, z, { r: 9 });
  return (dt, time) => { ring.children[1].material.opacity = 0.12 + Math.sin(time * 2.4) * 0.06; };
}

export class StartingPlace {
  constructor(scene, physics) {
    this.scene = scene;
    this.updaters = [];
    const add = (fn) => this.updaters.push(fn);

    buildGround(scene);
    buildWalls(scene, physics);
    // only the sky's clouds: the beanstalks, their high ground and the vines over the walls are
    // cleared away (the Starting Place is being rebuilt from the new reference video)
    const beanstalks = buildBeanstalks(scene, { stalks: false });
    this.beanstalks = beanstalks;
    add((dt, t, player) => beanstalks.update(dt, t, player));
    this.pens = new Pens(scene, physics);
    add((dt, t, player) => { this.pens.fx = this.quality?.settings?.fx ?? 1; this.pens.update(dt, t, player); });
    // the golden spawn ring, on the ground (the spawn rock is cleared away)
    add(spawnCircle(scene, PLAZA.spawn));

    // ---- under the archway: the red line across the opening, and "Safe Zone" painted behind it
    buildRedLine(scene);
    const safe = makeTextPlane([{ text: 'Safe Zone', size: 96, fill: '#f4f6f8' }], 7, { stroke: '#2a2d33' });
    safe.rotation.x = -Math.PI / 2;
    safe.position.set(0, 0.1, WORLD.lineZ + 9);
    scene.add(safe);

    // ---- the shops and props, after the new reference video. The Aura Shop popup opens in front of
    // the Trails Shop (PLAZA.auraShop, see EggHunt).
    // Each piece is built in local units and drawn `s` times bigger; the shopkeepers are Bloxity
    // characters drawn NPC_SCALE times the player's size, so they stand chest-high over the counters.
    const box = ({ x, z }, s, hw, front, back, h) => physics.addBox(x - hw * s, x + hw * s, z - back * s, z + front * s, h ? h * s : undefined);
    const animate = (o) => { if (o.userData.spin) add((dt, t) => o.userData.spin(dt, t)); return o; };
    const npcs = [];
    const staff = (shop, at, s) => {
      const n = shop.userData.npc;
      if (n) npcs.push(addShopkeeper(scene, { x: at.x + n.x * s, y: n.y * s, z: at.z + n.z * s, scale: NPC_SCALE, costume: n.costume }));
      return shop;
    };
    // a shining two-colour glow on the ground round each piece (two rings, one of each colour)
    const glows = [];
    const glow = ({ x, z }, r, outer, inner) => {
      const g = new THREE.Group();
      const band = (r0, r1, color, opacity) => {
        const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2;
        m.renderOrder = 2;
        g.add(m);
        return m;
      };
      r += 7; // well clear of the piece, so the rings show round its front
      const fill = new THREE.Mesh(new THREE.CircleGeometry(r - 3.4, 64), new THREE.MeshBasicMaterial({ color: inner, transparent: true, opacity: 0.16, depthWrite: false }));
      fill.rotation.x = -Math.PI / 2;
      g.add(fill);
      const rings = [band(r - 3.4, r - 1, inner, 0.95), band(r - 1, r - 0.4, '#ffffff', 1), band(r - 0.4, r + 2.6, outer, 0.95)];
      g.position.set(x, 0.09, z);
      scene.add(g);
      glows.push({ rings, phase: glows.length * 0.8 });
      // day and night alike: aurora light rising round it like the spawn's, with magic dust spiralling up
      const aura = shineRing(r + 1.5, outer, inner, { beamHeight: Math.min(32, 14 + r * 0.7), beamOpacity: 0.7, disc: false });
      aura.position.set(x, 0.1, z);
      scene.add(aura);
    };
    // they pulse gently, the two coloured rings out of step
    add((dt, t) => glows.forEach((gl) => {
      gl.rings[0].material.opacity = 0.75 + 0.25 * Math.sin(t * 3 + gl.phase);
      gl.rings[2].material.opacity = 0.75 + 0.25 * Math.sin(t * 3 + gl.phase + Math.PI);
    }));
    const S = SHOP_SCALE;
    glow(PLAZA.christmasShop, 7.4 * S, '#ff2a2a', '#3aff6a');
    glow(PLAZA.auraShop, 5.6 * S, '#ff3fd0', '#4fe0ff');
    glow(PLAZA.sellStall, 5.6 * S, '#2a8aff', '#ffe14a');
    glow(PLAZA.fuseMachine, 7.8 * S, '#b04aff', '#4ff0ff');
    glow(PLAZA.mysteryBoard, 3.4 * S, '#ffd23a', '#ff8a2a');
    glow(PLAZA.freeGift, 2.8 * S, '#ff4a8a', '#ffe14a');
    glow(PLAZA.kingEgg, 2.8 * S, '#ffc21a', '#ff4a2a');
    glow(PLAZA.limitedEggs[0], 4 * LIMITED_SCALE, '#1a5ad8', '#ffffff');
    glow(PLAZA.limitedEggs[1], 4 * LIMITED_SCALE, '#1aa83a', '#ff2a2a');

    staff(place(scene, buildChristmasShop(), PLAZA.christmasShop, 0, SHOP_SCALE), PLAZA.christmasShop, SHOP_SCALE);
    box(PLAZA.christmasShop, SHOP_SCALE, 6.6, 3.2, 3);
    staff(animate(place(scene, buildTrailsShop(), PLAZA.auraShop, 0, SHOP_SCALE)), PLAZA.auraShop, SHOP_SCALE);
    box(PLAZA.auraShop, SHOP_SCALE, 4.7, 2.6, 2.6);
    staff(place(scene, buildSellStall(), PLAZA.sellStall, 0, SHOP_SCALE), PLAZA.sellStall, SHOP_SCALE);
    box(PLAZA.sellStall, SHOP_SCALE, 4.7, 2.6, 2.6);
    animate(place(scene, buildFuseMachine(), PLAZA.fuseMachine, 0, SHOP_SCALE));
    box(PLAZA.fuseMachine, SHOP_SCALE, 7, 4.2, 3.6);
    place(scene, buildMysteryBoard(), PLAZA.mysteryBoard, 0, SHOP_SCALE);
    box(PLAZA.mysteryBoard, SHOP_SCALE, 2.4, 0.8, 0.8);
    animate(place(scene, buildFreeGift(), PLAZA.freeGift, 0, SHOP_SCALE));
    box(PLAZA.freeGift, SHOP_SCALE, 1.6, 1.6, 1.6, 4.2);
    // the King Egg: a character on a golden spot holding the egg (built of little blocks) up high
    place(scene, buildKingEggSpot(), PLAZA.kingEgg, 0, SHOP_SCALE);
    npcs.push(addShopkeeper(scene, { ...PLAZA.kingEgg, scale: NPC_SCALE, costume: 'hoodie', holdUp: true, carry: buildBlockEgg() }));
    box(PLAZA.kingEgg, SHOP_SCALE, 1, 1, 1);
    for (const egg of PLAZA.limitedEggs) {
      animate(place(scene, buildLimitedEgg(egg), egg, 0, LIMITED_SCALE));
      box(egg, LIMITED_SCALE, 3, 3, 3);
    }
    add((dt) => npcs.forEach((n) => n.update(dt)));

    // ---- street lamps: a ring of them round the spawn, and a pair at the gate of each player's frame
    {
      const lv = new Voxels(), lg = new Voxels();
      const lamp = (x, z) => { plazaLamp(lv, lg, x, z); physics.addCircle(x, z, 1.4); };
      spawnMat(scene, PLAZA.spawn);
      for (let i = 0; i < LAMPS; i++) lamp(PLAZA.spawn.x + Math.cos(lampAngle(i)) * LAMP_R, PLAZA.spawn.z + Math.sin(lampAngle(i)) * LAMP_R);
      // (one just outside each of the two upgrade boards in front of the frame, which stand at z = ±16)
      for (const plot of PLOTS) for (const lz of [-27, 27]) { const p = plotToWorld(plot, 7, lz); lamp(p.x, p.z); }
      scene.add(lv.mesh());
      scene.add(lg.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) }));
    }

    // ---- strings of Christmas lights looping along the plaza's walls, just under the grass
    const { startHalfX: X, southZ, lineZ, openingHalf: O, wallHeight: H } = WORLD;
    const off = 3.2;
    add(buildWallLights(scene, [
      { a: [-X + off, lineZ + off], b: [-O, lineZ + off] },
      { a: [O, lineZ + off], b: [X - off, lineZ + off] },
      { a: [-X + off, lineZ + off], b: [-X + off, southZ - off] },
      { a: [X - off, lineZ + off], b: [X - off, southZ - off] },
      { a: [-X + off, southZ - off], b: [X - off, southZ - off] },
    ], { y: H - 6 }));

    // ---- the leaderboards, side by side against the north wall, looking into the plaza
    this.leaderboards = PLAZA.leaderboards.map((lb) => {
      const money = lb.id === 'most_money';
      const board = new BlockLeaderboard(scene, {
        x: lb.x, z: WORLD.lineZ + 18, title: lb.title, color: lb.color,
        unit: money ? '/s' : '', facing: 0, icon: money ? 'cash' : 'dumbbell',
      });
      const LB_SCALE = 2.3; // big, but under the top of the wall behind it
      board.root.scale.setScalar(LB_SCALE);
      const f = board.footprint();
      const grow = (a, b) => [(a + b) / 2 - ((b - a) / 2) * LB_SCALE, (a + b) / 2 + ((b - a) / 2) * LB_SCALE];
      const [minX, maxX] = grow(f.minX, f.maxX);
      const [minZ, maxZ] = grow(f.minZ, f.maxZ);
      physics.addBox(minX, maxX, minZ, maxZ);
      glow({ x: lb.x, z: WORLD.lineZ + 18 }, 7.6 * LB_SCALE, lb.color, '#ffffff');
      return board;
    });
    add((dt) => this.leaderboards.forEach((b) => b.update(dt)));

    // ---- the track. Stage 1 is the Europe farm, Stage 2 the North America farm and Stage 3 the South
    // America jungle village (their eggs in the paddocks, each with its guard); the other stages' scenery
    // is being rebuilt, so for now they hold only their eggs. Each stage goes in its own group, hidden
    // (and not updated) while the player is far from it.
    let frameNo = 0;
    add(() => { frameNo++; });
    this.stages = ZONES.map((zone) => {
      const group = new THREE.Group();
      scene.add(group);
      const builder = { 1: buildEuropeFarm, 2: buildAmericaFarm, 3: buildSouthAmerica, 4: buildEastAsia, 5: buildSoutheastAsia, 6: buildNorthAfrica, 7: buildAfrica, 8: buildOceania, 9: buildSouthAsia, 10: buildWestAsia, 11: buildArctic }[zone.id];
      const stage = builder ? builder(group, physics, zone) : null;
      // the egg protector grows with the stages: big in Stage 1, a giant by the last stage
      const guardScale = 2.8 + (zone.id - 1) * 0.45;
      // eggs sit anywhere in the paddock but on the guard, so it can be seen lying there
      const spots = stage && ((r) => {
        let p = stage.spots(r);
        for (let i = 0; i < 40 && stage.guard && Math.hypot(p.x - stage.guard.x, p.z - stage.guard.z) < 8 + 3.2 * guardScale; i++) p = stage.spots(r);
        return p;
      });
      const eggs = new EggSpawner(group, zone, stage ? { spots, spacing: 16, count: 5, titans: 1, swap: false } : {});
      stage?.labelSigns(eggs.eggs);
      // the paddock's guard, asleep until someone rides off with one of its pets
      const guard = stage?.guard ? new CountryGuard(group, { scale: guardScale, ...stage.guard }) : null;
      let saved = 0;
      add((dt, t, player) => {
        const pz = player ? player.z : 0;
        const q = this.quality?.settings;
        const NEAR = q?.stageNear ?? 1100;
        group.visible = pz < zone.maxZ + NEAR && pz > zone.minZ - NEAR;
        if (!group.visible) return;
        const inside = pz < zone.maxZ + 120 && pz > zone.minZ - 120;
        const every = inside ? 1 : q?.farAnimEvery || 1;
        saved += dt;
        if (frameNo % every) return;
        dt = saved; saved = 0;
        stage?.update(dt, t);
        if (guard && !guard.hunted) guard.rest(dt);
        eggs.update(dt, t);
      });
      return { eggs, group, stage, guard };
    });
  }

  // 0 = day .. 1 = night: the sky's clouds fade out
  setNight(k) { this.beanstalks?.setNight?.(k); }

  // Every zone's egg spawner, by zone id order.
  spawners() { return this.stages.map((s) => s.eggs); }
  // The guard of a stage's paddock (it chases whoever rides off with one of that stage's pets).
  guardianFor(zoneId) { return this.stages.find((s, i) => ZONES[i].id === zoneId)?.guard || null; }

  inWater(x, z) { return this.stages.some((s) => s.stage?.inWater(x, z)); }

  update(dt, time, player = null) {
    updateShineRings(time, dt);
    for (const fn of this.updaters) fn(dt, time, player);
  }
}
