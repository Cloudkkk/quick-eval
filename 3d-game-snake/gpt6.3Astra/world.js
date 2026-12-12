import * as T from "three";
import { rng } from "./art.js";
export const V = (...a) => new T.Vector3(...a),
  pi = Math.PI,
  rand = rng(8128);
export const Z = V(0, 0, 1),
  Y = V(0, 1, 0);
export const at = (x, y, back = 1) =>
  V(x, y, back * Math.sqrt(Math.max(0, 100 - x * x - y * y))).normalize();
export function group(parent, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const colors = {},
  forms = {},
  icos = new T.IcosahedronGeometry(1, 0),
  berry = new T.IcosahedronGeometry(1, 1),
  orb = new T.SphereGeometry(1, 20, 14),
  cube = new T.BoxGeometry(1, 1, 1);
function mesh(o, geo, c, x, y, z, w = 1, h = 1, d = 1) {
  let m = new T.Mesh(
    geo,
    typeof c == "object"
      ? c
      : (colors[c] ??= new T.MeshPhongMaterial({ color: c, specular: 0x101010, shininess: 12 })),
  );
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  o.add(m);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const ball = (o, c, x, y, z, w, h = w, d = w, k = 2) =>
  mesh(o, [icos, berry, orb][k], c, x, y, z, w, h, d);
export const box = (o, c, x, y, z, w, h, d) => mesh(o, cube, c, x, y, z, w, h, d);
export function cyl(o, c, x, y, z, t, b, h, n = 10) {
  let f = t + "/" + b + "/" + n,
    geo = (forms[f] ??= new T.CylinderGeometry(t / b, 1, 1, n));
  return mesh(o, geo, c, x, y, z, b, h, b);
}
export function line(o, c, pts, r) {
  let curve = new T.CatmullRomCurve3(pts.map((p) => V(...p)));
  return mesh(o, new T.TubeGeometry(curve, Math.max(8, pts.length * 4), r, 7, false), c, 0, 0, 0);
}
export function attach(o, p, s = 1, a = 0, r = 10) {
  let f = group(o);
  f.position.copy(p).multiplyScalar(r);
  let right = V().crossVectors(p, Z);
  if (right.length() < 0.001) right.set(1, 0, 0);
  right.normalize();
  f.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, p, V().crossVectors(right, p)));
  f.rotateY(a);
  f.scale.setScalar(s);
  return f;
}
export function batch(parent, root) {
  root.updateMatrixWorld(true);
  let map = {};
  root.traverse((m) => {
    if (!m.isMesh) return;
    let k = m.geometry.id;
    if (!map[k]) map[k] = [];
    map[k].push(m);
  });
  for (let items of Object.values(map)) {
    let b = new T.InstancedMesh(items[0].geometry, base, items.length);
    items.forEach((m, i) => {
      b.setMatrixAt(i, m.matrixWorld);
      b.setColorAt(i, m.material.color);
    });
    b.castShadow = b.receiveShadow = true;
    parent.add(b);
  }
}
const base = new T.MeshPhongMaterial({ specular: 0x0b0b0b, shininess: 12 });
let disk = new T.PlaneGeometry(2, 2, 10, 10);
let pos = disk.attributes.position;
for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i), 0, pos.getY(i));
let aoMat = new T.ShaderMaterial({
  vertexShader:
    "varying vec2 v;void main(){v=uv;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p;p.xyz=normalize(p.xyz)*10.026;gl_Position=projectionMatrix*viewMatrix*p;}",
  fragmentShader:
    "varying vec2 v;void main(){float a=length(v-.5)*2.;gl_FragColor=vec4(.035,.135,.155,.41*(1.-smoothstep(.12,1.,a)));}",
  transparent: true,
  side: T.DoubleSide,
  depthWrite: false,
});
export function shadow(o, r, w = r) {
  let m = mesh(o, disk, aoMat, 0, 0, 0, r, 1, w);
  m.castShadow = m.receiveShadow = false;
  return m;
}
const islands = [
  [0, 0.25, 8.42],
  [-3.1, -3.35, 5.55],
  [4.1, 3, 5.31],
  [8.85, 1.5, 3.15],
  [-8.9, 1.5, 2.94],
  [-6.6, 6.56, 3.95],
  [0.3, 9.9, 3.4],
  [6.3, -7.5, 2.48],
  [-3, -9.3, 2.45],
  [3.9, -5.9, 1.08],
  [8.65, -3.46, 0.92],
  [-5, -1, 6, -1],
  [4.7, -4.5, 4.65, -1],
  [3, 6.6, 5.4, -1],
  [9.4, -1, 3, -1],
  [-1, -3, 2.8, -1],
].map(([x, y, r, b]) => [at(x, y, b).multiplyScalar(10), r]);
const bays = [
  [-7.33, 3.2, 2.68],
  [5.95, -5.68, 3.4],
  [-1.3, -8.7, 2.42],
  [7.7, -3.3, 2.65],
  [1.2, 7.7, 2.44],
].map(([x, y, r]) => [at(x, y).multiplyScalar(10), r]);
const { sin, cos, max, min } = Math;
function land(p) {
  let { x, y, z } = p,
    d = -50;
  for (let [v, r] of islands) d = max(d, r - p.distanceTo(v));
  for (let [v, r] of bays) d = min(d, p.distanceTo(v) - r);
  return (
    d +
    0.38 * sin(1.7 * x + 0.71 * y + 0.67 * z) +
    0.26 * sin(2.28 * y - 0.8 * x + 0.9 * z) +
    0.107 * sin(4.7 * x + 3 * y + z) +
    0.067 * cos(x * 6 - 5.2 * y - 2 * z)
  );
}
const earthMat = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x030303 });
earthMat.onBeforeCompile = (s) => {
  s.vertexShader =
    "attribute float coast;varying float shore;\n" +
    s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nshore=coast;");
  s.fragmentShader =
    "varying float shore;\n" +
    s.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 float edgewidth=clamp(fwidth(shore)*.62,.017,.13);
 vec3 sea=mix(vec3(.008,.253,.82),vec3(.041,.818,.764),smoothstep(-1.95,-.12,shore));
 sea=mix(sea,vec3(.61,1.,.96),smoothstep(-.145-edgewidth,-.145+edgewidth,shore));
 sea=mix(sea,vec3(1.,.72,.29),smoothstep(-.032-edgewidth,-.032+edgewidth,shore));
 diffuseColor.rgb=mix(sea,diffuseColor.rgb,smoothstep(.22-edgewidth,.22+edgewidth,shore));
 `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
 float edge=pow(1.-max(dot(normal,vec3(0.,0.,1.)),0.),3.);
 outgoingLight+=vec3(.115,.32,.45)*edge;
 #include <opaque_fragment>`,
      );
};
function ground(o) {
  let geo = new T.SphereGeometry(10, 340, 210);
  let pos = geo.attributes.position,
    arr = [],
    coast = [];
  let p = V(),
    c = new T.Color(),
    lime = new T.Color(0xb2eb4b),
    meadow = new T.Color(0x56cc49),
    ocean = new T.Color(0x118bdf),
    shoal = new T.Color(0x31e2dc);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    let d = land(p),
      { x, y, z } = p;
    let t =
      0.46 +
      0.18 * sin(x * 1.8 + y * 0.72 + z) +
      0.15 * sin(y * 2.25 - z * 0.87) +
      0.18 * cos(0.65 * x - z + 0.66 * y) +
      0.04 * cos(x * 7 + y * 4 + z * 4);
    coast.push(d);
    c.copy(meadow).lerp(lime, t);
    arr.push(c.r, c.g, c.b);
  }
  geo.setAttribute("coast", new T.Float32BufferAttribute(coast, 1));
  geo.setAttribute("color", new T.Float32BufferAttribute(arr, 3));
  let earth = mesh(o, geo, earthMat, 0, 0, 0);
  earth.castShadow = false;
}
function pine(o) {
  cyl(o, 0x8a4832, 0, 0.31, 0, 0.104, 0.13, 0.68);
  for (let i = 0; i < 3; i++)
    cyl(o, [0x117451, 0x199558, 0x43b759][i], 0, 0.81 + i * 0.34, 0, 0.025, 0.56 - i * 0.086, 0.86, 9);
}
function tree(o) {
  cyl(o, 0x985138, 0, 0.45, 0, 0.113, 0.158, 1);
  let style = rand();
  for (let [x, y, z, r] of [
    [0, 1.15, 0, 0.65],
    [-0.33, 0.96, 0.1, 0.39],
    [0.34, 0.96, 0.1, 0.41],
    [0.04, 1.4, 0.07, 0.43],
  ]) {
    ball(o, style < 0.2 ? 0xffb42f : style < 0.65 ? 0x55b734 : 0x269c40, x, y, z, r, r * 1.1, r, 1);
  }
  if (style > 0.5)
    for (let j = 0; j < 5; j++)
      ball(o, 0xff6935, 0.55 * cos(j * 2.4), 0.88 + j * 0.134, 0.55 * sin(j * 2.4), 0.115, 0.12, 0.115, 1);
}
function peak(o) {
  let n = 7;
  cyl(o, 0x74899f, 0, 0.91, 0, 0.49, 1.5, 2.2, n);
  cyl(o, 0xfffaff, 0, 2.48, 0, 0.055, 0.56, 1.02, n);
  for (let i = 0; i < n; i++) {
    let a = (2 * pi * i) / n;
    ball(o, 0xf5fbff, 0.48 * sin(a), 1.98, 0.48 * cos(a), 0.19, 0.14 + rand() * 0.2, 0.19, 0);
  }
}
const brown = 0x783b29,
  cream = 0xfff2d6,
  red = 0xef3c2c,
  glass = 0x255574;
