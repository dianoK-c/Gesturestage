/**
 * three-setup.js — GestureStage 3D scene foundation
 *
 * This module creates and owns everything Three.js needs:
 *   Scene, Camera, Renderer, Lights, OrbitControls, Animation loop
 *
 * ONE function is exported: createScene(canvas)
 * It returns the objects that HTML pages need to interact with the 3D world.
 *
 * WHY a separate module?
 *   Three HTML pages (train, present, viewer) all need the exact same
 *   scene setup. Without this module, you'd copy-paste 80 lines into
 *   each page. A bug fix would need to be applied 3 times. Bad pattern.
 *   One module = fix once, works everywhere.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * createScene — build a complete Three.js environment attached to a canvas.
 *
 * @param {HTMLCanvasElement} canvas  — the <canvas> element to draw into
 * @returns {object}  scene, camera, controls, fitCameraToModel, setAnimateCallback
 */
export function createScene(canvas) {

  // ── 1. RENDERER ──────────────────────────────────────────
  //
  // The Renderer is the bridge between Three.js and your GPU.
  // It takes the scene + camera and paints pixels onto the canvas.
  //
  // antialias: true  → smooth edges (costs a little GPU, worth it)
  // alpha: true      → transparent background (so CSS background shows through)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });

  // Match the canvas size to the actual screen pixel density.
  // On a Retina / high-DPI screen, devicePixelRatio is 2.
  // Without this line, the 3D scene looks blurry on those screens.
  renderer.setPixelRatio(window.devicePixelRatio);

  // Set initial size to match the canvas element's layout size
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

  // Better shadows and color rendering
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace  = THREE.SRGBColorSpace;
  renderer.toneMapping       = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;


  // ── 2. SCENE ─────────────────────────────────────────────
  //
  // The Scene is the container for everything 3D.
  // Lights, models, helper objects — all go into the scene.
  // Think of it as the "world".

  const scene = new THREE.Scene();

  // Fog makes distant objects fade to the background color.
  // This makes the 3D feel more real and hides the hard edge of the model.
  // Parameters: color, near distance, far distance
  scene.fog = new THREE.FogExp2(0x0a0a0f, 0.035);


  // ── 3. CAMERA ────────────────────────────────────────────
  //
  // PerspectiveCamera = the normal human-eye view (things farther away look smaller).
  //
  // Arguments:
  //   fov    = 45  → field of view in degrees (45 = natural, 90 = fish-eye)
  //   aspect = ?   → width/height ratio (updated on resize)
  //   near   = 0.1 → anything closer than this is clipped (invisible)
  //   far    = 100 → anything farther than this is clipped (invisible)
  //
  // You must set near/far to reasonable values or z-fighting artifacts appear.

  const aspect = canvas.clientWidth / canvas.clientHeight || 1;
  const camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);

  // Start the camera at a sensible default position.
  // fitCameraToModel() will move it once the model loads.
  camera.position.set(0, 1, 5);
  camera.lookAt(0, 0, 0);   // Point camera at the center of the world


  // ── 4. LIGHTS ────────────────────────────────────────────
  //
  // Without lights, everything is black. Three.js has several light types:
  //
  // AmbientLight     → illuminates everything equally, no shadows (base fill)
  // DirectionalLight → like the sun, parallel rays, creates shadows
  // PointLight       → like a light bulb, radiates in all directions
  //
  // We use a 3-light rig — standard in photography and 3D:
  //   Key light   → main light, from upper-left
  //   Fill light  → softer, from upper-right, reduces harsh shadows
  //   Rim/back    → from behind, separates model from background

  // Ambient — prevents the dark side from being pure black
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(ambientLight);

  // Key light — main illumination
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
  keyLight.position.set(3, 5, 3);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width  = 2048;  // shadow quality
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 0.1;
  keyLight.shadow.camera.far  = 30;
  scene.add(keyLight);

  // Fill light — softer, other side
  const fillLight = new THREE.DirectionalLight(0x8899ff, 0.6);
  fillLight.position.set(-3, 2, 1);
  scene.add(fillLight);

  // Rim light — from behind, purple tint to match app theme
  const rimLight = new THREE.DirectionalLight(0x6c63ff, 0.8);
  rimLight.position.set(0, 3, -4);
  scene.add(rimLight);


  // ── 5. ORBIT CONTROLS ────────────────────────────────────
  //
  // OrbitControls lets the user rotate, zoom, and pan the camera
  // using mouse drag or touch. It needs both the camera and the
  // canvas element (to listen for mouse events).
  //
  // Pages control whether this is active:
  //   train.html:   controls.enabled = true  (user needs to rotate manually)
  //   present.html: controls.enabled = false (gestures control rotation instead)
  //   viewer.html:  controls.enabled = true  (judges use mouse)

  const controls = new OrbitControls(camera, canvas);

  // Smooth deceleration when you release the mouse
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  // Limit how close/far the user can zoom
  controls.minDistance = 0.5;
  controls.maxDistance = 20;

  // Prevent flipping the model upside down
  controls.maxPolarAngle = Math.PI * 0.85;

  // Disable panning — keep focus on the model center
  controls.enablePan = false;


  // ── 6. ANIMATION CALLBACK ────────────────────────────────
  //
  // The render loop (below) runs 60 times per second.
  // Each HTML page needs to inject its own logic into this loop —
  // present.html rotates the model, gesture code updates rotation, etc.
  //
  // We use a simple callback pattern:
  //   - animateCallback starts as null (no-op)
  //   - setAnimateCallback(fn) lets a page register its function
  //   - Every frame, if animateCallback exists, it gets called

  let animateCallback = null;

  function setAnimateCallback(fn) {
    animateCallback = fn;
  }


  // ── 7. RENDER LOOP ───────────────────────────────────────
  //
  // requestAnimationFrame is a browser API that calls a function
  // right before the next screen repaint — typically 60 times/second.
  // This is how ALL browser animations work.
  //
  // The loop:
  //   1. Handle resize if window size changed
  //   2. Run whatever the page registered as its callback
  //   3. Update orbit controls (applies damping smoothly)
  //   4. Render the scene from the camera's point of view
  //   5. Ask the browser to call this function again next frame

  function animate() {
    requestAnimationFrame(animate);   // Schedule next frame

    handleResize();                   // Keep canvas sharp on resize

    if (animateCallback) {
      animateCallback();              // Run page-specific logic (rotation, gestures)
    }

    controls.update();                // Apply damping to orbit controls

    renderer.render(scene, camera);   // Draw the frame
  }

  animate(); // Kick off the loop — it runs forever until the tab closes


  // ── 8. RESIZE HANDLER ────────────────────────────────────
  //
  // When the browser window changes size, the canvas CSS layout size changes
  // but the renderer doesn't know about it automatically.
  // We check every frame and update if needed.
  //
  // Why check every frame instead of listening to window 'resize' event?
  // Because CSS layout changes (sidebar opening, etc.) can change the canvas
  // size without triggering a window resize event. Checking every frame
  // catches all cases cheaply.

  function handleResize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    // Only update if the size actually changed — avoid unnecessary work
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();  // Must call this after changing aspect
    }
  }


  // ── 9. fitCameraToModel ───────────────────────────────────
  //
  // After a 3D model loads, we don't know how big it is — a model of a
  // microchip is tiny, a model of a building is huge. This function
  // calculates the model's bounding box and moves the camera to a
  // position that fits the whole model in view.
  //
  // @param {THREE.Box3} box  — bounding box of the loaded model
  //                            (model-loader.js calculates and passes this)

  function fitCameraToModel(box) {
    // Get the center and size of the model's bounding box
    const center = new THREE.Vector3();
    const size   = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    // The largest dimension tells us how far away the camera needs to be
    const maxDim = Math.max(size.x, size.y, size.z);

    // Calculate distance using the camera's field of view
    // tan(fov/2) = (maxDim/2) / distance → distance = (maxDim/2) / tan(fov/2)
    const fovRad   = (camera.fov * Math.PI) / 180;
    const distance = (maxDim / 2) / Math.tan(fovRad / 2);

    // Position camera above and in front of the model center
    // multiply by 1.5 for breathing room
    const dir = new THREE.Vector3(0.4, 0.3, 1).normalize();
    camera.position.copy(center).addScaledVector(dir, distance * 1.5);
    camera.lookAt(center);

    // Point orbit controls at the model center too
    controls.target.copy(center);
    controls.update();

    // Update near/far clipping planes based on model size
    // This prevents z-fighting on very small or very large models
    camera.near = distance * 0.01;
    camera.far  = distance * 10;
    camera.updateProjectionMatrix();
  }


  // ── 10. RETURN ───────────────────────────────────────────
  //
  // We return only what the HTML pages need.
  // The renderer stays private — pages never need to touch it directly.

  return {
    scene,               // Add objects to the world
    camera,              // Read position, used by raycasting in present.html
    controls,            // Enable/disable mouse orbit
    fitCameraToModel,    // Call after model loads
    setAnimateCallback,  // Register per-frame logic
  };
}