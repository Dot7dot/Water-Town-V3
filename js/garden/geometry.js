// Static scenery is assembled directly into indexed vertex-colour buffers.
// One batch per material / interactive landmark, independent of detail count.
import * as T from '../../vendor/three.module.min.js';
import { glowing, toon } from './ink.js';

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
  return glowing(toon({ vertexColors: true, side: T.DoubleSide }));
}

export class Batch {
  positions = [];
  colors = [];
  indices = [];
  inks = [];    // per vertex: outline direction (0 = use the normal) and line weight
  glows = [];   // per vertex: self-illumination of the vertex colour
  weight = 1;
  glow = 0;

  get verts() { return this.positions.length / 3; }

  vertex(p, c) {
    const shade = color(c);
    this.colors.push(shade.r, shade.g, shade.b);
    this.positions.push(p.x, p.y, p.z);
    this.inks.push(0, 0, 0, this.weight);
    this.glows.push(this.glow);
    return this.positions.length / 3 - 1;
  }

  // Outline directions from the centroid of a part: in-plane for thin
  // leaves and petals, outward for closed shapes such as ovals and boxes.
  spread(start, end = this.verts) {
    if (end - start < 2) return;
    const P = this.positions;
    let cx = 0, cy = 0, cz = 0;
    for (let i = start; i < end; i++) { cx += P[i*3]; cy += P[i*3+1]; cz += P[i*3+2]; }
    const n = end - start;
    cx /= n; cy /= n; cz /= n;
    for (let i = start; i < end; i++) {
      const x = P[i*3]-cx, y = P[i*3+1]-cy, z = P[i*3+2]-cz;
      const l = Math.hypot(x, y, z);
      if (l < 1e-7) continue;
      this.inks[i*4] = x/l; this.inks[i*4+1] = y/l; this.inks[i*4+2] = z/l;
    }
  }

  // Run a builder with a different line weight / glow for its vertices.
  with({ weight = this.weight, glow = this.glow }, draw) {
    const w = this.weight, g = this.glow;
    this.weight = weight; this.glow = glow;
    try { draw(); } finally { this.weight = w; this.glow = g; }
  }

  // Crooked fairy-tale tops: stretch, twist and lean everything above base.
  bend(base, { stretch = 1, twist = 0, lean = 0, yaw = 0 } = {}) {
    const P = this.positions;
    for (let i = 0; i < P.length; i += 3) {
      const t = P[i+1] - base;
      if (t <= 0) continue;
      const k = t * stretch;
      const a = twist * k, c = Math.cos(a), s = Math.sin(a);
      const x = P[i], z = P[i+2];
      P[i] = x*c - z*s + Math.cos(yaw) * lean * k * k;
      P[i+2] = x*s + z*c + Math.sin(yaw) * lean * k * k;
      P[i+1] = base + k;
    }
  }

  // Shift all colours towards a tint (fantasy grading), keeping glows bright.
  grade(tint, amount = 0.3, dark = 1) {
    const c = color(tint), C = this.colors;
    for (let i = 0; i < C.length; i += 3) {
      if (this.glows[i/3] > 0) continue;
      const l = C[i]*0.3 + C[i+1]*0.59 + C[i+2]*0.11;
      C[i] = (C[i] + (c.r*l*2 - C[i]) * amount) * dark;
      C[i+1] = (C[i+1] + (c.g*l*2 - C[i+1]) * amount) * dark;
      C[i+2] = (C[i+2] + (c.b*l*2 - C[i+2]) * amount) * dark;
    }
  }

  quad(a, b, c, d) {
    this.indices.push(a, b, d, b, c, d);
  }

  // Parameterised patch, with separate vertices at the borders for hard edges.
  grid(nx, ny, point, shade) {
    const stride = nx + 1, start = this.verts;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i / nx, w = j / ny;
        const p = point(u, w);
        const k = this.vertex(p, typeof shade === 'function' ? shade(u, w, p) : shade);
        if (i && j) this.quad(k - stride - 1, k - stride, k, k - 1);
      }
    }
    this.spread(start);
  }

  box(center, w, h, d, c, yaw = 0) {
    const start = this.verts;
    const x = polar(w / 2, yaw + Math.PI / 2), z = polar(d / 2, yaw), y = v(0, h / 2, 0);
    for (const [normal, a, b] of [[z, x, y], [x, y, z], [y, z, x]]) {
      for (const sign of [-1, 1]) {
        const base = center.clone().addScaledVector(normal, sign);
        this.grid(1, 1, (s, t) => base.clone().addScaledVector(a, sign * (2 * s - 1)).addScaledVector(b, 2 * t - 1), c);
      }
    }
    this.spread(start);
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
    const normal = geometry.attributes.normal.array, ink = new Float32Array(this.inks);
    for (let i = 0; i < this.verts; i++) {
      let x = ink[i*4], y = ink[i*4+1], z = ink[i*4+2];
      if (!x && !y && !z) { x = normal[i*3]; y = normal[i*3+1]; z = normal[i*3+2]; }
      const l = Math.hypot(x, y, z);
      if (!(l > 1e-8)) { x = y = z = 0; } else { x /= l; y /= l; z /= l; }
      ink[i*4] = x; ink[i*4+1] = y; ink[i*4+2] = z;
    }
    geometry.setAttribute('inkNormal', new T.BufferAttribute(ink, 4));
    geometry.setAttribute('glow', new T.Float32BufferAttribute(this.glows, 1));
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
