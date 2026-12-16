// The same builders serve the board, placement preview and collection.
// Each individual is one indexed mesh. The seed fixes its branching
// pattern as it matures and when moved or restored from a save.
import * as T from '../../vendor/three.module.min.js';
import { PLANT_MAP } from '../data.js';
import { Batch, color, polar, rng, surface, tau, tint, v } from './geometry.js';
import { marine } from './reef.js';
import { addInk } from './ink.js';

export const STAGE_INDEX = { sprout: 0, young: 1, mature: 2, bloom: 3, fruit: 4, dead: 2 };
const leaf = 0x5a9c3a, stem = 0x3f6e2e, sun = 0xa6d24a, bark = 0x46301f;
const pollen = 0xffad04, pink = 0xff5489, cream = 0xfff8de;
const turn = 2.39996;
const zero = v(0,0,0);
const shade = surface();
const up = (p,y) => p.clone().add(v(0,y,0));
const wash = (a,b,t) => color(a).clone().lerp(color(b),t);

class Specimen extends Batch {
  constructor(info) {
    super();
    this.id = info.species;
    this.stage = STAGE_INDEX[info.stage] ?? 1;
    this.dead = info.dead || info.stage === 'dead';
    this.rand = rng(info.seed || this.id);
    this.count = Math.min(info.leaves ?? 3,12);
  }

  // A folded leaf with a raised centre rib. Negative tips form hanging
  // fronds. Broader leaves have a second, lighter stripe along the vein.
  blade(p,a,len,width,rise,c,arch=0.25,detail=5) {
    const side = polar(width,a+tau/4);
    const weight = this.weight;
    this.weight = weight*(detail>3?0.6:0.32);
    this.grid(detail>3?4:2,detail,(u,t)=>{
      const s = u*2-1;
      const f = Math.sin(Math.PI*t);
      return polar(len*t,a,rise*t+len*f*(arch-0.105*Math.abs(s))).add(p)
        .addScaledVector(side,s*f**0.76);
    },(u,t)=>tint(c,(0.42+0.83*t)*(u===0.5?1.35:0.9)));
    this.weight = weight;
  }

  // A rosette around a tilted normal. Cup, petal count and overlapping
  // rows distinguish flowers even when their colours are similar.
  flower(p,r,c,n=6,cup=0.28,tilt=0,center=pollen,rows=1) {
    const axis = v(1,0,0);
    const head = v(0,1,0).applyAxisAngle(axis,tilt);
    for (let j=0;j<rows;j++) {
      for (let i=0;i<n;i++) {
        const a = i*tau/n+j*turn;
        const h = cup+j*0.29;
        const size = r*(1-j*0.16);
        const side = polar(size*(n<8?0.51:0.26),a+tau/4);
        const petal = (u,t) => {
          const s = u*2-1;
          const f = Math.sin(Math.PI*t);
          return polar(size*(0.13+0.87*t),a,r*(h*t*t+0.18*f+0.16*s*s*f))
            .addScaledVector(side,f**0.61*s).applyAxisAngle(axis,tilt).add(p);
        };
        this.with({weight:this.weight*0.55},()=>this.grid(2,4,petal,(u,t)=>tint(c,0.54+0.61*t+0.11*u+0.08*(i%3))));
      }
    }
    this.oval(p.clone().addScaledVector(head,r*0.158),r*0.342,r*0.288,r*0.333,center,8);
  }

  twig(points,r,c=bark) {
    this.tube(points,(t,a)=>r*(1-0.71*t)*(1+0.08*Math.sin(5*a)),(t,a)=>tint(c,0.86+0.14*Math.cos(3*a)+t*0.31),7);
  }

  // Gnarled bark for the dark trees: knotted, twisting and tapering.
  gnarl(points,r,c=bark,taper=0.62) {
    this.tube(points,(t,a)=>r*(1-taper*t)*(1+0.13*Math.sin(5*a+t*9)+0.09*Math.sin(3*a-t*17)),
      (t,a)=>tint(c,0.78+0.3*Math.cos(3*a+t*6)+t*0.25),9);
  }

  // Small thorns pointing out from a path.
  thorns(points,r,c=0x3a2a1e,every=1) {
    points.forEach((q,k)=>{
      if (!k || k%every) return;
      const a = k*turn*1.7;
      const out = polar(1,a,0.35).normalize();
      this.tube([q,q.clone().addScaledVector(out,r*3.2)],t=>r*(1-t),c,4);
    });
  }

  finish() {
    const mesh = this.mesh(shade);
    // Colours are vertex attributes. A dry plant keeps its species-specific
    // shape but loses its colour and bends towards the ground.
    if (this.dead) {
      const {position, color:rgb, glow} = mesh.geometry.attributes;
      glow.array.fill(0);
      for (let i=0;i<rgb.count;i++) {
        const l = rgb.getX(i)*0.35+rgb.getY(i)*0.55+rgb.getZ(i)*0.1;
        rgb.setXYZ(i,0.108+l*0.61,0.052+l*0.31,0.026+l*0.117);
        const y = position.getY(i);
        if (y>0 && !this.wall) position.setXYZ(i,position.getX(i)+0.12*y*y,y*0.7,position.getZ(i));
      }
      mesh.geometry.computeVertexNormals();
    }
    mesh.userData.plantGeometry = true;
    addInk(mesh);
    return mesh;
  }
}

