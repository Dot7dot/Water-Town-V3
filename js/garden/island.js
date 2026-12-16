import * as T from '../../vendor/three.module.min.js';
import { Batch, v, polar, tau, color, tint, surface, rng } from './geometry.js';
import { Plants } from './plants.js';
import { millFrame } from './architecture.js';
import { addInk } from './ink.js';

export const LAKE = -2.47;
const clamp = t => Math.max(0, Math.min(1, t));
const power = (a, e) => Math.sign(a) * Math.pow(Math.abs(a), e);

// Fine flecks and strata at a consistent world scale, including steep faces.
function granite() {
  const material = surface();
  const glow = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    glow(shader);
    shader.vertexShader = 'varying vec3 stone;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nstone = position;');
    shader.fragmentShader = `
      varying vec3 stone;
      float grain(vec3 q) {
        vec3 p = floor(q), f = fract(q);
        f = f*f*(3.-2.*f);
        vec4 n = dot(p,vec3(1.,57.,113.)) + vec4(0.,1.,57.,58.);
        vec4 h = mix(fract(sin(n)*4375.36),fract(sin(n+113.)*4375.36),f.z);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 q = vec3(stone.x, stone.y*1.7+stone.x*.29,stone.z);
      float a = grain(q * 5.) + grain(q*18.)*.6 + grain(stone*74.)*.38;
      diffuseColor.rgb *= .42 + a*.53 + .14*grain(stone*200.);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.46,.64,.36),smoothstep(1.11,1.5,a));
    `);
  };
  return material;
}

function stone(b, rand, p, rx, ry, rz, shade, moss = 0.35) {
  const yaw = rand() * tau, lean = rand() * 0.5 - 0.25, exponent = 0.48 + rand() * 0.4;
  const n = rx > 0.45 ? 14 : 9;
  const offset = Array.from({length: n}, () => rand() * 0.24 + 0.83);
  b.grid(n, 7, (u, t) => {
    const a = tau * u, h = Math.PI * (t - 0.5);
    const r = power(Math.cos(h), exponent) * offset[Math.round(u * n) % n] * (0.88 + rand() * 0.18);
    const x = r * power(Math.sin(a), exponent);
    const y = power(Math.sin(h), exponent) * (0.9 + rand() * 0.13);
    return v(rx * (x + lean * y), ry * (y - lean * x * 0.72), rz * r * power(Math.cos(a), exponent))
      .applyAxisAngle(v(0, 1, 0), yaw).add(p);
  }, (u, t, point) => {
    const base = color(shade).clone();
    if (t > 0.53) base.lerp(color(0x5a8a3a), clamp((t - 0.56) * moss * 3.2 + rand() * 0.64 - 0.44));
    return base.multiplyScalar((0.28 + t * 0.87) * (0.65 + rand() * 0.58) * (0.3 + 0.7 * clamp((point.y - LAKE) * 5)));
  });
}

// Find the point where the river meets the eastern edge. Inland springs
// feed a pipe below the turf until the river reaches this side again.
export function millSite(w, d, water) {
  const edge = water.find(([x]) => x === w-1);
  const source = edge || water[0];
  return { center: v(w/2+0.405, edge ? -0.497 : -0.753, source ? source[1]+0.5 : d/2), buried: !edge };
}

// Rounded, square strata echo the stacked earthen blocks of the original
// floating town. A common outline at successive levels avoids cracks.
function soil(b, w, d) {
  const layers = [
    [0.14,-0.145,0x5f9444], [0.18,-0.224,0x6e8a40], [0.171,-0.302,0x8a6e3a],
    [0.14,-0.33,0xa8743e], [0.142,-0.477,0xb07c4a], [0.12,-0.491,0x86583a],
    [0.106,-0.73,0x9e6a42], [0.018,-0.78,0x7a4e32], [-0.045,-0.85,0x865838],
    [-0.226,-0.96,0x624232], [-0.39,-1.08,0x704c36], [-0.53,-1.24,0x58402c],
    [-0.72,-1.31,0x483224],
  ];
  const points = (w+d)*12;
  const point = (i,j) => {
    const [out,y] = layers[j], a = tau*i/points;
    const n = Math.sin(a*7+j*0.17)*0.041+Math.sin(15*a)*0.03;
    const f = j<2 ? 0 : j/7;
    const x = (w/2+out+n*f)*power(Math.sin(a),0.22);
    const z = (d/2+out+n*f)*power(Math.cos(a),0.22);
    return v(x,y+n*f,z+d/2);
  };
  for (let j=1;j<layers.length;j++) {
    b.grid(points,1,(u,t)=>point(u*points,j-1+t),layers[j][2]);
  }
  b.grid(points,1,(u,t)=>point(u*points,0).lerp(v(0,-0.156,d/2),t),0x587e3c);
  b.grid(points,1,(u,t)=>point(u*points,layers.length-1).lerp(v(0,-1.36,d/2),t),0x44301f);
}

