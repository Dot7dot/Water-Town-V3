import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { PLANTS, BUILDINGS, LAND_LEVELS, TERRAIN } from '../js/data.js';
import { buildPlant, buildWallPlant, buildBuilding } from '../js/models.js';
import { Spring } from '../js/garden/spring.js';
import { buildGarden, LAKE, millSite, wildIsland } from '../js/garden/island.js';
import { cottage } from '../js/garden/architecture.js';
import { LakeLife } from '../js/garden/life.js';
import { v } from '../js/garden/geometry.js';

function validMesh(mesh) {
  const { geometry } = mesh;
  for (const a of Object.values(geometry.attributes)) {
    assert.ok(a.array.every(Number.isFinite), mesh.userData.kind + ' has a non-finite vertex attribute');
  }
  if (geometry.index) assert.ok(geometry.index.array.every(i => i < geometry.attributes.position.count));
  geometry.computeBoundingSphere();
  assert.ok(geometry.boundingSphere.radius > 0);
}

test('terracotta cottage has valid tiled geometry', () => validMesh(cottage()));
for (const [w, d] of [[2, 3], [10, 10]]) {
  test(`garden at ${w} × ${d} has batched geometry and pickable landmarks`, () => {
    const garden = buildGarden(w, d, [[1,1]]);
    assert.deepEqual(garden.children.map(o => o.userData.kind), ['shore', 'mill', 'map', 'canopy', 'canopy']);
    for (const mesh of garden.children) validMesh(mesh);
    const spring = new Spring();
    spring.place(garden);
    spring.group.traverse(mesh => { if (mesh.isMesh) validMesh(mesh); });
    assert.ok(spring.wheel.position.x > w/2);
    spring.fall.geometry.computeBoundingBox();
    assert.ok(Math.abs(spring.fall.geometry.boundingBox.min.y + spring.fall.position.y - LAKE) < 1e-5);
  });
}

test('the jungle and reef borders render on starter and fully expanded islands', () => {
  for (const sea of [false,true]) for (const [w,d] of [[2,3],[10,10]]) {
    const island = wildIsland(w,d,sea);
    assert.equal(island.children.length,3);
    island.children.forEach(validMesh);
  }
});

test('a tap leads koi to the ripple before they resume swimming', () => {
  const life = new LakeLife();
  const lake = { uniforms: { shore: { value: { x: 0, y: 0, z: 3, w: 3 } } } };
  const point = v(-5, LAKE, 1);
  life.update(4, lake);
  life.attract(point);
  life.scatter(point);
  life.update(7.4, lake);
  for (const f of life.fish) assert.ok(f.position.distanceTo(point) < 1);
  life.update(12, lake);
  assert.ok(life.fish.some(f => f.position.distanceTo(point) > 3));
  assert.ok(life.petals.instanceMatrix.array.every(Number.isFinite));
});

test('offline install covers all app modules, styles and fonts', () => {
  const worker = readFileSync('sw.js', 'utf8');
  for (const file of readdirSync('.', {recursive: true})) {
    if (/^(js|css|vendor)\/.*\.(js|css|woff)$/.test(file)) {
      assert.ok(worker.includes(`'./${file}'`), 'missing ' + file);
    }
  }
});


test('the wheel aligns to the river outlet or the lower pipe at every expansion', () => {
  for (const {rect:[x0,z0,x1,z1]} of LAND_LEVELS) {
    const water = [];
    for (let z=z0;z<=z1;z++) for (let x=x0;x<=x1;x++) {
      if (TERRAIN[z][x]==='W') water.push([x-x0,z-z0]);
    }
    const { center, buried } = millSite(x1-x0+1,z1-z0+1,water);
    assert.equal(buried,!water.some(([x]) => x===x1-x0));
    assert.ok(center.z>0 && center.z<z1-z0+1);
    if (!buried) assert.equal(TERRAIN[Math.floor(center.z)+z0][x1],'W');
  }
});

for (const realm of ['town', 'forest', 'sea']) {
  test(realm + ' plants have a single finite, reproducible mesh in each supported stage', () => {
    for (const p of PLANTS.filter(x=>x.realm===realm)) {
      const stages = ['sprout','young','mature','dead'];
      if (p.bloom) stages.push('bloom');
      if (p.fruit) stages.push('fruit');
      for (const stage of stages) {
        const info = {species:p.id, seed:'p17', stage, leaves:stage==='sprout'?1:12, perfectDays:8};
        const mesh = () => p.kind==='wall' ? buildWallPlant(info,0.7,0.55) : buildPlant(info).children[0];
        const model = mesh();
        validMesh(model);
        assert.equal(model.userData.plantGeometry,true);
        if (stage==='mature') assert.deepEqual(model.geometry.attributes.position.array,mesh().geometry.attributes.position.array);
      }
    }
  });
}

test('all buildings have finite geometry and independent transforms', () => {
  for (const def of BUILDINGS) {
    const a = buildBuilding(def.id), b = buildBuilding(def.id);
    let count = 0;
    a.traverse(mesh => {
      if (mesh.isMesh) {
        validMesh(mesh);
        count++;
      }
    });
    assert.ok(count,def.id);
    a.children[0].rotation.z = 2;
    assert.notEqual(b.children[0].rotation.z,2);
  }
});
