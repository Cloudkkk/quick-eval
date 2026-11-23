import { createScene, palette } from './scene.js';
import { createTracking } from './tracking.js';

const get = id => document.getElementById(id);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const mix = (start, end, t) => start + (end - start) * t;
const ease = t => t * t * (3 - 2 * t);
const storageKey = 'plush-lab-arcade-v1';
const directions = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const directionKeys = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
};
const directionButtons = [...document.querySelectorAll('[data-direction]')];
const grab = get('grab');
const note = get('game-note');
const slider = get('view');

let stats = { attempts: 0, prizes: {}, sound: false };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && typeof saved === 'object') {
    stats = {
      attempts: Number.isSafeInteger(saved.attempts) && saved.attempts > 0 ? saved.attempts : 0,
      prizes: Object.fromEntries(Object.keys(palette).map(id => [
        id, Number.isSafeInteger(saved.prizes?.[id]) && saved.prizes[id] > 0 ? saved.prizes[id] : 0
      ])),
      sound: saved.sound === true
    };
  }
} catch { /* Storage can be disabled. The game still works in memory. */ }

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(stats)); } catch { /* Optional storage. */ }
}

function prizePicture(id, { body, cream, cheek }) {
  const ears = {
    bear: '<circle cx="10" cy="10" r="6"/><circle cx="26" cy="10" r="6"/>',
    rabbit: '<ellipse cx="12" cy="10" rx="4.5" ry="9" transform="rotate(-16 12 10)"/><ellipse cx="24" cy="10" rx="4.5" ry="9" transform="rotate(16 24 10)"/>',
    frog: '<circle cx="10" cy="13" r="6.5"/><circle cx="26" cy="13" r="6.5"/>',
    duck: '<ellipse cx="16" cy="9" rx="3" ry="5" transform="rotate(-25 16 9)"/>',
    cat: '<path d="M5 19 7 4l11 9L29 4l2 15Z"/>'
  };
  const mouth = id === 'duck'
    ? '<ellipse cx="18" cy="23.9" rx="6" ry="3" fill="#f1964b"/>'
    : '<path d="M15.3 24q2.7 3 5.4 0" fill="none" stroke="#4c2f49" stroke-width="1.4"/>';
  const eyeY = id === 'frog' ? 14 : 19;
  return `<svg class="prize-picture" viewBox="0 0 36 36" aria-hidden="true">
    <g fill="${body}">${ears[id]}<ellipse cx="18" cy="21" rx="14" ry="11.5"/></g>
    <ellipse cx="18" cy="24" rx="7.2" ry="4.2" fill="${cream}"/>
    <ellipse cx="8.3" cy="23" rx="2.3" ry="1.2" fill="${cheek}"/>
    <ellipse cx="27.7" cy="23" rx="2.3" ry="1.2" fill="${cheek}"/>
    <circle cx="13" cy="${eyeY}" r="1.4" fill="#4c2f49"/><circle cx="23" cy="${eyeY}" r="1.4" fill="#4c2f49"/>
    ${mouth}
  </svg>`;
}

for (const [id, colors] of Object.entries(palette)) {
  const item = document.createElement('li');
  item.id = `prize-${id}`;
  item.innerHTML = `${prizePicture(id, colors)}<span>${colors.name}</span><b></b>`;
  get('prizes').append(item);
}

function showStats() {
  const counts = Object.keys(palette).map(id => {
    const count = stats.prizes[id] || 0;
    const item = get(`prize-${id}`);
    item.dataset.found = String(count > 0);
    item.querySelector('b').textContent = `×${count}`;
    return count;
  });
  get('attempts').textContent = String(stats.attempts).padStart(2, '0');
  get('wins').textContent = String(counts.reduce((sum, count) => sum + count, 0)).padStart(2, '0');
  get('types-found').textContent = counts.filter(Boolean).length;
}
showStats();

let audio;
function playNotes(notes) {
  if (!stats.sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ??= new Audio();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const start = audio.currentTime;
    for (const [frequency, delay, duration, level] of notes) {
      const time = start + delay;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, time);
      gain.gain.exponentialRampToValueAtTime(level, time + .016);
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(time);
      oscillator.stop(time + duration + .01);
    }
  } catch { /* Audio playback is optional. */ }
}
const sound = get('sound');
function showSound() {
  const label = stats.sound ? '关闭音效' : '开启音效';
  sound.setAttribute('aria-pressed', String(stats.sound));
  sound.setAttribute('aria-label', label);
  sound.title = label;
  sound.querySelector('use').setAttribute('href', stats.sound ? '#i-sound' : '#i-muted');
}
showSound();
sound.addEventListener('click', () => {
  stats.sound = !stats.sound;
  showSound();
  save();
  playNotes([[587, 0, .13, .10], [784, .08, .16, .09]]);
});

let manualView = 0;
let headView = 0;
let trackingView = false;
let angle = 0;
let displayedAngle = 0;
const statusLabels = {
  off: '摄像头未开启', requesting: '等待摄像头权限', loading: '正在加载追踪模型',
  calibrating: '请正视镜头', active: '追踪中', missing: '未检测到人脸', error: '摄像头不可用'
};

