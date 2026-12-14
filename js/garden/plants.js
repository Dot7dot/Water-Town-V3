import * as T from '../../vendor/three.module.min.js';
import { Batch, v, polar, tau, tint, color } from './geometry.js';

const pine = [0x123a33, 0x397139, 0x94ae3a, 0xd4db64];
const peach = [0x8d3347, 0xea6683, 0xffa7ad, 0xffdfcf];
const hedge = [0x18422d, 0x507b2a, 0x99b834, 0xe4e76c];

export class Plants {
  wood = new Batch();
  leaves = new Batch();
  constructor(random) { this.rand = random; }

  // Folded four-corner leaves. The base is shaded, the tip catches the light.
  blade(p, a, length, width, height, c, fold = 0.2) {
    const b = this.leaves;
    const side = polar(width, a + tau / 4);
    const mid = polar(length * 0.48, a, height * 0.55 + fold * length).add(p);
    const k = b.vertex(p, tint(c, 0.43));
    b.vertex(mid.clone().sub(side), c);
    b.vertex(polar(length, a, height).add(p), tint(c, 1.4));
    b.vertex(mid.add(side), c);
    b.quad(k, k + 1, k + 2, k + 3);
  }

  // Overlapping sprays distributed in lobes, with darker undersides.
  spray(p, r, palette, count, flat = 0.56) {
    const rand = this.rand;
    const scale = Math.min(0.135, 0.032 + r * 0.24);
    for (let i = 0; i < count; i++) {
      const theta = rand() * tau, rho = Math.sqrt(rand());
      const h = (rand() * 1.6 - 0.63) * Math.sqrt(1 - rho * rho);
      const q = polar(rho * r, theta, h * r * flat).add(p);
      const t = Math.min(2.999, Math.max(0, (h + 0.44) * 1.75 + (rand() - 0.48) * 1.5 + Math.sin(theta) * rho * 0.45));
      const c = color(palette[Math.floor(t)]).clone().lerp(color(palette[Math.floor(t) + 1]), t % 1);
      const len = scale * (0.45 + rand() * 0.85);
      this.blade(q, theta + rand() * 2 - 1, len, len * (0.21 + rand() * 0.24), (rand() - 0.27) * len, c, 0.13);
    }
  }

  branch(points, radius, tip, sides = 8) {
    const curve = new T.CatmullRomCurve3(points);
    const path = curve.getPoints(points.length * 3);
    this.wood.tube(path,
      (t, a) => (tip + (radius - tip) * (1 - t) ** 1.3) * (1 + 0.1 * Math.sin(4 * a + t * 9) + 0.08 * this.rand()),
      (t, a) => tint(0x62412e, 0.62 + 0.35 * Math.sin(a * 7 + t * 4) + this.rand() * 0.43), sides);
  }

