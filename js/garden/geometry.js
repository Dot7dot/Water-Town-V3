// Static scenery is assembled directly into indexed vertex-colour buffers.
// One batch per material / interactive landmark, independent of detail count.
import * as T from '../../vendor/three.module.min.js';

export const v = (x, y, z) => new T.Vector3(x, y, z);
export const tau = 2 * Math.PI;
export const polar = (r, a, y = 0) => v(r * Math.sin(a), y, r * Math.cos(a));
const palette = new Map();
export function color(c) {
  if (c.isColor) return c;
  if (!palette.has(c)) palette.set(c, new T.Color(c));
  return palette.get(c);
}
export const tint = (c, light) => color(c).clone().multiplyScalar(light);

export function surface() {
  return new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
}

export class Batch {
  positions = [];
  colors = [];
  indices = [];

  vertex(p, c) {
    const shade = color(c);
    this.colors.push(shade.r, shade.g, shade.b);
    this.positions.push(p.x, p.y, p.z);
    return this.positions.length / 3 - 1;
  }

  quad(a, b, c, d) {
    this.indices.push(a, b, d, b, c, d);
  }

  // Parameterised patch, with separate vertices at the borders for hard edges.
  grid(nx, ny, point, shade) {
    const stride = nx + 1;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i / nx, w = j / ny;
        const p = point(u, w);
        const k = this.vertex(p, typeof shade === 'function' ? shade(u, w, p) : shade);
        if (i && j) this.quad(k - stride - 1, k - stride, k, k - 1);
      }
    }
  }

  box(center, w, h, d, c, yaw = 0) {
    const x = polar(w / 2, yaw + Math.PI / 2), z = polar(d / 2, yaw), y = v(0, h / 2, 0);
    for (const [normal, a, b] of [[z, x, y], [x, y, z], [y, z, x]]) {
      for (const sign of [-1, 1]) {
        const base = center.clone().addScaledVector(normal, sign);
        this.grid(1, 1, (s, t) => base.clone().addScaledVector(a, sign * (2 * s - 1)).addScaledVector(b, 2 * t - 1), c);
      }
    }
  }

  oval(p, w, h, d, c, sides = 10, yaw = 0) {
    this.grid(sides, Math.ceil(sides * 0.6), (u, t) => {
      const a = Math.PI * (t - 0.5);
      return v(w * Math.sin(tau * u) * Math.cos(a), h * Math.sin(a), d * Math.cos(tau * u) * Math.cos(a))
        .applyAxisAngle(v(0, 1, 0), yaw).add(p);
    }, c);
  }

  // Parallel-transport the cross section to keep bark / tile ribs from twisting.
  tube(points, radius, c, sides = 6) {
    const axis = points[1].clone().sub(points[0]).normalize();
    let x = Math.abs(axis.x) < 0.9 ? v(1, 0, 0) : v(0, 0, 1);
    points.forEach((p, j) => {
      const tangent = points[Math.min(j + 1, points.length - 1)].clone().sub(points[Math.max(0, j - 1)]).normalize();
      const z = x.clone().cross(tangent).normalize();
      x = tangent.clone().cross(z);
      const t = j / (points.length - 1);
      const start = this.positions.length / 3;
      for (let i = 0; i < sides; i++) {
        const a = tau * i / sides;
        const r = typeof radius === 'function' ? radius(t, a) : radius;
        const q = p.clone().addScaledVector(x, r * Math.sin(a)).addScaledVector(z, r * Math.cos(a));
        const k = this.vertex(q, typeof c === 'function' ? c(t, a) : c);
        if (j) {
          const next = start + (i + 1) % sides;
          this.quad(k - sides, next - sides, next, k);
        }
      }
    });
  }

  mesh(material = surface()) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

export function rng(seedStr) {
  let h = 1779033703 ^ String(seedStr).length;
  for (let i = 0; i < String(seedStr).length; i++) {
    h = Math.imul(h ^ String(seedStr).charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
