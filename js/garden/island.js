import * as T from '../../vendor/three.module.min.js';
import { rng } from '../models.js';
import { Batch, v, polar, tau, color, tint, surface } from './geometry.js';
import { Plants } from './plants.js';
import { pavilion } from './architecture.js';

export const LAKE = -0.38;
const clamp = t => Math.max(0, Math.min(1, t));
const power = (a, e) => Math.sign(a) * Math.pow(Math.abs(a), e);
const lift = (p, y) => p.clone().add(v(0, y, 0));

// Fine flecks and strata at a consistent world scale, including steep faces.
function granite() {
  const material = surface();
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 stone;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nstone = position;');
    shader.fragmentShader = `
      varying vec3 stone;
      float grain(vec3 q) {
        vec3 p = floor(q), f = fract(q);
        f = f*f*(3.-2.*f);
        vec4 n = dot(p,vec3(1.,57.,113.)) + vec4(0.,1.,57.,58.);
        vec4 h = mix(fract(sin(n)*4375.36),fract(sin(n+113.)*4375.36),f.z);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 q = vec3(stone.x, stone.y*1.7+stone.x*.29,stone.z);
      float a = grain(q * 5.) + grain(q*18.)*.6 + grain(stone*74.)*.38;
      diffuseColor.rgb *= .42 + a*.53 + .14*grain(stone*200.);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.44,.61,.28),smoothstep(1.11,1.5,a));
    `);
  };
  return material;
}

function stone(b, rand, p, rx, ry, rz, shade, moss = 0.35) {
  const yaw = rand() * tau, lean = rand() * 0.5 - 0.25, exponent = 0.48 + rand() * 0.4;
  const n = rx > 0.45 ? 14 : 9;
  const offset = Array.from({length: n}, () => rand() * 0.24 + 0.83);
  b.grid(n, 7, (u, t) => {
    const a = tau * u, h = Math.PI * (t - 0.5);
    const r = power(Math.cos(h), exponent) * offset[Math.round(u * n) % n] * (0.88 + rand() * 0.18);
    const x = r * power(Math.sin(a), exponent);
    const y = power(Math.sin(h), exponent) * (0.9 + rand() * 0.13);
    return v(rx * (x + lean * y), ry * (y - lean * x * 0.72), rz * r * power(Math.cos(a), exponent))
      .applyAxisAngle(v(0, 1, 0), yaw).add(p);
  }, (u, t, point) => {
    const base = color(shade).clone();
    if (t > 0.53) base.lerp(color(0x79912a), clamp((t - 0.56) * moss * 3.2 + rand() * 0.64 - 0.44));
    return base.multiplyScalar((0.28 + t * 0.87) * (0.65 + rand() * 0.58) * (0.3 + 0.7 * clamp((point.y - LAKE) * 5)));
  });
}

function stairs(b, rand, x, d) {
  const path = t => v(x + 0.62 + 0.53 * Math.sin(Math.PI * t * 0.88), 1.08 - 1.32 * t, -0.21 + t * (d + 0.62));
  const n = Math.ceil(11 + d);
  for (let j = 0; j < n; j++) {
    const p = path(j / n);
    const delta = path((j + 1) / n).sub(p);
    const a = Math.atan2(delta.x, delta.z);
    const depth = delta.length();
    const w = 0.72 + rand() * 0.06;
    b.box(lift(p, -0.29), w - 0.03, 0.49, depth * 1.31, 0x897e6d, a);
    b.box(p, w, 0.123, depth * 1.23, tint(0xd1c4a8, 0.84 + rand() * 0.26), a);
    b.box(lift(p, -0.05), w + 0.015, 0.036, depth * 1.27, 0xb6aa92, a);
    if (j % 4 === 1) {
      for (const side of [-1, 1]) {
        const post = p.clone().add(polar(w * 0.51 * side, a + tau / 4));
        b.box(post, 0.128, 0.45, 0.134, 0xa79c84, a);
        b.box(lift(post, 0.23), 0.155, 0.057, 0.158, 0xddd2bf, a);
        b.oval(lift(post, 0.28), 0.06, 0.06, 0.06, 0xc3bba9, 7);
      }
    }
  }
}

function stoneLamp(b, p) {
  b.box(p, 0.34, 0.13, 0.34, 0x928b72);
  b.tube([p, lift(p, 0.44)], t => 0.09 - t * 0.025, 0xafa691, 8);
  b.box(lift(p, 0.42), 0.32, 0.08, 0.32, 0xa29987);
  b.box(lift(p, 0.57), 0.216, 0.24, 0.216, 0xffbb50);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.box(p.clone().add(v(x * 0.105, 0.57, z * 0.105)), 0.033, 0.26, 0.033, 0x494131);
  }
  b.box(lift(p, 0.69), 0.38, 0.055, 0.38, 0x857b63);
  b.tube([lift(p, 0.69), lift(p, 0.84)], t => 0.28 - t * 0.23, 0x756f5a, 6);
  b.oval(lift(p, 0.85), 0.06, 0.078, 0.06, 0xbdb39e, 7);
}

