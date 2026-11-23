const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const degrees = (radians) => radians * 180 / Math.PI;

export function measurePose(landmarks, width, height) {
  const eyeA = landmarks[33];
  const eyeB = landmarks[263];
  const [left, right] = eyeA.x < eyeB.x ? [eyeA, eyeB] : [eyeB, eyeA];
  // Convert normalized coordinates back to pixels and mirror the camera roll.
  const roll = -degrees(Math.atan2((right.y - left.y) * height, (right.x - left.x) * width));
  return { roll, center: 1 - (left.x + right.x) / 2 };
}

export function viewpoint(pose, neutral) {
  const tilt = clamp(pose.roll - neutral.roll, -50, 50);
  const deadzone = Math.sign(tilt) * Math.max(0, Math.abs(tilt) - 1.25);
  const translation = clamp((pose.center - neutral.center) * 3.4, -.60, .60);
  return { tilt, view: clamp(deadzone / 25 + translation, -1, 1) };
}

export function createTracking(video, onStatus, onPose) {
  let stream;
  let engine;
  let running = false;
  let generation = 0;
  let neutral;
  let samples = [];
  let lastDetection = -Infinity;
  let lastVideoTime = -1;
  let lastFace = -Infinity;
  let reportedState = '';

  function status(state, detail = '') {
    if (reportedState === state && !detail) return;
    reportedState = state;
    onStatus(state, detail);
  }

  function calibrate() {
    neutral = undefined;
    samples = [];
    lastFace = performance.now();
    onPose(0, 0);
    if (running && stream) status('calibrating');
  }

  function stop(state = 'off', detail = '') {
    generation++;
    running = false;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = undefined;
    video.srcObject = null;
    video.hidden = true;
    lastVideoTime = -1;
    lastDetection = -Infinity;
    calibrate();
    status(state, detail);
  }

  async function start() {
    if (running) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      status('error', '请通过 HTTPS 或本机 localhost 打开后再开启摄像头。');
      return;
    }
    running = true;
    const request = ++generation;
    status('requesting');
    try {
      const acquired = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      if (request !== generation) {
        acquired.getTracks().forEach(track => track.stop());
        return;
      }
      stream = acquired;
      acquired.getVideoTracks()[0].addEventListener('ended', () => {
        if (request === generation) stop('error', '摄像头已断开，可以重新开启。');
      }, { once: true });
      video.srcObject = stream;
      await video.play();
      if (request !== generation) return;
      video.hidden = false;
      status('loading');

      if (!engine) {
        const { FaceLandmarker, FilesetResolver } = await import('./vendor/vision/vision_bundle.mjs');
        const files = await FilesetResolver.forVisionTasks(new URL('./vendor/vision/wasm', import.meta.url).href);
        if (request !== generation) return;
        const loaded = await FaceLandmarker.createFromOptions(files, {
          baseOptions: {
            modelAssetPath: new URL('./vendor/vision/face_landmarker.task', import.meta.url).href,
            delegate: 'CPU'
          },
          runningMode: 'VIDEO',
          numFaces: 1,
          minFaceDetectionConfidence: .55,
          minTrackingConfidence: .55
        });
        if (request !== generation) {
          loaded.close();
          return;
        }
        engine = loaded;
      }
      calibrate();
    } catch (error) {
      if (request !== generation) return;
      const detail = {
        NotAllowedError: '摄像头权限被拒绝。可以继续用滑杆调整视角。',
        NotFoundError: '找不到摄像头。可以继续用滑杆调整视角。',
        NotReadableError: '摄像头无法读取，可能正在被其他应用使用。'
      }[error.name] ?? '头部追踪加载失败。请重试，或用滑杆调整视角。';
      stop('error', detail);
    }
  }

  function tick(now) {
    if (!running || !engine || !stream || video.hidden || video.readyState < 2 ||
        now - lastDetection < 48 || video.currentTime === lastVideoTime) return;
    lastDetection = now;
    lastVideoTime = video.currentTime;
    let face;
    try {
      face = engine.detectForVideo(video, now).faceLandmarks[0];
    } catch {
      stop('error', '头部追踪已中断，可以重新开启摄像头。');
      return;
    }
    if (!face) {
      if (now - lastFace > 440) {
        samples = [];
        status('missing');
        onPose(0, 0);
      }
      return;
    }
    lastFace = now;
    const pose = measurePose(face, video.videoWidth, video.videoHeight);
    if (!neutral) {
      samples.push(pose);
      if (samples.length < 8) {
        status('calibrating');
        return;
      }
      const mean = (key) => samples.reduce((sum, sample) => sum + sample[key], 0) / samples.length;
      neutral = { roll: mean('roll'), center: mean('center') };
    }
    status('active');
    const { tilt, view } = viewpoint(pose, neutral);
    onPose(tilt, view);
  }

  return { start, stop, calibrate, tick, isRunning: () => running };
}
