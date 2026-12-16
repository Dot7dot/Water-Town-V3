// The 3D diorama city.
import { Spring } from './garden/spring.js';
import { LakeLife } from './garden/life.js';
import { foreground, realmSky } from './garden/foreground.js';
import { GardenCache } from './garden/cache.js';
import { Lake } from './garden/lake.js';
import { buildGarden, wildIsland } from './garden/island.js';
import { addInk, ensureInk, inkUniforms, INK_LAYER } from './garden/ink.js';
import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { GRID, PLANT_MAP, BUILDING_MAP } from './data.js';
import { buildPlant, buildBuilding, buildWallPlant, BUILD_SPEC, warnSprite, mat, STAGE_INDEX } from './models.js';
import { buildIndex, terrainAt, plantStage, plantStatus, landRect, nextLandCells, realmOf } from './game.js';

// Look of each realm: a bright enchanted-forest sky, warm golden key light,
// green-teal fill, magical teal water, mossy tiles and the floating base.
const TOWN_ANGLE = 0.67, TOWN_ELEVATION = 0.602;
const THEMES = {
  town: {
    sky: ['#8fd4cc', '#c8ecdc', '#fff4d8'], hemi: ['#e6fff2', '#b0a47a', 1.95], sun: ['#fff0d2', 2.8],
    water: { color: '#3fc8c0', emissive: '#16908a', opacity: 0.9 }, bed: '#2f6f6a',
    G: ['#8cc45a', '#80b852'], Gm: ['#62b45e', '#5aac57'], S: ['#e6d2a0', '#dec994'], Sm: ['#cdb88c', '#c5b084'],
    cloud: '#eafff4', life: false,
  },
  forest: {
    sky: ['#7cc8b0', '#c0e8cc', '#fff0d0'], hemi: ['#e0fff0', '#8f9a68', 1.9], sun: ['#ffecc8', 2.5],
    water: { color: '#2fbba2', emissive: '#12806e', opacity: 0.9 }, bed: '#2a6258',
    G: ['#64aa54', '#5ca14d'], Gm: ['#4c9a50', '#469249'], S: ['#d2c6a6', '#c8bc9a'], Sm: ['#b6aa8a', '#aea282'],
    cloud: '#e2fff0', life: false,
  },
  sea: {
    sky: ['#8ee6ea', '#2aa6c0', '#0c4a6a'], hemi: ['#c8f8ff', '#2a6a80', 1.5], sun: ['#d4fbff', 1.8],
    water: { color: '#145a80', emissive: '#0a5a70', opacity: 0.86 }, bed: '#0a2a40',
    G: ['#88aaae', '#80a2a6'], Gm: ['#709a9e', '#689296'], S: ['#eedfb4', '#e6d6a8'], Sm: ['#d6c698', '#cebe8f'],
    cloud: '#ffffff', life: true,
  },
};
// Plants are grown into unique vertex buffers. Only release these, never
// the shared building template geometry or the common foliage material.
function releasePlant(root) {
  root.traverse(o => { if (o.userData.plantGeometry) o.geometry.dispose(); });
}

const plantBaseY = (sp) => (sp.float ? WATER_Y : sp.sink ? -0.3 : 0);

const WATER_Y = -0.08;
const H = GRID / 2;
export const cellCenter = (x, z, size = 1) => new THREE.Vector3(x + size / 2 - H, 0, z + size / 2 - H);

export function wallTransform(b, side, u) {
  const def = BUILDING_MAP[b.def];
  const spec = BUILD_SPEC[b.def] || { half: 0.4, wallH: 0.6 };
  const c = cellCenter(b.x, b.z, def.size);
  const segW = (spec.half * 2) / def.size;
  const along = -spec.half + (u + 0.5) * segW;
  const off = spec.half + 0.03;
  const pos = new THREE.Vector3(c.x, spec.wallH / 2 + 0.02, c.z);
  let ry = 0;
  if (side === 0) { pos.z += off; pos.x += along; ry = 0; }
  if (side === 1) { pos.x += off; pos.z += along; ry = Math.PI / 2; }
  if (side === 2) { pos.z -= off; pos.x += along; ry = Math.PI; }
  if (side === 3) { pos.x -= off; pos.z += along; ry = -Math.PI / 2; }
  return { pos, ry, w: segW * 0.96, h: spec.wallH * 0.96 };
}

function plantInfo(p) {
  return { species: p.species, stage: plantStage(p), leaves: p.leaves, perfectDays: p.perfectDays, seed: p.id, dead: p.dead };
}

export class CityScene {
  constructor(container, { onTap } = {}) {
    this.container = container;
    this.onTap = onTap;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.skies = {};
    this.themeId = null;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.camera.layers.enable(INK_LAYER);
    this.target = new THREE.Vector3(0, 0, 0);
    this.targetGoal = this.target.clone();
    this.theta = TOWN_ANGLE; this.elevation = this.elevationGoal = TOWN_ELEVATION; this.thetaGoal = this.theta;
    this.zoom = 1; this.zoomGoal = 1;
    this.viewH = 11; this.viewHGoal = 11;

    const hemi = new THREE.HemisphereLight('#dff1ff', '#ffe6cc', 1.25);
    this.scene.add(hemi);
    this.hemi = hemi;
    const sun = new THREE.DirectionalLight('#fff4e0', 1.9);
    this.sun = sun;
    sun.position.set(9, 13, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    this.renderer.shadowMap.autoUpdate = false;
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.renderer.shadowMap.autoUpdate = false;
      this.lake.dirty = this.renderer.shadowMap.needsUpdate = true;
    });
    sun.shadow.camera.left = -9; sun.shadow.camera.right = 9; sun.shadow.camera.top = 9; sun.shadow.camera.bottom = -9;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 40;
    sun.shadow.bias = -0.00018; sun.shadow.normalBias = 0.009;
    sun.shadow.radius = 3;
    this.scene.add(sun);
    this.scene.add(new THREE.AmbientLight('#e0fff0', 0.3));

    this.world = new THREE.Group(); this.scene.add(this.world);
    this.tiles = new THREE.Group(); this.world.add(this.tiles);
    this.objects = new THREE.Group(); this.world.add(this.objects);
    this.overlay = new THREE.Group(); this.world.add(this.overlay);
    this.fx = new THREE.Group(); this.world.add(this.fx);
    this.markers = new THREE.Group(); this.world.add(this.markers);
    this.clouds = new THREE.Group(); this.scene.add(this.clouds);
    this.seaLife = new THREE.Group(); this.scene.add(this.seaLife);

