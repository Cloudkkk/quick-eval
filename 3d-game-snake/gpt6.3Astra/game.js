import * as T from "three";
import { $, backdrop, rng } from "./art.js";
import {
  V,
  at,
  group,
  ball,
  box,
  line,
  cyl,
  attach,
  environment,
  rotors,
  props,
  shadow,
  fold,
  batch,
  Z,
  Y,
  pi,
} from "./world.js";
const canvas = $("#scene"),
  main = $("main");
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: "high-performance",
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-20, 20, 15, -15, 0.1, 110);
cam.position.z = 60;
const sun = new T.DirectionalLight(0xfff3dc, 2.28);
sun.position.set(-9, 16, 19);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 55 });
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.00026;
sun.shadow.normalBias = 0.024;
const fill = new T.DirectionalLight(0xbdefff, 1.87);
fill.position.set(2, 3, -5);
scene.add(new T.HemisphereLight(0xfffaff, 0x859ae6, 1.56), sun, fill);
const world = group(scene),
  sky = group(scene);
environment(world);
let W,
  H,
  cx,
  cy,
  R,
  scale,
  zoom = 1;
function resize() {
  W = innerWidth;
  H = innerHeight;
  cx = W * 0.5;
  let mobile = W <= 760 && H > 580;
  R = Math.min(
    H * (mobile ? 0.292 : H <= 580 ? 0.282 : H < 685 ? 0.283 : 0.304),
    W * (mobile ? 0.366 : 0.342),
  );
  cy = H * (mobile ? 0.505 : H <= 580 ? 0.47 : H < 685 ? 0.45 : 0.462);
  if (mobile) {
    let top = $("#score").getBoundingClientRect().height + Math.min(H * 0.17, W * 0.34),
      end = H - Math.max(H * 0.06, 24) - Math.max(64, H * 0.087) - Math.max(17, H * 0.029) - 24;
    cy = (top + end) / 2;
    R = Math.min(R, (end - top) * 0.396);
  }
  scale = R / 10;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(3900000 / W / H)));
  renderer.setSize(W, H, false);
  camera();
  backdrop(W, H, cx, cy, R);
}
function camera() {
  let s = scale * zoom,
    center = cy + ((H * 0.5 - cy) * (zoom - 1)) / 0.25;
  Object.assign(cam, { left: -cx / s, right: cx / s, top: center / s, bottom: (center - H) / s });
  cam.updateProjectionMatrix();
}
const cloudData = [
  [-12.01, 4.43, 0.83],
  [-11.75, -3.65, 0.64],
  [10.6, 5.94, 0.68],
  [11.6, -2.6, 0.93],
  [7.72, -8.34, 0.57],
  [-8.64, -7.93, 0.45],
];
const clouds = cloudData.map(([x, y, s], i) => {
  let g = group(sky, x, y, i === 1 || i === 3 ? 5 : -3);
  for (let [a, b, r] of [
    [-1.14, -0.09, 0.51],
    [-0.53, 0.19, 0.68],
    [0.18, 0.34, 0.85],
    [0.97, -0.04, 0.57],
    [0.09, -0.12, 0.76],
  ]) {
    let t = ball(g, 0xfffaf3, a, b, 0, r, r * 0.92, r, 1);
    t.castShadow = false;
  }
  g.scale.setScalar(s);
  g.rotation.z = i % 2 ? -0.08 : 0.09;
  return g;
});
function balloon() {
  let o = group(sky, -11.54, 7.84, 0);
  for (let i = 0; i < 12; i++) {
    let v = (i * pi) / 6;
    let g = group(o);
    g.rotation.y = v;
    let c = i % 2 ? 0xfff4c9 : 0xff4b36;
    let mesh = new T.Mesh(
      new T.LatheGeometry(
        [
          [0.24, -1.02],
          [0.37, -0.82],
          [0.59, -0.59],
          [0.77, -0.31],
          [0.84, 0.02],
          [0.81, 0.29],
          [0.68, 0.56],
          [0.52, 0.71],
          [0.31, 0.81],
          [0.01, 0.85],
        ].map(([a, b]) => new T.Vector2(a, b)),
        4,
        v,
        pi / 6 + 0.002,
      ),
      new T.MeshPhongMaterial({ color: c, side: T.DoubleSide }),
    );
    o.add(mesh);
  }
  cyl(o, 0x814633, 0, -1.08, 0, 0.27, 0.22, 0.15);
  for (let i of [-1, 1])
    line(
      o,
      0x682f26,
      [
        [i * 0.22, -1.04, 0],
        [i * 0.17, -1.49, 0],
      ],
      0.022,
    );
  cyl(o, 0xd48235, 0, -1.6, 0, 0.243, 0.175, 0.36, 8);
  cyl(o, 0x794227, 0, -1.45, 0, 0.258, 0.258, 0.079, 8);
  o.rotation.z = 0.2;
  return o;
}
const aerostat = balloon();
const palettes = [
  [0xffbb1e, 0xffd635, 0xffec87],
  [0x8a48ff, 0xb27aff, 0xe0b6ff],
  [0xff5482, 0xff89aa, 0xffd2d3],
  [0x0ab7bf, 0x45e4e1, 0xb5fff3],
];
let state = "home",
  page = "",
  score = 0,
  best = 0,
  speed = 1,
  skin = 0,
  sound = true,
  ac;