function fence(b, start, a, len) {
  const n = Math.ceil(len/0.35);
  const at = (x,y) => start.clone().add(polar(x,a+tau/4,y));
  for (let j=0;j<=n;j++) {
    const x = j*len/n;
    b.box(at(x,0.046+0.03*Math.sin(j*2.1),0),0.062,0.491+0.06*Math.sin(j*1.3),0.061,0x6a4a30,a+0.12*Math.sin(j*2.7));
    b.box(at(x,0.266),0.077,0.037,0.071,0x8a6a48,a);
    if (j%2) b.with({glow:0.8},()=>b.oval(at(x,0.31),0.03,0.036,0.03,0x8affd0,7));
    else b.oval(at(x,0.299),0.039,0.033,0.036,0x9a7a58,7);
  }
  for (const h of [0.103,0.205]) b.box(at(len/2,h),len,0.045,0.036,0x8a6a48,a);
}

function signpost(b, x, d) {
  const p = v(-x-0.025,0,d-0.19);
  const a = 0.48;
  const at = (u,y,z=0) => p.clone().add(polar(z,a,y)).add(polar(u,a+tau/4));
  b.box(at(0,0.129),0.069,0.619,0.061,0x6a4a30,a);
  b.box(at(0,0.31),0.421,0.195,0.045,0x553a26,a);
  b.box(at(0,0.31,0.025),0.397,0.169,0.013,0xe8d6b0,a);
  b.box(at(0,0.421),0.469,0.041,0.114,0x2e6a58,a);
  // A tiny folded map with a blue stream crossing the planks.
  for (let j=-1;j<=1;j++) {
    b.box(at(j*0.086,0.314,0.037),0.083,0.117,0.013, j ? 0xfff4d0 : 0xf4e1b3,a);
  }
  b.tube([at(-0.111,0.284,0.045),at(-0.036,0.341,0.045),at(0.042,0.302,0.045),at(0.11,0.336,0.045)],0.01,0x208690);
  b.oval(at(0.064,0.33,0.048),0.022,0.025,0.014,0xeb3b12,8,a);
}