// A man-eating head: a spotted bulb split into two toothed jaws hinged at
// the back. Built facing +X, then pitched by tilt and turned by yaw.
function maw(b,p,r,open,yaw,tilt,skin,spots,lining) {
  const Z = v(0,0,1), Y = v(0,1,0);
  const place = q => q.applyAxisAngle(Z,tilt).applyAxisAngle(Y,yaw).add(p);
  const hinge = v(-r*0.9,0,0);
  const jaw = (q,s) => q.sub(hinge).applyAxisAngle(Z,s*open).add(hinge);
  const shell = (u,t,s,k) => {
    const a = u*tau, h = s*t*Math.PI*0.49;
    return v(r*1.14*Math.cos(h)*Math.cos(a),r*0.9*Math.sin(h),r*Math.cos(h)*Math.sin(a)).multiplyScalar(k);
  };
  for (const s of [1,-1]) {
    b.grid(16,6,(u,t)=>place(jaw(shell(u,t,s,1),s)),(u,t)=>tint(skin,0.62+0.55*t+0.1*Math.cos(u*tau*3)));
    b.with({glow:open>0.3?0.32:0},()=>{
      b.grid(14,5,(u,t)=>place(jaw(shell(u,t,s,0.9),s)),(u,t)=>tint(lining,0.7+0.5*t));
    });
    for (let i=0;i<7;i++) {
      const q = shell(b.rand(),0.25+b.rand()*0.6,s,1.03);
      b.oval(place(jaw(q,s)),r*0.13,r*0.09,r*0.13,spots,6);
    }
    if (open<0.1) continue;
    for (let i=0;i<9;i++) {
      const a = (i/8-0.5)*3.6;
      const base = v(r*1.05*Math.cos(a),0,r*0.92*Math.sin(a));
      const tip = base.clone().multiplyScalar(0.9).add(v(0,-s*r*(0.3+0.13*(i%2)),0));
      b.tube([place(jaw(base,s)),place(jaw(tip,s))],t=>r*0.09*(1-t),0xfff4dc,5);
    }
  }
  if (open>0.3) {
    const tongue = [v(-0.3,-0.12,0),v(0.45,-0.05,0.02),v(1.1,-0.22,0.1),v(1.38,-0.56,0.04),v(1.3,-0.82,-0.06)]
      .map(q=>place(q.multiplyScalar(r)));
    b.tube(tongue,t=>r*(0.17-0.08*t),0xff5f8a,8);
  }
}

// Tall vines with spotted bulbs. Closed pods until they bloom, then the
// jaws gape with teeth and a lolling tongue.
function maneater(b) {
  const {rand,stage,count} = b;
  for (let j=0;j<5+Math.floor(count/3);j++) {
    b.blade(zero,j*turn,0.24+rand()*0.12,0.09,0.03+rand()*0.07,j%2?0x355c2c:0x4f6f2a,0.36);
  }
  const heads = stage>=3 ? 3 : stage;
  for (let i=0;i<heads;i++) {
    const a = i*turn+0.6;
    const h = (i ? 0.33+0.08*rand() : 0.5)*(stage>=2 ? 1 : 0.72);
    const out = i ? 0.17 : 0.04;
    const path = Array.from({length:9},(_,k)=>{
      const t = k/8;
      return polar(out*t+0.045*Math.sin(t*5.5+i),a+0.7*Math.sin(t*3+i),h*t);
    });
    b.tube(path,t=>0.03-0.014*t,0x2f4f25,7);
    b.thorns(path,0.012,0x6b2a3a,2);
    const open = stage>=3 ? 0.66+0.12*rand() : stage===2 ? 0.1 : 0.04;
    const r = (stage>=3 ? 0.11 : 0.085)*(i ? 0.84 : 1);
    const head = path[8].clone().add(polar(r*0.6,a,r*0.25));
    const ripe = stage>=3;
    maw(b,head,r,open,a-tau/4,ripe?0.28:-0.15,ripe?0x8a2470:0x4c6a2c,ripe?0xf5e66a:0x2c3f1f,ripe?0xff2a55:0x9a3a4c);
  }
}

