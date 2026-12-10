// Builds the world. The shape follows Grow and Steal an Egg: the wide walled Starting Place with the
// 7 frames (five along the back wall, one by each side wall), the shops either side of the opening
// in its north wall, the leaderboards against the east wall, and the long track running north
// through the zones. The look follows the reference video: dirt walls with hanging grass, fenced pens
// with dumbbells, the Animal Merger / Hammer Shop / Aura Shop / Free Reward, the brick archway with
// the giant egg timers over the opening and the red line under it, and the Grass Zone's garden with
// its canal and arched bridge.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { WORLD, PLAZA, ZONES, EGG_TIMERS } from '../../shared/gameData.js';
import { buildWalls } from '../entities/Walls.js';
import { buildGround, buildGarden } from '../entities/Zones.js';
import { Pens } from '../entities/PlayerBase.js';
import { Leaderboard } from '../entities/Leaderboard.js';
import { buildHammerShop, buildAuraShop, buildFreeReward, buildAnimalMerger, buildFriendNest } from '../entities/Shops.js';
import { EggTimerGate, buildRedLine } from '../entities/ZoneGate.js';
import { EggSpawner } from '../entities/EggSpawner.js';
import { addBush } from '../entities/Trees.js';
import { buildBeanstalks } from '../entities/Beanstalks.js';
import { buildSpawnRock } from '../entities/SpawnRock.js';
import { buildTemple, onTemple } from '../entities/Temple.js';
import { Tiger } from '../entities/Tiger.js';
import { Bee } from '../entities/Bee.js';
import { buildDesert } from '../entities/Desert.js';
import { Scorpion } from '../entities/Scorpion.js';
import { buildSnow, Yeti } from '../entities/Snow.js';
import { buildOcean, Octopus } from '../entities/Ocean.js';
import { buildDino, TRex } from '../entities/Dino.js';
import { buildVolcano, Dragon } from '../entities/Volcano.js';
import { buildUnderworld, ThreeHeadedLion } from '../entities/Underworld.js';
import { buildSakura, Kitsune } from '../entities/Sakura.js';
import { buildHeaven, WingedGod } from '../entities/Heaven.js';
import { buildCandy, GummyTitan } from '../entities/Candy.js';
import { buildGalaxy, SaucerAlien } from '../entities/Galaxy.js';
import { buildCrystal, CrystalGolem } from '../entities/Crystal.js';
import { rng, glowRing, shineRing, updateShineRings } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';

// Everything in the plaza is drawn this much bigger than in the video's small plaza, to suit the
// wide Starting Place (the player stays the same size).
const PROP_SCALE = 3; // the shops and machines stand about as tall as the walls

function place(scene, object, { x, z }, ry = 0, scale = PROP_SCALE) {
  object.position.set(x, 0, z);
  object.rotation.y = ry;
  object.scale.setScalar(scale);
  scene.add(object);
  return object;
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
  return (dt, time) => { ring.children[1].material.opacity = 0.12 + Math.sin(time * 2.4) * 0.06; };
}

