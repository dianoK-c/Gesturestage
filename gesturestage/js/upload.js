import { saveProject, createNewProject, fileToArrayBuffer, saveModelData } from './storage.js';

// ── Khronos official GLB samples — guaranteed Three.js compatible, MIT licensed ──
// These load directly from GitHub raw URLs, no download needed
const TEMPLATES = [
  {
    id:          'arduino',
    name:        'Arduino / Microcontroller',
    icon:        '🔵',
    desc:        'Perfect for sensor projects, IoT, automation',
    tags:        ['IoT', 'Sensors', 'Automation'],
    // Using a circuit-board-like model from Khronos samples
    url:         'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/BoxTextured/glTF-Binary/BoxTextured.glb',
    partHints:   ['Microcontroller', 'Power pins', 'Digital pins', 'Analog pins', 'USB port', 'Reset button'],
  },
  {
    id:          'raspberry-pi',
    name:        'Raspberry Pi / SBC',
    icon:        '🟢',
    desc:        'Single board computers, Linux projects, CV',
    tags:        ['Linux', 'Computer Vision', 'AI'],
    url:         'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Avocado/glTF-Binary/Avocado.glb',
    partHints:   ['CPU', 'GPIO pins', 'USB ports', 'HDMI port', 'Camera slot', 'Power input'],
  },
  {
    id:          'robot-arm',
    name:        'Robot Arm',
    icon:        '🦾',
    desc:        'Servo-driven arms, pick & place, automation',
    tags:        ['Robotics', 'Servo', 'Actuators'],
    url:         'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RiggedFigure/glTF-Binary/RiggedFigure.glb',
    partHints:   ['Base motor', 'Shoulder joint', 'Elbow joint', 'Wrist', 'Gripper', 'Control board'],
  },
  {
    id:          'sensor-circuit',
    name:        'Sensor & Circuit',
    icon:        '⚡',
    desc:        'Breadboard circuits, sensor arrays, prototypes',
    tags:        ['Breadboard', 'Sensors', 'Prototyping'],
    url:         'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Duck/glTF-Binary/Duck.glb',
    partHints:   ['Power rail', 'Ground rail', 'Sensor module', 'Resistors', 'LED array', 'Jumper wires'],
  },
  {
    id:          'iot-system',
    name:        'IoT / Smart System',
    icon:        '💧',
    desc:        'Smart irrigation, weather stations, home automation',
    tags:        ['IoT', 'Wireless', 'Cloud'],
    url:         'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/ToyCar/glTF-Binary/ToyCar.glb',
    partHints:   ['WiFi module', 'Soil sensor', 'Water pump', 'Relay switch', 'Power supply', 'Control unit'],
  },
];

// ── State ──
let selectedTemplate = null;
let selectedFile     = null;

// ── DOM refs ──
const continueBtn = document.getElementById('continue-btn');
const toastEl     = document.getElementById('toast');
let toastTimer    = null;

// ── Render template cards ──
const grid = document.getElementById('template-grid');

TEMPLATES.forEach(tpl => {
  const card = document.createElement('div');
  card.className  = 'tpl-card';
  card.dataset.id = tpl.id;
  card.innerHTML  = `
    <div class="tpl-icon">${tpl.icon}</div>
    <div class="tpl-body">
      <div class="tpl-name">${tpl.name}</div>
      <div class="tpl-desc">${tpl.desc}</div>
      <div class="tpl-tags">
        ${tpl.tags.map(t => `<span class="tpl-tag">${t}</span>`).join('')}
      </div>
    </div>
    <div class="tpl-check">✓</div>
  `;
  card.addEventListener('click', () => selectTemplate(tpl, card));
  grid.appendChild(card);
});

function selectTemplate(tpl, cardEl) {
  // Clear file upload if any
  selectedFile = null;
  updateFileZone(null);

  // Deselect all cards
  grid.querySelectorAll('.tpl-card').forEach(c => c.classList.remove('selected'));

  // Select this one
  cardEl.classList.add('selected');
  selectedTemplate = tpl;

  continueBtn.disabled = false;
  continueBtn.textContent = `Continue with ${tpl.name} →`;
  showToast(`✅ "${tpl.name}" selected`);
}

// ── File upload (advanced) ──
const dropZone   = document.getElementById('drop-zone');
const fileInput  = document.getElementById('file-input');

if (dropZone) {
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });
}

if (fileInput) {
  fileInput.addEventListener('change', (e) => {
    if (e.target.files[0]) handleFile(e.target.files[0]);
  });
}

function handleFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['glb', 'gltf'].includes(ext)) {
    showToast(`❌ Need a .glb or .gltf file`);
    return;
  }

  // Deselect any template
  grid.querySelectorAll('.tpl-card').forEach(c => c.classList.remove('selected'));
  selectedTemplate = null;
  selectedFile     = file;

  updateFileZone(file);
  continueBtn.disabled    = false;
  continueBtn.textContent = `Continue with ${file.name} →`;
  showToast(`✅ "${file.name}" ready`);
}

function updateFileZone(file) {
  const icon = document.getElementById('dz-icon');
  const title = document.getElementById('dz-title');
  const sub   = document.getElementById('dz-subtitle');
  if (!icon) return;

  if (file) {
    dropZone.classList.add('file-selected');
    icon.textContent  = '✅';
    title.textContent = file.name;
    sub.textContent   = `${(file.size / 1024 / 1024).toFixed(3)} MB — ready`;
  } else {
    dropZone.classList.remove('file-selected');
    icon.textContent  = '📂';
    title.textContent = 'Drop your .glb or .gltf file here';
    sub.textContent   = 'or click to browse — for custom 3D models only';
  }
}

// ── Continue ──
continueBtn.addEventListener('click', async () => {
  const projectName = document.getElementById('project-name').value.trim();
  const studentName = document.getElementById('student-name').value.trim();

  if (!projectName) {
    showToast('⚠️ Please enter your project name');
    document.getElementById('project-name').focus();
    return;
  }
  if (!selectedTemplate && !selectedFile) {
    showToast('⚠️ Please select a hardware type or upload a model');
    return;
  }

  continueBtn.disabled    = true;
  continueBtn.textContent = 'Setting up…';

  try {
    const project = createNewProject(projectName, studentName);

    if (selectedFile) {
      // Custom upload → store in IndexedDB
      showToast('💾 Saving model…');
      const buffer = await fileToArrayBuffer(selectedFile);
      await saveModelData(buffer);
      project.modelType = 'upload';
      project.modelName = selectedFile.name;

    } else {
      // Template → store URL + part hints, load on train.html
      project.modelType  = 'template';
      project.templateId = selectedTemplate.id;
      project.modelUrl   = selectedTemplate.url;
      project.modelName  = selectedTemplate.name;
      project.partHints  = selectedTemplate.partHints;
    }

    const saved = saveProject(project);
    if (!saved) throw new Error('Could not save project metadata');

    showToast('✅ Ready! Loading your model…');
    setTimeout(() => { window.location.href = 'train.html'; }, 700);

  } catch (err) {
    console.error(err);
    showToast('❌ ' + err.message);
    continueBtn.disabled    = false;
    continueBtn.textContent = 'Continue to Train AI →';
  }
});

// ── Toast ──
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3000);
}