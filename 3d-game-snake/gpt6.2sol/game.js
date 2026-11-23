"use strict";

(() => {
  const {
    TAU, add, sub, scale, dot, cross, length, normalize, project, clamp, mix, blend,
    sphere, travel, turn, angle, ground, random, World,
  } = Orbit;
  const $ = (id) => document.getElementById(id);
  const arena = $("arena");
  const space = $("space").getContext("2d");
  const overlay = $("overlay").getContext("2d");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const form = $("instructions");
  const modeText = {
    ready: ["等待起航", "开始游戏", "play", "拖动探索", "hand"],
    playing: ["航行中", "暂停游戏", "pause", "镜头跟随", "compass"],
    paused: ["航行暂停", "继续游戏", "play", "拖动探索", "hand"],
    over: ["航行结束", "再玩一次", "redo", "拖动探索", "hand"],
    won: ["航行完成", "再玩一次", "redo", "拖动探索", "hand"],
  };
  const directions = {
    up: [0, 1], left: [-1, 0], down: [0, -1], right: [1, 0],
  };
  const keyboard = {
    ArrowUp: "up", KeyW: "up", ArrowLeft: "left", KeyA: "left",
    ArrowDown: "down", KeyS: "down", ArrowRight: "right", KeyD: "right",
  };
  const HISTORY_SPACING = .018;
  const BEAD_SPACING = .094;
  const START_LENGTH = 15;
  const TARGET = 40;
  const STEP = 1 / 120;
  const INITIAL_FOOD = normalize([.58, .38, .76]);
  let mode = "ready", snake, food, frame, world;
  let front = [0, 0, 1], up = [0, 1, 0];
  let particles = [], popups = [], lastTime = 0, accumulator = 0, animationTime = 0;
  let drag = null, manualView = false, backdropDirty = true, audioContext;
  const fmt = (n) => String(n).padStart(2, "0");

  function readPref(key, fallback) {
    try { return localStorage.getItem("orbit-serpent:" + key) ?? fallback; }
    catch { return fallback; }
  }
  function savePref(key, value) {
    try { localStorage.setItem("orbit-serpent:" + key, value); }
    catch { /* Storage can be disabled in private or file browsing. */ }
  }
  let best = Math.max(0, Number(readPref("best", "0")) || 0);
  let sound = readPref("sound", "off") === "on";

  function applyAudioSwitch() {
    const label = sound ? "关闭音效" : "开启音效";
    $("audio").setAttribute("aria-pressed", sound);
    $("audio").setAttribute("aria-label", label);
    $("audio").title = label;
    setIcon($("audio"), sound ? "audio" : "mute");
  }
  function playSound(event) {
    if (!sound) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      audioContext ??= new Audio();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const notes = {
        start: [392, 523.25, 659.25],
        eat: [587.33, 783.99, 1046.50],
        over: [369.99, 293.66, 185],
        won: [523.25, 659.25, 783.99, 1046.50],
        toggle: [523.25],
      }[event];
      notes.forEach((hz, i) => {
        const start = audioContext.currentTime + i * .072;
        const oscillator = audioContext.createOscillator();
        const volume = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(hz, start);
        volume.gain.setValueAtTime(.0001, start);
        volume.gain.exponentialRampToValueAtTime(.09, start + .012);
        volume.gain.exponentialRampToValueAtTime(.0001, start + .25);
        oscillator.connect(volume).connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + .26);
      });
    } catch { /* Play remains available when audio is restricted. */ }
  }

  function setIcon(el, name) {
    el.querySelector("use").setAttribute("href", "#" + name + "-icon");
  }

  function resetCamera() {
    manualView = false;
    front = [0, 0, 1];
    up = [0, 1, 0];
    if (mode === "playing") {
      setFront(snake.p);
    }
  }
  function axes() { return [normalize(cross(up, front)), up, front]; }
  function setFront(direction) {
    const next = normalize(direction);
    const right = normalize(cross(up, front));
    const correctedUp = project(up, next);
    up = length(correctedUp) > .1 ? normalize(correctedUp) : normalize(cross(next, right));
    front = next;
  }
  function setMode(next) {
    mode = next;
    accumulator = 0;
    arena.dataset.state = next;
    const [state, action, icon, camera, cameraIcon] = modeText[mode];
    $("status-text").textContent = state;
    $("action").querySelector("span").textContent = action;
    setIcon($("action"), icon);
    $("camera-label").querySelector("span").textContent = camera;
    setIcon($("camera-label"), cameraIcon);
    $("restart").hidden = !["playing", "paused"].includes(mode);
    const activeMessage = mode === "over" || mode === "won" || mode === "paused";
    $("message").hidden = !activeMessage;
    if (activeMessage) {
      $("message-title").textContent = mode === "over" ? "撞到尾巴了！" : mode === "won" ? "星晶收集完成！" : "游戏已暂停";
      $("message-note").textContent = mode === "paused" ? "按空格或点按「继续游戏」" : `本局获得 ${snake.score} 分`;
    }
  }
  function updateScore() {
    if (snake.score > best) {
      best = snake.score;
      savePref("best", String(best));
    }
    $("score").textContent = fmt(snake.score);
    $("best").textContent = fmt(best);
  }

  function resetRound() {
    const curve = [
      [.33, .18, .92], [.19, .015, .98], [-.02, -.07, .99],
      [-.26, -.075, .96], [-.43, .028, .90], [-.45, .192, .87],
      [-.33, .31, .89], [-.17, .32, .93], [-.025, .24, .97],
    ].map(normalize);
    const trail = [curve[0]];
    let distance = 0;
    for (let i = 1; i < curve.length; i++) {
      const a = curve[i - 1], b = curve[i];
      const arc = angle(a, b);
      const tangent = normalize(project(b, a));
      for (let mark = HISTORY_SPACING - distance; mark <= arc; mark += HISTORY_SPACING) {
        trail.push(travel(a, tangent, mark));
      }
      distance = (distance + arc) % HISTORY_SPACING;
    }
    snake = {
      p: curve[0], dir: normalize(project(INITIAL_FOOD, curve[0])), trail,
      distance: 0, size: START_LENGTH, points: [], score: 0, turnRemaining: 0,
    };
    sampleBody();
    food = INITIAL_FOOD;
    particles = [];
    popups = [];
    updateScore();
    resetCamera();
  }
  function sampleBody() {
    const points = [snake.p];
    const { trail, size } = snake;
    for (let i = 1; i < size; i++) {
      const index = (i * BEAD_SPACING - snake.distance) / HISTORY_SPACING;
      const start = Math.floor(index);
      if (start >= trail.length - 1) break;
      points.push(normalize(blend(trail[start], trail[start + 1], index - start)));
    }
    snake.points = points;
  }
  function startRound() {
    resetRound();
    setMode("playing");
    playSound("start");
  }
  function togglePlay() {
    if (form.open || !world) return;
    if (mode === "playing") setMode("paused");
    else if (mode === "paused") setMode("playing");
    else startRound();
    if ($("restart").hidden && document.activeElement === $("restart")) $("action").focus();
  }
  function steer(direction) {
    if (mode !== "playing") return;
    const [x, y] = directions[direction];
    const [east, north] = axes();
    const ideal = project(add(scale(east, x), scale(north, y)), snake.p);
    if (length(ideal) < .11) return;
    const target = normalize(ideal);
    const cos = dot(snake.dir, target);
    if (cos < -.94) return;
    snake.turnRemaining = Math.atan2(dot(cross(snake.dir, target), snake.p), cos);
  }

  function chooseFood() {
    let bestPoint, bestSpacing = -1;
    const clear = [];
    // Favor the approach ahead, then check a uniform set of directions
    // so a tight coil cannot block every spawn candidate.
    for (let i = 0; i < 120; i++) {
      const p = i < 95
        ? travel(snake.p, turn(snake.dir, snake.p, (Math.random() - .5) * Math.PI * 1.65), .52 + Math.random() * .85)
        : sphere(Math.random() * TAU, Math.asin(2 * Math.random() - 1));
      if (dot(p, snake.p) > .94) continue;
      let proximity = -1;
      for (const segment of snake.points) proximity = Math.max(proximity, dot(p, segment));
      const spacing = 1 - proximity;
      if (spacing > bestSpacing) { bestPoint = p; bestSpacing = spacing; }
      if (spacing > .038 && dot(p, front) > .20) clear.push(p);
      if (clear.length >= 7) break;
    }
    return clear.length ? clear[Math.floor(Math.random() * clear.length)] : bestPoint;
  }

  function step() {
    const travelAngle = Math.min(.94, .40 + snake.score * .0021) * STEP;
    const turning = clamp(snake.turnRemaining, -5.85 * STEP, 5.85 * STEP);
    snake.turnRemaining -= turning;
    snake.dir = turn(snake.dir, snake.p, turning);
    const old = snake.p;
    snake.p = normalize(travel(old, snake.dir, travelAngle));
    snake.dir = normalize(project(snake.dir, snake.p));
    snake.distance += travelAngle;
    if (snake.distance >= HISTORY_SPACING) {
      snake.distance -= HISTORY_SPACING;
      snake.trail.unshift(travel(snake.p, scale(snake.dir, -1), snake.distance));
      // Keep reserve samples so growth appears from the tail as it advances.
      const limit = Math.ceil((snake.size + 3) * BEAD_SPACING / HISTORY_SPACING);
      if (snake.trail.length > limit) snake.trail.pop();
    }
    sampleBody();
    const threshold = Math.cos(.126);
    for (let i = 4; i < snake.points.length; i++) {
      if (dot(snake.p, snake.points[i]) > threshold) {
        setMode("over");
        playSound("over");
        return;
      }
    }
    if (food && dot(snake.p, food) > Math.cos(.149)) {
      burst(food);
      snake.size += 2;
      snake.score += 10;
      updateScore();
      if (snake.score === TARGET * 10) {
        food = null;
        setMode("won");
        playSound("won");
        return;
      }
      food = chooseFood();
      playSound("eat");
    }
  }

  const field = random(89381);
  const stars = Array.from({ length: 340 }, () => [field(), field(), field(), field()]);
  function layout() {
    const { width: w, height: h } = arena.getBoundingClientRect();
    const innerWidth = w - 2, innerHeight = h - 2;
    if (innerWidth < 1 || innerHeight < 1) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const canvas of [$("space"), $("world"), $("overlay")]) {
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
    }
    const narrow = innerWidth < 460;
    frame = {
      w: innerWidth, h: innerHeight, cx: innerWidth * .5, cy: innerHeight * .493,
      r: Math.min(innerWidth * (narrow ? .354 : .324), innerHeight * .364),
      dpr,
    };
    backdropDirty = true;
  }

  function line(ctx, x, y, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function sparkle(ctx, x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.quadraticCurveTo(x + radius * .13, y - radius * .13, x + radius * .68, y);
    ctx.quadraticCurveTo(x + radius * .13, y + radius * .13, x, y + radius);
    ctx.quadraticCurveTo(x - radius * .13, y + radius * .13, x - radius * .68, y);
    ctx.quadraticCurveTo(x - radius * .13, y - radius * .13, x, y - radius);
    ctx.fill();
  }
  function orbitLines(ctx, near) {
    const { cx, cy, r } = frame;
    const tilt = -.219;
    const rings = [
      [1.56, .157, .14, near ? "#f9c1b56f" : "#f9c4c285", .75],
      [1.50, .185, .137, near ? "#efbdc7be" : "#ffcfce95", 1.05],
      [1.62, .210, .131, near ? "#f4c6d549" : "#f1b9dc64", .63],
    ];
    for (const [dx, dy, off, color, width] of rings) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * off, dx * r, dy * r, tilt, near ? 0 : Math.PI, near ? Math.PI : TAU);
      ctx.stroke();
    }
  }
  function moon(ctx, x, y, r) {
    const glow = ctx.createRadialGradient(x, y, r * .75, x, y, r * 2.8);
    glow.addColorStop(0, "#f5b0be45");
    glow.addColorStop(1, "#f5b0be00");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    const fill = ctx.createRadialGradient(x - r * .40, y - r * .53, 0, x, y, r * 1.2);
    fill.addColorStop(0, "#ffc5bc");
    fill.addColorStop(.44, "#cb8aaa");
    fill.addColorStop(1, "#684974");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#fbc2c84e";
    ctx.lineWidth = .6;
    ctx.stroke();
    for (const [a, b, c] of [[-.31, -.17, .22], [.39, -.21, .11], [.16, .37, .26], [-.45, .43, .12]]) {
      ctx.fillStyle = "#754b7670";
      ctx.beginPath();
      ctx.ellipse(x + a * r, y + b * r, c * r, .62 * c * r, -.42, 0, TAU);
      ctx.fill();
    }
  }
  function background() {
    const { w, h, cx, cy, r, dpr } = frame;
    space.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = space.createRadialGradient(cx * .94, cy * .9, 0, cx, cy, Math.hypot(w, h) * .59);
    bg.addColorStop(0, "#a66d91");
    bg.addColorStop(.26, "#805984");
    bg.addColorStop(.65, "#4b315c");
    bg.addColorStop(1, "#2d203e");
    space.fillStyle = bg;
    space.fillRect(0, 0, w, h);
    const wash = space.createLinearGradient(0, h, w, 0);
    wash.addColorStop(0, "#1e193746");
    wash.addColorStop(.48, "#bb75990c");
    wash.addColorStop(.79, "#e5a4bd17");
    wash.addColorStop(1, "#4226444e");
    space.fillStyle = wash;
    space.fillRect(0, 0, w, h);

    space.fillStyle = "#f7d9ed13";
    const gap = 27;
    for (let y = 12; y < h; y += gap) {
      for (let x = 12; x < w; x += gap) {
        space.fillRect(x, y, 1, 1);
      }
    }
    for (const [x, y, brightness, kind] of stars) {
      if (w < 400 && kind < .38) continue;
      const radius = .33 + brightness ** 5 * .98;
      const alpha = .10 + brightness ** 2.7 * .44;
      space.fillStyle = `rgba(255,222,235,${alpha})`;
      space.beginPath();
      space.arc(x * w, y * h, radius, 0, TAU);
      space.fill();
    }
    for (const [x, y, size] of [[.128, .52, 7.5], [.835, .25, 6], [.88, .68, 8], [.208, .181, 5.8], [.376, .87, 4.6], [.676, .12, 4.5]]) {
      sparkle(space, x * w, y * h, size, "#ffe1e9bb");
      space.strokeStyle = "#ffe3ed30";
      space.lineWidth = .65;
      space.beginPath();
      space.arc(x * w, y * h, size * 1.35, 0, TAU);
      space.stroke();
    }
    const halo = space.createRadialGradient(cx, cy, r * .86, cx, cy, r * 1.36);
    halo.addColorStop(0, "#f9aec33c");
    halo.addColorStop(.39, "#f9b7d064");
    halo.addColorStop(1, "#d591d700");
    space.fillStyle = halo;
    space.fillRect(cx - r * 1.4, cy - r * 1.4, r * 2.8, r * 2.8);
    space.strokeStyle = "#ecd6f03c";
    space.lineWidth = .7;
    space.setLineDash([1, 4.5]);
    space.beginPath();
    space.arc(cx, cy, r * 1.225, 0, TAU);
    space.stroke();
    space.setLineDash([]);
    space.strokeStyle = "#f1d2e425";
    space.beginPath();
    space.arc(cx, cy, r * 1.215, -.86, .67);
    space.stroke();
    space.beginPath();
    space.arc(cx, cy, r * 1.215, 2.19, 4.39);
    space.stroke();
    for (const [x, y] of [[cx, cy - r * 1.225], [cx, cy + r * 1.225], [cx - r * 1.225, cy], [cx + r * 1.225, cy]]) {
      line(space, x - 4, y, x + 4, y);
      line(space, x, y - 4, x, y + 4);
    }
    orbitLines(space, false);
    if (w > 460) moon(space, cx - r * 1.32, cy - r * .63, r * .091);
    moon(space, cx + r * 1.31, cy + r * .53, r * .043);
  }

  function screenPoint(p, view) {
    return [frame.cx + dot(p, view[0]) * frame.r,
            frame.cy - dot(p, view[1]) * frame.r,
            dot(p, view[2])];
  }
  function burst(at) {
    popups.push({ p: at, age: 0 });
    if (reducedMotion) return;
    for (let i = 0; i < 22; i++) {
      particles.push({ p: at, age: 0, direction: Math.random() * TAU, speed: 23 + Math.random() * 95, size: 1 + Math.random() * 4 });
    }
  }
  function foreground(view, elapsed) {
    const { w, h, r, cx, cy, dpr } = frame;
    overlay.setTransform(dpr, 0, 0, dpr, 0, 0);
    overlay.clearRect(0, 0, w, h);
    orbitLines(overlay, true);
    if (food) {
      const [x, y, z] = screenPoint(scale(food, ground(food) + .124 + Math.sin(animationTime * 3.2) * .018), view);
      if (z > -.08) {
        const glowSize = r * .245;
        const light = overlay.createRadialGradient(x, y, 0, x, y, glowSize);
        light.addColorStop(0, "#ffd68b75");
        light.addColorStop(.24, "#ffca6852");
        light.addColorStop(1, "#ffb86c00");
        overlay.fillStyle = light;
        overlay.fillRect(x - glowSize, y - glowSize, glowSize * 2, glowSize * 2);
        const sparkleSize = r * .031;
        sparkle(overlay, x + r * .095, y - r * .087, sparkleSize * (1 + .17 * Math.sin(animationTime * 2.6)), "#fff0c3df");
        sparkle(overlay, x - r * .093, y + r * .045, sparkleSize * .64, "#ffdda6bf");
      } else if (mode === "playing") {
        const heading = Math.atan2(y - cy, x - cx);
        const px = cx + Math.cos(heading) * r * 1.16;
        const py = cy + Math.sin(heading) * r * 1.16;
        overlay.save();
        overlay.translate(px, py);
        overlay.rotate(heading);
        overlay.fillStyle = "#392341db";
        overlay.strokeStyle = "#ffcd8f";
        overlay.lineWidth = 1;
        overlay.beginPath();
        overlay.arc(0, 0, 12, 0, TAU);
        overlay.fill();
        overlay.stroke();
        overlay.fillStyle = "#ffd283";
        overlay.beginPath();
        overlay.moveTo(6, 0);
        overlay.lineTo(-3, -4);
        overlay.lineTo(-3, 4);
        overlay.closePath();
        overlay.fill();
        overlay.restore();
      }
    }
    particles = particles.filter((item) => item.age < .72);
    for (const item of particles) {
      item.age += elapsed;
      const [x, y, z] = screenPoint(scale(item.p, 1.12), view);
      if (z < -.09) continue;
      const t = item.age;
      overlay.globalAlpha = clamp(1 - t / .72, 0, 1);
      sparkle(overlay, x + Math.cos(item.direction) * item.speed * t, y + Math.sin(item.direction) * item.speed * t, item.size, "#ffe1a0");
    }
    popups = popups.filter((item) => item.age < .95);
    for (const item of popups) {
      item.age += elapsed;
      const [x, y, z] = screenPoint(scale(item.p, 1.13), view);
      if (z < -.12) continue;
      overlay.globalAlpha = clamp((1 - item.age) * 2.1, 0, 1);
      overlay.textAlign = "center";
      overlay.font = "800 20px system-ui, sans-serif";
      overlay.lineWidth = 4;
      overlay.strokeStyle = "#583248";
      overlay.fillStyle = "#fff0bd";
      const lift = reducedMotion ? 17 : 15 + item.age * 43;
      overlay.strokeText("+10", x, y - lift);
      overlay.fillText("+10", x, y - lift);
    }
    overlay.globalAlpha = 1;
  }

  function follow(elapsed) {
    if (mode === "ready" && !manualView && !reducedMotion && !form.open) {
      setFront([.055 * Math.sin(animationTime * .43), .026 * Math.sin(animationTime * .34), 1]);
    } else if (mode === "playing") {
      const aimed = normalize(add(snake.p, scale(snake.dir, .14)));
      const separation = angle(aimed, front);
      const factor = 1 - Math.exp(-2.9 * elapsed * clamp((separation - .35) * 2.3, 0, 1));
      if (factor > 0) setFront(blend(front, aimed, factor));
    }
  }
  function loop(ms) {
    const elapsed = lastTime ? Math.min(.065, (ms - lastTime) / 1000) : 0;
    lastTime = ms;
    if (!world || !frame || document.hidden) {
      requestAnimationFrame(loop);
      return;
    }
    if (!reducedMotion) animationTime += elapsed;
    if (mode === "playing") {
      accumulator += elapsed;
      while (accumulator >= STEP && mode === "playing") {
        accumulator -= STEP;
        step();
      }
    }
    follow(elapsed);
    if (backdropDirty) {
      background();
      backdropDirty = false;
    }
    const view = axes();
    world.render(frame, view, snake, food, animationTime);
    foreground(view, elapsed);
    requestAnimationFrame(loop);
  }

  $("audio").addEventListener("click", () => {
    sound = !sound;
    savePref("sound", sound ? "on" : "off");
    applyAudioSwitch();
    playSound("toggle");
  });
  $("help").addEventListener("click", () => {
    if (mode === "playing") setMode("paused");
    form.showModal();
  });
  $("close-help").addEventListener("click", () => form.close());
  $("got-it").addEventListener("click", () => form.close());
  form.addEventListener("click", (event) => {
    if (event.target !== form) return;
    const { left, right, top, bottom } = form.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) form.close();
  });
  $("action").addEventListener("click", togglePlay);
  $("restart").addEventListener("click", () => {
    startRound();
    $("action").focus();
  });
  $("recenter").addEventListener("click", resetCamera);
  document.querySelectorAll(".dpad button").forEach((button) => {
    button.addEventListener("click", () => steer(button.dataset.direction));
  });
  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented || form.open || !world) return;
    if (event.code === "Space" || event.code === "Escape" && mode === "playing") {
      if (event.code === "Space" && event.target.closest?.("button")) return;
      event.preventDefault();
      if (!event.repeat) togglePlay();
    }
    const direction = keyboard[event.code];
    if (direction && mode === "playing") {
      event.preventDefault();
      if (!event.repeat) steer(direction);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "playing") setMode("paused");
  });
  arena.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    arena.setPointerCapture(event.pointerId);
    if (mode !== "playing") arena.classList.add("dragging");
  });
  arena.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (mode === "playing") {
      if (Math.hypot(dx, dy) < 21) return;
      steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    } else {
      const [east, north] = axes();
      setFront(add(front, add(scale(east, -clamp(dx, -70, 70) * .008), scale(north, clamp(dy, -70, 70) * .008))));
      manualView = true;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  function stopDrag(event) {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    arena.classList.remove("dragging");
  }
  arena.addEventListener("pointerup", stopDrag);
  arena.addEventListener("pointercancel", stopDrag);
  arena.addEventListener("lostpointercapture", stopDrag);

  applyAudioSwitch();
  resetRound();
  try {
    world = new World($("world"));
  } catch (error) {
    console.error(error);
    $("graphics-note").hidden = false;
    $("action").disabled = true;
  }
  $("world").addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    world = null;
    if (mode === "playing") setMode("paused");
    $("graphics-note").hidden = false;
    $("action").disabled = true;
    $("restart").disabled = true;
  });
  $("world").addEventListener("webglcontextrestored", () => {
    try {
      world = new World($("world"));
      $("graphics-note").hidden = true;
      $("action").disabled = false;
      $("restart").disabled = false;
    } catch (error) {
      console.error(error);
    }
  });
  new ResizeObserver(layout).observe(arena);
  layout();
  if (frame) background();
  requestAnimationFrame(loop);
})();
