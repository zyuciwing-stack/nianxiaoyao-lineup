import * as T from '../vendor/three/three.module.min.js';

const chalk = 0xfff3d9, stone = 0xcadfcd, steel = 0x63978c, ink = 0x123837, gold = 0xf9bc6e;
const tau = Math.PI * 2;
const p = (x,y,z)=>[x,y,z];
const mix = (a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

// Batch faces by moving part, retaining only structural outlines for the drafting view.
function plate(parent, material, lineMaterial, level){
  const vertices=[], colors=[], lines=[], palette=new Map();
  function face(a,b,c,color){
    if (!palette.has(color)) palette.set(color,new T.Color(color).toArray());
    const shade=palette.get(color);
    vertices.push(...a,...b,...c); colors.push(...shade,...shade,...shade);
  }
  function edge(a,b){lines.push(...a,...b);}
  function quad(a,b,c,d,color){face(a,b,c,color);face(a,c,d,color);}
  function band(bottom,top,color,outline=true){
    for(let j=0;j<top.length;j++){
      const k=(j+1)%top.length;
      quad(bottom[j],top[j],top[k],bottom[k],color);
      if(outline)edge(top[j],top[k]);
    }
  }
  function prism(x,y,z,dx,dy,dz,color,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    const base=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>p(x+(a*dx*c-b*dz*s)/2,y,z+(a*dx*s+b*dz*c)/2));
    const top=base.map(([u,v,w])=>p(u,v+dy,w));
    band(base,top,color);quad(...top,color);quad(...base,color);
    for(let i=0;i<4;i++)edge(base[i],top[i]);
  }
  function pole(a,b,width,color){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u=new T.Vector3(0,1,0);
    if(Math.abs(v.y)>.98)u.set(1,0,0);
    const r=u.cross(v).normalize().multiplyScalar(width/2),h=v.clone().cross(r);
    const rim=at=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>new T.Vector3(...at).addScaledVector(r,s).addScaledVector(h,t).toArray());
    const top=rim(b); band(rim(a),top,color,false);quad(...top,color);edge(a,b);
  }
  function finish(){
    const group=new T.Group();group.userData.level=level;parent.add(group);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    const drafting=new T.BufferGeometry();
    drafting.setAttribute('position',new T.Float32BufferAttribute(lines,3));
    group.add(new T.LineSegments(drafting,lineMaterial));
    return group;
  }
  return {prism,band,quad,face,edge,pole,finish};
}

function hall(builder,x,y,z,scale,floors){
  const {prism,band,quad,pole}=builder;
  const local=(u,v,w)=>p(x+scale*u,y+scale*v,z+scale*w);
  const box=(u,v,w,a,b,c,color)=>prism(...local(u,v,w),scale*a,scale*b,scale*c,color);
  const beam=(a,b,r,color)=>pole(local(...a),local(...b),r*scale,color);
  function facade(u,v,w,side,a,b,c,color){
    const d=[[u,w],[-w,u],[-u,-w],[w,-u]][side];
    box(d[0],v,d[1],side%2?c:a,b,side%2?a:c,color);
  }
  function roof(h,r,top){
    const rim=(f,h0,lift)=>{
      const out=[];
      for(let side=0;side<4;side++)for(let j=-6;j<6;j++){
        let u=j/6,w=1;
        for(let k=0;k<side;k++) [u,w]=[-w,u];
        out.push(local(u*r*f,h+h0+lift*Math.pow(Math.abs(j/6),3),w*r*f));
      }
      return out;
    };
    const eave=rim(1,0,.21),cap=rim(1,.063,.21),lip=rim(.976,.09,.21);
    band(eave,cap,ink);band(cap,lip,gold);
    const knee=rim(.7,.19,.063),ridge=rim(top?.105:.49,top?.76:.38,0);
    band(lip,knee,0x22665f);band(knee,ridge,0x419083);
    for(let j=0;j<48;j++){
      const wide=j%12===0;
      pole(lip[j],knee[j],scale*(wide?.055:.018),wide?gold:steel);
      pole(knee[j],ridge[j],scale*(wide?.045:.013),wide?gold:0x91c6ad);
      if(wide){
        const [u,v,w]=lip[j];
        pole([u,v,w],[u+(u-x)*.068,v+.153*scale,w+(w-z)*.068],scale*.036,ink);
        pole([u,v,w],[u,v-.16*scale,w],scale*.026,gold);
      }
    }
    if(top){
      box(0,h+.72,0,.32,.09,.32,ink);
      box(0,h+.81,0,.19,.15,.19,gold);
      box(0,h+.96,0,.055,.55,.055,ink);
      box(0,h+1.22,0,.11,.12,.11,gold);
    }
  }
  box(0,0,0,2.62,.13,2.62,stone);
  box(0,.13,0,2.42,.09,2.42,chalk);
  box(0,.22,0,2.25,.045,2.25,ink);
  let h=.265;
  for(let floor=0;floor<floors;floor++){
    const r=.93-.118*floor, height=floor===0?.92:.69;
    box(0,h,0,r*2,height,r*2,stone);
    box(0,h+.04,0,r*2+.15,.065,r*2+.15,gold);
    for(let side=0;side<4;side++){
      for(let j=-2;j<=2;j++){
        const offset=j*r*.4;
        facade(offset,h+.14,r+.008,side,r*.30,height-.25,.025,ink);
        for(let k=-1;k<=1;k++)facade(offset+k*r*.08,h+.17,r+.028,side,.014,height-.3,.023,j===0?gold:steel);
        facade(offset,h+height-.15,r+.09,side,.10,.16,.25,ink);
      }
      for(let j=-1;j<=1;j+=2)facade(j*r,h,r,side,.128,height,.128,chalk);
      facade(0,h+height-.04,r,side,r*2+.18,.05,.29,ink);
      if(floor===0){
        facade(0,h+.17,r+.06,side,.43,.64,.05,ink);
        facade(0,h+.64,r+.105,side,.42,.13,.04,gold);
      }
    }
    h+=height;
    roof(h,r+.46,floor===floors-1);
    h+=.36;
    if(floor<floors-1){
      box(0,h-.015,0,2*r+.25,.10,2*r+.25,chalk);h+=.085;
    }
  }
  for(let i=-1;i<=1;i+=2){
    beam([i*1.21,.12,.99],[i*1.21,1.5,.99],.034,ink);
    box(i*1.21,1.01,1,.22,.46,.036,gold);
  }
}

