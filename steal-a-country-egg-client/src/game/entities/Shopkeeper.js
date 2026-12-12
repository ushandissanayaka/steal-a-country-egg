// Bloxity characters standing in the Starting Place: the shopkeepers behind the stalls' counters
// (a Santa in the Christmas Shop, a hooded trader in the Trails Shop, a trader in a suit at the Sell
// stall) and the one holding the King Egg up over their head.
//
// Each is the Bloxity base character (BloxityAvatar) idling, with a costume of blocks on top. The
// costume is built in the character's model units (avatar.inner: feet at 0, the top of the head at
// about 6.5, facing +z), so it lines up with the body whatever size the character is drawn at.

import * as THREE from 'three';
import { BloxityAvatar } from './BloxityAvatar.js';
import { Voxels } from '../util/bake.js';

// The body in model units (the base character is R6-like): legs 0-2.4, torso 2.4-4.8 (2 wide,
// 1 deep), head 4.8-6.5 (about 1.6 cube), arms beside the torso.
const TORSO = { y0: 2.4, y1: 4.8, w: 2.1, d: 1.1 };
const HEAD = { y0: 4.8, y1: 6.4, w: 1.65 };

const COSTUMES = {
  // Santa: a red coat with white fur trim and a black belt with a gold buckle, a white beard and
  // moustache, and a red hat with a white brim and pom-pom flopping to one side
  santa(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#d8202a');
    v.box(0, y0 - 0.15, 0, w + 0.3, 0.4, d + 0.3, '#ffffff');               // the coat's hem
    v.box(0, y0 + 0.75, 0, w + 0.28, 0.35, d + 0.28, '#1a1a1a');            // the belt
    v.box(0, y0 + 0.7, d / 2 + 0.16, 0.55, 0.45, 0.06, '#ffc928');           // its buckle
    v.box(0, y0 + 1.1, d / 2 + 0.11, 0.35, y1 - y0 - 1.1, 0.04, '#ffffff');  // the fur down the front
    const H = HEAD;
    v.box(0, H.y0 - 0.25, H.w / 2 + 0.05, H.w + 0.1, 0.95, 0.35, '#f4f4f4'); // the beard
    v.box(0, H.y0 - 0.55, H.w / 2 + 0.02, H.w - 0.4, 0.4, 0.3, '#ffffff');
    v.box(0, H.y0 + 0.55, H.w / 2 + 0.1, 0.9, 0.22, 0.12, '#ffffff');        // the moustache
    v.box(0, H.y1 - 0.15, 0, H.w + 0.3, 0.4, H.w + 0.3, '#ffffff');          // the hat's brim
    v.box(0, H.y1 + 0.25, -0.05, H.w, 0.6, H.w, '#d8202a');
    v.box(0.1, H.y1 + 0.85, -0.2, H.w - 0.5, 0.5, H.w - 0.5, '#d8202a', { rz: -0.25 });
    v.box(0.55, H.y1 + 1.2, -0.3, 0.6, 0.45, 0.6, '#d8202a', { rz: -0.6 });
    v.box(0.95, H.y1 + 1.05, -0.3, 0.5, 0.5, 0.5, '#ffffff');                // the pom-pom
  },
  // a trader in a black hooded cloak with a dark face mask
  hooded(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.6, 0, w + 0.3, y1 - y0 + 0.6, d + 0.3, '#1c1c22');
    v.box(0, y0 + 0.2, d / 2 + 0.16, 0.3, y1 - y0 - 0.4, 0.04, '#3a3a46');
    const H = HEAD;
    v.box(0, H.y0 - 0.05, -0.1, H.w + 0.35, H.y1 - H.y0 + 0.4, H.w + 0.25, '#1c1c22'); // the hood
    v.box(0, H.y0 + 0.15, H.w / 2 + 0.03, H.w - 0.2, 0.7, 0.1, '#2a2a33');           // the mask
    v.box(-0.35, H.y0 + 0.95, H.w / 2 + 0.03, 0.35, 0.16, 0.1, '#ffffff');            // eyes in the gap
    v.box(0.35, H.y0 + 0.95, H.w / 2 + 0.03, 0.35, 0.16, 0.1, '#ffffff');
  },
  // a trader in a navy suit with a white shirt and a red tie, and neat brown hair
  suit(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#1f2f6a');
    v.box(0, y0 + 0.9, d / 2 + 0.11, 0.7, y1 - y0 - 0.9, 0.04, '#ffffff');   // the shirt in the V
    v.box(0, y0 + 0.7, d / 2 + 0.14, 0.24, y1 - y0 - 0.8, 0.04, '#d8202a');  // the tie
    for (const s of [-1, 1]) v.box(s * 0.35, y0 + 1.5, d / 2 + 0.12, 0.25, 1.4, 0.05, '#16224f', { rz: s * 0.35 }); // lapels
    const H = HEAD;
    v.box(0, H.y1 - 0.25, -0.1, H.w + 0.1, 0.45, H.w + 0.05, '#7a4a22');     // hair
    v.box(0, H.y1 - 0.9, -H.w / 2 - 0.02, H.w + 0.1, 0.9, 0.2, '#7a4a22');
  },
  // the Europe stage's guard: a white shirt, brown leather shorts with braces, long socks and a green
  // alpine hat with a red feather
  alpine(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#f4f2ea');
    v.box(0, 1.1, 0, w + 0.18, y0 - 0.9, d + 0.18, '#7a4a22');               // the leather shorts
    v.box(0, 0, 0, w + 0.12, 1.15, d + 0.12, '#f0ead8');                     // long socks
    v.box(0, 0, 0.05, w + 0.16, 0.4, d + 0.3, '#3a2414');                     // shoes
    for (const s of [-1, 1]) {
      v.box(s * 0.5, y0, d / 2 + 0.12, 0.28, y1 - y0, 0.06, '#5a3418');      // braces, front
      v.box(s * 0.5, y0, -d / 2 - 0.12, 0.28, y1 - y0, 0.06, '#5a3418');     // and back
    }
    v.box(0, y0 + 1.5, d / 2 + 0.14, 1.3, 0.28, 0.06, '#5a3418');             // the strap across
    const H = HEAD;
    v.box(0, H.y1 - 0.15, 0, H.w + 0.7, 0.22, H.w + 0.7, '#2f6a3a');         // the hat's brim
    v.box(0, H.y1, 0, H.w - 0.1, 0.8, H.w - 0.1, '#2f6a3a');
    v.box(0, H.y1, 0, H.w, 0.22, H.w, '#d8202a');                            // its band
    v.box(0.75, H.y1 + 0.3, -0.2, 0.12, 1.1, 0.25, '#e8322e', { rz: -0.4 }); // the feather
  },
  // the North America stage's guard: a cowboy in a blue shirt and jeans, a red bandana, a gold star,
  // a belt with a big buckle, boots and a wide brown hat
  cowboy(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#3a6ab8');
    v.box(0, 0, 0, w + 0.15, y0 - 0.1, d + 0.15, '#2a4a8a');                  // jeans
    v.box(0, 0, 0.05, w + 0.2, 0.7, d + 0.35, '#6a3a1a');                     // boots
    v.box(0, y0 - 0.1, 0, w + 0.26, 0.38, d + 0.26, '#5a3418');               // the belt
    v.box(0, y0 - 0.15, d / 2 + 0.16, 0.6, 0.48, 0.06, '#ffc928');            // its buckle
    v.box(0, y1 - 0.55, d / 2 + 0.13, 1.4, 0.55, 0.06, '#d8202a');            // the bandana
    v.box(0, y1 - 1.0, d / 2 + 0.14, 0.5, 0.5, 0.06, '#d8202a', { rz: Math.PI / 4 });
    v.box(-0.55, y0 + 1.2, d / 2 + 0.14, 0.42, 0.42, 0.06, '#ffd23a', { rz: Math.PI / 4 }); // the star
    v.box(-0.55, y0 + 1.2, d / 2 + 0.15, 0.42, 0.42, 0.06, '#ffd23a');
    const H = HEAD;
    v.box(0, H.y1 - 0.2, 0, H.w + 1.6, 0.2, H.w + 1.2, '#8a5a2a');           // the wide brim
    for (const s of [-1, 1]) v.box(s * (H.w / 2 + 0.7), H.y1 - 0.1, 0, 0.3, 0.3, H.w + 1.2, '#8a5a2a'); // turned up sides
    v.box(0, H.y1, 0, H.w - 0.1, 1.0, H.w - 0.2, '#8a5a2a');
    v.box(0, H.y1 + 0.85, 0, 0.3, 0.2, H.w - 0.3, '#6a4220');                 // the dent on top
    v.box(0, H.y1, 0, H.w, 0.24, H.w - 0.1, '#3a2414');                       // its band
  },
  // the South America stage's guard: a yellow football shirt with green trim, blue shorts, white
  // socks and black boots
  footballer(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#ffdf00');
    v.box(0, y1 - 0.3, 0, 1.2, 0.35, d + 0.26, '#009c3b');                    // the collar
    v.box(0, y0 - 0.1, 0, w + 0.24, 0.3, d + 0.24, '#009c3b');                // the hem
    v.box(0, y0 + 0.9, -d / 2 - 0.12, 0.35, 1.1, 0.06, '#009c3b');            // a 1 on the back
    v.box(0.55, y0 + 0.9, -d / 2 - 0.12, 0.55, 1.1, 0.06, '#009c3b');         // and a 0
    v.box(0.55, y0 + 1.15, -d / 2 - 0.13, 0.25, 0.6, 0.06, '#ffdf00');
    v.box(0, 1.2, 0, w + 0.18, y0 - 1.1, d + 0.18, '#1a3fa8');                // shorts
    v.box(0, 0, 0, w + 0.12, 1.25, d + 0.12, '#ffffff');                       // socks
    v.box(0, 0, 0.05, w + 0.16, 0.4, d + 0.3, '#1a1a1a');                     // boots
    const H = HEAD;
    v.box(0, H.y1 - 0.3, -0.05, H.w + 0.1, 0.5, H.w + 0.05, '#2a1a10');      // short dark hair
    v.box(0, H.y1 - 0.9, -H.w / 2 - 0.03, H.w + 0.1, 0.8, 0.2, '#2a1a10');
  },
  // the East Asia stage's guard: a ninja all in black, a red sash, a hood with a slit for the eyes and
  // a red headband whose tails fly out behind
  ninja(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#1c1c24');
    for (const s of [-1, 1]) v.box(s * 0.3, y0 + 0.4, d / 2 + 0.12, 0.9, y1 - y0 - 0.4, 0.05, '#26262f', { rz: s * 0.5 }); // the wrap
    v.box(0, y0 + 0.1, 0, w + 0.28, 0.45, d + 0.28, '#d8202a');               // the sash
    v.box(0.7, y0 - 0.5, -d / 2 - 0.15, 0.3, 0.8, 0.08, '#d8202a');            // its knot hanging
    v.box(0, 0, 0, w + 0.15, y0 - 0.1, d + 0.15, '#1c1c24');                    // trousers
    v.box(0, 0, 0.05, w + 0.2, 0.9, d + 0.3, '#2a2a34');                        // wrapped shins
    const H = HEAD;
    v.box(0, H.y0 - 0.05, -0.05, H.w + 0.2, H.y1 - H.y0 + 0.15, H.w + 0.15, '#1c1c24'); // the hood
    v.box(0, H.y0 + 0.75, H.w / 2 + 0.06, H.w - 0.15, 0.45, 0.05, '#f0c8a0');   // the eyes' slit
    for (const s of [-1, 1]) v.box(s * 0.38, H.y0 + 0.85, H.w / 2 + 0.09, 0.26, 0.22, 0.05, '#1a1a1a');
    v.box(0, H.y0 + 1.25, 0, H.w + 0.28, 0.28, H.w + 0.24, '#d8202a');         // the headband
    for (const s of [-1, 1]) v.box(s * 0.25, H.y0 + 0.9, -H.w / 2 - 0.5, 0.2, 0.2, 1, '#d8202a', { rx: 0.5, ry: s * 0.4 });
  },
  // the Southeast Asia stage's guard: a Thai boxer in a red vest, wide blue satin shorts with a red
  // waistband and gold trim, and the white and red cord ring round the head
  muaythai(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#d8202a');
    v.box(0, y1 - 0.35, d / 2 + 0.11, 0.9, 0.3, 0.04, '#f4f0e8');                // the vest's neck
    v.box(0, 1, 0, w + 0.4, y0 - 0.9, d + 0.4, '#1f4fd0');                       // shorts
    v.box(0, y0 - 0.45, 0, w + 0.46, 0.45, d + 0.46, '#d8202a');                 // the waistband
    v.box(0, 1, 0, w + 0.44, 0.2, d + 0.44, '#ffc928');                          // gold trim on the hem
    for (const s of [-1, 1]) v.box(s * 0.55, 1.4, d / 2 + 0.22, 0.3, 0.6, 0.04, '#ffc928');
    v.box(0, 0, 0.05, w + 0.15, 0.5, d + 0.25, '#d8c8a8');                       // ankle wraps
    const H = HEAD;
    v.box(0, H.y0 + 1.05, 0, H.w + 0.24, 0.3, H.w + 0.24, '#f4f0e8');           // the mongkhon
    for (let k = 0; k < 4; k++) v.box(-0.6 + k * 0.4, H.y0 + 1.07, H.w / 2 + 0.13, 0.16, 0.26, 0.04, '#d8202a');
    v.box(0, H.y0 + 1.2, -H.w / 2 - 0.4, 0.25, 0.25, 0.8, '#f4f0e8', { rx: 0.4 }); // its tail
  },
  // the North Africa stage's guard: a desert traveller in a long cream robe to the ankles with a
  // brown sash, sandals, and a head cloth wound round the head and over the face, leaving a slit for
  // the eyes, held by a black cord
  desert(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, 0.3, 0, w + 0.3, y1 - 0.2, d + 0.3, '#f2ead6');                     // the robe
    v.box(0, 0.3, 0, w + 0.36, 0.3, d + 0.36, '#d8ccb0');                       // its hem
    v.box(0, y0 + 0.5, 0, w + 0.38, 0.4, d + 0.38, '#8a5a32');                  // the sash
    v.box(0, y1 - 0.4, d / 2 + 0.16, 0.25, 1.2, 0.04, '#c8b890');                // the robe's opening
    v.box(0, 0, 0.1, w + 0.2, 0.3, d + 0.4, '#6a4428');                         // sandals
    const H = HEAD;
    v.box(0, H.y0 - 0.1, -0.05, H.w + 0.24, H.y1 - H.y0 + 0.3, H.w + 0.2, '#ece4d0'); // the head cloth
    v.box(0, H.y0 - 0.1, H.w / 2 + 0.08, H.w + 0.2, 0.75, 0.1, '#d8ccb0');      // over the face
    v.box(0, H.y0 + 0.7, H.w / 2 + 0.07, H.w - 0.2, 0.42, 0.05, '#c89870');      // the eyes' slit
    for (const s of [-1, 1]) v.box(s * 0.38, H.y0 + 0.78, H.w / 2 + 0.1, 0.26, 0.24, 0.05, '#1a1a1a');
    v.box(0, H.y1 - 0.1, 0, H.w + 0.34, 0.3, H.w + 0.3, '#1a1a1a');             // the cord
    v.box(0, H.y0 - 0.6, -H.w / 2 - 0.12, H.w + 0.1, 1.6, 0.2, '#ece4d0');      // the cloth down the back
  },
  // the Africa stage's guard: a safari ranger in a khaki shirt with chest pockets, olive shorts, a
  // belt, long socks and brown boots, and a wide-brimmed bush hat with a leopard-print band
  ranger(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#c8b07a');
    for (const s of [-1, 1]) {
      v.box(s * 0.55, y0 + 1.2, d / 2 + 0.12, 0.65, 0.6, 0.06, '#b49a64');      // the pockets
      v.box(s * 0.55, y0 + 1.75, d / 2 + 0.13, 0.7, 0.15, 0.06, '#9a8250');
    }
    v.box(0, y1 - 0.35, d / 2 + 0.11, 1, 0.3, 0.05, '#b49a64');                  // the collar
    v.box(0, y0 - 0.1, 0, w + 0.26, 0.3, d + 0.26, '#5a3a1e');                   // the belt
    v.box(0, y0 - 0.1, d / 2 + 0.14, 0.4, 0.3, 0.05, '#c8a030');
    v.box(0, 1.3, 0, w + 0.18, y0 - 1.4, d + 0.18, '#6a7040');                   // shorts
    v.box(0, 0.5, 0, w + 0.12, 0.8, d + 0.12, '#c8b07a');                         // long socks
    v.box(0, 0, 0.05, w + 0.18, 0.55, d + 0.3, '#5a3a1e');                       // boots
    const H = HEAD;
    v.box(0, H.y1 - 0.15, 0, H.w + 1.3, 0.18, H.w + 1.3, '#a88a58');            // the hat's brim
    v.box(0, H.y1 - 0.1, 0, H.w + 0.12, 0.7, H.w + 0.12, '#b8996a');
    v.box(0, H.y1 - 0.05, 0, H.w + 0.16, 0.25, H.w + 0.16, '#e0a840');          // its band
    for (let k = 0; k < 6; k++) v.box(-0.7 + k * 0.28, H.y1 - 0.02, H.w / 2 + 0.1, 0.12, 0.18, 0.04, '#3a2414');
  },
  // the Oceania stage's guard: a lifeguard in a yellow shirt with a red top half, red board shorts,
  // and a red and yellow cap pulled down
  lifeguard(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#ffd21f');
    v.box(0, y0 + 1.2, 0, w + 0.24, y1 - y0 - 1.2, d + 0.24, '#d8202a');
    v.box(0, y0 + 0.4, d / 2 + 0.13, 1.4, 0.35, 0.05, '#d8202a');                // a stripe on the yellow
    v.box(0, 1.1, 0, w + 0.22, y0 - 1.1, d + 0.22, '#d8202a');                   // board shorts
    for (const s of [-1, 1]) v.box(s * (w / 2 + 0.12), 1.3, 0, 0.05, y0 - 1.5, 0.4, '#ffd21f');
    v.box(0, 0, 0.1, w + 0.1, 0.25, d + 0.4, '#3a8ad8');                         // thongs
    const H = HEAD;
    v.box(0, H.y1 - 0.3, 0, H.w + 0.14, 0.55, H.w + 0.14, '#d8202a');           // the cap
    v.box(0, H.y1 - 0.05, 0, H.w + 0.16, 0.25, H.w * 0.5, '#ffd21f');
    v.box(0, H.y1 - 0.28, H.w / 2 + 0.5, H.w - 0.2, 0.15, 0.9, '#d8202a');       // its peak
  },
  // the South Asia stage's guard: a long white kurta to the knees with gold buttons, a saffron stole
  // over one shoulder, white trousers, brown sandals, and a saffron turban wound round the head
  kurta(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, 1.2, 0, w + 0.24, y1 - 1.3, d + 0.24, '#f8f6ee');                  // the kurta
    for (let k = 0; k < 3; k++) v.box(0, y1 - 0.6 - k * 0.45, d / 2 + 0.14, 0.18, 0.18, 0.05, '#e0b030');
    v.box(0.35, y0 + 0.2, d / 2 + 0.15, 0.55, y1 - y0 - 0.2, 0.06, '#ff9933', { rz: 0.45 }); // the stole
    v.box(0.35, y0 + 0.2, -d / 2 - 0.15, 0.55, y1 - y0 - 0.2, 0.06, '#ff9933', { rz: -0.45 });
    v.box(0, 0.3, 0, w + 0.12, 1, d + 0.12, '#f0ece0');                          // trousers
    v.box(0, 0, 0.1, w + 0.1, 0.3, d + 0.4, '#8a5a32');                          // sandals
    const H = HEAD;
    v.box(0, H.y1 - 0.45, -0.05, H.w + 0.3, 0.9, H.w + 0.3, '#ff9933');         // the turban
    v.box(0, H.y1 + 0.4, -0.1, H.w + 0.1, 0.4, H.w, '#ff8a1a');
    for (let k = 0; k < 3; k++) v.box(-0.4 + k * 0.4, H.y1 - 0.2 + k * 0.2, H.w / 2 + 0.17, 0.5, 0.15, 0.05, '#e86a10', { rz: 0.5 });
    v.box(0, H.y1 + 0.3, H.w / 2 + 0.12, 0.3, 0.3, 0.08, '#e83a3a');            // its jewel
  },
  // the West Asia stage's guard: a long white robe to the ankles, a red and white checked head cloth
  // falling to the shoulders, held by a black double cord, and sandals
  arab(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, 0.3, 0, w + 0.3, y1 - 0.2, d + 0.3, '#fbfaf6');                     // the robe
    v.box(0, y1 - 0.5, d / 2 + 0.17, 0.2, 1, 0.05, '#e8e4dc');
    v.box(0, 0, 0.1, w + 0.2, 0.3, d + 0.4, '#8a5a32');
    const H = HEAD;
    v.box(0, H.y1 - 0.15, -0.05, H.w + 0.24, 0.45, H.w + 0.22, '#ffffff');      // the head cloth
    for (const s of [-1, 1]) v.box(s * (H.w / 2 + 0.13), H.y0 - 0.9, -0.1, 0.12, H.y1 - H.y0 + 0.8, H.w + 0.1, '#ffffff');
    v.box(0, H.y0 - 0.9, -H.w / 2 - 0.13, H.w + 0.3, H.y1 - H.y0 + 0.8, 0.12, '#ffffff');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      if ((i + j) % 2) continue;
      v.box(-0.8 + i * 0.4, H.y1 + 0.03, -0.6 + j * 0.5, 0.25, 0.06, 0.25, '#d8202a');
      v.box(-0.8 + i * 0.4, H.y0 - 0.4 + j * 0.5, -H.w / 2 - 0.2, 0.25, 0.25, 0.05, '#d8202a');
    }
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) if (j % 2) v.box(s * (H.w / 2 + 0.2), H.y0 - 0.6 + j * 0.5, -0.4, 0.05, 0.25, 0.25, '#d8202a');
    v.box(0, H.y1 + 0.05, 0, H.w + 0.36, 0.22, H.w + 0.34, '#1a1a1a');          // the cords
    v.box(0, H.y1 + 0.32, 0, H.w + 0.3, 0.2, H.w + 0.28, '#1a1a1a');
  },
  // the Arctic stage's guard: an icy-blue parka with a white fur trim round the hem and a knitted
  // Nordic band across the chest, dark snow trousers, boots, and a blue bobble hat with a white band
  parka(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, 0.9, 0, w + 0.34, y1 - 0.8, d + 0.34, '#4ab0e8');                   // the parka
    v.box(0, 0.8, 0, w + 0.42, 0.45, d + 0.42, '#ffffff');                      // fur trim
    v.box(0, y1 - 0.15, 0, w + 0.4, 0.4, d + 0.4, '#ffffff');
    v.box(0, y1 - 1.3, 0, w + 0.38, 0.55, d + 0.38, '#e8f4ff');                 // the knitted band
    for (let i = 0; i < 6; i++) v.box(-1 + i * 0.4, y1 - 1.2, d / 2 + 0.2, 0.2, 0.3, 0.05, i % 2 ? '#d8202a' : '#2a5ab8');
    v.box(0, y0 - 0.2, d / 2 + 0.18, 0.14, y1 - y0 - 0.9, 0.05, '#2a7ab8');      // its zip
    v.box(0, 0.2, 0, w + 0.14, 0.9, d + 0.14, '#2a3a5a');                       // snow trousers
    v.box(0, 0, 0.1, w + 0.24, 0.45, d + 0.5, '#5a3a22');                       // boots
    const H = HEAD;
    v.box(0, H.y1 - 0.5, 0, H.w + 0.18, 0.9, H.w + 0.18, '#2a6ad8');           // the bobble hat
    v.box(0, H.y1 - 0.6, 0, H.w + 0.26, 0.35, H.w + 0.26, '#ffffff');
    v.box(0, H.y1 + 0.4, 0, 0.6, 0.6, 0.6, '#ffffff');
  },
  // a player in a sky-blue hoodie and grey jeans with a red cap (the one lifting the King Egg)
  hoodie(v) {
    const { y0, y1, w, d } = TORSO;
    v.box(0, y0 - 0.1, 0, w + 0.2, y1 - y0 + 0.1, d + 0.2, '#5aa8e8');
    v.box(0, y0 + 0.2, d / 2 + 0.11, 1.2, 0.7, 0.04, '#4a90d0');             // the front pocket
    v.box(0.2, y0 + 1.3, d / 2 + 0.12, 0.35, 0.6, 0.04, '#ffd21f', { rz: 0.4 }); // a lightning bolt
    v.box(0, 0, 0, w + 0.15, y0 - 0.1, d + 0.15, '#7a8a9a');                  // jeans
    const H = HEAD;
    v.box(0, H.y1 - 0.25, 0, H.w + 0.12, 0.45, H.w + 0.12, '#d8202a');       // the cap
    v.box(0, H.y1 - 0.2, H.w / 2 + 0.45, H.w - 0.2, 0.15, 0.8, '#b81a22');   // its peak
  },
};

