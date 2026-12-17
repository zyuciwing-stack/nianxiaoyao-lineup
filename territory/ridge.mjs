import * as T from '../vendor/three/three.module.min.js';
import {atelier,vec,tau,seeded} from './atelier.mjs';
import {pavilions} from './relief.mjs?v=2';

function horizon(scene,image){
  // Project the original painted valley onto the distant sky. Outside the sunrise
  // sector the misty ridges of the west flank wrap seamlessly around the horizon.
  const sky=new T.Mesh(new T.SphereGeometry(80,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{valley:{value:image}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D valley;
      void main(){
        vec3 d=normalize(ray);
        float a=atan(d.x,-d.z);
        float h=asin(d.y);
        float farU=.213+.117*cos(a*4.)+.011*sin(a*7.);
        float v=.676+h*1.26;
        vec3 mist=vec3(.885,.786,.674);
        vec3 distant=texture2D(valley,vec2(farU,v+.012*sin(a*5.))).rgb;
        vec3 dawn=texture2D(valley,vec2(.588+.64*(a+.219),v)).rgb;
        vec3 paint=mix(distant,dawn,smoothstep(-.95,-.65,a)*(1.-smoothstep(.30,.425,a)));
        paint=mix(mist,paint,smoothstep(.21,.36,v));
        gl_FragColor=vec4(mix(paint,vec3(.88,.793,.69),smoothstep(.9,1.05,v)),1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);
}

export function ridge(scene,redraw){
  const random=seeded(77557), {sin,cos,pow}=Math;
  // Keep the camera usable even before either image arrives, including in still mode.
  scene.background=new T.Color(0xf3e5d3);
  const loader=new T.TextureLoader();
  loader.load(new URL('valley.webp',import.meta.url).href,valley=>{
    valley.colorSpace=T.SRGBColorSpace;
    horizon(scene,valley);
    redraw();
  });
  const rock=new T.DataTexture(new Uint8Array([171,165,156,255]),1,1);
  rock.wrapS=rock.wrapT=T.RepeatWrapping;
  rock.needsUpdate=true;
  scene.fog=new T.FogExp2(0xf3e5d3,.035);
  const a=atelier(scene);
  const stone=new T.MeshStandardMaterial({map:rock,roughness:.96,flatShading:true});
  const mountain=new T.MeshLambertMaterial({map:rock,flatShading:true});
  // Fade bases into a bank of cloud, leaving the crags and their trees above it.
  mountain.onBeforeCompile=shader=>{
    shader.vertexShader='varying float altitude;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\naltitude=position.y;');
    shader.fragmentShader='varying float altitude;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      `float crest=smoothstep(-6.4,-.7,altitude+.65*(texture2D(map,vMapUv*.47).r-.5));
       vec3 cloud=mix(vec3(.87,.78,.67),vec3(.57,.61,.67),smoothstep(-7.,-1.8,altitude));
       outgoingLight=mix(cloud,outgoingLight*vec3(.83,1.12,1.46),.82*crest);
       #include <opaque_fragment>`);
  };
  function peak(x,y,z,w,h,d,c,near=false,flat=false){
    const n=near?18:11,phase=random()*tau;
    const rim=Array.from({length:n},()=>.86+random()*.27);
    const g=a.grid(n,7,(u,t)=>{
      const k=Math.round(u*n)%n, angle=tau*u+phase, j=Math.round(t*7);
      const radius=[1.56,1.24,1.18,1.02,.95,.89,.69,0][j]*rim[k];
      const dy=[1,.73,.51,.29,.12,.03,0,0][j];
      const f=radius*(1+.047*sin(k*18+5*j)+.034*cos(k*7+j));
      const variation=flat?0:.075*radius*sin(k*5+phase);
      return vec(x+w*f*sin(angle)+w*.4*dy,y-h*(dy+variation),z+d*f*cos(angle)-d*.2*dy);
    });
    const {position,uv}=g.attributes;
    for(let k=0;k<position.count;k++){
      const x=position.getX(k),y=position.getY(k),z=position.getZ(k);
      uv.setXY(k,near?.79*x+.52*y:.66*x+.42*z+.07*y,near?.95*z+.7*y:.13*z+.24*y);
    }
    a.surface(near?'ridge':'mountains',g,c,near?stone:mountain);
  }
  function pine(x,y,z,s){
    const p=(u,t,w)=>vec(x+s*u,y+t*s,z+w*s), bend=.44*(random()-.5);
    a.curve([p(0,-1.08,0),p(-.055,.31,0),p(bend,.74,0),p(bend-.07,.97,0)],s*.029,0x433327,10);
    for(let j=0;j<7;j++){
      const b=j*2.4, h=.48+j*.08, len=.53-.058*j;
      const u=bend+len*cos(b), w=len*sin(b);
      a.rod(p(bend*.65,h-.16,0),p(u,h,w),s*.019,0x493929,'taper');
      for(let i=0;i<3;i++)a.part('jewel',p(u+.12*cos(i*2.1),h+.052*i,w+.115*sin(i*2.1)),vec(.226*s,.085*s,.192*s),[0x263537,0x344541,0x4b594e][i]);
    }
  }
  const sites=[];
  for(let j=0;j<51;j++){
    const theta=(j+.31*random())*tau/51, r=13+random()*19;
    const x=sin(theta)*r, z=-cos(theta)*r,w=1.1+random()*2.2;
    const y=cos(theta)>.73?-12-random()*3:random()*4.6-2.7;
    peak(x,y,z,w,16,w*.85,[0x797c83,0x62727e,0x7c8285][j%3]);
    if(j%7===4)sites.push([x,y-.1,z,.59,j%3+1]);
    if(y>-3.5)pine(x-w*.38,y-.17,z,.68+random()*.79);
  }
  for(const [x,y,z,r,f] of [[-6.9,-1.63,-9.5,.52,2],[5,-.75,-10,.51,3],[9,.22,6,.64,2],[-4.6,-.28,11,.65,3],[-10,-1.04,1,.55,1]]){
    peak(x,y,z,2.1,13,1.85,0x616974,false,true);
    sites.push([x,y-.04,z,r,f]);
    for(let j=0;j<17;j++){
      const t=j*2.4, w=x+2.1*sin(t),d=z+1.6*cos(t),h=y-random()*3;
      const span=j<6?.79:.24+random()*.39;
      peak(w,h,d,span,10,1.04*span,j%2?0x687381:0x535f6e);
      if(j<6)pine(w,h-.11,d,.53+random()*.59);
    }
  }
  pavilions(scene,sites);
  peak(.1,0,.08,1.85,6,1.31,0x666875,true,true);
  for(let i=0;i<41;i++){
    const t=i*tau/41,k=1.1+.43*random();
    peak(k*sin(t),-.09-random()*.53,1.04*k*cos(t),.26+random()*.49,2.7,.37+random()*.31,0x515669,true);
  }
  for(let j=0;j<8;j++){
    const b=j*2.38,x=1.17*sin(b),z=.81*cos(b);
    for(let i=0;i<24;i++){
      const u=x+random()*.27,w=z+random()*.27,h=.046+random()*.195;
      const d=random()*.156;
      a.curve([vec(u,-.089,w),vec(u+.04,h*.62,w),vec(u+d,h,w+.031)],.0028,i%3?0x997249:0xd8ae67,5);
    }
  }
  for(let i=0;i<126;i++){
    const t=random()*tau,d=.41+random()*.48,r=.009+pow(random(),4)*.072;
    a.part('jewel',vec(sin(t)*d,.002,.75*d*cos(t)),vec(r,.41*r,.55*r),[0x968471,0x484650,0x6e665f][i%3],[.12,t,0]);
  }
  a.finish();
  loader.load(new URL('limestone.webp',import.meta.url).href,detail=>{
    detail.wrapS=detail.wrapT=T.RepeatWrapping;
    scene.traverse(object=>{
      if(object.material?.map===rock)object.material.map=detail;
    });
    rock.dispose();
    redraw();
  });
  // A soft contact shadow at the feet, independent of the device's shadow budget.
  const shadow=new T.Mesh(new T.PlaneGeometry(1.74,.91),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 tex; void main(){gl_FragColor=vec4(.06,.05,.08,.76*(1.-smoothstep(.01,.49,length(tex-.5))));}'
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(.055,.009,.064);scene.add(shadow);
  return leaves(scene,random);
}

function leaves(scene,random){
  const shape=new T.Shape();
  const points=[[0,-.64],[.024,-.26],[.38,-.28],[.26,-.138],[.56,.10],[.29,.12],[.38,.42],[.117,.244],[0,.61]];
  for(const [x,y] of points)shape.lineTo(x,y);
  for(const [x,y] of points.reverse())shape.lineTo(-x,y);
  const count=75;
  const mesh=new T.InstancedMesh(new T.ShapeGeometry(shape),new T.MeshLambertMaterial({side:T.DoubleSide}),count);
  mesh.frustumCulled=false;scene.add(mesh);
  const body=new T.Object3D();
  const particles=Array.from({length:count},(_,i)=>{
    mesh.setColorAt(i,new T.Color([0xcb3b1b,0xe76f23,0x96311d,0xd1994c][i%4]));
    return {phase:random()*tau,speed:.18+.22*random(),x:random()*14,y:random()*7,z:(random()-.5)*13,r:.035+random()*.077};
  });
  return t=>particles.forEach(({phase,speed,x,y,z,r},i)=>{
    body.position.set((x+t*speed*2)%14-7+.21*Math.sin(phase+t),4.4-(y+t*speed)%7,z+.22*Math.cos(phase+.8*t));
    body.rotation.set(t*1.7+phase,phase+t,t*.81+phase*8);
    body.scale.setScalar(r);body.updateMatrix();mesh.setMatrixAt(i,body.matrix);
    if(i===count-1)mesh.instanceMatrix.needsUpdate=true;
  });
}
