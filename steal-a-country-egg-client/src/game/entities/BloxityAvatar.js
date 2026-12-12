// The Bloxity base character (static.bloxity.io/avatars/player.glb) with the player's
// equipped cosmetics, body proportions, procedural Roblox-style animations and Boxity emotes.
// Placement rules follow docs.bloxity.io ("Avatar / cosmetics").
// How a look is drawn, best first:
//   1. the platform character kit (Legion.SDK.character.dress) when Bloxity has it on for the game: it
//      draws the whole look from the outfit key (every slot, including ones Bloxity adds later);
//   2. a custom uploaded character (characterId): its own GLB instead of player.glb, with the head and
//      torso items fitted to it (no skin, body parts or proportions);
//   3. by hand: skin texture (pants, shirt, face, makeup), the six body parts, proportions, hat, back
//      and every slot from getAccessorySlots().

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { WORLD } from '../../shared/gameData.js';
import { applyEmote, getEmote } from '../../bloxity/emotes.js';
import { boxityEnv } from '../../bloxity/boxityEnv.js';
import { bloxity } from '../../bloxity/bloxity.js';

const cdn = () => `${boxityEnv().staticUrl}/avatars`;
const skinApi = () => `${boxityEnv().apiUrl}/v1/avatar/skin-texture`;

const PART_MESH_NAMES = {
  head: 'default_head', arm_L: 'default_arm_L', arm_R: 'default_arm_R',
  leg_L: 'default_leg_L', leg_R: 'default_leg_R', torso: 'default_torso',
};
const PART_SLOT = {
  head: { key: 'headId', dir: 'head', suffix: '' },
  arm_L: { key: 'armLId', dir: 'arms', suffix: '_L' },
  arm_R: { key: 'armRId', dir: 'arms', suffix: '_R' },
  leg_L: { key: 'legLId', dir: 'legs', suffix: '_L' },
  leg_R: { key: 'legRId', dir: 'legs', suffix: '_R' },
  torso: { key: 'torsoId', dir: 'torso', suffix: '' },
};
// Used only when the SDK is missing; otherwise the slots come from Legion.SDK.avatar.getAccessorySlots().
const FALLBACK_SLOTS = [
  { type: 'hair', field: 'hairId', bone: 'Neck1', origin: [0, 5.6, 0], inheritScale: true, dir: 'hats' },
  { type: 'mask', field: 'maskId', bone: 'Neck1', origin: [0, 5.6, 0], inheritScale: true, dir: 'hats' },
  { type: 'neck', field: 'neckId', bone: 'Spine2', origin: [0, 4.8, 0], inheritScale: true, dir: 'neck' },
  { type: 'chest', field: 'chestId', bone: 'Spine2', origin: [0, 3.6, 0], inheritScale: true, dir: 'chest' },
  { type: 'waist', field: 'waistId', bone: 'Spine1', origin: [0, 2.4, 0], inheritScale: true, dir: 'waist' },
  { type: 'hand', field: 'handId', bone: 'ArmL2_leaf', mirrorBone: 'ArmR2_leaf', origin: [0, 0, 0], inheritScale: false, dir: 'hand' },
  { type: 'shoes', field: 'shoesId', bone: 'LegL2_leaf', mirrorBone: 'LegR2_leaf', origin: [0, 0, 0], inheritScale: false, dir: 'shoes' },
];
const TORSO_BONES = new Set(['Spine1', 'Spine2']);
const CHARACTER_FIT_BONES = new Set(['Neck1', 'Spine1', 'Spine2']); // items fitted to a custom character
const ABOVE_SPINE = new Set(['Spine2', 'ArmL_Offset', 'ArmL1', 'ArmL2', 'ArmR_Offset', 'ArmR1', 'ArmR2', 'Neck_Offset', 'Neck1']);

export const isEq = (id) => id !== undefined && id !== null && id !== '' && id !== '-1' && id !== 'undefined' && id !== -1;

export function skinUrlFor(eq = {}) {
  const skin = isEq(eq.skinId) ? eq.skinId : '0';
  let segs = '';
  if (isEq(eq.pantsId)) segs += `_pn${eq.pantsId}`;
  if (isEq(eq.shirtId)) segs += `_sh${eq.shirtId}`;
  if (isEq(eq.faceId)) segs += `_fc${eq.faceId}`;
  if (isEq(eq.makeupId)) segs += `_mu${eq.makeupId}`;
  return segs ? `${skinApi()}/s${skin}${segs}.png` : `${cdn()}/skins/${skin}.png`;
}

let basePromise = null;
function loadBase() {
  if (!basePromise) basePromise = new GLTFLoader().loadAsync(`${cdn()}/player.glb`);
  return basePromise;
}
const charCache = new Map();
function loadCharacterGlb(url) {
  if (!charCache.has(url)) charCache.set(url, new GLTFLoader().loadAsync(url));
  return charCache.get(url);
}
export function preloadAvatar() {
  return loadBase().catch(() => null);
}