// All scenery is anchored to the boundary, never to a placeable cell.
// The garden origin is the middle of the back edge, at turf height.
export function buildGarden(w, d, water = []) {
  const garden = new T.Group(), rnd = rng('sky-orchard');
  const rock = new Batch(), wood = new Batch(), sign = new Batch(), plants = new Plants(rnd);
  const x = w/2;
  const mill = millSite(w,d,water);
  soil(rock,w,d);
  millFrame(wood,mill.center,mill.buried);
  signpost(sign,x,d);
  const boulder = (p,r,h,c,moss=0) => stone(rock,rnd,p,r,h,r*0.92,c,moss);
  const shades = [0x9a8068,0x84705a,0x5e5040,0x766450,0xb09878];
  // Banks of wildflowers and threads of ivy on the exposed rock.
  for (const [side,len,r] of [[0,w,d/2],[1,d,x],[2,w,d/2],[3,d,x]]) {
    const a = side*tau/4;
    const pos = (u,y,out=0) => v(0,0,d/2).add(polar(r+out,a,y)).add(polar(u,a+tau/4));
    for (let i=0;i<len*4;i++) {
      const u = (i+0.5)*0.25-len/2, p = pos(u,0);
      const gap = side===1 && Math.abs(p.z-mill.center.z)<0.35;
      const size = rnd()*0.17+0.074;
      boulder(pos(u,-0.81-rnd()*0.23,-0.072-rnd()*0.16),size*1.26,size*1.24,shades[i%5]);
      if (gap) continue;
      boulder(pos(u,-0.166,0.062),0.179,0.125,0x6a7e48,1);
      if (rnd()<0.75) plants.trail(pos(u,-0.067,0.16),a,0.36+rnd()*0.82);
      if (i%3===0) plants.shrub(pos(u,-0.07,0.115),0.158+rnd()*0.105);
      for (let j=0;j<11;j++) {
        const q = pos(u+0.23*(rnd()-0.5),-0.064,0.168*rnd());
        plants.tuft(q,0.064+0.115*rnd());
        if (j<4 && rnd()<0.72) plants.daisy(q,0.14+0.127*rnd(),[0xd8b8ff,0x8affd8,0xff7ab8,0xfff0c0][i%4]);
      }
      if (i%3===1) boulder(pos(u,-0.527,0.12),0.065,0.044,0xc4b89a);
      if (i%5===2) plants.crystals(pos(u,-0.45-rnd()*0.3,0.13),0.13+rnd()*0.08,i%2?0x9a6aff:0x5affe0);
      if (i%7===3) plants.glowcap(pos(u+0.1,-0.066,0.12),0.05+rnd()*0.03);
    }
  }
  for (let i=0;i<9+w+d;i++) {
    const q = v((rnd()-0.5)*(w-0.64),-1.19-rnd()*0.13,(d-0.78)*rnd()+0.39);
    boulder(q,0.19+rnd()*0.23,0.142+rnd()*0.281,shades[i%5]);
    if (i%3===0) {
      const p = q.clone().add(v(0.17,-0.51-rnd()*0.23,-0.06));
      boulder(p,0.06+rnd()*0.096,0.06+rnd()*0.074,shades[i%5]);
      boulder(p.clone().add(v(0.14,0.13,0.08)),0.04,0.061,0xa8845e);
    }
  }
  // Rear orchard on its own outcrop beyond the last row of squares.
  const tree = v(x-0.18,0.01,-0.213);
  boulder(tree.clone().add(v(-0.041,-0.387,0.04)),0.452,0.389,0x7a7050,1);
  plants.fruitTree(tree,1.58);
  plants.shrub(v(x-0.364,-0.047,-0.254),0.36);
  plants.shrub(v(x+0.105,-0.083,-0.015),0.35);
  fence(wood,v(-x+0.122,0,-0.087),0,Math.min(w-0.59,2.21));
  fence(wood,v(-x-0.07,0,0.195),-tau/4,Math.min(1.38,d*0.42));
  fence(wood,v(x-0.897,0,d+0.069),0,0.746);
  for (const [kind,mesh] of [['shore',rock.mesh(granite())],['mill',wood.mesh()],['map',sign.mesh()],
    ['canopy',plants.wood.mesh()],['canopy',plants.leaves.mesh()]]) {
    mesh.userData.kind = kind;
    garden.add(addInk(mesh));
  }
  garden.userData.mill = mill;
  return garden;
}

