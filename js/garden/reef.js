import { polar, tau, tint, v } from './geometry.js';

const turn = 2.39996;
const base = v(0,0,0);
const tip = (p,y) => p.clone().add(v(0,y,0));

// Split in a single plane for a sea fan and in space for staghorn coral.
function branching(b) {
  const fan = b.id==='seafan';
  const branch = (p,a,depth,r) => {
    const h = (depth+2)*0.029;
    const q = p.clone().add(v(Math.sin(a)*h,Math.cos(a)*h+0.042,(b.rand()-0.5)*(fan?0.044:0.224)));
    const bend = p.clone().lerp(q,0.47).add(v((b.rand()-0.5)*0.071,0,0.024));
    const c = fan?0xe04790:0xf26936;
    b.tube([p,bend,q],t=>r*(1-t*0.28),(t)=>tint(c,0.79+t*0.34),6);
    if (depth===0) {
      b.with({glow:b.stage>=3?0.85:0.3},()=>b.oval(q,r,r*1.56,r,b.stage>=3?0xb8fff4:0xffb9e8,6));
      return;
    }
    for (const s of [-1,1]) branch(q,a*0.61+s*(b.rand()*0.46+0.28),depth-1,r*0.771);
  };
  for (let i=-1;i<=1;i++) branch(base,i*0.79,fan?5:4,fan?0.023:0.036);
}

function shell(b) {
  const coral = b.id==='braincoral';
  if (coral) {
    b.grid(80,48,(u,t)=>{
      const a = u*tau, h = t*tau/4;
      const meander = Math.cos(a*14+2.55*Math.sin(14*h+Math.cos(a*5)));
      const r = 0.381+0.029*meander;
      return polar(r*Math.cos(h),a,r*Math.sin(h));
    },(u,t,p)=>tint(0xffba46,0.242+12*(p.length()-0.35)));
    return;
  }
  for (const s of [-1,1]) {
    b.grid(72,12,(u,t)=>{
      const a = (u-0.5)*Math.PI;
      const flute = 0.046*Math.cos(42*u);
      return v(t*(0.45+flute)*Math.sin(a),t*(0.252+flute+Math.cos(a)*0.12),s*t*(0.227+flute)*Math.cos(a));
    },(u,t)=>tint(t>0.81?0xfaf8dd:0x609dc6,0.84+0.24*Math.cos(42*u)));
  }
  b.with({glow:0.3},()=>b.oval(v(0,0.25,0),0.327,0.055,0.134,0x823edc,18));
  if (b.stage===4) b.with({glow:0.75},()=>{
    b.oval(v(0,0.416,0),0.138,0.138,0.138,0xffe4fb,18);
    b.oval(v(0.066,0.504,0.079),0.028,0.028,0.028,0xffffff,8);
  });
}

function tubeCluster(b) {
  const sponge = b.id==='sponge';
  for (let i=0;i<7;i++) {
    const a = i*turn;
    const end = polar(i?0.29:0,a,i?0.221+0.477*b.rand():0.81);
    const mid = end.clone().multiplyScalar(0.53).add(polar(0.057,a));
    const r = sponge?0.081:0.049;
    b.tube([polar(i?0.19:0,a),mid,end],(t,u)=>r*(1+0.077*Math.cos(6*u+t*4)),
      (t)=>tint(sponge?0xff9714:0xffe5be,0.82+0.43*t),14);
    b.oval(tip(end,-0.012),r,0.01,r,sponge?0xbd3a12:0xae5a41,12);
    b.with({glow:0.35},()=>b.tube(Array.from({length:17},(_,k)=>polar(r,k*tau/16).add(end)),0.012,sponge?0xffda56:0xffebd9,5));
    if (b.stage>=3) b.with({glow:0.5},()=>{
      for (let j=0;j<15;j++) b.blade(end,j*turn,b.rand()*0.082,0.019,0.122+b.rand()*0.133,j%2?0xef1949:0xff7873);
    });
  }
}

