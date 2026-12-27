<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<title>Мини VR-чат</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #111; font-family: sans-serif; color: #fff; }
  canvas { display: block; }
  #menu { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; background: #111d; z-index: 10; }
  #menu button { font-size: 20px; padding: 14px 28px; border-radius: 12px; border: 0; }
  #pad { position: fixed; bottom: 16px; left: 0; right: 0; display: none; justify-content: space-between; padding: 0 16px; z-index: 5; }
  #pad .col { display: flex; flex-direction: column; gap: 10px; }
  #pad button { width: 84px; height: 84px; font-size: 18px; border-radius: 50%; border: 0; background: #ffffff55; color: #fff; touch-action: none; }
  #cam { position: fixed; top: 8px; right: 8px; width: 120px; opacity: .6; display: none; z-index: 5; transform: scaleX(-1); }
  #status { position: fixed; top: 8px; left: 8px; font-size: 13px; z-index: 5; }
</style>
</head>
<body>
<div id="menu">
  <h2>Мини VR-чат</h2>
  <button id="btnPhone">Обычный телефон: кнопки</button>
  <button id="btnVR">VR-бокс: трекинг рук</button>
</div>
<div id="status"></div>
<video id="cam" playsinline muted></video>
<div id="pad">
  <div class="col">
    <button id="bFwd">Вперёд</button>
    <button id="bBack">Назад</button>
  </div>
  <div class="col">
    <button id="bWaveL">Левая рука</button>
    <button id="bWaveR">Правая рука</button>
  </div>
</div>

<script type="importmap">
{ "imports": { "three": "https://unpkg.com/three@0.160.0/build/three.module.js" } }
</script>
<script type="module">
import * as THREE from 'three';

// ---------- сцена ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fc7ff);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.HemisphereLight(0xffffff, 0x556677, 1.1));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x66aa66 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
scene.add(new THREE.GridHelper(60, 60, 0x447744, 0x447744));

// ---------- человечек ----------
function makeAvatar(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 20), mat);
  body.scale.set(1, 1.4, 0.7);
  body.position.y = 1.0;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffd9b3 }));
  head.position.y = 1.6;
  const handMat = new THREE.MeshStandardMaterial({ color: 0xffd9b3 });
  const lh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), handMat);
  const rh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), handMat);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), eyeMat);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), eyeMat);
  eyeL.position.set(-0.08, 1.63, -0.19);
  eyeR.position.set(0.08, 1.63, -0.19);
  g.add(body, head, eyeL, eyeR, lh, rh);
  g.userData = { lh, rh };
  return g;
}

// ---------- состояние ----------
const me = { x: 0, z: 0, ry: 0, lh: [-0.4, 1.0, 0.3], rh: [0.4, 1.0, 0.3] };
const keys = { fwd: false, back: false, waveL: false, waveR: false };
const others = new Map(); // id -> { group, state, pc, audioEl }
let myId = null;
let ws = null;
let localStream = null;
const statusEl = document.getElementById('status');
const setStatus = (t) => { statusEl.textContent = t; };
