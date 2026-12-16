import * as T from '../../vendor/three.module.min.js';
import { Batch, v, polar, tau, rng } from './geometry.js';
import { LAKE } from './island.js';
import { addInk } from './ink.js';

function koi(index, clock) {
  const b = new Batch();
  const orange = index % 3 === 1 ? 0xffad29 : 0xff4a12;
  const ivory = 0xfff4d4;
  // Facing +X. Narrow tail stock, fan tail, paired pectoral fins and a
  // distinct pattern of colour patches following each fish's body.
  b.grid(14, 22, (u, t) => {
    const girth = Math.sin(t * Math.PI) ** 0.5 * (0.46 + t);
    return v((t - 0.5) * 0.58, 0.048 * girth * Math.cos(u * tau), 0.088 * girth * Math.sin(u * tau));
  }, (u, t) => {
    const stripe = Math.cos(17 * t + Math.sin(u * tau + index) * 1.7 + index);
    return stripe > 0.28 && index % 3 !== 1 ? ivory : orange;
  });
  for (const sign of [-1, 1]) {
    b.grid(5, 4, (u, t) => v(-0.23 - t * (0.11 + 0.075 * u), 0.009 * Math.sin(t * Math.PI), sign * (0.017 + t * (0.12 * u - 0.017))), ivory);
    b.grid(5, 3, (u, t) => v(0.09 - 0.12 * t - 0.08 * u, 0.014, sign * (0.06 + t * Math.sin(u * Math.PI) * 0.103)), 0xffd7ae);
    b.oval(v(0.205, 0.024, sign * 0.053), 0.012, 0.013, 0.013, 0x2d2115, 6);
  }
  // Spirit koi: opaque and inked like everything else, glowing faintly.
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = shader => {
    shader.uniforms.swimTime = clock;
    shader.vertexShader = 'uniform float swimTime;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.z += .19*pow(.32-position.x,2.)*sin(6.*swimTime+8.*position.x);
    `);
  };
  const fish = b.mesh(m);
  fish.castShadow = false;
  fish.scale.setScalar([1, 0.76, 0.87, 0.63][index % 4]);
  return addInk(fish, { swim: clock });
}

function egret() {
  const bird = new T.Group();
  // Night ravens with ember eyes circle the island.
  const b = new Batch(), white = 0x3a2e4a, dark = 0x160f1e;
  b.oval(v(0,0,0), 0.16,0.055,0.06,white);
  b.tube([v(0.08,0,0),v(0.14,0.042,0),v(0.22,0.046,0)], t => 0.033 - 0.014*t,white);
  b.oval(v(0.23,0.046,0),0.04,0.03,0.034,white);
  b.tube([v(0.25,0.05,0),v(0.36,0.04,0)], t => 0.017*(1-t),0xc8a040);
  b.with({glow:1},()=>{ for (const s of [-1,1]) b.oval(v(0.25,0.058,s*0.024),0.009,0.009,0.007,0xffb030,6); });
  for (const sign of [-1,1]) {
    const wing = new Batch();
    b.tube([v(-0.1,0,0),v(-0.32,0,sign*0.034)],0.008,dark,4);
    wing.grid(8,14,(u,t) => v((u-0.5)*(0.18+Math.sin(t*Math.PI)*0.09)*(1-t**4)-t*t*0.12,
      Math.sin(Math.PI*t)*0.09-0.014*Math.cos(u*tau), sign*t*0.45), (u,t) => t>0.7 && u<0.7 ? dark : white);
    const mesh = wing.mesh();
    mesh.castShadow = false;
    bird.add(mesh);
  }
  const body = b.mesh();
  body.castShadow = false;
  bird.add(body);
  return addInk(bird);
}

export class LakeLife {
  group = new T.Group();
  clock = { value: 0 };
  fish = Array.from({ length: 7 }, (_, i) => koi(i, this.clock));
  flock = Array.from({ length: 3 }, egret);
  rippledAt = -10;

  constructor() {
    const rnd = rng('petals');
    this.group.add(...this.fish, ...this.flock);
    this.petals = new T.InstancedMesh(new T.SphereGeometry(0.032,5,3), new T.MeshBasicMaterial({color:0xe8b8ff}), 72);
    this.petals.frustumCulled = false;
    this.group.add(this.petals);
    this.seeds = Array.from({ length: this.petals.count }, () => [rnd(),rnd(),rnd()]);
    this.petal = new T.Object3D();
  }

  attract(p) {
    this.destination = p;
    this.rippledAt = this.clock.value;
    this.origins = this.fish.map(f => f.position.clone());
  }

  scatter(p) {
    this.wind = this.clock.value;
    this.hit = p;
  }

  update(t, lake) {
    this.clock.value = t;
    const { x, y: z, z: rx, w: rz } = lake.uniforms.shore.value;
    const age = t - this.rippledAt;
    this.fish.forEach((fish,i) => {
      const dir = i % 3 === 1 ? -1 : 1;
      const a = [0.89,1.21,0.42,-0.82,-1.08,-1.4,2.66][i] + t * (0.055 + i * 0.004) * dir;
      const r = 1.52 + 0.13*Math.cos(t*0.66+i*3.8);
      const p = v(x+Math.sin(a)*rx*r, LAKE+0.015, z+Math.cos(a)*rz*r);
      let yaw = a * -1 + (dir < 0 ? Math.PI : 0);
      if (age < 7) {
        const food = polar(0.23+i*0.09, i*2.4+age,0.015).add(this.destination);
        const come = T.MathUtils.smoothstep(age,0,1.9+i*0.16);
        const leave = T.MathUtils.smoothstep(age,3.6,7);
        p.lerp(this.origins[i].clone().lerp(food,come),1-leave);
        const delta = p.clone().sub(fish.position);
        if (delta.lengthSq()>1e-9) yaw = Math.atan2(-delta.z,delta.x);
        else yaw = fish.rotation.y;
      }
      fish.position.copy(p);
      fish.rotation.y = yaw + 0.08*Math.sin(4*t+i);
    });
    this.flock.forEach((bird,i) => {
      const angle = t * 0.107 + 0.53 + i * 0.21;
      bird.position.set(x+Math.sin(angle)*(rx+2+i*0.37),2.36+i*0.29+0.07*Math.sin(t*2+i),z-Math.cos(angle)*(rz+1.5));
      bird.rotation.y = -angle;
      bird.scale.setScalar(0.74-i*0.095);
      const flap = Math.sin(t*3.6+i*1.7)*0.57-0.21;
      bird.children[0].rotation.x = flap;
      bird.children[1].rotation.x = -flap;
    });
    const burst = t-this.wind;
    this.seeds.forEach(([u,w,h],i) => {
      const petal = this.petal;
      if (burst < 2.6 && i < 54) {
        petal.position.copy(this.hit).add(polar(burst*(0.4+w), u*tau, (0.4+h)*burst-0.96*burst**2));
      } else {
        const k = (h+t*0.085)%1;
        petal.position.set(x+rx-0.3+(u-0.5)*2-3.5*k+0.26*Math.cos(t+u*tau),2.18-k*2.63,z-rz+1.6+4*w);
      }
      petal.rotation.set(5*w+t*1.6,u*6+t,h*tau+t);
      petal.scale.set(1,0.24,0.52).multiplyScalar(petal.position.y < LAKE ? 0 : 0.55+w*0.55);
      petal.updateMatrix();
      this.petals.setMatrixAt(i,petal.matrix);
    });
    this.petals.instanceMatrix.needsUpdate = true;
  }
}