export function marine(b) {
  const {id,rand,stage} = b;
  if (id==='seafan'||id==='staghorn') return branching(b);
  if (id==='braincoral'||id==='clam') return shell(b);
  if (id==='sponge'||id==='tubeworm') return tubeCluster(b);
  if (id==='tablecoral') {
    for (let i=0;i<6;i++) {
      const p = polar(i?0.483:0,i*turn,i?0.19+0.062*i:0.732);
      b.twig([base,p],0.107,0x956474);
      b.grid(32,7,(u,t)=>polar(t*(0.39+0.057*Math.cos(u*31)),u*tau,0.077*Math.sin(t*4)+0.048*Math.cos(53*u)*t).add(p),
        (u,t)=>tint(t>0.85?0xc7ffa6:0x2f8f9a,0.81+t*0.38));
      if (stage>=3) b.with({glow:0.7},()=>{
        for (let j=0;j<15;j++) b.oval(polar(0.305*rand(),j*turn,0.076).add(p),0.027,0.045,0.027,0xffd375,6);
      });
    }
    return;
  }
  if (id==='kelp'||id==='seagrass') {
    const kelp = id==='kelp';
    for (let i=0;i<(kelp?9:39);i++) {
      const a = turn*i;
      const h = (0.35+rand()*0.67)*(kelp?1.16:0.51);
      const p = polar(rand()*0.27,a);
      const edge = (u,t) => polar(t*0.102+Math.sin(8*t+i)*0.06,a,t*h).add(p)
        .add(polar((u-0.5)*(kelp?0.129:0.035)*(1-t**4),a+tau/4+t*1.92));
      b.grid(3,14,edge,(u,t)=>tint(kelp?0x90af28:0x29c582,0.54+0.7*t+0.18*u));
      if (kelp) b.with({glow:0.4},()=>{ for (let j=1;j<7;j++) b.oval(edge(j%2,j/8),0.022,0.034,0.021,0xdca326,6); });
    }
    return;
  }
  const lily = id==='crinoid';
  const p = v(0,lily?0.488:0.162,0);
  b.tube([base,p],lily?0.039:0.192,lily?0x16c7d4:0xb94996,12);
  for (let i=0;i<(lily?13:50);i++) {
    const a = i*turn;
    const radius = lily?0.404:rand()*0.322;
    const h = 0.229+rand()*0.167;
    const path = Array.from({length:10},(_,j)=>{
      const t = j/9;
      return polar(radius*t+0.054*Math.sin(t*6),a+t*0.409,h*t).add(p);
    });
    b.with({glow:lily?0.45:0},()=>{
      b.tube(path,t=>(lily?0.019:0.029)*(1-0.54*t),lily?0x63ffff:i%2?0xc04a9a:0xff6a7a,6);
      if (lily) path.forEach(q=>b.blade(q,a+1.3,0.083,0.023,0.045,0x1cd5f9,0.22,2));
    });
    if (stage>=3) b.with({glow:0.9},()=>b.oval(path.at(-1),0.032,0.036,0.032,lily?0xf9ffba:0x9ffff0,6));
  }
  if (lily) return;
  // The man-eating anemone hides a toothed mouth among its tentacles.
  const top = p.clone().add(v(0,0.012,0));
  b.oval(top,0.15,0.03,0.15,0x5a1a4a,16);
  b.oval(top.clone().add(v(0,0.012,0)),0.075,0.018,0.075,0x12060e,12);
  b.with({glow:0.25},()=>b.tube(Array.from({length:21},(_,k)=>polar(0.09,k*tau/20).add(top)),0.022,0xff4f7a,8));
  for (let k=0;k<14;k++) {
    const a = k*tau/14;
    const base = polar(0.088,a,0.018).add(top);
    b.tube([base,polar(0.05,a,0.075).add(top)],t=>0.013*(1-t),0xfff4dc,5);
  }
}
