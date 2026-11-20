(function () {
  const canvas = document.getElementById("aquarium-canvas");
  const hero = document.getElementById("tank-hero");
  const ambientBtn = document.getElementById("ambient-toggle");
  const ambientLabel = document.getElementById("ambient-label");
  const triggerBtn = document.getElementById("trigger-chime-btn");

  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let animFrameId = null;
  let time = 0;

  // Opt-in pentatonic acoustic water chime (muted by default, zero autoplay)
  let soundEnabled = false;
  let audioCtx = null;
  const pentatonicNotes = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  let noteCursor = 0;

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCtor) {
        audioCtx = new AudioContextCtor();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playWaterChime(xRatio) {
    if (!soundEnabled) return;
    ensureAudioContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const index =
      typeof xRatio === "number"
        ? Math.min(pentatonicNotes.length - 1, Math.max(0, Math.floor(xRatio * pentatonicNotes.length)))
        : noteCursor++ % pentatonicNotes.length;
    const freq = pentatonicNotes[index];

    const oscMain = audioCtx.createOscillator();
    const oscHarmonic = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    oscMain.type = "sine";
    oscMain.frequency.setValueAtTime(freq, now);

    oscHarmonic.type = "triangle";
    oscHarmonic.frequency.setValueAtTime(freq * 2, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 1.1);

    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(0.075, now + 0.025);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    const harmonicGain = audioCtx.createGain();
    harmonicGain.gain.setValueAtTime(0.22, now);

    oscMain.connect(filter);
    oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscMain.start(now);
    oscHarmonic.start(now);
    oscMain.stop(now + 1.4);
    oscHarmonic.stop(now + 1.4);
  }

  const bubbles = Array.from({ length: 18 }, (_, idx) => ({
    x: (idx + 0.5) / 18,
    y: Math.random(),
    radius: 1.6 + (idx % 4) * 1.1,
    speed: 0.012 + (idx % 5) * 0.0045,
    wobblePhase: idx * 1.3
  }));

  const reeds = [
    { x: 0.84, height: 0.58, width: 10, phase: 0.2, lean: -14 },
    { x: 0.87, height: 0.74, width: 12, phase: 1.1, lean: -8 },
    { x: 0.90, height: 0.64, width: 9, phase: 2.0, lean: 6 },
    { x: 0.93, height: 0.82, width: 13, phase: 2.7, lean: -12 },
    { x: 0.96, height: 0.52, width: 9, phase: 3.5, lean: 10 }
  ];

  const ripples = [];

  function spawnRipple(clientX, clientY, withSound) {
    const rect = hero.getBoundingClientRect();
    const localX = typeof clientX === "number" ? clientX - rect.left : rect.width * (0.62 + Math.random() * 0.26);
    const localY = typeof clientY === "number" ? clientY - rect.top : rect.height * (0.28 + Math.random() * 0.42);

    ripples.push({
      x: localX,
      y: localY,
      radius: 8,
      maxRadius: 110 + Math.random() * 45,
      alpha: 0.42
    });

    if (withSound) {
      const ratio = rect.width > 0 ? localX / rect.width : 0.5;
      playWaterChime(ratio);
    }

    if (reducedMotionQuery.matches) {
      drawFrame(true);
    }
  }

  function getPalette() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) {
      return {
        caustic: "rgba(82, 199, 220, 0.085)",
        reed: "rgba(92, 200, 155, 0.22)",
        bubbleStroke: "rgba(180, 232, 245, 0.36)",
        ripple: "82, 199, 220"
      };
    }
    return {
      caustic: "rgba(255, 255, 255, 0.44)",
      reed: "rgba(40, 118, 86, 0.2)",
      bubbleStroke: "rgba(10, 110, 130, 0.26)",
      ripple: "10, 110, 130"
    };
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reducedMotionQuery.matches) {
      drawFrame(true);
    }
  }

  function drawFrame(isStatic) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const palette = getPalette();

    // Soft sunlight caustic ribbons descending from the top surface
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const baseX = width * (0.18 + i * 0.23) + Math.sin(time * 0.35 + i * 1.7) * 28;
      const topWidth = 48 + i * 14;
      const bottomShift = 70 + Math.cos(time * 0.25 + i) * 18;
      const grad = ctx.createLinearGradient(baseX, 0, baseX + bottomShift, height);
      grad.addColorStop(0, palette.caustic);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX, 0);
      ctx.lineTo(baseX + topWidth, 0);
      ctx.lineTo(baseX + topWidth + bottomShift + 45, height);
      ctx.lineTo(baseX + bottomShift - 20, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Gentle planted Vallisneria ribbons on the right margin of the tank
    ctx.save();
    ctx.fillStyle = palette.reed;
    for (const reed of reeds) {
      const rootX = width * reed.x;
      const tipY = height * (1 - reed.height);
      const sway = isStatic ? 0 : Math.sin(time * 0.9 + reed.phase) * 14;
      const ctrlX = rootX + reed.lean + sway * 0.55;
      const tipX = rootX + reed.lean * 0.7 + sway;

      ctx.beginPath();
      ctx.moveTo(rootX - reed.width * 0.5, height + 4);
      ctx.quadraticCurveTo(ctrlX - reed.width * 0.3, height * 0.62, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + reed.width * 0.45, height * 0.62, rootX + reed.width * 0.5, height + 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Rising micro-bubbles
    ctx.save();
    ctx.strokeStyle = palette.bubbleStroke;
    ctx.lineWidth = 1.1;
    for (const bubble of bubbles) {
      if (!isStatic) {
        bubble.y -= bubble.speed * 0.04;
        if (bubble.y < -0.05) {
          bubble.y = 1.05;
        }
      }
      const bx = bubble.x * width + Math.sin(time * 1.1 + bubble.wobblePhase) * 6;
      const by = bubble.y * height;
      ctx.beginPath();
      ctx.arc(bx, by, bubble.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Expanding water ripples from user taps
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      ctx.save();
      ctx.strokeStyle = `rgba(${palette.ripple}, ${r.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (r.radius > 22) {
        ctx.strokeStyle = `rgba(${palette.ripple}, ${(r.alpha * 0.5).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius * 0.62, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      if (!isStatic) {
        r.radius += 1.75;
        r.alpha *= 0.968;
        if (r.radius >= r.maxRadius || r.alpha < 0.015) {
          ripples.splice(i, 1);
        }
      }
    }
  }

  function loop() {
    time += 0.016;
    drawFrame(false);
    animFrameId = window.requestAnimationFrame(loop);
  }

  function start() {
    resize();
    if (reducedMotionQuery.matches) {
      drawFrame(true);
      return;
    }
    if (!animFrameId) {
      animFrameId = window.requestAnimationFrame(loop);
    }
  }

  hero.addEventListener("click", (event) => {
    if (event.target.closest("a, button, .profile-identity")) return;
    spawnRipple(event.clientX, event.clientY, true);
  });

  if (triggerBtn) {
    triggerBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      spawnRipple(null, null, true);
    });
  }

  if (ambientBtn) {
    ambientBtn.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      ambientBtn.setAttribute("aria-pressed", String(soundEnabled));
      if (ambientLabel) {
        ambientLabel.textContent = soundEnabled ? "音色已开" : "静水音色";
      }
      if (soundEnabled) {
        ensureAudioContext();
        spawnRipple(null, null, true);
      }
    });
  }

  window.addEventListener("resize", resize);
  window.addEventListener("cloudkkk-theme-change", () => {
    if (reducedMotionQuery.matches) {
      drawFrame(true);
    }
  });

  start();
})();