function cabin(o) {
  box(o, cream, 0, 0.5, 0, 1.48, 1.08, 1.18);
  for (let i of [-1, 1]) {
    let roof = box(o, red, i * 0.44, 1.28, 0, 1.16, 0.18, 1.55);
    roof.rotation.z = -i * 0.64;
    box(o, glass, 0.42 * i, 0.58, 0.598, 0.26, 0.32, 0.04);
    box(o, brown, 0.42 * i, 0.37, 0.63, 0.37, 0.07, 0.07);
  }
  box(o, cream, 0, 1, 0, 0.91, 0.91, 1.17).rotation.z = 0.785;
  box(o, brown, 0, 0.33, 0.61, 0.34, 0.68, 0.05);
  box(o, brown, 0.48, 1.53, -0.25, 0.24, 0.65, 0.23);
  box(o, red, 0.48, 1.88, -0.25, 0.3, 0.12, 0.29);
}
function mill(o) {
  cyl(o, cream, 0, 1, 0, 0.54, 0.79, 2.2, 12);
  cyl(o, red, 0, 2.45, 0, 0.04, 0.87, 0.9, 12);
  cyl(o, brown, 0, 2.02, 0, 0.78, 0.8, 0.12, 12);
  box(o, brown, 0, 0.38, 0.74, 0.38, 0.74, 0.12);
  ball(o, brown, 0, 0.72, 0.74, 0.19, 0.19, 0.08);
  for (let j = 0; j < 6; j++) {
    let g = group(o);
    g.rotation.y = (j * pi) / 3;
    box(g, glass, 0, 1.3, 0.62, 0.21, 0.32, 0.04);
  }
}
function blades(o) {
  for (let i = 0; i < 4; i++) {
    let f = group(o);
    f.rotation.z = (i * pi) / 2;
    box(f, brown, 0, 0.86, 0, 0.09, 1.77, 0.1);
    box(f, cream, 0.146, 1.14, 0, 0.28, 1.16, 0.075);
    for (let y of [0.61, 0.96, 1.32, 1.67]) box(f, 0xc47e47, 0.15, y, 0.049, 0.3, 0.042, 0.034);
  }
  ball(o, red, 0, 0, 0.08, 0.24);
  ball(o, 0xffcc49, 0, 0, 0.255, 0.108);
}
function light(o) {
  for (let i = 0; i < 5; i++)
    cyl(o, i % 2 ? red : cream, 0, 0.26 + i * 0.52, 0, 0.58 - i * 0.063, 0.643 - i * 0.063, 0.526, 14);
  cyl(o, glass, 0, 2.64, 0, 0.53, 0.5, 0.15);
  cyl(o, 0xffdf57, 0, 2.95, 0, 0.345, 0.345, 0.51);
  for (let i = 0; i < 6; i++)
    cyl(o, brown, 0.35 * cos((i * pi) / 3), 2.96, 0.35 * sin((i * pi) / 3), 0.034, 0.034, 0.52, 5);
  cyl(o, red, 0, 3.42, 0, 0.04, 0.56, 0.51, 12);
  ball(o, red, 0, 3.74, 0, 0.095);
}
function boat(o) {
  cyl(o, brown, 0, 0.16, 0, 0.63, 0.43, 0.33).scale.z *= 0.56;
  cyl(o, cream, 0, 0.34, 0, 0.65, 0.62, 0.105).scale.z *= 0.56;
  cyl(o, brown, 0, 0.91, 0, 0.032, 0.04, 1.32);
  for (let i of [1, -1]) {
    let g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [0.05 * i, 0.49, 0, 0.57 * i, 0.49, 0, 0.05 * i, i > 0 ? 1.59 : 1.31, 0],
        3,
      ),
    );
    g.setIndex(i == 1 ? [0, 1, 2, 2, 1, 0] : [2, 1, 0, 0, 1, 2]);
    g.computeVertexNormals();
    mesh(o, g, i > 0 ? cream : red, 0, 0, 0);
  }
}
function mushroom(o) {
  cyl(o, cream, 0, 0.21, 0, 0.108, 0.136, 0.48);
  ball(o, red, 0, 0.47, 0, 0.39, 0.26, 0.39, 1);
  for (let i = 0; i < 4; i++)
    ball(o, cream, 0.24 * sin(i * 1.57), 0.633, 0.24 * cos(i * 1.57), 0.071, 0.045, 0.071, 1);
}
function fence(o) {
  for (let i = -2; i <= 2; i++) {
    box(o, 0xc37f3b, i * 0.55, 0.25 - i * i * 0.015, 0, 0.118, 0.68, 0.14);
    cyl(o, 0xffcd77, i * 0.55, 0.611 - i * i * 0.015, 0, 0, 0.096, 0.117, 4).rotation.y = 0.785;
  }
  for (let h of [0.16, 0.4]) box(o, 0xffca7a, 0, h, 0.04, 2.48, 0.103, 0.085);
}
function flowers(o) {
  let col = rand() > 0.42 ? cream : 0xffed37;
  for (let j = 0; j < 5; j++)
    ball(o, col, 0.119 * cos(j * 1.257), 0.11, 0.119 * sin(j * 1.257), 0.096, 0.066, 0.096, 1);
  ball(o, 0xff9e22, 0, 0.16, 0, 0.091, 0.073, 0.091, 1);
}
export const props = [],
  rotors = [];
