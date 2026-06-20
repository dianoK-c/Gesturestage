// js/main.js
import { storage } from './storage.js';

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const statusMsg = document.getElementById('statusMsg');
const templateButtons = document.querySelectorAll('.template-btn');

// 1. Handle Drag & Drop Visuals
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const files = e.dataTransfer.files;
  if (files.length > 0) {
    handleFileSelect(files[0]);
  }
});

// 2. Handle Click to Upload
dropZone.addEventListener('click', () => {
  fileInput.click();
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) {
    handleFileSelect(e.target.files[0]);
  }
});

// 3. Handle Template Selection
templateButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const modelName = btn.getAttribute('data-model');
    handleTemplateSelect(modelName);
  });
});

// 4. Process File Selection
function handleFileSelect(file) {
  if (!file.name.endsWith('.glb') && !file.name.endsWith('.gltf')) {
    statusMsg.textContent = "❌ Please upload a .glb or .gltf file";
    statusMsg.style.color = "#ff4d4d";
    return;
  }

  // For MVP: We store the file name. 
  // NOTE: In a real no-backend app, large files can't persist in localStorage.
  // We assume session continuity for this MVP.
  const projectData = {
    projectName: file.name.split('.')[0],
    studentName: "Student", // Default, editable later
    modelType: 'upload',
    modelPath: file.name, 
    description: "",
    parts: [],
    qna: []
  };

  saveAndRedirect(projectData);
}

// 5. Process Template Selection
function handleTemplateSelect(modelName) {
  const projectData = {
    projectName: modelName.replace('-', ' '),
    studentName: "Student",
    modelType: 'template',
    modelPath: `models/${modelName}.glb`,
    description: "",
    parts: [],
    qna: []
  };

  saveAndRedirect(projectData);
}

// 6. Save to LocalStorage & Go to Train Screen
function saveAndRedirect(data) {
  statusMsg.textContent = "✅ Saving project...";
  statusMsg.style.color = "#6c63ff";
  
  const success = storage.saveProject(data);
  
  if (success) {
    setTimeout(() => {
      window.location.href = 'train.html';
    }, 1000);
  } else {
    statusMsg.textContent = "❌ Storage failed. Check console.";
    statusMsg.style.color = "#ff4d4d";
  }
}
import { loadModel } from './viewer.js';

const input = document.querySelector('input[type="file"]');

input.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    loadModel(file);
  }
});
