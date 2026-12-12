// The egg paddock every country stage has: a floor of pale sand behind a wooden fence, open in the
// middle of the side by the path, and an orange sign beside the opening showing the strength its eggs
// want. Returns { spots, labelSigns } for the stage to hand back.

import { makeTextPlane } from '../util/canvasText.js';

const signLines = (need) => [
  { text: `💪 ${need}`, size: 64, fill: '#ffffff', stroke: 'rgba(20,40,120,0.9)' },
  { text: 'Recommended', size: 40, fill: '#fff4c8', stroke: 'rgba(90,40,0,0.9)' },
];

function fenceRun(v, ax, az, bx, bz, post, rail) {
  const len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.box(ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.9, 3.6, 0.9, post, { ry });
  }
  for (const y of [1.2, 2.7]) v.box((ax + bx) / 2, y, (az + bz) / 2, len + 0.4, 0.55, 0.4, rail, { ry });
}

// p: { x0, x1, z0, z1 } (x0 the side by the path). colors: { floor, edge, post, rail }.
export function buildPaddock(v, scene, physics, zone, p, colors = {}) {
  const { floor = '#fff4dc', edge = '#f0dcb0', post = '#8a5228', rail = '#a8683a' } = colors;
  const { x0, x1, z0, z1 } = p, cz = (z0 + z1) / 2;
  v.box((x0 + x1) / 2, 0, cz, x1 - x0 + 2, 0.1, z1 - z0 + 2, edge);
  v.box((x0 + x1) / 2, 0, cz, x1 - x0, 0.14, z1 - z0, floor);
  fenceRun(v, x0, z0, x1, z0, post, rail);
  fenceRun(v, x0, z1, x1, z1, post, rail);
  fenceRun(v, x1, z0, x1, z1, post, rail);
  fenceRun(v, x0, z0, x0, cz - 7, post, rail);
  fenceRun(v, x0, cz + 7, x0, z1, post, rail);

  const sx = x0 - 4, sz = z1 - 5;
  for (const dz of [-2.4, 2.4]) v.box(sx, 0, sz + dz, 0.8, 5.6, 0.8, '#a05a26');
  v.box(sx, 3.2, sz, 0.6, 3.8, 7, '#f0a030');
  v.box(sx, 7, sz, 0.8, 0.35, 7.4, '#c87a1a');
  v.box(sx, 3, sz, 0.8, 0.35, 7.4, '#c87a1a');
  physics.addCircle(sx, sz, 1);
  let label = null;
  const putLabel = (need) => {
    if (label) scene.remove(label);
    label = makeTextPlane(signLines(need), 3.2);
    label.position.set(sx - 0.34, 5.1, sz);
    label.rotation.y = -Math.PI / 2;
    scene.add(label);
  };
  putLabel('?');

  return {
    spots: (r) => ({ x: x0 + 7 + r() * (x1 - x0 - 14), z: z0 + 7 + r() * (z1 - z0 - 14) }),
    labelSigns(eggs) {
      const inside = eggs.filter((e) => e.x > x0 && e.x < x1 && e.z > z0 && e.z < z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      putLabel(inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength);
    },
    // blocks the paddock's ground for the stage's own scatter
    contains: (x, z, r = 0) => x > x0 - r - 4 && x < x1 + r + 4 && z > z0 - r - 4 && z < z1 + r + 4,
  };
}

// The path down the middle: tiles two to a row, split at a different place in each row.
export function tilePath(v, zone, rand, colors) {
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.8 + rand() * 0.8, split = (rand() - 0.5) * 5;
    for (const [a, b] of [[-6.5, split], [split, 6.5]]) {
      v.box((a + b) / 2, 0, z - depth / 2, b - a - 0.35, 0.18 + rand() * 0.05, depth - 0.35, colors[Math.floor(rand() * colors.length)]);
    }
    z -= depth;
  }
}
