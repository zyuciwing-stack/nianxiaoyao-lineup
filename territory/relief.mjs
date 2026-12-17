import * as T from '../vendor/three/three.module.min.js';

const chalk=0xfff3d9, stone=0xcdbca5, steel=0x707989, ink=0x272c35, gold=0xebaf60, lacquer=0xb93f25;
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
    const uv=new Float32Array(vertices.length/3*2);
    for(let i=0,j=0;i<vertices.length;i+=3){
      const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
      uv[j++]=.34*x+.21*y;
      uv[j++]=.31*z+.47*y;
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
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
    band(lip,knee,0x343c48);band(knee,ridge,0x515761);
    for(let j=0;j<48;j++){
      const wide=j%12===0;
      pole(lip[j],knee[j],scale*(wide?.055:.018),wide?gold:steel);
      pole(knee[j],ridge[j],scale*(wide?.045:.013),wide?gold:0x818991);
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
    box(0,h,0,r*2,height,r*2,chalk);
    box(0,h+.04,0,r*2+.15,.065,r*2+.15,gold);
    for(let side=0;side<4;side++){
      for(let j=-2;j<=2;j++){
        const offset=j*r*.4;
        facade(offset,h+.14,r+.008,side,r*.30,height-.25,.025,ink);
        for(let k=-1;k<=1;k++)facade(offset+k*r*.08,h+.17,r+.028,side,.014,height-.3,.023,j===0?gold:lacquer);
        facade(offset,h+height-.15,r+.09,side,.10,.16,.25,lacquer);
      }
      for(let j=-1;j<=1;j+=2)facade(j*r,h,r,side,.128,height,.128,lacquer);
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
    box(i*1.21,1.01,1,.22,.46,.036,lacquer);
  }
}

// Share the roof and framing geometry with the distant summit pavilions.
export function pavilions(scene, sites) {
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight=mix(outgoingLight*vec3(.72,.86,.98),vec3(.87,.78,.67),.27);\n#include <opaque_fragment>');
  };
  const b=plate(scene,material,new T.LineBasicMaterial({visible:false}),0);
  for(const site of sites) hall(b,...site);
  b.finish();
}

