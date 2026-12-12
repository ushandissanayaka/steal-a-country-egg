// What every client in a room sees of every player: where they are, how they look, which frame is
// theirs, what they are riding and the pets standing in their frame. (Each player's guardian chase
// is not shared: everyone sees only their own guardian.)

import { Schema, MapSchema, defineTypes } from '@colyseus/schema';

export class PlayerState extends Schema {
  constructor() {
    super();
    this.name = ''; this.pfp = ''; this.plot = -1;
    this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.anim = 'idle';
    this.ride = '';   // JSON { name, scale } of the pet being ridden, or ''
    this.look = '';   // JSON of the Boxity equipped ids (never URLs)
    this.pets = '';   // JSON [{ name, scale, x, z }] standing in their frame
    this.penLevel = 1; // their frame's level (how high it stands, its colours)
    this.bell = 0;     // their dumbbell's level
    this.gear = ''; // the aura they wear
    this.tool = '';
    this.carry = ''; // the egg held over their head: '<zone>:<egg kind>' or '' // what is in their hand: '' | 'bat:<skin>' | 'trap'
  }
}
defineTypes(PlayerState, {
  name: 'string', pfp: 'string', plot: 'number',
  x: 'number', y: 'number', z: 'number', ry: 'number', anim: 'string',
  ride: 'string', look: 'string', pets: 'string', penLevel: 'number', bell: 'number', gear: 'string', tool: 'string', carry: 'string',
});

export class RoomState extends Schema {
  constructor() { super(); this.players = new MapSchema(); }
}
defineTypes(RoomState, { players: { map: PlayerState } });
