import * as T from '../../vendor/three.module.min.js';
import { Batch, v, polar, tau } from './geometry.js';
import { millWheel } from './architecture.js';
import { LAKE } from './island.js';
import { addInk } from './ink.js';

// Revolve the smiling seed drop from the original app icon. The surface
// carries a waterline in local space so that it follows the drop as it bobs.
class Drop extends T.Group {
  constructor() {
    super();
    this.userData.kind = 'drop';
    this.fill = { value: 0 };
    this.time = { value: 0 };
    this.thirsty = { value: false };
    const outline = new T.SplineCurve([
      new T.Vector2(0,-0.27),new T.Vector2(0.166,-0.234),new T.Vector2(0.264,-0.12),
      new T.Vector2(0.266,0.017),new T.Vector2(0.199,0.158),new T.Vector2(0.094,0.286),new T.Vector2(0,0.443),
    ]);
    const glass = new T.ShaderMaterial({
      uniforms: { fill:this.fill, time:this.time, thirsty:this.thirsty },
      vertexShader: `
        varying vec3 n;
        varying vec3 local;
        void main() {
          n = normalize(normalMatrix*normal);
          local = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 n;
        varying vec3 local;
        uniform float fill, time;
        uniform bool thirsty;
        void main() {
          float level = local.y + .24 - .68*fill + .018*sin(local.x*14.+time*3.);
          vec3 tint = thirsty ? vec3(1.,.67,.05) : vec3(.04,.72,.99);
          float fresnel = pow(1.-clamp(n.z,0.,1.),1.7);
          vec3 shell = mix(tint,vec3(.96,1.,1.),.82-.85*fresnel+.13*n.y);
          vec3 water = mix(tint,vec3(.85,1.,.96),.31+.22*n.y);
          vec3 col = mix(water,shell,smoothstep(-.008,.008,level));
          col += .45*(1.-smoothstep(.002,.012,abs(level)));
          col *= 1.-.27*max(0.,-n.y);
          col += .9*pow(max(0.,dot(n,normalize(vec3(-.5,.55,.67)))),25.);
          col += .73*smoothstep(.45,.95,fresnel);
          gl_FragColor = vec4(col,1.);
        }`,
    });
    const body = new T.Mesh(new T.LatheGeometry(outline.getPoints(36),48),glass);
    body.userData.ink = true;
    this.add(body);
    const detail = new Batch();
    detail.weight = 0.45;
    const ink = 0x15384c;
    for (const s of [-1,1]) {
      detail.oval(v(s*0.096,-0.046,0.26),0.023,0.03,0.015,ink,12);
      detail.oval(v(s*0.096-0.005,-0.036,0.274),0.007,0.008,0.005,0xffffff,8);
      detail.oval(v(s*0.153,-0.089,0.22),0.044,0.021,0.012,0xff8390,10,s*0.62);
      // Two folded leaves, with a lighter midrib.
      const leaf = (u,t) => v(s*t*0.192,0.362+t*(s>0?0.17:0.118)+Math.sin(t*Math.PI)*(0.16*u-0.063),
        0.058+Math.sin(Math.PI*t)*(0.053-0.11*Math.abs(u-0.5)));
      detail.grid(6,14,leaf,s>0 ? 0x6ec62b : 0x42ac46);
      detail.tube(Array.from({length:10},(_,i)=>leaf(0.5,i/9)),0.005,0xb7e753);
    }
    detail.tube(Array.from({length:13},(_,i)=>{
      const x = (i-6)/6;
      return v(x*0.046,-0.12+0.026*x*x,0.264);
    }),0.009,ink,9);
    detail.oval(v(-0.14,0.107,0.171),0.028,0.047,0.018,0xffffff,12,-0.53);
    const face = detail.mesh();
    face.castShadow = face.receiveShadow = false;
    this.add(face);
    addInk(this);
  }
}

