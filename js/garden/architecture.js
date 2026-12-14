import { Batch, v, polar, tau, tint } from './geometry.js';

const lacquer = 0xa33721, timber = 0x53241d, gold = 0xf5b556, tile = 0x263646;
const lerp = (a, b, t) => a.clone().lerp(b, t);
const lift = (p, h) => p.clone().add(v(0, h, 0));

function lantern(b, p, scale) {
  const at = h => lift(p, h * scale);
  b.tube([p, at(-0.44)], 0.008 * scale, gold);
  b.oval(at(-0.215), 0.107 * scale, 0.14 * scale, 0.107 * scale, 0xff3918, 12);
  for (const h of [-0.08, -0.35]) b.tube([at(h + 0.014), at(h - 0.014)], 0.051 * scale, gold, 10);
  b.tube([at(-0.39), at(-0.49)], 0.018 * scale, 0xf24114);
}

// Each bay is a curved patch. The radial tile rolls, timber soffits and
// swept ridge ends follow the same profile so they meet even when enlarged.
function canopy(b) {
  for (let side = 0; side < 6; side++) {
    const a = side * tau / 6;
    const left = polar(1.44, a - tau / 12), right = polar(1.44, a + tau / 12);
    const roof = (u, t) => {
      const p = lerp(left, right, u).multiplyScalar(0.045 + t * 0.955);
      const corner = Math.pow(Math.abs(u * 2 - 1), 3);
      p.y = 1.28 + 0.94 * Math.pow(Math.max(0, 1 - t), 2.75) + 0.055 * (1 - t) + 0.31 * corner * t ** 3;
      return p;
    };
    const edge = (h, t) => Array.from({ length: 25 }, (_, i) => lift(roof(i / 24, t), h));
    b.grid(48, 17, roof, (u, t) => tint(tile, 0.74 + 0.23 * Math.cos(u * tau * 16) + t * 0.2));
    b.grid(24, 5, (u, t) => lift(roof(u, t), -0.065), timber);
    for (const [h, r, c] of [[-0.05, 0.042, timber], [-0.03, 0.012, gold], [0, 0.026, tile]]) {
      b.tube(edge(h, 1.002), r, c);
    }
    for (let i = 0; i < 16; i++) {
      const u = i / 16;
      const roll = Array.from({ length: 13 }, (_, k) => lift(roof(u, k / 12), 0.003));
      b.tube(roll, t => 0.006 + 0.012 * t, 0x445462, 5);
      b.oval(roof(u, 1.01), 0.022, 0.022, 0.022, 0x65747b, 5);
      b.tube([lift(roof(u, 0.58), -0.068), lift(roof(u, 0.99), -0.068)], 0.019, lacquer, 5);
    }
    const ridge = Array.from({ length: 19 }, (_, i) => lift(roof(0, i / 18), 0.045));
    const tip = ridge.at(-1).clone().add(polar(0.11, a - tau / 12, 0.19));
    ridge.push(lerp(ridge.at(-1), tip, 0.45), tip);
    b.tube(ridge, t => 0.052 * (1 - t ** 20), 0x172737, 8);
    b.tube(ridge.map(p => lift(p, 0.046)), 0.012, 0x78828a);
    b.oval(lift(ridge[18], 0.06), 0.034, 0.042, 0.034, gold);
    lantern(b, lift(roof(0, 0.86), -0.1), 0.94);
  }
  b.tube([v(0, 2.22, 0), v(0, 2.69, 0)], t => 0.055 * (1 - t), 0x372b24, 10);
  for (const [y, r, c] of [[2.24, 0.13, tile], [2.31, 0.085, gold], [2.42, 0.062, 0xd89030], [2.51, 0.033, gold]]) {
    b.oval(v(0, y, 0), r, r * 0.92, r, c, 12);
  }
}

