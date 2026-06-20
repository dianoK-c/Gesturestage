// train.js — Annotation page logic
import { loadProject, saveProject }        from './storage.js';
import { createScene }                     from './three-setup.js';
import { loadModel, highlightMesh, unhighlightMesh } from './model-loader.js';
import * as THREE from 'three';

// ── Load project ──────────────────────────────────────────────────────────────
const project = loadProject();
if (!project) { window.location.href = 'index.html'; }

// ── DOM refs ──────────────────────────────────────────────────────────────────
const noSelectionEl    = document.getElementById('no-selection');
const partEditorEl     = document.getElementById('part-editor');
const partNameDisplay  = document.getElementById('part-name-display');
const explanationInput = document.getElementById('explanation-input');
const lockCheckbox     = document.getElementById('lock-checkbox');
const savePartBtn      = document.getElementById('save-part-btn');
const clearPartBtn     = document.getElementById('clear-part-btn');
const partsListEl      = document.getElementById('parts-list');
const partsCountEl     = document.getElementById('parts-count');
const bottomPartsCount = document.getElementById('bottom-parts-count');
const bottomProjectName= document.getElementById('bottom-project-name');
const saveStatusEl     = document.getElementById('save-status');
const proceedBtn       = document.getElementById('proceed-btn');
const projectInfoEl    = document.getElementById('project-info');
const loadingOverlay   = document.getElementById('loading-overlay');
const loadingBar       = document.getElementById('loading-bar');
const loadingText      = document.getElementById('loading-text');
const meshTooltip      = document.getElementById('mesh-tooltip');
const charCountEl      = document.getElementById('char-count');
const progressFill     = document.getElementById('progress-fill');
const progressLabel    = document.getElementById('progress-label');
const toastEl          = document.getElementById('toast');

// ── State ─────────────────────────────────────────────────────────────────────
let allMeshes    = [];
let highlighted  = null;
let selectedPart = null;   // { name, meshName }
let parts        = project.parts ? [...project.parts] : [];  // local working copy
let saveTimer    = null;

// ── Project info ──────────────────────────────────────────────────────────────
bottomProjectName.textContent = project.projectName;
projectInfoEl.innerHTML = `
  <strong style="color:#fff">${project.projectName}</strong><br>
  <span style="font-size:0.8rem;">${project.studentName || ''}</span><br>
  <span style="font-size:0.75rem;margin-top:0.25rem;display:block;">
    Model: ${project.modelName || 'Unknown'}
  </span>`;

// ── 3D Scene ──────────────────────────────────────────────────────────────────
const canvas = document.getElementById('three-canvas');
const { scene, camera, controls } = createScene(canvas);
controls.enabled = true;   // Orbit in train mode

async function init() {
  let source;
  if (project.modelType === 'upload') {
    const { loadModelData } = await import('./storage.js');
    const buf = await loadModelData();
    if (!buf) {
      loadingText.textContent = '❌ Custom model not found — go back and re-upload';
      return;
    }
    source = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' }));
  } else {
    source = project.modelUrl;
  }

  try {
    const { meshes, box } = await loadModel(scene, source, (pct) => {
      loadingBar.style.width  = pct + '%';
      loadingText.textContent = 'Loading model… ' + pct + '%';
    });

    allMeshes = meshes;

    // Fit camera
    const size   = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    camera.position.set(center.x, center.y + size.y * 0.5, center.z + size.y * 2);
    camera.lookAt(center);
    if (controls.target) controls.target.copy(center);

    loadingOverlay.classList.add('hidden');

    // Seed any existing parts with matching mesh names
    setupRaycasting(canvas, meshes);
    renderPartsList();
    updateProgress();
    updateBottomBar();

    // Auto-select first un-annotated part hint if available
    if (project.partHints?.length && parts.length === 0) {
      document.getElementById('canvas-hint').textContent =
        `Suggested parts: ${project.partHints.slice(0,3).join(', ')}…`;
    }

  } catch (err) {
    console.error(err);
    loadingText.textContent = '❌ ' + err.message;
  }
}

init();

// ── Raycasting — click to select mesh ────────────────────────────────────────
function setupRaycasting(canvas, meshes) {
  const rc    = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let downX = 0, downY = 0;

  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
    rc.setFromCamera(mouse, camera);
    const hits = rc.intersectObjects(meshes, true);
    if (hits.length > 0) {
      const name = hits[0].object.name || hits[0].object.uuid;
      meshTooltip.textContent = name;
      meshTooltip.style.opacity = '1';
      meshTooltip.style.left = (e.clientX - canvas.getBoundingClientRect().left + 12) + 'px';
      meshTooltip.style.top  = (e.clientY - canvas.getBoundingClientRect().top  - 10) + 'px';
    } else {
      meshTooltip.style.opacity = '0';
    }
  });

  canvas.addEventListener('mousedown', e => { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('mouseup', e => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return; // drag
    const rect = canvas.getBoundingClientRect();
    mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
    rc.setFromCamera(mouse, camera);
    const hits = rc.intersectObjects(meshes, true);
    if (hits.length > 0) selectMesh(hits[0].object);
  });
}

