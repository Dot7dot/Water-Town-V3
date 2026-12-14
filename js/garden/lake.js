import * as T from '../../vendor/three.module.min.js';
import { rng } from '../models.js';
import { v } from './geometry.js';
import { LAKE } from './island.js';

// Successive ridges fade into a band of mist at the far shore. Their texture
// is generated once and sampled again below the waterline with wave offsets.
function mountains() {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 2048, h = canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const rnd = rng('mountains');
  const gradient = (y, a, b) => {
    const g = ctx.createLinearGradient(0, y, 0, h);
    g.addColorStop(0, a); g.addColorStop(1, b);
    return g;
  };
  ctx.fillStyle = gradient(0, '#a9d6e6', '#fff8de');
  ctx.fillRect(0, 0, w, h);
  const sun = ctx.createRadialGradient(1370, 180, 20, 1370, 180, 680);
  sun.addColorStop(0, '#fff9dc'); sun.addColorStop(1, '#fffbe200');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);
  for (let k = 0; k < 5; k++) {
    const ridge = new Float32Array(w);
    for (let step = 512; step >= 1; step /= 2) {
      let start = rnd();
      for (let i = 0; i < w; i += step) {
        const end = rnd();
        for (let x = 0; x < step; x++) {
          const t = x / step;
          ridge[x + i] += (start + (end - start) * t * t * (3 - 2 * t) - 0.5) * 3.1 * step ** 0.68;
        }
        start = end;
      }
    }
    ctx.fillStyle = gradient(90 + 18 * k, ['#8ab8cd','#77aaba','#51899b','#386d7b','#215d66'][k], '#cee3d7');
    for (let x = 0; x < w; x++) {
      const edge = Math.abs(x / w * 2 - 1);
      const y = 166 + 65 * k - edge * (62 + k * 37) + ridge[x] * 0.77;
      if (y > h) continue;
      ctx.fillRect(x, y, 1, h - y);
      if (k < 2) continue;
      const tree = rnd() ** 2 * (k - 1) * 9 + 1;
      for (let j = 0; j < 7; j++) {
        const size = j * tree * (0.02 + rnd() * 0.027);
        ctx.fillRect(x - size / 2, y - tree * (1 - j / 7), Math.max(1, size), tree * 0.23);
      }
    }
    ctx.fillStyle = gradient(60 + k * 38, '#f4fcff00', '#e2f1ebb0');
    ctx.fillRect(0, 0, w, h);
  }
  const tex = new T.CanvasTexture(canvas);
  return tex;
}

