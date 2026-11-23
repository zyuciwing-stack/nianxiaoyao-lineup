import * as T from '../vendor/three/three.module.min.js';
import {vec,tau,seeded} from './atelier.mjs';

function branchTexture(kind) {
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d'),r=seeded(270+kind*103);
  const palette=[
    ['#b7c2c6','#dce5e7','#f7f7f0','#eddfdf','#fbfbf4'],
    ['#354e40','#4b6854','#53785b','#769476','#849d79'],
    ['#a16a20','#c58925','#e8ac36','#f4c752','#ffdc75'],
    ['#a98a9e','#ccabc4','#dfc4d8','#eccfdf','#ead6e4']
  ][kind];
  function twig(x,y,len,angle,depth){
    const bend=(r()-.5)*.43,dx=Math.sin(angle+bend)*len,dy=-Math.cos(angle+bend)*len;
    ctx.lineCap='round';ctx.strokeStyle=kind===1?'#455346':'#756e65';ctx.lineWidth=depth*.60+.50;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.sin(angle)*len*.55,y-Math.cos(angle)*len*.55,x+dx,y+dy);ctx.stroke();
    for(let i=1;i<=4;i++){
      const t=i/4,px=x+dx*t,py=y+dy*t,s=i%2?1:-1;
      if(depth>0 && i>1) twig(px,py,len*(.42+r()*.22),angle+bend+s*(.38+r()*.75),depth-1);
      if(depth<2) for(let j=0;j<(kind===1?15:12);j++){
        const X=px+(r()-.5)*16,Y=py+(r()-.5)*14,sz=2+r()*3.8;
        ctx.fillStyle=palette[Math.floor(r()*palette.length)];
        ctx.beginPath();ctx.ellipse(X,Y,kind===1?sz*1.45:sz,kind===1?.75:sz*.68,r()*Math.PI,0,tau);ctx.fill();
      }
    }
  }
  twig(128,240,67,0,3);twig(127,218,52,-.67,2);twig(130,215,53,.60,2);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
