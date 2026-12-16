import { Batch, polar, rng, tau, tint, v } from './geometry.js';
import { tiledRoof } from './architecture.js';

const turn = 2.39996;
const oak=0x7a5236, dark=0x3a2a20, spruce=0x2a6a5e, teal=0x2a8a86, brass=0xe0a53a, ivory=0xf2ecd4;
const lamplight=0xffb04a;
const ring = (b,p,r,w,c,n=32) => b.tube(Array.from({length:n+1},(_,i)=>polar(r,tau*i/n).add(p)),w,c,6);

// Build a single static shell from the older rounded forms and their
// detailing. Leave moving parts, glass and emissive lights separate.
function joinStatic(group,b) {
  group.updateMatrixWorld(true);
  const vec = v(0,0,0);
  const parts = [];
  function collect(node) {
    if (Object.keys(node.userData).length) return;
    const m = node.material;
    if (node.isMesh && !m.transparent && !m.map && !m.emissive?.getHex() && !m.vertexColors) parts.push(node);
    else node.children.forEach(collect);
  }
  collect(group);
  for (const part of parts) {
    const geo = part.geometry, start = b.positions.length/3;
    for (let i=0;i<geo.attributes.position.count;i++) {
      b.vertex(vec.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(part.matrixWorld),part.material.color);
    }
    const n = geo.index?.count ?? geo.attributes.position.count;
    for (let i=0;i<n;i++) b.indices.push(start+(geo.index ? geo.index.getX(i) : i));
    b.spread(start);
    part.removeFromParent();
  }
}

function pediment(b,id) {
  const tower = id==='clocktower', house = id==='house2', tea = id==='teahouse';
  const [w,h,rise,clay,edge] = {
    clocktower:[0.3,1.4,0.456,0x2a6a62,0x4fa08a],windmill:[0.3,1.15,0.424,0x8a4a36,0xc0744a],
    house2:[0.82,1.3,0.589,0x2a5e6e,0x5a9eaa],teahouse:[0.78,0.56,0.427,0x2a4038,0x4a6e5e],
  }[id];
  tiledRoof(b,w+0.103,h,rise,clay,edge);
  const c = house?0x34605e:tea?dark:oak;
  for (let j=0;j<4;j++) {
    const a = j*tau/4;
    const at = (x,y,z=0) => polar(w+z,a,y).add(polar(x,a+tau/4));
    const bar = (x,y,z,s,t,d,color) => b.box(at(x,y,z),s,t,d,color,a);
    bar(w-0.021,h/2,-0.02,0.058,h,0.055,c);
    for (const y of [0.063,h-0.036,h*0.56]) bar(0,y,0,2*w+0.026,0.043,0.042,c);
    const count = Math.round(w*14);
    for (let k=-count;k<=count;k+=2) bar(w*k/(count+1),h-0.049,0.063,0.034,0.056,0.113,0xbc8149);
    if (tower) {
      const dial = (r,t)=>at(Math.sin(t)*r,1.15+r*Math.cos(t),0.037);
      b.tube(Array.from({length:37},(_,i)=>dial(0.183,i*tau/36)),0.019,brass);
      b.with({glow:0.6},()=>b.oval(at(0,1.15,0.03),0.17,0.17,0.012,0xd8ffe8,20));
      for (let i=0;i<12;i++) b.tube([dial(0.123,i*tau/12),dial(0.155,i*tau/12)],0.008,dark,5);
      b.oval(at(0,1.15,0.044),0.021,0.021,0.021,brass);
    }
    if (house || tea) {
      if (j===2) continue;
      for (const side of [-1,1]) {
        for (const y of (tea?[0.319]:[j?0.4:0.38,1.02])) {
          const x = side*(j&&!tea?0.35:0.45);
          if (tea) {
            b.with({glow:0.85},()=>bar(x,y,0.016,0.43,0.27,0.036,lamplight));
            for (let k=-3;k<=3;k++) bar(x+k*0.061,y,0.039,0.014,0.28,0.016,dark);
          } else {
            for (const s of [-1,1]) bar(x+s*0.144,y,0.025,0.046,0.23,0.042,spruce);
            bar(x,y,0.034,0.018,0.214,0.018,c);
          }
          bar(x,y,0.04,tea?0.432:0.232,0.016,0.017,c);
          bar(x,y-0.126,0.041,0.329,0.047,0.1,oak);
          for (let k=-3;k<=3;k++) {
            const q = at(x+k*0.041,y-0.091,0.076);
            b.oval(q,0.041,0.038,0.047,0x529834,7);
            b.with({glow:0.5},()=>b.oval(q.add(v(0,0.042,0)),0.024,0.024,0.024,k%2?0xd85aff:0x8affd8,6));
          }
        }
      }
    } else {
      for (let k=-1;k<=1;k++) {
        bar(k*0.107,0.568,0.009,0.082,0.183,0.031,dark);
        b.with({glow:0.85},()=>bar(k*0.107,0.568,0.024,0.056,0.146,0.018,lamplight));
      }
    }
  }
  if (tower) b.oval(v(0,1.932,0),0.048,0.065,0.048,brass);
  if (tea) {
    for (let i=-3;i<=3;i++) b.box(v(i*0.052,0.26,0.829),0.049,0.254,0.018,i%2?0x236961:0x2f7965);
    b.with({glow:0.9},()=>b.oval(v(-0.712,0.406,0.849),0.07,0.089,0.07,0x8affd0));
  }
}

