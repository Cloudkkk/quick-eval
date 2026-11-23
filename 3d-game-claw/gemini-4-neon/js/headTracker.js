(function (global) {
  'use strict';

  const NS = (global.StereoClaw = global.StereoClaw || {});
  const { clamp, lerp } = NS.Math3D;

  class OneEuroFilter {
    constructor(minCutoff = 1.25, beta = 0.09, dCutoff = 1.0) {
      this.minCutoff = minCutoff;
      this.beta = beta;
      this.dCutoff = dCutoff;
      this.xPrev = null;
      this.dxPrev = 0;
    }

    alpha(cutoff, dt) {
      const tau = 1.0 / (2 * Math.PI * cutoff);
      return 1.0 / (1.0 + tau / Math.max(dt, 1e-4));
    }

    reset(val = 0) {
      this.xPrev = val;
      this.dxPrev = 0;
    }

    filter(x, dt) {
      if (this.xPrev === null) {
        this.xPrev = x;
        this.dxPrev = 0;
        return x;
      }
      const dx = (x - this.xPrev) / Math.max(dt, 1e-4);
      const aD = this.alpha(this.dCutoff, dt);
      const dxHat = lerp(this.dxPrev, dx, aD);
      const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
      const aX = this.alpha(cutoff, dt);
      const xHat = lerp(this.xPrev, x, aX);
      this.xPrev = xHat;
      this.dxPrev = dxHat;
      return xHat;
    }
  }

  const PROC_W = 160;
  const PROC_H = 120;
  const CELL = 4;
  const GRID_W = PROC_W / CELL; // 40
  const GRID_H = PROC_H / CELL; // 30

  class HeadTracker {
    constructor(options = {}) {
      this.previewCanvas = options.previewCanvas || null;
      this.previewCtx = this.previewCanvas ? this.previewCanvas.getContext('2d') : null;
      this.onStatusChange = options.onStatusChange || null;

      this.mode = 'demo'; // 'camera' | 'mouse' | 'demo'
      this.mirrorX = true;
      this.cameraActive = false;
      this.video = null;
      this.stream = null;
      this.nativeDetector = null;
      this.nativeBusy = false;
      this.nativeResult = null;
      this.nativeFailCount = 0;
      this.engineLabel = '演示模式';

      this.procCanvas = document.createElement('canvas');
      this.procCanvas.width = PROC_W;
      this.procCanvas.height = PROC_H;
      this.procCtx = this.procCanvas.getContext('2d', { willReadFrequently: true });

      this.skinMask = new Float32Array(PROC_W * PROC_H);
      this.lumaBuf = new Float32Array(PROC_W * PROC_H);
      this.gridScore = new Float32Array(GRID_W * GRID_H);
      this.gridVisited = new Uint8Array(GRID_W * GRID_H);

      // Adaptive calibrated neutral pose & personal skin center
      this.neutral = { x: 0.5, y: 0.46, r: 0.19, roll: 0 };
      this.skinCenter = { cb: 105, cr: 152, adapted: false };
      this.prevFace = null;
      this.confidence = 0;
      this.autoCalibFrames = 0;

      // Filtered outputs: normalized headX [-1..1], headY [-1..1], headZ [-1..1], rollRad [-0.7..0.7]
      this.fX = new OneEuroFilter(1.25, 0.14, 1.0);
      this.fY = new OneEuroFilter(1.25, 0.10, 1.0);
      this.fZ = new OneEuroFilter(0.95, 0.06, 1.0);
      this.fRoll = new OneEuroFilter(1.35, 0.18, 1.0);

      this.state = {
        headX: 0,
        headY: 0,
        headZ: 0,
        rollRad: 0,
        rawFace: null,
        confidence: 0,
      };

      this.mouseTarget = { x: 0, y: 0 };
      this.keyPeek = 0;

      if ('FaceDetector' in global) {
        try {
          this.nativeDetector = new global.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
        } catch (_) {
          this.nativeDetector = null;
        }
      }
    }

    setMode(mode) {
      this.mode = mode;
      if (mode === 'mouse') {
        this.engineLabel = '鼠标视角模拟';
      } else if (mode === 'demo') {
        this.engineLabel = '自动立体演示';
      } else if (this.cameraActive) {
        this.engineLabel = this.nativeResult ? '原生人脸 + 倾角引擎' : '本地视觉头部追踪';
      }
      this.emitStatus();
    }

    setMouseNormalized(nx, ny) {
      this.mouseTarget.x = clamp(nx, -1, 1);
      this.mouseTarget.y = clamp(ny, -1, 1);
    }

    setKeyPeek(dir) {
      this.keyPeek = clamp(dir, -1, 1);
    }

    emitStatus(errorMsg = '') {
      if (this.onStatusChange) {
        this.onStatusChange({
          mode: this.mode,
          cameraActive: this.cameraActive,
          engineLabel: this.engineLabel,
          confidence: this.confidence,
          error: errorMsg,
        });
      }
    }

    async startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const msg = window.isSecureContext
          ? '当前浏览器不支持摄像头接口。'
          : '浏览器安全限制：请通过 http://localhost 访问以启用摄像头（可使用附带的一键启动脚本）。';
        this.emitStatus(msg);
        return false;
      }

      try {
        if (this.stream) {
          this.stopCamera();
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });

        const video = document.createElement('video');
        video.srcObject = stream;
        video.playsInline = true;
        video.muted = true;
        await video.play();

        this.stream = stream;
        this.video = video;
        this.cameraActive = true;
        this.mode = 'camera';
        this.prevFace = null;
        this.autoCalibFrames = 18;
        this.skinCenter = { cb: 105, cr: 152, adapted: false };
        this.engineLabel = '本地视觉头部追踪';
        this.emitStatus('');
        return true;
      } catch (err) {
        let msg = '无法打开摄像头，请检查权限设置。';
        if (err && err.name === 'NotAllowedError') {
          msg = '摄像头权限被拒绝，请在浏览器地址栏允许访问摄像头，或切换鼠标模拟模式。';
        } else if (err && err.name === 'NotFoundError') {
          msg = '未检测到可用摄像头设备，已保持演示/鼠标模式。';
        }
        this.cameraActive = false;
        this.emitStatus(msg);
        return false;
      }
    }

    stopCamera() {
      if (this.stream) {
        for (const track of this.stream.getTracks()) track.stop();
      }
      this.stream = null;
      this.video = null;
      this.cameraActive = false;
      if (this.mode === 'camera') {
        this.mode = 'mouse';
        this.engineLabel = '鼠标视角模拟';
      }
      this.emitStatus('');
    }

    recalibrate() {
      if (this.state.rawFace && this.confidence > 0.25) {
        const f = this.state.rawFace;
        this.neutral.x = f.cx / PROC_W;
        this.neutral.y = f.cy / PROC_H;
        this.neutral.r = f.radius / PROC_H;
        this.neutral.roll = f.rawRoll;
        this.fX.reset(0);
        this.fY.reset(0);
        this.fZ.reset(0);
        this.fRoll.reset(0);
        return true;
      }
      this.autoCalibFrames = 14;
      return false;
    }

    update(dt, time) {
      if (this.mode === 'camera' && this.cameraActive && this.video && this.video.readyState >= 2) {
        this.processCameraFrame(dt);
        return this.state;
      }

      if (this.mode === 'mouse') {
        const tx = clamp(this.mouseTarget.x + this.keyPeek * 0.7, -1, 1);
        const ty = clamp(this.mouseTarget.y, -1, 1);
        this.state.headX = this.fX.filter(tx, dt);
        this.state.headY = this.fY.filter(ty, dt);
        this.state.headZ = this.fZ.filter(0, dt);
        this.state.rollRad = this.fRoll.filter(tx * 0.32, dt);
        this.state.confidence = 1;
        this.drawNonCameraPreview('鼠标 / Q·E 模拟视角');
        return this.state;
      }

      // Demo mode: gentle stereoscopic parallax sway so user sees 3D depth immediately
      const swayX = Math.sin(time * 0.72) * 0.72 + this.keyPeek * 0.65;
      const swayY = Math.sin(time * 0.48) * 0.28;
      const swayZ = Math.cos(time * 0.36) * 0.14;
      this.state.headX = this.fX.filter(clamp(swayX, -1, 1), dt);
      this.state.headY = this.fY.filter(clamp(swayY, -1, 1), dt);
      this.state.headZ = this.fZ.filter(swayZ, dt);
      this.state.rollRad = this.fRoll.filter(swayX * 0.35, dt);
      this.state.confidence = 1;
      this.drawNonCameraPreview('自动立体视角演示中');
      return this.state;
    }

    processCameraFrame(dt) {
      const ctx = this.procCtx;
      ctx.save();
      if (this.mirrorX) {
        ctx.translate(PROC_W, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(this.video, 0, 0, PROC_W, PROC_H);
      ctx.restore();

      // Trigger non-blocking native FaceDetector if available
      if (this.nativeDetector && !this.nativeBusy && this.nativeFailCount < 3) {
        this.nativeBusy = true;
        this.nativeDetector
          .detect(this.procCanvas)
          .then((faces) => {
            this.nativeBusy = false;
            if (faces && faces.length > 0) {
              this.nativeResult = faces[0];
              this.engineLabel = '原生人脸 + 倾角引擎';
            } else {
              this.nativeResult = null;
            }
          })
          .catch(() => {
            this.nativeBusy = false;
            this.nativeFailCount++;
            this.nativeResult = null;
          });
      }

      const imgData = ctx.getImageData(0, 0, PROC_W, PROC_H);
      const face = this.detectFaceAndTilt(imgData.data);

      if (face) {
        this.prevFace = face;
        this.confidence = lerp(this.confidence, face.confidence, 0.35);
        this.state.rawFace = face;

        // Auto-calibrate during initial startup frames
        if (this.autoCalibFrames > 0) {
          this.autoCalibFrames--;
          const alpha = 0.22;
          this.neutral.x = lerp(this.neutral.x, face.cx / PROC_W, alpha);
          this.neutral.y = lerp(this.neutral.y, face.cy / PROC_H, alpha);
          this.neutral.r = lerp(this.neutral.r, face.radius / PROC_H, alpha);
          this.neutral.roll = lerp(this.neutral.roll, face.rawRoll, alpha);
        }

        const normX = clamp(((face.cx / PROC_W) - this.neutral.x) * 3.1 + this.keyPeek * 0.5, -1.25, 1.25);
        const normY = clamp((this.neutral.y - (face.cy / PROC_H)) * 2.8, -1.0, 1.0);
        const normZ = clamp(((face.radius / PROC_H) - this.neutral.r) * 4.5, -0.8, 0.9);
        const relRoll = clamp(face.rawRoll - this.neutral.roll, -0.72, 0.72);

        this.state.headX = this.fX.filter(normX, dt);
        this.state.headY = this.fY.filter(normY, dt);
        this.state.headZ = this.fZ.filter(normZ, dt);
        this.state.rollRad = this.fRoll.filter(relRoll, dt);
      } else {
        this.confidence = lerp(this.confidence, 0, 0.15);
        // Gently decay toward neutral if face momentarily leaves frame
        this.state.headX = this.fX.filter(this.state.headX * 0.96, dt);
        this.state.headY = this.fY.filter(this.state.headY * 0.96, dt);
        this.state.rollRad = this.fRoll.filter(this.state.rollRad * 0.94, dt);
      }

      this.state.confidence = this.confidence;
      this.drawCameraPreview(face);
    }

    detectFaceAndTilt(rgba) {
      const skinMask = this.skinMask;
      const lumaBuf = this.lumaBuf;
      const gridScore = this.gridScore;
      gridScore.fill(0);

      const cbCenter = this.skinCenter.cb;
      const crCenter = this.skinCenter.cr;
      const cbStd = this.skinCenter.adapted ? 22 : 26;
      const crStd = this.skinCenter.adapted ? 22 : 26;

      // Step 1: Build smooth skin likelihood & luminance buffers + 4x4 superpixel grid
      for (let y = 0; y < PROC_H; y++) {
        const gy = y >> 2;
        const rowOff = y * PROC_W;
        for (let x = 0; x < PROC_W; x++) {
          const idx = rowOff + x;
          const p = idx << 2;
          const r = rgba[p];
          const g = rgba[p + 1];
          const b = rgba[p + 2];

          const yLum = 0.299 * r + 0.587 * g + 0.114 * b;
          lumaBuf[idx] = yLum;

          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

          let s = 0;
          if (yLum > 42 && yLum < 245 && r > b && (r - Math.min(g, b)) > 10) {
            const dCb = (cb - cbCenter) / cbStd;
            const dCr = (cr - crCenter) / crStd;
            const d2 = dCb * dCb + dCr * dCr;
            if (d2 < 2.6) {
              s = Math.exp(-d2 * 0.85);
            }
          }
          skinMask[idx] = s;
          gridScore[gy * GRID_W + (x >> 2)] += s;
        }
      }

      // Step 2: Determine face bounding region (Native FaceDetector OR Skin-Cluster Connected Component)
      let minX, maxX, minY, maxY, cx, cy, radius, confidence;

      if (this.nativeResult && this.nativeResult.boundingBox) {
        const box = this.nativeResult.boundingBox;
        minX = clamp(Math.floor(box.x), 0, PROC_W - 1);
        maxX = clamp(Math.ceil(box.x + box.width), 0, PROC_W - 1);
        minY = clamp(Math.floor(box.y), 0, PROC_H - 1);
        maxY = clamp(Math.ceil(box.y + box.height), 0, PROC_H - 1);
        cx = box.x + box.width * 0.5;
        cy = box.y + box.height * 0.5;
        radius = Math.sqrt(box.width * box.height) * 0.5;
        confidence = 0.95;
      } else {
        const cluster = this.findBestFaceCluster();
        if (!cluster) return null;
        minX = cluster.minX;
        maxX = cluster.maxX;
        minY = cluster.minY;
        maxY = cluster.maxY;
        cx = cluster.cx;
        cy = cluster.cy;
        radius = cluster.radius;
        confidence = cluster.confidence;
      }

      // Slowly adapt personal skin chromaticity from the center of the detected face
      if (confidence > 0.55) {
        let sumCb = 0, sumCr = 0, cnt = 0;
        const sx0 = Math.max(0, Math.floor(cx - radius * 0.35));
        const sx1 = Math.min(PROC_W - 1, Math.ceil(cx + radius * 0.35));
        const sy0 = Math.max(0, Math.floor(cy - radius * 0.25));
        const sy1 = Math.min(PROC_H - 1, Math.ceil(cy + radius * 0.35));
        for (let y = sy0; y <= sy1; y += 2) {
          for (let x = sx0; x <= sx1; x += 2) {
            const idx = y * PROC_W + x;
            if (skinMask[idx] > 0.35) {
              const p = idx << 2;
              const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
              sumCb += 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
              sumCr += 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
              cnt++;
            }
          }
        }
        if (cnt > 12) {
          this.skinCenter.cb = lerp(this.skinCenter.cb, sumCb / cnt, 0.06);
          this.skinCenter.cr = lerp(this.skinCenter.cr, sumCr / cnt, 0.06);
          this.skinCenter.adapted = true;
        }
      }

      // Step 3: Estimate Head Roll / Tilt Angle (Dual Estimator: Eye-Valley Pair + Face Oval PCA)
      const boxW = Math.max(12, maxX - minX);
      const boxH = Math.max(14, maxY - minY);

      // 3A: Face PCA major axis tilt (using weighted skin mask in face box)
      let m00 = 0, m10 = 0, m01 = 0;
      for (let y = minY; y <= maxY; y++) {
        const row = y * PROC_W;
        for (let x = minX; x <= maxX; x++) {
          const w = skinMask[row + x];
          if (w > 0.2) {
            m00 += w;
            m10 += x * w;
            m01 += y * w;
          }
        }
      }

      let pcaRoll = 0;
      let pcaWeight = 0.35;
      if (m00 > 30) {
        const mx = m10 / m00;
        const my = m01 / m00;
        let mu20 = 0, mu02 = 0, mu11 = 0;
        for (let y = minY; y <= maxY; y++) {
          const row = y * PROC_W;
          const dy = y - my;
          for (let x = minX; x <= maxX; x++) {
            const w = skinMask[row + x];
            if (w > 0.2) {
              const dx = x - mx;
              mu20 += dx * dx * w;
              mu02 += dy * dy * w;
              mu11 += dx * dy * w;
            }
          }
        }
        // Sign check: left tilt -> forehead shifts left (-dx, -dy -> +mu11) -> negative roll
        const denom = Math.max(mu02 - mu20, m00 * 12);
        pcaRoll = clamp(-0.5 * Math.atan2(2 * mu11, denom), -0.68, 0.68);
        const elongation = (mu02 - mu20) / Math.max(mu02 + mu20, 1);
        pcaWeight = clamp(0.25 + elongation * 0.9, 0.2, 0.55);
      }

      // 3B: Dual Eye-Region Dark Valley Detector
      // Compute average face skin luminance first
      let skinLumSum = 0, skinLumCnt = 0;
      for (let y = minY; y <= maxY; y += 2) {
        const row = y * PROC_W;
        for (let x = minX; x <= maxX; x += 2) {
          if (skinMask[row + x] > 0.4) {
            skinLumSum += lumaBuf[row + x];
            skinLumCnt++;
          }
        }
      }
      const faceMeanLum = skinLumCnt > 8 ? skinLumSum / skinLumCnt : 128;

      const eyeY0 = clamp(Math.floor(minY + boxH * 0.20), 1, PROC_H - 2);
      const eyeY1 = clamp(Math.floor(minY + boxH * 0.56), eyeY0 + 2, PROC_H - 2);
      const leftX0 = clamp(Math.floor(minX + boxW * 0.14), 1, PROC_W - 2);
      const leftX1 = clamp(Math.floor(minX + boxW * 0.46), leftX0 + 2, PROC_W - 2);
      const rightX0 = clamp(Math.floor(minX + boxW * 0.54), 1, PROC_W - 2);
      const rightX1 = clamp(Math.floor(minX + boxW * 0.86), rightX0 + 2, PROC_W - 2);

      const leftEye = this.findEyeValley(leftX0, leftX1, eyeY0, eyeY1, faceMeanLum);
      const rightEye = this.findEyeValley(rightX0, rightX1, eyeY0, eyeY1, faceMeanLum);

      let rawRoll = pcaRoll;
      let eyePoints = null;

      // Check native landmarks first if available
      if (this.nativeResult && this.nativeResult.landmarks && this.nativeResult.landmarks.length >= 2) {
        const eyes = this.nativeResult.landmarks.filter((lm) => lm.type === 'eye');
        if (eyes.length >= 2 && eyes[0].locations && eyes[1].locations) {
          const p0 = eyes[0].locations[0];
          const p1 = eyes[1].locations[0];
          const le = p0.x < p1.x ? p0 : p1;
          const re = p0.x < p1.x ? p1 : p0;
          const dx = re.x - le.x;
          if (dx > boxW * 0.2) {
            rawRoll = clamp(Math.atan2(re.y - le.y, dx), -0.7, 0.7);
            eyePoints = { lx: le.x, ly: le.y, rx: re.x, ry: re.y };
          }
        }
      }

      if (!eyePoints && leftEye && rightEye) {
        const dx = rightEye.x - leftEye.x;
        const dy = rightEye.y - leftEye.y;
        if (dx > boxW * 0.22 && dx < boxW * 0.78) {
          const eyeRoll = clamp(Math.atan2(dy, dx), -0.68, 0.68);
          const eyeWeight = clamp((leftEye.strength + rightEye.strength) * 0.4, 0.35, 0.72);
          rawRoll = (eyeRoll * eyeWeight + pcaRoll * pcaWeight) / (eyeWeight + pcaWeight);
          eyePoints = { lx: leftEye.x, ly: leftEye.y, rx: rightEye.x, ry: rightEye.y };
        }
      }

      return {
        cx,
        cy,
        minX,
        maxX,
        minY,
        maxY,
        radius,
        rawRoll,
        eyePoints,
        confidence,
      };
    }

    findEyeValley(x0, x1, y0, y1, faceMeanLum) {
      const lumaBuf = this.lumaBuf;
      let sumX = 0, sumY = 0, sumW = 0;
      for (let y = y0; y <= y1; y++) {
        const row = y * PROC_W;
        for (let x = x0; x <= x1; x++) {
          const lum = lumaBuf[row + x];
          // Local contrast against pixels directly above & below (highlights horizontal eye/brow valley)
          const surr = (lumaBuf[(y - 1) * PROC_W + x] + lumaBuf[(y + 1) * PROC_W + x]) * 0.5;
          const darkFromFace = Math.max(0, faceMeanLum - lum - 16);
          const localDip = Math.max(0, surr - lum);
          if (darkFromFace > 4) {
            const w = darkFromFace * darkFromFace * (1 + localDip * 0.08);
            sumX += x * w;
            sumY += y * w;
            sumW += w;
          }
        }
      }
      if (sumW < 300) return null;
      const area = Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1));
      return {
        x: sumX / sumW,
        y: sumY / sumW,
        strength: clamp(Math.sqrt(sumW / area) / 30, 0.2, 1.0),
      };
    }

    findBestFaceCluster() {
      const gridScore = this.gridScore;
      const visited = this.gridVisited;
      visited.fill(0);

      const threshold = 4.2; // out of 16 pixels per 4x4 cell
      let best = null;
      let bestRank = -1;
      const queue = new Int16Array(GRID_W * GRID_H);

      for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
          const start = gy * GRID_W + gx;
          if (visited[start] || gridScore[start] < threshold) continue;

          let head = 0, tail = 0;
          queue[tail++] = start;
          visited[start] = 1;

          let sumX = 0, sumY = 0, sumW = 0, cells = 0;
          let gMinX = gx, gMaxX = gx, gMinY = gy, gMaxY = gy;

          while (head < tail) {
            const cur = queue[head++];
            const cx = cur % GRID_W;
            const cy = (cur / GRID_W) | 0;
            const w = gridScore[cur];
            sumX += (cx + 0.5) * CELL * w;
            sumY += (cy + 0.5) * CELL * w;
            sumW += w;
            cells++;
            if (cx < gMinX) gMinX = cx;
            if (cx > gMaxX) gMaxX = cx;
            if (cy < gMinY) gMinY = cy;
            if (cy > gMaxY) gMaxY = cy;

            const neighbors = [
              cx > 0 ? cur - 1 : -1,
              cx < GRID_W - 1 ? cur + 1 : -1,
              cy > 0 ? cur - GRID_W : -1,
              cy < GRID_H - 1 ? cur + GRID_W : -1,
            ];
            for (let k = 0; k < 4; k++) {
              const nb = neighbors[k];
              if (nb >= 0 && !visited[nb] && gridScore[nb] >= threshold) {
                visited[nb] = 1;
                queue[tail++] = nb;
              }
            }
          }

          if (cells < 10) continue;
          const cx = sumX / sumW;
          const cy = sumY / sumW;
          const minX = gMinX * CELL;
          const maxX = Math.min(PROC_W - 1, (gMaxX + 1) * CELL);
          const minY = gMinY * CELL;
          const maxY = Math.min(PROC_H - 1, (gMaxY + 1) * CELL);
          const bw = maxX - minX;
          const bh = maxY - minY;

          // Reject extreme slivers / full-screen background false positives
          if (bw > PROC_W * 0.85 && bh > PROC_H * 0.85) continue;
          const aspect = bh / Math.max(bw, 1);
          if (aspect < 0.5 || aspect > 2.6) continue;

          // Trim neck/chest if cluster extends far downward (face height ~ 1.35 * width)
          const faceMaxY = Math.min(maxY, Math.round(minY + Math.min(bh, bw * 1.48)));
          const faceCy = lerp(cy, (minY + faceMaxY) * 0.5, 0.35);
          const radius = Math.sqrt(bw * (faceMaxY - minY)) * 0.48;

          // Temporal continuity + center prior ranking
          let distPrior = 1.0;
          if (this.prevFace) {
            const d = Math.hypot(cx - this.prevFace.cx, faceCy - this.prevFace.cy) / PROC_W;
            distPrior = Math.exp(-d * d * 8.0);
          } else {
            const dx = (cx / PROC_W) - 0.5;
            const dy = (faceCy / PROC_H) - 0.44;
            distPrior = Math.exp(-(dx * dx * 3.5 + dy * dy * 3.5));
          }

          const sizeScore = clamp(Math.sqrt(sumW) / 28, 0.2, 1.4);
          const rank = sizeScore * (0.35 + 0.65 * distPrior);

          if (rank > bestRank) {
            bestRank = rank;
            best = {
              cx,
              cy: faceCy,
              minX,
              maxX,
              minY,
              maxY: faceMaxY,
              radius,
              confidence: clamp(sumW / 240, 0.35, 0.92),
            };
          }
        }
      }

      return best;
    }

    drawCameraPreview(face) {
      const canvas = this.previewCanvas;
      const ctx = this.previewCtx;
      if (!canvas || !ctx) return;
      const W = canvas.width;
      const H = canvas.height;
      const sx = W / PROC_W;
      const sy = H / PROC_H;

      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(this.procCanvas, 0, 0, W, H);

      // Subtle neutral center reticle
      const nx = this.neutral.x * W;
      const ny = this.neutral.y * H;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(nx - 8, ny);
      ctx.lineTo(nx + 8, ny);
      ctx.moveTo(nx, ny - 8);
      ctx.lineTo(nx, ny + 8);
      ctx.stroke();

      if (face) {
        const bx = face.minX * sx;
        const by = face.minY * sy;
        const bw = (face.maxX - face.minX) * sx;
        const bh = (face.maxY - face.minY) * sy;
        const fx = face.cx * sx;
        const fy = face.cy * sy;

        // Glowing cyber face oval/box
        ctx.strokeStyle = '#38f2ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);

        // Draw head tilt axis bar through face center
        const len = Math.max(bw * 0.45, 22);
        const c = Math.cos(this.state.rollRad);
        const s = Math.sin(this.state.rollRad);
        ctx.strokeStyle = '#ff57a8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(fx - c * len, fy - s * len);
        ctx.lineTo(fx + c * len, fy + s * len);
        ctx.stroke();

        // Eye markers if detected
        if (face.eyePoints) {
          ctx.fillStyle = '#ffe066';
          ctx.beginPath();
          ctx.arc(face.eyePoints.lx * sx, face.eyePoints.ly * sy, 3, 0, Math.PI * 2);
          ctx.arc(face.eyePoints.rx * sx, face.eyePoints.ry * sy, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Center dot
        ctx.fillStyle = '#38f2ff';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(12, 16, 30, 0.55)';
        ctx.fillRect(0, H - 24, W, 24);
        ctx.fillStyle = '#ffd166';
        ctx.font = '11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('请将头部对准摄像头光线充足处', W * 0.5, H - 8);
      }
    }

    drawNonCameraPreview(label) {
      const canvas = this.previewCanvas;
      const ctx = this.previewCtx;
      if (!canvas || !ctx) return;
      const W = canvas.width;
      const H = canvas.height;

      ctx.fillStyle = '#0c1022';
      ctx.fillRect(0, 0, W, H);

      // Perspective grid lines
      ctx.strokeStyle = 'rgba(56, 242, 255, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo((W * i) / 4, 0);
        ctx.lineTo((W * i) / 4, H);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, (H * i) / 4);
        ctx.lineTo(W, (H * i) / 4);
        ctx.stroke();
      }

      // Virtual head avatar showing live eye offset & tilt
      const px = W * 0.5 + this.state.headX * W * 0.28;
      const py = H * 0.46 - this.state.headY * H * 0.22;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(this.state.rollRad);

      ctx.strokeStyle = '#38f2ff';
      ctx.fillStyle = 'rgba(56, 242, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes & tilt line
      ctx.strokeStyle = '#ff57a8';
      ctx.beginPath();
      ctx.moveTo(-12, -3);
      ctx.lineTo(12, -3);
      ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(-6, -3, 2.5, 0, Math.PI * 2);
      ctx.arc(6, -3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, W * 0.5, H - 8);
    }
  }

  NS.HeadTracker = HeadTracker;
})(window);