// The footpath reaches from the plinth to the staircase on every plot size.
// Keep the top of the embankment below the river and plant hit planes.
function embankment(rock, built, plants, w, d, pebble) {
  const rand = rng('embankment');
  const x = w / 2;
  const count = Math.ceil((x + 0.1) * 3);
  const length = (x + 0.1) / count;
  const h = (px, pz) => {
    const u = Math.max(0, Math.abs(px) - x) / 2.7;
    const v = Math.max(0, -pz / 2.25, (pz - d) / 1.34);
    const r = u * u + v * v;
    return -0.115 - r * r * 0.38 + Math.sin(px*9+pz*4) * 0.045 * Math.min(1,r);
  };
  rock.grid((w+6)*6,(d+5)*6,(u,t) => {
    const px = (u-0.5)*(w+6), pz = -2.7 + (d+5)*t;
    return v(px, h(px,pz), pz);
  }, () => tint(0x68702b,0.6+rand()*0.6));
  for (let i = 0; i < count; i++) {
    const p = v(1.02 + (i+0.5)*length,1.17,-0.52);
    built.box(p,length+0.008,0.18,0.84,tint(0xc8bfaa,0.88+rand()*0.14));
    built.box(lift(p,-0.72),length+0.016,1.32,0.76,0x736b5f);
    if (i % 2 === 0) {
      const support = p.clone().add(v(0,0.14,-0.39));
      built.box(support,0.12,0.48,0.12,0xc6bdad);
      built.box(lift(support,0.25),0.15,0.065,0.15,0xddd4c2);
      const boulder = v(p.x,0.3,-0.4);
      pebble(boulder,0.57,0.87,0.62,0.62);
      plants.shrub(lift(boulder,0.6),0.41);
    }
  }
  built.box(v(1.02+(x+0.1)/2,1.4,-0.91),x+0.1,0.069,0.083,0xac9f82);
  for (let i = 0; i < (w+d)*39; i++) {
    const side = i%4;
    const px = side < 2 ? (side ? -1 : 1)*(x+0.15+rand()*1.9) : (rand()-0.5)*w;
    const pz = side < 2 ? d*rand() : side === 2 ? d+rand() : -rand()*1.8;
    plants.tuft(v(px,h(px,pz),pz),0.13+rand()*0.24);
  }
  for (let j = 0; j < d; j++) {
    for (const s of [-1,1]) {
      const p = v(s*(x+0.38), -0.19, j+0.4);
      pebble(p,0.42,0.33,0.74,0.96);
      plants.shrub(lift(p,0.22),0.25+rand()*0.24);
    }
  }
}

