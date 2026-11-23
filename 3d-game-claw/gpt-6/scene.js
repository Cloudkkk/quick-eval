import * as T from './vendor/three/three.module.min.js';

const palette = {
  bear: { body: '#d79763', cream: '#ffe0ad', cheek: '#ed8f83', name: '焦糖熊' },
  rabbit: { body: '#f187b5', cream: '#ffd8eb', cheek: '#f15d97', name: '莓莓兔' },
  frog: { body: '#7ecb93', cream: '#d3f3ab', cheek: '#f2b2a2', name: '薄荷蛙' },
  duck: { body: '#ffd15e', cream: '#fff2a1', cheek: '#f79d5e', name: '布丁鸭' },
  cat: { body: '#aa95ef', cream: '#e9ddff', cheek: '#f7afda', name: '芋泥猫' }
};
export { palette };

const positions = [
  ['duck', -1.72, -.87, .34, .95], ['rabbit', -.60, -.89, .17, 1.02],
  ['cat', .62, -.89, -.16, 1.01], ['bear', 1.72, -.85, -.39, 1.04],
  ['frog', -1.83, .12, .31, 1.07], ['bear', -.64, .10, -.14, 1.04],
  ['duck', .57, .11, .07, 1.01], ['rabbit', 1.72, .12, -.28, .92],
  ['cat', -1.40, 1.10, .24, .96], ['rabbit', -.24, 1.09, -.16, .99],
  ['frog', .91, 1.05, -.34, .96], ['duck', 1.99, 1.07, -.20, .80]
];
const sphere = new T.SphereGeometry(1, 28, 20);
const boxCache = new Map();

function material(color, options) {
  return new T.MeshStandardMaterial({ color, roughness: .52, ...options });
}

function makeBoxGeometry(w, h, d, bevel) {
  const key = [w, h, d, bevel].join();
  if (boxCache.has(key)) return boxCache.get(key);
  let geometry;
  if (!bevel) {
    geometry = new T.BoxGeometry(w, h, d);
  } else {
    const x = w / 2 - bevel;
    const y = h / 2 - bevel;
    const shape = new T.Shape();
    shape.moveTo(-x, -y);
    shape.lineTo(x, -y);
    shape.lineTo(x, y);
    shape.lineTo(-x, y);
    shape.closePath();
    geometry = new T.ExtrudeGeometry(shape, {
      steps: 1, depth: d - 2 * bevel, bevelEnabled: true,
      bevelSegments: 3, bevelSize: bevel, bevelThickness: bevel
    });
    geometry.translate(0, 0, -(d - 2 * bevel) / 2);
  }
  boxCache.set(key, geometry);
  return geometry;
}

function mesh(parent, geometry, finish, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, finish);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function box(parent, finish, w, h, d, x, y, z, bevel = 0) {
  return mesh(parent, makeBoxGeometry(w, h, d, bevel), finish, x, y, z);
}

function ellipsoid(parent, finish, x, y, z, width, height, depth) {
  const part = mesh(parent, sphere, finish, x, y, z);
  part.scale.set(width, height, depth);
  return part;
}

function rod(parent, finish, from, to, radius, topRadius = radius) {
  const start = new T.Vector3(...from);
  const end = new T.Vector3(...to);
  const center = start.clone().lerp(end, .5);
  const post = mesh(parent, new T.CylinderGeometry(topRadius, radius, start.distanceTo(end), 14), finish, ...center.toArray());
  post.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
  return post;
}

function canvasTexture(width, height, paint, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  if (color) texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function label(parent, width, height, x, y, z, texture) {
  return mesh(parent, new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false
  }), x, y, z);
}

function star(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x + size * .15, y - size * .15, x + size, y);
  ctx.quadraticCurveTo(x + size * .15, y + size * .15, x, y + size);
  ctx.quadraticCurveTo(x - size * .15, y + size * .15, x - size, y);
  ctx.quadraticCurveTo(x - size * .15, y - size * .15, x, y - size);
  ctx.fill();
}

