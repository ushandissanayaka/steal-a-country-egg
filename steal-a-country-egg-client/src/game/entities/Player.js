// The local player: a Bloxity avatar, walking with WASD / the joystick relative
// to the camera, jumping with Space. Slower while wading through the canal.

import * as THREE from 'three';
import { BloxityAvatar } from './BloxityAvatar.js';
import { createNameTag } from './NameTag.js';

const JUMP_VELOCITY = 38;
const TAG_HEIGHT = 5.9;

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class LocalPlayer {
  constructor({ name, x, z, equipped, proportions, skinUrl, outfitKey }) {
    this.avatar = new BloxityAvatar({ equipped, proportions, skinUrl, outfitKey });
    this.root = new THREE.Group();
    this.root.add(this.avatar.root);
    this.setName(name);
    this.body = { pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), radius: 1.3, grounded: true };
    this.ry = Math.PI; // facing north, towards the track
    this.walkSpeed = 30;
    this.slow = false;
    this.rideHeight = 0;  // riding a pet: how high its back is
    this.rideSpeed = 34;
    this.deadT = 0;       // caught by a guardian: lying on the ground until it runs out
    this.frozenT = 0;     // a leg caught in a trap: can't walk until it runs out
    this.root.position.copy(this.body.pos);
  }

  setName(name) {
    if (this.tag && this.name === name) return;
    if (this.tag) this.root.remove(this.tag);
    this.name = name;
    this.tag = createNameTag(name);
    this.tag.position.y = TAG_HEIGHT;
    this.root.add(this.tag);
  }

  update(dt, input, cameraYaw, physics, world) {
    if (this.deadT > 0) {
      // knocked flat on your back, then up again where you fell
      this.deadT = Math.max(0, this.deadT - dt);
      const fall = this.deadT > 0.4 ? Math.min(1, (2.4 - this.deadT) / 0.3) : this.deadT / 0.4;
      this.avatar.root.rotation.x = -fall * Math.PI / 2;
      this.avatar.root.position.y = fall * 0.6;
      // a knock (a bat) sends you flying: you sail on, slowing, and skid to a stop on the ground (it
      // used to stop you dead on the spot, so being batted never threw you anywhere)
      const drag = Math.exp(-dt * (this.body.grounded ? 6 : 0.8));
      this.body.vel.x *= drag;
      this.body.vel.z *= drag;
      // tumbling through the air after an egg was knocked off your head
      this.spinT = Math.max(0, (this.spinT || 0) - dt);
      this.avatar.root.rotation.y = this.spinT > 0 ? this.avatar.root.rotation.y + dt * 22 * Math.min(1, this.spinT * 2) : 0;
      physics.step(this.body, dt);
      this.root.position.copy(this.body.pos);
      this.avatar.anim = 'idle';
      this.avatar.update(dt);
      return;
    }
    this.avatar.root.rotation.x = 0;
    this.avatar.root.rotation.y = 0;
    this.avatar.root.position.y = 0;
    this.frozenT = Math.max(0, (this.frozenT || 0) - dt);
    const frozen = this.frozenT > 0;
    const move = frozen ? { x: 0, y: 0 } : input.moveVector();
    const fx = -Math.sin(cameraYaw), fz = -Math.cos(cameraYaw);
    const rx = Math.cos(cameraYaw), rz = -Math.sin(cameraYaw);
    let wx = fx * move.y + rx * move.x;
    let wz = fz * move.y + rz * move.x;
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }

    const wading = this.body.grounded && this.body.pos.y < 0.5 && world?.inWater(this.body.pos.x, this.body.pos.z);
    const speed = (this.rideHeight ? this.rideSpeed : this.walkSpeed) * (this.slow ? 0.5 : 1) * (wading && !this.rideHeight ? 0.55 : 1) * (this.speedBoost || 1);
    const k = 1 - Math.exp(-dt * (this.body.grounded ? 18 : 6));
    this.body.vel.x += (wx * speed - this.body.vel.x) * k;
    this.body.vel.z += (wz * speed - this.body.vel.z) * k;

    if (input.consumeJump() && this.body.grounded && !frozen) {
      this.body.vel.y = JUMP_VELOCITY;
      this.body.grounded = false;
    }

    const wasAir = !this.body.grounded, fallV = -this.body.vel.y, air = this.airT || 0;
    physics.step(this.body, dt);
    // landing after a jump (or a drop): tell the game, so magic bursts out over the ground
    if (wasAir && this.body.grounded && air > 0.25 && !this.rideHeight) this.onLand?.(this.body.pos, fallV / JUMP_VELOCITY);
    this.airT = this.body.grounded ? 0 : air + dt;
    if (len > 0.05) this.ry = lerpAngle(this.ry, Math.atan2(wx, wz), 1 - Math.exp(-dt * 14));

    const moving = Math.hypot(this.body.vel.x, this.body.vel.z);
    let anim = 'idle';
    if (!this.body.grounded) anim = this.body.vel.y > 0 ? 'jump' : 'fall';
    else if (moving > 0.8 && len > 0) anim = 'walk';
    // on your treadmill's belt: you run on the spot, facing the way it runs
    const milling = this.treadmill && this.body.grounded && len < 0.05;
    if (milling) { anim = 'run'; this.ry = lerpAngle(this.ry, this.treadmill.ry, 1 - Math.exp(-dt * 10)); }

    this.root.position.copy(this.body.pos);
    if (wading && !this.rideHeight) this.root.position.y -= 0.35; // up to the ankles in the water
    if (this.rideHeight) { this.root.position.y += this.rideHeight - 1.2; anim = 'ride'; } // sitting on the pet's back
    this.root.rotation.y = this.ry;
    this.avatar.toolOut = true;
    this.avatar.anim = anim;
    this.avatar.speed = milling ? 28 : moving;
    this.avatar.update(dt);
  }

  dispose() {
    this.root.parent?.remove(this.root);
    this.avatar.dispose();
  }
}
