import * as T from '../vendor/three/three.module.min.js';
import {vec} from './atelier.mjs';

const timber=0x6c3931, lacquer=0x973f32, dark=0x382e32, beam=0x74433b;
const plaster=0xdacfc0, stone=0xb5bcc0, coping=0xd7d8d2, bronze=0xb59059;

export function architecture(a) {
  const tile=new T.MeshStandardMaterial({roughness:.55,metalness:.22});
  tile.onBeforeCompile = shader=>{
    shader.vertexShader='varying vec2 roofUv;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nroofUv=uv;');
    shader.fragmentShader='varying vec2 roofUv;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float seam=fract(roofUv.x); float cap=pow(.5+.5*cos(seam*6.2831853),3.);
      float overlap=smoothstep(.04,.18,fract(roofUv.y+floor(roofUv.x)*.17));
      float keep=1.-smoothstep(.18,.85,fwidth(roofUv.x));
      diffuseColor.rgb*=mix(.99,.80+.42*cap+.14*overlap,keep);
    `);
  };
  function roof(x,y,z,w,d,rise,pyramidal=false){
    const ridge=pyramidal?0:Math.max(.04,(w-d*.81)/2), hw=w/2,hd=d/2;
    const top=[[-ridge,0],[ridge,0],[ridge,0],[-ridge,0]];
    const edge=[[-hw,hd],[hw,hd],[hw,-hd],[-hw,-hd]];
    for(let s=0;s<4;s++){
      const j=(s+1)%4, p=edge[s],q=edge[j], u=top[s],v=top[j];
      const length=Math.hypot(q[0]-p[0],q[1]-p[1]);
      function pt(t,h){
        const k=Math.pow(Math.abs(t*2-1),4);
        const X=(u[0]+(v[0]-u[0])*t)*(1-h)+(p[0]+(q[0]-p[0])*t)*h;
        const Z=(u[1]+(v[1]-u[1])*t)*(1-h)+(p[1]+(q[1]-p[1])*t)*h;
        return vec(x+X,y+rise*Math.pow(1-h,1.52)+rise*.31*k*h*h,z+Z);
      }
      const g=a.grid(24,9,pt),uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*length/.21,uv.getY(i)*Math.hypot(rise,hd)/.42);
      a.surface('glazed-tile',g,0x4a6577,tile);
      const lip=Array.from({length:15},(_,i)=>pt(i/14,1));
      a.curve(lip,.066,0x93a3a5,16);
      a.curve(lip.map(p=>p.clone().add(vec(0,-.13,0))),.10,dark,16);
      const spine=Array.from({length:7},(_,i)=>pt(0,i/6).add(vec(0,.065,0)));
      a.curve(spine,.105,0x7e9196,12);
      const tip=lip[0],dir=vec(p[0],0,p[1]).normalize();
      a.curve([tip,tip.clone().addScaledVector(dir,.33).add(vec(0,.12,0)),
        tip.clone().addScaledVector(dir,.55).add(vec(0,.46,0))],.08,0x677577,8);
    }
    if(ridge>.1){
      a.rod(vec(x-ridge,y+rise+.09,z),vec(x+ridge,y+rise+.09,z),.135,0x71818a);
      for(const sign of [-1,1]) a.curve([vec(x+sign*(ridge-.2),y+rise+.1,z),
        vec(x+sign*(ridge+.18),y+rise+.22,z),vec(x+sign*(ridge+.30),y+rise+.51,z)],.087,bronze,8);
    }else a.rod(vec(x,y+rise,z),vec(x,y+rise+.87,z),.15,bronze,'tip');
  }
  function rail(x,z,x2,z2,y,bays,wood=false){
    const dx=x2-x,dz=z2-z, postColor=wood?beam:coping;
    for(let i=0;i<=bays;i++){
      const X=x+dx*i/bays,Z=z+dz*i/bays;
      a.block(X,y+.52,Z,.21,1.04,.21,postColor);
      a.part('orb',vec(X,y+1.1,Z),vec(.15,.15,.15),wood?bronze:stone);
    }
    for(const h of [.36,.80]) a.rod(vec(x,y+h,z),vec(x2,y+h,z2),wood?.063:.088,postColor);
  }
  function storey(x,y,z,w,d,h,bays,open){
    const bx=w*.42,bz=d*.38;
    if(!open) {
      a.block(x,y+h*.51,z,w*.82,h*.90,d*.75,plaster);
      for(let s=0;s<4;s++){
        const horizontal=s%2===0, sign=s===0||s===1?1:-1;
        const len=horizontal?2*bx:2*bz, n=horizontal?bays:Math.max(2,Math.round(bays*.6));
        const point=(u,hgt,offset=0)=>horizontal?vec(x+u,y+hgt,z+sign*(bz+offset)):vec(x+sign*(bx+offset),y+hgt,z+u);
        for(let i=0;i<n;i++){
          const center=(i+.5)*len/n-len/2, span=len/n*.70, H=h*.61;
          const p=point(center,h*.52,.045);
          a.block(p.x,p.y,p.z,horizontal?span:.12,H,horizontal?.12:span,dark);
          for(const f of [-.32,0,.32]){
            const q=point(center+span*f,h*.52,.12);
            a.block(q.x,q.y,q.z,horizontal?.065:.07,H,horizontal?.07:.065,beam);
          }
          for(const f of [.38,.58,.75]){
            const q=point(center,h*f,.13);
            a.block(q.x,q.y,q.z,horizontal?span:.07,.075,horizontal?.07:span,bronze);
          }
        }
      }
    }
    for(const sign of [-1,1]){
      for(let i=0;i<=bays;i++){
        const X=x-w*.48+i*w*.96/bays,Z=z+sign*d*.47;
        a.rod(vec(X,y,Z),vec(X,y+h,Z),.13,open?lacquer:timber);
        a.block(X,y+.09,Z,.36,.18,.36,stone);
        a.block(X,y+h-.22,Z,.40,.20,.50,beam);
        a.block(X,y+h-.065,Z,.68,.12,.73,bronze);
      }
      a.block(x,y+h*.90,z+sign*d*.47,w,.19,.23,beam);
      a.block(x+sign*w*.47,y+h*.90,z,.23,.19,d,beam);
    }
  }
  function hall(x,y,z,w,d,levels,options={}){
    const {open=false,pyramid=false}=options;
    a.block(x,y+.19,z,w+1,.38,d+1,coping);y+=.38;
    for(let i=0;i<levels;i++){
      const h=Math.min(3.15,Math.max(1.6,d*.38));
      storey(x,y,z,w,d,h,w>11?7:w>7?5:3,open);
      const rise=Math.min(3.6,Math.max(1.15,d*.32));
      roof(x,y+h,z,w+2,d+1.9,rise,pyramid);
      if(i+1<levels){
        y+=h+rise*.50;w*=.75;d*=.76;
        a.block(x,y-.07,z,w+.68,.23,d+.68,beam);
      }
    }
  }
  function stairs(x,zStart,zEnd,yStart,yEnd,w){
    const n=Math.max(2,Math.round(Math.abs(yEnd-yStart)/.25),Math.round(Math.abs(zStart-zEnd)/.70));
    const tread=(zEnd-zStart)/n;
    for(let i=0;i<n;i++){
      const h=yStart+(yEnd-yStart)*(i+1)/n, Z=zStart+tread*(i+.5);
      a.block(x,h-.24,Z,w,.49,Math.abs(tread)*1.015,i%4===0?0xa8b1b6:stone);
      if(i%4===0||i===n-1) for(const s of [-1,1]){
        a.block(x+s*(w*.5+.045),h+.46,Z,.36,.92,.42,coping);
        a.part('orb',vec(x+s*(w*.5+.045),h+.99,Z),vec(.23,.22,.23),stone);
      }
    }
    for(const s of [-1,1]){
      const X=x+s*(w*.5+.045);
      a.rod(vec(X,yStart+.67,zStart),vec(X,yEnd+.67,zEnd),.13,coping);
      a.rod(vec(X,yStart-.15,zStart),vec(X,yEnd-.15,zEnd),.35,stone);
    }
  }
  function bridge(x1,z1,x2,z2,y,w,arches=3){
    const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),ax=dx/len,az=dz/len;
    const point=(t,side,h)=>vec(x1+dx*t-az*side,h,z1+dz*t+ax*side);
    const angle=-Math.atan2(dz,dx);
    a.block((x1+x2)/2,y-.23,(z1+z2)/2,len,.46,w,stone,[0,angle,0]);
    for(const sign of [-1,1]){
      const p=point(0,sign*w/2,y),q=point(1,sign*w/2,y);
      rail(p.x,p.z,q.x,q.z,y,Math.ceil(len/1.55));
      const g=a.grid(arches*14,1,(u,v)=>{
        const phase=(u*arches)%1;
        return point(u,sign*w*.48,y-.33-(1-v)*(3.6-2.85*Math.pow(Math.sin(Math.PI*phase),.62)));
      }); a.surface('bridge-arcades',g,0x959fa1);
    }
    for(let i=0;i<=arches;i++){
      const p=point(i/arches,0,y-2.3);
      a.block(p.x,p.y,p.z,.83,4.2,w*.94,stone,[0,angle,0]);
    }
  }
  // The procession climbs from the approach bridge through two gates to the main terrace.
  hall(4,16,-9,13.8,9,3);
  for(const s of [-1,1]){
    hall(4+s*9.1,15.6,-8.4,4.4,4.2,1,{pyramid:true});
    hall(4+s*8.9,9.3,3.1,3.7,3.6,2,{pyramid:true});
    hall(4+s*5.1,5.9,12.6,3.0,3.0,1,{pyramid:true,open:true});
  }
  for(const [Y,Z,W,D] of [[15.65,-8.7,23.6,12],[9,3,19.7,7.6],[5.56,12.6,13,5.2]]){
    a.block(4,Y,Z,W,.68,D,stone);
    for(const s of [-1,1]){
      rail(4+s*W/2,Z-D/2,4+s*W/2,Z+D/2,Y+.34,Math.ceil(D/2));
      rail(4+s*W/2,Z+D/2,4+s*2.3,Z+D/2,Y+.34,Math.ceil(W/5));
    }
  }
  hall(4,9.36,3.1,6.0,3.0,1,{open:true});
  hall(4,5.92,12.4,5.2,3.1,1,{open:true});
  // Suspended ceremonial drum over the processional bridge.
  const drumY=7.30,drumZ=13.06;
  const barrel=new T.LatheGeometry([[-.44,.62],[-.39,.70],[-.19,.78],[.19,.78],[.39,.70],[.44,.62]].map(([h,r])=>new T.Vector2(r,h)),40);
  a.surface('drum',barrel.rotateX(Math.PI/2).translate(4,drumY,drumZ),0x833a27);
  for(const side of [-1,1]){
    const z=drumZ+side*.435;
    const skin=new T.CircleGeometry(.665,40).translate(4,drumY,z);
    a.surface('drum',skin,0xdac08e);
    for(const [r,wire] of [[.683,.042],[.51,.013],[.30,.012]]){
      a.surface('drum trim',new T.TorusGeometry(r,wire,6,48).translate(4,drumY,z+side*.012),bronze);
    }
    for(let i=0;i<24;i++){
      const ang=i*Math.PI/12;
      a.part('orb',vec(4+.62*Math.cos(ang),drumY+.62*Math.sin(ang),z+side*.018),vec(.027,.027,.018),bronze);
    }
    a.curve([vec(4+side*1.07,6.34,drumZ),vec(4+side*1.12,7.04,drumZ),vec(4+side*.89,7.68,drumZ),vec(4+side*.55,7.84,drumZ)],.073,bronze,12);
  }
  stairs(4,24,15.3,2.4,5.9,4.5);stairs(4,9.9,6.8,5.92,9.36,4.1);
  for(const side of [-1,1])stairs(4+side*3.55,4.75,-2.78,9.36,16,1.89);
  bridge(4,35.5,4,24,2.4,4.5,3);
  hall(-17,19.3,-8.4,6.4,5.2,3);
  hall(-27,9.4,1.2,8.6,5.4,2);
  bridge(-25,0,-16,-3,9.4,2.2,3);
  hall(-10,3.9,8.7,3.4,3.2,1,{pyramid:true,open:true});
  hall(22,8,-12.7,4.2,4.2,1,{pyramid:true,open:true});
  hall(22,1.85,17.6,4.7,4.2,1,{pyramid:true,open:true});
}