// A rotating sail with canvas panels, stitched bands and timber spars.
export function sails() {
  const b = new Batch();
  for (let i=0;i<4;i++) {
    const a = i*tau/4+0.52;
    const at = (x,y,z=0)=>v(Math.cos(a)*x-Math.sin(a)*y,Math.sin(a)*x+Math.cos(a)*y,z);
    b.grid(6,8,(u,t)=>at(0.136*u,0.166+t*0.352,0.036*Math.sin(Math.PI*u)),(u,t)=>t>0.84?0x3f7a4a:(u+t*3)%0.7<0.08?0xa09a80:0xf0ead4);
    for (let j=0;j<6;j++) b.tube([at(0,0.166+j*0.071,0.012),at(0.14,0.166+j*0.071,0.012)],0.009,oak,5);
    b.tube([at(0,0),at(0,0.539)],0.022,dark);
    b.tube([at(0.136,0.154),at(0.136,0.528)],0.012,oak);
  }
  b.oval(v(0,0,0),0.076,0.076,0.057,brass);
  b.oval(v(0,0,0.052),0.033,0.033,0.019,dark);
  const mesh = b.mesh();
  mesh.position.set(0,1.12,0.47);
  mesh.userData.spin = 0.88;
  return mesh;
}

function bridge(b,rope) {
  const height = x => rope ? 0.056+x*x*0.35 : 0.145-x*x*0.411;
  for (let i=-5;i<=5;i++) {
    const x = i*0.09;
    b.box(v(x,height(x),0),0.086,0.039,0.656,i%2?0xcf8850:0xb36b3a);
    for (const z of [-0.228,0.228]) b.oval(v(x,height(x)+0.019,z),0.01,0.005,0.01,dark,6);
  }
  for (const s of [-1,1]) {
    const z = s*0.315;
    for (const y of [-0.031,0.148,0.261]) {
      b.tube(Array.from({length:21},(_,i)=>{
        const x = (i-10)*0.047;
        return v(x,height(x)+y,z);
      }),y<0?0.036:rope?0.011:0.021,rope?0xd8b47b:oak);
    }
    for (let i=-2;i<=2;i++) {
      const x = i*0.229;
      if (rope&&Math.abs(i)<2) {
        b.tube([v(x,height(x),z),v(x,height(x)+0.26,z)],0.011,0xd0a168,5);
      } else {
        b.box(v(x,height(x)+0.119,z),0.053,0.368,0.055,dark);
        b.box(v(x,height(x)+0.292,z),0.069,0.027,0.068,brass);
      }
    }
  }
}