    this.nodes = new Map(); // id -> { obj, sig }
    this.tileMeshes = [];
    this.animated = [];
    this.particles = [];
    this.bounces = [];
    this.ghost = null;
    this.selection = null;
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.clock = new THREE.Clock();

    this.cache = new GardenCache();
    this.scene.add(this.cache.quad);
    this.lake = new Lake();
    this.life = new LakeLife();
    this.spring = new Spring();
    this.foreground = foreground();
    this.scene.add(this.lake.mesh, this.life.group, this.foreground, this.spring.group);
    this.buildIsland();
    this.buildClouds();
    this.buildSeaLife();
    this.setTheme('town');
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(container);
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setTheme(id) {
    if (this.themeId === id) return;
    this.themeId = id;
    const th = this.theme = THEMES[id] || THEMES.town;
    this.skies[id] ||= realmSky(th.sky,th.life);
    this.scene.background = this.skies[id];
    this.sun.position.set(...(id === 'town' ? [9,13,4] : [-6,12,8]));
    this.hemi.color.set(th.hemi[0]); this.hemi.groundColor.set(th.hemi[1]); this.hemi.intensity = th.hemi[2];
    this.sun.color.set(th.sun[0]); this.sun.intensity = th.sun[1];
    this.waterMat.color.set(th.water.color); this.waterMat.emissive.set(th.water.emissive); this.waterMat.opacity = th.water.opacity;
    this.cloudMat.color.set(th.cloud); this.cloudMat.emissive.set(th.cloud);
    this.plan = false;
    this.inGarden = id === 'town';
    this.clouds.visible = !th.life && !this.inGarden;
    this.lake.mesh.visible = this.inGarden;
    this.foreground.visible = this.life.group.visible = this.spring.group.visible = this.inGarden;
    this.theta = this.thetaGoal = this.inGarden ? TOWN_ANGLE : Math.PI / 4;
    this.elevation = this.elevationGoal = this.inGarden ? TOWN_ELEVATION : 0.62;
    this.seaLife.visible = th.life;
  }