export class StartingPlace {
  constructor(scene, physics) {
    this.scene = scene;
    this.updaters = [];
    const add = (fn) => this.updaters.push(fn);

    buildGround(scene);
    buildWalls(scene, physics);
    // the giant beanstalks outside the walls, and their vines climbing over and through them
    const beanstalks = buildBeanstalks(scene);
    add((dt, t, player) => beanstalks.update(dt, t, player));
    this.pens = new Pens(scene, physics);
    add((dt, t, player) => this.pens.update(dt, t, player));
    // the spawn rock (a stone block with a giant face on each side) with the golden ring on top
    const rock = buildSpawnRock(scene, physics, PLAZA.spawn);
    add((dt, t) => rock.update(dt, t));
    add(spawnCircle(scene, PLAZA.spawn, rock.top + 0.25));

    // ---- under the archway: the red line across the opening, and "Safe Zone" painted behind it
    buildRedLine(scene);
    const safe = makeTextPlane([{ text: 'Safe Zone', size: 96, fill: '#f4f6f8' }], 7, { stroke: '#2a2d33' });
    safe.rotation.x = -Math.PI / 2;
    safe.position.set(0, 0.1, WORLD.lineZ + 9);
    scene.add(safe);

    // ---- the shops and machines either side of the opening
    const S = PROP_SCALE;
    const merger = place(scene, buildAnimalMerger(), PLAZA.merger, 0.2);
    add((dt) => merger.userData.spin(dt));
    physics.addBox(PLAZA.merger.x - 5 * S, PLAZA.merger.x + 5 * S, PLAZA.merger.z - 3.5 * S, PLAZA.merger.z + 3.5 * S, 6 * S);
    place(scene, buildHammerShop(), PLAZA.hammerShop, 0.15);
    physics.addBox(PLAZA.hammerShop.x - 4.6 * S, PLAZA.hammerShop.x + 4.6 * S, PLAZA.hammerShop.z - 2.6 * S, PLAZA.hammerShop.z + 1.4 * S);
    place(scene, buildFriendNest(), PLAZA.friendNest, 0.1);
    physics.addBox(PLAZA.friendNest.x - 7.6 * S, PLAZA.friendNest.x + 7.6 * S, PLAZA.friendNest.z - 2.1 * S, PLAZA.friendNest.z + 2.1 * S, 1.6 * S);
    place(scene, buildAuraShop(), PLAZA.auraShop, -0.15);
    physics.addBox(PLAZA.auraShop.x - 4.6 * S, PLAZA.auraShop.x + 4.6 * S, PLAZA.auraShop.z - 2.6 * S, PLAZA.auraShop.z + 1.4 * S);
    const chest = place(scene, buildFreeReward(), PLAZA.freeReward, -0.25);
    physics.addBox(PLAZA.freeReward.x - 2.3 * S, PLAZA.freeReward.x + 2.3 * S, PLAZA.freeReward.z - 1.6 * S, PLAZA.freeReward.z + 1.6 * S, 3.4 * S);
    add((dt, t) => { chest.userData.label.position.y = 6 + Math.sin(t * 2.4) * 0.25; });

    // ---- the leaderboards, side by side against the east wall, looking west into the plaza
    this.leaderboards = PLAZA.leaderboards.map((lb) => {
      const board = new Leaderboard(scene, {
        x: lb.x, z: WORLD.lineZ + 20, title: lb.title, color: lb.color,
        unit: lb.id === 'most_money' ? '/s' : '', facing: 0,
      });
      const LB_SCALE = 2.1; // as tall as the wall behind it
      board.root.scale.setScalar(LB_SCALE);
      const f = board.footprint();
      const grow = (a, b) => [(a + b) / 2 - ((b - a) / 2) * LB_SCALE, (a + b) / 2 + ((b - a) / 2) * LB_SCALE];
      const [minX, maxX] = grow(f.minX, f.maxX);
      const [minZ, maxZ] = grow(f.minZ, f.maxZ);
      physics.addBox(minX, maxX, minZ, maxZ);
      return board;
    });
    add((dt) => this.leaderboards.forEach((b) => b.update(dt)));

    // (the INVITE FRIENDS board stands behind the friends' egg nest, as in the video)

    // ---- bushes along the plaza's side walls (no trees in the Starting Place)
    const decor = new Voxels();
    const rand = rng(3);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      addBush(decor, side * (WORLD.startHalfX - 8 - rand() * 10), 40 + rand() * (WORLD.southZ - 80), 1 + rand() * 0.6, rand);
    }
    scene.add(decor.mesh({ flat: true }));

    // ---- the archway with the giant egg timers over the opening, then the track
    this.timers = new EggTimerGate(scene, WORLD.lineZ - 4, EGG_TIMERS);
    add((dt) => this.timers.update(dt));
    const zone1 = ZONES[0];
    this.garden = buildGarden(scene, physics, zone1);
    add((dt) => this.garden.update(dt));
    this.eggs = new EggSpawner(scene, zone1, { avoid: onTemple });
    add((dt, t) => this.eggs.update(dt, t));
    // Stage 1's temple past the canal (with its stone face and torches), the tiger that guards that
    // side, and the giant bee on this side
    const temple = buildTemple(scene, physics, zone1);
    add((dt, t) => temple.update(dt, t));
    this.tiger = new Tiger(scene, zone1);
    add((dt, t) => { if (!this.tiger.hunted) this.tiger.update(dt, t, null); }); // it only chases thieves (see EggHunt)
    this.bee = new Bee(scene, zone1);
    add((dt, t, player) => this.bee.update(dt, t, player));