export function terrain(scene){
  const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
  const contours=new T.LineBasicMaterial({color:0xb9eadc,transparent:true,opacity:.58});
  const world=new T.Group();scene.add(world);
  const build=l=>plate(world,surface,contours,l);
  // x, z, summit elevation, radius, extent, phase
  const peaks=[[0,-.5,3.25,1.94,5.8,1],[5.35,1.4,2.12,1.25,4.5,4],[-5.7,-2.25,1.87,1.2,4.4,2],
    [3.4,-5.3,2.56,1.3,4,5],[-3.7,3.8,.49,.68,3.8,7],[.85,5.8,.32,.53,4,6],[-8,2.3,1,.96,4.7,4],[9,-3,2.87,1.4,4.7,1]];
  const layers=24;
  for(let n=0;n<layers;n++){
    const b=build(n), height=-1.12+(n+1)*.182;
    const tint=n/(layers-1);
    const shelf=new T.Color(0x23605d).lerp(new T.Color(0xbfe6cf),tint*tint).getHex();
    const side=new T.Color(0x133d40).lerp(new T.Color(0x6fac99),tint*tint).getHex();
    for(let j=0;j<peaks.length;j++){
      const [x,z,high,core,extent,phase]=peaks[j];
      if(height>high+.02)continue;
      const t=(high-height)/(high+1.12);
      const r=core+(extent-core)*(t+.053*Math.sin(9*t+phase)+.068*Math.sin(4*t));
      const row=Array.from({length:120},(_,i)=>{
        const a=tau*i/120;
        const reach=r*(1+.073*Math.cos(3*a+phase)+.06*Math.sin(6*a-t*1.85)+.033*Math.cos(10*a+2*phase+t)+.014*Math.sin(17*a-t)+.011*Math.cos(23*a+phase));
        return p(x+reach*Math.cos(a)+t*.5*Math.sin(phase),height,z+reach*Math.sin(a)*.92+t*.46);
      });
      const lower=row.map(([u,v,w])=>p(u,v-.18,w));
      b.band(lower,row,n===6&&j<4?gold:side);
      for(let k=0;k<row.length;k++)b.face(p(x,height,z),row[k],row[(k+1)%row.length],shelf);
      if(j<5 && (n===6 || n%4===0)){
        const path=row.map(([u,v,w])=>p(u,v-.031,w));b.band(row,path,n===6?gold:0x93c2aa,false);
      }
    }
    b.finish();
  }
  const summit=build(24);
  hall(summit,0,3.25,-.5,.947,3);
  for(let i=0;i<18;i++){
    const y=3.51-i*.063,z=.68+i*.127;
    summit.prism(0,y-.12,z,1.08,.12,.15,chalk);
    for(const side of [-1,1])summit.prism(.58*side,y-.09,z,.102,.19,.15,i%5?stone:gold);
  }
  for(const side of [-1,1]){
    summit.pole(p(.58*side,3.64,.67),p(.58*side,2.55,2.86),.07,steel);
    for(let i=0;i<8;i++){
      summit.prism(side*(1.32-.08*i),3.25,1.02+i*.112,.046,.3,.046,ink);
    }
    summit.pole(p(side*1.32,3.51,1.02),p(side*.76,3.51,1.81),.032,gold);
  }
  summit.finish();
  for(const [index,scale,floors] of [[1,.63,2],[2,.52,2],[3,.75,2],[7,.59,3]]){
    const [x,z,h]=peaks[index], n=Math.floor((h+1.14)/.182);
    const b=build(n);hall(b,x,-1.12+n*.182,z,scale,floors);b.finish();
  }
  // Elevated road with two handrails, gold fascias and regularly spaced trestles.
  const bridge=build(20);
  function route(t,offset=0,y=0){
    const x=-11+11*t, z=3.55+.78*Math.sin(t*3.92)-.14*t;
    const a=Math.atan2(3.058*Math.cos(t*3.92)-.14,11);
    return p(x-Math.sin(a)*offset,2.48+y,z+Math.cos(a)*offset);
  }
  for(let i=0;i<96;i++){
    const a=i/96,b=(i+1)/96;
    bridge.quad(route(a,-.44),route(b,-.44),route(b,.44),route(a,.44),stone);
    for(const side of [-1,1]){
      const offset=.438*side;
      for(const [h0,h1,color] of [[0,-.082,ink],[-.082,-.126,gold],[-.126,-.30,stone]]){
        bridge.quad(route(a,offset,h0),route(b,offset,h0),route(b,offset,h1),route(a,offset,h1),color);
      }
      for(const h of [.08,.195])bridge.pole(route(a,offset,h),route(b,offset,h),.018,h===.08?steel:ink);
      bridge.pole(route(a,.17*side,.016),route(b,.17*side,.016),.035,steel);
      if(i%2===0)bridge.pole(route(a,offset),route(a,offset,.2),.024,ink);
      if(i%14===0){
        const [x,,z]=route(a,side*.236);
        bridge.prism(x,-.8,z,.22,3.1,.24,stone);
        bridge.prism(x,1.95,z,.28,.11,.31,gold);
        bridge.prism(x,2.02,z,.58,.19,.47,chalk);
        bridge.pole(p(x,1.24,z),route(a+.043,side*.236,-.28),.14,stone);
        bridge.pole(p(x,1.24,z),route(a-.043,side*.236,-.28),.14,stone);
      }
    }
  }
  for(const s of [-1,1]){
    bridge.prism(s*.53,2.38,2.91,.12,1.05,.12,ink);
    bridge.prism(s*.53,3.04,2.91,.14,.22,.14,gold);
    bridge.prism(s*.53,2.4,2.91,.27,.22,.28,chalk);
  }
  bridge.prism(0,3.31,2.91,1.49,.09,.23,gold);bridge.prism(0,3.43,2.91,1.65,.09,.33,ink);
  bridge.finish();
  const carriage=build(20);
  carriage.prism(0,0,0,.87,.095,.45,ink);
  carriage.prism(0,.09,0,.80,.20,.43,gold);
  carriage.prism(0,.28,0,.72,.19,.39,ink);
  for(let j=-1;j<=1;j++)carriage.prism(j*.27,.28,0,.039,.19,.41,gold);
  carriage.prism(0,.46,0,.83,.064,.48,gold);
  const cart=carriage.finish();
  cart.children[0].castShadow=false;
  const lanterns=build(19);
  for(const [x,z,h] of [[-3,1.73,2.16],[-4,1,1.98],[2.38,1,2.08],[3.16,1.75,1.5],[4.6,3.24,1.24],[-1.47,3.58,1.12],[-6.34,1.6,.98],[-5.32,3.1,.82]]){
    lanterns.prism(x,-.9,z,.33,h+.9,.33,stone);lanterns.prism(x,h,z,.43,.095,.43,ink);
    lanterns.prism(x,h+.095,z,.18,.27,.18,gold);lanterns.prism(x,h+.36,z,.32,.055,.32,ink);
    lanterns.prism(x,h+.4,z,.035,.39,.035,ink);
  }
  lanterns.finish();
  const shapes=world.children, lineDark=new T.MeshBasicMaterial({color:0x0c282e,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:2,polygonOffsetFactor:1});
  const landDark=surface.clone();landDark.color.set(0x6c8d89);
  function mode(type){
    const wire=type==='wire',dark=type==='terrain';
    for(const g of shapes){
      g.children[0].material=wire?lineDark:dark&&g.userData.level<24?landDark:surface;
      g.children[1].visible=wire||dark;
    }
    contours.color.set(dark?0xf2bd7c:0xb5f0df);contours.opacity=dark?.77:.65;
  }
  function update(spread,t){
    for(const g of shapes)g.position.y=spread*(g.userData.level-13)*.206;
    const [x,y,z]=route(t);
    cart.position.x=x;cart.position.y+=y+.025;cart.position.z=z;
    cart.rotation.y=-Math.atan2(3.058*Math.cos(t*3.92)-.14,11);
    cart.visible=t<.958;
  }
  return {mode,update,world};
}