const texCache = new Map();
function loadPixelTexture(url) {
  if (!texCache.has(url)) {
    texCache.set(url, new Promise((resolve, reject) => {
      new THREE.TextureLoader().setCrossOrigin('anonymous').load(url, (tex) => {
        tex.flipY = false;
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      }, undefined, reject);
    }));
  }
  return texCache.get(url);
}
const objCache = new Map();
function loadObj(url) {
  if (!objCache.has(url)) objCache.set(url, new OBJLoader().loadAsync(url));
  return objCache.get(url).then((o) => o.clone());
}

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _qa = new THREE.Quaternion();
const AX_X = new THREE.Vector3(1, 0, 0);
const AX_Z = new THREE.Vector3(0, 0, 1);

const PUNCH_SECONDS = 0.22;
const TOOL_OUT_SECONDS = 1.1; // how long the tool stays in the hand after a swing before going back on the back
const HOLD_ARM_ANGLE = -1.57; // both arms stretched straight out in front, the egg resting on top
const HOLD_BLEND_SPEED = 7;
const TOOL_CARRY_ANGLE = -1.25; // radians: the held tool tipped from pointing forward to nearly upright
const TOOL_DROP_SPEED = 40;     // into the striking pose (fast, the swing is short)
const TOOL_RAISE_SPEED = 8;     // back up after it

export class BloxityAvatar {
  constructor({ equipped = {}, proportions = {}, skinUrl = null, outfitKey = '' } = {}) {
    this.root = new THREE.Group();          // moved/rotated by Player; character faces +Z
    this.inner = new THREE.Group();
    this.inner.scale.setScalar(WORLD.avatarScale);
    this.root.add(this.inner);

    this.props = { ...proportions };
    this.equipped = {};
    this.pendingEquipped = { ...equipped };
    this.skinUrl = skinUrl;
    this.outfitKey = outfitKey || '';
    this.dressed = null;   // the character kit's handle while it draws the look
    this.character = null; // a custom uploaded character worn instead of player.glb
    this.bones = {};      // name -> bone
    this.bind = {};       // name -> { p, q, s }
    this.lateral = {};    // name -> local axis matching model X
    this.restInverse = {};
    this.attachments = {}; // key -> object or [left, right]
    this.pairs = [];
    this.walkPhase = 0;
    this.time = 0;
    this.emote = null;     // { clip, t, weight }
    this.anim = 'idle';
    this.speed = 0;
    this.headHeight = 6.5 * WORLD.avatarScale;
    this.punchT = 0;       // seconds left of the chop swing
    this.holding = false;  // carrying an egg up in both hands
    this.holdK = 0;        // 0..1 blend into the holding pose
    this.toolOut = false;  // on the track: the tool is held in the hand, not carried on the back

    this.ready = this._load();
  }

  async _load() {
    const eq = this.pendingEquipped || {};
    let gltf = null;
    // a custom character: its own GLB (same 22 bones, so every animation plays on it)
    const character = await bloxity.characterFor(eq);
    if (character?.glbUrl) {
      try { gltf = await loadCharacterGlb(character.glbUrl); this.character = character; } catch (err) { console.warn('[avatar] custom character failed, using the regular avatar', err); }
    }
    if (!gltf) { try { gltf = await loadBase(); } catch (err) { console.warn('[avatar] player.glb failed, using fallback rig', err); } }
    if (gltf) this._setupGltf(SkeletonUtils.clone(gltf.scene), !!this.character);
    else this._setupFallback();
    if (this.character) { this.props = {}; this._applyCharacterTexture(); }
    if (await this._dress(this.outfitKey)) this.equipped = { ...eq };
    else await this.setEquipped(eq, this.skinUrl);
    if (this.tool) this.toolPending = true; // put the tool back in the (new) hand
    return this;
  }

  // The platform character kit draws the whole look onto this rig. Resolves false when it can't
  // (kit off for the game, a custom character, an invalid key...): then the look is drawn by hand.
  async _dress(key) {
    const kit = bloxity.characterKit();
    if (!kit?.dress || !key || !this.model || this.fallback || this.character) return false;
    try { if (kit.canDress && !kit.canDress(key)) return false; } catch { return false; }
    try {
      const handle = await kit.dress({ THREE, GLTFLoader, root: this.model, outfitKey: key, proportions: 'game' });
      if (!handle) return false;
      this.dressed = handle;
      this.outfitKey = key;
      return true;
    } catch (err) {
      console.warn('[avatar] character kit failed, drawing the look by hand', err);
      return false;
    }
  }

  // Everything drawn by hand taken off (before the kit takes over).
  _clearManual() {
    for (const key of Object.keys(this.attachments)) this._detach(key);
    for (const slot of Object.keys(PART_SLOT)) if (this.partMeshes?.[slot]) this.partMeshes[slot].geometry = this.origGeos[slot];
    this.equipped = {};
    this.currentSkinUrl = null;
  }