// A rosette of hinged traps with bristling teeth; they gape red when they bloom.
function flytrap(b) {
  const {rand,stage} = b;
  const n = stage>=3 ? 8 : stage===2 ? 6 : 4;
  for (let i=0;i<n;i++) {
    const a = i*turn;
    const len = 0.15+0.05*rand()+0.025*stage;
    const rise = 0.06+0.05*rand();
    b.blade(zero,a,len,0.04,rise,0x4f8a2a,0.28);
    const s = 0.085+0.02*stage+0.02*rand();
    const open = stage>=3 ? 0.62 : stage===2 ? 1.05 : 1.3;
    const p = polar(len*0.96,a,rise);
    const dir = polar(1,a,0.25).normalize(), side = polar(1,a+tau/4);
    for (const k of [-1,1]) {
      const lobe = (u,t) => {
        const w = s*0.62*Math.sin(Math.PI*u)**0.8*t;
        return p.clone().addScaledVector(dir,s*u)
          .addScaledVector(side,k*w*Math.cos(open)).add(v(0,w*Math.sin(open)+0.012*t*t,0));
      };
      b.grid(8,4,lobe,(u,t)=>wash(stage>=3?0xd8243f:0x8a6a2a,0x5f9a2e,t**1.6).multiplyScalar(0.75+0.4*t));
      for (let j=1;j<10;j++) {
        const q = lobe(j/10,1), from = lobe(j/10,0.6);
        const tip = q.clone().addScaledVector(q.clone().sub(from).normalize(),s*0.34).add(v(0,s*0.06,0));
        b.tube([q,tip],t=>0.005*(1-t),0xe9f59a,4);
      }
    }
  }
  if (stage>=3) {
    const top = v(0.03,0.62,0.02);
    b.tube([zero,v(-0.02,0.3,0),top],0.009,stem);
    b.with({glow:0.35},()=>{
      for (let i=0;i<6;i++) b.flower(polar(0.035,turn*i,-i*0.012).add(top),0.04,0xf6f1ff,5,0.5,0.4,0xcfe86a);
    });
  }
}

function sprout(b) {
  // Two unfurled leaves, a third curled tip, and dew on the new growth.
  const p = v(0.012,0.214,0);
  b.oval(v(0,0.016,0),0.179,0.055,0.152,0x936037,12);
  for (let i=0;i<9;i++) {
    b.oval(polar(0.144,turn*i,0.028),0.036,0.023,0.032,i%3?0x6f4424:0xdca36b,6);
  }
  b.tube([v(0,0.043,0),v(-0.019,0.145,0),p,up(p,0.069)],t=>0.022-0.011*t,stem,8);
  for (const sign of [-1,1]) {
    const a = sign*tau/4+0.39;
    b.blade(p,a,0.221,0.099,sign>0?0.127:0.066,sign>0?0x85c924:0x45aa32,0.33);
    b.tube([p,polar(0.112,a,sign>0?0.136:0.104).add(p),polar(0.221,a,sign>0?0.127:0.066).add(p)],0.006,sun);
  }
  b.blade(up(p,0.058),Math.PI,0.078,0.047,0.103,sun);
  b.with({glow:0.6},()=>b.oval(polar(0.119,0.39-tau/4,0.123).add(p),0.021,0.019,0.021,0xc8fff6,8));
}

// Floating leaves have a notch, raised veins and a rolled rim on Victoria.
function pond(b) {
  const {id,rand,stage,count} = b;
  const giant = id==='giantlily', lotus = id==='lotus', tiny = id==='duckweed';
  const n = tiny ? 10+count*2 : giant ? 1 : 3+Math.floor(count/3);
  for (let i=0;i<n;i++) {
    const a = i*turn;
    const r = tiny ? 0.042+rand()*0.04 : giant ? 0.418 : i ? 0.103+rand()*0.076 : 0.203;
    const p = polar(tiny ? 0.067+rand()*0.312 : i?0.26:0,a,0.013+i*0.0025);
    const lip = giant ? 0.082 : 0.009;
    const edge = (u,t) => polar(t*r,a+u*(giant?tau:5.92),lip*t**10+0.012*t*t*Math.sin(25*u+a)).add(p);
    b.grid(tiny?10:32,tiny?2:7,edge,(u,t)=>tint(i%2?0x66b42b:0x229350,0.64+t*0.74+0.12*Math.sin(48*u)));
    if (tiny) continue;
    for (let k=0;k<12;k++) {
      const points = Array.from({length:6},(_,j)=>edge(k/12,j*0.19));
      b.tube(points,giant?0.004:0.002,0x97d467,4);
    }
    if (giant) b.tube(Array.from({length:33},(_,j)=>edge(j/32,1)),0.008,0xb05a4a);
  }
  if (tiny) return;
  if (id==='hyacinth') {
    for (let i=0;i<9;i++) b.blade(v(0,0.02,0),turn*i,0.206,0.086,0.18+rand()*0.1,0x70bd23,0.43);
    if (stage>=3) {
      b.tube([zero,v(0,0.67,0)],0.014,stem);
      b.with({glow:0.3},()=>{ for (let i=0;i<10;i++) b.flower(polar(0.044,turn*i,0.32+i*0.034),0.079,0x9969ff,6,0.45,0.46); });
    }
    return;
  }
  if (lotus) {
    const tip = v(-0.15,0.354,0.07);
    b.tube([zero,tip],0.011,stem);
    b.grid(24,4,(u,t)=>polar(t*0.175,tau*u,0.046*t+0.014*t*Math.sin(u*24)).add(tip),0x56a842);
  }
  if (stage<3) return;
  const p = v(0.068,lotus?0.517:0.083,0.032);
  b.tube([zero,p],0.014,stem);
  if (lotus && stage===4) {
    b.tube([p,up(p,0.082)],t=>0.033+0.053*t,0x8b982e,12);
    b.oval(up(p,0.081),0.086,0.02,0.086,0xd0c53c);
    for (let k=0;k<8;k++) b.oval(polar(0.052,k*turn,0.099).add(p),0.013,0.009,0.013,0x936422,6);
  } else {
    b.with({glow:0.3},()=>{
      b.flower(p,0.196,giant?cream:lotus?0xff658d:0xd578ff,10,lotus?0.74:0.28,0.13,pollen,3);
      b.flower(up(p,0.062),0.104,lotus?0xffd7dd:cream,9,0.8);
    });
  }
}

