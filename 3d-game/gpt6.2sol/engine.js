"use strict";

const Orbit = (() => {
  const TAU = Math.PI * 2;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const length = (a) => Math.hypot(...a);
  const normalize = (a) => scale(a, 1 / (length(a) || 1));
  const project = (a, normal) => sub(a, scale(normal, dot(a, normal)));
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  const mix = (a, b, t) => a + (b - a) * t;
  const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const sphere = (u, v) => [Math.sin(u) * Math.cos(v), Math.sin(v), Math.cos(u) * Math.cos(v)];
  const travel = (p, dir, angle) => add(scale(p, Math.cos(angle)), scale(dir, Math.sin(angle)));
  const turn = (dir, n, angle) => travel(dir, cross(n, dir), angle);
  const angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1));
  const rgb = (hex) => {
    const color = Number.parseInt(hex.replace("#", ""), 16);
    return [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
  };
  function random(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function basis(normal) {
    const side = normalize(cross(Math.abs(normal[1]) > .97 ? [0, 0, 1] : [0, 1, 0], normal));
    return [side, cross(normal, side)];
  }
  function hash(x, y, z) {
    let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function noise(p, f, offset = 0) {
    const x = p[0] * f + offset;
    const y = p[1] * f - offset * .64;
    const z = p[2] * f + offset * .32;
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const ease = (t) => t * t * (3 - 2 * t);
    const u = ease(x - i), v = ease(y - j), w = ease(z - k);
    const a = mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v);
    const b = mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v);
    return mix(a, b, w);
  }

  const craters = [
    [-.45, -.54, .73, .215], [.56, .52, .64, .17], [-.58, .42, .68, .102],
    [.75, -.29, .55, .088], [.45, -.64, .63, .143], [-.10, .69, .71, .063],
    [-.77, -.13, .62, .059], [-.25, -.59, .77, .052], [.76, .35, .58, .058],
    [.16, -.37, .91, .085], [-.20, -.16, -.96, .235], [.70, .39, -.59, .16],
    [-.70, .66, -.27, .17], [-.08, -.89, -.45, .101], [.41, -.36, -.86, .12],
  ].map(([x, y, z, size]) => ({p: normalize([x, y, z]), size, limit: 1 - (1.8 * size) ** 2 / 2}));

  function ground(p, paint = false) {
    const broad = noise(p, 2.2, 19);
    const fold = noise(p, 5.5, 4);
    const grain = noise(p, 19, 75);
    let height = 1 + .045 * (broad - .48) + .041 * (fold - .48) + .016 * (grain - .5);
    let dust = 0, rim = 0;
    for (const crater of craters) {
      const distance = dot(crater.p, p);
      if (distance < crater.limit) continue;
      const r = Math.sqrt(Math.max(0, 2 - 2 * distance)) / crater.size + (grain - .5) * .13;
      const bowl = Math.max(0, 1 - r * r) ** .9;
      const lip = Math.exp(-((r - 1) ** 2) / .024);
      const halo = Math.exp(-((r - 1.3) ** 2) / .14);
      height += crater.size * (-.37 * bowl + .23 * lip + .031 * halo);
      dust += bowl * .64 + halo * .09;
      rim += lip;
    }
    return paint ? { height, broad, fold, grain, dust, rim } : height;
  }

  const coral = rgb("ed8e98"), mauve = rgb("ad6b98"), cream = rgb("f6baab");
  const lavender = rgb("b39bd3"), craterPaint = rgb("986089"), salt = rgb("ffd8c3");
  function terrainColor(p, field) {
    const ribbon = clamp((field.broad * .99 + field.fold * .53 - .50) * 2.1, 0, 1);
    let color = blend(mauve, coral, ribbon);
    color = blend(color, cream, clamp((noise(p, 9, 7) - .54) * 1.22, 0, .49));
    color = blend(color, lavender, clamp((noise(p, 2.4, 87) - .43) * 1.37, 0, .5));
    color = blend(color, craterPaint, clamp(field.dust, 0, .65));
    color = blend(color, salt, clamp(field.rim * .27 + (field.grain - .56) * .14, 0, .31));
    return color;
  }

  const vertSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec4 aPaint;
    uniform mat3 uModel;
    uniform mat3 uView;
    uniform vec3 uOrigin;
    uniform vec4 uFrame;
    uniform vec3 uTint;
    varying vec3 vWorld;
    varying vec3 vUnit;
    varying vec3 vNormal;
    varying vec4 vPaint;
    void main() {
      vUnit = aPosition;
      vWorld = uModel * aPosition + uOrigin;
      vec3 camera = uView * vWorld;
      vNormal = normalize(uView * (uModel * aNormal));
      vPaint = vec4(aPaint.rgb * uTint, aPaint.a);
      gl_Position = vec4(camera.x * uFrame.x + uFrame.z, camera.y * uFrame.y + uFrame.w, -camera.z * 0.48, 1.0);
    }
  `;
  const fragSource = `
    precision mediump float;
    varying vec3 vWorld;
    varying vec3 vUnit;
    varying vec3 vNormal;
    varying vec4 vPaint;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 light = normalize(vec3(-.55, .70, .61));
      float lambert = max(0.0, dot(n, light));
      float reflected = max(0.0, dot(n, normalize(vec3(.82, -.58, .38))));
      float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.2);
      vec3 paint = vPaint.rgb;
      float mode = vPaint.a;
      float speckle = fract(sin(dot(gl_FragCoord.xy, vec2(15.73, 71.43))) * 4119.37);
      vec3 result = paint * (.38 + .64 * lambert) + vec3(.116,.059,.150) * reflected;
      if (mode < .5) {
        float layered = sin(vWorld.y * 94.0 + vWorld.x * 31.0 + sin(vWorld.z * 17.0) * 2.5);
        result += (speckle - .5) * .049 + layered * .010 * (.2 + lambert);
        result += vec3(.32,.17,.32) * rim * (.31 + .41 * lambert);
      } else if (mode < 1.5) {
        result += vec3(.25,.16,.32) * (.18 + .72 * rim);
        result += pow(max(0.0, dot(n, normalize(light + vec3(0,0,1)))), 24.0) * .18;
      } else if (mode < 2.5) {
        float stripe = smoothstep(.31, .41, abs(vUnit.z)) * (1.0 - smoothstep(.57, .65, abs(vUnit.z)));
        paint = mix(paint, paint * vec3(1.0,.73,.59), stripe * .59);
        result = paint * (.49 + .59 * lambert) + vec3(.15,.08,.12) * reflected;
        result += vec3(.28,.22,.19) * pow(max(0.0, dot(n, normalize(light + vec3(0,0,1)))), 32.0) * .55;
      } else if (mode < 3.5) {
        result = paint * (.58 + .51 * lambert) + vec3(.12,.046,.031);
      } else {
        result = paint * (.68 + .37 * lambert);
      }
      gl_FragColor = vec4(clamp(result, 0.0, 1.0), 1.0);
    }
  `;

  function shader(gl, kind, source) {
    const id = gl.createShader(kind);
    gl.shaderSource(id, source);
    gl.compileShader(id);
    if (!gl.getShaderParameter(id, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(id));
    return id;
  }

  function mesh(gl, verts, ids) {
    const array = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, array);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const index = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ids), gl.STATIC_DRAW);
    return { array, index, count: ids.length };
  }
  function vertex(vertices, p, n, color, material) {
    vertices.push(...p, ...n, ...color, material);
  }
  function sphereMesh(gl, columns, rows, create) {
    const verts = [], ids = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        create(verts, sphere(i / columns * TAU, j / rows * Math.PI - Math.PI / 2));
        if (j >= rows || i >= columns) continue;
        const a = j * (columns + 1) + i;
        const b = a + columns + 1;
        if ((i + j) % 2) ids.push(a, b, a + 1, a + 1, b, b + 1);
        else ids.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    return mesh(gl, verts, ids);
  }
  function terrainMesh(gl) {
    return sphereMesh(gl, 192, 106, (verts, p) => {
      const field = ground(p, true);
      const pos = scale(p, field.height);
      const [east, north] = basis(p);
      const pe = normalize(add(p, scale(east, .005)));
      const pn = normalize(add(p, scale(north, .005)));
      const normal = normalize(cross(sub(scale(pe, ground(pe)), pos), sub(scale(pn, ground(pn)), pos)));
      vertex(verts, pos, normal, terrainColor(p, field), 0);
    });
  }
  function face(verts, ids, a, b, c, color, type) {
    const n = normalize(cross(sub(b, a), sub(c, a)));
    const index = verts.length / 10;
    vertex(verts, a, n, color, type);
    vertex(verts, b, n, color, type);
    vertex(verts, c, n, color, type);
    ids.push(index, index + 1, index + 2);
  }

  function sceneryMesh(gl) {
    const rand = random(628);
    const verts = [], ids = [];
    const purple = [rgb("d1a8eb"), rgb("ab80ce"), rgb("f1b6db"), rgb("a493e4"), rgb("a96eae")];
    const rocks = [rgb("d78d9d"), rgb("d6a0ab"), rgb("b7799f"), rgb("ef9a9e")];
    function shard(p, width, size, kind) {
      let [x, y] = basis(p);
      x = turn(x, p, rand() * TAU);
      y = cross(p, x);
      const pos = scale(p, ground(p) - width * .15);
      const ridge = add(pos, scale(p, size * (.57 + rand() * .22)));
      const peak = add(add(pos, scale(p, size)), scale(x, width * (rand() -.4)));
      const count = kind === "rock" ? 5 : 6;
      const bottom = [], top = [];
      for (let i = 0; i < count; i++) {
        const a = i / count * TAU;
        const lateral = add(scale(x, Math.cos(a) * width), scale(y, Math.sin(a) * width));
        bottom.push(add(pos, lateral));
        top.push(add(ridge, scale(lateral, .63 + rand() * .24)));
      }
      const palette = kind === "rock" ? rocks : purple;
      const salt = Math.floor(rand() * palette.length);
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        const color = palette[(i + salt) % palette.length];
        face(verts, ids, bottom[i], bottom[j], top[j], color, 1);
        face(verts, ids, bottom[i], top[j], top[i], color, 1);
        face(verts, ids, top[i], top[j], peak, blend(color, rgb("efd7f7"), kind === "rock" ? .04 : .31), 1);
      }
    }
    const gardens = [
      [-.84, .28, .51, 15, .14], [.52, .76, .39, 22, .13], [-.12, .91, .36, 9, .10],
      [.84, -.26, .48, 13, .12], [.57, -.63, .50, 14, .11], [-.60, -.65, .47, 16, .14],
      [-.77, -.08, -.64, 20, .16], [.61, .70, -.39, 28, .18], [.46, -.73, -.53, 19, .18],
      [-.35, -.30, -.89, 16, .14], [.96, .12, -.28, 11, .13], [-.26, .58, .77, 7, .08],
      [.16, -.77, .63, 10, .09], [-.75, .57, .34, 12, .12], [.49, .12, .86, 5, .065],
    ];
    for (const [x, y, z, count, radius] of gardens) {
      const center = normalize([x, y, z]);
      const [side] = basis(center);
      for (let i = 0; i < count; i++) {
        const point = travel(center, turn(side, center, rand() * TAU), Math.sqrt(rand()) * radius);
        const size = (i < 3 ? .077 : .021) + rand() * (i < 3 ? .064 : .047);
        shard(point, size * (.23 + rand() * .19), size, "crystal");
      }
    }
    for (let i = 0; i < 560; i++) {
      const p = sphere(rand() * TAU, Math.asin(rand() * 2 - 1));
      const size = .002 + .040 * rand() ** 3;
      shard(p, size * (.52 + rand() * .61), size, "rock");
    }
    return mesh(gl, verts, ids);
  }

  function crystalMesh(gl) {
    const verts = [], ids = [];
    const top = [0, 1.22, 0], bottom = [0, -1.10, 0];
    const colors = ["ffd86c", "ffad59", "ffce68", "ffe7a2", "ffbb59", "fff2b2"].map(rgb);
    const perimeter = Array.from({ length: 6 }, (_, i) => {
      const a = i * TAU / 6;
      return [.68 * Math.cos(a), 0, .68 * Math.sin(a)];
    });
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      face(verts, ids, perimeter[i], top, perimeter[j], colors[i], 3);
      face(verts, ids, perimeter[i], perimeter[j], bottom, blend(colors[i], rgb("ef814e"), .38), 3);
    }
    return mesh(gl, verts, ids);
  }

  const origin = [0, 0, 0], white = [1, 1, 1], identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const milk = rgb("ffeac0"), apricot = rgb("f5ba9a"), headPaint = rgb("ffe4b8");
  const pupil = rgb("43243f"), iris = rgb("fff7dc"), eyeLight = rgb("fffbed"), blush = rgb("e38391");

  class World {
    constructor(canvas) {
      const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "low-power" });
      if (!gl) throw Error("WebGL unavailable");
      this.gl = gl;
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertSource));
      gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, fragSource));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      this.a = ["aPosition", "aNormal", "aPaint"].map((name) => gl.getAttribLocation(program, name));
      this.u = Object.fromEntries(["Model", "View", "Origin", "Frame", "Tint"].map((name) => [name, gl.getUniformLocation(program, "u" + name)]));
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      this.terrain = terrainMesh(gl);
      this.scenery = sceneryMesh(gl);
      this.body = sphereMesh(gl, 26, 15, (verts, p) => vertex(verts, p, p, white, 2));
      this.head = sphereMesh(gl, 38, 22, (verts, p) => vertex(verts, p, p, white, 4));
      this.gem = crystalMesh(gl);
      this.canvas = canvas;
    }
    bind(object) {
      const { gl } = this;
      if (this.bound === object) return;
      this.bound = object;
      gl.bindBuffer(gl.ARRAY_BUFFER, object.array);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, object.index);
      this.a.forEach((location, i) => {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, i === 2 ? 4 : 3, gl.FLOAT, false, 40, i * 12);
      });
    }
    draw(object, position = origin, rotation = identity, tint = white) {
      const { gl, u } = this;
      this.bind(object);
      gl.uniformMatrix3fv(u.Model, false, rotation);
      gl.uniform3fv(u.Origin, position);
      gl.uniform3fv(u.Tint, tint);
      gl.drawElements(gl.TRIANGLES, object.count, gl.UNSIGNED_SHORT, 0);
    }
    ellipsoid(object, pos, x, y, z, xyz, color) {
      this.draw(object, pos, [...scale(x, xyz[0]), ...scale(y, xyz[1]), ...scale(z, xyz[2])], color);
    }
    render(frame, axes, snake, food, time) {
      const { gl, u } = this;
      const { w, h, cx, cy, r } = frame;
      const [east, north, front] = axes;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(u.Frame, r * 2 / w, r * 2 / h, cx * 2 / w - 1, 1 - cy * 2 / h);
      gl.uniformMatrix3fv(u.View, false, [
        east[0], north[0], front[0],
        east[1], north[1], front[1],
        east[2], north[2], front[2],
      ]);
      this.draw(this.terrain);
      this.draw(this.scenery);
      if (food) {
        const side = turn(basis(food)[0], food, time * 1.6);
        const pos = scale(food, ground(food) + .124 + Math.sin(time * 3.2) * .018);
        this.ellipsoid(this.gem, pos, side, food, cross(side, food), [.061, .090, .061], white);
      }
      for (let i = snake.points.length - 1; i > 0; i--) {
        const p = snake.points[i];
        const tangent = normalize(project(snake.points[i - 1], p));
        const side = cross(p, tangent);
        const taper = clamp((snake.points.length - i) / 5.6, .28, 1);
        const width = (.061 + .012 * Math.max(0, 1 - i / 8)) * taper;
        const pos = scale(p, ground(p) + width * .83);
        const tint = blend(milk, apricot, .17 + .58 * (1 - taper));
        this.ellipsoid(this.body, pos, side, p, tangent, [width * 1.10, width * .93, width + .017], tint);
      }

      const { p, dir } = snake;
      const side = cross(p, dir);
      const pos = scale(p, ground(p) + .087);
      const place = (x, y, z) => add(add(add(pos, scale(side, x)), scale(p, y)), scale(dir, z));
      this.ellipsoid(this.head, pos, side, p, dir, [.113, .093, .130], headPaint);
      for (const s of [-1, 1]) {
        this.ellipsoid(this.head, place(s * .062, .067, .025), side, p, dir, [.036, .040, .038], iris);
        this.ellipsoid(this.head, place(s * .068, .092, .041), side, p, dir, [.023, .026, .027], pupil);
        this.ellipsoid(this.head, place(s * .069 - .006, .113, .048), side, p, dir, [.008, .009, .009], eyeLight);
        this.ellipsoid(this.head, place(s * .091, .044, .052), side, p, dir, [.022, .013, .024], blush);
        this.ellipsoid(this.head, place(s * .026, .036, .118), side, p, dir, [.006, .007, .006], pupil);
      }
    }
  }

  return { TAU, add, sub, scale, dot, cross, length, normalize, project, clamp, mix, blend, sphere, travel, turn, angle, basis, ground, random, World };
})();