function makePlush(parent, id, finishes, graphics) {
  const colors = finishes[id];
  const toy = new T.Group();
  parent.add(toy);
  const part = (finish, position, size, tilt = 0) => {
    const piece = ellipsoid(toy, finish, ...position, ...size);
    piece.rotation.z = tilt;
    return piece;
  };
  const { body, cream, cheek, eyes, shine, orange } = colors;
  const isDuck = id === 'duck';
  const isFrog = id === 'frog';
  part(body, [0, .36, 0], [.39, .40, .30]);
  part(cream, [0, .35, .243], [.245, .264, .095]);
  for (const side of [-1, 1]) {
    part(body, [side * .33, .34, .105], [.15, .25, .146], side * .49);
    part(isDuck ? orange : body, [side * .232, .115, .209], [.174, .126, .205], side * .08);
    if (!isDuck) part(cream, [side * .23, .11, .357], [.096, .077, .063]);
  }

  if (id === 'bear') {
    for (const side of [-1, 1]) {
      part(body, [side * .30, 1.04, -.01], [.183, .181, .145]);
      part(cream, [side * .306, 1.053, .107], [.104, .106, .047]);
    }
  }
  if (id === 'rabbit') {
    for (const side of [-1, 1]) {
      part(body, [side * .214, 1.17, -.04], [.135, .375, .124], -side * .27);
      part(cream, [side * .23, 1.21, .06], [.073, .262, .048], -side * .27);
    }
  }
  if (id === 'cat') {
    for (const side of [-1, 1]) {
      const ear = mesh(toy, new T.ConeGeometry(.177, .33, 32), body, side * .262, 1.09, -.015);
      ear.scale.z = .68;
      ear.rotation.z = -side * .25;
      part(cream, [side * .273, 1.059, .088], [.085, .113, .033], -side * .25);
    }
  }
  part(body, [0, .755, 0], [isFrog ? .46 : .42, isFrog ? .329 : .352, .322]);
  if (isFrog) {
    for (const side of [-1, 1]) {
      part(body, [side * .268, .99, .035], [.183, .198, .157]);
      part(cream, [side * .267, .984, .15], [.134, .136, .067]);
    }
  }
  if (isDuck) {
    part(body, [-.09, 1.091, -.037], [.092, .117, .08], .31);
    part(orange, [0, .713, .306], [.173, .084, .141]);
    part(cream, [0, .751, .381], [.094, .021, .05]);
  } else if (!isFrog) {
    part(cream, [0, .68, .282], [.194, .129, .10]);
    part(eyes, [0, .725, .371], [.047, .027, .018]);
  }
  for (const side of [-1, 1]) {
    const eyeX = side * (isFrog ? .27 : .15);
    const eyeY = isFrog ? .996 : .825;
    const eyeZ = isFrog ? .214 : .292;
    part(eyes, [eyeX, eyeY, eyeZ], [.039, .052, .027]);
    part(shine, [eyeX - .011, eyeY + .014, eyeZ + .024], [.011, .012, .006]);
    part(cheek, [side * .26, .726, .258], [.061, .034, .02]);
  }
  if (!isDuck) {
    label(toy, isFrog ? .19 : .14, .10, 0, isFrog ? .747 : .673, isFrog ? .325 : .383, graphics.smile);
  }
  return toy;
}

