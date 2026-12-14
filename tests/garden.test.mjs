import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { buildGarden } from '../js/garden/island.js';
import { cottage } from '../js/garden/architecture.js';
import { LakeLife } from '../js/garden/life.js';
import { v } from '../js/garden/geometry.js';

function validMesh(mesh) {
  const { geometry } = mesh;
  for (const a of Object.values(geometry.attributes)) {
    assert.ok(a.array.every(Number.isFinite), mesh.userData.kind + ' has a non-finite vertex attribute');
  }
  assert.ok(geometry.index.array.every(i => i < geometry.attributes.position.count));
  geometry.computeBoundingSphere();
  assert.ok(geometry.boundingSphere.radius > 0);
}

test('roof curves stay finite at the eaves and beyond', () => validMesh(cottage()));
for (const [w, d] of [[2, 3], [10, 10]]) {
  test(`garden at ${w} × ${d} has batched geometry and pickable landmarks`, () => {
    const garden = buildGarden(w, d);
    assert.deepEqual(garden.children.map(o => o.userData.kind), ['pavilion', 'shore', 'steps', 'canopy', 'canopy']);
    for (const mesh of garden.children) validMesh(mesh);
    assert.ok(garden.children[0].position.z < 0);
  });
}

test('a tap leads koi to the ripple before they resume swimming', () => {
  const life = new LakeLife();
  const lake = { uniforms: { shore: { value: { x: 0, y: 0, z: 3, w: 3 } } } };
  const point = v(-5, -0.38, 1);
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
