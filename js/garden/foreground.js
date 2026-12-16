import * as T from '../../vendor/three.module.min.js';
import { rng } from './geometry.js';

// Out-of-focus branches at the viewer's shoreline. Paint once at reduced
// resolution and composite after the water, including in photo mode.
function foliage(seed) {
  const canvas = document.createElement('canvas');
  canvas.width = 600; canvas.height = 410;
  const g = canvas.getContext('2d');
  const random = rng(seed);
  const greens = ['#0a0816','#140f26','#1e1838','#2a2048','#3a2a5a','#5a4278','#7a5a9a'];
  function cluster(x, y, radius) {
    for (let k = 0; k < 165; k++) {
      const a = random() * 2 * Math.PI, r = Math.sqrt(random());
      const u = Math.cos(a)*r, w = Math.sin(a)*r;
      const light = Math.min(6, Math.max(0, Math.floor((u-w) * 1.78 + random() * 4.3)));
      g.fillStyle = greens[light];
      g.beginPath();
      g.ellipse(x+radius*u,y+radius*w*0.76,8+random()*16,4+random()*5,a-0.45,0,Math.PI*2);
      g.fill();
    }
  }
  for (let j=0; j<26; j++) {
    const x = random()*485;
    cluster(x, 210+x*0.47 + (random()-0.5)*182, 50+random()*58);
  }
  const soft = document.createElement('canvas');
  soft.width = canvas.width; soft.height = canvas.height;
  const c = soft.getContext('2d');
  c.filter = 'blur(7px)';
  c.drawImage(canvas,0,0);
  const map = new T.CanvasTexture(soft);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function foreground() {
  const group = new T.Group();
  for (const sign of [-1,1]) {
    const mesh = new T.Mesh(new T.PlaneGeometry(2,2), new T.MeshBasicMaterial({
      map: foliage('leaves' + sign), transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 100;
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.signX = { value: sign };
      shader.vertexShader = 'uniform float signX;\n'+shader.vertexShader.replace('#include <project_vertex>', `
        float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
        float w = min(.39,.50/aspect);
        vec4 glpos = vec4(signX * (1.02-w*1.8*uv.x), -1.03+uv.y*min(.64,w*aspect*1.6),0.,1.);
        gl_Position = glpos;
      `);
    };
    mesh.material.side = T.DoubleSide;
    mesh.material.forceSinglePass = true;
    group.add(mesh);
  }
  return group;
}

// Distant canopy layers and shafts of light are painted once per realm.
export function realmSky(stops, sea) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 1280, h = canvas.height = 1024;
  const ctx = canvas.getContext('2d'), rnd = rng('sunbeams');
  const bg = ctx.createLinearGradient(0,0,0,h);
  stops.forEach((c,i)=>bg.addColorStop(i/2,c));
  ctx.fillStyle = bg;
  ctx.fillRect(0,0,w,h);
  for (let k=0;k<4;k++) {
    const shade = sea ? ['#187799','#10577d','#083558','#062448'] : ['#4a4a7a','#33395e','#1f2a46','#101a30'];
    ctx.fillStyle = shade[k];
    ctx.globalAlpha = 0.4+k*0.1;
    for (let i=0;i<w;i+=7) {
      const y = h*(0.746+0.117*k-0.204*(2*i/w-1)**2)+31*Math.sin(k*2.39+i*0.014)+rnd()*17;
      ctx.fillRect(i,y,8,h);
      for (let j=0;j<8;j++) {
        const r = 7+rnd()*24;
        ctx.beginPath();
        ctx.ellipse(i+rnd()*26,y-rnd()*39,sea?r*0.36:r,sea?r*2.4:r*0.82,0.47-rnd(),0,Math.PI*2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
  for (let i=0;i<26;i++) {
    const x = rnd()*w*1.42, radius = 10+rnd()*112;
    const light = ctx.createLinearGradient(x-radius,0,x+radius,2*radius*0.514);
    light.addColorStop(0,'#ffffff00');
    light.addColorStop(0.5,sea?'#b5fff72c':'#e0c8ff24');
    light.addColorStop(1,'#ffffff00');
    ctx.fillStyle = light;
    ctx.fillRect(0,0,w,h);
  }
  const haze = ctx.createRadialGradient(w*0.61,30,12,w*0.61,30,h);
  haze.addColorStop(0,sea?'#f0fff8b0':'#ffd8c0a0');
  haze.addColorStop(1,'#ffffff00');
  ctx.fillStyle = haze;
  ctx.fillRect(0,0,w,h);
  // Bioluminescent plankton under the sea, fireflies over the forest.
  for (let i=0;i<250;i++) {
    ctx.fillStyle = sea?(i%4?'#acffff8c':'#d8a8ffa0'):(i%3?'#d8ff8aa8':'#fff0b0a0');
    ctx.beginPath();
    ctx.arc(rnd()*w,rnd()*h,rnd()*2.1,0,Math.PI*2);
    ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