export function environment(world) {
  ground(world);
  let flora = new T.Group(),
    ao = new T.Group();
  function add(fn, p, s, a = 0) {
    let g = attach(flora, p, s, a);
    fn(g);
    if (fn === mill) {
      let t = attach(world, p, s, a),
        r = group(t, 0, 1.93, 0.96);
      blades(r);
      rotors.push(r);
    }
    shadow(
      attach(ao, p, s),
      fn == peak ? 2 : fn == cabin || fn == mill ? 1.36 : fn == flowers ? 0.31 : 0.89,
    );
    if (fn != flowers) props.push({ p, g, s, rot: fn == mill ? rotors.at(-1).parent : null });
  }
  for (let [fn, x, y, s, a] of [
    [peak, -2.99, 8.94, 0.9],
    [peak, -1.31, 9.38, 0.59],
    [peak, -4.16, 8.87, 0.58],
    [mill, -5.7, 7.36, 1.09, 0.24],
    [fence, -5.18, 6.08, 0.79, 0.02],
    [cabin, 5.35, 6.7, 1.06, -0.22],
    [cabin, 6.98, 5.74, 0.79, 0.32],
    [fence, 5.05, 5.57, 0.78, -0.15],
    [light, 9.72, 0.61, 0.87, -0.35],
    [boat, 6.1, -5.92, 0.92, 0.17],
    [boat, -6.77, 3.62, 0.69, -0.17],
    [tree, -9.7, 0.12, 1.02],
    [tree, -9.47, -2.15, 0.8],
    [tree, -8.7, -4.2, 1],
    [pine, 3.7, 9.17, 1.04],
    [pine, 5.27, 8.43, 0.78],
    [pine, 2.42, 9.25, 0.6],
    [pine, -7.95, 5.79, 1.1],
    [pine, -8.91, 4.18, 0.8],
    [pine, -7.35, 6.4, 0.72],
    [pine, 8.56, 4.74, 1],
    [pine, 9.14, 3.3, 0.79],
    [pine, -5.64, -7.87, 1.02],
    [pine, -6.64, -7.35, 0.88],
    [pine, -7.55, -6.25, 0.6],
    [tree, 6.28, -7.52, 0.7],
    [pine, 1.6, -9.49, 0.72],
    [pine, 3.18, -9.31, 0.87],
    [tree, 7.7, 1.84, 0.82],
    [tree, -7.51, -0.69, 0.75],
    [tree, 2.81, 5.21, 0.68],
    [pine, -3.8, 5.84, 0.87],
    [pine, -2.63, 5.69, 0.56],
    [pine, 2.53, -5.5, 0.69],
    [mushroom, -5.68, -4.26, 1],
    [mushroom, -5.11, -4.77, 0.68],
    [mushroom, 4.4, 3.23, 0.84],
    [mushroom, 3.99, 3.63, 0.56],
    [mushroom, -2.37, 2.33, 0.7],
  ])
    add(fn, at(x, y), s, a);
  for (let i = 0; i < 480; i++) {
    let y = rand() * 2 - 1,
      u = rand() * pi * 2,
      r = Math.sqrt(1 - y * y),
      p = V(r * sin(u), y, r * cos(u)),
      x = p.x * 10,
      d = land(p.clone().multiplyScalar(10));
    if (d < 0.43 || p.z > 0.45 || props.some((k) => k.p.distanceTo(p) < 0.148)) continue;
    add(i % 39 == 0 ? cabin : i % 3 == 0 ? tree : pine, p, 0.5 + rand() * 0.69, rand() * pi);
  }
  for (let i = 0; i < 2600; i++) {
    let y = rand() * 2 - 1,
      u = rand() * pi * 2,
      r = Math.sqrt(1 - y * y),
      p = V(r * sin(u), y, r * cos(u)),
      d = land(p.clone().multiplyScalar(10));
    if (d > 0.43) {
      if (rand() < 0.113) {
        add(flowers, p, 0.56 + rand() * 0.53);
        continue;
      }
      let g = attach(flora, p, 0.52 + rand() * 0.68, rand() * pi);
      if (rand() < 0.12) {
        for (let j = 0; j < 2; j++)
          ball(
            g,
            j ? 0x9fa8a6 : 0xc8c8b7,
            j * 0.29,
            0.08,
            0,
            0.23 - j * 0.09,
            0.21 - j * 0.08,
            0.23 - j * 0.07,
            0,
          );
      } else if (rand() < 0.48) {
        for (let j = -1; j <= 1; j++)
          ball(
            g,
            rand() < 0.44 ? 0x4aac3e : 0xd7ec54,
            j * 0.074,
            0.076,
            0,
            0.045,
            0.091 + rand() * 0.094,
            0.04,
            0,
          ).rotation.z = -j * 0.48;
      } else ball(g, rand() < 0.5 ? 0xa3e04f : 0x65c749, 0, 0.003, 0, 0.163, 0.018, 0.072, 1);
    } else if (d < -0.31 && rand() < 0.54) {
      let g = attach(flora, p, 0.5 + rand() * 0.6, 0.35);
      ball(g, rand() < 0.51 ? 0x8cffff : 0x55dcfb, 0, 0.006, 0, 0.27, 0.018, 0.04, 1);
    }
  }
  // Keep a matrix list for each large model, to fold scenery down as the snake approaches.
  flora.updateMatrixWorld(true);
  const fixed = new T.Group(),
    mobile = new T.Group();
  for (let child of [...flora.children]) {
    if (props.some((k) => k.g === child)) mobile.add(child);
    else fixed.add(child);
  }
  batch(world, fixed);
  mobile.updateMatrixWorld(true);
  let buckets = {};
  for (let k of props) {
    k.parts = [];
    k.f = 1;
    k.g.traverse((m) => {
      if (!m.isMesh) return;
      let list = (buckets[m.geometry.id] ??= []);
      k.parts.push({ list, i: list.length, m: m.matrixWorld });
      list.push(m);
    });
  }
  for (let list of Object.values(buckets)) {
    let b = (list.b = new T.InstancedMesh(list[0].geometry, base, list.length));
    list.forEach((m, i) => {
      b.setMatrixAt(i, m.matrixWorld);
      b.setColorAt(i, m.material.color);
    });
    b.castShadow = b.receiveShadow = true;
    world.add(b);
  }
  ao.updateMatrixWorld(true);
  let shadows = new T.InstancedMesh(disk, aoMat, ao.children.length);
  ao.children.forEach((f, i) => shadows.setMatrixAt(i, f.children[0].matrixWorld));
  world.add(shadows);
}
export function fold(trail, dt, home) {
  let m = new T.Matrix4(),
    p = V();
  for (let k of props) {
    let dist = 1;
    if (!home) for (let v of trail) dist = min(dist, v.distanceToSquared(k.p));
    let target = T.MathUtils.smoothstep(Math.sqrt(dist), 0.09, 0.24);
    if (k.f == target) continue;
    k.f += T.MathUtils.clamp(target - k.f, -dt * 10, dt * 6);
    for (let { list, i, m: a } of k.parts) {
      m.copy(a);
      m.scale(p.setScalar(max(0.001, k.f)));
      p.setFromMatrixPosition(a)
        .multiplyScalar(k.f)
        .addScaledVector(k.p, 9.96 * (1 - k.f));
      m.setPosition(p);
      list.b.setMatrixAt(i, m);
      list.b.instanceMatrix.needsUpdate = true;
    }
    if (k.rot) {
      k.rot.scale.setScalar(k.s * k.f);
      k.rot.visible = k.f > 0.05;
    }
  }
}
