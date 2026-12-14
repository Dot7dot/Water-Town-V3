import * as T from '../../vendor/three.module.min.js';
import { rng } from '../models.js';

// Out-of-focus branches at the viewer's shoreline. Paint once at reduced
// resolution and composite after the water, including in photo mode.
function foliage(seed) {
  const canvas = document.createElement('canvas');
  canvas.width = 600; canvas.height = 410;
  const g = canvas.getContext('2d');
  const random = rng(seed);
  const greens = ['#0a2726','#18402d','#285431','#396b38','#568337','#95ab48','#c3cd65'];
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
