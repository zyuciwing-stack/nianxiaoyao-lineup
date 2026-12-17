import * as T from '../vendor/three/three.module.min.js';
import {swordsman} from './swordsman.mjs?v=1';
import {ridge} from './ridge.mjs?v=1';

export async function mount(dialog,still){
  const canvas=dialog.querySelector('canvas'), output=dialog.querySelector('output');
  const message=dialog.querySelector('[role=status]'), orbit=dialog.querySelector('[data-view=orbit]');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.025,110);
  const light=(hex,intensity,x,y,z)=>{
    const sun=new T.DirectionalLight(hex,intensity);sun.position.set(x,y,z);scene.add(sun);
  };
  scene.add(new T.HemisphereLight(0xfff1df,0xc2b8b6,1.54));
  light(0xffd6a1,2.38,-4,5,-6);
  light(0xffe6c3,1.18,1,2,4);
  light(0xb6d9ff,.81,5,1,-1);
  const animateCloth=swordsman(scene),animateLeaves=await ridge(scene);
  const clamp=T.MathUtils.clamp, tau=Math.PI*2;
  const defaults={angle:0,pitch:.107,distance:4.54};
  let now={...defaults},target={...defaults},tour=false,raf=0,last=0,windTime=0;
  const pointers=new Map();
  function request(){
    if(!raf && dialog.open && !document.hidden)raf=requestAnimationFrame(tick);
  }
  function fit(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.fov=37+9*(1-T.MathUtils.smoothstep(camera.aspect,.48,1.12))
      +5*(1-T.MathUtils.smoothstep(camera.aspect,.46,.60));
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2450000/(w*h))));
    renderer.setSize(w,h,false);
    request();
  }
  function tick(time){
    raf=0;
    if(!dialog.open || document.hidden || renderer.getContext().isContextLost())return;
    if(last && !tour && !pointers.size && !still() && time-last<31 &&
        Object.keys(target).every(key=>now[key]===target[key])){request();return;}
    const dt=last?clamp((time-last)/1000,.001,.07):1/60;
    last=time;
    if(tour)target.angle+=dt*.205;
    const k=still()?1:1-Math.exp(-dt*13);
    let moving=false;
    for(const key of Object.keys(now)){
      const d=target[key]-now[key];
      if(Math.abs(d)<.0001)now[key]=target[key];
      else {now[key]+=d*k;moving=true;}
    }
    const {angle,pitch,distance}=now;
    const close=1-T.MathUtils.smoothstep(distance,1.12,4.54);
    const focus=.99+.56*close;
    // Bias the opening composition toward the cliff. Centre the face on approach.
    const offset=.138*(1-close)*Math.pow(.5+.5*Math.cos(angle),7);
    camera.position.set(Math.sin(angle)*Math.cos(pitch)*distance,focus+Math.sin(pitch)*distance,Math.cos(angle)*Math.cos(pitch)*distance);
    camera.lookAt(0,focus,0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=-offset*2;
    if(!still())windTime+=dt;
    if(!still() || !windTime){animateCloth(windTime);animateLeaves(windTime);}
    renderer.render(scene,camera);
    message.hidden=true;
    const label=Math.round(100*defaults.distance/distance)+'%';
    if(output.value!==label)output.value=label;
    if(tour||moving||!still())request();
    else last=0;
  }
  const setOrbit=on=>{
    tour=on;orbit.setAttribute('aria-pressed',String(on));request();
  };
  function zoom(ratio){
    setOrbit(false);target.distance=clamp(target.distance*ratio,1.08,8.6);
  }
  function turn(x,y){
    setOrbit(false);
    target.angle+=x;target.pitch=clamp(target.pitch+y,-.068,1.11);
  }
  function preset(name){
    setOrbit(false);
    const view=name==='face'?{angle:Math.PI+.19,pitch:.066,distance:1.83}:defaults;
    const delta=view.angle-now.angle;
    target={...view,angle:now.angle+delta-Math.round(delta/tau)*tau};
  }
  dialog.addEventListener('click',e=>{
    switch(e.target.closest('[data-view]')?.dataset.view){
      case 'orbit':setOrbit(!tour);break;
      case 'face':case 'reset':preset(e.target.dataset.view);break;
      case 'in':zoom(.8);break;
      case 'out':zoom(1.25);break;
    }
  });
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)*.00135,-.45,.45)));
  },{passive:false});
  canvas.addEventListener('dblclick',()=>preset('reset'));
  const gap=()=>{
    const [a,b]=pointers.values();
    return Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
  };
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return;
    setOrbit(false);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  });
  canvas.addEventListener('pointermove',e=>{
    const point=pointers.get(e.pointerId);
    if(!point)return;
    const before=pointers.size===2?gap():0;
    const dx=e.clientX-point.x,dy=e.clientY-point.y;
    point.x=e.clientX;point.y=e.clientY;
    if(before)zoom(before/gap());
    else turn(-dx*4.55/Math.max(440,canvas.clientWidth),dy*2.2/canvas.clientHeight);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
  }
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    switch(e.key){
      case 'ArrowLeft':turn(.16,0);break;
      case 'ArrowRight':turn(-.16,0);break;
      case 'ArrowUp':turn(0,.092);break;
      case 'ArrowDown':turn(0,-.092);break;
      case '+':case '=':zoom(.8);break;
      case '-':zoom(1.25);break;
      case 'Home':preset('reset');break;
      default:return;
    }
    e.preventDefault();
  });
  function stop(){
    cancelAnimationFrame(raf);raf=last=0;pointers.clear();
  }
  new ResizeObserver(fit).observe(canvas);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():request());
  dialog.addEventListener('close',()=>{if(!dialog.open)stop();});
  canvas.addEventListener('webglcontextlost',()=>{
    stop();message.textContent='画面暂停，正在恢复…';message.hidden=false;
  });
  canvas.addEventListener('webglcontextrestored',fit);
  return {start(){
    stop();now={...defaults};target={...defaults};setOrbit(false);fit();
  }};
}
