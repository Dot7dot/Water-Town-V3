import * as T from '../../vendor/three.module.min.js';
import { Batch, v, polar, tau, tint, color } from './geometry.js';

// Enchanted foliage: deep forest green, teal-green and moss, lit at the tips.
const pine = [0x14392e, 0x2a5e44, 0x4f8a52, 0x9ac46a];
const apple = [0x10393a, 0x1f6058, 0x3a8a70, 0x7cc4a0];
const hedge = [0x18402c, 0x2e6a3c, 0x52924a, 0x9cc462];

export class Plants {
  wood = new Batch();
  leaves = new Batch();
  constructor(random) { this.rand = random; }

  // Folded four-corner leaves. The base is shaded, the tip catches the light.
  blade(p, a, length, width, height, c, fold = 0.2, weight = 0.4) {
    const b = this.leaves;
    b.weight = weight;
    const side = polar(width, a + tau / 4);
    const mid = polar(length * 0.48, a, height * 0.55 + fold * length).add(p);
    const k = b.vertex(p, tint(c, 0.43));
    b.vertex(mid.clone().sub(side), c);
    b.vertex(polar(length, a, height).add(p), tint(c, 1.4));
    b.vertex(mid.add(side), c);
    b.quad(k, k + 1, k + 2, k + 3);
    b.spread(k);
    b.weight = 1;
  }

  // Overlapping sprays distributed in lobes, with darker undersides.
  spray(p, r, palette, count, flat = 0.56) {
    const rand = this.rand;
    const scale = Math.min(0.135, 0.032 + r * 0.24);
    for (let i = 0; i < count; i++) {
      const theta = rand() * tau, rho = Math.sqrt(rand());
      const h = (rand() * 1.6 - 0.63) * Math.sqrt(1 - rho * rho);
      const q = polar(rho * r, theta, h * r * flat).add(p);
      const t = Math.min(2.999, Math.max(0, (h + 0.44) * 1.75 + (rand() - 0.48) * 1.5 + Math.sin(theta) * rho * 0.45));
      const c = color(palette[Math.floor(t)]).clone().lerp(color(palette[Math.floor(t) + 1]), t % 1);
      const len = scale * (0.45 + rand() * 0.85);
      this.blade(q, theta + rand() * 2 - 1, len, len * (0.21 + rand() * 0.24), (rand() - 0.27) * len, c, 0.13, 0.28);
    }
  }

  branch(points, radius, tip, sides = 8) {
    const curve = new T.CatmullRomCurve3(points);
    const path = curve.getPoints(points.length * 3);
    this.wood.tube(path,
      (t, a) => (tip + (radius - tip) * (1 - t) ** 1.3) * (1 + 0.1 * Math.sin(4 * a + t * 9) + 0.08 * this.rand()),
      (t, a) => tint(0x4a3426, 0.62 + 0.35 * Math.sin(a * 7 + t * 4) + this.rand() * 0.43), sides);
  }

  // A small orchard frames the rear edge. Keep branches clear of the
  // editable cells and let the highlighted outer leaves break the silhouette.
  fruitTree(p, height) {
    const rnd = this.rand;
    const at = (x,y,z) => v(x*height,y*height,z*height).add(p);
    const trunk = [at(0,-0.1,0),at(0.033,0.22,0),at(-0.02,0.41,0),at(-0.01,0.68,0),at(0,0.84,0)];
    this.branch(trunk,0.087*height,0.024*height,12);
    for (let i=0;i<14;i++) {
      const a = i*2.4, r = (1-i/15)*0.27, y = 0.53+i*0.029+rnd()*0.07;
      const tip = at(r*Math.sin(a),y,r*Math.cos(a));
      const bend = tip.clone().lerp(trunk[2],0.5).add(v(0,-0.065,0));
      this.branch([trunk[i<6?1:2],bend,tip],0.035*height,0.008*height);
      const size = (0.14+rnd()*0.084)*height;
      this.spray(tip,size,apple,365,0.93);
      for (let j=0;j<2;j++) {
        const fruit = polar(size*(0.85+rnd()*0.24),a+j*1.26-0.46,-size*rnd()*0.7).add(tip);
        const s = 0.031*height;
        this.wood.tube([tip,fruit],0.004,0x4a3426,4);
        // Poison apples glow from within.
        this.leaves.with({glow:0.6},()=>this.leaves.oval(fruit,s,s,s,j ? 0x9dff4a : 0xc04aff,8));
        this.blade(fruit.clone().add(v(0,s,0)),a,s*1.8,s*0.67,s*0.71,0x2e6a3a);
      }
    }
  }

