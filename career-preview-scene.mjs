import * as THREE from "./vendor/three/three.module.min.js";
import { buildCareerModel } from "./career-models.mjs";

const frontAngle = -0.36;

export function createCareerScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  const light = new THREE.DirectionalLight(0xffe2b7, 3.1);
  light.position.set(-3, 5, 4);
  const fill = new THREE.DirectionalLight(0xc2ecf7, 1.15);
  fill.position.set(3, 1, 5);
  const rim = new THREE.DirectionalLight(0x9be2cf, 2.3);
  rim.position.set(3, 3, -4);
  scene.add(new THREE.HemisphereLight(0xe4ead8, 0x536065, 1.8), light, fill, rim);

  let figure;
  let careerName;
  let bounds;
  let visible = false;
  let still = false;
  let frame = 0;
  let previous = 0;

  function draw() {
    renderer.render(scene, camera);
  }

  function resize(width, height) {
    if (width < 1 || height < 1 || !bounds) return;
    const aspect = width / height;
    const halfHeight = (bounds.max.y - bounds.min.y) * 0.57;
    const radius = Math.hypot(
      Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x)),
      Math.max(Math.abs(bounds.min.z), Math.abs(bounds.max.z))
    );
    const size = Math.max(halfHeight, radius * 1.08 / aspect);
    const centerY = (bounds.min.y + bounds.max.y) / 2;
    camera.left = -size * aspect;
    camera.right = size * aspect;
    camera.top = size;
    camera.bottom = -size;
    camera.position.set(0, centerY + 0.84, 6);
    camera.lookAt(0, centerY, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }

  function stopRotation() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  }

  function rotate(now) {
    if (previous) figure.model.rotation.y += Math.min(now - previous, 40) * 0.00084;
    previous = now;
    draw();
    frame = requestAnimationFrame(rotate);
  }

  function setReducedMotion(value) {
    still = value;
    stopRotation();
    if (!visible) return;
    if (still) {
      figure.model.rotation.y = frontAngle;
      draw();
    } else {
      frame = requestAnimationFrame(rotate);
    }
  }

  function disposeModel(model) {
    const materials = new Set();
    const geometries = new Set();
    model.traverse(part => {
      if (!part.isMesh) return;
      geometries.add(part.geometry);
      for (const material of [].concat(part.material)) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  return {
    show(career, width, height, reducedMotion) {
      if (career !== careerName) {
        const next = buildCareerModel(THREE, career);
        if (!next) return null;
        if (figure) {
          scene.remove(figure.model);
          disposeModel(figure.model);
        }
        figure = next;
        careerName = career;
        scene.add(figure.model);
        bounds = new THREE.Box3().setFromObject(figure.model, true);
      }
      figure.model.rotation.y = frontAngle;
      visible = true;
      resize(width, height);
      setReducedMotion(reducedMotion);
      return { accent: "#" + new THREE.Color(figure.accent).getHexString(), motif: figure.motif };
    },
    resize,
    setReducedMotion,
    stop() {
      visible = false;
      stopRotation();
    }
  };
}
