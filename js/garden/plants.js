import * as T from '../../vendor/three.module.min.js';
import { Batch, v, polar, tau, tint, color } from './geometry.js';

const pine = [0x123a33, 0x397139, 0x94ae3a, 0xd4db64];
const apple = [0x214f37, 0x4d912c, 0x9ccb34, 0xe6f673];
const hedge = [0x18422d, 0x507b2a, 0x99b834, 0xe4e76c];

export class Plants {
  wood = new Batch();
  leaves = new Batch();
  constructor(random) { this.rand = random; }

  // Folded four-corner leaves. The base is shaded, the tip catches the light.
  blade(p, a, length, width, height, c, fold = 0.2) {
    const b = this.leaves;
    const side = polar(width, a + tau / 4);
    const mid = polar(length * 0.48, a, height * 0.55 + fold * length).add(p);
    const k = b.vertex(p, tint(c, 0.43));
    b.vertex(mid.clone().sub(side), c);
    b.vertex(polar(length, a, height).add(p), tint(c, 1.4));
    b.vertex(mid.add(side), c);
    b.quad(k, k + 1, k + 2, k + 3);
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
      this.blade(q, theta + rand() * 2 - 1, len, len * (0.21 + rand() * 0.24), (rand() - 0.27) * len, c, 0.13);
    }
  }

  branch(points, radius, tip, sides = 8) {
    const curve = new T.CatmullRomCurve3(points);
    const path = curve.getPoints(points.length * 3);
    this.wood.tube(path,
      (t, a) => (tip + (radius - tip) * (1 - t) ** 1.3) * (1 + 0.1 * Math.sin(4 * a + t * 9) + 0.08 * this.rand()),
      (t, a) => tint(0x62412e, 0.62 + 0.35 * Math.sin(a * 7 + t * 4) + this.rand() * 0.43), sides);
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
        this.wood.tube([tip,fruit],0.004,0x62552b,4);
        this.leaves.oval(fruit,s,s,s,j ? 0xff4015 : 0xff9012,8);
        this.blade(fruit.clone().add(v(0,s,0)),a,s*1.8,s*0.67,s*0.71,0x498129);
      }
    }
  }

  daisy(p, height, c) {
    const end = p.clone().add(v(this.rand()*0.032,height,0));
    this.wood.tube([p,end],0.0055,0x497634,4);
    for (let k=0;k<7;k++) {
      const a = k*tau/7;
      this.blade(end,a,height*0.32,height*0.09,Math.cos(a)*height*0.14,c);
    }
    this.leaves.oval(end,0.019,0.019,0.019,0xffac09,6);
  }

  // Tendrils follow the taper of the floating earth, then hang freely.
  trail(p, yaw, len) {
    const rnd = this.rand;
    const path = Array.from({length:9},(_,i)=>{
      const h = i/8*len;
      return p.clone().add(polar(0.03+0.025*Math.cos(i*1.36)-0.12*h,yaw,-h))
        .add(polar(0.055*Math.sin(i*0.9+len*13),yaw+tau/4));
    });
    this.wood.tube(path,0.009,0x52602a,4);
    path.forEach((point,i)=>{
      for (const side of [-1,1]) {
        const w = (0.05+rnd()*0.07)*(1-i/16);
        this.blade(point,yaw+side*(0.6+rnd()*0.74),w,w*0.54,-0.075,
          tint(rnd()>0.5 ? 0x6baa34 : 0xb0cf30,0.73+rnd()*0.51));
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

  tuft(p, h) {
    const rand = this.rand;
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4 + rand();
      const w = rand();
      this.blade(p, a, h * (0.18 + w * 0.7), h * 0.075, h * (1.28 - w) * (rand() * 0.55 + 0.55),
        tint(j % 3 === 0 ? 0xb5cc43 : 0x6b962a, rand() * 0.7 + 0.58));
    }
  }

}