function makeGraphics() {
  return {
    logo: canvasTexture(1024, 200, (ctx, w, h) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 110px system-ui';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#8058a0';
      ctx.lineWidth = 15;
      ctx.strokeText('PLUSH LAB', w / 2, h * .52 + 6);
      ctx.fillStyle = '#fff5eb';
      ctx.fillText('PLUSH LAB', w / 2, h * .52);
      star(ctx, 115, 94, 32, '#ffecad');
      star(ctx, 915, 105, 35, '#ffecad');
      star(ctx, 64, 140, 14, '#fff6d9');
      star(ctx, 962, 56, 14, '#fff6d9');
    }),
    pickup: canvasTexture(256, 84, (ctx, w, h) => {
      ctx.fillStyle = '#fff0fe';
      ctx.font = '800 39px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PRIZE', w / 2, h / 2);
    }),
    display: canvasTexture(320, 170, (ctx) => {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#b8a7d7';
      ctx.font = '650 24px monospace';
      ctx.fillText('CLAW SYSTEM', 25, 45);
      ctx.font = '800 62px monospace';
      ctx.fillStyle = '#c1ffce';
      ctx.fillText('READY', 25, 105);
      ctx.fillStyle = '#bdffca';
      ctx.beginPath();
      ctx.arc(283, 47, 8, 0, Math.PI * 2);
      ctx.fill();
    }),
    interior: canvasTexture(1024, 640, (ctx, w, h) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, '#aa84d6');
      gradient.addColorStop(1, '#edb9e7');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f7cff461';
      ctx.lineWidth = 1.5;
      for (let x = 20; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 20; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      const shapes = [[118, 127, 32], [180, 200, 13], [252, 82, 17], [432, 151, 23], [560, 284, 38],
        [677, 113, 31], [853, 200, 24], [924, 135, 15], [725, 370, 14], [300, 410, 15], [122, 338, 25]];
      shapes.forEach(([x, y, s]) => star(ctx, x, y, s, '#fff4e6b0'));
    }),
    shadow: canvasTexture(128, 128, (ctx) => {
      const shape = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
      shape.addColorStop(0, '#230f36dc');
      shape.addColorStop(.36, '#29173cb0');
      shape.addColorStop(1, '#33204700');
      ctx.fillStyle = shape;
      ctx.fillRect(0, 0, 128, 128);
    }),
    stageFloor: canvasTexture(512, 512, (ctx) => {
      const glow = ctx.createRadialGradient(256, 256, 0, 256, 256, 253);
      glow.addColorStop(0, '#dcb7ff79');
      glow.addColorStop(.65, '#b896e438');
      glow.addColorStop(1, '#b896e400');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#e2c8ff49';
      ctx.lineWidth = 1;
      for (const r of [136, 172, 203, 223]) {
        ctx.beginPath();
        ctx.arc(256, 256, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let a = 0; a < 360; a += 15) {
        const angle = a * Math.PI / 180;
        ctx.beginPath();
        ctx.moveTo(256 + Math.cos(angle) * 215, 256 + Math.sin(angle) * 215);
        ctx.lineTo(256 + Math.cos(angle) * 223, 256 + Math.sin(angle) * 223);
        ctx.stroke();
      }
    }),
    smile: canvasTexture(128, 80, (ctx) => {
      ctx.strokeStyle = '#402a41';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(24, 28);
      ctx.quadraticCurveTo(62, 68, 104, 28);
      ctx.stroke();
    }),
    fabric: canvasTexture(128, 128, (ctx, w, h) => {
      let seed = 3237;
      const pixels = ctx.createImageData(w, h);
      for (let i = 0; i < pixels.data.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        const level = 115 + (seed % 105);
        pixels.data.set([level, level, level, 255], i);
      }
      ctx.putImageData(pixels, 0, 0);
    }, false)
  };
}