function meadow(b) {
  const {id,rand,count,stage} = b;
  if (id==='mushroom') {
    for (let i=0;i<3+Math.floor(count/4);i++) {
      const s = i?0.38+rand()*0.39:1, a = turn*i;
      const base = polar(i?0.247:0,a);
      const p = polar(0.038,a,0.304*s).add(base);
      b.tube([base,up(base,s*0.123),p],t=>s*(0.088-0.038*t),0xf0ead6,11);
      b.oval(up(p,-0.07*s),0.097*s,0.021*s,0.097*s,0xd8d0b0);
      const cap = (u,t)=>polar(0.192*s*Math.sin(t*tau/4),u,0.164*s*Math.cos(t*tau/4)).add(p);
      b.grid(18,7,(u,t)=>cap(u*tau,t),(u,t)=>tint(i%2?0x2f9f9a:0x6a3fb5,1.28-0.49*t));
      // Luminous gills and freckles light the ground at night.
      b.with({glow:0.7},()=>{
        b.oval(p,0.19*s,0.026*s,0.19*s,i%2?0x8ffff0:0xd6a8ff);
        for (let j=0;j<10;j++) {
          const r = (0.015+rand()*0.015)*s;
          b.oval(cap(j*turn,0.1+j*0.076),r,r*0.91,r,0xeaffc8,6);
        }
      });
    }
    return;
  }
  if (id==='clover') {
    for (let i=0;i<5+count;i++) {
      const a = i*turn;
      const top = polar(Math.sqrt(rand())*0.257,a,0.123+rand()*0.197);
      b.twig([zero,top],0.008,stem);
      const n = i%4?3:4;
      for (let j=0;j<n;j++) {
        const y = a+j*tau/n;
        b.blade(top,y,0.126,0.061,0.041,i%2?0x3e8a5a:0x2f7a63,0.13,4);
        b.with({glow:0.45},()=>b.oval(polar(0.081,y,0.032).add(top),0.031,0.008,0.025,0x9ff5d0,5,y));
      }
    }
    return;
  }
  const reed = id==='reed', dandelion = id==='dandelion';
  const height = reed?0.819:dandelion?0.394:0.965;
  for (let j=0;j<5+count;j++) {
    const k = rand();
    const length = reed?0.153+k*0.17:0.22+k*0.145;
    b.blade(zero,j*turn,length,reed?0.035:0.072,height*(0.196+rand()*0.4),j%2?leaf:0x41913d,0.46);
  }
  const flowers = reed?5:dandelion?4:1;
  for (let i=0;i<flowers;i++) {
    const base = polar(i?0.126:0,i*turn);
    const p = polar(i?0.241:0.039,i*turn,height*(i?0.58+rand()*0.36:1));
    const mid = base.clone().lerp(p,0.5).add(v(0.033,0,0.01));
    b.tube([base,mid,p],t=>0.017-t*0.009,stem);
    if (id==='sunflower') {
      for (let j=0;j<5;j++) b.blade(up(mid,0.061*j-0.18),j*turn,0.247,0.111,0.083,leaf);
    }
    if (stage<3) {
      b.oval(p,0.032,0.051,0.032,0x93be2a,8);
    } else if (reed) {
      b.oval(p,0.039,0.142,0.039,0x6a4a2e);
      b.with({glow:0.8},()=>b.tube([up(p,0.124),up(p,0.197)],0.007,0xffc35a));
    } else if (dandelion) {
      // Wisps: the seed heads glow and drift like will-o'-the-wisps.
      if (stage===4) {
        for (let j=0;j<42;j++) {
          const h = 2*j/42-1;
          const q = polar(Math.sqrt(1-h*h)*0.105,j*turn,h*0.105).add(p);
          b.tube([p,q],0.002,0xcfe9ff,3);
          b.with({glow:0.9},()=>b.oval(q,0.014,0.014,0.014,0xd9fbff,4));
        }
      } else b.with({glow:0.25},()=>b.flower(p,0.095,0xffd94a,16,0.33,0,pollen,2));
    } else {
      const face = v(1,0,0);
      b.flower(p,0.243,stage===4?0xff9317:0xffcf05,19,0.031,0.91,0x6a2e19,2);
      for (let j=0;j<53;j++) {
        const q = polar(Math.sqrt(j/53)*0.088,j*turn,0.113-j*0.00055).applyAxisAngle(face,0.91).add(p);
        b.oval(q,0.01,0.01,0.01,j%3?0x713820:0xf89b15,5);
      }
    }
  }
}

