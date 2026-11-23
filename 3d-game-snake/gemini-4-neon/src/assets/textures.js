import * as THREE from 'three';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function toTexture(canvas, options = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (options.repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(options.repeat[0], options.repeat[1]);
  } else if (options.wrap) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  if (options.nearest) {
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
  }
  texture.needsUpdate = true;
  return texture;
}

export function createToonGradientTexture() {
  const data = new Uint8Array([
    105, 105, 118, 255,
    168, 168, 178, 255,
    222, 222, 228, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const SNAKE_SKINS = [
  {
    id: 'emerald',
    name: 'Emerald Sprout',
    tagline: 'Leaf scales & golden ridge',
    primary: '#35c759',
    secondary: '#1d8f44',
    belly: '#fff4c7',
    accent: '#ffd43b',
    tongue: '#ff4d6d',
  },
  {
    id: 'aviator',
    name: 'Sky Aviator',
    tagline: 'Coral stripes & flight goggles',
    primary: '#ff5c4d',
    secondary: '#c92f2f',
    belly: '#fff7e6',
    accent: '#4cc9f0',
    tongue: '#ff9e00',
  },
  {
    id: 'koi',
    name: 'Starlight Koi',
    tagline: 'Porcelain white & vermilion ink',
    primary: '#fff9ed',
    secondary: '#ff6b35',
    belly: '#ffe8cc',
    accent: '#232946',
    tongue: '#ff4d6d',
  },
];

export function createSnakeSkinTexture(skinId = 'emerald') {
  const { canvas, ctx } = makeCanvas(512, 512);
  const skin = SNAKE_SKINS.find((item) => item.id === skinId) || SNAKE_SKINS[0];

  ctx.fillStyle = skin.primary;
  ctx.fillRect(0, 0, 512, 512);

  if (skinId === 'emerald') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#5ae06a');
    grad.addColorStop(0.55, '#2ec456');
    grad.addColorStop(1, '#1e9e4a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const rows = 10;
    const cols = 10;
    const cellW = 512 / cols;
    const cellH = 512 / rows;
    for (let row = 0; row < rows + 1; row++) {
      for (let col = -1; col < cols + 1; col++) {
        const offsetX = (row % 2) * (cellW * 0.5);
        const cx = col * cellW + offsetX;
        const cy = row * cellH;
        ctx.beginPath();
        ctx.arc(cx, cy, cellW * 0.52, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.fillStyle = (row + col) % 3 === 0 ? 'rgba(173, 255, 130, 0.28)' : 'rgba(20, 110, 52, 0.24)';
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(20, 62, 34, 0.45)';
        ctx.stroke();
      }
    }

    for (let idx = 0; idx < 4; idx++) {
      const cx = 64 + idx * 128;
      ctx.save();
      ctx.translate(cx, 256);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#1b4332';
      ctx.lineWidth = 4;
      ctx.fillRect(-16, -16, 32, 32);
      ctx.strokeRect(-16, -16, 32, 32);
      ctx.restore();
    }
  } else if (skinId === 'aviator') {
    ctx.fillStyle = '#ff5c4d';
    ctx.fillRect(0, 0, 512, 512);

    for (let stripe = 0; stripe < 4; stripe++) {
      const sy = stripe * 128;
      ctx.fillStyle = '#fff5e1';
      ctx.fillRect(0, sy + 42, 512, 26);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, sy + 68, 512, 12);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, sy + 39, 512, 3);
      ctx.fillRect(0, sy + 80, 512, 3);
    }

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.5;
    for (let x = 24; x < 512; x += 64) {
      for (let y = 20; y < 512; y += 128) {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = '#fff8eb';
    ctx.fillRect(0, 0, 512, 512);

    const spots = [
      { x: 96, y: 120, rx: 78, ry: 52, rot: 0.4, color: '#ff5d2a' },
      { x: 340, y: 95, rx: 95, ry: 60, rot: -0.3, color: '#ff6b35' },
      { x: 220, y: 290, rx: 108, ry: 68, rot: 0.25, color: '#ff5d2a' },
      { x: 430, y: 380, rx: 80, ry: 56, rot: -0.5, color: '#ff7b3b' },
      { x: 110, y: 410, rx: 64, ry: 42, rot: 0.6, color: '#242942' },
      { x: 375, y: 230, rx: 52, ry: 36, rot: -0.2, color: '#242942' },
      { x: 205, y: 115, rx: 38, ry: 26, rot: 0.1, color: '#242942' },
    ];
    for (const spot of spots) {
      ctx.save();
      ctx.translate(spot.x, spot.y);
      ctx.rotate(spot.rot);
      ctx.fillStyle = spot.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, spot.rx, spot.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(24, 24, 27, 0.35)';
      ctx.stroke();
      ctx.restore();
    }

    for (let idx = 0; idx < 22; idx++) {
      const gx = ((idx * 137) % 480) + 16;
      const gy = ((idx * 211) % 480) + 16;
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(gx, gy, 4 + (idx % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = skin.belly;
  ctx.fillRect(0, 442, 512, 70);
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.35)';
  ctx.lineWidth = 3;
  for (let vx = 0; vx < 512; vx += 32) {
    ctx.beginPath();
    ctx.moveTo(vx, 442);
    ctx.lineTo(vx, 512);
    ctx.stroke();
  }

  return toTexture(canvas, { wrap: true });
}

export function createBalloonTexture(paletteIndex = 0) {
  const palettes = [
    ['#ff595e', '#ffca3a', '#fffdf4', '#1982c4'],
    ['#ff70a6', '#ffd670', '#fffdf4', '#70d6ff'],
    ['#8ac926', '#ffca3a', '#fffdf4', '#ff595e'],
    ['#6a4c93', '#ff924c', '#fffdf4', '#38bdf8'],
  ];
  const colors = palettes[paletteIndex % palettes.length];
  const { canvas, ctx } = makeCanvas(512, 256);

  const gores = 12;
  const goreW = 512 / gores;
  for (let idx = 0; idx < gores; idx++) {
    ctx.fillStyle = colors[idx % colors.length];
    ctx.fillRect(idx * goreW, 0, goreW + 1, 256);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(idx * goreW, 0);
    ctx.lineTo(idx * goreW, 256);
    ctx.stroke();
  }

  ctx.fillStyle = '#fffdf4';
  ctx.fillRect(0, 108, 512, 34);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.lineTo(512, 108);
  ctx.moveTo(0, 142);
  ctx.lineTo(512, 142);
  ctx.stroke();

  for (let idx = 0; idx < gores; idx++) {
    const cx = idx * goreW + goreW * 0.5;
    ctx.fillStyle = colors[(idx + 1) % colors.length];
    ctx.beginPath();
    ctx.arc(cx, 125, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  return toTexture(canvas, { wrap: true });
}

export function createLighthouseTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const bands = 6;
  const bandH = 256 / bands;
  for (let idx = 0; idx < bands; idx++) {
    ctx.fillStyle = idx % 2 === 0 ? '#ef4444' : '#fffdf4';
    ctx.fillRect(0, idx * bandH, 256, bandH + 1);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, idx * bandH);
    ctx.lineTo(256, idx * bandH);
    ctx.stroke();
  }

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  for (let row = 0; row < 3; row++) {
    const wy = 48 + row * 82;
    ctx.beginPath();
    ctx.arc(128, wy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(128, wy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
  }

  return toTexture(canvas, { wrap: true });
}

export function createCottageTextures() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const { canvas: emCanvas, ctx: emCtx } = makeCanvas(256, 256);

  ctx.fillStyle = '#fff5dc';
  ctx.fillRect(0, 0, 256, 256);
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#8d5b3e';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 238, 256, 18);
  ctx.fillRect(0, 122, 256, 12);

  const windows = [
    { x: 34, y: 42, w: 46, h: 52 },
    { x: 174, y: 42, w: 46, h: 52 },
    { x: 34, y: 158, w: 46, h: 52 },
  ];
  for (const win of windows) {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 4;
    ctx.strokeRect(win.x, win.y, win.w, win.h);
    ctx.beginPath();
    ctx.moveTo(win.x + win.w * 0.5, win.y);
    ctx.lineTo(win.x + win.w * 0.5, win.y + win.h);
    ctx.moveTo(win.x, win.y + win.h * 0.5);
    ctx.lineTo(win.x + win.w, win.y + win.h * 0.5);
    ctx.stroke();

    emCtx.fillStyle = '#ffcf56';
    emCtx.fillRect(win.x + 3, win.y + 3, win.w - 6, win.h - 6);
  }

  ctx.fillStyle = '#b45309';
  ctx.fillRect(166, 152, 54, 86);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.strokeRect(166, 152, 54, 86);
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(208, 198, 5, 0, Math.PI * 2);
  ctx.fill();

  return {
    map: toTexture(canvas, { wrap: true }),
    emissiveMap: toTexture(emCanvas, { wrap: true }),
  };
}

export function createMoonFaceTexture() {
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = '#f8f0c8';
  ctx.fillRect(0, 0, 512, 256);

  const craters = [
    [70, 70, 22], [140, 185, 28], [410, 82, 26],
    [445, 175, 19], [335, 196, 17], [185, 58, 15],
  ];
  for (const [cx, cy, rad] of craters) {
    ctx.fillStyle = '#e2d49b';
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#9f8f5b';
    ctx.stroke();
  }

  const faceX = 256;
  const faceY = 128;
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(faceX - 30, faceY - 12, 9, 0, Math.PI * 2);
  ctx.arc(faceX + 30, faceY - 12, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(faceX - 33, faceY - 15, 3, 0, Math.PI * 2);
  ctx.arc(faceX + 27, faceY - 15, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 128, 148, 0.55)';
  ctx.beginPath();
  ctx.ellipse(faceX - 46, faceY + 8, 13, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(faceX + 46, faceY + 8, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(faceX, faceY + 2, 20, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  return toTexture(canvas);
}

export function createWindmillSailTexture() {
  const { canvas, ctx } = makeCanvas(128, 256);
  ctx.fillStyle = '#fff9e6';
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#7c4a2d';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 248);
  for (let y = 42; y < 256; y += 42) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 256);
  ctx.stroke();

  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 252);
  return toTexture(canvas);
}

export function createContactShadowTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.48)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(canvas);
}

export function createAppleTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ff6b6b');
  grad.addColorStop(0.5, '#ef233c');
  grad.addColorStop(1, '#b91c1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255, 244, 199, 0.35)';
  for (let idx = 0; idx < 30; idx++) {
    const fx = (idx * 73) % 256;
    const fy = 40 + ((idx * 47) % 176);
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas, { wrap: true });
}