function showTracking(state, detail) {
  trackingView = ['calibrating', 'active', 'missing'].includes(state);
  const cameraRunning = !['off', 'error'].includes(state);
  slider.disabled = trackingView;
  get('stage-mode').lastChild.textContent = trackingView ? ' 头部追踪' : ' 手动视角';
  get('tracking-status').textContent = statusLabels[state];
  get('tracking-dot').dataset.state = state === 'active' ? 'active' : state === 'off' ? 'off' : 'busy';
  get('calibrate').hidden = !trackingView;
  get('privacy').dataset.error = String(Boolean(detail));
  get('privacy').querySelector('span').textContent = detail || '画面仅在设备上处理';
  get('camera').querySelector('span').textContent = cameraRunning ? '关闭摄像头' : '开启摄像头';
  if (!trackingView) angle = headView = 0;
}

const tracking = createTracking(get('video'), showTracking, (tilt, view) => {
  angle = tilt;
  headView = view;
});
get('camera').addEventListener('click', () => {
  if (tracking.isRunning()) tracking.stop();
  else tracking.start();
});
get('calibrate').addEventListener('click', tracking.calibrate);
slider.addEventListener('input', () => { manualView = Number(slider.value) / 100; });
get('center-view').addEventListener('click', () => {
  if (trackingView) tracking.calibrate();
  else {
    slider.value = 0;
    manualView = 0;
  }
});
window.addEventListener('pagehide', () => tracking.stop());

const clawHome = { x: -.64, z: .10, y: 4.15 };
const chute = { x: -2.20, z: 1.23 };
const claw = { ...clawHome, closed: 0 };
const pressed = new Map();
let view = 0;
let gameScene;
let action;
let lastFrame = performance.now();
let lastRender = -Infinity;
let lastAim = '';
let stockEmpty = false;

function gameNote(message, tone = '') {
  note.querySelector('span').textContent = message;
  note.dataset.tone = tone;
}

function updateControls() {
  for (const button of directionButtons) button.disabled = Boolean(action) || stockEmpty || !gameScene;
  grab.disabled = Boolean(action) || !gameScene;
  grab.querySelector('span').textContent = action ? '抓取中…' : stockEmpty ? '补充娃娃' : '抓取娃娃';
}

function clearMovement() {
  pressed.clear();
  syncDirectionButtons();
}
function syncDirectionButtons() {
  for (const button of directionButtons) {
    button.classList.toggle('is-pressed', [...pressed.values()].includes(button.dataset.direction));
  }
}

function move(dx, dz, amount) {
  claw.x = clamp(claw.x + dx * amount, -2.24, 2.24);
  claw.z = clamp(claw.z + dz * amount, -1.20, 1.29);
}

function press(key, direction) {
  if (action || !gameScene || stockEmpty || pressed.has(key)) return;
  pressed.set(key, direction);
  move(...directions[direction], .14);
  syncDirectionButtons();
}
function release(key) {
  if (pressed.delete(key)) syncDirectionButtons();
}
for (const button of directionButtons) {
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    press(event.pointerId, button.dataset.direction);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => release(event.pointerId));
  }
  button.addEventListener('click', event => {
    if (event.detail === 0 && !action && gameScene && !stockEmpty) move(...directions[button.dataset.direction], .14);
  });
}
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.target.matches('input, textarea, select, [contenteditable=true]')) return;
  const direction = directionKeys[event.code];
  if (direction) {
    event.preventDefault();
    press(event.code, direction);
  }
  if (event.code === 'Space' && !event.repeat && !event.target.closest('button')) {
    event.preventDefault();
    useClaw();
  }
});
window.addEventListener('keyup', event => release(event.code));
window.addEventListener('blur', clearMovement);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearMovement();
});
grab.addEventListener('click', useClaw);

function aimedToy() {
  let best;
  let nearest = .50;
  for (const prize of gameScene.plushes) {
    if (prize.caught) continue;
    const distance = Math.hypot(prize.x - claw.x, prize.z - claw.z);
    if (distance < nearest) {
      best = prize;
      nearest = distance;
    }
  }
  return best;
}

function restock() {
  for (const prize of gameScene.plushes) {
    prize.toy.position.set(prize.x, 1.82, prize.z);
    prize.toy.rotation.y = prize.yaw;
    prize.toy.visible = prize.shade.visible = true;
    prize.caught = false;
  }
  Object.assign(claw, clawHome, { closed: 0 });
  stockEmpty = false;
  lastAim = '';
  gameNote('娃娃已补充，继续抓取', 'win');
  updateControls();
}

function useClaw() {
  if (!gameScene || action) return;
  if (stockEmpty) {
    restock();
    return;
  }
  clearMovement();
  const prize = aimedToy();
  action = {
    start: performance.now(),
    x: claw.x, z: claw.z, prize,
    bottom: prize ? prize.top + .20 : 2.14,
    released: false
  };
  stats.attempts++;
  showStats();
  save();
  updateControls();
  gameNote('夹爪下降中');
  playNotes([[330, 0, .19, .08], [247, .17, .22, .07]]);
}

