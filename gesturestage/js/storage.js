/**
 * storage.js — GestureStage data layer
 *
 * Two storage systems are used:
 *
 *  1. localStorage   — for the project object (text/JSON, fast, ~5 MB limit)
 *  2. IndexedDB      — for the 3D model binary (can hold hundreds of MB)
 *
 * Why two systems?
 *   A GLB file can be 10–50 MB. localStorage only allows ~5 MB total and only
 *   stores strings, so you'd have to base64-encode the binary (making it ~33%
 *   larger) and it would still fail on large models. IndexedDB stores raw
 *   ArrayBuffers with no size penalty and no encoding needed.
 *
 * All functions are exported so any HTML file can import exactly what it needs:
 *   import { loadProject, saveProject } from './js/storage.js';
 */

// ─────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────

const LS_KEY      = 'gesturestage_project';  // localStorage key for project JSON
const IDB_NAME    = 'GestureStageDB';         // IndexedDB database name
const IDB_VERSION = 2;                        // bump this if you change the schema
const IDB_STORE   = 'models';                 // object store (like a table) name
const MODEL_KEY   = 'current_model';          // key for the model inside the store


// ─────────────────────────────────────────────────────────
// PROJECT OBJECT  (localStorage)
// ─────────────────────────────────────────────────────────

/**
 * createNewProject — build a fresh project object.
 *
 * Think of this as the "constructor" for a project.
 * index.html calls this, then adds modelType/modelUrl etc. on top.
 *
 * @param {string} projectName  — e.g. "Smart Irrigation System"
 * @param {string} studentName  — e.g. "Rahul Sharma"
 * @returns {object}            — the project object
 */
export function createNewProject(projectName, studentName) {
  return {
    projectName,              // string
    studentName,              // string
    createdAt: Date.now(),    // Unix timestamp — useful for sorting later

    // These fields are added by index.html after this function returns:
    // modelType   : 'template' | 'upload'
    // templateId  : string (if template)
    // modelUrl    : string (if template)
    // modelName   : string
    // partHints   : string[] (suggested part names for the template)

    parts : [],   // array of part objects — filled in by train.html
    qna   : [],   // array of Q&A pairs — for future Q&A feature
  };
}

/**
 * saveProject — write the project to localStorage as JSON.
 *
 * JSON.stringify converts the JS object → string so localStorage can hold it.
 * Returns true on success, false if storage is full or blocked.
 *
 * @param {object} project
 * @returns {boolean}
 */
export function saveProject(project) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(project));
    return true;
  } catch (err) {
    // QuotaExceededError fires when localStorage is full (~5 MB)
    console.error('[storage] saveProject failed:', err);
    return false;
  }
}

/**
 * loadProject — read the project back from localStorage.
 *
 * JSON.parse converts the stored string → JS object again.
 * Returns null if nothing was saved yet (first visit).
 *
 * @returns {object|null}
 */
export function loadProject() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;              // nothing saved yet
    return JSON.parse(raw);
  } catch (err) {
    console.error('[storage] loadProject failed:', err);
    return null;
  }
}

/**
 * clearProject — delete the project from localStorage.
 * Useful for a "start over" button.
 */
export function clearProject() {
  localStorage.removeItem(LS_KEY);
}


// ─────────────────────────────────────────────────────────
// MODEL BINARY  (IndexedDB)
// ─────────────────────────────────────────────────────────

/**
 * openDB — open (or create) the IndexedDB database.
 *
 * IndexedDB is asynchronous and uses an event-based API.
 * We wrap it in a Promise so we can use async/await everywhere else.
 *
 * This function is NOT exported — it's only used internally by
 * saveModelData and loadModelData below.
 *
 * @returns {Promise<IDBDatabase>}
 */
function openDB() {
  return new Promise((resolve, reject) => {

    // indexedDB.open returns a "request" object, not a promise
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);

    // onupgradeneeded fires on FIRST open, or when IDB_VERSION increases.
    // This is the ONLY place you're allowed to create object stores.
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      // Only create the store if it doesn't already exist
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
        // No keyPath — we provide the key manually when we put/get
      }
    };

    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror   = (event) => reject(event.target.error);
  });
}

/**
 * saveModelData — store an ArrayBuffer (GLB binary) in IndexedDB.
 *
 * Why ArrayBuffer?
 *   When you read a File with FileReader (see fileToArrayBuffer below),
 *   you get raw binary bytes as an ArrayBuffer. IndexedDB can store
 *   this directly — no encoding needed.
 *
 * @param {ArrayBuffer} buffer  — the GLB file contents
 * @returns {Promise<void>}
 */
export async function saveModelData(buffer) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    // A "transaction" groups one or more operations.
    // 'readwrite' means we're allowed to write.
    const tx    = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);

    // .put(value, key) — if the key already exists, it overwrites it.
    // This means uploading a new model replaces the old one automatically.
    const request = store.put(buffer, MODEL_KEY);

    request.onsuccess = () => resolve();
    request.onerror   = (e) => reject(e.target.error);
  });
}

/**
 * loadModelData — retrieve the ArrayBuffer from IndexedDB.
 *
 * Returns null if no model has been uploaded yet.
 *
 * @returns {Promise<ArrayBuffer|null>}
 */
export async function loadModelData() {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    // 'readonly' — we're only reading, not modifying
    const tx      = db.transaction(IDB_STORE, 'readonly');
    const store   = tx.objectStore(IDB_STORE);
    const request = store.get(MODEL_KEY);

    request.onsuccess = (e) => resolve(e.target.result ?? null);
    request.onerror   = (e) => reject(e.target.error);
  });
}

/**
 * clearModelData — delete the stored GLB from IndexedDB.
 * Call this alongside clearProject() for a full reset.
 *
 * @returns {Promise<void>}
 */
export async function clearModelData() {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx      = db.transaction(IDB_STORE, 'readwrite');
    const store   = tx.objectStore(IDB_STORE);
    const request = store.delete(MODEL_KEY);

    request.onsuccess = () => resolve();
    request.onerror   = (e) => reject(e.target.error);
  });
}


// ─────────────────────────────────────────────────────────
// FILE UTILITY
// ─────────────────────────────────────────────────────────

/**
 * fileToArrayBuffer — convert a browser File object into an ArrayBuffer.
 *
 * When a user uploads a .glb file via <input type="file">,
 * the browser gives you a File object. Three.js and IndexedDB both want
 * raw binary bytes, not a File. FileReader bridges this gap.
 *
 * FileReader is also event-based, so we wrap it in a Promise.
 *
 * @param {File} file  — the File from the file input or drag-drop
 * @returns {Promise<ArrayBuffer>}
 */
export function fileToArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    // readAsArrayBuffer reads the file bytes into memory.
    // When done, reader.result holds the ArrayBuffer.
    reader.onload  = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(new Error('Failed to read file: ' + e.target.error));

    reader.readAsArrayBuffer(file);
  });
}