function cabinet(scene, graphics) {
  const pink = material('#f29fc7', { roughness: .36 });
  const candy = material('#cf6da7', { roughness: .38 });
  const highlight = material('#ffd4e7', { roughness: .35 });
  const purple = material('#8262b3', { roughness: .42 });
  const mid = material('#b788d5');
  const dark = material('#392649');
  const warm = new T.MeshBasicMaterial({ color: '#ffe5e8' });
  const cool = new T.MeshBasicMaterial({ color: '#ceabff' });
  const metal = material('#e5cdef', { metalness: .36, roughness: .26 });
  const rail = material('#9380b0', { metalness: .28, roughness: .35 });
  const group = new T.Group();
  scene.add(group);

  box(group, dark, 5.66, .23, 3.67, 0, .18, 0, .08);
  box(group, candy, 5.80, .17, 3.79, 0, .32, 0, .07);
  box(group, pink, 5.65, 1.32, 3.69, 0, .99, 0, .11);
  box(group, candy, 5.83, .23, 3.80, 0, 1.57, 0, .07);
  box(group, highlight, 5.88, .075, 3.81, 0, 1.70, 0, .026);
  box(group, mid, 5.36, .12, 3.33, 0, 1.755, -.02, .035);
  box(group, pink, 5.62, 3.54, .17, 0, 3.42, -1.74, .045);
  label(group, 5.40, 3.38, 0, 3.50, -1.645, graphics.interior);

  for (const [x, z] of [[-2.75, -1.66], [2.75, -1.66], [-2.75, 1.66], [2.75, 1.66]]) {
    box(group, candy, .24, 3.56, .27, x, 3.44, z, .048);
    box(group, pink, .16, 3.45, .07, x, 3.44, z + .134, .027);
    box(group, warm, .026, 3.26, .014, x, 3.44, z + .176, .005);
  }

  box(group, candy, 5.82, .155, 3.75, 0, 5.17, 0, .055);
  box(group, pink, 5.78, .83, 3.72, 0, 5.60, 0, .12);
  box(group, highlight, 5.94, .17, 3.81, 0, 6.01, 0, .065);
  box(group, purple, 5.24, .57, .145, 0, 5.60, 1.87, .060);
  box(group, mid, 5.09, .45, .02, 0, 5.62, 1.95, .008);
  label(group, 5.05, .60, 0, 5.625, 1.965, graphics.logo);
  box(group, warm, 5.28, .033, .026, 0, 5.222, 1.878, .010);
  for (const x of [-2.63, 2.63]) {
    box(group, cool, .042, .031, 3.22, x, 5.064, 0, .012);
    box(group, rail, .11, .10, 3.15, x * .89, 4.96, -.014, .025);
  }
  const sideEmblem = label(group, 2.02, .51, 2.896, 5.615, -.07, graphics.logo);
  sideEmblem.rotation.y = Math.PI / 2;

  box(group, candy, 2.26, .75, .15, -1.34, .91, 1.852, .054);
  box(group, purple, 2.09, .62, .12, -1.34, .89, 1.94, .054);
  box(group, dark, 1.83, .38, .071, -1.34, .87, 2.002, .029);
  box(group, material('#5a3c66'), 1.70, .24, .026, -1.34, .83, 2.045, .011);
  label(group, 1.37, .44, -1.34, .90, 2.069, graphics.pickup);
  box(group, highlight, 3.13, .16, .62, .96, 1.345, 1.84, .068);
  box(group, candy, 3.04, .08, .56, .96, 1.236, 1.87, .027);
  box(group, dark, 1.32, .62, .10, 1.85, .87, 1.856, .044);
  label(group, 1.27, .66, 1.85, .87, 1.915, graphics.display);
  box(group, purple, .47, .60, .12, .59, .86, 1.864, .035);
  box(group, dark, .138, .28, .018, .59, .909, 1.927, .007);
  box(group, cool, .075, .055, .021, .59, .682, 1.932, .009);
  rod(group, purple, [.37, 1.41, 2.04], [.37, 1.47, 2.04], .24, .18);
  rod(group, metal, [.37, 1.45, 2.04], [.31, 1.74, 2.04], .045);
  ellipsoid(group, material('#e662ad', { roughness: .23 }), .31, 1.77, 2.04, .149, .14, .149);
  rod(group, purple, [1.78, 1.42, 2.04], [1.78, 1.465, 2.04], .205);
  rod(group, material('#fa7dba', { roughness: .29 }), [1.78, 1.46, 2.04], [1.78, 1.535, 2.04], .163, .146);

  for (let i = 0; i < 6; i++) {
    box(group, purple, .015, .14, .09, 2.83, .90, -.53 + i * .22, .006);
  }
  const glass = new T.MeshBasicMaterial({
    color: '#d9c8ff', transparent: true, opacity: .09, depthWrite: false, side: T.DoubleSide
  });
  const front = mesh(group, new T.PlaneGeometry(5.32, 3.40), glass, 0, 3.44, 1.71);
  const sideLeft = mesh(group, new T.PlaneGeometry(3.30, 3.40), glass, -2.75, 3.44, -.012);
  const sideRight = mesh(group, new T.PlaneGeometry(3.30, 3.40), glass, 2.75, 3.44, -.012);
  sideLeft.rotation.y = sideRight.rotation.y = Math.PI / 2;
  for (const pane of [front, sideLeft, sideRight]) pane.renderOrder = 4;
  const reflection = canvasTexture(512, 360, (ctx) => {
    for (const [x, width, opacity] of [[9, 31, .13], [48, 11, .095], [270, 64, .095], [343, 12, .095]]) {
      const fade = ctx.createLinearGradient(0, 0, 0, 360);
      fade.addColorStop(0, '#fff');
      fade.addColorStop(.76, '#ffffff00');
      ctx.globalAlpha = opacity;
      ctx.fillStyle = fade;
      ctx.beginPath();
      ctx.moveTo(x + 100, 0);
      ctx.lineTo(x + 100 + width, 0);
      ctx.lineTo(x + width, 360);
      ctx.lineTo(x, 360);
      ctx.closePath();
      ctx.fill();
    }
  });
  label(group, 5.3, 3.37, 0, 3.44, 1.715, reflection).renderOrder = 5;
  const sideReflection = label(group, 3.28, 3.37, 2.757, 3.44, 0, reflection);
  sideReflection.rotation.y = Math.PI / 2;
  sideReflection.renderOrder = 5;
  return { rail, metal, purple, dark, warm, cool };
}