function animateClaw(now) {
  const current = action;
  const elapsed = now - current.start;
  const progress = (start, end) => ease(clamp((elapsed - start) / (end - start), 0, 1));
  claw.y = mix(clawHome.y, current.bottom, progress(0, 670));
  claw.closed = progress(670, 900);
  if (elapsed >= 900) {
    claw.y = mix(current.bottom, clawHome.y, progress(900, 1580));
  }

  const prize = current.prize;
  if (prize && elapsed >= 900 && elapsed < 2380) {
    const carry = progress(1580, 2230);
    claw.x = mix(current.x, chute.x, carry);
    claw.z = mix(current.z, chute.z, carry);
    prize.shade.visible = false;
    prize.toy.position.set(mix(prize.x, claw.x, carry), 1.82 + claw.y - current.bottom, mix(prize.z, claw.z, carry));
    prize.toy.rotation.y = prize.yaw + Math.sin(carry * Math.PI) * .19;
  }
  if (prize && elapsed >= 2380 && elapsed < 2880) {
    claw.x = chute.x;
    claw.z = chute.z;
    claw.closed = 1 - progress(2380, 2500);
    const drop = clamp((elapsed - 2380) / 500, 0, 1);
    prize.toy.position.set(chute.x, 1.82 + clawHome.y - current.bottom - drop * drop * 3.1, chute.z);
    prize.toy.rotation.y = prize.yaw + drop * 1.4;
  }
  if (prize && elapsed >= 2810 && !current.released) {
    current.released = true;
    prize.toy.visible = false;
    prize.caught = true;
    stats.prizes[prize.id] = (stats.prizes[prize.id] || 0) + 1;
    showStats();
    save();
    gameNote(`抓到了${palette[prize.id].name}！`, 'win');
    playNotes([[523, 0, .20, .11], [659, .09, .20, .11], [784, .18, .20, .10], [1047, .27, .29, .09]]);
  }
  if (prize && elapsed >= 2880) {
    const returning = progress(2880, 3380);
    claw.x = mix(chute.x, current.x, returning);
    claw.z = mix(chute.z, current.z, returning);
    claw.closed = 0;
  }
  if (!prize && elapsed >= 1530) claw.closed = 1 - progress(1530, 1750);

  if (elapsed >= (prize ? 3380 : 1780)) {
    if (!prize) {
      gameNote('这次抓空了，试试调整位置', 'miss');
      playNotes([[330, 0, .17, .08], [220, .14, .25, .07]]);
    }
    stockEmpty = gameScene.plushes.every(toy => toy.caught);
    if (stockEmpty) gameNote('机舱已清空，可以补充娃娃', 'win');
    Object.assign(claw, { x: current.x, z: current.z, y: clawHome.y, closed: 0 });
    lastAim = aimedToy()?.id ?? '';
    action = undefined;
    updateControls();
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastFrame) / 1000, 0, .045);
  lastFrame = now;

  if (gameScene) {
    tracking.tick(now);
    if (action) animateClaw(now);
    if (pressed.size) {
      let dx = 0;
      let dz = 0;
      for (const direction of new Set(pressed.values())) {
        dx += directions[direction][0];
        dz += directions[direction][1];
      }
      const length = Math.hypot(dx, dz);
      if (length) move(dx / length, dz / length, 1.85 * dt);
    }
    if (now - lastRender < 15) return;
    lastRender = now;
    view = mix(view, trackingView ? headView : manualView, 1 - Math.exp(-dt * 9));
    displayedAngle = mix(displayedAngle, angle, 1 - Math.exp(-dt * 12));
    const target = !action && !stockEmpty ? aimedToy() : undefined;
    const targetId = target?.id ?? '';
    if (!action && targetId !== lastAim) {
      lastAim = targetId;
      gameNote(target ? `已瞄准${palette[target.id].name}` : '移动夹爪，瞄准娃娃');
    }
    const tilt = Math.abs(displayedAngle) < .5 ? 0 : Math.round(displayedAngle);
    get('head-angle').textContent = `${tilt > 0 ? '+' : ''}${tilt}°`;
    get('meter-mark').style.left = `${50 + clamp(displayedAngle / 28, -1, 1) * 46}%`;
    gameScene.draw({
      ...claw, view, aiming: !action && !stockEmpty,
      targetY: target ? target.top + .05 : 1.835, locked: Boolean(target)
    });
  }
}

try {
  gameScene = createScene(get('scene'));
  requestAnimationFrame(frame);
} catch (error) {
  console.error('Unable to initialize the 3D scene.', error);
  get('scene-message').hidden = false;
  get('scene-message').textContent = '当前环境无法启动 3D 画面，请用支持 WebGL 2 的浏览器打开。';
  get('camera').disabled = true;
  slider.disabled = true;
}
updateControls();
