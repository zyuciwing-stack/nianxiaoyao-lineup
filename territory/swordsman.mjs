import * as T from '../vendor/three/three.module.min.js';
import {atelier,vec as v,tau,seeded} from './atelier.mjs';

// Local units are metres. Forward is -Z, +X is the downwind side of the ridge.
export function swordsman(scene) {
  const hero=new T.Group();
  hero.rotation.y=.19;
  scene.add(hero);
  const {part,rod,curve,surface,grid,finish}=atelier(hero), random=seeded(891);
  const coal=0x171821, iron=0x292e38, silk=0x374356, edge=0x56657a, ink=0x111218;
  const gold=0xd8ae6a, brass=0x936333, red=0xa72c19, flame=0xd64822, skin=0xd99d75;
  const {sin,cos,PI,abs,pow}=Math;
  const oval=(x,y,z,w,h,d,c,r)=>part('orb',v(x,y,z),v(w,h,d),c,r);
  const line=(pts,r,c,n=16)=>curve(pts.map(a=>v(...a)),r,c,n);
  function rings(rows,c,fold=0,steps=56) {
    surface('brocade',grid(steps,rows.length-1,(u,t)=>{
      const [y,w,d,x=0,z=0]=rows[Math.round(t*(rows.length-1))],a=tau*u;
      const f=1+fold*(.7*sin(11*a+t*.75)+.3*cos(17*a-t))*(1-t*.88);
      return v(x+w*f*sin(a),y,z+d*f*cos(a));
    }),c);
  }
  // Fitted pieces along a limb, with independent start and end radii.
  function cuff(a,b,from,to,r0,r1,c){
    const p=a.clone().lerp(b,from),q=a.clone().lerp(b,to);
    const g=new T.CylinderGeometry(r1,r0,p.distanceTo(q),20);
    const rot=new T.Quaternion().setFromUnitVectors(v(0,1,0),q.clone().sub(p).normalize());
    g.applyQuaternion(rot).translate(...p.lerp(q,.5).toArray());
    surface('armour',g,c);
  }
  for(const side of [-1,1]){
    const x=side*.205, z=side*.095;
    const ankle=v(x,.12,z), knee=v(side*.175,.516,z-.042), hip=v(side*.102,.973,0);
    cuff(hip,knee,0,1,.123,.091,coal);
    oval(knee.x,.5,knee.z,.092,.105,.09,coal);
    cuff(ankle,knee,0,1,.059,.086,iron);
    oval(x,.072,z-.045,.074,.071,.141,coal,[0,-side*.28,0]);
    oval(x,.035,z-.052,.076,.034,.15,ink,[0,-side*.28,0]);
    oval(x+side*.032,.065,z-.148,.061,.046,.071,iron);
    for(let i=0;i<7;i++)cuff(ankle,knee,i*.105,i*.105+.065,.063+i*.003,.066+i*.003,i%2?iron:0x454750);
    for(const i of [0,.76,.86])cuff(ankle,knee,i,i+.037,.067+.031*i,.067+.031*i,brass);
  }
  rings([[.25,.355,.277,.081,.066],[.4,.343,.23,.055,.05],[.65,.272,.19,.014,.018],[.94,.188,.148],[1.1,.144,.116]],coal,.097,96);
  // Separate overlapping panels, edged in gold and embroidered with curled cloud motifs.
  for(let i=0;i<10;i++){
    const base=i*tau/10, hem=.255+.075*(1+cos(3*base))+.055*sin(5.5*base);
    const point=(u,t,h=0)=>{
      const a=base+(u-.5)*.715+t*.17, k=1-t;
      const f=.017*sin(8*u+.6*t)*k+.014*u+h;
      return v((.176+.208*k+f)*sin(a)+.091*k*k,hem+(1.094-hem)*t+.07*k*pow(2*u-1,2),
        (.133+.164*k+f)*cos(a)+.075*k*k);
    };
    surface('skirt',grid(14,15,point),[iron,silk,iron,0x243040,0x495264][i%5]);
    const trim=(p,q,c)=>surface('skirt',grid(16,1,(u,t)=>point(u,p+(q-p)*t,.002)),c);
    trim(.014,.036,brass);trim(.05,.056,gold);
    curve(Array.from({length:8},(_,j)=>point(.982,j/7,.003)),.0026,brass,12);
    if(i%2===0)for(const s of [-1,1]){
      curve(Array.from({length:24},(_,j)=>{
        const a=j*.315,r=.19*(1-j/27);
        return point(.5+s*(.21+r*sin(a)),.157-r*.36*cos(a),.004);
      }),.0027,gold,28);
      curve([point(.5,.075,.004),point(.5+s*.12,.16,.004),point(.5,.29,.004)],.0027,brass);
    }
  }
  rings([[.97,.175,.141],[1.13,.146,.108],[1.27,.178,.122],[1.41,.222,.137],[1.48,.232,.121],[1.55,.126,.086],[1.56,.06,.065]],silk,.035);
  rings([[1.467,.237,.145],[1.51,.211,.136],[1.555,.119,.102],[1.56,.07,.081]],coal);
  for(const s of [-1,1]){
    // Wide, crossing lapels, cut to follow the chest.
    const lapel=(u,t)=>v(s*(.105-.25*t+.066*u),1.536-.409*t,-.113-.034*sin(t*PI)+.05*(u-.5)*cos(t*PI)-s*.006);
    surface('lapels',grid(4,12,lapel),iron);
    curve(Array.from({length:12},(_,i)=>lapel(0,i/11)),.005,gold);
    const shoulder=v(.224*s,1.431,0),elbow=v(s*.311,1.173,.044),wrist=v(s*.357,.964,-.076);
    oval(shoulder.x,1.403,0,.095,.09,.122,iron);
    cuff(shoulder,elbow,0,1.04,.102,.085,silk);
    for(let i=0;i<4;i++)cuff(shoulder,elbow,.35+.14*i,.51+.14*i,.108-.004*i,.082, i%2?silk:iron);
    oval(elbow.x,elbow.y,elbow.z,.083,.083,.081,iron);
    cuff(elbow,wrist,0,1,.081,.048,iron);
    for(let j=0;j<5;j++)cuff(elbow,wrist,j*.185,j*.185+.14,.088-.007*j,.081-.007*j,j%2?coal:0x3b4048);
    for(const t of [.05,.2,.8,.87])cuff(elbow,wrist,t,t+.041,.09-.035*t,.09-.035*t,gold);
    for(let j=0;j<3;j++){
      const at=shoulder.clone().lerp(elbow,.05+.156*j);
      const w=.128-j*.005, d=.148-j*.008;
      oval(at.x,at.y,at.z,w,.071,d,j===0?0x464956:iron,[0,0,-s*.27]);
      for(const a of [-1,1]){
        const rim=[];
        for(let k=0;k<=14;k++){
          const t=k/14*PI;
          rim.push(v(at.x+s*w*cos(t),at.y-.022-.03*cos(t),at.z+a*d*sin(t)));
        }
        curve(rim,.005,j===0?gold:brass);
      }
      oval(at.x+s*w,at.y-.028,at.z,.009,.011,.012,gold);
    }
    oval(wrist.x,.92,-.096,.048,.073,.053,0x442d29,[.3,0,0]);
    for(let j=0;j<4;j++)oval(wrist.x-s*.015,.954-j*.02,-.131,.036,.014,.023,0x815039);
    oval(wrist.x-s*.04,.94,-.109,.019,.041,.022,skin,[.4,0,s*.35]);
  }
  rings([[1.006,.191,.162],[1.048,.177,.15],[1.115,.165,.137],[1.139,.158,.13]],0x4c3029);
  for(const y of [1.023,1.112]){
    const w=y<1.1?.19:.17;
    rings([[y,w,w-.026],[y+.014,w-.003,w-.027]],gold);
  }
  for(let i=0;i<16;i++){
    const a=i*tau/16;
    part('box',v(.18*sin(a),1.071,.151*cos(a)),v(.052,.054,.015),brass,[0,a,0]);
    part('jewel',v(.19*sin(a),1.071,.161*cos(a)),v(.018,.021,.01),i%4?gold:0x70b19d,[0,a,0]);
  }
  for(let j=0;j<3;j++)line([[.026,1.056,-.167],[.135,.933-j*.035,-.18],[.198,1.042,-.035]],.0035,j===1?red:gold);
  oval(.135,.857,-.19,.037,.049,.017,0x6eaa98);
  line([[.135,.82,-.19],[.165,.73,-.208],[.201,.634,-.236]],.012,red);
  // Long jian with a raised central ridge, two bevels, cloud guard, grip and pommel.
  const hand=v(-.357,.919,-.108),axis=v(-.735,-.659,-.16).normalize(),cross=v(.66,-.74,0).normalize();
  const q=(t,w=0,d=0)=>hand.clone().addScaledVector(axis,t).addScaledVector(cross,w).addScaledVector(v(0,0,1),d);
  rod(q(-.187),q(.104),.017,coal);
  for(let j=0;j<10;j++)rod(q(-.18+j*.027),q(-.175+j*.027),.0185,brass);
  part('jewel',q(-.205),v(.032,.034,.028),gold);
  for(const s of [-1,1]){
    curve([q(.106),q(.08,.061*s),q(.088,.092*s),q(.115,.105*s)],.015,brass);
    curve([q(.082),q(.063,.065*s),q(.075,.093*s)],.004,gold);
    for(const side of [-1,1]){
      const blade=grid(1,4,(u,t)=>q([.1,.163,.88,1.076,1.19][t*4],
        s*u*[.025,.032,.024,.018,0][4*t],side*(1-u)*.009*(1-t*.8)));
      surface('blade',blade,s>0?0xfffcee:0x8194a6,new T.MeshBasicMaterial());
    }
    curve([q(.135,.03*s),q(.88,.024*s),q(1.076,.018*s),q(1.19)],.0018,0xfffbed);
  }
  part('jewel',q(.11),v(.038,.04,.026),gold);
  part('jewel',q(.11,0,.026),v(.015,.014,.009),0x356a64);
  const pom=q(-.202);
  curve([pom,pom.clone().add(v(-.05,-.048,.12)),v(-.315,.85,.21),v(-.286,.735,.284)],.0047,red);
  for(let i=0;i<3;i++)oval(-.286,.742-i*.015,.284,.013,.012,.014,i%2?gold:red);
  for(let i=0;i<15;i++)line([[-.286,.709,.284],[-.268+random()*.024,.615,.322+random()*.015],[-.234+random()*.067,.527+random()*.028,.342+random()*.02]],.0037,i%2?red:flame,9);
  // Masked face, hairline, crown, topknot and hairpin.
  oval(0,1.562,0,.071,.112,.066,skin);
  rings([[1.578,.037,.039,0,-.052],[1.61,.075,.077,0,-.029],[1.681,.099,.099,0,-.013],
    [1.742,.105,.105],[1.81,.102,.098],[1.858,.063,.066]],skin);
  oval(0,1.741,.035,.121,.15,.116,ink);
  oval(0,1.798,.003,.115,.099,.127,ink);
  for(const s of [-1,1]){
    oval(s*.098,1.686,.005,.017,.029,.023,skin);
    oval(s*.104,1.657,.004,.0075,.011,.008,gold);
    // The planes of the brow slope back towards the temples.
    const brow=(u,t)=>v(s*(.012+.072*u),1.723+.012*sin(u*2.3)+(.008*t-.003)*(1-u*u),
      -.111+.037*u*u+.005*u);
    surface('brows',grid(20,2,brow),ink);
    const eye=(u,t)=>v(s*(.015+.056*u),1.702+.013*u+.003*sin(PI*u)+.012*(t-.5)*sin(PI*u),-.112+.026*u*u+.005*u);
    surface('eyes',grid(18,4,eye),0xf4ded0);
    oval(s*.04,1.71,-.106,.007,.006,.003,0x37211c);
    oval(s*.038,1.712,-.11,.0015,.0014,.001,0xffedc8);
    curve(Array.from({length:12},(_,i)=>eye(i/11,1)),.0023,ink);
    line([[s*.014,1.78,-.114],[s*.081,1.768,-.079],[s*.098,1.676,-.054],[s*.131,1.557,-.027]],.009,ink);
    for(let j=0;j<8;j++){
      const x=s*(.012+.012*j);
      line([[x,1.77-j*.002,-.118+.0012*j*j],[x*1.12,1.827,-.115+.001*j*j],[x*.8,1.886,-.031],[x*.44,1.893,.043]],.0064,j%3?ink:0x2d2a2c);
    }
    for(let j=0;j<5;j++){
      const strand=new T.CatmullRomCurve3([v(.02*s,1.838,-.12),v((.081+.005*j)*s,1.765,-.087+.004*j),
        v((.091+.006*j)*s,1.698,-.067+.002*j),v((.11+.007*j)*s,1.622+.01*j,-.028+.006*j),
        v(.19*s+.085,1.532+.03*j,.096+.007*j)]);
      surface('hair',grid(26,5,(u,t)=>strand.getPoint(u).add(v(.006*sin(t*tau),0,.005*cos(t*tau)).multiplyScalar(1-u*u))),j%2?coal:ink);
    }
  }
  rings([[1.566,.052,.061,0,-.032],[1.61,.089,.099,0,-.023],[1.664,.105,.123,0,-.009],[1.684,.103,.123,0,-.007]],coal);
  line([[-.103,1.678,-.024],[-.063,1.679,-.111],[0,1.694,-.139],[.063,1.679,-.111],[.103,1.678,-.024]],.004,brass);
  for(let j=0;j<4;j++)line([[-.083,1.652-j*.014,-.072],[0,1.667-j*.018,-.135+j*.003],[.083,1.652-j*.014,-.072]],.0023,iron);
  oval(0,1.915,.046,.073,.065,.08,ink);
  for(let i=0;i<8;i++)oval(.055*cos(i*tau/8),1.922,.046+.063*sin(i*tau/8),.024,.054,.023,i%2?coal:ink,[.32,0,.25]);
  rings([[1.866,.062,.054,0,.041],[1.884,.058,.052,0,.04]],gold);
  rod(v(-.163,1.899,.046),v(.157,1.872,.044),.006,brass);
  oval(.153,1.872,.044,.017,.014,.014,gold);
  for(let j=0;j<5;j++)oval(0,1.526+.013*j,-.002,.18-j*.014,.053,.159-j*.01,j%2?0x7a2019:red,[.06,0,.126*sin(j*2)]);
  // Swept hair has individual, tapered strands. Keep the ends off the shoulders.
  for(let j=0;j<42;j++){
    const a=random()*tau,r=random()*.052,h=random(),k=random();
    const path=new T.CatmullRomCurve3([v(r*sin(a),1.864+r*cos(a),.068),
      v(.026+r*sin(a),1.766+r*cos(a),.193),v(.206+.1*h,1.69+r*cos(a)*1.5,.25+r*sin(a)),
      v(.368+.13*h,1.645+.14*k,.298+r*sin(a)),v(.51+.27*h,1.521+.22*k,.31+r*sin(a)*2)]);
    const g=grid(24,5,(u,t)=>{
      const w=(.003+.011*h)*(1-u*u);
      return path.getPoint(u).add(v(0,w*sin(t*tau),w*cos(t*tau)));
    });
    surface('hair',g,[ink,coal,0x30272a,ink,0x433437][j%5]);
  }
  finish();

  // Warp and weft share a surface. Anchor the cloth at the collar and send travelling
  // waves down the free edge, so both faces match from every camera direction.
  const fabrics=[];
  function cloth(nx,ny,point,tint) {
    const g=grid(nx,ny,(u,t)=>point(u,t,0)),color=[];
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
      const c=new T.Color(tint(x,y)).multiplyScalar(.92+.1*random());
      color.push(c.r,c.g,c.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.86}));
    mesh.frustumCulled=false;hero.add(mesh);
    fabrics.push(time=>{
      const p=g.attributes.position;
      for(let j=0,i=0;j<=ny;j++)for(let k=0;k<=nx;k++,i++){
        const a=point(k/nx,j/ny,time);p.setXYZ(i,a.x,a.y,a.z);
      }
      p.needsUpdate=true;g.computeVertexNormals();
    });
  }
  cloth(88,76,(u,t,time)=>{
    const b=2*u-1, fold=sin(32*u+2.6*t-time*.75*t)+.35*sin(69*u-4*t+time*t);
    const flutter=sin(8*t-time*1.74+1.7*b);
    return v(b*(.203+.24*t)+.997*pow(t,1.54)+.049*t*flutter,
      1.505-.062*b*b-1.67*t+1.08*t*t+.24*b*t+t*(.067*fold+.069*flutter+.036*sin(u*17))+.06*pow(t,7)*sin(29*u),
      .08+.076*(1-b*b)+.58*t+.063*fold*(.13+t)+.087*flutter*t+.14*b*t);
  },(x,y)=>{
    const seam=Math.min(x,88-x,76-y);
    if(seam===1||seam===5)return seam===1?brass:0xb39c75;
    if(seam<5)return seam===3&&(x+y)%4===0?gold:coal;
    if(y===65+Math.round(3*sin(x*.43))||y===65-Math.round(3*sin(x*.43)))return 0x7b6a53;
    return 0x293440;
  });
  for(let i=0;i<2;i++)cloth(64,6,(u,t,time)=>{
    const f=sin(u*10-time*2.23+i), twist=sin(u*6+time*1.3+i);
    const w=(t-.5)*(.119-.054*u)*(1-.84*pow(u,9));
    return v(.091+u*(1.39-.19*i)+.056*(t-.5)*pow(u,8),
      1.542+.1*u*f+w*cos(twist)+u*(.092-.217*i)-.09*sin(4*u),
      .076+u*(.38+.17*i)+.101*sin(7*u-time*1.83)*u+w*sin(twist)+.025*i);
  },(x,y)=>y===0||y===6?flame:i?0x97201a:0xc1351a);
  return time=>fabrics.forEach(update=>update(time));
}