// Dark trees: knotted dark-bark trunks on splayed roots, twisted limbs and
// deep forest-green or teal-green crowns. The old giants watch with glowing eyes.
const CROWNS = {
  oak:[0x173c2a,0x265e38,0x3c7e46,0x66a45a], willow:[0x113c38,0x1f5c54,0x3c8c78,0x84d8c2],
  apple:[0x123c3a,0x1f5e50,0x367e64,0x5ca482], berry:[0x12363c,0x1f5258,0x317272,0x529a92],
  sakura:[0x1c3c30,0x2c5e42,0x467e54,0x6c9e68], cacao:[0x113c2c,0x1f5e3c,0x317e4c,0x5ca45c],
  ceiba:[0x143c3c,0x205e58,0x307e70,0x5ca498],
};
const BLOSSOM = [0x6a2a63,0xc25aa8,0xf2a2e0,0xffe2ff];

function woodlands(b) {
  const {id,rand,stage,count} = b;
  const berry = id==='berry', willow = id==='willow', oak = id==='oak', ceiba = id==='ceiba';
  const large = willow||oak||ceiba;
  const size = large?1.76:berry?0.79:1;
  const height = berry?0.71:ceiba?1.38:1.142;
  const at = (x,y,z) => v(x,y*height,z).multiplyScalar(size);
  const trunk = [zero,at(0.05,0.17,0.03),at(-0.06,0.34,-0.01),at(0.065,0.52,0.02),at(-0.025,0.7,0),at(0.02,0.86,0)];
  const girth = (berry?0.036:0.078)*size;
  b.gnarl(trunk,girth);
  // Splayed roots clutch the soil.
  for (let i=0;i<(ceiba?8:6);i++) {
    const a = i*turn;
    b.gnarl([trunk[1].clone().multiplyScalar(0.6),polar(size*0.1,a+0.2,0.05),polar(size*(ceiba?0.34:0.19),a-0.25,0.004)],size*0.045,bark,0.8);
  }
  const bloom = stage===3;
  const sakura = id==='sakura' && bloom;
  const shades = sakura ? BLOSSOM : CROWNS[id];
  const arms = 6+Math.floor(count/3);
  for (let i=0;i<arms;i++) {
    const a = i*turn;
    const r = 0.255-(i%9)*0.02;
    const tip = at(Math.sin(a)*r,0.54+0.043*i+rand()*0.048,Math.cos(a)*r);
    const from = trunk[berry?0:i<5?2:3];
    const knee = from.clone().lerp(tip,0.38).add(polar(0.05*size,a+tau/4,0.04));
    const elbow = from.clone().lerp(tip,0.72).add(polar(-0.04*size,a+tau/4,-0.03));
    b.gnarl([from,knee,elbow,tip],size*0.034,bark,0.7);
    const radius = (0.142+rand()*0.052)*size;
    b.with({glow:sakura?0.22:0},()=>{
      b.oval(tip,radius*0.79,radius*0.65,radius*0.79,shades[i%2],8);
      for (let k=0;k<47;k++) {
        const y = (k/47-0.43)*1.72;
        const q = polar(Math.sqrt(1-y*y)*radius*0.76,turn*k,radius*y*0.81).add(tip);
        const c = shades[Math.min(3,Math.floor(k/16+rand()))];
        b.blade(q,k*turn,radius*0.55,radius*0.292,radius*(rand()-0.26)*0.396,c,0.21,2);
      }
    });
    if (willow) {
      // Ghost willow: pale, faintly glowing strands.
      for (let j=0;j<5;j++) {
        const p = polar(radius*0.73,a+j*1.26).add(tip);
        const path = Array.from({length:13},(_,k)=>polar(0.088*Math.sin(k*0.24),a,-p.y*k/15).add(p));
        b.with({glow:0.35},()=>{
          b.tube(path,0.006,0x9fe8d8,4);
          path.forEach((q,k)=>b.blade(q,a+(-1)**k,0.072,0.02,-0.112,k%2?0x5fc9b4:0xb8fff0,0.19,2));
        });
      }
    }
    for (let k=0;k<(berry||sakura?5:2);k++) {
      const q = polar(radius*1.12,a+k*turn,-0.067*size).add(tip);
      if (bloom) {
        b.with({glow:0.6},()=>b.flower(q,(sakura?0.054:0.059)*size,i%2?0xf6e8ff:0xffb3e6,5,0.24,0.74));
      } else if (stage===4) {
        const [c,r,h,glow] = {berry:[0x6ffcff,0.042,0.041,0.9],apple:[i%2?0xc04aff:0x9dff4a,0.066,0.067,0.6],
          oak:[0xffb347,0.042,0.061,0.5],cacao:[0xff7a2a,0.055,0.105,0.45],ceiba:[0xe8f6ff,0.081,0.092,0.8]}[id];
        if (id==='cacao') q.copy(elbow).add(polar(0.062,a,0.033*k));
        b.tube([up(q,h*0.62),up(q,h*1.33)],0.007,bark);
        b.with({glow},()=>b.oval(q,r,h,r,c,9));
        if (oak) b.oval(up(q,h*0.64),r*1.18,h*0.42,r*1.18,bark,8);
        else if (berry) b.oval(up(q,h*0.94),0.022,0.006,0.022,0x29172e,6);
        else b.blade(up(q,h),a,r*1.3,r*0.44,0.035,0x2e6a3a,0.15,3);
      }
    }
  }
  // Old giants open two amber eyes in a knot of the bark.
  if ((large||id==='apple') && stage>=2) {
    const c = trunk[2], rr = girth*0.8;
    const on = (r,a,y) => polar(r,a,y).add(c);
    for (const s of [-1,1]) {
      b.oval(on(rr*0.98,s*0.34,rr*0.02),rr*0.24,rr*0.2,rr*0.14,0x0d070c,8);
      b.with({glow:1},()=>b.oval(on(rr*1.02,s*0.34,0),rr*0.15,rr*0.1,rr*0.1,0xffd23a,8));
      b.oval(on(rr*1.04,s*0.36,rr*0.2),rr*0.24,rr*0.05,rr*0.1,0x0d070c,6,s*0.5);
    }
    b.oval(on(rr*0.96,0,-rr*0.42),rr*0.22,rr*0.09,rr*0.12,0x0d070c,8);
  }
}