// The mill and its splash are live meshes, separate from cached terrain.
// The end of each ribbon meets the same water plane for every island size.
function waterfall(time, buried) {
  const b = new Batch();
  const first = buried ? -0.174 : -0.409;
  const height = LAKE + (buried ? 0.753 : 0.497);
  const path = (u,t,offset) => {
    const k = Math.max(0,(t-0.17)/0.83);
    const h = k*k;
    return v(first+(0.072-first)*Math.min(t/0.17,1)+0.43*(1-Math.exp(-5*k))+offset,
      0.42+(height-0.42)*h,(u-0.5)*(0.294+0.037*Math.sin(k*8)));
  };
  b.grid(14,36,(u,t)=>path(u,t,0),(u,t)=>t>0.95 ? 0xeeffff : 0x33c1e9);
  for (let i=0;i<12;i++) {
    b.grid(1,36,(u,t)=>path((i+u*0.38)/11,t,0.011+0.007*Math.cos(24*i+18*t)),
      i%4 ? 0xbffffe : 0x71edfa);
  }
  const water = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:0.79,forceSinglePass:true,depthWrite:false});
  water.onBeforeCompile = shader => {
    shader.uniforms.flow = time;
    shader.vertexShader = 'varying float streak; uniform float flow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float k = sqrt(max(0.,.42-position.y));
      float a = 19.*k-flow*9.+position.z*67.;
      streak = .45*sin(a)+.39*cos(1.78*a)+.28*sin(.52*a);
      transformed.z += .011*k*sin(a*.6);
      transformed.x += .006*k*streak;`);
    shader.fragmentShader = 'varying float streak;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.a *= .68+.32*streak;
      diffuseColor.rgb += .48*smoothstep(.25,1.,streak);`);
  };
  const mesh = b.mesh(water);
  mesh.castShadow = false;
  return mesh;
}

export class Spring {
  group = new T.Group();
  wheel = millWheel();
  drop = new Drop();
  flow = {value:0};
  foam = new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xe4ffff}),36);
  splash = new T.Object3D();
  boost = 0;

  constructor() {
    this.wheel.userData.kind = 'mill';
    addInk(this.wheel);
    this.foam.frustumCulled = false;
    this.group.add(this.drop,this.wheel,this.foam);
  }

  place(garden) {
    const {center,buried} = garden.userData.mill;
    this.wheel.position.copy(garden.position).add(center);
    if (this.fall) {
      this.group.remove(this.fall);
      this.fall.geometry.dispose();
      this.fall.material.dispose();
    }
    this.fall = waterfall(this.flow,buried);
    this.fall.position.copy(this.wheel.position);
    this.fall.userData.kind = 'mill';
    this.group.add(this.fall);
  }

  update(t,dt,scene) {
    const {camera,theta,rect,plan} = scene;
    this.boost = Math.max(0,this.boost-dt);
    this.flow.value += dt*(1+this.boost);
    this.wheel.rotation.z = -this.flow.value*0.88;
    const {drop} = this;
    drop.visible = !plan;
    drop.time.value = t;
    drop.quaternion.copy(camera.quaternion);
    const w = rect[2]-rect[0]+1, d = rect[3]-rect[1]+1;
    const r = Math.abs(Math.cos(theta))*w/2 + Math.abs(Math.sin(theta))*d/2;
    drop.position.copy(scene.garden.position).add(v(0,0,d/2))
      .add(polar(-r*0.84,theta+tau/4,1.33+Math.sin(t*2.3)*0.059+Math.sin(this.boost*5)*this.boost*0.086))
      .add(polar(-0.31,theta));
    drop.scale.setScalar(1+Math.min(0.9,(w-2)*0.15));
    for (let i=0;i<this.foam.count;i++) {
      const k = (t*1.61+i*0.618)%1;
      const s = this.splash, a = i*2.4;
      s.position.copy(this.wheel.position).add(polar(0.078+k*0.313,a));
      s.position.x += 0.5;
      s.position.y = LAKE+0.017+Math.sin(k*Math.PI)*(i%3 ? 0.026 : 0.156);
      s.scale.set(1,i%3 ? 0.36 : 1,1).multiplyScalar((i%3 ? 0.138 : 0.045)*(1-k));
      s.updateMatrix();
      this.foam.setMatrixAt(i,s.matrix);
    }
    this.foam.instanceMatrix.needsUpdate = true;
  }
}
