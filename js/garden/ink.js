// Comic linework and banded shading shared by every solid 3D object.
//
// Outlines are inverted hulls: each mesh gets a child InkMesh that shares its
// geometry and transform, so it follows spinning, bouncing and moving parts.
// The vertex shader pushes the hull out by a constant number of screen pixels
// along the `inkNormal` attribute (xyz = direction, w = line weight) and a hair
// behind the object in depth, so only a dark rim shows around the silhouette.
// Batch geometry fills `inkNormal` itself; for other geometry it is derived
// from smoothed normals the first time the mesh is inked.
import * as T from '../../vendor/three.module.min.js';

export const INK = '#14241c';
export const INK_LAYER = 1;

export const inkUniforms = {
  inkColor: { value: new T.Color(INK) },
  inkScreen: { value: new T.Vector2(800, 800) }, // drawing buffer size in pixels
  inkSize: { value: 1.6 },                       // line width in drawing buffer pixels
  inkBias: { value: 0.012 },                     // view-space depth offset (world units)
};

const vertexShader = `
  uniform vec2 inkScreen;
  uniform float inkSize, inkBias;
  attribute vec4 inkNormal;
  #ifdef SWIM
  uniform float swimTime;
  #endif
  void main() {
    vec3 transformed = position;
    #ifdef SWIM
    transformed.z += .19*pow(.32-position.x,2.)*sin(6.*swimTime+8.*position.x);
    #endif
    vec4 mvPosition = vec4(transformed, 1.);
    vec3 n = inkNormal.xyz;
    #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
    n = mat3(instanceMatrix) * n;
    #endif
    mvPosition = modelViewMatrix * mvPosition;
    n = mat3(modelViewMatrix) * n;
    mvPosition.z -= inkBias;
    gl_Position = projectionMatrix * mvPosition;
    vec2 dir = (projectionMatrix * vec4(n, 0.)).xy * inkScreen;
    float len = length(dir);
    if (len > 1e-6) gl_Position.xy += dir / (len * inkScreen) * 2. * inkSize * inkNormal.w * gl_Position.w;
  }`;

const fragmentShader = `
  uniform vec3 inkColor;
  void main() {
    gl_FragColor = vec4(inkColor, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const materials = new Map();
export function inkMaterial(double = false, swim = null) {
  const key = (double ? 'd' : 'b') + (swim ? 's' : '');
  if (!materials.has(key)) {
    const m = new T.ShaderMaterial({
      uniforms: swim ? { ...inkUniforms, swimTime: swim } : inkUniforms,
      vertexShader, fragmentShader,
      side: double ? T.DoubleSide : T.BackSide,
      defines: swim ? { SWIM: '' } : {},
    });
    materials.set(key, m);
  }
  return materials.get(key);
}

// A hull never takes part in picking, shadows or the lake mirror.
export class InkMesh extends T.Mesh {
  constructor(geometry, material) {
    super(geometry, material);
    this.isInk = true;
    this.castShadow = this.receiveShadow = false;
    this.layers.set(INK_LAYER);
  }
  raycast() {}
}

// Average the normals of coincident vertices, so hard edges and seams do not
// open gaps in the hull. Stored once per (often shared) geometry.
export function ensureInk(geometry, weight = 1) {
  if (geometry.attributes.inkNormal) return geometry.attributes.inkNormal;
  const pos = geometry.attributes.position;
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const nor = geometry.attributes.normal;
  const sums = new Map(), keys = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    keys[i] = key;
    const s = sums.get(key) || [0, 0, 0];
    s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i);
    sums.set(key, s);
  }
  const data = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = sums.get(keys[i]);
    const l = Math.hypot(x, y, z);
    if (l > 1e-8) { data[i * 4] = x / l; data[i * 4 + 1] = y / l; data[i * 4 + 2] = z / l; }
    data[i * 4 + 3] = weight;
  }
  const attr = new T.BufferAttribute(data, 4);
  geometry.setAttribute('inkNormal', attr);
  return attr;
}

function inkable(o) {
  if (!o.isMesh || o.isInk || o.isInstancedMesh || o.isSkinnedMesh || o.userData.noInk) return false;
  const m = o.material;
  if (!m || Array.isArray(m) || m.transparent || !m.visible || m.depthWrite === false) return false;
  if (m.isShaderMaterial && !o.userData.ink) return false;
  return !!o.geometry?.attributes?.position;
}

// Give every solid mesh under root a hull. Safe to call twice.
export function addInk(root, { weight = 1, swim = null } = {}) {
  const meshes = [];
  root.traverse(o => { if (inkable(o) && !o.children.some(c => c.isInk)) meshes.push(o); });
  for (const mesh of meshes) {
    ensureInk(mesh.geometry, weight);
    const ink = new InkMesh(mesh.geometry, inkMaterial(mesh.material.side === T.DoubleSide, swim));
    mesh.add(ink);
  }
  return root;
}

// Three tones per light: shadowed, half-lit and lit. The bands are kept
// high and the hemisphere fill smooth, so shaded sides stay bright and clear.
const gradient = new T.DataTexture(new Uint8Array([135, 205, 255]), 3, 1, T.RedFormat);
gradient.minFilter = gradient.magFilter = T.NearestFilter;
gradient.generateMipmaps = false;
gradient.needsUpdate = true;

export function toon(params = {}) {
  // Toon shading has no roughness, metalness or flat shading; drop them quietly.
  const { roughness, metalness, flatShading, ...rest } = params;
  void roughness; void metalness; void flatShading;
  return new T.MeshToonMaterial({ gradientMap: gradient, ...rest });
}

// Batch geometry carries a per-vertex `glow` used for glowing eyes, fruit,
// windows and bioluminescent tips. It reads the vertex colour at full strength.
export function glowing(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    shader.fragmentShader = 'varying float vGlow;\n' + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  return material;
}
