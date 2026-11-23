import * as T from '../vendor/three/three.module.min.js';
import {vec,tau} from './atelier.mjs';

export function dragon(a){
  const steel=0x729aa8,azure=0x486c85,moon=0xd2dddd, ivory=0xf1ebd9,edge=0x455969;
  const path=new T.CatmullRomCurve3([
    [-5.9,25.4,-9.2],[-8.5,26.6,-14.7],[-13.1,28.0,-20.0],[-12.9,28.6,-25.2],[-4.4,26.5,-28.6],
    [6,24.3,-27.5],[18.5,23.8,-23.1],[27.8,25.8,-23.7],[31.0,27.5,-30.4],[26.2,29.3,-37.3],
    [14,31,-39.6],[10.2,33.5,-43.6],[15,36.4,-47],[21.7,37.2,-47.7]
  ].map(p=>vec(...p)));
  const n=120, frames=path.computeFrenetFrames(n,false);
  function frame(t){
    const u=t*n,i=Math.min(n-1,Math.floor(u));
    const B=frames.binormals[i].clone().lerp(frames.binormals[i+1],u-i).normalize(), tangent=path.getTangentAt(t);
    // Keep scales, belly plates and spines continuously upright through each bend.
    const right=vec(0,1,0).cross(tangent);
    if(right.lengthSq()<.001)right.copy(B);right.normalize();
    return {p:path.getPointAt(t),up:tangent.clone().cross(right).normalize(),right,tangent};
  }
  const radius=t=>1.14*Math.pow(1-t,.61)*(.94+.16*Math.sin(t*Math.PI));
  function body(t,phi){
    const f=frame(t),r=radius(t);
    return f.p.addScaledVector(f.right,Math.sin(phi)*r).addScaledVector(f.up,Math.cos(phi)*r*.86);
  }
  const g=a.grid(22,n,(u,v)=>body(v,u*tau));
  const uv=g.attributes.uv,cols=[];
  for(let i=0;i<uv.count;i++){
    const belly=T.MathUtils.smoothstep(-Math.cos(uv.getX(i)*tau),.18,.89);
    const c=new T.Color(azure).lerp(new T.Color(moon),belly);
    cols.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));a.surface('龙身',g,azure);
  // Individual overlapping lanceolate scales follow the tangent around each body ring.
  for(let i=1;i<137;i++){
    const t=i/139,r=radius(t),f=frame(t);
    for(let j=0;j<9;j++){
      const phi=(j+(i%2)*.48)*tau/9;
      const normal=f.right.clone().multiplyScalar(Math.sin(phi)).addScaledVector(f.up,Math.cos(phi)).normalize();
      const across=normal.clone().cross(f.tangent).normalize();
      const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,normal,f.tangent));
      a.part('scale',body(t,phi),vec(r*.53,r*.22,.76*(.56+r*.58)),j===4||j===5?0xc9cec2:(i+j)%4===0?0xc1dbdc:0x86afbb,q);
    }
    if(i%2===0&&t<.96){
      const p=body(t,0),q=p.clone().addScaledVector(f.up,r*.85).addScaledVector(f.tangent,r*.64);
      a.rod(p,q,r*.19,moon,'tip');
      if(i%4===0)for(const sign of [-1,1]){
        const side=body(t,sign*.78);
        a.rod(side,side.clone().addScaledVector(f.up,r*.44).addScaledVector(f.right,sign*r*.3).addScaledVector(f.tangent,r*.72),r*.12,ivory,'tip');
      }
    }
  }
  // Head in a local frame; the muzzle pitches down toward the entrance court.
  const origin=vec(-5.9,25.5,-8.4);
  const head=new T.Quaternion().setFromEuler(new T.Euler(.40,.25,-.08,'YXZ'));
  function H(x,y,z){return vec(x,y,z).applyQuaternion(head).add(origin);}
  function orb(p,size,col,rot=[0,0,0],shape='orb'){
    a.part(shape,H(...p),vec(...size),col,head.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(...rot))));
  }
  function spike(p,q,r,col){a.rod(H(...p),H(...q),r,col,'tip');}
  function taperPath(points,radii,col){
    for(let i=0;i<points.length-1;i++){
      a.rod(H(...points[i]),H(...points[i+1]),radii[i],col,i===points.length-2?'tip':'taper');
      if(i>0)orb(points[i],[radii[i],radii[i],radii[i]],col);
    }
  }
  orb([0,.05,.05],[1.33,1.03,1.57],steel);
  // Shingle the skull along its ellipsoid, blending the neck armour into the face.
  for(let row=0;row<10;row++){
    const z=-1.06+row*.22,section=Math.sqrt(1-((z-.05)/1.57)**2);
    for(let col=-4;col<=4;col++){
      const angle=(col+(row%2)*.25)*.28;
      const x=1.33*section*Math.sin(angle),y=.05+1.03*section*Math.cos(angle);
      orb([x,y,z],[.20+.06*section,.085,.28],(row+col)%3?0x92b3bc:0xbcd0cd,[.05,0,-angle],'scale');
    }
  }
  orb([0,-.06,1.19],[.78,.61,1.33],0xb2c6c7);
  orb([0,-.59,1.77],[.73,.24,1.13],0xd5d4be);
  orb([0,-.36,2.20],[.76,.15,.70],0x453b42);
  orb([0,-.14,2.13],[.82,.33,.85],0xbac6ba);
  for(const s of [-1,1]){
    orb([s*.53,.12,2.51],[.33,.23,.39],0xb0b9ad);
    orb([s*.55,.28,2.65],[.13,.065,.14],edge);
    orb([s*.90,.23,.94],[.31,.175,.37],edge);
    orb([s*1.03,.25,1.08],[.196,.122,.22],0xbd984f);
    orb([s*1.13,.265,1.20],[.040,.090,.058],0x172b30);
    orb([s*1.12,.31,1.24],[.026,.022,.024],0xf9edd2);
    a.curve([[s*.46,.42,1.57],[s*.74,.49,1.30],[s*1.05,.43,.91],[s*1.18,.56,.53],[s*1.17,.62,.26]].map(p=>H(...p)),.105,moon);
    a.curve([[s*.68,.18,1.42],[s*.96,.12,1.28],[s*1.15,.16,.99],[s*1.23,.26,.76]].map(p=>H(...p)),.045,steel);
    for(let j=0;j<4;j++){
      const spread=.13*j;
      a.curve([[s*(.09+spread),.67-spread*.35,1.16],[s*(.12+spread),.53-spread*.39,1.60],[s*(.18+spread),.39-spread*.30,1.94],[s*(.27+spread*.81),.22,2.26]].map(p=>H(...p)),j===0?.038:.022,0xd2d9ca);
    }
    orb([s*1.02,-.28,.40],[.42,.47,.81],steel);
    // Long cheek vanes flare away from the jaw; each has a raised central rib.
    for(let j=0;j<12;j++){
      const q=j/11, span=1.30+.34*Math.sin(q*Math.PI), height=.58-q*1.28;
      const pt=(u,v)=>{
        const flap=(u-.5)*.38*Math.pow(Math.sin(v*Math.PI),.73);
        return H(s*(.83+v*span+.09*Math.sin(v*Math.PI)),
          height+v*(.92-q*.98)+flap+.065*(1-Math.abs(2*u-1))*Math.sin(v*Math.PI),
          1.1-q*.63-v*(1.91+q*.76)+flap*.40);
      };
      a.surface('银龙飞鬃',a.grid(4,8,pt),j%3?0xbdd2cf:0x789ba6);
      a.curve([.04,.34,.69,.93].map(t=>pt(.48,t)),.019,ivory,10);
    }
    for(let j=0;j<4;j++){
      const z=.47+j*.15;
      spike([s*(.79+j*.10),.21-j*.12,z],[s*(1.83+j*.12),.66-j*.23,-.98-j*.22],.30-j*.018,j%2?moon:0x8aabb7);
    }
    for(let j=0;j<4;j++)spike([s*.64,-.29,1.55+j*.28],[s*.64,-.57-(j%2)*.09,1.59+j*.28],.074,ivory);
    taperPath([[s*.73,.74,-.31],[s*1.12,1.86,-.9],[s*1.49,2.79,-1.57],[s*1.91,3.46,-2.31],[s*2.04,4.08,-2.70]],[.30,.23,.15,.10],ivory);
    taperPath([[s*1.15,1.92,-.92],[s*1.62,2.36,-.56],[s*1.83,2.99,-.52]],[.15,.09],ivory);
    taperPath([[s*1.48,2.76,-1.55],[s*1.29,3.39,-1.81],[s*1.32,3.95,-1.91]],[.12,.075],ivory);
    taperPath([[s*1.87,3.43,-2.29],[s*2.32,3.65,-2.22],[s*2.49,3.94,-2.24]],[.089,.047],ivory);
    for(let j=0;j<6;j++){
      const u=j/6;orb([s*(.74+.32*u),.81+.91*u,-.35-.51*u],[.31-.06*u,.052,.28-.07*u],j%2?0xaaa58c:0xbcb9a3,[.28,0,-s*.24]);
    }
    a.curve([[s*.67,-.02,2.40],[s*1.69,-.04,2.68],[s*2.32,-.21,2.14],[s*2.83,-.19,1.26],[s*3.10,.23,.73]].map(p=>H(...p)),.052,ivory,28);
    for(let j=0;j<5;j++){
      const x=s*(.26+j*.16);
      taperPath([[x,-.59,.8],[x*1.4,-1.01-j*.045,.23],[x*1.61,-1.63,-.58+j*.10]],[.11,.057],moon);
    }
  }
  for(let i=0;i<5;i++)spike([0,.84,.52-i*.39],[0,1.37+i*.07,-.20-i*.46],.22,0xc6d8da);
  for(const t of [.11,.53]) for(const s of [-1,1]){
    const f=frame(t),start=body(t,s*1.62),r=radius(t);
    const elbow=start.clone().addScaledVector(f.right,s*r*1.02).addScaledVector(f.up,-r*1.3);
    const wrist=elbow.clone().addScaledVector(f.tangent,-r*1.02).addScaledVector(f.up,-r*.40);
    a.rod(start,elbow,r*.33,steel,'taper');a.rod(elbow,wrist,r*.23,steel,'taper');
    for(const j of [-1,0,1]){
      const joint=wrist.clone().addScaledVector(f.right,j*.33*r).addScaledVector(f.tangent,-.55*r);
      a.rod(wrist,joint,r*.10,moon,'taper');
      a.rod(joint,joint.clone().addScaledVector(f.up,-.34*r).addScaledVector(f.tangent,-.14*r),r*.085,ivory,'tip');
    }
  }
}
