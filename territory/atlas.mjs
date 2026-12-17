import * as T from '../vendor/three/three.module.min.js';
import {terrain} from './relief.mjs';

export function mount(root){
  const el=selector=>root.querySelector(selector);
  const canvas=el('#relief'), stage=el('#atlas-stage'), motion=el('#atlas-motion');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-8,8,6,-6,.2,110);
  scene.add(new T.HemisphereLight(0xf6fffd,0xc5e1db,1.62));
  const light=new T.DirectionalLight(0xfff1d9,2);
  light.position.set(-9,14,6);light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.05,far:48});
  light.shadow.mapSize.set(2048,2048);light.shadow.bias=-.00025;light.shadow.normalBias=.024;
  scene.add(light);
  const {mode,update}=terrain(scene);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let running=!reduced.matches, visible=true, scheduled=0, last=0, cart=.63, dirty=true, shadow=true, justMoved=true;
  const presets=[['云上主殿','SKY KEEP',16,19,.94,0,3.34,0],['飞虹栈桥','SKY BRIDGE',322,16,.976,-1.9,3.72,1.2],['东峰别院','EAST RIDGE',72,25,.96,1.8,3.8,.7]];
  let index=0, angle=16,pitch=19,zoom=.94,focus=new T.Vector3(0,3.34,0),spread=0,targetSpread=0,target=null;
  let width=0,height=0;
  const DEG=Math.PI/180;
  const clamp=T.MathUtils.clamp;
  const normalized=v=>(v%360+360)%360;
  function invalidate(){
    dirty=true;
    if(visible&&!document.hidden&&!scheduled)scheduled=requestAnimationFrame(render);
  }
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height)return;
    renderer.setSize(width,height,false);
    justMoved=true;invalidate();
  }
  function cameraPose(){
    const ratio=width/height;
    const half=Math.max(5.35,6.8/ratio)*(1+.36*spread)/zoom;
    camera.left=-half*ratio;camera.right=half*ratio;camera.top=half;camera.bottom=-half;
    const a=angle*DEG,b=pitch*DEG;
    camera.position.set(34*Math.sin(a)*Math.cos(b),34*Math.sin(b),34*Math.cos(a)*Math.cos(b)).add(focus);
    camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    el('#atlas-angle').value=Math.floor(normalized(angle));
    el('.atlas-orbit output').textContent=String(Math.floor(normalized(angle))).padStart(3,'0')+'°';
    const points=[[-1.25,3.67,1.1,24],[0,5.77,-.5,24],[4.60,1.64,3.24,19]];
    const left=canvas.parentNode.offsetLeft,top=canvas.parentNode.offsetTop;
    root.drawPointers(points.map(([x,y,z,l])=>{
      const point=new T.Vector3(x,y+spread*(l-13)*.206,z).project(camera);
      return [left+(point.x+1)*width/2,top+(1-point.y)*height/2];
    }));
  }
  function render(now){
    scheduled=0;
    if(!width||!height||!visible||document.hidden)return;
    const time=Math.min((now-last)/1000,.09);
    if(!dirty && !target && spread===targetSpread && time<.04){scheduled=requestAnimationFrame(render);return;}
    last=now;
    const t=reduced.matches?1:1-Math.exp(-time*9.8);
    if(target){
      const delta=normalized(target[2]-angle+180)-180;
      angle+=delta*t; pitch+=(target[3]-pitch)*t; zoom+=(target[4]-zoom)*t;
      focus.lerp(target.eye,t);justMoved=true;
      if(Math.abs(delta)<.04&&Math.abs(target[3]-pitch)<.04&&Math.abs(target[4]-zoom)<.002&&focus.distanceTo(target.eye)<.006){
        angle=target[2]; pitch=target[3]; zoom=target[4]; focus.copy(target.eye);target=null;
      }
    }
    if(spread!==targetSpread){
      spread+=(targetSpread-spread)*t;
      if(Math.abs(spread-targetSpread)<.002)spread=targetSpread;
      justMoved=shadow=true;
    }
    if(running)cart=(cart+time*.054)%1;
    update(spread,cart);
    if(justMoved)cameraPose();
    if(shadow)renderer.shadowMap.needsUpdate=true;
    renderer.render(scene,camera);
    if(root.dataset.ready!=='true')root.dataset.ready='true';
    dirty=shadow=justMoved=false;
    if(running||target||spread!==targetSpread)scheduled=requestAnimationFrame(render);
  }
  function preset(i){
    index=(i+presets.length)%presets.length;
    target=presets[index].slice();
    target.eye=new T.Vector3(...target.slice(5));
    el('.atlas-place strong').textContent='0'+(index+1);
    el('.atlas-place em').textContent=target[0];el('.atlas-place small').textContent=target[1];
    invalidate();
  }
  function spin(a,p=pitch,z=zoom){
    target=null;angle=normalized(a);pitch=clamp(p,9,57);zoom=clamp(z,.73,1.66);
    justMoved=true;invalidate();
  }
  function setMode(type){
    root.dataset.mode=type;mode(type);
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===type));
    el('.spread').hidden=type!=='layers';
    targetSpread=type==='layers'?Number(el('#atlas-spread').value)/100:0;
    shadow=true;invalidate();
  }
  function setRunning(value){
    running=value;motion.setAttribute('aria-pressed',String(running));
    motion.setAttribute('aria-label',motion.title=running?'暂停动画':'播放动画');invalidate();
  }
  motion.onclick=()=>setRunning(!running);
  reduced.addEventListener('change',e=>setRunning(!e.matches));
  el('#atlas-prev').onclick=()=>preset(index-1);el('#atlas-next').onclick=()=>preset(index+1);
  el('#atlas-reset').onclick=()=>preset(0);
  el('#atlas-angle').oninput=e=>spin(+e.target.value);
  el('#atlas-spread').oninput=e=>{
    targetSpread=Number(e.target.value)/100;
    el('.spread output').textContent=e.target.value+'%';invalidate();
  };
  for(const b of root.querySelectorAll('button[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
  let start=null;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    target=null;start=[e.clientX,e.clientY,angle,pitch];canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{if(start&&canvas.hasPointerCapture(e.pointerId))spin(start[2]-(e.clientX-start[0])*.36,start[3]+(e.clientY-start[1])*.2);};
  canvas.onlostpointercapture=()=>{start=null;};
  canvas.onkeydown=e=>{
    const actions={ArrowLeft:()=>spin(angle-8),ArrowRight:()=>spin(angle+8),ArrowUp:()=>spin(angle,pitch+5),ArrowDown:()=>spin(angle,pitch-5),
      Home:()=>preset(0),'+':()=>spin(angle,pitch,zoom+.1),'=':()=>spin(angle,pitch,zoom+.1),'-':()=>spin(angle,pitch,zoom-.1)};
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]();}
  };
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();visible=false;root.dataset.ready='fallback';});
  canvas.addEventListener('webglcontextrestored',()=>{visible=true;shadow=true;resize();});
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)resize();});
  observer.observe(stage);
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidate();});
  el('#atlas-clean').addEventListener('click',()=>{justMoved=true;invalidate();});
  el('#atlas-estate').addEventListener('click',()=>{visible=false;});
  document.querySelector('#estate-dialog').addEventListener('close',()=>{visible=true;resize();});
  setMode('model');setRunning(running);resize();
}
