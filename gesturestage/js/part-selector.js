import * as THREE from 'three';

export function createPartSelector(canvas, camera, meshes, onSelect) {
  const raycaster = new THREE.Raycaster();
  const mouse     = new THREE.Vector2();
  let mouseDownPos = { x: 0, y: 0 };
  let isDragging   = false;

  function onMouseDown(e) {
    mouseDownPos = { x: e.clientX, y: e.clientY };
    isDragging   = false;
  }

  function onMouseMove(e) {
    const dx = e.clientX - mouseDownPos.x;
    const dy = e.clientY - mouseDownPos.y;
    if (Math.sqrt(dx * dx + dy * dy) > 5) isDragging = true;
  }

  function onMouseUp(e) {
    if (isDragging) return;
    const rect = canvas.getBoundingClientRect();
    mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(meshes, true);

    if (hits.length > 0) {
      let hit = hits[0].object;
      while (hit.parent && !hit.isMesh) hit = hit.parent;
      onSelect(hit);
    }
  }

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup',   onMouseUp);

  return {
    destroy() {
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseup',   onMouseUp);
    }
  };
}