function pine(b) {
  b.gnarl([zero,v(0.03,0.25,0.01),v(-0.02,0.5,0),v(0.025,0.85,0),v(0,1.24,0)],0.07);
  for (let i=0;i<6;i++) {
    const p = v(0,0.335+i*0.147,0);
    const r = 0.418-i*0.051;
    b.grid(15,4,(u,t)=>polar((1-t)*r*0.84,u*tau,0.292*t-0.051*Math.cos(31*u)*(1-t)).add(p),
      (u,t)=>wash(0x16402e,0x4f8a52,t));
    for (let j=0;j<7;j++) {
      const a = tau*j/7+turn*i;
      const tip = polar(r,a,-0.023).add(p);
      b.twig([up(p,0.145),tip],0.019,bark);
      for (let k=1;k<=5;k++) {
        const mid = up(p,0.143).lerp(tip,k/5);
        for (const s of [-1,1]) b.blade(mid,a+s*0.92,0.084,0.041,-0.054,j%2?0x2a6a4a:0x3f7c4a,0.28,2);
      }
      if (b.stage===4 && i<4 && j%3===0) b.with({glow:0.8},()=>b.oval(up(tip,-0.064),0.035,0.074,0.035,0xb77cff,8));
    }
  }
}

// Divided fronds share a curved rachis. On a date palm, new fruit
// hangs below the crown. Fern pinnae grow all the way from the soil.
function fronds(b) {
  const palm = b.id==='palm', fern = b.id==='fern', banana = b.id==='banana';
  const top = v(0,fern?0.032:banana?0.68:palm?0.972:0.739,0);
  if (!fern) {
    b.twig([zero,v(-0.023,top.y*0.4,0),top],0.091,banana?stem:bark);
    for (let i=0;i<10;i++) b.oval(v(-0.023*Math.sin(i*0.32),i*top.y/10,0),0.083-i*0.004,0.03,0.084-i*0.004,i%2?0x92502d:0xc4884e,9);
  }
  for (let i=0;i<6+Math.floor(b.count*0.52);i++) {
    const a = turn*i;
    const len = 0.324+b.rand()*0.124;
    const rise = fern?0.046+0.031*i:-0.202+0.037*i;
    if (banana) {
      b.blade(top,a,len,0.138,rise,i%2?leaf:sun,0.57,11);
      continue;
    }
    const curve = t => polar(len*t,a,rise*t+0.19*Math.sin(t*2.92)).add(top);
    const glowing = !palm;
    b.tube(Array.from({length:10},(_,k)=>curve(k/9)),t=>0.014-0.011*t,glowing?0x4a7a3a:0x79a71f,5);
    for (let k=1;k<=9;k++) {
      const scale = 1-k*0.075;
      const c = glowing ? ((i+k)%3?0x3a7a4a:0x4f9a58) : ((i+k)%3?0x438d2d:0x75bd24);
      b.with({glow:glowing&&k>7?0.5:0},()=>{
        for (const s of [-1,1]) b.blade(curve(k/10),a+1.04*s,scale*(palm?0.23:0.146),palm?0.026:0.021,palm?-scale*0.143:0.018,
          glowing&&k>7?0x8affea:c,0.29,3);
      });
    }
    if (glowing) {
      b.with({glow:1},()=>{
        b.blade(curve(0.93),a,0.064,0.022,-0.045,0x9ffff0);
        b.oval(curve(1),0.016,0.016,0.016,0xc8fff6,6);
      });
    } else b.blade(curve(0.93),a,0.064,0.022,-0.045,leaf);
  }
  if (b.stage===4) {
    for (let i=0;i<18;i++) {
      const p = polar(0.093,turn*i,-0.224+i*0.01).add(top);
      if (palm) b.oval(p,0.032,0.049,0.032,i%2?0xffac19:0xe76512,7);
      else b.tube([p,polar(0.086,turn*i,-0.013).add(p),polar(0.118,turn*i,0.048).add(p)],t=>0.026-0.012*t,0xffd927,7);
    }
  }
}