try {
  [best, speed, skin, sound] = JSON.parse(localStorage.snakeplanet2);
} catch {}
function save() {
  try {
    localStorage.snakeplanet2 = JSON.stringify([best, speed, skin, sound]);
  } catch {}
}
const bodyMat = new T.MeshPhongMaterial({ shininess: 28, specular: 0x523421 }),
  headMat = bodyMat.clone(),
  dotMat = bodyMat.clone();
function recolor() {
  [bodyMat, headMat, dotMat].forEach((m, i) => m.color.setHex(palettes[skin][i]));
}
recolor();
const face = group(world),
  head = group(face),
  eyes = [];
shadow(face, 1.53, 1.48).rotation.x = pi / 2;
ball(head, headMat, 0, 0, 0.85, 1.11, 1.01, 0.92);
ball(head, headMat, 0.53, -0.16, 1.12, 0.77, 0.697, 0.64);
for (let j of [-1, 1]) {
  let e = group(head, 0.11, j * 0.55, 1.628);
  eyes.push(e);
  ball(e, 0xfffef2, 0, 0, 0, 0.426, 0.406, 0.334);
  ball(e, 0x1d1226, 0.121, -0.014, 0.23, 0.254, 0.258, 0.196);
  ball(e, 0xffffff, 0.059, 0.068, 0.408, 0.081);
  ball(e, 0xffffff, 0.226, -0.094, 0.401, 0.036);
  ball(head, 0xb86419, 0.98, j * 0.156 - 0.09, 1.614, 0.063, 0.049, 0.046);
  ball(head, 0xff804d, -0.33, j * 0.777, 1.368, 0.183, 0.123, 0.095);
}
line(
  head,
  0x612a30,
  [
    [0.36, -0.76, 1.29],
    [0.53, -0.771, 1.358],
    [0.89, -0.68, 1.368],
    [1.14, -0.43, 1.344],
    [1.258, -0.21, 1.264],
  ],
  0.043,
);
const tongue = group(head, 1.02, -0.58, 1.345);
for (let i of [-1, 1])
  line(
    tongue,
    0xfe3651,
    [
      [0, 0, 0],
      [0.27, -0.09, 0.011],
      [0.51, -0.09, 0.01],
      [0.69, -0.088 + i * 0.13, 0.01],
    ],
    0.055,
  );
