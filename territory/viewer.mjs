import * as T from '../vendor/three/three.module.min.js';
import {atelier,vec} from './atelier.mjs';
import {architecture} from './palaces.mjs';
import {landscape} from './landscape.mjs';
import {groves} from './groves.mjs';
import {dragon} from './dragon.mjs';

export function mount(hero){
  const canvas=hero.querySelector('canvas'), allButtons=[...hero.querySelectorAll('[data-view]')];
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();scene.fog=new T.Fog(0xa1bed6,60,170);
  const camera=new T.PerspectiveCamera(40,1,.3,420);
  scene.add(new T.HemisphereLight(0xd8e9ff,0x667354,1.10));
  const sun=new T.DirectionalLight(0xffecd1,2.70);sun.position.set(-48,54,21);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-53,right:53,top:50,bottom:-46,near:1,far:170});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.045;sun.shadow.bias=-.00030;scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0xbbdcff,.63);rim.position.set(19,36,-31);scene.add(rim);
  const a=atelier(scene),land=landscape(scene,a,invalidate);
  architecture(a);groves(scene,a,land.pines);dragon(a);a.finish();
  renderer.shadowMap.needsUpdate=true;
  const presets={
    overview:{p:[1.5,13,-2.3],yaw:.22,elev:.275,dist:70,minWidth:70},
    palace:{p:[4,19,-8.6],yaw:.52,elev:.20,dist:32,minWidth:31},
    island:{p:[-17,19.7,-8.4],yaw:-.43,elev:.15,dist:27,minWidth:24},
    dragon:{p:[-5.9,26.65,-8.6],yaw:.94,elev:.16,dist:15.2,minWidth:13}
  };
  const focus=vec(0,0,0), current={yaw:0,elev:0,dist:60},desired={yaw:0,elev:0,dist:60},aim=vec(0,0,0);
  let active='overview',width=0,height=0,visible=true,raf=0,last=0,needs=true,clock=0, first=true;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function preset(id,instant=false){
    const p=presets[id]; active=id;aim.set(...p.p);
    Object.assign(desired,{yaw:p.yaw,elev:p.elev,dist:Math.max(p.dist,p.minWidth/(2*Math.tan(camera.fov*Math.PI/360)*camera.aspect))});
    if(instant||motion.matches){focus.copy(aim);Object.assign(current,desired);}
    allButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===id)));
    invalidate();
  }
  function resize(){
    const r=canvas.getBoundingClientRect();
    if(r.width<1||r.height<1)return;
    if(width===r.width&&height===r.height)return;
    width=r.width;height=r.height;camera.aspect=width/height;camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    if(active)preset(active,true);invalidate();
  }
  function invalidate(){needs=true;if(visible&&!document.hidden&&!raf)raf=requestAnimationFrame(frame);}
  function frame(now){
    raf=0;if(!visible||document.hidden||!width)return;
    const dt=Math.min(.12,Math.max(0,(now-last)*.001));last=now;
    const k=motion.matches?1:1-Math.exp(-dt*11);
    let changing=focus.distanceToSquared(aim)>.00004;
    focus.lerp(aim,k);
    for(const f of ['yaw','elev','dist']){
      if(Math.abs(desired[f]-current[f])>.00012)changing=true;
      current[f]+=(desired[f]-current[f])*k;
    }
    const {yaw,elev,dist}=current;
    camera.position.set(focus.x+dist*Math.cos(elev)*Math.sin(yaw),focus.y+dist*Math.sin(elev),focus.z+dist*Math.cos(elev)*Math.cos(yaw));
    camera.lookAt(focus);
    if(!motion.matches)clock+=dt;
    land.time.value=clock;
    camera.updateMatrixWorld();
    land.reflect(renderer,camera);
    renderer.render(scene,camera);
    if(first){hero.dataset.ready='true';first=false;}
    const keep=(changing||!motion.matches);
    needs=false;
    if(keep&&visible&&!document.hidden){
      if(changing)raf=requestAnimationFrame(frame);
      else raf=setTimeout(()=>{raf=0;invalidate();},82);
    }
  }
  function edit(){active='';allButtons.forEach(b=>b.setAttribute('aria-pressed','false'));}
  function orbit(dx,dy){edit();desired.yaw-=dx*.0075;desired.elev=T.MathUtils.clamp(desired.elev+dy*.006,.035,1.20);invalidate();}
  function zoom(f){edit();desired.dist=T.MathUtils.clamp(desired.dist*f,5,160);invalidate();}
  allButtons.forEach(b=>b.addEventListener('click',()=>preset(b.dataset.view)));
  const pointers=new Map();let lastGap=0;
  function gap(){const [p,q]=pointers.values();return Math.hypot(q.x-p.x,q.y-p.y);}
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2)lastGap=gap();
  });
  canvas.addEventListener('pointermove',e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1)orbit(e.clientX-prev.x,e.clientY-prev.y);
    else if(pointers.size===2){const d=gap();if(d>1&&lastGap>1)zoom(lastGap/d);lastGap=d;}
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>pointers.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{
    if(document.activeElement!==canvas)return;
    e.preventDefault();zoom(Math.exp(T.MathUtils.clamp(e.deltaY,-180,180)*.0018));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Home')preset('overview');else if(e.key==='ArrowLeft')orbit(12,0);else if(e.key==='ArrowRight')orbit(-12,0);
    else if(e.key==='ArrowUp')orbit(0,10);else if(e.key==='ArrowDown')orbit(0,-10);else if(e.key==='+'||e.key==='=')zoom(.88);
    else if(e.key==='-')zoom(1.14);else return;e.preventDefault();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();visible=false;hero.dataset.ready='fallback';});
  canvas.addEventListener('webglcontextrestored',()=>{visible=true;first=true;renderer.shadowMap.needsUpdate=true;resize();invalidate();});
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){last=performance.now();resize();invalidate();}}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){last=performance.now();invalidate();}});
  motion.addEventListener('change',invalidate);
  resize();preset('overview',true);
}