  // One call for any change of look (the local player's own, or one another player sent): the kit
  // when it can draw it, a rebuild for a different custom character, otherwise by hand.
  async setLook({ equipped = {}, proportions = {}, outfitKey = '', skinUrl = null } = {}) {
    if (!this.model) {
      this.pendingEquipped = { ...equipped };
      this.props = { ...proportions };
      this.outfitKey = outfitKey || '';
      this.skinUrl = skinUrl;
      return this.ready;
    }
    const charId = isEq(equipped.characterId) ? String(equipped.characterId) : '';
    if (charId !== (this.character ? String(this.character.id ?? equipped.characterId) : '')) return this._rebuild({ equipped, proportions, outfitKey, skinUrl });
    this.props = this.character ? {} : { ...proportions };
    const kit = bloxity.characterKit();
    let canKit = false;
    try { canKit = !!(outfitKey && kit?.dress && (!kit.canDress || kit.canDress(outfitKey))); } catch {}
    if (this.dressed) {
      if (canKit && outfitKey === this.outfitKey) { this.equipped = { ...equipped }; return this; }
      let ok = false;
      if (canKit) { try { ok = await this.dressed.update(outfitKey); } catch { ok = false; } }
      if (ok) { this.outfitKey = outfitKey; this.equipped = { ...equipped }; return this; }
      // the kit can't draw this look: the rig is back to the stock body, drawn by hand from here
      try { this.dressed.dispose(); } catch {}
      this.dressed = null;
      this._restoreMaterials();
      this.equipped = {};
      this.currentSkinUrl = null;
    } else if (canKit && !this.character) {
      this._clearManual();
      if (await this._dress(outfitKey)) { this.equipped = { ...equipped }; return this; }
    }
    this.outfitKey = outfitKey || '';
    await this.setEquipped(equipped, skinUrl);
    return this;
  }

  // A different custom character (or back to the regular one): the rig is built again.
  async _rebuild(look) {
    await this.ready;
    try { this.dressed?.dispose(); } catch {}
    this.dressed = null;
    for (const key of Object.keys(this.attachments)) this._detach(key);
    this.tool?.parent?.remove(this.tool);
    if (this.model) this.inner.remove(this.model);
    Object.assign(this, { model: null, skeleton: null, bones: {}, bind: {}, lateral: {}, restInverse: {}, attachments: {}, pairs: [], partMeshes: {}, origGeos: {}, character: null, fallback: false, equipped: {}, currentSkinUrl: null });
    this.pendingEquipped = { ...look.equipped };
    this.props = { ...look.proportions };
    this.outfitKey = look.outfitKey || '';
    this.skinUrl = look.skinUrl;
    this.ready = this._load();
    return this.ready;
  }

  // the custom character's own texture (only where its GLB brought none)
  _applyCharacterTexture() {
    const url = this.character?.textureUrl;
    if (!url) return;
    new THREE.TextureLoader().setCrossOrigin('anonymous').load(url, (tex) => {
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      this.model?.traverse((c) => { if (c.isMesh && c.material && !c.material.map) { c.material.map = tex; c.material.needsUpdate = true; } });
    }, undefined, () => {});
  }

  // after the kit lets go: our own skin material on the body again
  _restoreMaterials() {
    this.model?.traverse((c) => {
      if (!c.isSkinnedMesh) return;
      if (!(c.material?.userData?.bloxityAvatar)) c.material = this._bodyMaterial();
    });
  }