// Local origin at the rear edge of the plot. Landmarks move outwards as it grows.
export function buildGarden(w, d) {
  const garden = new T.Group();
  const rnd = rng('lotus-lake');
  const rock = new Batch(), built = new Batch(), plants = new Plants(rnd);
  const x = w / 2;
  const shades = [0xc2bca5, 0x8d8f89, 0x757974, 0xafa998, 0x939081];
  const pebble = (p, a, h, c, moss) => stone(rock, rnd, p, a, h, c, shades[Math.floor(5 * rnd())], moss);
  const hill = (p, a, h, c) => {
    pebble(p, a, h, c, 0.92);
    for (let j = 0; j < 32; j++) {
      const q = polar(a * 0.67 * Math.sqrt(rnd()), rnd() * tau, h * (0.77 + rnd() * 0.14)).add(p);
      plants.tuft(q, 0.06 + 0.14 * rnd());
    }
  };
  const deck = v(0.44, 1.32, -0.84);
  const tower = pavilion();
  tower.rotation.y = 0.14;
  tower.position.copy(deck);
  garden.add(tower);
  hill(v(0.34, 0.22, -1.14), 1.52, 1.12, 1.29);
  hill(v(-0.96, 0.01, -0.92), 1.21, 1.04, 1);
  for (let i = 0; i < 12; i++) {
    pebble(polar(1.09, i * tau / 12, -0.85).add(deck), 0.42, 0.73, 0.38, 0.82);
  }
  plants.tree(v(-1.23, 0.83, -0.67), 1.08);
  plants.tree(v(x + 1.98, 0.39, 0.1), 0.55, true, Math.PI + 0.54);
  hill(v(x + 1.95, -0.16, 0.3), 0.94, 0.64, 0.8);
  hill(v(-x - 1.33, -0.1, 0.94), 0.89, 0.67, 0.81);
  plants.tree(v(-x - 1.38, 0.36, 1.21), 0.46, false, -0.37);
  stoneLamp(built, v(-x - 0.5, 0.13, d - 0.18));
  stairs(built, rnd, x, d);

  // Jagged mineral shore, with successively smaller outcrops towards the lake.
  const rx = x + 2.34, rz = d / 2 + 1.52;
  const shore = (a, factor, y) => v(power(Math.sin(a), 0.75) * rx * factor, y, d / 2 - 0.37 + power(Math.cos(a), 0.75) * rz * factor);
  const count = Math.floor(16 + 8 * (rx + rz));
  for (let j = 0; j < count; j++) {
    const a = j * tau / count;
    const size = 0.25 + rnd() * 0.53;
    const p = shore(a, 0.87 + rnd() * 0.18, LAKE + rnd() * 0.12);
    const h = size * (0.39 + rnd() * 0.51);
    pebble(p, size, h, size * (0.68 + rnd() * 0.32), 0.8);
    const q = shore(a, 0.83 + rnd() * 0.09, LAKE + 0.02);
    if (j % 2 === 0) plants.shrub(lift(q, h * 0.64), 0.19 + rnd() * 0.34);
    for (let i = 0; i < 9; i++) plants.tuft(polar(rnd() * 0.37, rnd() * tau, h * 0.79).add(p), 0.19 * rnd() + 0.085);
    if (rnd() < 0.52) {
      for (let i = 0; i < 4; i++) {
        const r = rnd() * 0.19 + 0.04;
        pebble(shore(a + rnd() * 0.13, 1.03 + rnd() * 0.13, LAKE - 0.016), r, r * 0.8, r);
      }
    }
  }
  for (let i = 0; i < 34 + w * 5 + d * 5; i++) {
    const a = rnd() * tau;
    const p = shore(a, 0.55 + 0.35 * rnd(), LAKE);
    if (Math.abs(p.x) < x + 0.12 && p.z > -0.1 && p.z < d + 0.1) continue;
    const s = 0.35 + rnd() * 0.39;
    const h = s * (p.z < 0 ? 1.25 : 0.71);
    if (p.x > x && p.x < x + 1.7 && p.z > 0) continue;
    pebble(p, s, h, s, 1);
    plants.shrub(lift(p, h * 0.67), 0.26 + rnd() * 0.45);
  }
  for (let j = 0; j < 5; j++) {
    const p = v(-x - 1.65 + rnd() * 0.65, 0, -1 + rnd() * 0.53);
    pebble(p, 0.35 + rnd() * 0.27, 0.7 + rnd() * 0.73, 0.36, 0.36);
    plants.shrub(p, 0.58);
  }
  // Mossy ledges, broken stair edges and drifts of grasses.
  for (const [sx, sy, sz, size] of [
    [-1.42, 0.63, -0.04, 0.64], [-1.13, 0.46, 0.02, 0.36], [-0.92, 0.93, -0.26, 0.33],
    [0.46, 0.37, 0.02, 0.42], [0.87, 0.69, 0.03, 0.33], [0.82, 1.02, -0.07, 0.23],
    [x + 0.26, 0.72, 0.19, 0.48], [x + 0.46, 0.32, 0.9, 0.52],
    [x + 1.96, 0.27, 0.76, 0.58], [x + 1.83, 0.03, 1.49, 0.47],
    [-x - 0.55, 0.1, 1.12, 0.52], [-x - 0.95, 0.05, d-0.22, 0.48],
  ]) {
    const p = v(sx, sy, sz);
    pebble(lift(p, -size * 0.7), size, size * 0.8, size * 0.75, 1);
    plants.shrub(p, size);
  }
  for (let i = 0; i < 12; i++) {
    const p = shore(rnd()*tau, 1.07, LAKE);
    const r = 0.16 + rnd()*0.38;
    pebble(p, r, r*0.54, r*0.78, 0.85);
    plants.shrub(lift(p,r*0.3),r*0.66);
  }
  for (const [a, r] of [[-0.24, 1.19], [-0.36, 1.25], [-0.91, 1.16], [-1.01, 1.2], [0.48, 1.16], [0.61, 1.21], [1.13, 1.2], [1.28, 1.14], [2.2, 1.2], [4.2, 1.08]]) {
    plants.lotus(shore(a, r, LAKE + 0.003), 0.75 + rnd() * 0.52);
  }
  embankment(rock, built, plants, w, d, pebble);
  for (const [kind, mesh] of [['shore', rock.mesh(granite())], ['steps', built.mesh(granite())], ['canopy', plants.wood.mesh()], ['canopy', plants.leaves.mesh()]]) {
    mesh.userData.kind = kind;
    garden.add(mesh);
  }
  return garden;
}
