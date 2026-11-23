(function (global) {
  'use strict';

  const NS = (global.StereoClaw = global.StereoClaw || {});
  const { clamp } = NS.Math3D;

  function initApp() {
    const canvas = document.getElementById('gameCanvas');
    const previewCanvas = document.getElementById('trackerPreview');

    let engine;
    try {
      engine = new NS.Engine3D(canvas);
      NS.Models.registerAllMeshes(engine);
    } catch (err) {
      document.getElementById('webglError').textContent = err.message;
      document.getElementById('webglError').classList.remove('hidden');
      return;
    }

    const audio = new NS.ArcadeAudio();

    const config = {
      stereoMode: 'offaxis', // 'offaxis' | 'anaglyph' | 'sbs'
      posGain: 2.8,
      tiltGain: 4.5,
      rollMix: 0.0,
      ipd: 0.38,
      showLaser: false,
      showGlass: true,
    };

    const stats = {
      score: 0,
      caught: 0,
      attempts: 0,
      collection: [],
    };

    // DOM References
    const elScore = document.getElementById('statScore');
    const elCaught = document.getElementById('statCaught');
    const elRemain = document.getElementById('statRemain');
    const elToast = document.getElementById('toastBanner');
    const elShelf = document.getElementById('prizeShelfList');
    const elShelfEmpty = document.getElementById('prizeShelfEmpty');
    const elBtnCamera = document.getElementById('btnToggleCamera');
    const elBtnCalib = document.getElementById('btnCalibrate');
    const elBtnDrop = document.getElementById('btnDrop');
    const elBtnRestock = document.getElementById('btnRestock');
    const elBtnSound = document.getElementById('btnSound');
    const elBtnSettings = document.getElementById('btnSettings');
    const elSettingsDrawer = document.getElementById('settingsDrawer');
    const elTrackerStatus = document.getElementById('trackerStatusText');
    const elTrackerDot = document.getElementById('trackerStatusDot');
    const elTrackerError = document.getElementById('trackerError');
    const elReadoutRoll = document.getElementById('readoutRoll');
    const elReadoutEyeX = document.getElementById('readoutEyeX');
    const elClawStateBadge = document.getElementById('clawStateBadge');
    const elPipToggle = document.getElementById('btnTogglePip');
    const elPipCard = document.getElementById('trackerCard');
    const elStereoSelect = document.getElementById('stereoModeSelect');
    const modeButtons = document.querySelectorAll('[data-track-mode]');

    let toastTimer = null;
    function showToast(msg, tone = 'info', duration = 2600) {
      elToast.textContent = msg;
      elToast.className = 'toast-banner visible tone-' + tone;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        elToast.classList.remove('visible');
      }, duration);
    }

    const STATE_LABELS = {
      IDLE: '就绪 · 移动抓钩对齐',
      DESCEND: '下探抓取中...',
      GRAB: '正在合拢抓爪...',
      ASCEND: '提升中...',
      RETURN: '运送至取物口...',
      RELEASE: '松爪掉落！',
    };

    const world = new NS.ClawGameWorld({
      onStateChange(state) {
        elClawStateBadge.textContent = STATE_LABELS[state] || state;
        elBtnDrop.disabled = state !== 'IDLE';
        if (state === 'DESCEND') {
          audio.playDrop();
        }
      },
      onGrabAttempt({ caught, plushie, align }) {
        audio.playGrab(caught);
        if (caught && plushie) {
          const pct = Math.round(align * 100);
          if (pct >= 64) {
            showToast(`🎯 深度对齐 ${pct}%！稳稳夹住了 ${plushie.spec.emoji} ${plushie.spec.name}！`, 'good', 2400);
          } else {
            showToast(`🤏 夹住了 ${plushie.spec.emoji} ${plushie.spec.name}（对齐度 ${pct}%，有点悬！）`, 'warn', 2200);
          }
        } else {
          showToast('💨 没抓到玩偶！试着向左/右歪头确认前后深度再抓～', 'info', 2500);
        }
      },
      onSlip(plushie) {
        audio.playSlip();
        showToast(`😅 哎呀！${plushie.spec.emoji} ${plushie.spec.name} 抓偏滑落了，歪头看准中心再来！`, 'warn', 2600);
      },
      onScore(plushie) {
        stats.score += plushie.spec.points;
        stats.caught += 1;
        stats.collection.unshift(plushie.spec);
        audio.playWin(!!plushie.spec.rare);
        updateStatsUI();
        renderShelf();
        showToast(
          `🎉 恭喜抓获 ${plushie.spec.emoji} ${plushie.spec.name}！+${plushie.spec.points} 分！`,
          'win',
          3400
        );
        if (world.getActivePlushieCount() <= 3) {
          setTimeout(() => {
            world.spawnInitialPlushies();
            audio.playRestock();
            updateStatsUI();
            showToast('✨ 机台已自动补满新一波玩偶！', 'good', 2400);
          }, 1500);
        }
      },
    });

    function updateStatsUI() {
      elScore.textContent = stats.score;
      elCaught.textContent = stats.caught;
      elRemain.textContent = world.getActivePlushieCount();
    }

    function renderShelf() {
      if (stats.collection.length === 0) {
        elShelfEmpty.classList.remove('hidden');
        elShelf.innerHTML = '';
        return;
      }
      elShelfEmpty.classList.add('hidden');
      elShelf.innerHTML = stats.collection
        .slice(0, 12)
        .map(
          (spec) =>
            `<div class="prize-chip ${spec.rare ? 'rare' : ''}" title="${spec.name} +${spec.points}分">
              <span class="prize-emoji">${spec.emoji}</span>
              <span class="prize-name">${spec.name}</span>
              <span class="prize-pts">+${spec.points}</span>
            </div>`
        )
        .join('');
    }

    // Head Tracker Setup
    const tracker = new NS.HeadTracker({
      previewCanvas,
      onStatusChange(status) {
        elTrackerStatus.textContent = status.engineLabel;
        elTrackerDot.className = 'status-dot ' + (status.cameraActive ? 'live' : status.mode);
        elBtnCamera.textContent = status.cameraActive ? '关闭摄像头' : '开启摄像头追踪';
        elBtnCamera.classList.toggle('active', status.cameraActive);
        modeButtons.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.trackMode === status.mode);
        });
        if (status.error) {
          elTrackerError.textContent = status.error;
          elTrackerError.classList.remove('hidden');
        } else {
          elTrackerError.classList.add('hidden');
        }
      },
    });

    tracker.setMode('demo');
    updateStatsUI();
    renderShelf();

    // -------- Input Controls (Keyboard + D-Pad + Mouse Peek) --------
    const keys = new Set();
    const padState = { x: 0, z: 0 };

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const k = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) {
        e.preventDefault();
      }
      keys.add(k);
      if (k === 'Space' || k === 'Enter') {
        if (world.triggerDrop()) {
          stats.attempts += 1;
        }
      } else if (k === 'KeyC') {
        tracker.recalibrate();
        audio.playCalibrate();
        showToast('🧭 已将当前头部姿势校准为正面中心视角', 'info', 1800);
      } else if (k === 'KeyR') {
        if (world.claw.state === 'IDLE') {
          world.spawnInitialPlushies();
          audio.playRestock();
          updateStatsUI();
          showToast('🧸 已重新补满一池玩偶！', 'good', 1800);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      keys.clear();
      padState.x = 0;
      padState.z = 0;
    });

    // Virtual D-Pad pointer bindings
    document.querySelectorAll('[data-dir]').forEach((btn) => {
      const dir = btn.dataset.dir;
      const setDir = (active) => {
        btn.classList.toggle('pressed', active);
        if (dir === 'left') padState.x = active ? -1 : 0;
        if (dir === 'right') padState.x = active ? 1 : 0;
        if (dir === 'up') padState.z = active ? -1 : 0;
        if (dir === 'down') padState.z = active ? 1 : 0;
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        setDir(true);
      });
      btn.addEventListener('pointerup', () => setDir(false));
      btn.addEventListener('pointercancel', () => setDir(false));
    });

    // Mouse hover / drag to simulate head peek in mouse mode (or drag in demo mode)
    let draggingPeek = false;
    canvas.addEventListener('pointerdown', (e) => {
      if (tracker.mode === 'demo') {
        tracker.setMode('mouse');
      }
      if (tracker.mode === 'mouse') {
        draggingPeek = true;
        updateMouseFromEvent(e);
      }
    });
    window.addEventListener('pointerup', () => {
      draggingPeek = false;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (tracker.mode === 'mouse' || draggingPeek) {
        updateMouseFromEvent(e);
      }
    });

    function updateMouseFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = 1 - ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2;
      tracker.setMouseNormalized(nx, ny);
    }

    // -------- UI Button Handlers --------
    elBtnDrop.addEventListener('click', () => {
      if (world.triggerDrop()) stats.attempts += 1;
    });

    elBtnRestock.addEventListener('click', () => {
      if (world.claw.state !== 'IDLE') {
        showToast('请等本次抓取动作完成后再补充玩偶', 'info', 1600);
        return;
      }
      world.spawnInitialPlushies();
      audio.playRestock();
      updateStatsUI();
      showToast('🧸 已重新补满 16 只毛绒玩偶！', 'good', 2000);
    });

    elBtnCamera.addEventListener('click', async () => {
      if (tracker.cameraActive) {
        tracker.stopCamera();
        showToast('已关闭摄像头，切换至鼠标视角模拟', 'info', 1800);
      } else {
        elBtnCamera.disabled = true;
        elBtnCamera.textContent = '正在请求摄像头...';
        const ok = await tracker.startCamera();
        elBtnCamera.disabled = false;
        if (ok) {
          audio.playCalibrate();
          showToast('📷 摄像头头部追踪已启动！试着向左或向右歪头观察机内视角', 'good', 3400);
        }
      }
    });

    elBtnCalib.addEventListener('click', () => {
      tracker.recalibrate();
      audio.playCalibrate();
      showToast('🧭 已重新校准当前正面中心视角', 'info', 1800);
    });

    modeButtons.forEach((btn) => {
      btn.addEventListener('click', async () => {
        const m = btn.dataset.trackMode;
        if (m === 'camera') {
          if (!tracker.cameraActive) {
            await tracker.startCamera();
          } else {
            tracker.setMode('camera');
          }
        } else {
          tracker.setMode(m);
        }
      });
    });

    elStereoSelect.addEventListener('change', (e) => {
      config.stereoMode = e.target.value;
      const tips = {
        offaxis: '已切换为裸眼离轴立体视窗（最自然的全息箱体效果）',
        anaglyph: '已切换为红蓝立体模式（佩戴红蓝 3D 眼镜体验更强出屏感）',
        sbs: '已切换为双目平行分屏立体模式',
      };
      showToast(tips[config.stereoMode] || '', 'info', 2500);
    });

    elBtnSound.addEventListener('click', () => {
      audio.enabled = !audio.enabled;
      elBtnSound.textContent = audio.enabled ? '🔊 音效开' : '🔇 静音';
      elBtnSound.classList.toggle('muted', !audio.enabled);
    });

    elBtnSettings.addEventListener('click', () => {
      elSettingsDrawer.classList.toggle('hidden');
      elBtnSettings.classList.toggle('active', !elSettingsDrawer.classList.contains('hidden'));
    });

    elPipToggle.addEventListener('click', () => {
      elPipCard.classList.toggle('collapsed');
      elPipToggle.textContent = elPipCard.classList.contains('collapsed') ? '展开' : '收起';
    });

    // Settings Sliders & Toggles
    function bindRange(id, valId, key, formatter) {
      const input = document.getElementById(id);
      const valEl = document.getElementById(valId);
      input.addEventListener('input', () => {
        const v = parseFloat(input.value);
        config[key] = v;
        valEl.textContent = formatter ? formatter(v) : v.toFixed(2);
      });
    }
    bindRange('rangePosGain', 'valPosGain', 'posGain', (v) => v.toFixed(1));
    bindRange('rangeTiltGain', 'valTiltGain', 'tiltGain', (v) => v.toFixed(1));
    bindRange('rangeRollMix', 'valRollMix', 'rollMix', (v) => Math.round(v * 100) + '%');
    bindRange('rangeIpd', 'valIpd', 'ipd', (v) => v.toFixed(2));

    document.getElementById('chkLaser').addEventListener('change', (e) => {
      config.showLaser = e.target.checked;
    });
    document.getElementById('chkGlass').addEventListener('change', (e) => {
      config.showGlass = e.target.checked;
    });
    document.getElementById('chkMirror').addEventListener('change', (e) => {
      tracker.mirrorX = e.target.checked;
    });

    // -------- Main Animation Loop --------
    let lastTs = performance.now();
    const drawList = [];

    function frame(now) {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const time = now * 0.001;

      // Collect claw movement input
      let moveX = padState.x;
      let moveZ = padState.z;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;

      let keyPeek = 0;
      if (keys.has('KeyQ')) keyPeek -= 1;
      if (keys.has('KeyE')) keyPeek += 1;
      tracker.setKeyPeek(keyPeek);

      // Update head tracker -> off-axis virtual eye coordinates
      const head = tracker.update(dt, time);
      const eyeX = clamp(
        head.headX * config.posGain + Math.sin(head.rollRad) * config.tiltGain,
        -5.4,
        5.4
      );
      const eyeY = clamp(head.headY * 1.9, -2.5, 2.5);
      const eyeZ = clamp(7.4 - head.headZ * 1.9, 5.2, 10.4);
      const eyeRoll = head.rollRad * config.rollMix;

      // Telemetry HUD
      const deg = (head.rollRad * 180) / Math.PI;
      elReadoutRoll.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
      elReadoutEyeX.textContent = `${eyeX >= 0 ? '+' : ''}${eyeX.toFixed(2)}`;

      // Update 3D physics & claw state
      world.update(dt, {
        moveX: clamp(moveX, -1, 1),
        moveZ: clamp(moveZ, -1, 1),
      });

      // Build frame draw list
      drawList.length = 0;
      NS.Models.appendCabinetDrawItems(drawList, time, { showGlass: config.showGlass });
      for (let i = 0; i < world.plushies.length; i++) {
        NS.Models.appendPlushieDrawItems(drawList, world.plushies[i], time);
      }
      NS.Models.appendClawDrawItems(drawList, world.claw, config.showLaser);
      NS.Models.appendParticlesDrawItems(drawList, world.particles);

      // Render 3D scene with off-axis stereoscopic projection
      engine.render(
        drawList,
        { x: eyeX, y: eyeY, z: eyeZ, roll: eyeRoll },
        {
          stereoMode: config.stereoMode,
          ipd: config.ipd,
          time,
          clawSpotPos: [world.claw.x, 2.25, world.claw.z],
        }
      );

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  window.addEventListener('DOMContentLoaded', initApp);
})(window);