let segments = [];
function segment() {
  let o = group(world),
    s = group(o);
  shadow(o, 1.01, 1.01).rotation.x = pi / 2;
  ball(s, bodyMat, 0, 0, 0.55, 0.73, 0.68, 0.65);
  ball(s, dotMat, -0.09, 0.124, 1.18, 0.207, 0.138, 0.034);
  ball(s, dotMat, 0.14, -0.113, 1.176, 0.091, 0.079, 0.035);
  segments.push({ o, s });
}
const appleMat = new T.MeshPhongMaterial({ color: 0xff2029, specular: 0x551717, shininess: 14 });
function apple(p) {
  let o = attach(world, p),
    g = group(o);
  shadow(o, 1.18);
  for (let j of [-1, 1]) ball(g, appleMat, 0.17 * j, 0, 0, 0.55, 0.652, 0.621).rotation.z = -0.18 * j;
  line(
    g,
    0x5a2b21,
    [
      [0, 0.38, 0],
      [0, 0.72, 0],
      [-0.145, 0.99, 0],
    ],
    0.077,
  );
  ball(g, 0x49ba36, 0.222, 0.781, 0, 0.354, 0.16, 0.118, 1).rotation.z = 0.52;
  ball(g, 0xb4ed3f, 0.2, 0.82, 0.04, 0.266, 0.073, 0.09, 1).rotation.z = 0.6;
  ball(g, 0xffefde, -0.362, 0.238, 0.55, 0.093, 0.165, 0.043).rotation.z = -0.56;
  ball(g, 0xffd6bb, -0.455, 0.022, 0.535, 0.045);
  return { o, g, p };
}
let apples = [
  [4.9, 0.05],
  [-4.58, -2.5],
  [1.018, 4.07],
  [1.28, -6.48],
  [-5.53, 1.43],
  [7.21, 4.1],
  [-3.52, -6.28],
  [2, 1, -1],
  [-6, 3, -1],
  [6, -5, -1],
  [-4, -6, -1],
  [3, 7, -1],
  [9, -2, -1],
  [-7, -4.3, -1],
].map((v) => apple(at(...v)));
const path = new T.CatmullRomCurve3(
  [
    [1.43, 0],
    [0.22, 0],
    [-1.5, 0.78],
    [-3, 0.61],
    [-3.58, -0.54],
    [-2.95, -1.59],
    [-1.32, -2.02],
    [-0.035, -2.83],
    [-0.32, -4.28],
    [-1.89, -4.93],
    [-3.64, -4.85],
  ].map(([x, y]) => at(x, y)),
);
const STEP = 0.009,
  gap = 9;
let trail = [],
  size,
  dir,
  turns,
  travel,
  advance,
  normal = V(),
  rot = new T.Quaternion(),
  flash = 0;