    // Stages 2 to 8, each with its canal, bridge, eggs and (all but the last) its egg guardian:
    // the Desert (temple, pyramid, the scorpion), Snow (igloos, snowmen, ice, the yeti), Ocean (the
    // shipwreck, the lighthouse, corals, the octopus), Dino (the skull, the skeleton, the T-Rex),
    // Volcano (volcanoes, the shrine, the dragon), Underworld (castles, the portal, the three-headed
    // lion), Sakura (the pagoda, the shrine hall, cherry trees, the kitsune), Heaven (the golden
    // temple, the castle, harps, the winged god) and Candy (gingerbread houses, lollipops, cupcakes,
    // the gummy titan), and the last two: Galaxy (observatories, the portal, the ringed planet, the
    // saucer alien) and Crystal (the geode, the stone ring, crystal plants, the crystal golem).
    // Each stage is built into its own group, which is hidden (and not updated) while the player is
    // far from it, so only the stages near the player cost anything to draw.
    const STAGES = [
      [1, buildDesert, Scorpion], [2, buildSnow, Yeti], [3, buildOcean, Octopus], [4, buildDino, TRex],
      [5, buildVolcano, Dragon], [6, buildUnderworld, ThreeHeadedLion], [7, buildSakura, Kitsune],
      [8, buildHeaven, WingedGod], [9, buildCandy, GummyTitan],
      [10, buildGalaxy, SaucerAlien], [11, buildCrystal, CrystalGolem],
    ];
    // how far ahead stages are drawn, and how often far-off ones animate, follow the quality tier
    let frameNo = 0;
    add(() => { frameNo++; });
    this.stages = STAGES.map(([i, build, Keeper]) => {
      const zone = ZONES[i];
      const group = new THREE.Group();
      scene.add(group);
      const stage = build(group, physics, zone);
      const eggs = new EggSpawner(group, zone, { avoid: stage.avoid });
      const keeper = Keeper ? new Keeper(group, zone, stage.avoid) : null;
      let saved = 0;
      add((dt, t, player) => {
        const pz = player ? player.z : 0;
        const q = this.quality?.settings;
        const NEAR = q?.stageNear ?? 1100;
        group.visible = (pz < zone.maxZ + NEAR && pz > zone.minZ - NEAR) || !!keeper?.hunted;
        if (!group.visible) return;
        // a stage you are not in animates less often on the lower tiers (the one you are in never skips)
        const inside = pz < zone.maxZ + 120 && pz > zone.minZ - 120;
        const every = inside || keeper?.hunted ? 1 : q?.farAnimEvery || 1;
        saved += dt;
        if (frameNo % every) return;
        dt = saved; saved = 0;
        stage.update(dt, t);
        eggs.update(dt, t);
        if (keeper && !keeper.hunted) keeper.update(dt, t, null); // it only chases thieves (see EggHunt)
      });
      return { stage, eggs, keeper, group };
    });
    // (no archway between zones: like the video, one zone's ground and walls run raggedly into the
    // next, and the zone's name shows on the screen as you cross)
  }

  // Every zone's egg spawner and egg guardian, by zone id.
  spawners() { return [this.eggs, ...this.stages.map((s) => s.eggs)]; }
  guardianFor(zoneId) { return zoneId === 1 ? this.tiger : this.stages.find((s) => s.eggs.zone?.id === zoneId)?.keeper || null; }

  inWater(x, z) {
    return this.garden.inWater(x, z) || this.stages.some((s) => s.stage.inWater(x, z));
  }

  update(dt, time, player = null) {
    updateShineRings(time, dt);
    for (const fn of this.updaters) fn(dt, time, player);
  }
}
