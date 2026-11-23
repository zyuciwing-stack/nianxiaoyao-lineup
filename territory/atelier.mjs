import * as T from '../vendor/three/three.module.min.js';

export const vec = (x, y, z) => new T.Vector3(x, y, z);
export const tau = Math.PI * 2;
export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
// Batch static ornament by primitive. Windows, eaves and railings share a draw call.
export function atelier(scene) {
  const batches = new Map(), surfaces = new Map(), colors = new Map();
  const color = hex => {
    if (!colors.has(hex)) colors.set(hex, new T.Color(hex));
    return colors.get(hex);
  };
  const solid = new T.MeshStandardMaterial({roughness:.84, metalness:.09});
  const silver = new T.MeshStandardMaterial({roughness:.39,metalness:.27,side:T.DoubleSide});
  const shoulders=[.32,.89,1,.81,.43,.012], crests=[.12,.39,.61,.79,.52,.08];
  const stock = {
    box:new T.BoxGeometry(), post:new T.CylinderGeometry(1,1,1,8),
    taper:new T.CylinderGeometry(.66,1,1,7), tip:new T.ConeGeometry(1,1,8),
    orb:new T.SphereGeometry(1,16,12), jewel:new T.IcosahedronGeometry(1,1),
    scale:grid(6,5,(u,v)=>{
      const i=Math.round(v*5),x=u*2-1;
      return vec(x*shoulders[i],crests[i]*(1-Math.pow(Math.abs(x),.75)),v*2-1);
    },true)
  };
  function part(type, position, size, tint, rotation) {
    if (!batches.has(type)) batches.set(type, []);
    const q = rotation?.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...(rotation || [0,0,0])));
    batches.get(type).push([new T.Matrix4().compose(position,q,size), color(tint)]);
  }
  function block(x,y,z,w,h,d,c,rot) { part('box',vec(x,y,z),vec(w,h,d),c,rot); }
  function rod(a,b,r,c,type='post') {
    const delta=b.clone().sub(a), l=delta.length();
    if (l<.0001) return;
    part(type,a.clone().lerp(b,.5),vec(r,l,r),c,
      new T.Quaternion().setFromUnitVectors(vec(0,1,0),delta.multiplyScalar(1/l)));
  }
  function surface(key,geo,tint,material=solid) {
    if (!surfaces.has(key)) surfaces.set(key,{p:[],n:[],c:[],uv:[],i:[],material});
    const s=surfaces.get(key), offset=s.p.length/3, p=geo.attributes.position;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const n=geo.attributes.normal, v=geo.attributes.color, uv=geo.attributes.uv;
    const fallback=color(tint);
    for(let j=0;j<p.count;j++){
      s.p.push(p.getX(j),p.getY(j),p.getZ(j)); s.n.push(n.getX(j),n.getY(j),n.getZ(j));
      s.c.push(v?v.getX(j):fallback.r,v?v.getY(j):fallback.g,v?v.getZ(j):fallback.b);
      s.uv.push(uv?uv.getX(j):0,uv?uv.getY(j):0);
    }
    if(geo.index) for(const j of geo.index.array)s.i.push(j+offset);
    else for(let j=0;j<p.count;j++)s.i.push(j+offset);
    geo.dispose();
  }
  function grid(nx,ny,point,reverse=false) {
    const p=[],uv=[],indices=[];
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
      const v=point(i/nx,j/ny); p.push(v.x,v.y,v.z); uv.push(i/nx,j/ny);
      if(j<ny && i<nx){
        const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
        indices.push(...(reverse?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  function curve(points,r,c,segments=16) {
    surface('curves',new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,r,6,false),c);
  }
  function finish() {
    for(const [type,items] of batches){
      const mesh=new T.InstancedMesh(stock[type],type==='scale'?silver:solid,items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
    }
    for(const [name,s] of surfaces){
      const g=new T.BufferGeometry();
      for(const [k,v,size] of [['position',s.p,3],['normal',s.n,3],['color',s.c,3],['uv',s.uv,2]])
        g.setAttribute(k,new T.Float32BufferAttribute(v,size));
      g.setIndex(s.i);
      const mat=s.material.clone();mat.vertexColors=true;mat.side=T.DoubleSide;
      mat.onBeforeCompile=s.material.onBeforeCompile;mat.customProgramCacheKey=s.material.customProgramCacheKey;
      const mesh=new T.Mesh(g,mat); mesh.name=name; mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
    }
  }
  return {block,part,rod,curve,surface,grid,finish};
}