function utilities(b,id) {
  if (id==='greenhouse') {
    for (let i=-3;i<=3;i++) {
      const arch = Array.from({length:25},(_,k)=>v(0.807*Math.cos(k*Math.PI/24),0.59+0.487*Math.sin(k*Math.PI/24),i*0.267));
      b.tube(arch,0.018,teal);
      for (const s of [-1,1]) b.box(v(0.799*s,0.35,i*0.267),0.031,0.55,0.037,spruce);
    }
    for (const s of [-1,1]) {
      b.box(v(s*0.142,0.413,0.811),0.028,0.806,0.053,spruce);
      b.box(v(s*0.802,0.596,0),0.045,0.056,1.647,teal);
    }
    b.box(v(0,0.823,0.811),0.319,0.049,0.053,teal);
    b.box(v(0,1.077,0),0.063,0.036,1.65,brass);
    for (let i=0;i<21;i++) {
      const q = v((i%7-3)*0.197,0.181,0.45-0.45*Math.floor(i/7));
      b.oval(q,0.103,0.117,0.122,0x2f4a3a,7);
      b.with({glow:0.6},()=>b.oval(q.add(v(0,0.11,0)),0.061,0.071,0.061,i%3?0xd85aff:0x8affd8,7));
    }
  } else if (id==='beehive') {
    tiledRoof(b,0.309,0.721,0.163,0x318595,0x75bdb1);
    for (let i=0;i<3;i++) {
      b.box(v(0,0.259+i*0.141,0),0.452,0.021,0.426,oak);
      b.box(v(0.212,0.301+i*0.141,0),0.023,0.033,0.167,dark);
    }
    for (let i=-2;i<=2;i++) b.oval(v(i*0.049,0.31,0.207),0.019,0.024,0.011,dark,6);
  } else if (id==='watertower') {
    for (let i=0;i<4;i++) {
      const at=(x,y)=>polar(0.251,i*tau/4,y).add(polar(x,(i+1)*tau/4));
      for (const s of [-1,1]) b.tube([at(s*0.244,0.057),at(-s*0.244,0.523),at(s*0.244,1.036)],0.021,dark);
    }
    for (const h of [1.056,1.318,1.554]) ring(b,v(0,h,0),0.37,0.023,brass);
    for (let j=0;j<18;j++) {
      b.tube([polar(0.395,j*tau/18,1.552),v(0,1.86,0)],0.012,spruce);
      b.tube([polar(0.366,j*tau/18,1.07),polar(0.366,j*tau/18,1.55)],0.006,teal);
    }
    b.oval(v(0,1.87,0),0.039,0.068,0.039,brass);
  } else if (id==='well') {
    tiledRoof(b,0.377,0.89,0.271,0xeb5536,0xed8652);
    for (let k=0;k<3;k++) for (let i=0;i<14;i++) {
      const a = (i+(k%2)*0.5)*tau/14;
      b.box(polar(0.312,a,k*0.096+0.052),0.139,0.09,0.071,i%3?0xb9a588:0xe7c699,a);
    }
    b.tube([v(-0.39,0.62,0),v(0.39,0.62,0)],0.029,oak);
    b.tube([v(0,0.62,0),v(0,0.371,0)],0.008,dark);
    b.tube([v(0,0.286,0),v(0,0.426,0)],t=>0.081+t*0.017,oak,12);
    ring(b,v(0,0.422,0),0.098,0.009,brass);
  }
}

function street(b,id) {
  if (id==='bench') {
    for (let i=-2;i<=2;i++) b.box(v(0,0.237,i*0.045),0.654,0.021,0.041,i%2?oak:0xc57c40);
    for (let i=0;i<3;i++) b.box(v(0,0.298+i*0.061,-0.07),0.654,0.054,0.018,i%2?oak:0xc57c40);
    for (const s of [-1,1]) {
      b.tube([v(0.277*s,0.221,0.091),v(0.277*s,0.339,0.085),v(0.277*s,0.348,-0.073)],0.013,0x364b50);
      for (let k=0;k<3;k++) b.oval(v(0.277*s,0.298+k*0.061,-0.061),0.009,0.009,0.008,brass,6);
    }
  } else if (id==='mailbox') {
    b.box(v(0,0.394,0.133),0.116,0.064,0.012,ivory);
    b.box(v(0,0.414,0.141),0.088,0.014,0.008,dark);
    b.box(v(0.106,0.531,0.009),0.024,0.064,0.122,0xda3424);
    for (const s of [-1,1]) b.box(v(s*0.092,0.396,0),0.011,0.08,0.176,0xe33619);
  } else if (id==='lamp'||id==='torch'||id==='pearllamp') {
    const h = {lamp:0.676,torch:0.571,pearllamp:0.508}[id];
    for (const y of [0.08,h-0.148,h-0.079]) ring(b,v(0,y,0),id==='pearllamp'?0.069:0.045,0.014,brass,12);
    for (let i=0;i<6;i++) b.tube([polar(0.049,i*tau/6,h-0.112),polar(0.099,i*tau/6,h+0.065)],0.009,id==='lamp'?dark:brass);
    if (id==='lamp') b.oval(v(0,0.824,0),0.024,0.054,0.024,brass);
  } else if (id==='fountain') {
    for (const [y,r] of [[0.22,0.766],[0.69,0.32],[0.5,0.129]]) ring(b,v(0,y,0),r,0.025,brass);
    for (let i=0;i<18;i++) {
      const a = i*tau/18;
      b.box(polar(0.811,a,0.117),0.202,0.12,0.071,i%2?spruce:teal,a);
      b.oval(polar(0.852,a,0.117),0.025,0.043,0.025,ivory,7);
      if (i%3===0) b.tube(Array.from({length:11},(_,k)=>polar(0.305+k*0.033,a,0.687+0.037*k-0.0083*k*k)),0.013,0x96e8fc);
    }
  }
}