function clawRig(scene, finishes) {
  const bridge = new T.Group();
  scene.add(bridge);
  box(bridge, finishes.rail, 4.79, .12, .16, 0, 4.855, 0, .025);
  box(bridge, finishes.metal, 4.79, .046, .043, 0, 4.871, .087, .016);
  for (const x of [-2.38, 2.38]) {
    box(bridge, finishes.purple, .27, .22, .30, x, 4.887, 0, .033);
  }
  const trolley = new T.Group();
  bridge.add(trolley);
  box(trolley, finishes.purple, .46, .23, .43, 0, 4.82, 0, .044);
  box(trolley, finishes.metal, .30, .08, .30, 0, 4.69, 0, .032);
  box(trolley, finishes.cool, .10, .064, .012, 0, 4.81, .216, .005);
  const cable = mesh(scene, new T.CylinderGeometry(.025, .025, 1, 12), finishes.dark);
  const claw = new T.Group();
  scene.add(claw);
  rod(claw, finishes.metal, [0, -.05, 0], [0, .16, 0], .188, .112);
  rod(claw, finishes.purple, [0, -.08, 0], [0, -.04, 0], .197);
  ellipsoid(claw, finishes.warm, 0, -.005, .159, .047, .04, .035);
  const fingers = Array.from({ length: 3 }, (_, i) => {
    const swivel = new T.Group();
    swivel.rotation.y = i * Math.PI * 2 / 3 + Math.PI / 6;
    claw.add(swivel);
    const finger = new T.Group();
    finger.position.set(.11, -.035, 0);
    swivel.add(finger);
    const points = [[0, 0, 0], [.23, -.18, 0], [.25, -.34, 0], [.104, -.44, 0]];
    for (let n = 0; n < points.length - 1; n++) {
      rod(finger, finishes.metal, points[n], points[n + 1], .036, n === 2 ? .026 : .036);
      ellipsoid(finger, finishes.metal, ...points[n], .036, .036, .036);
    }
    ellipsoid(finger, finishes.purple, ...points.at(-1), .038, .038, .038);
    return finger;
  });
  const target = new T.Group();
  scene.add(target);
  const reticleFinish = new T.MeshBasicMaterial({ color: '#fff0b1', transparent: true, opacity: .93, depthWrite: false });
  const circle = mesh(target, new T.TorusGeometry(.25, .014, 7, 40), reticleFinish);
  circle.rotation.x = -Math.PI / 2;
  for (const side of [-1, 1]) {
    box(target, reticleFinish, .105, .012, .018, side * .264, 0, 0);
    box(target, reticleFinish, .018, .012, .105, 0, 0, side * .264);
  }
  return { bridge, trolley, cable, claw, fingers, target, reticleFinish };
}

