import * as THREE from "./vendor/three/three.module.min.js";

// This portrait is a single textured primitive in an embedded, self-contained GLB.
async function readPortrait() {
  const response = await fetch(new URL("./assets/zhang-he/zhang-he.glb", import.meta.url));
  if (!response.ok) throw new Error("portrait unavailable");
  const data = await response.arrayBuffer();
  const view = new DataView(data);
  const jsonLength = view.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, jsonLength)));
  const base = 28 + jsonLength;
  const primitive = doc.meshes[0].primitives[0];
  const geometry = new THREE.BufferGeometry();
  function attribute(id, count) {
    const accessor = doc.accessors[id];
    const item = doc.bufferViews[accessor.bufferView];
    const ArrayType = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array}[accessor.componentType];
    const values = new ArrayType(data, base + (item.byteOffset || 0) + (accessor.byteOffset || 0), accessor.count * count);
    return new THREE.BufferAttribute(values, count);
  }
  geometry.setAttribute("position", attribute(primitive.attributes.POSITION, 3));
  geometry.setAttribute("normal", attribute(primitive.attributes.NORMAL, 3));
  geometry.setAttribute("uv", attribute(primitive.attributes.TEXCOORD_0, 2));
  geometry.setIndex(attribute(primitive.indices, 1));
  geometry.computeBoundingBox();
  const pic = doc.bufferViews[doc.images[0].bufferView];
  const url = URL.createObjectURL(new Blob([new Uint8Array(data, base + pic.byteOffset, pic.byteLength)], {type: doc.images[0].mimeType}));
  try {
    const texture = await new THREE.TextureLoader().loadAsync(url);
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({map:texture, roughness:.94, side:THREE.DoubleSide});
    return new THREE.Mesh(geometry, material);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function createPortraitViewer(canvas) {
  const hero = await readPortrait();
  const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const world = new THREE.Scene();
  world.add(new THREE.HemisphereLight(0xfff7e9, 0xd3dee3, 1.75));
  const softbox = new THREE.DirectionalLight(0xfff7e9, .93);
  softbox.position.set(-2, 3, 4);
  const rim = new THREE.DirectionalLight(0xd1eeff, .86);
  rim.position.set(2, 2.4, -2.7);
  world.add(softbox, rim);
  const pivot = new THREE.Group();
  const bounds = hero.geometry.boundingBox;
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 2 / (bounds.max.y - bounds.min.y);
  hero.scale.setScalar(scale);
  hero.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  pivot.add(hero);
  world.add(pivot);
  const camera = new THREE.OrthographicCamera(-1, 1, 2.16, -.10, .1, 20);
  camera.position.set(0, .02, 4);
  camera.lookAt(0, 0, 0);
  let yaw=0, raf=0, last=0, active=false, spin=true, drag=null;
  let observed=null;
  function paint() {
    pivot.rotation.y=yaw;
    renderer.render(world,camera);
  }
  function frame(t) {
    raf=0;
    if (!active || !spin || drag !== null) return;
    if (last) yaw += Math.min((t-last)/1000,.1)*.23;
    last=t;
    paint();
    raf=requestAnimationFrame(frame);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    raf=0; last=0;
    if (active && spin && drag === null) raf=requestAnimationFrame(frame);
  }
  function fit() {
    if (!active) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const halfWidth = 1.13 * rect.width / Math.max(rect.height, 1);
    camera.left=-halfWidth; camera.right=halfWidth;
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height, false);
    paint();
  }
  canvas.addEventListener("pointerdown", e => {
    if (!active) return;
    drag={id:e.pointerId,x:e.clientX,angle:yaw};
    canvas.setPointerCapture(e.pointerId);
    schedule();
  });
  canvas.addEventListener("pointermove", e => {
    if (drag?.id !== e.pointerId) return;
    yaw = drag.angle + (e.clientX-drag.x)*.014;
    paint();
  });
  function release(e) {
    if (drag?.id !== e.pointerId) return;
    drag=null; schedule();
  }
  canvas.addEventListener("lostpointercapture",release);
  canvas.addEventListener("pointerup",release);
  canvas.addEventListener("pointercancel",release);
  return {
    show(rotate) {
      active=true; spin=rotate; yaw=0; drag=null;
      observed ||= new ResizeObserver(fit); observed.observe(canvas.parentElement);
      fit(); schedule();
    },
    setSpin(value) { spin=value; schedule(); },
    front() { yaw=0; paint(); },
    turn(delta) { yaw+=delta; paint(); },
    stop() { active=false; drag=null; observed?.disconnect(); schedule(); }
  };
}