  _bodyMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.85 });
    m.userData.bloxityAvatar = true;
    return m;
  }

  _setupGltf(model, keepMaterials = false) {
    this.model = model;
    this.partMeshes = {};
    this.origGeos = {};
    model.traverse((c) => {
      if (c.isSkinnedMesh) {
        if (!this.skeleton) this.skeleton = c.skeleton;
        if (!keepMaterials) c.material = this._bodyMaterial();
        c.castShadow = true;
        c.receiveShadow = false;
        c.frustumCulled = false;
        for (const [slot, name] of Object.entries(PART_MESH_NAMES)) {
          if (c.name.toLowerCase() === name.toLowerCase()) {
            this.partMeshes[slot] = c;
            this.origGeos[slot] = c.geometry;
          }
        }
      }
    });

    model.updateMatrixWorld(true);
    const modelInv = _m2.copy(model.matrixWorld).invert();
    for (const bone of this.skeleton.bones) {
      this.bones[bone.name] = bone;
      this.bind[bone.name] = { p: bone.position.clone(), q: bone.quaternion.clone(), s: bone.scale.clone() };
      const rest = new THREE.Matrix4().multiplyMatrices(modelInv, bone.matrixWorld);
      this.restInverse[bone.name] = rest.clone().invert();
      rest.decompose(_p, _q, _s);
      this.lateral[bone.name] = AX_X.clone().applyQuaternion(_q.clone().invert()).normalize();
    }
    // leaf bones are not always part of skeleton.bones
    model.traverse((o) => {
      if (o.isBone && !this.bones[o.name]) {
        this.bones[o.name] = o;
        const rest = new THREE.Matrix4().multiplyMatrices(modelInv, o.matrixWorld);
        this.restInverse[o.name] = rest.clone().invert();
      }
    });

    let neckOffsetBindY = 0;
    this.skeleton.bones.forEach((b, i) => {
      if (b.name === 'Neck_Offset') neckOffsetBindY = this.skeleton.boneInverses[i].clone().invert().elements[13];
    });
    this.neckOffsetBindY = neckOffsetBindY;
    this._patchSkeleton(model);

    this.inner.add(model);
  }

  // Width proportions edit bone matrices after the skeleton update (same as the Boxity test game).
  _patchSkeleton(model) {
    const patched = new Set();
    model.traverse((c) => {
      if (!c.isSkinnedMesh || patched.has(c.skeleton)) return;
      patched.add(c.skeleton);
      const skel = c.skeleton;
      const orig = skel.update.bind(skel);
      const bindPos = new Map();
      skel.bones.forEach((b, i) => bindPos.set(b.name, new THREE.Vector3().setFromMatrixPosition(skel.boneInverses[i].clone().invert())));
      const spine1X = bindPos.get('Spine1')?.x ?? 0;
      const CS = 0.8;
      const self = this;
      skel.update = function () {
        orig();
        const p = self.props;
        const sw = p.shoulderWidth ?? 1, lox = p.legOffsetX ?? 1, tsx = p.torsoScaleX ?? 1;
        if (sw === 1 && lox === 1 && tsx === 1) return;
        const bm = this.boneMatrices;
        for (let i = 0; i < this.bones.length; i++) {
          const name = this.bones[i].name, off = i * 16;
          if ((name === 'Spine1' || name === 'Spine2') && tsx !== 1) {
            bm[off] *= tsx; bm[off + 1] *= tsx; bm[off + 2] *= tsx; bm[off + 3] *= tsx;
          }
          if (ABOVE_SPINE.has(name) && tsx !== 1) {
            const bp = bindPos.get(name);
            if (bp) bm[off + 12] += (bp.x - spine1X) * (tsx - 1) * CS;
          }
          if (sw !== 1 && name.startsWith('Arm')) {
            const refX = bindPos.get(name.startsWith('ArmL') ? 'ArmL_Offset' : 'ArmR_Offset')?.x ?? 0;
            if (refX) bm[off + 12] += refX * (sw - 1) * CS;
          }
          if (lox !== 1 && name.startsWith('Leg')) {
            const refX = bindPos.get(name.startsWith('LegL') ? 'LegL_Offset' : 'LegR_Offset')?.x ?? 0;
            if (refX) bm[off + 12] += refX * (lox - 1) * CS;
          }
        }
      };
    });
  }

  // Offline fallback: a classic blocky rig built from boxes with the same bone names.
  _setupFallback() {
    const model = new THREE.Group();
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const box = (w, h, d, c, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
      m.position.y = y;
      m.castShadow = true;
      return m;
    };
    const pivot = (name, x, y, z, parent) => {
      const o = new THREE.Object3D();
      o.name = name;
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    };
    const spine1 = pivot('Spine1', 0, 2.4, 0, model);
    spine1.add(box(2.4, 2.4, 1.2, 0x2f6fd6, 1.2));
    const neck = pivot('Neck1', 0, 2.4, 0, spine1);
    const head = box(1.6, 1.6, 1.6, 0xf5d142, 0.8);
    neck.add(head);
    const armL = pivot('ArmL_Offset', 1.8, 2.4, 0, spine1);
    armL.add(box(1.2, 2.4, 1.2, 0xf5d142, -1.2));
    const armR = pivot('ArmR_Offset', -1.8, 2.4, 0, spine1);
    armR.add(box(1.2, 2.4, 1.2, 0xf5d142, -1.2));
    const legL = pivot('LegL_Offset', 0.6, 2.4, 0, model);
    legL.add(box(1.2, 2.4, 1.2, 0x3fb04a, -1.2));
    const legR = pivot('LegR_Offset', -0.6, 2.4, 0, model);
    legR.add(box(1.2, 2.4, 1.2, 0x3fb04a, -1.2));
    for (const o of [spine1, neck, armL, armR, legL, legR]) {
      this.bones[o.name] = o;
      this.bind[o.name] = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() };
      this.lateral[o.name] = AX_X.clone();
    }
    this.model = model;
    this.fallback = true;
    this.inner.add(model);
  }

  // ---------------------------------------------------------------------------

  async setEquipped(eq = {}, skinUrl = null) {
    if (!this.model) {
      this.pendingEquipped = { ...eq };
      return;
    }
    const prev = this.equipped;
    this.equipped = { ...eq };
    if (this.fallback || this.dressed) return; // the kit draws the whole look itself

    const url = skinUrl || skinUrlFor(eq);
    if (!this.character && url !== this.currentSkinUrl) {
      this.currentSkinUrl = url;
      loadPixelTexture(url)
        .catch(() => loadPixelTexture(`${cdn()}/skins/0.png`))
        .then((tex) => this._applySkin(tex))
        .catch(() => {});
    }
    if (!this.character) {
      for (const [slot, info] of Object.entries(PART_SLOT)) {
        if (eq[info.key] !== prev[info.key]) this._swapPart(slot, eq[info.key]);
      }
    }
    if (eq.hatId !== prev.hatId) this._attachHeadItem('hatId', eq.hatId);
    if (eq.backId !== prev.backId) this._attachBack(eq.backId);
    // every other bone-attached slot, from Bloxity's list (so slots it adds later work too)
    for (const slot of bloxity.accessorySlots() || FALLBACK_SLOTS) {
      if (!slot?.field || !slot.bone) continue;
      if (eq[slot.field] !== prev[slot.field]) this._attachSlot(slot, eq[slot.field]);
    }
  }

  setProportions(p = {}) {
    this.props = this.character ? {} : { ...p }; // a custom character takes no proportions
  }

  _applySkin(tex) {
    if (this.dressed || this.character || !this.model) return;
    this.model.traverse((c) => {
      if (c.isSkinnedMesh && c.material) {
        c.material.map = tex;
        c.material.needsUpdate = true;
      }
    });
  }

  _swapPart(slot, itemId) {
    const target = this.partMeshes?.[slot];
    if (!target) return;
    if (!isEq(itemId)) {
      target.geometry = this.origGeos[slot];
      return;
    }
    const info = PART_SLOT[slot];
    new GLTFLoader().load(`${cdn()}/parts/${info.dir}/${itemId}${info.suffix}.glb`, (gltf) => {
      let sm = null, rm = null;
      gltf.scene.traverse((c) => {
        if (c.isSkinnedMesh && !sm) sm = c;
        else if (c.isMesh && !rm) rm = c;
      });
      if (!sm) { if (rm) target.geometry = rm.geometry; return; }
      const geo = sm.geometry.clone();
      const nameMap = new Map();
      this.skeleton.bones.forEach((b, i) => nameMap.set(b.name, i));
      const idx = new Map();
      sm.skeleton.bones.forEach((b, i) => { const ci = nameMap.get(b.name); if (ci !== undefined) idx.set(i, ci); });
      const si = geo.getAttribute('skinIndex');
      if (si) {
        for (let i = 0; i < si.array.length; i++) { const m = idx.get(si.array[i]); if (m !== undefined) si.array[i] = m; }
        si.needsUpdate = true;
      }
      target.geometry = geo;
    }, undefined, (err) => console.warn(`[avatar] part ${slot} failed`, err));
  }

  _detach(key) {
    const a = this.attachments[key];
    if (!a) return;
    for (const o of Array.isArray(a) ? a : [a]) o.parent?.remove(o);
    this.pairs = this.pairs.filter((p) => p.key !== key);
    delete this.attachments[key];
  }

  async _texturedObj(slotDir, id) {
    const [obj, tex] = await Promise.all([
      loadObj(`${cdn()}/items/${slotDir}/${id}.obj`),
      loadPixelTexture(`${cdn()}/textures/${slotDir}/${id}.png`).catch(() => null),
    ]);
    obj.traverse((c) => {
      if (c.isMesh) {
        if (tex) { tex.flipY = true; tex.needsUpdate = true; }
        c.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide });
        c.castShadow = true;
      }
    });
    return obj;
  }

  // Hats, hair and masks: /items/hats/{id}.obj on bone Neck1 at local (0, 0.8, 0).
  async _attachHeadItem(key, id) {
    this._detach(key);
    if (!isEq(id) || !this.bones.Neck1) return;
    try {
      const obj = await this._texturedObj('hats', id);
      if (this.equipped[key] !== id) return;
      if (!this._fitToCharacter(obj, 'Neck1', [0, 5.6, 0])) obj.position.set(0, 0.8, 0);
      this.bones.Neck1.add(obj);
      this.attachments[key] = obj;
    } catch (err) { console.warn('[avatar] head item failed', err); }
  }

  async _attachBack(id) {
    this._detach('backId');
    if (!isEq(id) || !this.bones.Spine2) return;
    try {
      const obj = await this._texturedObj('back', id);
      if (this.equipped.backId !== id) return;
      this._fitToCharacter(obj, 'Spine2', [0, 4.2, 0]);
      this.bones.Spine2.add(obj);
      this.attachments.backId = obj;
    } catch (err) { console.warn('[avatar] back item failed', err); }
  }

  // An item fitted to a custom character: local = characterAccessoryMatrix(character, bone) * the
  // item's place in player.glb model space. Returns false (nothing done) for the regular avatar or an
  // older character without the matrix.
  _fitToCharacter(obj, bone, origin) {
    if (!this.character) return false;
    const M = bloxity.characterAccessoryMatrix(this.character, bone);
    if (!M || M.length !== 16) return false;
    obj.matrixAutoUpdate = false;
    obj.matrix.fromArray(M).multiply(new THREE.Matrix4().makeTranslation(origin[0], origin[1], origin[2]));
    obj.matrixWorldNeedsUpdate = true;
    return true;
  }

  // Any slot from getAccessorySlots(): the mesh under slot.bone at restInverse(bone) * translate(origin)
  // (and a mirrored copy under slot.mirrorBone). inheritScale false (hands, shoes): it follows the
  // bone's position and rotation only, placed every frame (_updatePairs).
  async _attachSlot(slot, id) {
    const key = slot.field;
    this._detach(key);
    const bone = this.bones[slot.bone];
    if (!isEq(id) || !bone || !this.restInverse[slot.bone]) return;
    if (this.character && !CHARACTER_FIT_BONES.has(slot.bone)) return; // hands / shoes are not fitted to custom characters
    try {
      const urls = bloxity.accessoryUrls(key, id) || { mesh: `${cdn()}/items/${slot.dir}/${id}.obj`, texture: `${cdn()}/textures/${slot.dir}/${id}.png` };
      const obj = await this._texturedUrls(urls.mesh, urls.texture);
      if (this.equipped[key] !== id || this.dressed || !this.bones[slot.bone]) return;
      const o = slot.origin || [0, 0, 0];
      const mirror = slot.mirrorBone && this.bones[slot.mirrorBone] ? slot.mirrorBone : null;
      const list = [obj];
      if (mirror) list.push(obj.clone());
      if (slot.inheritScale === false) {
        const T = new THREE.Matrix4().makeTranslation(o[0], o[1], o[2]);
        list.forEach((it, i) => {
          const b = i ? mirror : slot.bone;
          const local = this.restInverse[b].clone();
          if (i && !slot.mirroredFile) local.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
          local.multiply(T);
          it.matrixAutoUpdate = false;
          this.model.add(it);
          this.pairs.push({ key, obj: it, bone: this.bones[b], local, side: i ? -1 : 1, type: slot.type });
        });
      } else {
        list.forEach((it, i) => {
          const b = i ? mirror : slot.bone;
          it.matrixAutoUpdate = false;
          it.userData.accessory = { bone: b, origin: o, mirror: !!i && !slot.mirroredFile };
          this.bones[b].add(it);
          if (!this._fitToCharacter(it, b, o)) this._updateAccessoryMatrix(it);
        });
      }
      this.attachments[key] = list.length > 1 ? list : obj;
    } catch (err) { console.warn(`[avatar] ${slot.type || key} failed`, err); }
  }

  // local = restInverse(bone) * scale(torsoScaleX, 1, 1) (torso bones) * scale(-1, 1, 1) (mirror copy) * translate(origin)
  _updateAccessoryMatrix(obj) {
    const a = obj.userData.accessory;
    if (!a || !this.restInverse[a.bone] || this.character) return;
    const tsx = TORSO_BONES.has(a.bone) ? (this.props.torsoScaleX ?? 1) : 1;
    obj.matrix.copy(this.restInverse[a.bone]).multiply(_m.makeScale(tsx, 1, 1));
    if (a.mirror) obj.matrix.multiply(_m.makeScale(-1, 1, 1));
    obj.matrix.multiply(_m2.makeTranslation(a.origin[0], a.origin[1], a.origin[2]));
    obj.matrixWorldNeedsUpdate = true;
  }

  async _texturedUrls(meshUrl, texUrl) {
    const [obj, tex] = await Promise.all([loadObj(meshUrl), texUrl ? loadPixelTexture(texUrl).catch(() => null) : null]);
    obj.traverse((c) => {
      if (c.isMesh) {
        if (tex) { tex.flipY = true; tex.needsUpdate = true; }
        c.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide });
        c.castShadow = true;
      }
    });
    return obj;
  }

  _updatePairs() {
    if (!this.pairs.length) return;
    const modelInv = _m2.copy(this.model.matrixWorld).invert();
    const p = this.props;
    for (const pr of this.pairs) {
      _m.multiplyMatrices(modelInv, pr.bone.matrixWorld).decompose(_p, _q, _s);
      const shift = pr.type === 'hand'
        ? pr.side * 0.8 * (2 * ((p.shoulderWidth ?? 1) - 1) + 2 * ((p.torsoScaleX ?? 1) - 1))
        : pr.type === 'shoes' ? pr.side * 0.8 * 0.6 * ((p.legOffsetX ?? 1) - 1) : 0;
      _p.x += shift;
      pr.obj.matrix.compose(_p, _q, _one).multiply(pr.local);
      pr.obj.matrixWorldNeedsUpdate = true;
    }
  }

  // ---------------------------------------------------------------------------

  playEmote(id) {
    const e = getEmote(id);
    if (!e?.clip) return;
    this.emote = { clip: e.clip, t: 0, weight: 0 };
  }

  punch() {
    this.punchT = PUNCH_SECONDS;
    this.toolOutT = TOOL_OUT_SECONDS; // the tool comes off the back into the hand for a while
  }

  // Puts an object (built in world units, grip at the origin) into the right hand, and an optional
  // second copy (placed in the root's space) on the back. The hand one shows only while swinging;
  // the rest of the time the tool is carried on the back.
  setTool(object, back = null) {
    this.tool?.parent?.remove(this.tool);
    this.backTool?.parent?.remove(this.backTool);
    // the object turns inside a holder that is fixed to the hand: held up between swings (see update)
    if (object) {
      const holder = new THREE.Group();
      holder.add(object);
      this.toolInner = object;
      object = holder;
    } else this.toolInner = null;
    this.tool = object;
    this.backTool = back;
    if (back) this.root.add(back);
    this.toolPending = !!object;
  }

  // Runs while the rig is in its bind pose, so the tool's rest orientation is the same on any rig:
  // handle pointing forward, blade up, at world size.
  _attachTool() {
    const bone = this.bones.ArmR2_leaf || this.bones.ArmR2 || this.bones.ArmR_Offset;
    if (!bone) return;
    this.root.updateMatrixWorld(true);
    const rootQ = this.root.getWorldQuaternion(new THREE.Quaternion());
    const rootS = this.root.getWorldScale(new THREE.Vector3());
    const boneQ = bone.getWorldQuaternion(new THREE.Quaternion());
    const boneS = bone.getWorldScale(new THREE.Vector3());
    this.tool.quaternion.copy(boneQ.invert().multiply(rootQ));
    this.tool.scale.set(rootS.x / boneS.x, rootS.y / boneS.y, rootS.z / boneS.z);
    this.tool.position.set(0, this.fallback ? -2.4 : 0, 0);
    bone.add(this.tool);
    this.toolPending = false;
  }

  stopEmote() {
    this.emote = null;
  }

  // Put an object in the right hand, where the tool goes (returns false until the rig is ready).
  holdInHand(object) {
    if (!this.tool?.parent) return false;
    object.quaternion.copy(this.tool.quaternion);
    object.scale.copy(this.tool.scale);
    object.position.copy(this.tool.position);
    this.tool.parent.add(object);
    return true;
  }

  _swing(name, angle) {
    const b = this.bones[name];
    const ax = this.lateral[name];
    if (!b || !ax || !angle) return;
    b.quaternion.multiply(_qa.setFromAxisAngle(ax, angle));
  }

  update(dt) {
    if (!this.model) return;
    this.time += dt;
    const t = this.time;
    const p = this.props;
    const h = p.height ?? 1, al = p.armLength ?? 1, hs = p.headScale ?? 1, nh = p.neckHeight ?? 1;
    this.inner.scale.set(WORLD.avatarScale, WORLD.avatarScale * h, WORLD.avatarScale);
    this.headHeight = 6.5 * WORLD.avatarScale * h;

    // reset to bind pose
    for (const [name, d] of Object.entries(this.bind)) {
      const bone = this.bones[name];
      bone.position.copy(d.p);
      bone.quaternion.copy(d.q);
      bone.scale.copy(d.s);
      if (this.fallback) continue;
      if (name.startsWith('Arm')) bone.scale.y = d.s.y * al;
      if (name === 'Neck_Offset') {
        bone.position.y += (h - hs) * d.p.y;
        bone.position.y += this.neckOffsetBindY * (nh - 1) * 0.8;
      }
      if (name === 'Neck1') bone.scale.set(d.s.x * hs, d.s.y * (hs / h), d.s.z * hs);
    }

    if (this.toolPending) this._attachTool();

    const anim = this.anim;
    if (anim !== 'idle' && this.emote) this.emote = null;
    this.holdK += ((this.holding ? 1 : 0) - this.holdK) * Math.min(1, dt * HOLD_BLEND_SPEED);
    const armFree = 1 - this.holdK; // arm swings fade out while the hands hold an egg
    this.toolOutT = Math.max(0, (this.toolOutT || 0) - dt);
    // out on the track the tool stays in the hand; in the Starting Place it goes back on the back
    const inHand = !this.backTool || this.toolOutT > 0 || this.toolOut;
    if (this.tool) this.tool.visible = this.holdK < 0.5 && inHand;
    // Between swings the tool is carried upright, handle up and leaning a little forward, so the
    // blade is held high instead of hanging down into the ground; it swings down into the striking
    // pose for each hit.
    if (this.toolInner) {
      const carry = this.punchT > 0 ? 0 : 1;
      this.carryK = (this.carryK ?? 1) + (carry - (this.carryK ?? 1)) * Math.min(1, dt * (carry ? TOOL_RAISE_SPEED : TOOL_DROP_SPEED));
      this.toolInner.rotation.x = TOOL_CARRY_ANGLE * this.carryK;
    }
    if (this.backTool) this.backTool.visible = !(this.tool?.visible);

    if (anim === 'walk' || anim === 'run') {
      const k = Math.min(1.4, 0.55 + this.speed / 22);
      this.walkPhase += dt * (6 + this.speed * 0.35);
      const s = Math.sin(this.walkPhase) * k;
      this._swing('LegL_Offset', s);
      this._swing('LegR_Offset', -s);
      this._swing('ArmL_Offset', -s * armFree);
      // with a tool in hand the right arm holds it up, steady, instead of swinging it back and forth
      this._swing('ArmR_Offset', this.toolOut && this.tool?.visible ? -0.85 : s * armFree);
    } else if (anim === 'jump' || anim === 'fall') {
      const up = (anim === 'jump' ? -2.9 : -2.5) * armFree;
      this._swing('ArmL_Offset', up);
      this._swing('ArmR_Offset', up);
      this._swing('LegL_Offset', anim === 'jump' ? -0.35 : 0.25);
      this._swing('LegR_Offset', anim === 'jump' ? 0.25 : -0.35);
    } else if (anim === 'ride') {
      // seated on the scooter: thighs forward, shins down to the floorboard, hands on the handlebar
      this._swing('LegL_Offset', -1.0);
      this._swing('LegR_Offset', -1.0);
      this._swing('LegL2', 1.05);
      this._swing('LegR2', 1.05);
      this._swing('ArmL_Offset', -1.05);
      this._swing('ArmR_Offset', -1.05);
      if (this.bones.Spine1) this.bones.Spine1.quaternion.multiply(_qa.setFromAxisAngle(this.lateral.Spine1 || AX_X, 0.08));
    } else if (anim === 'dance') {
      // a party dance: arms pumping overhead in turn, stepping from leg to leg, hips swaying
      const b = t * 6.5;
      this._swing('ArmL_Offset', -2.5 + Math.sin(b) * 0.7);
      this._swing('ArmR_Offset', -2.5 - Math.sin(b) * 0.7);
      this._swing('LegL_Offset', Math.max(0, Math.sin(b)) * -0.55);
      this._swing('LegR_Offset', Math.max(0, -Math.sin(b)) * -0.55);
      if (this.bones.Spine1) this.bones.Spine1.quaternion.multiply(_qa.setFromAxisAngle(AX_Z, Math.sin(b * 0.5) * 0.18));
      if (this.bones.Neck1) this.bones.Neck1.quaternion.multiply(_qa.setFromAxisAngle(AX_X, Math.abs(Math.sin(b)) * 0.2));
    } else if (anim === 'sit') {
      this._swing('LegL_Offset', -1.45);
      this._swing('LegR_Offset', -1.45);
      this._swing('ArmL_Offset', -1.25);
      this._swing('ArmR_Offset', -1.25);
    } else {
      // idle: subtle breathing / sway like the Boxity viewer
      const breathe = Math.sin(t * 1.8) * 0.015;
      const sway = Math.sin(t * 0.7) * 0.015;
      if (this.bones.Spine1) this.bones.Spine1.quaternion.multiply(_qa.setFromAxisAngle(AX_Z, sway));
      if (this.bones.Spine2 && !this.fallback) {
        this.bones.Spine2.scale.x *= 1 + breathe;
        this.bones.Spine2.position.y += breathe * 0.5;
      }
      this._swing('ArmL_Offset', Math.sin(t * 1.2) * 0.03);
      this._swing('ArmR_Offset', this.toolOut && this.tool?.visible ? -0.85 : -Math.sin(t * 1.2) * 0.03);

      if (this.emote) {
        const e = this.emote;
        e.t += dt;
        e.weight = Math.min(1, e.weight + dt / 0.1);
        if (!applyEmote(e.clip, e.t, this.bones, e.weight)) this.emote = null;
      }
    }

    if (this.holdK > 0.001) {
      const bob = this.anim === 'walk' ? Math.sin(this.walkPhase * 2) * 0.06 : 0;
      const ang = this.holdAngle ?? HOLD_ARM_ANGLE; // holdAngle: a pose of its own (e.g. -3 = straight up, for NPCs)
      this._swing('ArmL_Offset', (ang + bob) * this.holdK);
      this._swing('ArmR_Offset', (ang + bob) * this.holdK);
    }

    if (this.punchT > 0) {
      this.punchT = Math.max(0, this.punchT - dt);
      this._swing('ArmR_Offset', -Math.sin((this.punchT / PUNCH_SECONDS) * Math.PI) * 2.3);
    }

    this.root.updateMatrixWorld(true);
    for (const a of Object.values(this.attachments)) {
      for (const it of Array.isArray(a) ? a : [a]) if (it.userData.accessory) this._updateAccessoryMatrix(it);
    }
    this._updatePairs();
  }

  dispose() {
    try { this.dressed?.dispose(); } catch {}
    this.dressed = null;
    this.root.parent?.remove(this.root);
    this.root.traverse((o) => {
      if (o.isMesh && !o.isSkinnedMesh) o.geometry?.dispose?.();
    });
  }
}
