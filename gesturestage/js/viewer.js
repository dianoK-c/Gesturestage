import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// get project from localStorage
const project = JSON.parse(localStorage.getItem('gesturestage_project'));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// light
const light = new THREE.HemisphereLight(0xffffff, 0x444444);
scene.add(light);

camera.position.z = 5;

const loader = new GLTFLoader();

// 🔥 LOAD MODEL BASED ON TYPE
if (project.modelType === 'template') {
  loader.load(project.modelFile, (gltf) => {
    scene.add(gltf.scene);
    console.log("Template loaded ✅");
  });
}

if (project.modelType === 'upload') {
  loader.load(project.modelData, (gltf) => {
    scene.add(gltf.scene);
    console.log("Uploaded model loaded ✅");
  });
}

// animation
function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

animate();