// The other two realms keep their original terrain and palette, with
// rainforest ferns or a branching reef growing only on the rock faces.
export function wildIsland(w, d, sea) {
  const rnd = rng(sea?'reef':'canopy');
  const group = new T.Group(), bed = new Batch(), plants = new Plants(rnd);
  soil(bed,w,d);
  if (sea) {
    for (let i=0;i<bed.colors.length;i+=3) {
      const light = bed.colors[i]*0.65;
      bed.colors[i] = 0.081+light*0.6;
      bed.colors[i+1] = 0.094+light*0.83;
      bed.colors[i+2] = 0.212+light;
    }
  }
  function coral(p,h,angle,n,c) {
    const end = p.clone().add(polar(h*0.68,angle,h));
    plants.wood.tube([p,end],t=>h*(0.18-0.075*t),c,6);
    if (n) {
      for (const s of [-1,1]) coral(end,h*0.62,angle+s*(0.72+rnd()),n-1,c);
    } else plants.leaves.with({glow:0.8},()=>plants.leaves.oval(end,0.019,0.026,0.019,0x9ffff0,6));
  }
  for (let side=0;side<4;side++) {
    const a = side*tau/4;
    const len = side%2?d:w;
    const pos = (u,y,r) => polar((side%2?w:d)/2+r,a,y).add(polar(u,a+tau/4)).add(v(0,0,d/2));
    for (let i=0;i<len*4;i++) {
      const u = (i+0.5)*0.25-len/2;
      const base = pos(u,-0.105,0.11);
      const c = sea ? [0x4a7a8a,0x3a6a7a,0x2f6a7e] : [0x7a7058,0x8a8060,0x625a48];
      stone(bed,rnd,pos(u,-0.304,0.06),0.224,0.246,0.197,c[i%3],sea?0:1);
      if (i%2===1) stone(bed,rnd,pos(u,-0.87,-0.081),0.301,0.288,0.302,c[i%3],sea?0:0.46);
      if (sea) {
        if (i%3===0) coral(base,0.114+rnd()*0.076,a,3,i%2?0xfc745a:0xd9559c);
        for (let j=0;j<14;j++) {
          plants.blade(base,j*2.4,0.084+0.082*rnd(),0.021,0.107+0.18*rnd(),j%2?0x22ad8f:0x75e7c7,0.2,0.3);
        }
        for (let j=0;j<6;j++) {
          const q = pos(u+0.128*rnd(),-0.195-rnd()*0.624,0.167);
          plants.leaves.with({glow:j%2?0:0.4},()=>plants.leaves.oval(q,0.058,0.047,0.052,j%2?0xff8767:0x3affd8,7));
        }
        if (i%4===1) plants.crystals(pos(u,-0.5-rnd()*0.3,0.12),0.12,0x6affff);
      } else {
        plants.trail(pos(u,-0.117,0.206),a,0.499+rnd()*0.751);
        for (let j=0;j<8;j++) plants.tuft(base,0.058+rnd()*0.181);
        for (let j=0;j<6;j++) plants.blade(base,a+j*2.4,0.214,0.071,rnd()*0.244,j%2?0x3a7a3a:0x5c9a3a,0.43);
        if (i%3===0) plants.daisy(base,0.314,0xff5c9a);
        if (i%5===2) plants.glowcap(pos(u,-0.11,0.16),0.06);
        if (i%6===4) plants.crystals(pos(u,-0.55-rnd()*0.25,0.12),0.12,0xb07aff);
      }
    }
  }
  const rear = v(w/2-0.141,-0.026,-0.193);
  stone(bed,rnd,rear.clone().add(v(0,-0.29,0)),0.359,0.36,0.292,sea?0x387a8c:0x64704a,sea?0:1);
  if (sea) {
    for (let i=0;i<6;i++) coral(rear,0.302+rnd()*0.145,i*tau/6,4,i%2?0xff7548:0xf55469);
  } else {
    const crown = rear.clone().add(v(0,1.31,0));
    plants.branch([rear,rear.clone().add(v(0.157,0.6,0)),crown],0.094,0.052,11);
    for (let i=0;i<16;i++) {
      const a=i*2.4, h=0.141-i*0.034;
      const points = Array.from({length:15},(_,k)=>polar(k*0.044,a,h*k/14+0.218*Math.sin(k*Math.PI/14)).add(crown));
      plants.wood.tube(points,0.013,0x4a6e2e);
      points.forEach((p,j)=>{
        for (const s of [-1,1]) plants.blade(p,a+0.84*s,0.241-j*0.01,0.037,-0.127,i%2?0x226e46:0x4a8e3a,0.2,0.3);
      });
      plants.leaves.with({glow:0.9},()=>plants.leaves.oval(points[14],0.02,0.02,0.02,0x9ffff0,6));
    }
  }
  for (const mesh of [bed.mesh(sea?surface():granite()),plants.wood.mesh(),plants.leaves.mesh()]) {
    mesh.userData.kind = 'shore';
    group.add(addInk(mesh));
  }
  return group;
}