function noiseMap() {
  const rnd = rng('wind');
  const values = Uint8Array.from({length: 256 * 256 * 4}, () => rnd() * 256);
  const texture = new T.DataTexture(values, 256, 256);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const waterShader = `
  varying vec2 coord;
  varying vec2 uvScreen;
  uniform sampler2D clouds, noiseMap, reflection;
  uniform float time, aspect;
  uniform vec4 shore;
  uniform vec3 ripple[5];
  float noise(vec2 p) { return texture2D(noiseMap,p / 256.).r; }
  float mist(vec2 p) {
    return .48*noise(p) + .27*noise(2.1*p) + .15*noise(4.3*p) + .07*noise(9.*p) + .03*noise(18.*p);
  }
  void main() {
    vec2 uv = uvScreen;
    float x = (uv.x-.5)*min(1.,.44+.37*aspect)+.5;
    float skyHeight = .21;
    float d = .79-uv.y;
    vec2 sky = vec2(x,abs(d)/skyHeight);
    float t = time * .14;
    float fog = mist(vec2(x*8.+t*.23, uv.y*26.));
    if (d < 0.) {
      vec3 c = texture2D(clouds,sky).rgb;
      c = mix(c,vec3(.99,1.,.97),smoothstep(.32,.76,fog)*.44);
      gl_FragColor=vec4(c,1.);
      return;
    }
    vec2 p = coord * vec2(1.9,4.8);
    float n = noise(p+vec2(t,t*1.3)) + .56*noise(2.6*p-vec2(t,t*2.)) + .28*noise(6.*p+vec2(2.*t,t));
    float s = noise(p*vec2(4.,8.)+vec2(3.*t,-t))*.6 + noise(p*vec2(7.,14.)-2.*t)*.4;
    vec2 wave = vec2((n-.92)*.014+(s-.5)*.01,(s-.5)*.028+(n-.92)*.016);
    wave *= smoothstep(0.,.19,d)*.87+.13;
    float rings = 0.;
    for (int i=0;i<5;i++) {
      vec2 off = coord-ripple[i].xy;
      float age = time-ripple[i].z;
      float r = length(off);
      float diff = r-age*.92;
      float strength = max(0.,1.-age*.53)*smoothstep(-.57,-.2,diff)*(1.-smoothstep(-.12,.015,diff));
      rings += sin(diff*51.)*strength;
    }
    wave += .017*rings;
    vec2 q = (coord-shore.xy)/shore.zw;
    float edge = pow(pow(abs(q.x),2.6)+pow(abs(q.y),2.6),1./2.6);
    float near = 1.-smoothstep(.86,1.48,edge + wave.x*5.);
    vec3 deep = mix(vec3(.255,.559,.65),vec3(.032,.222,.29),smoothstep(.1,.86,d));
    vec3 lake = mix(deep, vec3(.044,.34,.32),near*.6);
    vec3 distant = texture2D(clouds,clamp(sky+wave*vec2(1.,2.),0.,1.)).rgb;
    float m = mist(vec2(x*7.+wave.x*4.,uv.y*13.+wave.y*6.)+t*.1);
    lake = mix(lake, distant, exp(-d*7.6)*.86);
    lake += (m-.51)*.23+(n-.92)*.046+(s-.5)*.048;
    lake = mix(lake,vec3(.94,.99,.99),smoothstep(.43,.79,m)*exp(-d*3.1)*.84);
    lake *= .66+.34*smoothstep(.88,1.25,edge);
    vec4 mirror = texture2D(reflection,vec2(uv.x,1.-uv.y)+wave*vec2(.64,1.));
    vec3 bounced = pow(mirror.rgb,vec3(.48)) * vec3(.69,.78,.8) + vec3(.014,.046,.08);
    lake = mix(lake,bounced,mirror.a*.84);
    float light = exp(-abs(x-.70+n*.032)*6.);
    float glint = smoothstep(.79,.97,s*.88+n*.13)*smoothstep(.95,1.29,n);
    lake += vec3(1.,.96,.78)*(light*(.15+glint*2.6)+glint*.49)*(.97-mirror.a*.64);
    lake += .23*rings;
    lake *= 1.-.24*dot(uv-.5,uv-.5);
    gl_FragColor = vec4(lake,1.);
  }`;

export class Lake {
  constructor() {
    this.target = new T.WebGLRenderTarget(1, 1);
    this.camera = new T.OrthographicCamera();
    this.clip = [new T.Plane(v(0, 1, 0), -LAKE)];
    this.uniforms = {
      clouds: { value: mountains() }, noiseMap: { value: noiseMap() },
      reflection: { value: this.target.texture }, time: { value: 0 },
      aspect: { value: 1 }, shore: { value: new T.Vector4() },
      ripple: { value: Array.from({ length: 5 }, () => v(0, 0, -100)) },
    };
    this.mesh = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        varying vec2 coord;
        varying vec2 uvScreen;
        void main() {
          vec4 world = modelMatrix * vec4(position,1.);
          coord = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
          uvScreen = gl_Position.xy * .5 + .5;
        }`,
      fragmentShader: waterShader,
    }));
    this.mesh.position.y = LAKE;
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 1;
    this.mesh.userData.kind = 'lake';
    this.dirty = true;
  }

  disturb(p) {
    const ring = this.uniforms.ripple.value;
    ring.unshift(ring.pop().set(p.x, p.z, this.uniforms.time.value));
  }

  reflect({ renderer, scene, camera, target, world, tiles, objects }) {
    if (!this.dirty) return;
    this.dirty = false;
    const aspect = camera.right / camera.top;
    const scale = Math.min(1, 1024 / Math.max(renderer.domElement.width, renderer.domElement.height));
    this.target.setSize(Math.ceil(renderer.domElement.width * scale), Math.ceil(renderer.domElement.height * scale));
    this.uniforms.aspect.value = aspect;
    const cam = this.camera.copy(camera);
    cam.position.y = 2 * LAKE - camera.position.y;
    cam.lookAt(target.x, 2 * LAKE - target.y, target.z);
    const bg = scene.background, planes = renderer.clippingPlanes;
    const hidden = [...scene.children.filter(o => o !== world && !o.isLight),
      ...world.children.filter(o => o !== tiles && o !== objects)].filter(o => o.visible);
    hidden.forEach(o => { o.visible = false; });
    scene.background = null;
    renderer.setRenderTarget(this.target);
    renderer.setClearAlpha(0);
    renderer.clippingPlanes = this.clip;
    renderer.render(scene, cam);
    renderer.clippingPlanes = planes;
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(1);
    scene.background = bg;
    hidden.forEach(o => { o.visible = true; });
  }
}