function arid(b) {
  const {stage,id,count} = b;
  if (id==='barrel'||id==='cactus') {
    const barrel = id==='barrel';
    const rib = (p,r,h)=>{
      const point = (a,t)=>polar(r*(1+0.107*Math.cos(a*12))*Math.sin(Math.PI*t)**(barrel?0.52:0.192),a,h*t).add(p);
      b.grid(48,18,(u,t)=>point(u*tau,t),(u,t)=>tint(0x459d63,0.51+t*0.63+0.19*Math.cos(u*tau*12)));
      for (let i=0;i<12;i++) for (let j=1;j<7;j++) {
        const a = i*tau/12;
        const q = point(a,(j+0.5)/8);
        b.tube([q,polar(0.032,a,0.034).add(q)],t=>0.009*(1-t),0xffdfa3,4);
      }
      const top = up(p,h-0.024);
      if (stage===3) b.flower(top,0.098,pink,7,0.61,0.23,pollen,2);
      if (stage===4) b.oval(up(top,0.055),0.064,0.093,0.064,0xff3966);
    };
    rib(zero,barrel?0.309:0.131,barrel?0.535:0.864);
    if (!barrel) for (const s of [-1,1]) {
      const p = v(0,0.296+s*0.095,0);
      const q = p.clone().add(v(0.235*s,0,0));
      b.tube([p,q,up(q,0.106)],0.07,0x498e58,10);
      rib(q,0.081,0.336);
    }
    return;
  }
  const fat = id==='succulent';
  const base = {succulent:0x5aafa6,aloe:0x77b22c,agave:0x529989,bromeliad:0xb43f29}[id];
  const n = 14+count;
  for (let i=0;i<n;i++) {
    const a = turn*i, k = i/n;
    const len = (1-k*0.85)*(fat?0.332:0.404);
    const h = (fat?0.096:0.114)+k*(fat?0.199:0.456);
    const point = (u,t) => polar(t*len,a,h*t+Math.sin(t*Math.PI)*(0.105*u*u+0.071))
      .add(polar((fat?0.104:0.066)*Math.sin(Math.PI*t)**(fat?0.49:0.83)*u,a+tau/4));
    b.grid(4,7,(u,t)=>point(2*u-1,t),(u,t)=>tint(wash(base,fat?0xff87a2:0xffe196,t**7),0.42+0.65*t+0.19*Math.abs(2*u-1)));
    if (!fat) b.tube(Array.from({length:8},(_,j)=>point(1,j/7)),0.004,0xebde76,4);
  }
  if (stage===3) {
    const p = v(0.073,fat?0.485:0.794,0);
    b.tube([v(0,0.163,0),p],0.014,0x8c9a34);
    for (let i=0;i<9;i++) b.flower(polar(0.041,turn*i,-i*0.018).add(p),0.051,id==='bromeliad'?0xf42639:0xff6a12,6,0.76);
  }
}

function tropical(b) {
  const corn = b.id==='maize';
  b.tube([zero,v(0,1.02,0)],t=>0.037-0.024*t,stem,9);
  for (let i=0;i<8;i++) {
    const a = (corn ? Math.PI : turn)*i+0.21*Math.sin(i*1.5);
    b.blade(v(0,0.112+0.071*i,0),a,0.423-0.018*i,corn?0.065:0.108,0.067+i*0.024,i%2?leaf:stem,0.55,9);
  }
  if (b.stage<3) return;
  if (!corn) {
    for (let j=0;j<8;j++) b.blade(v(0,0.728+j*0.046,0),j*Math.PI,0.207-j*0.018,0.061,0.11,j%2?0xff4500:0xff8a04,0.157);
  } else {
    for (let j=0;j<11;j++) b.twig([v(0,0.93,0),polar(0.13,j*turn,1.194)],0.009,0xe7aa3b);
    if (b.stage===4) for (const s of [-1,1]) {
      const p = v(s*0.078,0.573+s*0.127,0.036);
      b.oval(p,0.071,0.179,0.071,0xff9512);
      for (let i=0;i<8;i++) for (let j=0;j<7;j++) {
        const q = polar(0.071-i*0.003,j*tau/7,i*0.039-0.119).add(p);
        b.oval(q,0.021,0.022,0.021,0xffdc31,5);
      }
    }
  }
}

