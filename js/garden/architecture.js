import { Batch, v, polar, tau, tint } from './geometry.js';
import { addInk } from './ink.js';

// Witch-hut palette: warm timber, cream plaster, deep forest-green shingles,
// teal shutters and lamplit amber windows.
const oak = 0x6e4630, walnut = 0x3a2618, honey = 0x9a7048;
const plaster = 0xeae0c4, butter = 0xffe6a8, blue = 0x2a6a68, gold = 0xffbd45;
const lamplight = 0xffb04a;

// Build each face in its own local coordinates. Keep the old 0.36 wall
// offset and 0.55 height so stored climbing plants still attach correctly.
function facade(b, side) {
  const a = side * tau / 4;
  const at = (x,y,z = 0) => polar(0.36+z, a, y).add(polar(x,a+tau/4));
  const block = (x,y,z,w,h,d,c) => b.box(at(x,y,z),w,h,d,c,a);
  block(0,0.52,0,0.76,0.056,0.04,oak);
  block(-0.35,0.29,-0.01,0.047,0.49,0.047,oak);
  for (let i=-3;i<=3;i++) {
    block(i*0.105,0.057,0,0.099,0.086,0.045,i%2 ? 0xb1846a : 0xc79c75);
    block(i*0.105,0.507,0.047,0.031,0.049,0.103,honey);
  }
  if (!side) {
    // Arched planked door, brass hardware, doorstep and a pair of sconces.
    block(0,0.18,0.008,0.285,0.31,0.033,walnut);
    for (let i=-3;i<=3;i++) {
      const h = Math.sqrt(0.013-(i*0.031)**2) + 0.26;
      block(i*0.031,0.043+h/2,0.022,0.03,h,0.022,i%2 ? 0x2c9594 : blue);
    }
    const arc = Array.from({length:17}, (_,i)=> at(Math.cos(i*Math.PI/16)*0.125,0.315+Math.sin(i*Math.PI/16)*0.125,0.029));
    b.tube([at(0.125,0.036,0.029),...arc,at(-0.125,0.036,0.029)],0.021,oak,8);
    b.oval(at(0,0.322,0.038),0.056,0.056,0.009,gold,14);
    b.with({glow:0.9},()=>b.oval(at(0,0.322,0.045),0.044,0.044,0.008,lamplight,14));
    b.oval(at(0.071,0.176,0.06),0.016,0.016,0.019,gold);
    for (const s of [-1,1]) {
      b.with({glow:0.9},()=>block(s*0.227,0.316,0.031,0.055,0.093,0.057,0xffc04a));
      for (const y of [0.265,0.367]) block(s*0.227,y,0.031,0.069,0.017,0.073,walnut);
    }
    block(0,0.029,0.052,0.34,0.058,0.151,0xd9bc92);
  } else {
    block(0,0.31,0.009,0.296,0.27,0.031,walnut);
    b.with({glow:0.85},()=>block(0,0.31,0.019,0.257,0.225,0.02,lamplight));
    for (const s of [-1,1]) {
      b.with({glow:1},()=>block(s*0.068,0.365,0.029,0.108,0.085,0.005,0xffd68a));
      block(s*0.21,0.314,0.01,0.107,0.254,0.028,blue);
      for (let i=-3;i<=3;i++) block(s*0.21,0.315+i*0.031,0.026,0.085,0.014,0.014,0x4caea4);
    }
    block(0,0.31,0.034,0.014,0.239,0.02,butter);
    block(0,0.31,0.034,0.269,0.014,0.02,butter);
    block(0,0.176,0.04,0.36,0.036,0.102,honey);
    for (let i=-4;i<=4;i++) {
      b.oval(at(i*0.036,0.213,0.07),0.032,0.034,0.033,i%2 ? 0x519439 : 0x739d26,6);
      b.with({glow:0.5},()=>b.oval(at(i*0.036,0.247+0.012*Math.sin(i*2),0.074),0.023,0.021,0.023,i%3 ? 0xd85aff : 0x8affd8,6));
    }
  }
}

// Overlapping pantiles follow the four slopes of the original coral hip roof.
export function tiledRoof(b,edge,base,height,clay,ridge) {
  for (let j=0;j<4;j++) {
    const a = j*tau/4;
    const point = (u,t,y = 0) => polar(edge*t,a,base+height*(1-t)+0.042*(t*t-t)+y)
      .add(polar(edge*t*(u*2-1),a+tau/4));
    b.grid(1,4,(u,t)=>point(u,t),tint(clay,0.38));
    b.box(polar(edge-0.041,a,base-0.011),2*edge-0.059,0.041,0.068,walnut,a);
    b.box(polar(edge-0.005,a,base-0.002),2*edge-0.005,0.033,0.022,tint(clay,0.77),a);
    for (let row=0;row<8;row++) {
      const n = row*2+2;
      for (let i=0;i<n;i++) {
        const c = tint(clay,0.91+0.18*Math.sin(31*row+7*i+j));
        b.grid(5,2,(u,t)=>point((u+i)/n,(row+t*1.035)/8,0.004+0.009*Math.sin(Math.PI*u)+0.009*t),
          (u,t)=>tint(c,0.86+0.21*t));
      }
    }
    b.tube(Array.from({length:9},(_,i)=>point(0,i/8,0.025)),0.023,ridge,9);
  }
  b.oval(v(0,base+height+0.027,0),0.037,0.04,0.037,ridge);
}