  buildIsland() {
    this.tileGeo = new RoundedBoxGeometry(0.97, 0.3, 0.97, 2, 0.07);
    ensureInk(this.tileGeo, 0.6);
    this.bedGeo = new RoundedBoxGeometry(1, 0.2, 1, 1, 0.02);
    this.waterGeo = new THREE.BoxGeometry(1.0, 0.1, 1.0);
    this.waterMat = new THREE.MeshStandardMaterial({ color: '#3fb0f0', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.93, emissive: '#1e7fc0', emissiveIntensity: 0.18 });
    // The town spring shares the lake clock but has a shallower bed.
    this.stream = this.waterMat.clone();
    this.stream.color.set(THEMES.town.water.color);
    this.stream.emissive.set(THEMES.town.water.emissive);
    this.stream.onBeforeCompile = shader => {
      shader.uniforms.tick = this.lake.uniforms.time;
      shader.vertexShader = 'varying vec2 channel;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n channel = (modelMatrix*vec4(position,1.)).xz;');
      shader.fragmentShader = 'varying vec2 channel; uniform float tick;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float a = sin(21.*channel.x-1.6*tick+cos(13.*channel.y))+cos(24.*channel.y+tick);
        float b = cos(37.*channel.y+sin(15.*channel.x-tick)+a);
        float gleam = smoothstep(.72,.985,b)*smoothstep(.13,1.26,a);
        diffuseColor.rgb *= vec3(.68,.82,.95)+a*.084;
        diffuseColor.rgb += vec3(.73,.94,.96)*gleam;
      `);
    };
    this.ghostGeo = new THREE.PlaneGeometry(0.9,0.9);
    this.ghostMat = new THREE.MeshBasicMaterial({ map: this.lockedTexture(), transparent: true, opacity: 0.85, depthWrite: false });
    this.meadow = new Map();
    this.landKey = null;
    this.landLevel = null;
    this.rising = [];
    this.ghostTiles = [];
  }

  lockedTexture() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d');
    x.beginPath();
    if (x.roundRect) x.roundRect(10, 10, 108, 108, 22); else x.rect(10, 10, 108, 108);
    x.fillStyle = 'rgba(255,255,255,0.45)'; x.fill();
    x.setLineDash([14, 10]); x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,0.95)'; x.stroke();
    x.setLineDash([]);
    // tiny padlock
    x.fillStyle = 'rgba(90,150,200,0.75)';
    x.fillRect(50, 62, 28, 22);
    x.lineWidth = 6; x.strokeStyle = 'rgba(90,150,200,0.75)';
    x.beginPath(); x.arc(64, 62, 9, Math.PI, 0); x.stroke();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // (Re)build the open land, the preview of the next expansion and the floating soil base.
  rebuildLand(state) {
    const rect = landRect(state);
    const key = `${realmOf(state)}:${(state.terrain || []).join('')}|${rect.join(',')}`;
    if (key === this.landKey) return;
    const grew = this.landLevel != null && state.landLevel > this.landLevel && this.landKey && this.landKey.split('|')[0] === key.split('|')[0];
    const oldRect = this.rect;
    this.landKey = key;
    this.landLevel = state.landLevel;
    this.plan = false;
    this.rect = rect;
    if (this.garden) {
      this.garden.children.forEach(mesh => { mesh.geometry.dispose(); mesh.material.dispose(); });
      this.garden = null;
    }
    this.tiles.clear();
    this.tileMeshes = [];
    this.ghostTiles = [];
    this.rising = [];
    const [x0, z0, x1, z1] = rect;
    const water = [];
    const isNew = (x, z) => grew && oldRect && !(x >= oldRect[0] && x <= oldRect[2] && z >= oldRect[1] && z <= oldRect[3]);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const t = terrainAt(state, x, z);
        const c = cellCenter(x, z);
        const cell = new THREE.Group();
        if (t === 'W') {
          water.push([x-x0,z-z0]);
          const bed = new THREE.Mesh(this.bedGeo, mat(this.theme.bed));
          bed.position.set(c.x, -0.42, c.z); bed.receiveShadow = true; bed.userData.noInk = true; cell.add(bed);
          const w = new THREE.Mesh(this.waterGeo, this.inGarden ? this.stream : this.waterMat);
          w.position.set(c.x, WATER_Y - 0.05, c.z); w.receiveShadow = true;
          w.userData = { kind: 'tile', x, z };
          cell.add(w); this.tileMeshes.push(w);
        } else {
          const m = new THREE.Mesh(this.tileGeo, mat('#8fd16a'));
          m.position.set(c.x, -0.15, c.z);
          m.receiveShadow = true;
          m.userData = { kind: 'tile', x, z, terrain: t };
          addInk(m);
          cell.add(m); this.tileMeshes.push(m);
        }
        this.tiles.add(cell);
        if (!this.reducedMotion && isNew(x, z)) {
          const d = Math.abs(x - (x0 + x1) / 2) + Math.abs(z - (z0 + z1) / 2);
          cell.position.y = -3; cell.scale.setScalar(0.2);
          this.rising.push({ obj: cell, t: -0.35 - d * 0.06 });
        }
      }
    }
    // next expansion preview
    for (const { x, z } of nextLandCells(state)) {
      const c = cellCenter(x, z);
      const g = new THREE.Mesh(this.ghostGeo, this.ghostMat);
      g.rotation.x = -Math.PI / 2;
      g.position.set(c.x, -0.06, c.z);
      g.userData = { kind: 'tile', x, z, locked: true, phase: (x * 7 + z * 3) % 10 };
      g.visible = false;
      this.tiles.add(g); this.ghostTiles.push(g);
    }
    // floating soil base sized to the open land
    const w = x1 - x0 + 1; const d = z1 - z0 + 1;
    const cx = (x0 + x1 + 1) / 2 - H; const cz = (z0 + z1 + 1) / 2 - H;
    this.garden = this.inGarden ? buildGarden(w,d,water) : wildIsland(w,d,this.theme.life);
    this.garden.position.set(cx,0,z0-H);
    this.tiles.add(this.garden);
    if (this.inGarden) {
      this.spring.place(this.garden);
      this.lake.uniforms.shore.value.set(cx, cz, w / 2 + 0.6, d / 2 + 0.48);
    }
    for (const c of this.clouds.children) c.userData.r = Math.max(w,d)/2 + 3.5 + c.userData.ri;
    this.fitView(true);
    if (!oldRect || !grew) {
      this.viewH = this.viewHGoal;
      this.target.copy(this.targetGoal);
      this.updateCamera();
    }
  }

  refreshTiles(state) {
    this.rebuildLand(state);
    const idx = buildIndex(state);
    for (const m of this.tileMeshes) {
      const { x, z, terrain } = m.userData;
      if (!terrain) continue;
      m.visible = !idx.pond.has(`${x},${z}`); // a pond / cenote shows its water instead of the ground
      const moist = idx.moist.has(`${x},${z}`);
      const alt = (x + z) % 2 === 0;
      const th = this.theme;
      const pal = terrain === 'S' ? (moist ? th.Sm : th.S) : (moist ? th.Gm : th.G);
      const shade = alt ? pal[0] : pal[1];
      if (!this.meadow.has(shade)) {
        const turf = mat(shade).clone();
        turf.map = this.lake.uniforms.noiseMap.value.clone();
        turf.map.minFilter = THREE.LinearMipmapLinearFilter;
        turf.map.generateMipmaps = true;
        turf.map.needsUpdate = true;
        turf.map.repeat.set(0.67, 0.67);
        turf.color.multiplyScalar(1.52);
        this.meadow.set(shade, turf);
      }
      m.material = this.meadow.get(shade);
    }
  }

  buildClouds() {
    const cm = this.cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.45, transparent:true, opacity:0.18, depthWrite:false });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const n = 3 + (i % 3);
      for (let k = 0; k < n; k++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.5 + (k % 2) * 0.25, 14, 10), cm);
        s.position.set(k * 0.6 - n * 0.3, (k % 2) * 0.2, (k % 3) * 0.2);
        g.add(s);
      }
      g.userData = { a: (i / 5) * Math.PI * 2, r: 9 + (i % 2) * 2.5, ri: (i % 2) * 2.5, y: -2.4 - (i % 3) * 0.7, speed: 0.02 + i * 0.004 };
      this.clouds.add(g);
    }
  }

  // bubbles and little fish for the undersea realm
  buildSeaLife() {
    const bm = new THREE.MeshStandardMaterial({ color: '#e6fbff', transparent: true, opacity: 0.55, roughness: 0.1 });
    const bg = new THREE.SphereGeometry(0.08, 10, 8);
    for (let i = 0; i < 26; i++) {
      const b = new THREE.Mesh(bg, bm);
      b.scale.setScalar(0.5 + Math.random());
      b.userData = { bubble: { x: (Math.random() - 0.5) * 16, z: (Math.random() - 0.5) * 16, phase: Math.random(), speed: 0.05 + Math.random() * 0.06 } };
      this.seaLife.add(b);
    }
    const colors = [['#ffb347', '#ffffff'], ['#6fd3ff', '#ffe066'], ['#ff8fb1', '#ffffff'], ['#b59cff', '#ffe066']];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Group();
      const [c1, c2] = colors[i % colors.length];
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat(c1)); body.scale.set(1.6, 1, 0.6); f.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 6), mat(c2)); tail.rotation.z = Math.PI / 2; tail.position.x = -0.3; f.add(tail);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), mat('#1a1a2a')); eye.position.set(0.16, 0.04, 0.08); f.add(eye);
      addInk(f);
      f.userData = { fish: { r: 5.5 + i * 0.9, y: 0.8 + (i % 3) * 0.9, speed: 0.18 + i * 0.03, phase: i * 1.3, dir: i % 2 ? 1 : -1 } };
      this.seaLife.add(f);
    }
  }

  /* --------------------------------------------------------- sync */
  sync(state, now) {
    this.setTheme(realmOf(state));
    this.state = state;
    this.refreshTiles(state);
    const seen = new Set();
    const bById = new Map(state.buildings.map((b) => [b.id, b]));
    for (const b of state.buildings) {
      seen.add(b.id);
      const sig = `${b.def}|${b.x}|${b.z}|${b.rot || 0}`;
      const node = this.nodes.get(b.id);
      if (node && node.sig === sig) continue;
      if (node) { releasePlant(node.obj); this.objects.remove(node.obj); }
      const obj = buildBuilding(b.def);
      const def = BUILDING_MAP[b.def];
      obj.position.copy(cellCenter(b.x, b.z, def.size));
      obj.rotation.y = (b.rot || 0) * Math.PI / 2;
      obj.userData = { kind: 'building', id: b.id };
      this.objects.add(obj);
      this.nodes.set(b.id, { obj, sig });
    }
    this.markers.clear();
    for (const p of state.plants) {
      if (p.stored) continue;
      seen.add(p.id);
      const sp = PLANT_MAP[p.species];
      const stage = plantStage(p);
      let sig = `${p.species}|${stage}|${Math.min(p.leaves, 14)}|${Math.min(p.perfectDays, 8)}|${p.dead}`;
      let pos; let ry = 0;
      if (p.wall) {
        const b = bById.get(p.wall.b);
        if (!b) continue;
        const tr = wallTransform(b, p.wall.side, p.wall.u);
        sig += `|w${b.x},${b.z},${p.wall.side},${p.wall.u}`;
        pos = tr.pos; ry = tr.ry;
        const node = this.nodes.get(p.id);
        if (!node || node.sig !== sig) {
          if (node) { releasePlant(node.obj); this.objects.remove(node.obj); }
          const mesh = buildWallPlant(plantInfo(p), tr.w, tr.h);
          const obj = new THREE.Group(); obj.add(mesh);
          obj.position.copy(pos); obj.rotation.y = ry;
          obj.userData = { kind: 'plant', id: p.id };
          this.objects.add(obj);
          this.nodes.set(p.id, { obj, sig });
        }
      } else {
        pos = cellCenter(p.x, p.z, sp.size);
        pos.y = plantBaseY(sp);
        sig += `|${p.x},${p.z}`;
        const node = this.nodes.get(p.id);
        if (!node || node.sig !== sig) {
          if (node) { releasePlant(node.obj); this.objects.remove(node.obj); }
          const obj = buildPlant(plantInfo(p));
          obj.position.copy(pos);
          obj.rotation.y = (parseInt(p.id.slice(1), 10) * 1.7) % (Math.PI * 2);
          obj.userData = { kind: 'plant', id: p.id };
          this.objects.add(obj);
          this.nodes.set(p.id, { obj, sig });
        }
      }
      const st = plantStatus(state, p, now);
      if (st.warn) {
        const s = warnSprite(st.urgent);
        const top = pos.clone();
        top.y = new THREE.Box3().setFromObject(this.nodes.get(p.id).obj).max.y + 0.2;
        s.position.copy(top);
        s.userData = { base: top.y, urgent: st.urgent };
        this.markers.add(s);
      }
    }
    for (const [id, node] of this.nodes) {
      if (!seen.has(id)) { releasePlant(node.obj); this.objects.remove(node.obj); this.nodes.delete(id); }
    }
    this.lake.dirty = this.renderer.shadowMap.needsUpdate = true;
    this.collectAnimated();
    // Transparent panes, water and spinning parts stay live. Everything
    // else can share the terrain's depth and colour buffers while at rest.
    this.still = new Set();
    const live = new Set(this.animated);
    for (const obj of [...this.objects.children, ...this.tiles.children]) {
      if (obj===this.garden || obj.userData.locked) continue;
      let fixed = true;
      obj.traverse(o=>{ if (live.has(o) || o.material?.transparent) fixed=false; });
      if (fixed) this.still.add(obj);
    }
    if (this.selection) this.select(this.selection.id);
  }

  collectAnimated() {
    this.animated = [];
    this.objects.traverse((o) => {
      const u = o.userData;
      if (u.spin || u.orbit || u.bob || u.drip || u.fall || u.sway || u.rise || u.flicker) this.animated.push(o);
    });
  }

  /* ------------------------------------------------------- camera */
  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (!this.container.clientWidth || (this.width === w && this.height === h)) return;
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2600000 / (w * h))));
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.aspect = w / h;
    this.fitView(false);
    this.viewH = this.viewHGoal;
    if (this.plan) this.mapView();
    this.updateCamera();
  }

  // Frame the open land: small towns are shown up close, the camera pulls back as the land grows.
  fitView(recenter) {
    if (!this.aspect) return;
    const [x0, z0, x1, z1] = this.rect || [0, 0, GRID - 1, GRID - 1];
    const w = x1 - x0 + 1; const d = z1 - z0 + 1;
    const span = (w+d)*0.713;
    // Include the margins, even on a fully expanded phone-sized island.
    this.viewHGoal = Math.max((span+(this.inGarden?1.48:1.99))/this.aspect,6.73+(w+d-5)*0.51);
    if (recenter) {
      this.targetGoal.set((x0+x1+1)/2-H,-0.246,(z0+z1+1)/2-H);
      this.zoomGoal = 1;
    }
  }

  updateCamera() {
    const halfH = this.viewH / 2 / this.zoom;
    const halfW = halfH * this.aspect;
    // All rays, including those at the bottom of a zoomed-out portrait
    // viewport, must intersect the water in front of the camera.
    const elev = this.elevation;
    const dist = 40 + halfH / Math.sin(elev);
    Object.assign(this.camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH, far: 2 * dist + 40 });
    this.camera.updateProjectionMatrix();
    this.lake.dirty = true;
    this.updateInk();
    this.camera.position.set(
      this.target.x + Math.sin(this.theta) * Math.cos(elev) * dist,
      this.target.y + Math.sin(elev) * dist,
      this.target.z + Math.cos(this.theta) * Math.cos(elev) * dist,
    );
    this.camera.lookAt(this.target);
  }

  // Keep the linework a constant, crisp screen width; ease it slightly
  // thinner when the whole island is in view so small plants stay legible,
  // and never let it grow past the base width when zoomed in.
  updateInk() {
    const { width, height } = this.renderer.domElement;
    inkUniforms.inkScreen.value.set(width, height);
    const perUnit = (this.height || height) / (this.viewH / this.zoom);
    inkUniforms.inkSize.value = 1.6 * this.renderer.getPixelRatio() * THREE.MathUtils.clamp(Math.sqrt(perUnit / 70), 0.68, 1);
  }

  mapView(wall = false) {
    this.plan = true;
    const [x0, z0, x1, z1] = this.rect;
    const w = x1 - x0 + 1, d = z1 - z0 + 1;
    this.thetaGoal = wall ? -0.52 : 0;
    this.elevationGoal = wall ? 0.54 : 1.12;
    this.targetGoal.set((x0 + x1 + 1) / 2 - H, 0.25, (z0 + z1 + 1) / 2 - H);
    this.zoomGoal = THREE.MathUtils.clamp(this.viewHGoal / Math.max((w + 2.24) / this.aspect, d * 1.35 + 1.4), 0.7, 3.2);
  }

  home() {
    this.plan = false;
    this.thetaGoal = this.inGarden ? TOWN_ANGLE : Math.PI / 4;
    this.elevationGoal = this.inGarden ? TOWN_ELEVATION : 0.62;
    this.fitView(true);
  }

  setZoom(z) { this.zoomGoal = Math.max(0.7, Math.min(3.2, z)); }

  bindInput() {
    const el = this.canvas;
    el.style.touchAction = 'none';
    const pts = new Map();
    let start = null; let pinch = null; let moved = false;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture?.(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { start = { x: e.clientX, y: e.clientY, t: e.timeStamp }; moved = false; }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoomGoal, ang: Math.atan2(b.y - a.y, b.x - a.x), theta: this.thetaGoal };
        moved = true;
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.setZoom(pinch.zoom * (d / pinch.d));
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        this.thetaGoal = pinch.theta - (ang - pinch.ang);
        return;
      }
      if (pts.size === 1 && start) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) moved = true;
        if (moved) {
          if (this.inGarden && !e.shiftKey && !this.plan) {
            this.thetaGoal -= (e.clientX - prev.x) * 0.008;
            this.elevationGoal = THREE.MathUtils.clamp(this.elevationGoal + (e.clientY - prev.y) * 0.006, 0.18, 1.35);
          } else this.pan(e.clientX - prev.x, e.clientY - prev.y);
        }
      }
    });
    const end = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2 && pinch) {
        pinch = null;
        // snap rotation to the nearest quarter for a tidy isometric view
        if (!this.inGarden && !this.plan) this.thetaGoal = Math.round((this.thetaGoal - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4;
      }
      if (pts.size === 0 && start && !moved && e.timeStamp - start.t < 600 && e.type === 'pointerup') {
        const pick = this.pick(e.clientX, e.clientY);
        if (pick && this.onTap) this.onTap(pick);
      }
      if (pts.size === 0) start = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.setZoom(this.zoomGoal * (e.deltaY < 0 ? 1.1 : 0.9)); }, { passive: false });
  }

  pan(dx, dy) {
    const worldPerPx = (this.viewH / this.zoom) / this.canvas.clientHeight;
    const right = new THREE.Vector3(Math.cos(this.theta), 0, -Math.sin(this.theta));
    const fwd = new THREE.Vector3(-Math.sin(this.theta), 0, -Math.cos(this.theta));
    this.target.addScaledVector(right, -dx * worldPerPx);
    this.target.addScaledVector(fwd, dy * worldPerPx / Math.sin(this.elevation) * 0.9);
    const [x0, z0, x1, z1] = this.rect || [0, 0, GRID - 1, GRID - 1];
    this.target.x = Math.max(x0 - H - 1, Math.min(x1 + 1 - H + 1, this.target.x));
    this.target.z = Math.max(z0 - H - 1, Math.min(z1 + 1 - H + 1, this.target.z));
    this.targetGoal.copy(this.target);
    this.updateCamera();
  }

  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const targets = [this.objects,this.tiles,this.overlay];
    if (this.inGarden) {
      targets.push(this.lake.mesh,this.spring.wheel,this.spring.fall);
      if (!this.plan) targets.push(this.spring.drop);
    }
    const hits = ray.intersectObjects(targets,true);
    // A decorative branch must never swallow a placement in the overhead view.
    if (this.plan) {
      const playable = hits.findIndex(hit => {
        let node = hit.object;
        while (node && !node.userData.kind) node = node.parent;
        return node && ['plant', 'building', 'tile'].includes(node.userData.kind);
      });
      if (playable > 0) hits.unshift(hits.splice(playable, 1)[0]);
    }
    if (this.plan && this.overlay.children.length) {
      const mark = hits.findIndex(hit => hit.object.userData.kind === 'cellmark' || hit.object.userData.kind === 'wallslot');
      if (mark > 0) hits.unshift(hits.splice(mark, 1)[0]);
    }
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.kind && o.parent) o = o.parent;
      if (!o || !o.userData.kind || !o.visible) continue;
      const cell = { x: Math.floor(h.point.x + H), z: Math.floor(h.point.z + H) };
      const res = { kind: o.userData.kind, id: o.userData.id, cell, point: h.point };
      if (!this.reducedMotion && res.kind === 'lake') {
        this.lake.disturb(h.point);
        this.life.attract(h.point);
      }
      if (this.inGarden && !this.reducedMotion && (res.kind === 'canopy' || res.kind === 'shore')) this.life.scatter(h.point);
      if (o.userData.kind === 'tile') { res.cell = { x: o.userData.x, z: o.userData.z }; res.locked = !!o.userData.locked; }
      if (o.userData.kind === 'wallslot') { res.kind = 'wall'; res.wall = o.userData.wall; return res; }
      if (o.userData.kind === 'cellmark') { res.kind = 'tile'; res.mark = true; res.cell = { x: o.userData.x, z: o.userData.z }; return res; }
      if (o.userData.kind === 'ghost') continue;
      if (o.userData.kind === 'building' && h.face) {
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        if (Math.abs(n.y) < 0.5) {
          const b = this.state.buildings.find((v) => v.id === o.userData.id);
          if (b) {
            const def = BUILDING_MAP[b.def];
            const side = Math.abs(n.x) > Math.abs(n.z) ? (n.x > 0 ? 1 : 3) : (n.z > 0 ? 0 : 2);
            const along = side === 0 || side === 2 ? h.point.x + H - b.x : h.point.z + H - b.z;
            res.wall = { b: b.id, side, u: Math.max(0, Math.min(def.size - 1, Math.floor(along))) };
          }
        }
      }
      return res;
    }
    return null;
  }

  /* --------------------------------------------- overlays & ghost */
  clearOverlay() {
    this.overlay.clear();
    this.setGhost(null);
  }

  spotTexture() {
    if (this._spotTex) return this._spotTex;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d');
    const rr = (p, r) => { x.beginPath(); if (x.roundRect) x.roundRect(p, p, 128 - p * 2, 128 - p * 2, r); else x.rect(p, p, 128 - p * 2, 128 - p * 2); };
    rr(10, 22); x.fillStyle = 'rgba(255,255,255,0.55)'; x.fill();
    x.lineWidth = 12; x.strokeStyle = '#1ee07a'; x.stroke();
    rr(26, 12); x.fillStyle = 'rgba(30,224,122,0.25)'; x.fill();
    this._spotTex = new THREE.CanvasTexture(cv);
    this._spotTex.colorSpace = THREE.SRGBColorSpace;
    return this._spotTex;
  }

  showSpots(spots, size = 1) {
    this.overlay.clear();
    const g = new THREE.PlaneGeometry(0.94 * size + (size - 1) * 0.04, 0.94 * size + (size - 1) * 0.04);
    const m = new THREE.MeshBasicMaterial({ map: this.spotTexture(), transparent: true, depthWrite: false });
    this.spotMat = m;
    const wm = new THREE.MeshBasicMaterial({ map: this.spotTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (const s of spots) {
      if (s.wall) {
        const b = this.state.buildings.find((v) => v.id === s.wall.b);
        if (!b) continue;
        const tr = wallTransform(b, s.wall.side, s.wall.u);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(tr.w * 0.9, tr.h * 0.9), wm);
        p.position.copy(tr.pos); p.rotation.y = tr.ry;
        p.position.add(new THREE.Vector3(Math.sin(tr.ry) * 0.02, 0, Math.cos(tr.ry) * 0.02));
        p.userData = { kind: 'wallslot', wall: s.wall };
        this.overlay.add(p);
      } else {
        const p = new THREE.Mesh(g, m);
        p.rotation.x = -Math.PI / 2;
        const c = cellCenter(s.x, s.z, size);
        const water = terrainAt(this.state, s.x, s.z) === 'W';
        p.position.set(c.x, (water ? WATER_Y : 0) + 0.03, c.z);
        p.userData = { kind: 'cellmark', x: s.x, z: s.z };
        p.renderOrder = 2;
        this.overlay.add(p);
      }
    }
  }

  // spec: {type:'building', def} | {type:'plant', plant} | {type:'seed'}
  setGhost(spec, spot, valid) {
    if (this.ghost) {
      releasePlant(this.ghost);
      this.ghost.traverse(o=>{ if (o.isMesh && !o.isInk) o.material.dispose(); });
      this.world.remove(this.ghost);
      this.ghost = null;
    }
    if (!spec || !spot) return;
    let obj; let size = 1;
    if (spec.type === 'building') { obj = buildBuilding(spec.def); size = BUILDING_MAP[spec.def].size; obj.rotation.y = (spec.rot || 0) * Math.PI / 2; }
    else if (spec.type === 'plant') {
      const sp = PLANT_MAP[spec.plant.species]; size = sp.size;
      if (sp.kind === 'wall') obj = new THREE.Group();
      else obj = buildPlant(plantInfo(spec.plant));
    } else {
      obj = new THREE.Group();
      const bag = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), mat('#d9a066'));
      bag.position.y = 0.3; obj.add(bag);
    }
    obj.traverse((o) => {
      if (o.isInk) o.visible = false;
      else if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; o.castShadow = false; }
    });
    const g = new THREE.Group(); g.add(obj);
    if (spot.wall) {
      const b = this.state.buildings.find((v) => v.id === spot.wall.b);
      if (b) {
        const tr = wallTransform(b, spot.wall.side, spot.wall.u);
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(tr.w, tr.h), new THREE.MeshBasicMaterial({ color: valid ? '#3cf08a' : '#ff5a5a', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
        plane.position.copy(tr.pos).add(new THREE.Vector3(Math.sin(tr.ry) * 0.04, 0, Math.cos(tr.ry) * 0.04)); plane.rotation.y = tr.ry;
        g.add(plane);
      }
    } else {
      const c = cellCenter(spot.x, spot.z, size);
      obj.position.copy(c);
      if (spec.type === 'plant') obj.position.y = plantBaseY(PLANT_MAP[spec.plant.species]);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(size - 0.06, size - 0.06), new THREE.MeshBasicMaterial({ color: valid ? '#3cf08a' : '#ff5a5a', transparent: true, opacity: 0.55, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(c.x, 0.04, c.z);
      g.add(pad);
    }
    g.userData = { kind: 'ghost' };
    this.ghost = g;
    this.world.add(g);
  }

  select(id) {
    if (this.selection) { this.world.remove(this.selection.ring); this.selection = null; }
    if (!id) return;
    const node = this.nodes.get(id);
    if (!node) return;
    const box = new THREE.Box3().setFromObject(node.obj);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const r = Math.max(size.x, size.z) * 0.6 + 0.1;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffd84d' }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(center.x, Math.max(0.03, box.min.y + 0.03), center.z);
    this.world.add(ring);
    this.selection = { id, ring };
  }

  /* --------------------------------------------------------- FX */
  rain(intensity = 1) {
    if (this.reducedMotion) return;
    const [x0,z0,x1,z1] = this.rect;
    if (this.inGarden) this.spring.boost = 1.88;
    const n = Math.round(50 * intensity);
    const g = new THREE.SphereGeometry(0.05, 8, 6);
    const m = new THREE.MeshStandardMaterial({ color: '#6cc6ff', transparent: true, opacity: 0.85, roughness: 0.1 });
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(g, m);
      d.scale.set(1, 2.2, 1);
      d.position.set(x0-H+Math.random()*(x1-x0+1), 2.8+Math.random()*5, z0-H+Math.random()*(z1-z0+1));
      this.fx.add(d);
      this.particles.push({ obj: d, vy: -6 - Math.random() * 3, type: 'drop' });
    }
    // every plant does a happy bounce
    for (const [id, node] of this.nodes) {
      if (id.startsWith('p')) this.bounces.push({ obj: node.obj, t: -Math.random() * 0.6 });
    }
  }

  sparkle(id) {
    if (this.reducedMotion) return;
    const node = this.nodes.get(id);
    if (!node) return;
    const c = new THREE.Box3().setFromObject(node.obj).getCenter(new THREE.Vector3());
    const g = new THREE.OctahedronGeometry(0.07);
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffe066' : '#ffffff', transparent: true }));
      s.position.copy(c);
      const a = Math.random() * Math.PI * 2;
      this.fx.add(s);
      this.particles.push({ obj: s, vx: Math.cos(a) * 1.2, vz: Math.sin(a) * 1.2, vy: 1.5 + Math.random() * 1.5, life: 1, type: 'spark' });
    }
    node.obj.scale.setScalar(0.01);
    this.bounces.push({ obj: node.obj, t: 0, grow: true });
  }

  splash(x, z) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.09, 16), new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.03, z);
    this.fx.add(ring);
    this.particles.push({ obj: ring, life: 0.5, type: 'ring' });
  }

  /* --------------------------------------------------------- loop */
  loop() {
    requestAnimationFrame(this.loop);
    if (document.hidden || !this.canvas.clientWidth) return;
    const ms = performance.now();
    if (ms - this.lastFrame < (this.reducedMotion && !this.bounces.length && !this.particles.length && !this.moving ? 200 : 1000 / 45)) return;
    this.lastFrame = ms;
    const elapsed = this.clock.getDelta();
    const dt = Math.min(elapsed, 0.12);
    const instant = this.reducedMotion || elapsed > 0.12;
    if (instant && (this.theta !== this.thetaGoal || this.elevation !== this.elevationGoal ||
        this.zoom !== this.zoomGoal || this.viewH !== this.viewHGoal || !this.target.equals(this.targetGoal))) {
      this.theta = this.thetaGoal;
      this.elevation = this.elevationGoal;
      this.zoom = this.zoomGoal;
      this.viewH = this.viewHGoal;
      this.target.copy(this.targetGoal);
      this.updateCamera();
    }
    const t = this.reducedMotion ? 0 : this.clock.elapsedTime;
    // smooth camera
    let changed = false;
    if (Math.abs(this.thetaGoal - this.theta) > 0.0005) { this.theta += (this.thetaGoal - this.theta) * Math.min(1, dt * 8); changed = true; }
    if (Math.abs(this.zoomGoal - this.zoom) > 0.0005) { this.zoom += (this.zoomGoal - this.zoom) * Math.min(1, dt * 10); changed = true; }
    if (Math.abs(this.viewHGoal - this.viewH) > 0.001) { this.viewH += (this.viewHGoal - this.viewH) * Math.min(1, dt * 3); changed = true; }
    if (this.targetGoal.distanceToSquared(this.target) > 1e-6) { this.target.lerp(this.targetGoal, Math.min(1, dt * 3)); changed = true; }
    if (Math.abs(this.elevationGoal - this.elevation) > 0.0005) {
      this.elevation += (this.elevationGoal - this.elevation) * Math.min(1, dt * 8); changed = true;
    }
    this.moving = changed;
    if (changed) this.updateCamera();
    if (this.inGarden) {
      this.lake.uniforms.time.value = t;
      this.life.update(t, this.lake);
      this.spring.update(t,this.reducedMotion ? 0 : dt,this);
      this.foreground.visible = !this.plan;
    }
    const stationary = !this.plan && !this.bounces.length && !this.rising.length;
    if (this.lake.dirty || stationary !== this.cache.stationary) {
      if (this.inGarden) this.lake.reflect(this);
      this.lake.dirty = false;
      this.cache.bake(this,stationary);
    }

    this.waterMat.emissiveIntensity = 0.16 + Math.sin(t * 1.5) * 0.05;
    for (const o of this.animated) {
      const u = o.userData;
      if (u.spin && !this.reducedMotion) o.rotation.z += dt * u.spin;
      if (u.orbit) { const a = t * u.orbit.speed + u.orbit.phase; o.position.set(Math.cos(a) * u.orbit.r, u.orbit.y + Math.sin(t * 6 + u.orbit.phase) * 0.04, Math.sin(a) * u.orbit.r); o.rotation.y = -a; }
      if (u.bob) o.scale.y = 1.8 * 0.08 * (1 + Math.sin(t * 6) * 0.15);
      if (u.drip) { const k = (t * 0.8 + u.drip.phase) % 1; o.position.set(Math.cos(u.drip.a) * (0.32 + k * 0.25), 0.62 - k * k * 0.45, Math.sin(u.drip.a) * (0.32 + k * 0.25)); }
      if (u.fall) { o.position.y -= dt * u.fall; if (o.position.y < 0.02) o.position.y = 0.5; }
      if (u.sway) o.rotation.z = Math.sin(t * u.sway.speed + u.sway.phase) * u.sway.amp;
      if (u.rise) {
        const k = (t * u.rise.speed + u.rise.phase) % 1;
        o.position.y = u.rise.down ? u.rise.from - (u.rise.from - u.rise.to) * k : u.rise.from + (u.rise.to - u.rise.from) * k;
        if (u.rise.wobble) o.position.x = Math.sin(t * 3 + u.rise.phase * 6) * u.rise.wobble;
      }
      if (u.flicker) { const b = u.flicker.base; o.scale.set(b.x * (1 + Math.sin(t * 19) * 0.08), b.y * (1 + Math.sin(t * 13) * 0.12), b.z * (1 + Math.sin(t * 17) * 0.08)); }
    }
    for (let i = this.rising.length - 1; i >= 0; i--) {
      const r = this.rising[i];
      r.t += dt;
      if (r.t < 0) continue;
      const k = Math.min(1, r.t / 0.7);
      const e = 1 - Math.pow(1 - k, 3);
      r.obj.position.y = -3 * (1 - e) + Math.sin(k * Math.PI) * 0.25;
      r.obj.scale.setScalar(0.2 + 0.8 * e);
      if (k >= 1) this.lake.dirty = this.renderer.shadowMap.needsUpdate = true;
      if (k >= 1) { r.obj.position.y = 0; r.obj.scale.setScalar(1); this.rising.splice(i, 1); }
    }
    for (const g of this.ghostTiles) {
      g.visible = this.plan;
      g.position.y = (this.inGarden ? 0.04 : -0.06) + Math.sin(t * 1.6 + g.userData.phase) * 0.04;
    }
    for (const s of this.markers.children) {
      s.position.y = s.userData.base + Math.abs(Math.sin(t * (s.userData.urgent ? 6 : 3.5))) * 0.12;
    }
    if (this.seaLife.visible) {
      for (const o of this.seaLife.children) {
        const b = o.userData.bubble; const f = o.userData.fish;
        if (b) { const k = (t * b.speed + b.phase) % 1; o.position.set(b.x + Math.sin(t + b.phase * 9) * 0.3, -2.5 + k * 9, b.z); }
        if (f) { const a = t * f.speed * f.dir + f.phase; o.position.set(Math.cos(a) * f.r, f.y + Math.sin(t * 1.3 + f.phase) * 0.2, Math.sin(a) * f.r); o.rotation.y = -a - (f.dir > 0 ? Math.PI / 2 : -Math.PI / 2); }
      }
    }
    for (const c of this.clouds.children) {
      const u = c.userData; u.a += dt * u.speed;
      c.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r);
    }
    if (this.selection) this.selection.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.05);
    if (this.spotMat) this.spotMat.opacity = 0.7 + Math.sin(t * 4) * 0.3;
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.type === 'drop') {
        p.obj.position.y += p.vy * dt;
        if (p.obj.position.y < 0.05) { this.splash(p.obj.position.x, p.obj.position.z); this.fx.remove(p.obj); this.particles.splice(i, 1); }
      } else if (p.type === 'spark') {
        p.life -= dt * 1.2; p.vy -= dt * 4;
        p.obj.position.x += p.vx * dt; p.obj.position.y += p.vy * dt; p.obj.position.z += p.vz * dt;
        p.obj.rotation.y += dt * 6; p.obj.material.opacity = Math.max(0, p.life);
        if (p.life <= 0) { this.fx.remove(p.obj); this.particles.splice(i, 1); }
      } else if (p.type === 'ring') {
        p.life -= dt; p.obj.scale.setScalar(1 + (0.5 - p.life) * 6); p.obj.material.opacity = Math.max(0, p.life * 2);
        if (p.life <= 0) { this.fx.remove(p.obj); this.particles.splice(i, 1); }
      }
    }
    for (let i = this.bounces.length - 1; i >= 0; i--) {
      const b = this.bounces[i];
      b.t += dt;
      if (b.t < 0) continue;
      if (b.grow) {
        const k = Math.min(1, b.t / 0.6);
        const s = k < 1 ? 1.15 * (1 - Math.pow(1 - k, 3)) - 0.15 * Math.sin(k * Math.PI) : 1;
        b.obj.scale.setScalar(Math.max(0.01, s));
        if (k >= 1) { b.obj.scale.setScalar(1); this.bounces.splice(i, 1); }
      } else {
        const k = b.t / 0.5;
        b.obj.scale.set(1 + Math.sin(k * Math.PI) * 0.08, 1 - Math.sin(k * Math.PI) * 0.1 + Math.sin(k * Math.PI * 2) * 0.06, 1 + Math.sin(k * Math.PI) * 0.08);
        if (k >= 1) { b.obj.scale.setScalar(1); this.bounces.splice(i, 1); }
      }
    }
    this.render();
  }

  render() {
    this.cache.quad.visible = true;
    this.garden.visible = false;
    if (this.cache.stationary) for (const obj of this.still) obj.visible = false;
    this.renderer.render(this.scene,this.camera);
    this.cache.quad.visible = false;
    this.garden.visible = true;
    if (this.cache.stationary) for (const obj of this.still) obj.visible = true;
  }

  // Returns a PNG data URL of the current city (without editing overlays).
  capture() {
    const hidden = [this.overlay, this.markers, this.ghost, this.selection?.ring].filter(Boolean);
    hidden.forEach((o) => { o.visible = false; });
    this.render();
    const url = this.canvas.toDataURL('image/png');
    hidden.forEach((o) => { o.visible = true; });
    return url;
  }
}

/* ------------------------------------------------------- thumbnails */
let thumbR = null; let thumbScene = null; let thumbCam = null;
const thumbCache = new Map();
export function thumbnail(kind, id, growth) {
  const key = [kind,id,growth].join(':');
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!thumbR) {
    thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbR.setSize(204,204,false);
    thumbR.shadowMap.enabled = true;
    thumbR.shadowMap.type = THREE.PCFSoftShadowMap;
    thumbR.outputColorSpace = THREE.SRGBColorSpace;
    thumbR.toneMapping = THREE.ACESFilmicToneMapping;
    thumbR.toneMappingExposure = 1.15;
    thumbScene = new THREE.Scene();
    thumbScene.add(new THREE.HemisphereLight('#f2fff6', '#c8c0a0', 1.85));
    const d = new THREE.DirectionalLight('#fff0d6', 2.45);
    d.position.set(5,7,3);
    d.castShadow = true;
    Object.assign(d.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:1,far:19});
    d.shadow.bias = -0.0004;
    d.shadow.normalBias = 0.006;
    thumbScene.add(d);
    thumbCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    thumbCam.layers.enable(INK_LAYER);
  }
  const g = new THREE.Group();
  if (kind === 'building') {
    const def = BUILDING_MAP[id];
    const th = THEMES[def.realm || 'town'];
    const base = new THREE.Mesh(new RoundedBoxGeometry(def.size + 0.1, 0.12, def.size + 0.1, 2, 0.05), mat(def.placeOn === 'river' || def.pond ? th.water.color : def.realm === 'sea' ? th.S[0] : th.G[0]));
    base.position.y = def.pond ? -0.157 : -0.06; base.receiveShadow = true; g.add(base);
    g.add(buildBuilding(id));
  } else if (kind === 'seed') {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), mat('#e0b07a')); bag.scale.set(1, 1.15, 0.8); bag.position.y = 0.4; g.add(bag);
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.18, 12), mat('#c08850')); tie.position.y = 0.88; g.add(tie);
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat('#6fcf6a')); lf.scale.set(1.6, 0.4, 0.8); lf.position.set(0.12, 1.02, 0); lf.rotation.z = 0.5; g.add(lf);
    const tag = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), mat('#ffffff')); tag.position.set(0, 0.45, 0.33); g.add(tag);
  } else {
    const sp = PLANT_MAP[id];
    const stage = growth || (sp.fruit && !['lotus','dandelion','sunflower'].includes(id) ? 'fruit' : sp.bloom ? 'bloom' : 'mature');
    const leaves = {sprout:1, young:4, mature:10, bloom:12, fruit:12, dead:0}[stage];
    const info = { species:id, stage, leaves, perfectDays:0, seed:'thumb'+id };
    if (sp.kind === 'wall') {
      const wall = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.3, 2, 0.04), mat({ town: '#fff1d6', forest: '#e0d7bb', sea: '#f5fbff' }[sp.realm || 'town']));
      wall.position.y = 0.45; g.add(wall);
      const p = buildWallPlant(info, 0.86, 0.86); p.position.set(0, 0.45, 0.17); g.add(p);
    } else {
      const water = sp.habitat.includes('water') || sp.habitat.includes('pond');
      const th = THEMES[sp.realm || 'town'];
      const h = sp.habitat;
      const col = water ? (sp.realm === 'sea' ? '#1d4f8f' : th.water.color)
        : h.includes('sand') || h.includes('oasis') ? th.S[0]
          : sp.realm === 'town' && h.includes('dry') ? '#c9d98a'
            : h.includes('shore') ? th.Gm[0] : th.G[0];
      const base = new THREE.Mesh(new RoundedBoxGeometry(sp.size + 0.1, 0.12, sp.size + 0.1, 2, 0.05), mat(col));
      base.position.y = -0.06; base.receiveShadow = true; g.add(base);
      g.add(buildPlant(info));
    }
  }
  addInk(g);
  thumbScene.add(g);
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  const s = box.getSize(new THREE.Vector3());
  const r = Math.max((s.x+s.z)*0.371, s.y*0.484+(s.x+s.z)*0.145);
  Object.assign(thumbCam, { left: -r, right: r, top: r, bottom: -r });
  thumbCam.updateProjectionMatrix();
  thumbCam.position.set(c.x + 10, c.y + 7, c.z + 10);
  thumbCam.lookAt(c);
  // Same linework, sized for the small collection cards.
  const screen = inkUniforms.inkScreen.value.clone(), size = inkUniforms.inkSize.value;
  inkUniforms.inkScreen.value.set(204, 204);
  inkUniforms.inkSize.value = 2.1;
  thumbR.render(thumbScene, thumbCam);
  inkUniforms.inkScreen.value.copy(screen);
  inkUniforms.inkSize.value = size;
  const url = thumbR.domElement.toDataURL('image/png');
  thumbScene.remove(g);
  releasePlant(g);
  thumbCache.set(key, url);
  return url;
}

export { STAGE_INDEX };