const growers = {
  duckweed:pond, waterlily:pond, lotus:pond, giantlily:pond, hyacinth:pond,
  clover:meadow, mushroom:meadow, reed:meadow, iris:flytrap, dandelion:meadow, tulip:maneater, sunflower:meadow,
  willow:woodlands, oak:woodlands, apple:woodlands, sakura:woodlands, berry:woodlands, cacao:woodlands, ceiba:woodlands,
  pine, fern:fronds, palm:fronds, treefern:fronds, banana:fronds,
  barrel:arid, cactus:arid, aloe:arid, succulent:arid, bromeliad:arid, agave:arid,
  heliconia:tropical, maize:tropical,
};

export function buildPlant(info) {
  const b = new Specimen(info), def = PLANT_MAP[b.id];
  const sea = def.realm==='sea';
  const seed = !b.stage && !def.float && !sea;
  if (seed) sprout(b);
  else if (sea) marine(b);
  else growers[b.id](b);
  const mesh = b.finish();
  const scale = seed ? 1 : [0.759,0.798,0.951,0.98,1][b.stage];
  mesh.scale.setScalar(scale*(1+Math.min(info.perfectDays||0,8)*0.018));
  if (sea && !b.dead) mesh.userData.sway = {amp:0.036,speed:1.17,phase:b.rand()*tau};
  const g = new T.Group();
  g.add(mesh);
  return g;
}

// The roots stay near the jambs, leaving the centre of a door visible.
// Coordinates are local to the wall slot so vines follow a rotated house.
export function buildWallPlant(info,width,height) {
  const b = new Specimen(info);
  b.wall = true;
  b.weight = 0.55;
  const {id,stage,rand} = b;
  const span = Math.min(0.944,0.38+0.129*stage+0.024*b.count);
  const sea = PLANT_MAP[id].realm==='sea';
  const thorny = id==='ivy';
  const foliage = sea?0x24a88b:id==='grape'?0x4f7a3a:thorny?0x34502e:0x3a6e34;
  const branches = stage>1?4:2;
  for (let j=0;j<branches;j++) {
    const s = j%2?1:-1;
    const n = Math.ceil(7+stage*1.47+height*3);
    const path = Array.from({length:n},(_,k)=>{
      const t = k/(n-1);
      const x = (j>=2?0.28:0.39)+0.047*Math.sin(8*t+j)-t**4*0.13;
      return v(s*x*width,height*(span*t-0.491),0.022+0.014*Math.sin(7*t));
    });
    b.tube(path,t=>(thorny?0.016:0.012)-0.008*t,sea?0x488799:thorny?0x2a1d1e:stem,5);
    if (thorny) b.thorns(path,0.007,0x5a2a34);
    path.forEach((p,k)=>{
      const side = (k%2?1:-1)*s;
      const size = Math.min(height,width)*(id==='monstera'?0.169:0.115)*(0.81+rand()*0.39);
      if (id==='coralline') {
        b.twig([p,p.clone().add(v(side*size,0.012,0.022)),p.clone().add(v(side*size*1.14,0.05,0.044))],0.018,0xff6c89);
      } else {
        const point = (u,t) => {
          const x = Math.sin(t*Math.PI)**0.56;
          const lobe = id==='monstera'?0.73+0.27*Math.cos(26*t):1+0.23*Math.sin(13*t);
          return p.clone().add(v(side*size*(0.68*t+(u-0.5)*1.18*x*lobe),size*(0.197*Math.sin(u*Math.PI)-t*0.79),
            0.042*t+size*(0.24-Math.abs(u-0.5)*0.46)*x));
        };
        b.grid(4,10,point,(u,t)=>tint(foliage,(k%3?0.81:1.12)*(0.713+t*0.51+(u===0.5?0.37:0))));
      }
      if (k%4!==2) return;
      const q = p.clone().add(v(-s*0.036,0,0.076));
      if (stage===3) b.with({glow:id==='orchid'?0.15:0.55},()=>b.flower(q,0.064,id==='orchid'?0xfb649a:0x8f7bff,5,0.63,1.313,cream));
      if (stage===4) b.with({glow:sea?0.5:0.3},()=>{
        for (let i=0;i<11;i++) {
          const grape = polar(0.033-i*0.0026,i*turn,-0.012*i).add(q);
          b.oval(grape,0.022,0.026,0.022,sea?0x69ec82:i%3?0x6438a1:0x993d9a,6);
        }
      });
    });
  }
  return b.finish();
}
