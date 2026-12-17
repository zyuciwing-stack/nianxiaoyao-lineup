(() => {
  "use strict";
  const el = s => document.querySelector(s);
  const home = el('#home'), painting = el('#jianghu'), wind = el('#wind');
  const passage = el('#passage'), skip = passage.querySelector('button');
  const menu = el('.ink-menu'), mountain = el('#mountain-dialog'), estate = el('#estate-dialog');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const valley = new Image();
  const ready = img => img.complete && img.naturalWidth > 0;
  const reveal = () => { if (ready(painting)) painting.classList.add('loaded'); };
  painting.addEventListener('load', reveal, {once:true});
  reveal();
  const motionKey = 'nianxiaoyao.wind.paused';
  let paused = false;
  try { paused = localStorage.getItem(motionKey)==='1'; } catch {}
  const still = () => reduced.matches || paused;
  const summit = el('#summit-dialog'), loading = el('#summit-message');
  let tour;
  el('#summit-open').onclick = async () => {
    summit.showModal();
    loading.hidden = false;
    loading.textContent = '正在展开山河画卷…';
    try {
      tour ??= import('./summit.mjs?v=2').then(m => m.mount(summit, still));
      const view = await tour;
      if (summit.open) view.start();
    } catch (error) {
      tour = null;
      console.error(error);
      loading.textContent = '场景未能载入，请检查网络或使用支持 3D 的浏览器重试。';
    }
  };
  el('#summit-close').onclick = () => summit.close();
  el('#mountain-open').onclick = () => mountain.showModal();
  el('#mountain-close').onclick = () => mountain.close();
  el('#atlas-estate').onclick = () => estate.showModal();
  el('.close-estate').onclick = () => estate.close();
  for (const d of [mountain,estate]) d.addEventListener('click',e => {
    if (e.target === d) d.close();
  });
  document.addEventListener('click', e => {
    if(!menu.contains(e.target) || e.target.closest('button')) menu.open=false;
    const action = e.target.closest('.ink-menu [data-action]');
    if(action) document.getElementById(action.dataset.action)?.click();
  });
  document.addEventListener('keydown', e => {
    if (e.key==='Escape') {finish();menu.open=false;}
    if (!home.hidden && !document.querySelector('dialog[open]') && !menu.open &&
        !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase()==='t')
      el('#home-links [data-page=lineup]').click();
  });
  const full = el('#atlas-expand');
  if(!document.fullscreenEnabled) full.hidden=true;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { full.hidden = true; }
  };
  document.addEventListener('fullscreenchange', () => {
    full.title = document.fullscreenElement ? '退出全屏' : '全屏';
    full.setAttribute('aria-label',full.title);
  });
  const clamp = x => Math.min(1,Math.max(0,x));
  const ramp = (t,a,b) => clamp((t-a)/(b-a));
  const ease = t => t*t*(3-2*t);
  const mix = (a,b,t) => a+(b-a)*t;
  const tau = Math.PI*2;
  function size(canvas,w,h) {
    const scale = Math.min(devicePixelRatio || 1,1.65,2250/Math.max(w,h));
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    const c=canvas.getContext('2d');
    c.scale(scale,scale);
    return c;
  }
  const leaves = new Path2D('M-12 0 Q-6 0 -4 -2 L-6 -6 -1 -4 1 -10 3 -4 8 -6 6 -2 14 0 6 2 7 5 2 4 2 9 -2 4 -6 5 -4 1Z');
  function leaf(c,x,y,angle,s,phase,i) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s*Math.cos(phase));
    c.fillStyle=['#a63719','#d95822','#7b2419','#c87927'][i%4];c.fill(leaves);
    c.beginPath();c.moveTo(-12,0);c.lineTo(11,0);c.strokeStyle='#fdce773d';c.lineWidth=.85;c.stroke();
    c.restore();
  }
  const autumn=el('#autumn');
  let breeze=0, prev=0;
  function refresh() {
    cancelAnimationFrame(breeze);
    wind.setAttribute('aria-pressed',String(still()));
    wind.title=reduced.matches?'已跟随系统减弱动态效果':paused?'开启动效':'关闭动效';
    wind.setAttribute('aria-label',wind.title);wind.disabled=reduced.matches;
    if(home.hidden || document.hidden || still() || mountain.open || summit.open){
      autumn.width=1;return;
    }
    if (!valley.src) valley.src='./territory/valley.webp';
    const w=autumn.clientWidth,h=autumn.clientHeight;
    if(!w||!h)return;
    const c=size(autumn,w,h);
    function gust(now){
      breeze=requestAnimationFrame(gust);
      if(now-prev<33)return;
      prev=now;c.clearRect(0,0,w,h);
      for(let i=0;i<(w<680?9:17);i++){
        const t=(now/(7400+450*(i%7))+i*.618)%1, a=i*3+7*t;
        c.globalAlpha=Math.min(1,Math.sin(t*Math.PI)*3)*(.42+i%4*.13);
        const x=w*(1.06-(i*.238%1)*.55-t*.36+.048*Math.sin(a));
        leaf(c,x,h*(t*1.14-.05+.02*Math.cos(a*2)),a*.82,(.28+.16*(i%5))*Math.min(1.5,h/800),a*1.6,i);
      }
    }
    breeze=requestAnimationFrame(gust);
  }
  wind.onclick=()=>{
    paused=!paused;
    try{localStorage.setItem(motionKey,paused?'1':'0');}catch{}
    refresh();
  };
  reduced.addEventListener('change',()=>{finish();refresh();});
  new ResizeObserver(refresh).observe(autumn.parentElement);
  new MutationObserver(refresh).observe(mountain,{attributes:true,attributeFilter:['open']});
  new MutationObserver(refresh).observe(summit,{attributes:true,attributeFilter:['open']});
  new MutationObserver(()=>{
    if (home.hidden) {menu.open=false;estate.close();mountain.close();summit.close();}
    refresh();
  }).observe(home,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();refresh();});
  refresh();


  // Coordinates follow the painted figure. The belt stays at the origin as the
  // joints pivot into the leap. Hair, scarf and the two hems trail separately.
  // Tile a small piece of the painted cloak across the articulated panels.
  let cloth;
  function brocade(c) {
    const tiles=new Map();
    for(const [color,opacity] of [['#151619',.42],['#292a30',.71],['#3f434d',.9],['#a52512',.22],['#c5401d',.18]]){
      const tile=document.createElement('canvas');
      tile.width=168;tile.height=184;
      const g=tile.getContext('2d');
      g.fillStyle=color;g.fillRect(0,0,168,184);
      g.globalAlpha=opacity;
      for(const sx of [1,-1])for(const sy of [1,-1]){
        g.setTransform(sx,0,0,sy,84,92);
        const source=ready(painting)?painting:el('#opening-draft');
        const ratio=source.naturalWidth/1672;
        g.drawImage(source,1192*ratio,447*ratio,84*ratio,92*ratio,0,0,84,92);
      }
      tiles.set(color,c.createPattern(tile,'repeat'));
    }
    return tiles;
  }
  function swordsman(c,t) {
    cloth ||= brocade(c);
    const fly = ease(ramp(t,.035,.28)), dive=ease(ramp(t,.38,.78));
    const reach = fly*(1-.64*dive), wave=Math.sin(28*t), fold=Math.sin(22*t+.4);
    const black='#151619', iron='#292a30', silk='#3f434d', gold='#be9058';
    function shape(d,f,line,width=2) {
      const p=new Path2D(d);
      if(f){c.fillStyle=cloth.get(f)||f;c.fill(p);}
      if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p);}
    }
    function ball(x,y,r,f){
      c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=f;c.fill();
    }
    c.save();
    c.lineCap='round';c.lineJoin='round';
    // Back arm and open palm.
    c.save();c.translate(44,-103);c.rotate(-reach*1.4);
    shape('M-29 -4 Q2 -40 36 -2 L65 88 30 112 8 79Z',iron,black,4);
    shape('M31 96 61 80 84 163 64 170Z',black);
    shape('M62 157 79 151 92 175 89 188 72 177Z','#835035');
    shape('M32 97 63 83 M54 151 81 142',null,gold,3);
    c.restore();
    // Left knee rises, trailing foot extends and then tucks under the tunic.
    for(const side of [1,-1]){
      c.save();c.translate(side*33,12);c.rotate(-side*.17+fly*(side===1?-.58:.47));
      shape('M-37 -6 H36 L50 130 27 167 -36 154Z',iron,black,5);
      c.translate(0,141);c.rotate((side===1?-1.02:-1.52)*fly+.34*dive);
      shape('M-36 -9 Q-69 73 -27 70 L-17 134 -46 143 -54 157 -46 162 20 161 23 139 15 128 26 65 44 31 35 -10Z',black,'#413931',3);
      shape('M-28 74 19 93 -18 114 14 123 M-23 61 23 69 M-51 156 18 156',null,'#896749',2.5);
      c.restore();
    }
    // Dark, split cloak. Its billow follows the change in vertical velocity.
    c.save();c.translate(0,-110);c.rotate(fly*(.59-.46*dive)+fold*.035);
    const h=147+wave*33;
    shape('M-40 0 Q8 -51 95 38 C229 180 272 '+(h-120)+' 429 '+h+' L391 '+(h+2)+' 441 '+(h+58)+' Q371 '+(h+8)+' 299 '+(h+73)+' L361 200 Q233 312 384 264 L281 324 219 301 259 357 Q72 285 -27 79Z',iron,black,4);
    shape('M-6 2 Q147 151 242 125 L365 '+(h+12)+' Q217 125 129 159 L275 219 Q109 196 41 92Z',black);
    shape('M35 38 Q170 198 393 '+(h-12)+' Q313 98 236 106 T35 38',silk);
    shape('M-8 6 Q155 161 269 110 T421 '+h+' M98 155 Q280 284 394 '+(h+55),null,gold,2);
    c.restore();
    c.save();c.rotate(-.36*fly+.32*dive);
    shape('M-44 -8 Q-59 73 -90 243 L-60 225 -71 266 Q-30 217 12 243 L45 278 119 253 97 216 172 236 129 199 207 225 Q93 123 41 1Z',iron,black,5);
    shape('M-14 12 Q-26 166 -62 239 L10 177 65 239 42 110 125 221 173 211 Q67 120 17 4Z',silk);
    shape('M-25 -1 Q-26 131 -29 191 Q9 152 59 177 L37 132 Q86 203 152 206 M-43 18 -81 223 M-32 166 Q1 133 47 155',null,gold,3);
    shape('M-28 184 q43 -53 70 -20 M-26 174 q12 -43 27 -38 t2 14 q-9 6 -7 -4 M-21 196 q20 -23 50 -21 M-24 200 q15 -17 37 -17',null,gold,1.4);
    shape('M-39 1 Q-33 108 -56 202 L-19 24 6 123 11 9 74 171 32 6Z',black);
    c.restore();
    shape('M-50 -112 Q-2 -150 39 -122 L62 -76 36 -4 -45 -3 -65 -58Z',iron,black,4);
    shape('M-53 -102 -2 -116 42 -12 13 -14Z',black);
    shape('M-49 -15 43 -19 48 7 -50 10Z','#342521',gold,3);
    ball(-22,1,10,gold);ball(-22,1,6,iron);
    shape('M-18 7 Q76 98 200 '+(143+fold*33)+' Q65 100 -18 7','#ae371b','#b9471e',3);
    // Sword arm, guard and swinging tassel.
    c.save();c.translate(-51,-109);c.rotate(reach*1.03);
    shape('M-13 -8 Q12 -25 33 5 L15 97 -35 112 -39 77 -21 29Z',silk,black,4);
    shape('M-16 -3 -37 66 -8 47 23 73 22 40 1 7Z',iron,gold,2);
    shape('M-33 99 -1 96 -30 174 -51 166Z',black,'#594a37',3);
    shape('M-32 109 -8 116 M-36 119 -13 126 M-48 158 -23 162',null,gold,3);
    c.translate(-43,181);c.rotate(fly*.57);
    shape('M-24 16 21 -24',null,'#32201a',10);
    shape('M-4 -20 14 -8 6 9 -13 15 -19 7Z','#8e5133',black,3);
    shape('M-22 15 -169 203 -9 27Z','#e1d1b4','#604c39',2);
    shape('M-18 21 -169 203',null,'#fff9da',5);
    shape('M-35 9 -4 35 -3 24 -26 5Z',gold,black);
    c.translate(16,-17);c.rotate(-reach*1.94+.1*wave);
    shape('M0 0 Q-3 39 -9 82',null,'#803322',4);
    ball(-9,82,7,gold);
    shape('M-9 85 Q-7 108 -22 156 L-5 143 -3 162 Q14 113 -9 85','#a3361f');
    c.restore();
    // Topknot, hair pin and silk ribbons.
    c.save();c.translate(0,-129);c.rotate(fly*.45);
    ball(0,-36,32,black);ball(5,-71,12,black);
    shape('M-26 -43 Q-21 -72 3 -65 L34 -13 110 27 24 16 -21 -7Z','#211d1c');
    for(let i=-2;i<=2;i++){
      shape('M4 -66 Q'+(32*i*.51)+' -54 '+(12*i)+' -30 t9 15',null,'#715844',1.5);
    }
    shape('M-14 -66 44 -61 M2 -64 11 -61',null,gold,3);
    for(let j=0;j<12;j++){
      const y=21*Math.sin(21*t+j*.51);
      shape('M4 -51 C66 57 105 '+(-74+y)+' '+(151+j*6)+' '+(y-10+j*4),null,j%3?black:'#5f4a35',j<6?7:2);
    }
    shape('M-37 4 Q-14 -26 31 -2 C103 52 181 '+(60+wave*32)+' 252 26 Q338 '+(-7+wave*27)+' 403 25 C303 11 265 '+(61+wave*13)+' 191 60 Q86 45 -37 4','#a52512','#702717',2);
    shape('M-34 1 Q33 12 119 57 T308 '+(48+fold*50)+' Q272 '+(31+fold*40)+' 210 72 Q109 113 -34 1','#c5401d');
    shape('M-31 -2 Q-3 -18 24 -4 M14 7 Q124 78 238 39',null,'#ec773a',2);
    c.restore();c.restore();
  }


  let scheduled=0, guard=0, route='';
  function finish() {
    if(passage.hidden)return;
    cancelAnimationFrame(scheduled);clearTimeout(guard);
    passage.hidden=true;
    const canvas=passage.querySelector('canvas');
    canvas.width=canvas.height=1;
    route='';
  }
  skip.onclick=finish;
  window.addEventListener('hashchange',()=>{if(location.hash!==route)finish();});
  window.addEventListener('resize',finish);
  window.addEventListener('pagehide',finish);
  // The page router runs on the same click. Reveal that live view through the
  // clearing mist, so scrolling, history and direct links keep working normally.
  el('#home-links').addEventListener('click',event=>{
    const button=event.target.closest('button[data-page]');
    if(!button || still() || !passage.hidden)return;
    // Pin a fully loaded pair for this flight, even on a slow first visit.
    const opening=ready(painting)?painting:el('#opening-draft');
    const backdrop=ready(valley)?valley:el('#valley-draft');
    if(!ready(opening) || !ready(backdrop))return;
    const rect=painting.getBoundingClientRect(), w=innerWidth,h=innerHeight;
    if(!rect.width || !rect.height)return;
    const [px,py]=getComputedStyle(painting).objectPosition.split(' ').map(x=>parseFloat(x)*.01);
    const k=Math.max(rect.width/1672,rect.height/941);
    const left=rect.left+(rect.width-k*1672)*px, top=rect.top+(rect.height-k*941)*py;
    const ox=left+1228*k,oy=top+390*k;
    const mountX=left+900*k, mountY=top+362*k;
    const canvas=passage.querySelector('canvas'),c=size(canvas,w,h);
    const page=button.dataset.page;
    route='#'+page;
    const target={lineup:'#groups .group',club:'#club .club-calendar, #club .activity-panel table',matches:'#matches .activity-entry-table'}[page];
    let endX=w*.5,endY=h*.63,landed=false;
    const frameStart=performance.now();
    passage.hidden=false;
    guard=setTimeout(finish,2700);
    if(event.detail===0)skip.focus({preventScroll:true});
    const paper=c.createLinearGradient(0,rect.bottom-.17*rect.height,0,rect.bottom);
    paper.addColorStop(0,'#181a2000');paper.addColorStop(1,'#181a20');

    function paint(now){
      if(passage.hidden)return;
      if(start===null)start=now;
      const t=Math.max(0,(now-start)/1950);
      if(t>=1){finish();return;}
      if(!landed && home.hidden){
        const box=el(target)?.getBoundingClientRect();
        if(box?.width){
          endX=Math.min(w*.76,Math.max(w*.24,box.left+box.width*.5));
          endY=Math.min(h*.86,Math.max(h*.28,box.top+Math.min(90,box.height*.5)));
        }
        landed=true;
      }
      const leap=1-Math.pow(1-ramp(t,.05,.67),2);
      const open=ease(ramp(t,.025,.185)),zoom=ease(ramp(t,.03,.83));
      const drop=ease(ramp(t,.49,.91)),r=Math.min(w,h);
      const ax=mix(mountX,w*.48,zoom),ay=mix(mountY,h*.43,zoom);
      const bottom=mix(rect.bottom,h,open);
      const dz=Math.max(1+zoom*1.82,(bottom-ay)/(579*k),ay/(362*k));
      const arch=Math.sin(Math.PI*ramp(t,.05,.71));
      const x=mix(mix(ox,ax,leap),endX,drop)-.045*r*arch;
      const y=mix(mix(oy,ay,leap)-Math.min(h*.189,oy*.34)*arch,endY,drop);
      const scale=k*(1-.76*leap)*(1+(w<600?-.02:.12)*arch)*(1-ease(ramp(t,.74,.925)));
      c.clearRect(0,0,w,h);
      c.save();
      c.globalAlpha=1-ease(ramp(t,.69,.94));
      c.fillStyle='#191b21';c.fillRect(0,0,w,h);
      c.save();c.beginPath();c.rect(0,0,w,bottom);c.clip();
      const bx=ax-900*k*dz, by=ay-362*k*dz;
      c.drawImage(backdrop,bx,by,1672*k*dz,941*k*dz);
      if(t<.06){
        c.save();c.globalAlpha=1-ramp(t,.025,.06);
        c.drawImage(opening,bx,by,1672*k*dz,941*k*dz);c.restore();
      }
      c.restore();
      c.globalAlpha*=1-open;
      c.fillStyle=paper;c.fillRect(0,rect.bottom-.17*rect.height,w,h);
      c.restore();
      // Break the edge of the expanding opening into overlapping dry brush marks.
      if(t>.39){
        const clear=ease(ramp(t,.39,.94)),radius=clear*Math.hypot(w,h)*.94;
        c.save();c.translate(ax,ay);
        const halo=c.createRadialGradient(0,0,0,0,0,radius+1);
        halo.addColorStop(0,'#fff6d4');halo.addColorStop(.65,'#ffebbc9a');halo.addColorStop(1,'#fff5e000');
        c.fillStyle=halo;c.globalAlpha=1-clear;c.fillRect(-w,-h,2*w,2*h);
        c.globalAlpha=1;c.globalCompositeOperation='destination-out';
        const wash=c.createRadialGradient(0,0,0,0,0,radius+1);
        wash.addColorStop(.54,'black');wash.addColorStop(1,'#0000');
        c.fillStyle=wash;c.fillRect(-w,-h,2*w,2*h);
        c.rotate(-.21);c.fillStyle='#000';
        for(let i=-19;i<=19;i++){
          const u=i/20;
          c.globalAlpha=.27+.16*Math.cos(17*i);
          c.beginPath();c.ellipse(radius*Math.sin(i*43)*.11,radius*u*.66,
            radius*Math.sqrt(1-u*u)*(.8+.18*Math.sin(i*7)),radius*(.023+.013*Math.sin(i*52)),0,0,tau);c.fill();
        }
        c.restore();
      }


      if(t>.05 && t<.79){
        const rush=ramp(t,.05,.79);
        c.save();
        c.globalAlpha=Math.sin(Math.PI*rush)*.73;
        const heelX=x+44*scale,heelY=y+144*scale;
        const trail=c.createLinearGradient(heelX,heelY,ox,oy+320*k);
        trail.addColorStop(0,'#fffbe0');trail.addColorStop(.45,'#ffc377b5');trail.addColorStop(1,'#e8722d00');
        c.strokeStyle=trail;
        for(let i=0;i<9;i++){
          const f=Math.sin(i*18.1);
          c.lineWidth=(i%3+1)*.69;
          c.beginPath();c.moveTo(heelX+f*13,heelY+f*8);
          c.bezierCurveTo(x+r*(.12+.08*f),y+r*.14,ox+f*72*k,oy+155*k,ox+96*f*k,oy+338*k);
          c.stroke();
        }
        for(let i=0;i<19;i++){
          const p=ramp(rush, .012*i, .71+.014*i);
          leaf(c,ox+r*Math.sin(14*i)*p*.62,oy+310*k-r*(p*(.65+.34*Math.cos(12*i))-.7*p*p),
            5*p+i,(.3+.13*(i%6))*k*(1+p),7*p+i,i);
        }
        c.restore();
      }
      if(t>.76){
        const fall=ramp(t,.76,1);
        c.save();c.translate(endX,endY+20*k);
        for(let i=0;i<3;i++){
          const u=ramp(fall,i*.13,1);
          c.globalAlpha=Math.sin(Math.PI*u)*.78;
          c.strokeStyle=i===0?'#9f3322':'#bb914a';
          c.lineWidth=3*(1-u);
          c.beginPath(); c.ellipse(0,0,r*.21*u,r*.035*u,-.035,0,tau);c.stroke();
        }
        c.restore();
      }
      if(t>.025 && t<.93){
        c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(-.36*arch+.12*drop);
        c.globalAlpha=ramp(t,.025,.06)*(1-ramp(t,.82,.93));
        swordsman(c,t);c.restore();
      }
      scheduled=requestAnimationFrame(paint);
    }
    let start=null;
    paint(frameStart);
  });
})();