export function createScene(container) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.append(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33, 1, .1, 50);
  scene.add(new T.HemisphereLight('#fff2fc', '#9b76be', 2.0));
  const key = new T.DirectionalLight('#fff0df', 2.2);
  key.position.set(-4, 8, 6);
  scene.add(key);
  const rim = new T.DirectionalLight('#e1c2ff', 1.15);
  rim.position.set(6, 5, -2);
  scene.add(rim);
  const soft = new T.DirectionalLight('#e8d6ff', .38);
  soft.position.set(3, 3, 7);
  scene.add(soft);

  const graphics = makeGraphics();
  const floor = label(scene, 12.6, 8.3, 0, .012, -.10, graphics.stageFloor);
  floor.rotation.x = -Math.PI / 2;
  const shadow = label(scene, 10.4, 6.36, 0, .02, .12, graphics.shadow);
  shadow.rotation.x = -Math.PI / 2;
  const cabinetMaterials = cabinet(scene, graphics);
  const rig = clawRig(scene, cabinetMaterials);

  const eyes = material('#332237', { roughness: .28 });
  const shine = new T.MeshBasicMaterial({ color: '#fff9fa' });
  const orange = material('#eb8c3b');
  const fabric = { bumpMap: graphics.fabric, bumpScale: .017, roughness: .94 };
  const plushFinishes = Object.fromEntries(Object.entries(palette).map(([id, colors]) => [id, {
    eyes, shine, orange, body: material(colors.body, fabric), cream: material(colors.cream, fabric),
    cheek: material(colors.cheek, { ...fabric, bumpScale: .008 })
  }]));
  const plushes = positions.map(([id, x, z, yaw, scale]) => {
    const toy = makePlush(scene, id, plushFinishes, graphics);
    toy.scale.setScalar(scale);
    toy.position.set(x, 1.82, z);
    toy.rotation.y = yaw;
    const shade = label(scene, 1.14 * scale, .88 * scale, x, 1.818, z, graphics.shadow);
    shade.rotation.x = -Math.PI / 2;
    shade.material.opacity = .51;
    const top = { bear: 1.17, rabbit: 1.51, frog: 1.18, duck: 1.2, cat: 1.24 }[id];
    return { id, x, z, yaw, toy, shade, top: 1.82 + top * scale, caught: false };
  });

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (width === 0 || height === 0) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  function draw({ view, x, z, y, closed, aiming, targetY, locked }) {
    const angle = .105 + view * .49;
    const distance = Math.max(13.60, 11.0 / camera.aspect);
    camera.position.set(Math.sin(angle) * distance, 4.87, Math.cos(angle) * distance);
    camera.lookAt(0, 3.04, 0);
    rig.bridge.position.z = z;
    rig.trolley.position.x = x;
    rig.claw.position.set(x, y, z);
    const cordTop = 4.666;
    const length = Math.max(.02, cordTop - (y + .12));
    rig.cable.position.set(x, cordTop - length / 2, z);
    rig.cable.scale.y = length;
    for (const finger of rig.fingers) finger.rotation.z = -.07 - .60 * closed;
    rig.target.visible = aiming;
    rig.target.position.set(x, targetY, z);
    rig.reticleFinish.color.set(locked ? '#c9ffb4' : '#fff0b1');
    renderer.render(scene, camera);
  }

  renderer.domElement.addEventListener('webglcontextlost', (event) => event.preventDefault());
  return { draw, plushes };
}