function cliffPines(scene,anchors){
  const c=document.createElement('canvas');c.width=c.height=192;
  const ink=c.getContext('2d'),r=seeded(7732);
  ink.lineCap='round';ink.strokeStyle='#514f43';ink.lineWidth=6;
  ink.beginPath();ink.moveTo(94,190);ink.bezierCurveTo(122,152,80,99,104,38);ink.stroke();
  for(let j=0;j<11;j++){
    const t=j/11,endY=144-t*115,side=j%2?1:-1,baseX=99+3*Math.sin(j);
    const reach=(1-.68*t)*(42+14*r()),endX=baseX+side*reach;
    ink.lineWidth=1.5+2.5*(1-t);ink.beginPath();ink.moveTo(baseX,endY+17);
    ink.quadraticCurveTo(endX-side*11,endY+13,endX,endY);ink.stroke();
    for(let k=0;k<52;k++){
      const dx=(r()-.5)*reach,shade=r();
      ink.fillStyle=shade<.28?'#344d46':shade<.64?'#46674f':shade<.88?'#61805b':'#87a076';
      ink.beginPath();ink.ellipse(endX+dx,endY-4+r()*7-5*Math.cos(dx/reach*Math.PI),3+7*r(),1.3+3*r(),-.15*side,0,tau);ink.fill();
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshLambertMaterial({map,alphaTest:.29,side:T.DoubleSide});
  const trees=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,anchors.length*2);
  const pose=new T.Object3D();
  anchors.forEach(([x,y,z,h],i)=>{
    pose.position.set(x,y+h*.5,z);pose.scale.set(h*(.85+.2*r()),h,1);
    const yaw=r()*tau;
    for(let n=0;n<2;n++){
      pose.rotation.y=yaw+n*Math.PI/2;pose.updateMatrix();
      trees.setMatrixAt(2*i+n,pose.matrix);
    }
  });
  scene.add(trees);
}
export function groves(scene,a,pines){
  cliffPines(scene,pines);
  const rnd=seeded(193711),clusters=[[],[],[],[]];
  const bark=[0x72635e,0x675c4b,0x826440,0x705663];
  function tree(x,y,z,h,kind){
    const center=vec(x,y,z), width=kind===2?.69:kind===1?.43:.50;
    const drift=vec((rnd()-.5)*h*.18,h*.62,(rnd()-.5)*h*.16), fork=center.clone().add(drift);
    const mid=center.clone().lerp(fork,.58).add(vec(h*.035,0,-h*.042));
    a.rod(center,mid,h*.049,bark[kind],'taper');a.rod(mid,fork,h*.036,bark[kind],'taper');
    function plume(p,spread){
      const phase=rnd()*tau;
      for(let k=0;k<3;k++){
        const yaw=phase+k*Math.PI/3, sz=spread*(.87+.25*rnd());
        const ang=new T.Euler(-.15-rnd()*.63,yaw,(rnd()-.5)*.55,'YXZ');
        const pos=p.clone().add(vec(.15*sz*Math.sin(yaw),sz*.12,.15*sz*Math.cos(yaw)));
        clusters[kind].push([new T.Matrix4().compose(pos,new T.Quaternion().setFromEuler(ang),vec(sz*1.25,sz,1)),.82+.24*rnd()]);
      }
    }
    for(let i=0,n=kind===2?17:9;i<n;i++){
      const u=i/n, ang=i*2.39996+rnd()*.7;
      const org=center.clone().lerp(fork,.39+.61*u), span=h*width*(.7+.25*rnd())*(1-u*.60);
      const p=org.clone().add(vec(Math.cos(ang)*span*.56,h*(.11+.07*rnd()),Math.sin(ang)*span*.56));
      const tip=org.clone().add(vec(Math.cos(ang)*span,h*(.19+.17*rnd()),Math.sin(ang)*span));
      a.rod(org,p,h*.022*(1-.35*u),bark[kind],'taper');a.rod(p,tip,h*.014,bark[kind],'taper');
      for(let j=0;j<3;j++){
        const phi=ang+(j-1)*.92, base=p.clone().lerp(tip,.3+j*.22);
        const end=base.clone().add(vec(Math.cos(phi)*h*.16,h*(.09+rnd()*.12),Math.sin(phi)*h*.16));
        a.rod(base,end,h*.009,bark[kind],'taper');plume(end,h*(kind===2?.47:.42));
      }
    }
    plume(fork.clone().add(vec(0,h*.25,0)),h*.45);
  }
  // Wooded margins leave the bridge, palace courtyards and hanging island silhouette open.
  const groves=[
    [-26,2,9.1,6.4,4.0,13],[-17,-8.4,18.9,4.4,3.6,8],
    [4,-10.7,15.3,13.7,6.7,15],[4,3,8.7,10.9,4.4,13],[4,12.2,5.3,7.0,3.0,10],
    [-24,13,3.6,4.7,3.2,8],[-10,18.5,3.3,4.8,2.4,8],[12,20.6,3.7,3.1,3.5,9],
    [21,-14,7.6,5,3.5,7],[24,1,4.2,6,4.6,10],[-11,8.4,3.4,3.5,2.7,5],[22,17.6,1.22,4.4,3.2,5]
  ];
  for(const [x,z,y,rx,rz,n] of groves){
    for(let i=0;i<n;i++){
      const t=(i+rnd()*.48)*tau/n,rad=.83+rnd()*.13;
      const X=x+Math.cos(t)*rx*rad,Z=z+Math.sin(t)*rz*rad;
      if(Math.abs(X-4)<3.4&&Z>-4 || (x===24&&X>24))continue;
      const kind=(x===24||z>16)?1:(rnd()<.78?0:rnd()>.24?1:3);
      tree(X,y-.39,Z,2.8+rnd()*2.8,kind);
    }
  }
  tree(26.2,4.35,2.7,13.5,2);tree(29.4,3.6,1.1,7.4,2);
  const plane=new T.PlaneGeometry(1,1);
  for(let k=0;k<4;k++){
    const mat=new T.MeshLambertMaterial({map:branchTexture(k),alphaTest:.32,side:T.DoubleSide,emissive:0x333931,emissiveIntensity:.34});
    const mesh=new T.InstancedMesh(plane,mat,clusters[k].length);
    clusters[k].forEach(([m,v],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color().setScalar(v));});
    mesh.receiveShadow=true;scene.add(mesh);
  }
}