function ruins(b,id) {
  const jade = 0x229186;
  if (id==='maizehut') {
    for (let j=0;j<4;j++) {
      const a = j*tau/4;
      for (let k=-13;k<=13;k++) {
        const p = polar(0.437,a,0.452+0.016*Math.cos(k*2)).add(polar(k*0.033,a+tau/4));
        b.tube([p,v(0,1.082,0)],t=>0.022*(1-t),tint(0xc58232,1+0.33*Math.sin(2*k)),5);
      }
      b.box(polar(0.345,a,0.393),0.7,0.045,0.045,jade,a);
      for (let i=-1;i<=1;i++) b.box(polar(0.349,a,0.24+i*0.047).add(polar(0.213,a+tau/4)),0.134,0.034,0.027,dark,a);
    }
  } else if (id==='pyramid') {
    for (const [w,h] of [[1.7,0.42],[1.36,0.78],[1.02,1.12],[0.7,1.42]]) {
      b.box(v(0,h-0.037,0),w+0.04,0.057,w+0.04,0x937342);
      for (let j=0;j<4;j++) for (let k=-2;k<=2;k++) {
        const a = j*tau/4;
        b.box(polar(w/2,a,h-0.119).add(polar(k*w*0.173,a+tau/4)),w*0.084,0.075,0.053,k%2?0xb66b2b:jade,a);
      }
    }
    for (let j=0;j<19;j++) b.box(v(0,0.054+j*0.075,0.964-j*0.034),0.31,0.076,0.108,0xe7d8ae);
  } else if (id==='observatory') {
    for (const y of [0.308,0.724,0.889]) ring(b,v(0,y,0),0.318,0.024,jade);
    for (let k=0;k<12;k++) b.box(polar(0.31,k*tau/12,0.807),0.076,0.069,0.031,oak,k*tau/12);
  } else if (id==='chacaltar'||id==='stele') {
    const z = id==='stele'?0.094:0.214;
    for (let j=0;j<8;j++) b.box(v((j%2?1:-1)*0.137,0.17+Math.floor(j/2)*0.096,z),0.036,0.058,0.019,j>3?jade:brass);
    if (id==='stele') b.box(v(0,0.781,0),0.362,0.052,0.182,jade);
  } else if (id==='columns'||id==='atlantistemple') {
    const cols = id==='columns' ? [[v(-0.22,0.07,-0.18),1.35],[v(0.22,0.07,-0.2),0.95]] :
      Array.from({length:8},(_,k)=>[polar(0.82,k*tau/8+tau/16,0.14),1]);
    for (const [p,h] of cols) {
      for (const y of [0.063,h-0.071]) ring(b,p.clone().add(v(0,y,0)),0.081,0.013,brass,16);
      for (let k=0;k<8;k++) {
        const q = polar(0.075,k*tau/8,0.07).add(p);
        b.tube([q,q.clone().add(v(0,h-0.146,0))],0.01,0x96bed5,5);
      }
    }
    if (id==='atlantistemple') {
      for (const s of [-1,1]) {
        b.grid(15,14,(u,t)=>v(s*0.96*t,1.807-0.517*t,1.91*(u-0.5)),(u,t)=>tint(teal,0.87+0.25*Math.cos(u*71+t)));
        b.tube([v(0,1.807,0.956),v(s*0.967,1.287,0.956)],0.032,brass);
      }
      b.tube([v(0,1.811,-0.961),v(0,1.811,0.961)],0.03,brass);
    }
  } else if (id==='shellhouse'||id==='dome') {
    const r = id==='dome'?0.852:0.343;
    ring(b,v(0,0.112,0),r,0.017,brass);
    for (let j=0;j<18;j++) b.oval(polar(r,j*tau/18,0.104),0.034,0.034,0.034,j%2?0x52d4bc:ivory,7);
    if (id==='dome') b.oval(v(0,0.951,0),0.074,0.085,0.074,brass);
  } else if (id==='treasure') {
    b.box(v(0,0.141,0.158),0.092,0.105,0.028,brass);
    b.oval(v(0,0.149,0.179),0.021,0.03,0.01,dark);
    for (const s of [-1,1]) for (let k=0;k<4;k++) b.oval(v(s*0.176,k*0.058+0.039,0.155),0.009,0.012,0.009,ivory,6);
  } else if (id==='poseidon') {
    b.tube([v(-0.094,0.747,0.039),v(-0.141,0.862,0),v(0.096,0.85,0.012),v(0.185,0.782,0)],0.053,0xafd2eb,8);
    ring(b,v(0,1.094,0),0.102,0.018,brass,14);
    for (const s of [-1,1]) b.oval(v(s*0.033,1.074,0.096),0.009,0.014,0.009,0x19476b,6);
  } else if (id==='anchor') {
    b.tube(Array.from({length:58},(_,i)=>polar(0.052,i*0.41,0.131+i*0.008)),0.012,brass,6);
  } else if (id==='vent') {
    for (let i=0;i<6;i++) b.tube([polar(0.209,i*turn),polar(0.295,i*turn,0.135),polar(0.305,i*turn,0.218)],0.039,0x765963,7);
  }
}

