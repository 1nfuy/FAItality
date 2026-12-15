import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createTextures } from './textures';
import { createBuilding } from './building';
import { createEnvironment } from './environment';
import { Sfx } from './audio';
import { Game } from './game';

const app = document.getElementById('app')!;

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

// ---------------------------------------------------------------------------
// Scene & textures
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbcd3e8);
scene.fog = new THREE.Fog(0xc3d6ea, 100, 380);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 900);
camera.position.set(-6, 36, 70);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0.5, 0.5, 14.5);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 14;
controls.maxDistance = 92;
controls.minPolarAngle = 0.28;
controls.maxPolarAngle = 1.44;
controls.screenSpacePanning = false;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.update();

const tex = createTextures();

// environment map generated from the procedural sky (gives glass & metal real reflections)
{
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.MeshBasicMaterial({ map: tex.skyMap, side: THREE.BackSide }),
  );
  envScene.add(envSky);
  const envGround = new THREE.Mesh(
    new THREE.CircleGeometry(45, 24),
    new THREE.MeshBasicMaterial({ color: 0x9a978f }),
  );
  envGround.rotation.x = -Math.PI / 2;
  envGround.position.y = -2;
  envScene.add(envGround);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.75;
  pmrem.dispose();
}

// ---------------------------------------------------------------------------
// Lighting
// ---------------------------------------------------------------------------
const hemi = new THREE.HemisphereLight(0xcfe2f8, 0x8a8272, 1.05);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff2dc, 2.9);
sun.position.set(-34, 50, 44);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -62;
sun.shadow.camera.right = 62;
sun.shadow.camera.top = 56;
sun.shadow.camera.bottom = -56;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 180;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.target.position.set(0, 0, 16);
scene.add(sun, sun.target);

const fill = new THREE.DirectionalLight(0xbfd8ff, 0.35);
fill.position.set(30, 20, -20);
scene.add(fill);

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
const env = createEnvironment(tex);
scene.add(env.group);

const building = createBuilding(tex);
scene.add(building.group);

// ---------------------------------------------------------------------------
// Game
// ---------------------------------------------------------------------------
const sfx = new Sfx();
const game = new Game({
  scene,
  camera,
  dom: renderer.domElement,
  controls,
  tex,
  sfx,
});

// clamp orbit target to the campus area
function clampTarget() {
  const t = controls.target;
  t.x = THREE.MathUtils.clamp(t.x, -42, 42);
  t.y = THREE.MathUtils.clamp(t.y, 0, 9);
  t.z = THREE.MathUtils.clamp(t.z, 6, 42);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastNow = performance.now();
let elapsed = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min((now - lastNow) / 1000, 0.1);
  lastNow = now;
  elapsed += dt;
  const t = elapsed;
  controls.update();
  clampTarget();
  building.update(t);
  env.update(t);
  game.update(dt);
  renderer.render(scene, camera);
});

// expose for debugging / automated checks
(window as unknown as { __game?: Game; __scene?: THREE.Scene; __camera?: THREE.Camera; __controls?: OrbitControls }).__game = game;
(window as unknown as { __scene?: THREE.Scene }).__scene = scene;
(window as unknown as { __camera?: THREE.Camera }).__camera = camera;
(window as unknown as { __controls?: OrbitControls }).__controls = controls;
(window as unknown as { __ready?: boolean }).__ready = true;