  daisy(p, height, c) {
    const end = p.clone().add(v(this.rand()*0.032,height,0));
    this.wood.tube([p,end],0.0055,0x3f6e32,4);
    this.leaves.with({glow:0.45},()=>{
      for (let k=0;k<7;k++) {
        const a = k*tau/7;
        this.blade(end,a,height*0.32,height*0.09,Math.cos(a)*height*0.14,c,0.2,0.5);
      }
      this.leaves.oval(end,0.019,0.019,0.019,0xfff0a0,6);
    });
  }

  // Tendrils follow the taper of the floating earth, then hang freely.
  trail(p, yaw, len) {
    const rnd = this.rand;
    const path = Array.from({length:9},(_,i)=>{
      const h = i/8*len;
      return p.clone().add(polar(0.03+0.025*Math.cos(i*1.36)-0.12*h,yaw,-h))
        .add(polar(0.055*Math.sin(i*0.9+len*13),yaw+tau/4));
    });
    this.wood.tube(path,0.009,0x4a5a2e,4);
    path.forEach((point,i)=>{
      for (const side of [-1,1]) {
        const w = (0.05+rnd()*0.07)*(1-i/16);
        this.blade(point,yaw+side*(0.6+rnd()*0.74),w,w*0.54,-0.075,
          tint(rnd()>0.5 ? 0x4a8a3a : 0x7aa23a,0.73+rnd()*0.51),0.2,0.4);
      }
    });
  }

  shrub(p, size) {
    const rand = this.rand;
    for (let i = 0; i < 5; i++) {
      const q = polar(i / 7 * size, i * 2.4, size * (0.55 - i * 0.09 + rand() * 0.15)).add(p);
      this.spray(q, size * (0.37 + rand() * 0.28), i % 2 ? hedge : pine, 62, 0.82);
    }
  }

  // A cluster of glowing crystal spikes pushing out of the rock.
  crystals(p, size, c) {
    const rand = this.rand;
    this.leaves.with({glow:0.75},()=>{
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4 + rand(), lean = 0.25 + rand() * 0.5;
        const len = size * (0.6 + rand() * 0.7) * (i ? 0.7 : 1);
        const dir = polar(Math.sin(lean), a, Math.cos(lean));
        this.leaves.tube([p, p.clone().addScaledVector(dir, len * 0.75), p.clone().addScaledVector(dir, len)],
          t => size * 0.16 * (t < 0.75 ? 1 : (1 - t) * 4), tint(c, 0.8 + rand() * 0.4), 6);
      }
    });
  }

  // Glowcaps sprouting from the banks.
  glowcap(p, s) {
    this.wood.tube([p, p.clone().add(v(0, s, 0))], s * 0.12, 0xf0ead6, 5);
    this.leaves.with({glow:0.7},()=>{
      this.leaves.grid(10, 4, (u, t) => polar(s * 0.55 * Math.sin(t * tau / 4), u * tau, s * (1 + 0.4 * Math.cos(t * tau / 4))).add(p),
        (u, t) => tint(0x2f8a9a, 1.3 - 0.5 * t));
      this.leaves.oval(p.clone().add(v(0, s, 0)), s * 0.5, s * 0.08, s * 0.5, 0x8ffff0, 8);
    });
  }

  tuft(p, h) {
    const rand = this.rand;
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4 + rand();
      const w = rand();
      this.blade(p, a, h * (0.18 + w * 0.7), h * 0.075, h * (1.28 - w) * (rand() * 0.55 + 0.55),
        tint(j % 3 === 0 ? 0x8cba4a : 0x4f8a3a, rand() * 0.7 + 0.58), 0.2, 0.28);
    }
  }

}