function reset() {
  score = 0;
  flash = 0;
  refill = 0;
  refresh();
  size = Math.round(path.getLength() / (STEP * gap));
  trail = [];
  for (let i = 0; i <= (size + 1) * gap; i++)
    trail.push(path.getPointAt(Math.min(1, (i * STEP) / path.getLength())).normalize());
  normal.copy(trail[0]);
  dir = 0;
  turns = [];
  travel = 0;
  advance = 0;
  world.quaternion.identity();
  apples.forEach(({ o, p }, i) => {
    p.copy(initial[i]);
    o.position.copy(p).multiplyScalar(10);
  });
}
const initial = apples.map((a) => a.p.clone());
let dirVec = [V(1, 0, 0), V(0, 1, 0), V(-1, 0, 0), V(0, -1, 0)];
function orient(o, p, d) {
  let t = d.clone().projectOnPlane(p).normalize();
  o.position.copy(p).multiplyScalar(10);
  o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(t, V().crossVectors(p, t), p));
}
function display(t, dt) {
  let inv = world.quaternion.clone().invert();
  let sample = [normal];
  orient(face, normal, dirVec[dir].clone().applyQuaternion(inv));
  let idle = state == "home";
  head.rotation.z = idle ? -0.12 + 0.035 * Math.sin(2 * t) : 0;
  head.position.z = idle ? 0.09 + 0.06 * Math.sin(3 * t) : 0.055 + 0.09 * flash;
  eyes.forEach((e) => (e.scale.x = 1 - 0.92 * Math.pow(Math.max(0, Math.cos(1.55 * t + 2)), 140)));
  tongue.scale.x = 0.79 + Math.sin(t * 6) * 0.19;
  while (segments.length < size) segment();
  segments.forEach(({ o, s }, i) => {
    o.visible = i < size;
    if (!o.visible) return;
    let j = (i + 1) * gap - Math.round(Math.max(0, 5 - size + i) ** 2 * 0.57),
      p = trail[j] || trail.at(-1);
    sample.push(p);
    orient(o, p, trail[j - 3] || normal);
    let a = Math.min(1, 0.32 + (size - 1 - i) * 0.165) * (1 + Math.max(0, 1 - i / 4) * 0.09);
    o.scale.setScalar(a);
    s.rotation.z = Math.sin(i * 1.4) * 0.6;
  });
  fold(sample, dt, idle);
  apples.forEach(({ o, p, g }, i) => {
    let v = p.clone().applyQuaternion(world.quaternion);
    o.visible = v.z > -0.38;
    if (!o.visible) return;
    let y = Y.clone().projectOnPlane(v).normalize(),
      x = V().crossVectors(y, v);
    g.quaternion
      .copy(o.quaternion)
      .invert()
      .multiply(inv)
      .multiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, v)));
    g.position.set(0, 0.836 + 0.09 * Math.sin(t * 2.7 + i * 3), 0);
    g.rotateZ(0.16 * Math.sin(i * 2.7 + 0.87 * t));
    o.scale.setScalar(idle && i > 0 ? 0.79 : 1);
  });
}
// Emit small pinpoints in the sky without redrawing its background texture.
const twinkles = Array.from({ length: 17 }, (_, i) => {
  let dot = document.createElement("i");
  dot.className = "twinkle";
  dot.style.cssText =
    "left:" +
    ((i * 43 + 17) % 99) +
    "%;top:" +
    ((i * 29 + 32) % 96) +
    "%;animation-delay:-" +
    i * 0.65 +
    "s";
  main.append(dot);
});
const sparks = [];
let elapsed = 0;
let previousRender = 0;
function tick(t) {
  requestAnimationFrame(tick);
  if (t - previousRender < (state === "home" ? 1000 / 36 : 1000 / 100)) return;
  previousRender = t;
  let dt = Math.min(0.09, Math.max(0, (t - last) / 1000));
  last = t;
  if (page) return;
  elapsed += dt;
  t = elapsed;
  if (state == "play") move(dt);
  flash = Math.max(0, flash - 3 * dt);
  zoom += ((state == "home" ? 1 : 1.25) - zoom) * (1 - Math.exp(-dt * 4.5));
  camera();
  rotors.forEach((r) => (r.rotation.z = t * 0.74 + 0.47));
  clouds.forEach((g, i) => {
    g.position.x = cloudData[i][0] + 0.41 * Math.sin(t * 0.44 + i * 3);
    g.position.y = cloudData[i][1] + 0.2 * Math.cos(0.5 * t + i);
  });
  aerostat.position.y = 7.65 + 0.44 * Math.sin(t * 0.87);
  aerostat.rotation.z = 0.14 + 0.084 * Math.cos(t * 0.76);
  if (state == "home")
    world.quaternion.setFromEuler(
      new T.Euler(0.016 * Math.sin(t * 0.5), 0.036 * Math.sin(t * 0.38), 0.012 * Math.cos(0.45 * t)),
    );
  display(t, dt);
  for (let s of sparks) {
    s.life -= dt;
    s.obj.visible = s.life > 0;
    if (s.obj.visible) {
      s.obj.position.addScaledVector(s.vel, dt);
      s.obj.scale.setScalar(s.life * 0.42);
      s.obj.rotation.z += dt * 9;
    }
  }
  renderer.render(scene, cam);
}
function refresh() {
  $("#points").textContent = score;
  $("#best").textContent = best;
  $("#score").title = "已吃苹果 " + score + " · 最高纪录 " + best;
  $("#audio use").setAttribute("href", sound ? "#sound" : "#mute");
  $("#audio").setAttribute("aria-label", sound ? "关闭音效" : "开启音效");
}
function boot() {
  reset();
  resize();
  addEventListener("resize", resize);
  requestAnimationFrame(tick);
}
let last = performance.now();
function tone(notes, time = 0.11, type = "sine") {
  if (!sound) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume();
    notes.forEach((n, i) => {
      let oscillator = ac.createOscillator(),
        gain = ac.createGain(),
        at = ac.currentTime + i * time * 0.73;
      oscillator.type = type;
      oscillator.frequency.value = n;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.083, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + time * 1.9);
      oscillator.connect(gain).connect(ac.destination);
      oscillator.start(at);
      oscillator.stop(at + time * 2);
    });
  } catch {}
}
function pop() {
  if (!sparks.length)
    for (let i = 0; i < 17; i++)
      sparks.push({
        obj: ball(world, [0xffec48, 0xffffff, 0xff6339, 0xffc300][i % 4], 0, 0, 0, 0.14, 0.15, 0.14, 0),
      });
  for (let s of sparks) {
    s.life = Math.random() * 0.24 + 0.32;
    s.obj.position.copy(normal).multiplyScalar(11.38);
    s.vel = V()
      .randomDirection()
      .multiplyScalar(4 + Math.random() * 3)
      .addScaledVector(normal, 1);
  }
  score++;
  best = Math.max(score, best);
  save();
  refresh();
  flash = 1;
  let reward = document.createElement("span"),
    p = normal.clone().multiplyScalar(11.4).project(cam);
  reward.className = "reward";
  reward.style.left = (p.x + 1) * 50 + "%";
  reward.style.top = (1 - p.y) * 50 + "%";
  reward.textContent = "+1";
  main.append(reward);
  reward.onanimationend = () => reward.remove();
  size += 2;
  for (let i = 0; i < gap * 2; i++) trail.push(trail.at(-1).clone());
  tone(score % 5 ? [740, 988] : [660, 880, 1108, 1320]);
  $("#score").animate?.([{ scale: "1" }, { scale: "1.14" }, { scale: "1" }], { duration: 280 });
}
function place(a, candidate) {
  for (let tries = 0; tries < 100; tries++) {
    let v = candidate?.() || V().randomDirection();
    // Leave new fruit off the current great circle so a turn is needed to collect it.
    let viewPoint = v.clone().applyQuaternion(world.quaternion);
    if (Math.abs(dir % 2 ? viewPoint.x : viewPoint.y) < 0.22) continue;
    if (
      v.distanceTo(normal) < 0.47 ||
      apples.some((b) => b !== a && b.p.distanceTo(v) < 0.38) ||
      trail.some((p) => p.distanceTo(v) < 0.22) ||
      props.some((p) => p.p.distanceTo(v) < 0.145)
    )
      continue;
    a.p.copy(v);
    a.o.position.copy(v).multiplyScalar(10);
    a.o.quaternion.setFromUnitVectors(Y, v);
    return true;
  }
  return false;
}
let refill = 0;
function move(dt) {
  advance += dt * ([0.345, 0.48, 0.66][speed] + Math.min(0.27, score * 0.012));
  while (advance >= STEP) {
    if (turns.length && travel >= gap + 1) {
      dir = turns.shift();
      travel = 0;
    }
    travel++;
    advance -= STEP;
    const q = world.quaternion,
      inv = q.clone().invert();
    let tangent = dirVec[dir].clone().applyQuaternion(inv).projectOnPlane(normal).normalize();
    normal.multiplyScalar(Math.cos(STEP)).addScaledVector(tangent, Math.sin(STEP)).normalize();
    let view = normal.clone().applyQuaternion(q);
    rot.setFromUnitVectors(view, Z);
    q.premultiply(new T.Quaternion().slerp(rot, 0.095)).normalize();
    trail.unshift(normal.clone());
    while (trail.length > size * gap + 1) trail.pop();
    for (let i = gap * 3; i < trail.length; i += 2) {
      if (normal.distanceToSquared(trail[i]) < 0.0105) {
        tone([440, 330, 246, 164], 0.18, "triangle");
        state = "over";
        modal("over");
        return;
      }
    }
    for (let a of apples)
      if (normal.distanceToSquared(a.p) < 0.0245) {
        pop();
        place(a);
      }
    if (++refill > 30) {
      refill = 0;
      let sorted = [...apples].sort((a, b) => normal.dot(b.p) - normal.dot(a.p));
      if (normal.dot(sorted[3].p) < 0.64) {
        place(sorted.at(-1), () => {
          let phi = Math.random() * pi * 2,
            z = 0.54 + 0.14 * Math.random(),
            r = Math.sqrt(1 - z * z);
          return V(Math.cos(phi) * r, Math.sin(phi) * r, z).applyQuaternion(inv);
        });
      }
    }
  }
}
const el = $("#card"),
  shade = $("#shade");
