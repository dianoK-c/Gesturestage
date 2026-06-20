import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const loader = new GLTFLoader();
const draco  = new DRACOLoader();
draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
loader.setDRACOLoader(draco);

export function loadModel(scene, source, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    loader.load(
      source,
      (gltf) => {
        const model = gltf.scene;

        const box    = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size   = box.getSize(new THREE.Vector3());

        model.position.sub(center);

        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0) model.scale.setScalar(2 / maxDim);

        const normalizedBox = new THREE.Box3().setFromObject(model);
        const meshes = [];

        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow    = true;
            child.receiveShadow = true;
            child.userData.originalMaterial = child.material;
            if (!child.name || child.name.trim() === '') {
              child.name = `Part_${meshes.length + 1}`;
            }
            meshes.push(child);
          }
        });

        scene.add(model);
        resolve({ model, meshes, box: normalizedBox });
      },
      (e) => { if (e.total > 0) onProgress(Math.round(e.loaded / e.total * 100)); },
      (err) => reject(new Error('Failed to load model: ' + err.message))
    );
  });
}

export function highlightMesh(mesh) {
  if (!mesh) return;
  mesh.material = new THREE.MeshStandardMaterial({
    color: 0x6c63ff, emissive: 0x6c63ff,
    emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.5,
  });
}

export function unhighlightMesh(mesh) {
  if (!mesh?.userData?.originalMaterial) return;
  mesh.material = mesh.userData.originalMaterial;
}

export function pulseMesh(mesh, time) {
  if (!mesh?.material?.emissiveIntensity === undefined) return;
  mesh.material.emissiveIntensity = 0.2 + Math.sin(time * 0.003) * 0.25 + 0.25;
}