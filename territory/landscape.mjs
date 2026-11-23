import * as T from '../vendor/three/three.module.min.js';
import {vec,tau,seeded} from './atelier.mjs';

const noise = [
  'float hash3(vec3 p){p=fract(p*.31831+vec3(.17,.35,.41));p*=37.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
  'float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}',
  'float fb(vec3 p){return .55*noise3(p)+.28*noise3(p*2.04)+.13*noise3(p*4.09)+.04*noise3(p*8.2);}'
].join('\n');
function modify(mat,fragment,wallTexture){
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 landP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlandP=position;');
    s.uniforms.wallTexture={value:wallTexture};
    s.fragmentShader='uniform sampler2D wallTexture; varying vec3 landP;\n'+noise+'\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+fragment).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 qx=dFdx(-vViewPosition),qy=dFdy(-vViewPosition);
      vec3 rx=cross(qy,normal),ry=cross(normal,qx);
      float determinant=dot(qx,rx);
      normal=normalize(abs(determinant)*normal-sign(determinant)*(.17*dFdx(chisel)*rx+.17*dFdy(chisel)*ry));
    `);
  };
  mat.customProgramCacheKey=()=>fragment;
  return mat;
}
export function landscape(scene,a,redraw){
  const rand=seeded(3021), flora=seeded(60729), time={value:0}, falls=[],pines=[];
  const wall=new T.TextureLoader().load(new URL('./limestone.webp',import.meta.url).href,()=>{oldView.elements.fill(0);redraw();});
  wall.wrapS=wall.wrapT=T.RepeatWrapping;wall.anisotropy=4;
  const rock=modify(new T.MeshStandardMaterial({roughness:.9}),[
    'vec3 p=landP;float grain=fb(p*vec3(.48,.20,.48));',
    'float strata=fb(vec3(p.x*.16,p.y*1.05+grain*1.9,p.z*.19));',
    'float cut=fb(vec3(p.x*1.35,p.y*.11,p.z*1.25));',
    'float ledge=smoothstep(.53,.72,strata)*(.35+.65*cut);',
    'vec3 face=abs(normalize(cross(dFdx(p),dFdy(p))));face=pow(face,vec3(3.));face/=max(dot(face,vec3(1.)),.001);',
    'vec3 uv=p*.19+vec3(.1,.18,.2)*grain; float textureGrain=dot(face,vec3(texture2D(wallTexture,uv.zy).r,texture2D(wallTexture,uv.xz).r,texture2D(wallTexture,uv.xy).r));',
    'float chisel=textureGrain+.85*strata+.65*cut;float fissure=smoothstep(.58,.75,cut)*(.5+.5*grain);',
    'diffuseColor.rgb*=.28+.45*grain+.47*strata+.97*textureGrain-.53*fissure;',
    'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.44,.43),ledge*.19);'
  ].join('\n'),wall);
  function island(x,z,top,bottom,rx,rz,options={}){
    const {float=false,mountain=false,tint=0x81939a}=options;
    const seed=rand()*tau, freq=mountain?5:3, n=mountain?66:52, layers=mountain?28:18;
    const g=a.grid(n,layers,(u,v)=>{
      const th=u*tau;
      const radial=1+.105*Math.sin(th*3+seed)+.075*Math.sin(th*freq+seed*1.7)+.045*Math.cos(th*13+seed);
      const ribs=.075*Math.sin(th*17+v+seed)+.12*Math.sin(th*7-v*3+seed)+.06*Math.cos(th*9+v*4.8-seed);
      let profile=float ? .035+.97*Math.pow(v,.71) : mountain ? 1.13-.39*v-.12*Math.pow(v,4) : 1.04-.13*v;
      // Keep a broad, uneven shoulder with a closed stone top.
      const rim=mountain?.83+.065*Math.sin(th*3+seed):.88;
      if(v>rim) profile*=Math.max(.001, Math.pow((1-v)/(1-rim),.67));
      const ledges=.035*Math.sin(v*31+seed)+.045*Math.sin(v*16+th*3+seed);
      const h=bottom+(top-bottom)*v;
      const relief=(mountain?4.1:.83)*Math.sin(th*4+seed+v)*Math.sin(Math.PI*v);
      return vec(x+(mountain?rx*.33*Math.sin(seed)*v*v:0)+Math.cos(th)*rx*(profile*radial+ribs*Math.sin(Math.PI*v)+ledges*Math.sin(Math.PI*v)),
        h+relief,z+Math.sin(th)*rz*(profile*radial+ribs*Math.sin(Math.PI*v)+ledges*Math.sin(Math.PI*v)));
    },true);
    const p=g.attributes.position,c=[],base=new T.Color(tint),moss=new T.Color(mountain?0x617866:0x627563);
    for(let i=0;i<p.count;i++){
      const u=i%(n+1)/n*tau,v=Math.floor(i/(n+1))/layers;
      const patch=(.5+.5*Math.sin(u*3.0+seed))*(.6+.4*Math.cos(u*9+seed));
      const green=T.MathUtils.smoothstep(v,.71,.98)*(.46+.50*patch);
      const color=base.clone().lerp(moss,green).multiplyScalar(.74+.17*v+.14*Math.sin(u*8+seed+v*2)+rand()*.09);
      c.push(color.r,color.g,color.b);
      if(mountain&&i%(n+1)!==n&&v>.45&&v<.985&&flora()<.026*(.4+patch)){
        pines.push([p.getX(i),p.getY(i)-.18,p.getZ(i),.95+flora()*2.25]);
      }
    }
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));a.surface('石崖',g,tint,rock);
  }
  for(const args of [[4,-8.9,16.15,-4.3,15,8.2],[4,3,9.32,-4,12,6.2],[4,12.6,5.9,-3.5,8.3,5.1],
    [-27,1.2,9.45,-3,8.7,8],[-16.3,-3.8,9.45,-1.8,3.6,3.2],[-10,8.7,3.95,-2.8,4,4.5],
    [22,-12.7,8.05,-3,7.5,6],[25.5,1.6,4.9,-2.5,9.4,7.3],[22,17.6,1.90,-3.1,6.4,5.5],
    [-17,-8.4,19.32,10.25,5.7,5.1,{float:true,tint:0x687a86}],
    [-26,13.1,4.2,-2.7,6.5,5.5],[-9.8,19.6,3.8,-3,6,4],[11.9,20.4,4.4,-3,4,5]]) island(...args);
  for(let i=0;i<23;i++){
    const x=-100+i*8.7,z=-53-rand()*32;
    const height=13+rand()*18+18*Math.exp(-Math.pow((i-12)/5,2))+9*Math.sin(i*1.7);
    island(x,z,height,-7,6+rand()*11,8+rand()*9,{mountain:true,tint:0x778692});
  }
  for(const [x,z,h,rx,rz] of [[-48,-20,18,13,13],[-37,-32,22,14,10],[39,-29,30,13,12],[53,-15,35,11,14],[-55,25,17,10,9],[55,41,22,14,13],[-20,65,18,16,10],[13,72,21,11,9]])
    island(x,z,h,-6,rx,rz,{mountain:true,tint:0x88999b});
  // Shore scree breaks up the line where water meets the rock.
  for(const [x,z,rx,rz] of [[4,-8.9,15,8],[4,3,12,6],[-27,1,9,8],[26,1,9,7],[-10,20,6,4],[12,20,4,5]]){
    for(let i=0;i<36;i++){
      const ang=rand()*tau, r=.91+rand()*.22,s=.31+rand()*1.15;
      a.part('jewel',vec(x+rx*r*Math.cos(ang),-.35+rand()*.48,z+rz*r*Math.sin(ang)),vec(s*1.4,s*.7,s),rand()>.45?0x778987:0x94a399,[0,ang,.2]);
    }
  }
  const sky=new T.Mesh(new T.SphereGeometry(270,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:noise+'\nvarying vec3 dir;void main(){vec3 d=normalize(dir);float y=max(.016,d.y);vec3 sky=mix(vec3(.77,.87,.92),vec3(.145,.45,.78),smoothstep(-.08,.70,y));float cloud=fb(vec3(d.x/y*.98,3.4,d.z/y*.98));float veil=smoothstep(.55,.73,cloud)*smoothstep(.04,.21,y);gl_FragColor=vec4(mix(sky,vec3(.95,.965,.97),veil*.84),1.);\n#include <colorspace_fragment>\n}'
  }));sky.renderOrder=-5;scene.add(sky);
  const waterGeom=new T.PlaneGeometry(500,500);waterGeom.rotateX(-Math.PI/2);
  const reflection=new T.WebGLRenderTarget(640,360,{depthBuffer:true});
  const mirror=new T.PerspectiveCamera(),vp=new T.Matrix4(),oldView=new T.Matrix4(),oldLens=new T.Matrix4();
  const waterline=-.34, clip=new T.Plane(vec(0,1,0),-waterline);
  const water=new T.Mesh(waterGeom,new T.ShaderMaterial({uniforms:{t:time,mirrorMap:{value:reflection.texture},mirrorVP:{value:vp}},
    vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:noise+`
      uniform float t;uniform sampler2D mirrorMap;uniform mat4 mirrorVP;varying vec3 w;
      void main(){
        vec2 p=w.xz;vec3 world=vec3(w.x,-.34,w.z);
        float basin=exp(-length((p-vec2(-13.,6.))*vec2(.057,.070)));
        float eddy=fb(vec3(p*.32,t*.10));vec3 deep=mix(vec3(.007,.058,.084),vec3(.02,.49,.40),basin);
        vec2 rip=vec2(sin(p.y*2.31+eddy*6.+t*.85),sin(p.x*1.6+p.y*3.4-eddy*3.+t))*(.39+eddy*.62);
        vec4 m=mirrorVP*vec4(world,1.);
        vec2 uv=clamp(m.xy/m.w*.5+.5+rip*.0045,.002,.998);
        float fres=pow(1.-max(normalize(cameraPosition-world).y,0.),2.);
        vec3 col=mix(deep,texture2D(mirrorMap,uv).rgb,clamp(.19+.57*fres,.19,.72));
        col+=vec3(.24,.32,.36)*smoothstep(1.60,1.94,rip.x+rip.y)*.25;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));water.position.y=-.34;scene.add(water);
  const fallMat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{t:time},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:noise+'\nuniform float t;varying vec2 v;void main(){float n=fb(vec3(v.x*16.,v.y*2.-t*1.12,.3));float fine=noise3(vec3(v.x*63.,v.y*3.-t*1.6,.7));float blade=smoothstep(.22,.68,n)*(.57+.43*fine);float edge=smoothstep(0.,.14,min(v.x,1.-v.x));gl_FragColor=vec4(mix(vec3(.47,.72,.79),vec3(.96,.99,1.),blade),edge*(.34+.57*blade)*smoothstep(0.,.06,v.y));\n#include <colorspace_fragment>\n}'
  });
  function cascade(x,z,h,end,w,dx=0,out=1.45){
    const g=a.grid(22,25,(u,v)=>vec(x+(u-.5)*w*(1+.25*v)+dx*v+.11*Math.sin(v*5+u*9)*v,h+(end-h)*v,
      z+out*Math.sin(v*1.65)+.23*Math.sin(u*8+v*3)));
    const m=new T.Mesh(g,fallMat);m.renderOrder=3;scene.add(m);falls.push([x+dx,z+out,end,w]);
  }
  cascade(-4.6,-3.75,15.1,6.9,2.4,-.36,2.5);cascade(13.8,-3.9,15.25,4.2,2.9,1.15,3.1);
  cascade(-2.5,15.6,5.65,-.24,1.8,-.45,2.6);cascade(11.8,15,5.5,-.23,1.8,.65,2.9);
  cascade(-26.7,8.7,8.0,-.3,2.7,1.5,2.4);cascade(37,-18,22,-.28,1.3,-1.3,3);
  function reflect(renderer,camera){
    if(oldView.equals(camera.matrixWorld)&&oldLens.equals(camera.projectionMatrix))return;
    oldView.copy(camera.matrixWorld);oldLens.copy(camera.projectionMatrix);
    const direction=camera.getWorldDirection(vec(0,0,0));direction.y*=-1;
    mirror.position.copy(camera.position);mirror.position.y=waterline*2-camera.position.y;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
    mirror.lookAt(mirror.position.clone().add(direction));mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const target=renderer.getRenderTarget(), oldPlanes=renderer.clippingPlanes;
    water.visible=false;
    try{renderer.clippingPlanes=[clip];renderer.setRenderTarget(reflection);renderer.render(scene,mirror);}
    finally{water.visible=true;renderer.clippingPlanes=oldPlanes;renderer.setRenderTarget(target);}
  }
  // Airborne droplets and surface foam share one draw call per material.
  const droplets=[],sizes=[];
  const foamMat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{t:time},
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:noise+'\nuniform float t;varying vec2 v;void main(){float n=fb(vec3(v*9.,t*.35));float r=length(v)+.12*n;float ring=pow(.5+.5*cos(r*31.-t*2.6+n*5.),3.);gl_FragColor=vec4(.75,.90,.92,(1.-smoothstep(.21,1.,r))*(.15+.52*ring)*(.38+.62*n));\n#include <colorspace_fragment>\n}'});
  for(const [x,z,y,w] of falls){
    const foam=new T.Mesh(new T.PlaneGeometry(w*2.9,w*2.0),foamMat);
    foam.rotation.x=-Math.PI/2;foam.position.set(x,y+.05,z);foam.renderOrder=2;scene.add(foam);
    for(let j=0;j<145;j++){
      const theta=flora()*tau,r=flora()*w*.64;
      droplets.push(x+Math.cos(theta)*r,y+.10+(1-r/w)*flora()**2*1.35,z+Math.sin(theta)*r*.77);
      sizes.push(.045+flora()*.13);
    }
  }
  const drops=new T.BufferGeometry();
  drops.setAttribute('position',new T.Float32BufferAttribute(droplets,3));drops.setAttribute('radius',new T.Float32BufferAttribute(sizes,1));
  const vapor=new T.Points(drops,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:time},
    vertexShader:'attribute float radius;uniform float t;varying float fade;void main(){float phase=fract(t*.52+radius*34.);vec3 p=position;p.y+=sin(phase*3.14159)*.68;fade=sin(phase*3.14159);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(325.*radius/max(1.,-v.z),1.,16.);}',
    fragmentShader:'varying float fade;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.83,.94,.96,.43*(1.-smoothstep(.12,1.,r))*fade);\n#include <colorspace_fragment>\n}'}));
  vapor.renderOrder=4;scene.add(vapor);
  return {time,reflect,pines};
}