  tree(base, scale, flowering = false, yaw = 0) {
    const rand = this.rand;
    const pos = ([x, y, z]) => v(x, y, z).applyAxisAngle(v(0, 1, 0), yaw).multiplyScalar(scale).add(base);
    const trunk = [[0, -0.12, 0], [0.13, 0.42, 0], [0.19, 0.89, -0.05], [-0.03, 1.28, -0.14],
      [-0.37, 1.6, -0.07], [-0.46, 1.98, 0.13], [-0.35, 2.3, 0.21], [-0.54, 2.62, 0.14], [-0.6, 2.84, 0.04]];
    this.branch(trunk.map(pos), 0.245 * scale, 0.048 * scale, 16);
    for (let i = 0; i < 7; i++) {
      const offset = polar(0.57, i * tau / 7, -0.18).multiplyScalar(scale);
      this.branch([pos(trunk[1]), pos([0, 0.05, 0]).addScaledVector(offset, 0.43), base.clone().add(offset)], 0.115 * scale, 0.018 * scale);
    }
    // Deliberately asymmetric silhouette, with sky between the branches.
    const arms = [
      [2, [-0.42, 1.19, 0.23], [-1.12, 1.38, 0.31], [-1.95, 1.48, 0.51], 0.77],
      [3, [-0.05, 1.65, -0.38], [0.45, 1.79, -0.6], [0.74, 2.03, -0.65], 0.63],
      [4, [-0.95, 1.85, -0.28], [-1.55, 1.95, -0.42], [-1.85, 2.24, -0.39], 0.67],
      [5, [-0.71, 2.08, 0.43], [-1.13, 2.14, 0.68], [-1.3, 2.34, 0.8], 0.71],
      [6, [-0.07, 2.53, 0.12], [0.28, 2.61, 0.28], [0.58, 2.87, 0.36], 0.6],
      [7, [-0.65, 2.68, 0.15], [-0.92, 2.78, 0.1], [-1.03, 2.91, 0.07], 0.88],
      [7, [-0.41, 2.78, 0.11], [-0.39, 3, -0.16], [-0.46, 3.14, -0.11], 0.65],
    ];
    for (const [idx, elbow, fork, end, width] of arms) {
      const [p0, p1, p2, p3] = [trunk[idx], elbow, fork, end].map(pos);
      this.branch([p0, p1, p2, p3], (0.14 - idx * 0.01) * scale, 0.02 * scale, 10);
      const r = width * scale;
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4;
        const reach = Math.sqrt(k / 11) * r;
        const tip = polar(reach, a, r * 0.2 - 0.3 * reach + rand() * r * 0.26).add(p3);
        const mid = p2.clone().lerp(tip, 0.68).add(v(0, -0.14 * scale, 0));
        this.branch([p2, mid, tip], 0.032 * scale, 0.007 * scale, 5);
        this.spray(tip, r * (0.34 + rand() * 0.23), flowering ? peach : pine,
          Math.floor(55 + scale * 155), flowering ? 0.75 : 0.52);
      }
    }
  }

  shrub(p, size) {
    const rand = this.rand;
    for (let i = 0; i < 5; i++) {
      const q = polar(i / 7 * size, i * 2.4, size * (0.55 - i * 0.09 + rand() * 0.15)).add(p);
      this.spray(q, size * (0.37 + rand() * 0.28), i % 2 ? hedge : pine, 62, 0.82);
    }
  }

  tuft(p, h) {
    const rand = this.rand;
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4 + rand();
      const w = rand();
      this.blade(p, a, h * (0.18 + w * 0.7), h * 0.075, h * (1.28 - w) * (rand() * 0.55 + 0.55),
        tint(j % 3 === 0 ? 0xb5cc43 : 0x6b962a, rand() * 0.7 + 0.58));
    }
  }

  lotus(p, scale) {
    const rand = this.rand;
    for (let j = 0; j < 10; j++) {
      const a = tau * rand(), r = scale * (0.06 + 0.1 * rand());
      const center = polar(0.47 * scale * rand(), a, rand() * 0.023 + 0.005).add(p);
      const shade = tint(0x54953d, 0.56 + rand() * 0.9);
      this.leaves.grid(14, 1, (u, t) => polar(r * t, a + u * 5.96, t * 0.014 * Math.sin(u * 14 + a)).add(center),
        (u, t) => tint(shade, 0.68 + 0.48 * t));
    }
    const tip = p.clone().add(v(0, 0.19 * scale, 0));
    this.wood.tube([p, tip], 0.009 * scale, 0x6a9138);
    for (let j = 0; j < 16; j++) {
      const a = j * 2.4;
      const r = (0.156 - j * 0.007) * scale;
      const h = (0.05 + j * 0.009) * scale;
      this.leaves.grid(4, 5, (u, t) => polar(r * t, a, h * t ** 1.6 + (u - 0.5) ** 2 * 0.07 * scale)
        .add(polar(Math.sin(t * Math.PI) * (u - 0.5) * 0.11 * scale, a + tau / 4)).add(tip),
      (u, t) => color(0xffeee2).clone().lerp(color(0xff427e), t * t));
    }
  }
}