export function pavilion() {
  const b = new Batch();
  for (const [r, y, h, c] of [[1.03, -0.13, 0.17, 0x999286], [1.05, -0.045, 0.06, 0xd4c7ae], [0.97, 0, 0.055, timber]]) {
    // Hexagonal stone plinth with an inlaid wooden floor.
    for (let j = 0; j < 6; j++) {
      const a = (j - 0.5) * tau / 6;
      const l = polar(r, a, y), rgt = polar(r, a + tau / 6, y);
      b.grid(1, 1, (u, t) => lift(lerp(l, rgt, u), -h * t), c);
      b.grid(1, 1, (u, t) => lerp(lerp(l, rgt, u), v(0, y, 0), t), c);
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6;
    const column = polar(0.84, a - tau / 12);
    const point = (x, y, z = 0) => polar(0.727 + z, a, y).add(polar(x, a + tau / 4));
    const bar = (x, y, w, h, d, c, z) => b.box(point(x, y, z), w, h, d, c, a);
    b.tube([column, lift(column, 1.28)], 0.055, lacquer, 12);
    for (const [h, r, c] of [[0, 0.082, 0xc4b69e], [0.06, 0.069, timber], [1.01, 0.067, gold], [1.08, 0.085, timber]]) {
      b.tube([lift(column, h), lift(column, h + 0.046)], r, c, 10);
    }
    for (let j = 0; j < 3; j++) {
      const y = 1.09 + j * 0.065;
      b.box(lift(column, y), 0.19 + j * 0.12, 0.068, 0.14, j === 1 ? gold : lacquer, a - tau / 12);
      b.box(lift(column, y), 0.14, 0.068, 0.22 + j * 0.135, timber, a - tau / 12);
    }
    bar(0, 1.17, 0.84, 0.14, 0.1, 0x205350);
    for (const y of [1.096, 1.23]) bar(0, y, 0.86, 0.028, 0.12, gold);
    for (let j = -4; j <= 4; j++) bar(j * 0.07, 1.16, 0.022, 0.078, 0.11, 0xd99d4d);
    for (const sign of [-1, 1]) {
      b.tube([point(sign * 0.4, 0.84), point(sign * 0.33, 1.015), point(sign * 0.155, 1.1)], 0.028, lacquer);
    }
    if (i === 0 || i === 1) continue;
    bar(0, 0.171, 0.85, 0.052, 0.16, timber, -0.05);
    bar(0, 0.335, 0.85, 0.042, 0.064, lacquer);
    bar(0, 0.355, 0.85, 0.012, 0.068, 0xe58c42);
    for (let j = -3; j <= 3; j++) bar(j * 0.095, 0.2, 0.024, 0.28, 0.025, lacquer);
  }
  canopy(b);
  const mesh = b.mesh();
  mesh.userData.kind = 'pavilion';
  return mesh;
}

let house;
export function cottage() {
  if (house) return house.clone();
  const b = new Batch();
  b.box(v(0, 0.275, 0), 0.712, 0.55, 0.712, 0xffedce);
  b.box(v(0, 0.048, 0), 0.82, 0.096, 0.82, 0x817469);
  for (let j = 0; j < 4; j++) {
    const a = j * tau / 4;
    const at = (x, y, z) => polar(z, a, y).add(polar(x, a + tau / 4));
    b.box(at(0.34, 0.3, 0.34), 0.055, 0.53, 0.055, timber, a);
    b.box(at(0, 0.51, 0.36), 0.78, 0.045, 0.035, timber, a);
    b.box(at(0, 0.3, 0.36), 0.38, j ? 0.24 : 0.43, 0.017, timber, a);
    b.box(at(0, 0.32, 0.37), 0.33, 0.16, 0.01, 0xffb144, a);
    for (let i = -2; i <= 2; i++) b.box(at(i * 0.067, 0.32, 0.38), 0.014, 0.19, 0.014, timber, a);
    if (j % 2) continue;
    const roof = (u, t) => at(u - 0.5, 0.52 + 0.32 * (1 - t) ** 1.55 + 0.075 * (2 * u - 1) ** 6, t * 0.49);
    b.grid(24, 8, roof, tile);
    for (let i = 0; i <= 18; i++) {
      b.tube(Array.from({ length: 7 }, (_, k) => roof(i / 18, k / 6)), i % 18 ? 0.012 : 0.026, 0x475563);
    }
    b.grid(8, 1, (u, t) => at(0.355, 0.51 + 0.3 * (1 - u) ** 1.55 * t, u * 0.39), 0xebe1ca);
    b.grid(8, 1, (u, t) => at(-0.355, 0.51 + 0.3 * (1 - u) ** 1.55 * t, u * 0.39), 0xebe1ca);
    b.tube(Array.from({ length: 19 }, (_, k) => roof(k / 18, 0)), 0.031, tile);
    lantern(b, at(0.32, 0.52, 0.43), 0.46);
  }
  house = b.mesh();
  return house;
}