function roof(b) {
  tiledRoof(b,0.479,0.558,0.46,0x2e6a58,0x4f9a7c);
  // Gabled dormer with a round loft light.
  b.box(v(0,0.738,0.275),0.241,0.184,0.166,plaster);
  for (const s of [-1,1]) {
    b.grid(1,1,(u,t)=>v(s*0.13*u,0.83+0.117*(1-u)*t,0.358),plaster);
    b.grid(1,1,(u,t)=>v(s*0.17*u,0.963-u*0.153,0.06+t*0.332),0xa53723);
    b.tube([v(0,0.95,0.39),v(s*0.17,0.794,0.39)],0.019,butter);
  }
  b.oval(v(0,0.786,0.36),0.082,0.082,0.011,oak,16);
  b.with({glow:0.9},()=>b.oval(v(0,0.786,0.369),0.064,0.064,0.009,lamplight,16));
  b.box(v(0,0.786,0.377),0.133,0.01,0.01,butter);
  b.box(v(0,0.786,0.377),0.01,0.133,0.01,butter);
  for (let i=0;i<7;i++) {
    b.box(v(0.218,0.751+i*0.046,-0.16),0.114,0.048,0.115,i%2 ? 0x7a6a56 : 0x8e7c66);
  }
  b.box(v(0.218,1.06,-0.16),0.156,0.041,0.158,0xa89a84);
  // A wisp of green witch-fire curls from the chimney.
  b.with({glow:1},()=>{
    for (let i=0;i<4;i++) b.oval(v(0.218+0.02*Math.sin(i*1.7),1.12+i*0.06,-0.16+0.015*i),0.04-i*0.007,0.035-i*0.005,0.04-i*0.007,0x7dffb0,8);
  });
  b.box(v(0.218,1.084,-0.16),0.092,0.013,0.092,walnut);
}

let house;
export function cottage() {
  if (!house) {
    const b = new Batch();
    b.box(v(0,0.275,0),0.72,0.55,0.72,plaster);
    b.box(v(0,0.026,0),0.786,0.052,0.786,0x9e8261);
    for (let i=0;i<4;i++) facade(b,i);
    roof(b);
    // Above the eaves the roof stretches into a crooked witch's hat.
    b.bend(0.56,{stretch:1.55,twist:0.55,lean:0.42,yaw:0.4});
    house = addInk(b.mesh());
  }
  return house.clone();
}

// The mill sits outside the plot. Its bearings, braces and spillway are
// static. The rims, spokes and individual wooden scoops turn as one mesh.
export function millFrame(b, p, buried) {
  const at = (x,y,z) => p.clone().add(v(x,y,z));
  for (const s of [-1,1]) {
    b.box(at(-0.19,0,0.214*s),0.516,0.083,0.063,walnut);
    b.tube([at(-0.41,-0.32,0.214*s),at(0,0,0.214*s)],0.031,honey,5);
    b.oval(at(0,0,0.249*s),0.043,0.043,0.023,gold);
    b.box(at(-0.185,0.422,0.18*s),0.51,0.13,0.056,honey);
    b.box(at(-0.185,0.487,0.18*s),0.516,0.019,0.063,0xf3c481);
  }
  b.box(at(-0.185,0.37,0),0.51,0.051,0.37,walnut);
  if (buried) {
    b.box(at(-0.28,0.445,0),0.19,0.232,0.45,walnut);
    b.box(at(-0.174,0.445,0),0.03,0.137,0.283,0x264850);
  }
}

export function millWheel() {
  const b = new Batch();
  const at = (r,a,z) => v(Math.cos(a)*r,Math.sin(a)*r,z);
  b.tube([v(0,0,-0.238),v(0,0,0.238)],0.061,walnut,12);
  for (const s of [-1,1]) {
    const z = s*0.14;
    for (const [r,depth,c] of [[0.286,0.032,oak],[0.317,0.014,honey],[0.27,0.013,0xf4b153]]) {
      b.tube(Array.from({length:49},(_,i)=>at(r,i*tau/48,z)),depth,c,6);
    }
    for (let i=0;i<10;i++) {
      const a = i*tau/10;
      b.tube([at(0.04,a,z),at(0.292,a,z)],0.024,honey,5);
      b.oval(at(0.286,a,z+0.032*s),0.018,0.018,0.016,gold,6);
    }
  }
  for (let i=0;i<16;i++) {
    const a = i*tau/16;
    const lip = (u,t) => at(0.283+0.093*u,a-0.113*u,0.31*(t-0.5));
    b.grid(1,1,lip,i%2 ? honey : 0xa3512f);
    b.tube([lip(1,0),lip(1,1)],0.013,0xf8c87d,5);
  }
  const wheel = b.mesh();
  wheel.castShadow = false;
  return wheel;
}