// A few low tufts, pebbles or sea fans, all within the object's own tile.
function ground(b,id,def) {
  const rand = rng(id), sea = def.realm==='sea', pond = def.pond;
  const n = pond ? 42 : def.size*7;
  for (let j=0;j<n;j++) {
    const a = j*2.39996;
    const p = pond ? polar(0.898,a,0.052) : v((j%2?1:-1)*(0.354+rand()*0.063)*def.size,0.012,(rand()-0.5)*def.size*0.777);
    b.oval(p,0.048,0.035,0.059,sea?0xd8b6b2:0x9d9451,6);
    for (let i=0;i<7;i++) {
      const t = i*2.4;
      const h = (sea?0.116:0.058)+rand()*0.128;
      const c = sea ? [0xe5668a,0xe88462,0x298787][j%3] : [0x3f7a3a,0x5a9a3a,0x88ae3a][i%3];
      const q = polar(0.084,t,h*0.57).add(p);
      b.weight = 0.3;
      const k = b.vertex(p,tint(c,0.41));
      b.vertex(polar(0.034,t+1.57).add(q),c);
      b.vertex(polar(0.107,t,h).add(p),tint(c,1.43));
      b.vertex(polar(-0.034,t+1.57).add(q),c);
      b.quad(k,k+1,k+2,k+3);
      b.spread(k);
      b.weight = 1;
    }
    if (j%3===0) b.with({glow:0.6},()=>b.oval(v(p.x,p.y+0.111,p.z),0.037,0.031,0.037,sea?(j%2?0x9ffff0:0xff9fd8):(j%2?0xb07aff:0x9ffff0),6));
  }
}

export function finishBuilding(group,def) {
  const {id} = def;
  if (id==='cottage') return;
  const batch = new Batch();
  joinStatic(group,batch);
  if (def.placeOn==='river') bridge(batch,id==='ropebridge');
  else {
    if (['clocktower','windmill','house2','teahouse'].includes(id)) pediment(batch,id);
    else if (def.realm==='forest'||def.realm==='sea') ruins(batch,id);
    else utilities(batch,id);
    street(batch,id);
    ground(batch,id,def);
  }
  // A light enchanted-forest grade per realm (teal under the sea), then
  // crooked fairy-tale tops. The tints keep luminance, so nothing darkens.
  batch.grade(def.realm==='sea'?0x90d0d8:def.realm==='forest'?0x98d4a0:0xa8d4b0,0.22,1);
  const top = CROOKED[id];
  if (top) batch.bend(top[0],{stretch:top[1],twist:top[2],lean:top[3],yaw:top[4]});
  group.add(batch.mesh());
}

// base height, stretch, twist, lean and lean direction above the walls
const CROOKED = {
  house2:[1.3,1.45,0.32,0.3,0.6], clocktower:[1.4,1.5,0.5,0.4,-0.5], windmill:[1.15,1.4,0.42,0.38,-2],
  teahouse:[0.56,1.2,0.1,0.12,1], beehive:[0.72,1.5,0.4,0.6,0.3], well:[0.89,1.45,0.3,0.5,1.2],
  maizehut:[0.5,1.35,0.5,0.35,0.8], shellhouse:[0.45,1.25,0.9,0.2,1.6], watertower:[1.55,1.4,0.3,0.5,-1],
};
