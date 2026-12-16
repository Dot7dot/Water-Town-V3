import * as T from '../../vendor/three.module.min.js';
import { v, rng } from './geometry.js';
import { LAKE } from './island.js';
import { INK_LAYER } from './ink.js';

// Golden hour over the far shore: a soft teal sky with a pale day moon,
// ridges of spiky green forest, crooked villages with lit windows and
// green-teal mist.
// The texture is generated once and sampled again below the waterline.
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
  ctx.fillStyle = gradient(0, '#8ed2cc', '#fff0cc');
  ctx.fillRect(0, 0, w, h);
  const sun = ctx.createRadialGradient(1370, 150, 20, 1370, 150, 680);
  sun.addColorStop(0, '#fff8dcc0'); sun.addColorStop(1, '#fff4d000');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);
  // Faint sparkles, then a pale day moon with soft craters and an ink rim.
  for (let i=0;i<220;i++) {
    ctx.fillStyle = `rgba(255,255,240,${0.08+rnd()*0.22})`;
    ctx.fillRect(rnd()*w, rnd()*150, 1+rnd()*1.6, 1+rnd()*1.6);
  }
  ctx.fillStyle = '#4a7a70';
  ctx.beginPath(); ctx.arc(1370,108,46,0,Math.PI*2); ctx.fill();
  const moon = ctx.createRadialGradient(1358,96,6,1370,108,44);
  moon.addColorStop(0,'#fffff4'); moon.addColorStop(1,'#e8f2dc');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1370,108,44,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#d8e6d0';
  for (const [x,y,r] of [[1352,96,9],[1386,120,7],[1380,92,5],[1360,124,4]]) { ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); }
  // Sunlit cloud banks and a distant settlement across the water.
  for (let i=0;i<36;i++) {
    const x = rnd()*w, y = 48+rnd()*141;
    for (let j=0;j<26;j++) {
      const r = 9+rnd()*41, u = x+rnd()*185, v = y+rnd()*19;
      const cloud = ctx.createRadialGradient(u,v,0,u,v,r);
      cloud.addColorStop(0,'#ffffff4a');
      cloud.addColorStop(0.8,'#f4fff626');
      cloud.addColorStop(1,'#f4fff600');
      ctx.fillStyle = cloud;
      ctx.beginPath();
      ctx.arc(u,v,r,0,Math.PI*2);
      ctx.fill();
    }
  }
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
    ctx.fillStyle = gradient(90 + 18 * k, ['#9ccac2','#78b2a4','#5ea086','#428466','#2c6a50'][k], '#cfe8d8');
    for (let x = 0; x < w; x++) {
      const edge = Math.abs(x / w * 2 - 1);
      const y = 221 + 46 * k - edge * (38 + k * 26) + ridge[x] * 0.49;
      if (y > h) continue;
      ctx.fillRect(x, y, 1, h - y);
      if (k < 2) continue;
      const tree = rnd() ** 2 * (k - 1) * 9 + 1;
      for (let j = 0; j < 7; j++) {
        const size = j * tree * (0.02 + rnd() * 0.027);
        ctx.fillRect(x - size / 2, y - tree * (1.4 - j / 5), Math.max(1, size), tree * 0.23);
      }
    }
    ctx.fillStyle = gradient(60 + k * 38, '#e4f6ee00', '#d8f0e490');
    ctx.fillRect(0, 0, w, h);
  }
  const village = (x,y,size,mill) => {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size,size);
    ctx.fillStyle = '#4a7a62';
    ctx.beginPath(); ctx.ellipse(0,0,153,12,0,0,Math.PI*2); ctx.fill();
    for (let k=0;k<51;k++) {
      const u = (rnd()-0.5)*263, r = 3+rnd()*11;
      ctx.fillStyle = ['#3e6e56','#4a7e5e','#5a8a5c','#3a6a5e'][k%4];
      ctx.beginPath(); ctx.ellipse(u,-5-rnd()*12,r,r*(1+rnd()),0,0,Math.PI*2); ctx.fill();
    }
    for (let k=0;k<11;k++) {
      const u = k ? (rnd()-0.5)*175 : 0, v = k ? -2-rnd()*10 : -16;
      const r = k ? 9+rnd()*6 : 14, h = k ? r : 52;
      ctx.fillStyle = '#e0d2ac';
      ctx.fillRect(u-r,v-h,r*2,h);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(u-3,v-h+4,6,7);
      ctx.fillStyle = k%3 ? '#2f6a66' : '#6a4f7a';
      const lean = (rnd()-0.5)*r;
      ctx.beginPath();ctx.moveTo(u-r-3,v-h);ctx.lineTo(u+lean,v-h-2*r);ctx.lineTo(u+r+3,v-h);ctx.fill();
      if (!k && mill) {
        ctx.save(); ctx.translate(0,v-h+7); ctx.rotate(0.51);
        for (let blade=0;blade<4;blade++) {
          ctx.fillStyle = '#f2ead2'; ctx.fillRect(0,8,8,29);
          ctx.fillStyle = '#6a4a32'; ctx.fillRect(0,0,2,38);
          ctx.rotate(Math.PI/2);
        }
        ctx.restore();
      }
    }
    ctx.restore();
  };
  village(480,361,0.72,false);
  village(1610,363,0.85,true);
  ctx.fillStyle = gradient(228,'#ecfff400','#d8f2e6c2');
  ctx.fillRect(0,228,w,h-228);
  // Will-o'-the-wisps drifting over the far shore.
  for (let i=0;i<40;i++) {
    const x = rnd()*w, y = 250+rnd()*120, r = 3+rnd()*6;
    const wisp = ctx.createRadialGradient(x,y,0,x,y,r);
    wisp.addColorStop(0,i%3?'#b8fff0e0':'#ffe0a0e0'); wisp.addColorStop(1,'#b8fff000');
    ctx.fillStyle = wisp; ctx.fillRect(x-r,y-r,2*r,2*r);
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
  uniform float time, aspect, angle;
  uniform vec4 shore;
  uniform vec3 ripple[5];
  float noise(vec2 p) { return texture2D(noiseMap,p / 256.).r; }
  float mist(vec2 p) {
    return .48*noise(p) + .27*noise(2.1*p) + .15*noise(4.3*p) + .07*noise(9.*p) + .03*noise(18.*p);
  }
  void main() {
    vec2 uv = uvScreen;
    float x = (uv.x-.5)*min(1.,.44+.37*aspect)+.5;
    float skyHeight = mix(.281,.257,smoothstep(.52,1.4,aspect));
    float d = 1.-skyHeight-uv.y;
    vec2 sky = vec2(x,abs(d)/skyHeight);
    float t = time * .14;
    float fog = mist(vec2(x*8.+t*.23, uv.y*26.));
    if (d < 0.) {
      vec3 c = texture2D(clouds,sky).rgb;
      c = mix(c,vec3(.93,.99,.95),smoothstep(.32,.76,fog)*.42);
      gl_FragColor=vec4(c,1.);
      return;
    }
    float ca = cos(angle), sa = sin(angle);
    vec2 p = mat2(ca,sa,-sa,ca)*coord * vec2(1.65,4.8);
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
    vec3 deep = mix(vec3(.4,.82,.78),vec3(.05,.38,.44),smoothstep(.1,.86,d));
    vec3 lake = mix(deep, vec3(.06,.46,.44),near*.4);
    vec3 distant = texture2D(clouds,clamp(sky+wave*vec2(1.,2.),0.,1.)).rgb;
    float m = mist(vec2(x*7.+wave.x*4.,uv.y*13.+wave.y*6.)+t*.1);
    lake = mix(lake, distant, exp(-d*7.6));
    lake += (m-.51)*.23+(n-.92)*.046+(s-.5)*.048;
    lake = mix(lake,vec3(.93,.99,.96),smoothstep(.43,.79,m)*exp(-d*3.1)*.84);
    lake *= .79+.21*smoothstep(.75,1.21,edge);
    vec4 mirror = texture2D(reflection,vec2(uv.x,1.-uv.y)+wave*vec2(.64,1.));
    vec3 bounced = pow(mirror.rgb,vec3(.48)) * vec3(.69,.78,.8) + vec3(.014,.046,.08);
    lake = mix(lake,bounced,mirror.a*.33);
    float light = exp(-abs(x-.70+n*.032)*6.);
    float glint = smoothstep(.79,.97,s*.88+n*.13)*smoothstep(.95,1.29,n);
    lake += vec3(1.,.96,.8)*(light*(.13+glint*2.2)+glint*.49)*(.97-mirror.a*.64);
    // Magical glow: drifting motes of light in the water near the island.
    float motes = smoothstep(.9,.985,noise(p*11.+vec2(t*2.,-t)))*smoothstep(.82,.98,noise(p*3.-t));
    lake += vec3(.35,1.,.85)*motes*(.55+near*.8);
    lake += vec3(.18,.5,.6)*near*(.12+.06*sin(time*1.3));
    lake += vec3(.6,.95,1.)*.23*rings;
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
      angle: { value: 0 }, aspect: { value: 1 }, shore: { value: new T.Vector4() },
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
    this.uniforms.angle.value = Math.atan2(camera.position.x-target.x,camera.position.z-target.z);
    const cam = this.camera.copy(camera);
    cam.layers.disable(INK_LAYER);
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