// Grain follows the model through rotations and the separation of the strata.
function mineralWash(){
  const size=256, pixels=new Uint8Array(size*size*4);
  let seed=1931;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const shade=new Float32Array(size*size);
  for(const step of [64,16,8,2,1]){
    const n=size/step, lattice=Float32Array.from({length:n*n},()=>rand()-.5);
    const at=(a,b)=>lattice[a%n+b%n*n];
    for(let i=0;i<size*size;i++){
      const x=i%size/step, y=Math.floor(i/size)/step;
      const u=Math.floor(x),v=Math.floor(y);
      const a=x-u,b=y-v;
      shade[i]+=((at(u,v)*(1-a)+at(u+1,v)*a)*(1-b)+(at(u,v+1)*(1-a)+at(u+1,v+1)*a)*b)*(step===1?46:33);
    }
  }
  for(let i=0;i<shade.length;i++){
    const g=Math.min(255,Math.max(80,214+shade[i]));
    pixels.set([g,g,Math.round(g*.99),255],i*4);
  }
  const map=new T.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

function pine(b,x,y,z,s,phase){
  const trunk=0x473a2c;
  const pt=(u,v,w)=>p(x+u*s,y+v*s,z+w*s);
  b.pole(pt(0,-.05,0),pt(-.12,.5,.04),.10*s,trunk);
  b.pole(pt(-.12,.5,.04),pt(.11,1,0),.074*s,trunk);
  for(let j=0;j<5;j++){
    const angle=phase+j*2.4,dist=.46-j*.09,height=.56+j*.124;
    const cx=.165+Math.cos(angle)*dist,cz=Math.sin(angle)*dist;
    b.pole(pt(-.09+j*.04,height-.21,0),pt(cx,height,cz),.039*s,trunk);
    const ring=Array.from({length:12},(_,k)=>{
      const a=tau*k/12,r=(.31+j*.019)*(.93+.22*Math.sin(37*k+j));
      return pt(cx+r*Math.cos(a),height+.036*Math.cos(a*3),cz+r*.86*Math.sin(a));
    });
    for(let k=0;k<12;k++){
      const a=ring[k],d=ring[(k+1)%12];
      b.face(a,pt(cx,height+.17,cz),d,j%2?0x405958:0x566758);
      b.face(d,pt(cx,height-.064,cz),a,0x2b403c);
    }
  }
}

export function terrain(scene){
  const surface=new T.MeshStandardMaterial({vertexColors:true,map:mineralWash(),roughness:.87,side:T.DoubleSide});
  const contours=new T.LineBasicMaterial({color:0xffdeb2,transparent:true,opacity:.58});
  const world=new T.Group();scene.add(world);
  const build=l=>plate(world,surface,contours,l);
  // x, z, summit elevation, radius, extent, phase
  const peaks=[[0,-.5,3.25,1.94,5.8,1],[5.35,1.4,2.12,1.25,4.5,4],[-5.7,-2.25,1.87,1.2,4.4,2],
    [3.4,-5.3,2.56,1.3,4,5],[-3.7,3.8,.49,.68,3.8,7],[.85,5.8,.32,.53,4,6],[-8,2.3,1,.96,4.7,4],[9,-3,2.87,1.4,4.7,1]];
  const layers=24;
  for(let n=0;n<layers;n++){
    const b=build(n), height=-1.12+(n+1)*.182;
    const tint=n/(layers-1);
    const shelf=new T.Color(0x46545f).lerp(new T.Color(0xd8c5a6),tint*tint).getHex();
    const side=new T.Color(0x303744).lerp(new T.Color(0x8f9492),tint*tint).getHex();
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
      if((n>4 && n%4===1 && j!==0) || (n===16 && j===0)){
        const index=(n*15+j*33)%120;
        const [u,,v]=row[index];
        if(Math.abs(v-3.8)>.92 || u>1)pine(b,u,height,v,.45+.37*Math.sin(n+2*j)**2,phase+n);
      }
      const lower=row.map(([u,v,w])=>p(u,v-.18,w));
      b.band(lower,row,n===6&&j<4?gold:side);
      for(let k=0;k<row.length;k++)b.face(p(x,height,z),row[k],row[(k+1)%row.length],shelf);
      if(j<5 && (n===6 || n%4===0)){
        const path=row.map(([u,v,w])=>p(u,v-.031,w));b.band(row,path,n===6?gold:0xbca079,false);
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
      if(i%12===0)bridge.pole(route(a,offset,.2),route(a,offset,.41),.062,lacquer);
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
  // Three travelling sky lanterns rise above the winding gallery.
  const procession=build(20);
  for(let j=-1;j<=1;j++){
    const x=j*.47,y=.52+j*j*.24-.18*j,z=j*.13;
    const rim=(h,r)=>Array.from({length:8},(_,k)=>p(x+r*Math.cos(k*tau/8),y+h,z+r*Math.sin(k*tau/8)));
    const base=rim(0,.096),belly=rim(.19,.158),top=rim(.31,.124);
    procession.band(base,belly,lacquer);
    procession.band(belly,top,0xf2924e);
    for(let k=0;k<8;k++){
      procession.face(top[k],top[(k+1)%8],p(x,y+.35,z),0xffdf99);
      procession.pole(base[k],belly[k],.012,gold);
    }
    procession.prism(x,y-.02,z,.172,.03,.172,gold);
    procession.pole(p(x,y,z),p(x-.07,y-.14,z),.021,lacquer);
  }
  const lights=procession.finish();
  lights.children[0].castShadow=false;
  const lanterns=build(19);
  for(const [x,z,h] of [[-3,1.73,2.16],[-4,1,1.98],[2.38,1,2.08],[3.16,1.75,1.5],[4.6,3.24,1.24],[-1.47,3.58,1.12],[-6.34,1.6,.98],[-5.32,3.1,.82]]){
    lanterns.prism(x,-.9,z,.33,h+.9,.33,stone);lanterns.prism(x,h,z,.43,.095,.43,ink);
    lanterns.prism(x,h+.095,z,.18,.27,.18,gold);lanterns.prism(x,h+.36,z,.32,.055,.32,ink);
    lanterns.prism(x,h+.4,z,.035,.39,.035,ink);
  }
  lanterns.finish();
  const shapes=world.children, lineDark=new T.MeshBasicMaterial({color:0x222735,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:2,polygonOffsetFactor:1});
  const landDark=surface.clone();landDark.color.set(0x918780);
  function mode(type){
    const wire=type==='wire',dark=type==='terrain';
    for(const g of shapes){
      g.children[0].material=wire?lineDark:dark&&g.userData.level<24?landDark:surface;
      g.children[1].visible=wire||dark;
    }
    contours.color.set(dark?0xf2bd7c:0xe5c69d);contours.opacity=dark?.77:.65;
  }
  function update(spread,t){
    for(const g of shapes)g.position.y=spread*(g.userData.level-13)*.206;
    const [x,y,z]=route(t);
    lights.position.x=x;lights.position.y+=y+.08*Math.sin(21*t)+t*.95;lights.position.z=z;
    lights.rotation.y=-Math.atan2(3.058*Math.cos(t*3.92)-.14,11);
    lights.scale.setScalar(Math.min(1,t*15,(1-t)*16));
  }
  return {mode,update,world};
}