// A character standing at (x, y, z) in world units, facing `facing` (0 = +z), drawn `scale` times
// the player's size. costume: a key of COSTUMES. holdUp: arms raised straight up (to hold
// something over the head). carry: an object to hold over the head, in model units above the head.
// Returns { root, avatar, update(dt) }.
export function addShopkeeper(scene, { x, y = 0, z, facing = 0, scale = 1.8, costume = null, holdUp = false, carry = null }) {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = facing;
  root.scale.setScalar(scale);
  scene.add(root);
  const avatar = new BloxityAvatar({});
  avatar.anim = 'idle';
  root.add(avatar.root);
  if (holdUp) { avatar.holding = true; avatar.holdAngle = -3.05; }

  if (costume && COSTUMES[costume]) {
    const v = new Voxels();
    COSTUMES[costume](v);
    const mesh = v.mesh({ flat: true });
    mesh.castShadow = true;
    avatar.inner.add(mesh);
  }
  if (carry) {
    carry.position.y = HEAD.y1 + 0.7;
    avatar.inner.add(carry);
  }
  // until the character's model has loaded, its costume and what it carries stay hidden
  avatar.inner.visible = false;
  avatar.ready?.then?.(() => { avatar.inner.visible = true; }).catch?.(() => {});

  let t = 0;
  return {
    root, avatar,
    update(dt) {
      t += dt;
      avatar.update(dt);
      if (carry) carry.position.y = HEAD.y1 + 0.7 + Math.sin(t * 2.2) * 0.08; // held up, bobbing a little
    },
  };
}