function selectMesh(mesh) {
  if (highlighted) unhighlightMesh(highlighted);
  highlightMesh(mesh);
  highlighted = mesh;

  const name = mesh.name || ('Part_' + mesh.uuid.slice(0, 6));
  selectedPart = { name, meshName: mesh.name };

  // Load existing data for this part if already saved
  const existing = parts.find(p => p.name === name);
  explanationInput.value  = existing?.explanation  || '';
  lockCheckbox.checked    = existing?.isLocked     || false;
  partNameDisplay.textContent = name;

  noSelectionEl.style.display = 'none';
  partEditorEl.style.display  = 'block';
  updateCharCount();
  explanationInput.focus();

  // Highlight in sidebar list
  document.querySelectorAll('.part-list-item').forEach(el =>
    el.classList.toggle('active', el.dataset.name === name));
}

// ── Character count ───────────────────────────────────────────────────────────
explanationInput.addEventListener('input', updateCharCount);

function updateCharCount() {
  const len = explanationInput.value.length;
  const max = parseInt(explanationInput.getAttribute('maxlength') || '500');
  charCountEl.textContent = `${len} / ${max}`;
  charCountEl.classList.toggle('warn', len > max * 0.9);
}

// ── Save part ─────────────────────────────────────────────────────────────────
savePartBtn.addEventListener('click', () => {
  if (!selectedPart) return;

  const explanation = explanationInput.value.trim();
  const isLocked    = lockCheckbox.checked;
  const name        = selectedPart.name;

  // Upsert
  const idx = parts.findIndex(p => p.name === name);
  const entry = { name, explanation, isLocked };
  if (idx >= 0) parts[idx] = entry;
  else          parts.push(entry);

  autosave();
  renderPartsList();
  updateProgress();
  updateBottomBar();
  showToast(`✅ "${name}" saved`);

  // Visual feedback on button
  savePartBtn.textContent = 'Saved ✓';
  savePartBtn.classList.add('btn-secondary');
  savePartBtn.classList.remove('btn-primary');
  setTimeout(() => {
    savePartBtn.textContent = 'Save part';
    savePartBtn.classList.add('btn-primary');
    savePartBtn.classList.remove('btn-secondary');
  }, 1500);
});

// ── Clear part ────────────────────────────────────────────────────────────────
clearPartBtn.addEventListener('click', () => {
  if (!selectedPart) return;
  if (!confirm('Remove this part\'s annotation?')) return;

  const name = selectedPart.name;
  parts = parts.filter(p => p.name !== name);
  explanationInput.value = '';
  lockCheckbox.checked   = false;
  updateCharCount();
  autosave();
  renderPartsList();
  updateProgress();
  updateBottomBar();
  showToast(`🗑️ "${name}" cleared`);
});

// ── Sidebar list click ────────────────────────────────────────────────────────
function renderPartsList() {
  partsCountEl.textContent = parts.length;

  if (parts.length === 0) {
    partsListEl.innerHTML =
      '<div class="empty-state">No parts recorded yet.<br>Click parts on the model to start.</div>';
    return;
  }

  partsListEl.innerHTML = parts.map(part => {
    let dotClass   = 'part-status-dot dot-empty';
    let badgeClass = 'part-list-badge badge-empty';
    let badgeLabel = 'Empty';
    if (part.isLocked) {
      dotClass = 'part-status-dot dot-locked'; badgeClass = 'part-list-badge badge-locked'; badgeLabel = 'Locked';
    } else if (part.explanation) {
      dotClass = 'part-status-dot dot-explained'; badgeClass = 'part-list-badge badge-explained'; badgeLabel = 'Done';
    }
    return `
      <div class="part-list-item ${selectedPart?.name === part.name ? 'active' : ''}"
        data-name="${part.name.replace(/"/g,'&quot;')}"
        title="${part.explanation ? part.explanation.slice(0,80) + '…' : ''}">
        <div class="${dotClass}"></div>
        <span class="part-list-name">${part.name}</span>
        <span class="${badgeClass}">${badgeLabel}</span>
      </div>`;
  }).join('');

  // Click sidebar item → select that mesh
  partsListEl.querySelectorAll('.part-list-item').forEach(el => {
    el.addEventListener('click', () => {
      const name = el.dataset.name;
      const mesh = allMeshes.find(m => m.name === name);
      if (mesh) selectMesh(mesh);
    });
  });
}

// ── Progress ──────────────────────────────────────────────────────────────────
function updateProgress() {
  const total     = parts.length;
  const explained = parts.filter(p => p.explanation && !p.isLocked).length;
  const pct       = total > 0 ? Math.round((explained / total) * 100) : 0;
  progressFill.style.width = pct + '%';
  progressLabel.textContent = `${explained} of ${total} parts annotated`;
}

function updateBottomBar() {
  const explained = parts.filter(p => p.explanation && !p.isLocked).length;
  bottomPartsCount.textContent = `${explained} part${explained !== 1 ? 's' : ''} explained`;
}

// ── Autosave ──────────────────────────────────────────────────────────────────
function autosave() {
  clearTimeout(saveTimer);
  saveStatusEl.textContent = 'Saving…';
  saveStatusEl.className   = 'save-status';
  saveTimer = setTimeout(() => {
    project.parts = parts;
    const ok = saveProject(project);
    if (ok) {
      saveStatusEl.textContent = '✓ Saved';
      saveStatusEl.className   = 'save-status saved';
      setTimeout(() => { saveStatusEl.textContent = ''; }, 2000);
    } else {
      saveStatusEl.textContent = '⚠️ Save failed';
      showToast('⚠️ Could not save — browser storage may be full');
    }
  }, 400);
}

// ── Proceed ───────────────────────────────────────────────────────────────────
proceedBtn.addEventListener('click', () => {
  // Final save before leaving
  project.parts = parts;
  saveProject(project);
  window.location.href = 'practice.html';
});

// ── Toast ─────────────────────────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
}
