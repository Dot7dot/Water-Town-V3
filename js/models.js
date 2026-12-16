// Reusable building meshes, animated parts and markers.
import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { BUILDING_MAP } from './data.js';
import { finishBuilding, sails } from './garden/details.js';
import { cottage } from './garden/architecture.js';
import { addInk, toon } from './garden/ink.js';
export { buildPlant, buildWallPlant, STAGE_INDEX } from './garden/botany.js';
export { rng } from './garden/geometry.js';

/* ----------------------------------------------------------- helpers */
const matCache = new Map();
// Solid parts use banded comic shading; glass and water stay glossy.
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, opts.transparent
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...opts })
      : toon({ color, ...opts }));
  }
  return matCache.get(key);
}
const geoCache = new Map();
function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const sphereG = (seg = 14) => geo('sph' + seg, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)));
function ball(p, color, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 14) {
  const m = add(p, sphereG(seg), mat(color), x, y, z);
  m.scale.set(r * sx, r * sy, r * sz);
  return m;
}
function cyl(p, color, rt, rb, h, x, y, z, seg = 12) {
  const g = geo(`cyl${rt}_${rb}_${h}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  return add(p, g, mat(color), x, y + h / 2, z);
}
function cone(p, color, r, h, x, y, z, seg = 14) {
  const g = geo(`cone${r}_${h}_${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  return add(p, g, mat(color), x, y + h / 2, z);
}
function rbox(p, color, w, h, d, x, y, z, r = 0.04, opts) {
  const g = geo(`rb${w}_${h}_${d}_${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)));
  return add(p, g, opts ? mat(color, opts) : mat(color), x, y + h / 2, z);
}
/* ---------------------------------------------------------- buildings */
// half = half width of the wall body; wallH = wall height (for climbing plants)
export const BUILD_SPEC = {
  maizehut: { half: 0.34, wallH: 0.5 },
  pyramid: { half: 0.85, wallH: 0.42 },
  shellhouse: { half: 0.33, wallH: 0.45 },
  atlantistemple: { half: 0.58, wallH: 1.0 },
  cottage: { half: 0.36, wallH: 0.55 },
  house2: { half: 0.82, wallH: 1.3 },
  clocktower: { half: 0.3, wallH: 1.4 },
  windmill: { half: 0.3, wallH: 1.15 },
  teahouse: { half: 0.78, wallH: 0.5 },
};

function windowAt(g, x, y, z, ry, w = 0.14, h = 0.16) {
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; g.add(grp);
  rbox(grp, '#3a2a3a', w + 0.04, h + 0.04, 0.02, 0, -h / 2 - 0.02, 0, 0.01);
  rbox(grp, '#ffcf7a', w, h, 0.03, 0, -h / 2, 0.005, 0.01, { emissive: '#ff9a2a', emissiveIntensity: 0.85 });
}
function door(g, x, z, ry, color = '#a8693f', h = 0.28) {
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; g.add(grp);
  rbox(grp, color, 0.16, h, 0.03, 0, 0, 0, 0.03);
  ball(grp, '#ffc944', 0.014, 0.05, h * 0.5, 0.02, 1, 1, 1, 6);
  return grp;
}
const BB = {
  cottage(g) { g.add(cottage()); },
  house2(g) {
    const s = BUILD_SPEC.house2;
    rbox(g, '#e6f2ff', s.half * 2, s.wallH, s.half * 2, 0, 0, 0, 0.08);
    rbox(g, '#cfe3fa', s.half * 2 + 0.04, 0.06, s.half * 2 + 0.04, 0, 0.62, 0, 0.02);
    door(g, 0, s.half + 0.005, 0, '#8a5a3c', 0.34);
    for (const [x, y] of [[-0.45, 0.48], [0.45, 0.48], [-0.45, 1.12], [0, 1.12], [0.45, 1.12]]) windowAt(g, x, y, s.half + 0.005, 0, 0.18, 0.2);
    for (const side of [1, -1]) for (const [z, y] of [[-0.35, 0.5], [0.35, 0.5], [-0.35, 1.12], [0.35, 1.12]]) windowAt(g, side * (s.half + 0.005), y, z, side * Math.PI / 2, 0.18, 0.2);
    // awning
    const aw = rbox(g, '#ff9ec7', 0.5, 0.04, 0.2, 0, 0.5, s.half + 0.08, 0.02); aw.rotation.x = 0.3;
  },
  clocktower(g) {
    const s = BUILD_SPEC.clocktower;
    rbox(g, '#f5e3c4', s.half * 2, s.wallH, s.half * 2, 0, 0, 0, 0.04);
    rbox(g, '#e2c79c', s.half * 2 + 0.06, 0.08, s.half * 2 + 0.06, 0, 0, 0, 0.02);
    for (let side = 0; side < 4; side++) {
      const grp = new THREE.Group(); grp.rotation.y = side * Math.PI / 2; g.add(grp);
      const face = add(grp, geo('clockface', () => new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24)), mat('#ffffff'), 0, 1.15, s.half + 0.01);
      face.rotation.x = Math.PI / 2;
      const h1 = rbox(grp, '#333333', 0.02, 0.12, 0.01, 0, 1.15, s.half + 0.03, 0.005); h1.rotation.z = 0.6;
      rbox(grp, '#333333', 0.02, 0.09, 0.01, 0, 1.15, s.half + 0.035, 0.005);
    }
    door(g, 0, s.half + 0.005, 0, '#8a5a3c', 0.3);
  },
  windmill(g) {
    const s = BUILD_SPEC.windmill;
    rbox(g, '#fff6e6', s.half * 2, s.wallH, s.half * 2, 0, 0, 0, 0.05);
    door(g, 0, s.half + 0.005, 0);
    windowAt(g, 0, 0.85, s.half + 0.005, 0, 0.12, 0.12);
    g.add(sails());
  },
  teahouse(g) {
    const s = BUILD_SPEC.teahouse;
    rbox(g, '#d9b382', s.half * 2 + 0.1, 0.08, s.half * 2 + 0.1, 0, 0, 0, 0.02);
    rbox(g, '#fff9ee', s.half * 2, s.wallH, s.half * 2, 0, 0.06, 0, 0.03);
    for (const x of [-s.half, s.half]) for (const z of [-s.half, s.half]) rbox(g, '#8b4a2b', 0.07, s.wallH + 0.06, 0.07, x, 0, z, 0.02);
    door(g, 0, s.half + 0.005, 0, '#e8d2a8', 0.36);
    windowAt(g, -0.45, 0.4, s.half + 0.005, 0, 0.22, 0.18);
    windowAt(g, 0.45, 0.4, s.half + 0.005, 0, 0.22, 0.18);
    const lantern = ball(g, '#ff6b6b', 0.07, 0.72, 0.42, 0.85, 1, 1.3, 1);
    lantern.material = mat('#ff6b6b', { emissive: '#ff4040', emissiveIntensity: 0.4 });
  },
  greenhouse(g) {
    rbox(g, '#e8e0d0', 1.7, 0.1, 1.7, 0, 0, 0, 0.03);
    const glass = mat('#bfe9ff', { transparent: true, opacity: 0.45, roughness: 0.1 });
    const body = add(g, geo('ghbody', () => new RoundedBoxGeometry(1.6, 0.5, 1.6, 2, 0.04)), glass, 0, 0.35, 0);
    body.castShadow = false;
    const roof = add(g, geo('ghroof', () => { const gg = new THREE.CylinderGeometry(0.8, 0.8, 1.6, 16, 1, false, 0, Math.PI); gg.rotateZ(Math.PI / 2); gg.rotateY(Math.PI / 2); return gg; }), glass, 0, 0.6, 0);
    roof.rotation.y = Math.PI / 2; roof.scale.set(1, 0.6, 1); roof.castShadow = false;
    for (const x of [-0.8, 0, 0.8]) for (const z of [-0.8, 0.8]) rbox(g, '#ffffff', 0.04, 0.6, 0.04, x, 0.05, z, 0.01);
    for (let i = 0; i < 6; i++) { ball(g, i % 2 ? '#ff5441' : '#ffd84d', 0.06, -0.5 + i * 0.2, 0.2, 0, 1, 1.2, 1); cyl(g, '#45963f', 0.01, 0.01, 0.12, -0.5 + i * 0.2, 0.08, 0, 4); }
    rbox(g, '#a0522d', 1.2, 0.1, 0.3, 0, 0.1, 0, 0.03);
  },
  beehive(g) {
    for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cyl(g, '#8b5a2b', 0.025, 0.025, 0.18, x, 0, z, 6);
    rbox(g, '#c58b4a', 0.5, 0.06, 0.5, 0, 0.18, 0, 0.02);
    for (let i = 0; i < 3; i++) rbox(g, i % 2 ? '#ffd45e' : '#ffc23a', 0.42 - i * 0.04, 0.14, 0.38 - i * 0.04, 0, 0.24 + i * 0.14, 0, 0.03);
    rbox(g, '#e0a030', 0.48, 0.05, 0.44, 0, 0.66, 0, 0.02);
    rbox(g, '#5a3a1e', 0.1, 0.03, 0.02, 0, 0.28, 0.19, 0.01);
    for (let i = 0; i < 3; i++) {
      const bee = new THREE.Group(); g.add(bee);
      ball(bee, '#ffd000', 0.035, 0, 0, 0, 1.3, 1, 1, 8); ball(bee, '#333333', 0.02, 0.03, 0, 0, 1, 1, 1, 6);
      const w = ball(bee, '#ffffff', 0.025, 0, 0.03, 0, 1, 0.3, 1.5, 6); w.material = mat('#ffffff', { transparent: true, opacity: 0.8 });
      bee.userData.orbit = { r: 0.35 + i * 0.07, speed: 1.5 + i * 0.4, phase: i * 2, y: 0.55 + i * 0.08 };
    }
  },
  well(g) {
    const ring = add(g, geo('wellring', () => new THREE.CylinderGeometry(0.3, 0.32, 0.3, 16, 1, true)), mat('#b9b4ae', { side: THREE.DoubleSide, flatShading: true }), 0, 0.15, 0);
    ring.castShadow = true;
    add(g, geo('wellrim', () => new THREE.TorusGeometry(0.3, 0.045, 8, 20)), mat('#d6d1ca'), 0, 0.3, 0).rotation.x = Math.PI / 2;
    const w = add(g, geo('wellwater', () => new THREE.CircleGeometry(0.28, 20)), mat('#58b8ff', { roughness: 0.2 }), 0, 0.2, 0);
    w.rotation.x = -Math.PI / 2;
    for (const x of [-0.28, 0.28]) rbox(g, '#9a6a46', 0.05, 0.62, 0.05, x, 0.25, 0, 0.01);
  },
  fountain(g) {
    const basin = add(g, geo('fbasin', () => new THREE.CylinderGeometry(0.8, 0.85, 0.22, 24)), mat('#dcd6f0'), 0, 0.11, 0);
    const w = add(g, geo('fwater', () => new THREE.CylinderGeometry(0.7, 0.7, 0.02, 24)), mat('#6cc6ff', { roughness: 0.15, transparent: true, opacity: 0.9 }), 0, 0.22, 0);
    w.receiveShadow = true;
    cyl(g, '#e9e4f7', 0.1, 0.14, 0.45, 0, 0.2, 0, 12);
    cyl(g, '#dcd6f0', 0.35, 0.28, 0.07, 0, 0.6, 0, 18);
    add(g, geo('fw2', () => new THREE.CylinderGeometry(0.3, 0.3, 0.02, 18)), mat('#6cc6ff', { roughness: 0.15 }), 0, 0.67, 0);
    const jet = ball(g, '#bfe9ff', 0.08, 0, 0.82, 0, 0.6, 1.8, 0.6);
    jet.material = mat('#bfe9ff', { transparent: true, opacity: 0.8, roughness: 0.1 });
    jet.userData.bob = 1;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const d = ball(g, '#bfe9ff', 0.03, Math.cos(a) * 0.32, 0.6, Math.sin(a) * 0.32); d.material = jet.material; d.userData.drip = { a, phase: i / 6 }; }
  },
  pond(g) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2; const rx = Math.cos(a) * 0.86; const rz = Math.sin(a) * 0.86;
      const s = ball(g, i % 3 ? '#b8b2a8' : '#cfc9bf', 0.11, Math.max(-0.88, Math.min(0.88, rx * 1.08)), 0.02, Math.max(-0.88, Math.min(0.88, rz * 1.08)), 1.2, 0.6, 1, 8);
      s.material = mat(i % 3 ? '#b8b2a8' : '#cfc9bf', { flatShading: true });
    }
    const w = add(g, geo('pondwater', () => new RoundedBoxGeometry(1.8, 0.1, 1.8, 3, 0.05)), mat('#4fb3ff', { roughness: 0.12, transparent: true, opacity: 0.88 }), 0, -0.13, 0);
    w.castShadow = false;
  },
  watertower(g) {
    for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) { const l = cyl(g, '#a3a9b5', 0.03, 0.04, 1.1, x, 0, z, 6); l.rotation.x = 0; }
    rbox(g, '#c0c6d1', 0.56, 0.04, 0.04, 0, 0.5, 0.25, 0.01);
    rbox(g, '#c0c6d1', 0.56, 0.04, 0.04, 0, 0.5, -0.25, 0.01);
    cyl(g, '#7cc8ff', 0.36, 0.36, 0.5, 0, 1.05, 0, 18);
    add(g, geo('wtcap', () => new THREE.ConeGeometry(0.4, 0.3, 18)), mat('#5aa9e6'), 0, 1.7, 0);
    for (let i = 0; i < 3; i++) add(g, geo('wtband', () => new THREE.TorusGeometry(0.365, 0.015, 6, 24)), mat('#5aa9e6'), 0, 1.12 + i * 0.16, 0).rotation.x = Math.PI / 2;
    const d = ball(g, '#ffffff', 0.09, 0, 1.3, 0.37, 0.8, 1.1, 0.25);
    d.material = mat('#ffffff');
  },
  bridge() {}, // planks and railings are batched in finishBuilding
  lamp(g) {
    cyl(g, '#4a4a5a', 0.07, 0.09, 0.05, 0, 0, 0, 10);
    cyl(g, '#5a5a6a', 0.025, 0.03, 0.6, 0, 0, 0, 8);
    // A captive will-o'-the-wisp instead of a bulb.
    const bulb = ball(g, '#c8ffe8', 0.08, 0, 0.68, 0);
    bulb.material = mat('#c8ffe8', { emissive: '#3dffb0', emissiveIntensity: 1.1 });
    bulb.userData.flicker = { base: bulb.scale.clone() };
    cone(g, '#4a4a5a', 0.11, 0.08, 0, 0.74, 0, 8);
  },
  bench(g) {
    rbox(g, '#c8915b', 0.6, 0.05, 0.22, 0, 0.18, 0, 0.02);
    rbox(g, '#c8915b', 0.6, 0.16, 0.04, 0, 0.26, -0.1, 0.02);
    for (const x of [-0.25, 0.25]) for (const z of [-0.08, 0.08]) rbox(g, '#4a4a5a', 0.04, 0.18, 0.04, x, 0, z, 0.01);
  },
  mailbox(g) {
    cyl(g, '#8b5a2b', 0.03, 0.03, 0.3, 0, 0, 0, 6);
    rbox(g, '#ff6b6b', 0.18, 0.18, 0.26, 0, 0.3, 0, 0.07);
    rbox(g, '#ffd84d', 0.02, 0.12, 0.04, 0.1, 0.42, -0.05, 0.01);
  },
};

const glow = (color, emissive, k = 0.6) => mat(color, { emissive, emissiveIntensity: k });

/* ================================================================ realm buildings */
Object.assign(BB, {
  // ------------------------------------------------ rainforest (Maya)
  maizehut(g) {
    const s = BUILD_SPEC.maizehut;
    rbox(g, '#f5ead2', s.half * 2, s.wallH, s.half * 2, 0, 0, 0, 0.08);
    rbox(g, '#d9c8a2', s.half * 2 + 0.04, 0.06, s.half * 2 + 0.04, 0, 0, 0, 0.02);
    const roof = add(g, geo('thatch', () => new THREE.ConeGeometry(0.56, 0.62, 4)), mat('#d4a64a', { flatShading: true }), 0, s.wallH + 0.27, 0);
    roof.rotation.y = Math.PI / 4;
    add(g, geo('thatch2', () => new THREE.ConeGeometry(0.2, 0.22, 4)), mat('#b88a35'), 0, s.wallH + 0.5, 0).rotation.y = Math.PI / 4;
    door(g, 0, s.half + 0.005, 0, '#5a3a22', 0.3);
  },
  pyramid(g) {
    const tiers = [[1.7, 0.42, '#d8cfb2'], [1.36, 0.36, '#cfc5a6'], [1.02, 0.34, '#c7bd9d'], [0.7, 0.3, '#bfb493']];
    let y = 0;
    for (const [w, h, col] of tiers) {
      rbox(g, col, w, h, w, 0, y, 0, 0.04);
      rbox(g, '#b3a885', 0.3, h, 0.08, 0, y, w / 2 + 0.02, 0.02); // front stairs
      y += h;
    }
    rbox(g, '#e0d7bb', 0.5, 0.32, 0.42, 0, y, 0, 0.03);
    rbox(g, '#3a2f25', 0.14, 0.2, 0.02, 0, y, 0.215, 0.01);
    rbox(g, '#cdbf98', 0.44, 0.2, 0.06, 0, y + 0.32, -0.05, 0.02);
    for (const [x, z] of [[-0.8, 0.8], [0.8, -0.8], [-0.6, -0.6]]) ball(g, '#6fa35a', 0.09, x, 0.42, z, 1.2, 0.5, 1.2, 8);
  },
  observatory(g) {
    rbox(g, '#d8cfb2', 0.9, 0.25, 0.9, 0, 0, 0, 0.04);
    rbox(g, '#b3a885', 0.26, 0.25, 0.1, 0, 0, 0.47, 0.02);
    cyl(g, '#e6dcc0', 0.3, 0.32, 0.62, 0, 0.25, 0, 20);
    add(g, geo('obsDome', () => new THREE.SphereGeometry(0.31, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), mat('#d1c6a6'), 0, 0.87, 0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; rbox(g, '#3a2f25', 0.06, 0.14, 0.02, Math.sin(a) * 0.3, 0.98, Math.cos(a) * 0.3, 0.01).rotation.y = a; }
    door(g, 0, 0.315, 0, '#3a2f25', 0.22).position.y = 0.25;
  },
  chacaltar(g) {
    rbox(g, '#bdb39a', 0.7, 0.15, 0.7, 0, 0, 0, 0.03);
    rbox(g, '#cfc5a6', 0.46, 0.34, 0.36, 0, 0.15, 0, 0.03);
    rbox(g, '#5fa8a0', 0.36, 0.24, 0.04, 0, 0.2, 0.19, 0.03); // jade rain-god mask
    for (const x of [-0.08, 0.08]) { ball(g, '#ffffff', 0.035, x, 0.36, 0.215, 1, 1, 0.5, 8); ball(g, '#1f3a36', 0.016, x, 0.36, 0.23, 1, 1, 0.5, 6); }
    add(g, geo('chacNose', () => new THREE.TorusGeometry(0.04, 0.014, 6, 12, Math.PI * 1.4)), mat('#4a8f88'), 0, 0.28, 0.22).rotation.z = Math.PI;
    cyl(g, '#8f8670', 0.12, 0.08, 0.06, 0, 0.49, 0, 14);
    add(g, geo('chacWater', () => new THREE.CircleGeometry(0.1, 14)), mat('#4fc3ff', { roughness: 0.1 }), 0, 0.556, 0).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 3; i++) { const d = ball(g, '#7cc8ff', 0.025, (i - 1) * 0.1, 0.8, 0, 0.8, 1.3, 0.8, 8); d.userData.rise = { from: 0.95, to: 0.56, speed: 0.5, phase: i / 3, down: true }; }
  },
  cenote(g) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2; const rx = Math.cos(a) * 0.86; const rz = Math.sin(a) * 0.86;
      ball(g, i % 3 ? '#d9d2bf' : '#c9c1a9', 0.12, Math.max(-0.86, Math.min(0.86, rx * 1.08)), 0.03, Math.max(-0.86, Math.min(0.86, rz * 1.08)), 1.2, 0.7, 1, 6).material = mat(i % 3 ? '#d9d2bf' : '#c9c1a9', { flatShading: true });
    }
    const w = add(g, geo('cenoteWater', () => new RoundedBoxGeometry(1.8, 0.1, 1.8, 3, 0.05)), mat('#27c0b8', { roughness: 0.1, transparent: true, opacity: 0.9, emissive: '#0f8f88', emissiveIntensity: 0.2 }), 0, -0.13, 0);
    w.castShadow = false;
    for (const [x, z] of [[-0.7, -0.3], [0.5, -0.75], [0.75, 0.4]]) for (let k = 0; k < 3; k++) cyl(g, '#4caf50', 0.008, 0.008, 0.18, x + k * 0.03, -0.12, z, 4);
  },
  stele(g) {
    rbox(g, '#b8ad8c', 0.42, 0.08, 0.26, 0, 0, 0, 0.02);
    rbox(g, '#c9bfa3', 0.32, 0.7, 0.14, 0, 0.08, 0, 0.04);
    for (let k = 0; k < 3; k++) rbox(g, '#9e937a', 0.2, 0.12, 0.02, 0, 0.18 + k * 0.18, 0.07, 0.02);
    ball(g, '#6fa35a', 0.05, 0.12, 0.72, 0.05, 1.3, 0.5, 1, 6);
  },
  ropebridge() {},
  torch(g) {
    cyl(g, '#7a5236', 0.03, 0.04, 0.48, 0, 0, 0, 8);
    cone(g, '#5a3a22', 0.08, 0.1, 0, 0.44, 0, 8).rotation.x = Math.PI;
    const f = ball(g, '#ffb020', 0.07, 0, 0.58, 0, 1, 1.5, 1); f.material = glow('#ffb020', '#ff7a00', 1.2); f.userData.flicker = { base: f.scale.clone() };
    ball(g, '#fff3b0', 0.035, 0, 0.56, 0, 1, 1.4, 1).material = glow('#fff3b0', '#ffd34d', 1.2);
  },
  // ------------------------------------------------ undersea (Atlantis)
  shellhouse(g) {
    const s = BUILD_SPEC.shellhouse;
    rbox(g, '#ffe4ec', s.half * 2, s.wallH, s.half * 2, 0, 0, 0, 0.1);
    for (let i = 0; i < 5; i++) {
      const r = 0.38 - i * 0.07;
      add(g, geo('shellRing' + i, () => new THREE.TorusGeometry(r, 0.06 - i * 0.008, 8, 20)), mat(i % 2 ? '#f7c6d9' : '#f3b3c9'), 0.02 * i, s.wallH + 0.04 + i * 0.09, 0).rotation.x = Math.PI / 2;
    }
    cone(g, '#f7c6d9', 0.06, 0.14, 0.1, s.wallH + 0.45, 0, 10);
    const d = add(g, geo('shellDoor', () => new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16)), mat('#c97a9a'), 0, 0.14, s.half + 0.01);
    d.rotation.x = Math.PI / 2;
    for (const side of [1, -1]) {
      add(g, geo('porthole', () => new THREE.TorusGeometry(0.06, 0.015, 6, 16)), mat('#f2c94c'), side * (s.half + 0.01), 0.3, 0).rotation.y = Math.PI / 2;
      add(g, geo('portGlass', () => new THREE.CircleGeometry(0.055, 14)), mat('#9fe8ff', { emissive: '#3aa9d9', emissiveIntensity: 0.4 }), side * (s.half + 0.012), 0.3, 0).rotation.y = side * Math.PI / 2;
    }
  },
  atlantistemple(g) {
    const s = BUILD_SPEC.atlantistemple;
    rbox(g, '#e8f1f7', 1.84, 0.14, 1.84, 0, 0, 0, 0.03);
    rbox(g, '#dce8f0', 0.6, 0.07, 0.15, 0, 0, 0.95, 0.02);
    rbox(g, '#f5fbff', s.half * 2, s.wallH, s.half * 2, 0, 0.14, 0, 0.04);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const x = Math.cos(a) * 0.82; const z = Math.sin(a) * 0.82;
      cyl(g, '#ffffff', 0.065, 0.075, s.wallH, x, 0.14, z, 12);
      rbox(g, '#f2c94c', 0.18, 0.05, 0.18, x, 0.14 + s.wallH - 0.02, z, 0.01);
    }
    rbox(g, '#e8f1f7', 1.84, 0.12, 1.84, 0, 0.14 + s.wallH, 0, 0.03);
    rbox(g, '#f2c94c', 1.86, 0.03, 1.86, 0, 0.14 + s.wallH + 0.12, 0, 0.01);
    rbox(g, '#2a5f8f', 0.26, 0.42, 0.02, 0, 0.14, s.half + 0.01, 0.02);
    const orb = ball(g, '#bff6ff', 0.09, 0, 0.14 + s.wallH + 0.72, 0); orb.material = glow('#bff6ff', '#38d9ff', 1.2);
  },
  columns(g) {
    for (const [x, z, h] of [[-0.22, -0.18, 1.35], [0.22, -0.2, 0.95]]) {
      rbox(g, '#e8f1f7', 0.24, 0.07, 0.24, x, 0, z, 0.02);
      cyl(g, '#eef3f7', 0.075, 0.085, h, x, 0.07, z, 12);
      rbox(g, '#f2c94c', 0.22, 0.06, 0.22, x, 0.07 + h, z, 0.02);
    }
    const fallen = cyl(g, '#e3eaf0', 0.075, 0.075, 0.7, 0.05, 0.075, 0.22, 12);
    fallen.rotation.z = Math.PI / 2; fallen.position.y = 0.075;
    for (let i = 0; i < 4; i++) ball(g, '#cfd8df', 0.05, -0.3 + i * 0.18, 0.03, 0.4 - (i % 2) * 0.1, 1.2, 0.6, 1, 6);
    ball(g, '#6fd18a', 0.05, 0.22, 0.5, -0.12, 1.3, 0.5, 1, 6);
  },
  dome(g) {
    rbox(g, '#e8f1f7', 1.8, 0.1, 1.8, 0, 0, 0, 0.04);
    const glass = add(g, geo('domeGlass', () => new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), mat('#bfefff', { transparent: true, opacity: 0.35, roughness: 0.05 }), 0, 0.1, 0);
    glass.castShadow = false;
    for (let i = 0; i < 4; i++) add(g, geo('domeArc', () => new THREE.TorusGeometry(0.85, 0.018, 6, 24, Math.PI)), mat('#f2c94c'), 0, 0.1, 0).rotation.y = i * Math.PI / 4;
    for (let i = 0; i < 6; i++) { const a = i * 1.05; ball(g, ['#ff8fb1', '#ffd84d', '#9fd48b'][i % 3], 0.1, Math.cos(a) * 0.4, 0.16, Math.sin(a) * 0.4, 1, 0.8, 1, 10); }
    for (let k = 0; k < 5; k++) cyl(g, '#5fbf6a', 0.012, 0.012, 0.3, (k - 2) * 0.08, 0.1, 0, 4);
  },
  vent(g) {
    for (let i = 0; i < 4; i++) cyl(g, i % 2 ? '#4a4a52' : '#5a5a63', 0.22 - i * 0.04, 0.26 - i * 0.04, 0.14, 0, i * 0.14, 0, 10).material = mat(i % 2 ? '#4a4a52' : '#5a5a63', { flatShading: true });
    const hot = add(g, geo('ventGlow', () => new THREE.CircleGeometry(0.1, 12)), glow('#ff9a3d', '#ff6a00', 1.2), 0, 0.565, 0);
    hot.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 5; i++) { const b = ball(g, '#e6fbff', 0.035, 0, 0.6, 0, 1, 1, 1, 8); b.material = mat('#e6fbff', { transparent: true, opacity: 0.75 }); b.userData.rise = { from: 0.6, to: 1.6, speed: 0.45, phase: i / 5, wobble: 0.06 }; }
  },
  poseidon(g) {
    rbox(g, '#e8f1f7', 0.5, 0.4, 0.5, 0, 0, 0, 0.04);
    rbox(g, '#f2c94c', 0.52, 0.04, 0.52, 0, 0.36, 0, 0.01);
    add(g, geo('poseidonBody', () => new THREE.CapsuleGeometry(0.13, 0.36, 6, 12)), mat('#dfe9ef'), 0, 0.72, 0);
    ball(g, '#e8f0f5', 0.1, 0, 1.06, 0);
    cone(g, '#dfe9ef', 0.07, 0.14, 0, 0.88, 0.06, 8).rotation.x = Math.PI;
    for (let i = 0; i < 5; i++) cone(g, '#f2c94c', 0.02, 0.07, Math.cos(i * 0.6 + 1.6) * 0.08, 1.13, Math.sin(i * 0.6 + 1.6) * 0.06 - 0.02, 4);
    cyl(g, '#f2c94c', 0.014, 0.014, 1.0, 0.2, 0.42, 0, 6);
    for (const dx of [-0.05, 0, 0.05]) cone(g, '#f2c94c', 0.016, 0.1, 0.2 + dx, 1.42, 0, 4);
    rbox(g, '#f2c94c', 0.12, 0.02, 0.02, 0.2, 1.42, 0, 0.005);
  },
  treasure(g) {
    rbox(g, '#8b5a2b', 0.44, 0.24, 0.3, 0, 0, 0, 0.03);
    const lid = add(g, geo('chestLid', () => new THREE.CylinderGeometry(0.15, 0.15, 0.44, 12, 1, false, 0, Math.PI)), mat('#a0662f'), 0, 0.24, -0.05);
    lid.rotation.z = Math.PI / 2; lid.rotation.x = -0.5;
    for (const x of [-0.14, 0.14]) rbox(g, '#f2c94c', 0.04, 0.25, 0.31, x, 0, 0, 0.01);
    for (let i = 0; i < 6; i++) { const c = ball(g, '#ffd84d', 0.035, (i - 2.5) * 0.06, 0.26, 0.04 + (i % 2) * 0.04, 1, 0.35, 1, 8); c.material = glow('#ffd84d', '#ffb000', 0.3); }
  },
  pearllamp(g) {
    cyl(g, '#d9c9a8', 0.06, 0.08, 0.4, 0, 0, 0, 10);
    const sh = add(g, geo('lampShell', () => new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), mat('#f7c6d9', { side: THREE.DoubleSide }), 0, 0.42, 0);
    sh.rotation.x = Math.PI; sh.position.y = 0.48;
    const p = ball(g, '#fff6fb', 0.1, 0, 0.5, 0); p.material = glow('#fff6fb', '#ffd6f0', 1.0);
  },
  anchor(g) {
    cyl(g, '#5a6470', 0.03, 0.03, 0.62, 0, 0.05, 0, 8);
    add(g, geo('anchorRing', () => new THREE.TorusGeometry(0.07, 0.02, 6, 14)), mat('#5a6470'), 0, 0.72, 0);
    rbox(g, '#5a6470', 0.3, 0.04, 0.04, 0, 0.55, 0, 0.01);
    const arm = add(g, geo('anchorArm', () => new THREE.TorusGeometry(0.2, 0.025, 6, 16, Math.PI)), mat('#5a6470'), 0, 0.25, 0);
    arm.rotation.z = Math.PI;
    for (const x of [-0.2, 0.2]) cone(g, '#5a6470', 0.04, 0.08, x, 0.22, 0, 4);
    ball(g, '#6fd18a', 0.04, 0.05, 0.4, 0.03, 1.2, 0.5, 1, 6);
  },
});

const templates = new Map();
export function buildBuilding(defId) {
  if (!templates.has(defId)) {
    const group = new THREE.Group();
    BB[defId](group);
    finishBuilding(group,BUILDING_MAP[defId]);
    addInk(group);
    templates.set(defId,group);
  }
  // Independent transforms and animation state, shared geometry/materials.
  return templates.get(defId).clone();
}

/* ---------------------------------------------------------- markers */
export function warnSprite(urgent) {
  const key = 'warn' + urgent;
  if (!texCache.has(key)) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const x = cv.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0.15)'; x.beginPath(); x.ellipse(64, 70, 46, 46, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = urgent ? '#ff2d4b' : '#ff5a5a'; x.beginPath(); x.arc(64, 62, 46, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.stroke();
    x.fillStyle = '#ffffff'; x.font = 'bold 72px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(urgent ? '!!' : '!', 64, 66);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texCache.get(key), depthTest: false, transparent: true }));
  s.renderOrder = 10;
  s.scale.set(0.38, 0.38, 1);
  return s;
}
