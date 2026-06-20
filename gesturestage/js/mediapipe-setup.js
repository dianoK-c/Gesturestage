// Loads MediaPipe Hands from CDN and starts the webcam.
// Returns a controller you can start/stop.

export async function createHandTracker(videoEl, canvasEl, onGesture, onLandmarks) {
  // Load MediaPipe from CDN — no npm install needed
  await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js');
  await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils/drawing_utils.js');
  await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js');

  const ctx = canvasEl.getContext('2d');

  const hands = new window.Hands({
    locateFile: (file) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.6,
  });

  hands.onResults((results) => {
  ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

  if (!results.multiHandLandmarks?.length) {
    onGesture(null);
    return;
  }

  const landmarks = results.multiHandLandmarks[0];
    // Draw hand skeleton
    window.drawConnectors(ctx, landmarks, window.HAND_CONNECTIONS, {
      color: '#6c63ff', lineWidth: 2,
    });
    window.drawLandmarks(ctx, landmarks, {
      color: '#ffffff', fillColor: '#6c63ff', lineWidth: 1, radius: 4,
    });

    // Detect gesture and report it
   const gesture = detectGesture(landmarks);
    onGesture(gesture, landmarks);                    // ← add landmarks
    if (onLandmarks) onLandmarks(landmarks);
  });

  const camera = new window.Camera(videoEl, {
    onFrame: async () => {
      canvasEl.width  = videoEl.videoWidth;
      canvasEl.height = videoEl.videoHeight;
      await hands.send({ image: videoEl });
    },
    width: 640, height: 480,
  });

  return {
    start: () => camera.start(),
    stop:  () => camera.stop(),
  };
}

// ── Gesture detection from 21 landmarks ──
// ── Improved gesture detection ──
function detectGesture(lm) {
  const [thumbExt, indexExt, middleExt, ringExt, pinkyExt] = getFingerStates(lm);

  // Check pinch FIRST — before point — because pinch overrides
  const thumbTip = lm[4];
  const indexTip = lm[8];
  const pinchDist = Math.hypot(
    thumbTip.x - indexTip.x,
    thumbTip.y - indexTip.y
  );

  // Pinch: thumb and index tips very close together
  // Other fingers must be curled (not all extended = not open palm)
  if (pinchDist < 0.08 && !middleExt && !ringExt && !pinkyExt) {
    return 'PINCH';
  }

  // Open palm — all 5 fingers clearly extended
  if (thumbExt && indexExt && middleExt && ringExt && pinkyExt) {
    return 'OPEN_PALM';
  }

  // Point — ONLY index extended, all others curled
  // Extra strict: middle, ring, pinky must ALL be curled
  if (indexExt && !middleExt && !ringExt && !pinkyExt && pinchDist > 0.1) {
    return 'POINT';
  }

  // Fist — all fingers curled
  if (!indexExt && !middleExt && !ringExt && !pinkyExt) {
    return 'FIST';
  }

  return null;
}

// Returns [thumb, index, middle, ring, pinky] — true = extended
function getFingerStates(lm) {
  // Thumb: tip must be clearly away from index base
  const thumbTip   = lm[4];
  const indexBase  = lm[5];
  const thumbExt   = Math.hypot(thumbTip.x - indexBase.x, thumbTip.y - indexBase.y) > 0.1;

  // For other fingers: tip must be WELL above the mcp (knuckle) joint
  // Using a stricter margin than before — tip.y must be < pip.y by a clear amount
  const indexExt  = (lm[6].y - lm[8].y)  > 0.04;  // pip vs tip
  const middleExt = (lm[10].y - lm[12].y) > 0.04;
  const ringExt   = (lm[14].y - lm[16].y) > 0.04;
  const pinkyExt  = (lm[18].y - lm[20].y) > 0.04;

  return [thumbExt, indexExt, middleExt, ringExt, pinkyExt];
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
    const s = document.createElement('script');
    s.src = src;
    s.onload  = resolve;
    s.onerror = () => reject(new Error('Failed to load: ' + src));
    document.head.appendChild(s);
  });
}