function closePage() {
  page = "";
  shade.hidden = true;
  main.querySelectorAll("#tools,#dock").forEach((e) => (e.inert = false));
  last = performance.now();
}
function home() {
  state = "home";
  zoom = 1;
  main.classList.add("home");
  $("#dock").hidden = false;
  $("#hold").hidden = true;
  $("#help").hidden = false;
  closePage();
  for (let s of sparks) s.life = 0;
  reset();
  apples.forEach(({ o, p }) => o.quaternion.setFromUnitVectors(Y, p));
}
function start(d = 0) {
  tone([392, 523, 659], 0.09, "triangle");
  closePage();
  state = "play";
  main.classList.remove("home");
  $("#dock").hidden = $("#help").hidden = true;
  $("#hold").hidden = false;
  world.quaternion.identity();
  dir = d == 2 ? 0 : d;
}
function route(d) {
  if (page || state == "over") return;
  if (state == "home") {
    start(d);
    return;
  }
  let last = turns.at(-1) ?? dir;
  if ((last - d) % 2 && turns.length < 2) turns.push(d);
}
function modal(name) {
  let settings = name === "settings",
    help = name === "help",
    lost = name === "over",
    pause = name === "pause";
  press = null;
  page = name;
  shade.hidden = false;
  main.querySelectorAll("#tools,#dock").forEach((e) => (e.inert = true));
  let done = settings ? "完成" : help ? "知道了" : pause ? "继续游戏" : "再来一局";
  el.innerHTML =
    '<h2 id="heading">' +
    { settings: "游戏设置", help: "玩法说明", pause: "游戏暂停", over: "撞到自己啦！" }[name] +
    "</h2>" +
    (!lost
      ? '<button aria-label="关闭" id="close" class="icon"><svg><use href="#cross"/></svg></button>'
      : "") +
    (settings
      ? '<div class="row">移动速度</div><div class="row">' +
        ["悠闲", "标准", "飞快"]
          .map(
            (v, i) =>
              '<button aria-pressed="' +
              (i === speed) +
              '" class="' +
              (i === speed ? "active" : "") +
              '" data-speed="' +
              i +
              '">' +
              v +
              "</button>",
          )
          .join("") +
        '</div><div class="row">小蛇颜色</div><div class="row">' +
        palettes
          .map(
            ([c], i) =>
              '<button aria-pressed="' +
              (i === skin) +
              '" class="skin ' +
              (i === skin ? "active" : "") +
              '" aria-label="' +
              ["芒果黄", "葡萄紫", "蜜桃粉", "薄荷蓝"][i] +
              '" data-skin="' +
              i +
              '"><svg viewBox="0 0 50 40"><ellipse cx="25" cy="21" rx="19" ry="15" fill="#' +
              c.toString(16).padStart(6, "0") +
              '" stroke="#17193d" stroke-width="2"/><circle cx="17" cy="17" r="3"/><circle cx="33" cy="17" r="3"/><path d="M20 25Q25 31 30 25" stroke="#17193d" fill="none" stroke-width="2.5" stroke-linecap="round"/></svg></button>',
          )
          .join("") +
        "</div>"
      : help
        ? "<p><b>吃苹果，长身体。</b> 每吃一个苹果得 1 分，身体长两节，速度也会逐渐提高。</p><p><b>用方向键或 WASD 转向。</b> 也可以在画面上滑动，或点击蛇头周围想去的方向。不能直接掉头。</p><p>陆地和海洋都能穿过，碰到自己就会结束。按空格或点右上角的暂停键可以休息。</p>"
        : '<div class="record">本局得分<strong>' + score + "</strong>最高纪录　" + best + "</div>") +
    '<button id="done" class="action"><svg><use href="#play"/></svg>' +
    done +
    "</button>" +
    (lost || pause ? '<button id="back" class="secondary">返回首页</button>' : "");
  $("#done").onclick = () => {
    if (lost) {
      home();
      start();
    } else closePage();
  };
  if (!lost) $("#close").onclick = closePage;
  if ($("#back")) $("#back").onclick = home;
  if (settings)
    el.querySelectorAll("[data-speed],[data-skin]").forEach(
      (b) =>
        (b.onclick = () => {
          if (b.dataset.speed != null) speed = +b.dataset.speed;
          else skin = +b.dataset.skin;
          for (let child of b.parentElement.children) {
            child.classList.toggle("active", child === b);
            child.setAttribute("aria-pressed", child === b);
          }
          recolor();
          save();
          tone([523, 659], 0.055);
        }),
    );
  $("#done").focus({ preventScroll: true });
}
$("#settings").onclick = () => modal("settings");
$("#help").onclick = () => modal("help");
$("#start").onclick = () => start();
$("#hold").onclick = () => modal("pause");
$("#audio").onclick = (e) => {
  sound = !sound;
  save();
  refresh();
  tone([523, 784]);
  e.currentTarget.blur();
};
shade.onclick = (e) => {
  if (e.target === shade && state !== "over") closePage();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "play" && !page) modal("pause");
});
window.addEventListener("blur", () => {
  if (state === "play" && !page) modal("pause");
});
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.repeat) return;
  if (key === " " && document.activeElement?.matches("button") && page === "settings") return;
  if (key === "escape" || key === " " || key === "p") {
    e.preventDefault();
    if (page === "over") {
      if (key === "escape") home();
      else $("#done").click();
    } else if (page) closePage();
    else if (state === "play") modal("pause");
    else if (key === " ") start();
    return;
  }
  if (page) return;
  if (key === "enter" && state === "home" && document.activeElement === document.body) start();
  const d = ["arrowright", "arrowup", "arrowleft", "arrowdown", "d", "w", "a", "s"].indexOf(key);
  if (d >= 0) {
    e.preventDefault();
    route(d % 4);
  }
});
let press;
main.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button,#card") || page || e.button !== 0) return;
  press = [e.clientX, e.clientY];
  main.setPointerCapture(e.pointerId);
});
function steer(x, y) {
  route(Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : y > 0 ? 3 : 1);
}
main.addEventListener("pointermove", (e) => {
  if (!press) return;
  let x = e.clientX - press[0],
    y = e.clientY - press[1];
  if (Math.hypot(x, y) > 21) {
    steer(x, y);
    press = [e.clientX, e.clientY, true];
  }
});
main.addEventListener("pointerup", (e) => {
  if (press && !press[2] && state === "play") {
    let v = normal.clone().applyQuaternion(world.quaternion).multiplyScalar(10).project(cam);
    steer(e.clientX - W * (1 + v.x) * 0.5, e.clientY - H * (1 - v.y) * 0.5);
  }
  press = null;
});
main.addEventListener("pointercancel", () => (press = null));

boot();
