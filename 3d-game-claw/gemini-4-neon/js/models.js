(function (global) {
  'use strict';

  const NS = (global.StereoClaw = global.StereoClaw || {});
  const { Mat4 } = NS.Math3D;

  // -------- Procedural Geometry Generators --------

  function createBoxGeometry() {
    const p = [];
    const n = [];
    const uv = [];
    const idx = [];
    const faces = [
      // +Z
      { dir: [0, 0, 1], corners: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
      // -Z
      { dir: [0, 0, -1], corners: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
      // +X
      { dir: [1, 0, 0], corners: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
      // -X
      { dir: [-1, 0, 0], corners: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
      // +Y
      { dir: [0, 1, 0], corners: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
      // -Y
      { dir: [0, -1, 0], corners: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
    ];
    const faceUVs = [[0, 0], [1, 0], [1, 1], [0, 1]];
    let vOffset = 0;
    for (const f of faces) {
      for (let i = 0; i < 4; i++) {
        p.push(...f.corners[i]);
        n.push(...f.dir);
        uv.push(...faceUVs[i]);
      }
      idx.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
      vOffset += 4;
    }
    return { positions: p, normals: n, uvs: uv, indices: idx };
  }

  function createSphereGeometry(latBands = 14, lonBands = 18) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon * 2 * Math.PI) / lonBands;
        const x = Math.cos(phi) * sinT;
        const y = cosT;
        const z = Math.sin(phi) * sinT;
        positions.push(x * 0.5, y * 0.5, z * 0.5);
        normals.push(x, y, z);
        uvs.push(lon / lonBands, lat / latBands);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const first = lat * (lonBands + 1) + lon;
        const second = first + lonBands + 1;
        indices.push(first, first + 1, second);
        indices.push(second, first + 1, second + 1);
      }
    }
    return { positions, normals, uvs, indices };
  }

  function createCylinderGeometry(radialSegs = 18) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    // Side surface
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = u * Math.PI * 2;
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      positions.push(c * 0.5, 0.5, s * 0.5);
      normals.push(c, 0, s);
      uvs.push(u, 1);

      positions.push(c * 0.5, -0.5, s * 0.5);
      normals.push(c, 0, s);
      uvs.push(u, 0);
    }
    for (let i = 0; i < radialSegs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }

    // Top cap
    const topCenter = positions.length / 3;
    positions.push(0, 0.5, 0);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.5);
    for (let i = 0; i <= radialSegs; i++) {
      const theta = (i / radialSegs) * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      positions.push(c * 0.5, 0.5, s * 0.5);
      normals.push(0, 1, 0);
      uvs.push(c * 0.5 + 0.5, s * 0.5 + 0.5);
    }
    for (let i = 0; i < radialSegs; i++) {
      indices.push(topCenter, topCenter + 1 + i + 1, topCenter + 1 + i);
    }

    // Bottom cap
    const botCenter = positions.length / 3;
    positions.push(0, -0.5, 0);
    normals.push(0, -1, 0);
    uvs.push(0.5, 0.5);
    for (let i = 0; i <= radialSegs; i++) {
      const theta = (i / radialSegs) * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      positions.push(c * 0.5, -0.5, s * 0.5);
      normals.push(0, -1, 0);
      uvs.push(c * 0.5 + 0.5, s * 0.5 + 0.5);
    }
    for (let i = 0; i < radialSegs; i++) {
      indices.push(botCenter, botCenter + 1 + i, botCenter + 1 + i + 1);
    }

    return { positions, normals, uvs, indices };
  }

  function createConeGeometry(radialSegs = 16) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const slope = 0.5 / Math.hypot(0.5, 1.0);
    const ny = slope;
    const nr = Math.sqrt(1 - ny * ny);

    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = u * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      positions.push(0, 0.5, 0);
      normals.push(c * nr, ny, s * nr);
      uvs.push(u, 1);

      positions.push(c * 0.5, -0.5, s * 0.5);
      normals.push(c * nr, ny, s * nr);
      uvs.push(u, 0);
    }
    for (let i = 0; i < radialSegs; i++) {
      const a = i * 2;
      indices.push(a, a + 3, a + 1);
    }

    const botCenter = positions.length / 3;
    positions.push(0, -0.5, 0);
    normals.push(0, -1, 0);
    uvs.push(0.5, 0.5);
    for (let i = 0; i <= radialSegs; i++) {
      const theta = (i / radialSegs) * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      positions.push(c * 0.5, -0.5, s * 0.5);
      normals.push(0, -1, 0);
      uvs.push(c * 0.5 + 0.5, s * 0.5 + 0.5);
    }
    for (let i = 0; i < radialSegs; i++) {
      indices.push(botCenter, botCenter + 1 + i, botCenter + 1 + i + 1);
    }
    return { positions, normals, uvs, indices };
  }

  function createQuadGeometry() {
    return {
      positions: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
      normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
      uvs: [0, 0, 1, 0, 1, 1, 0, 1],
      indices: [0, 1, 2, 0, 2, 3],
    };
  }

  function registerAllMeshes(engine) {
    engine.registerMesh('box', createBoxGeometry());
    engine.registerMesh('sphere', createSphereGeometry(14, 18));
    engine.registerMesh('cylinder', createCylinderGeometry(18));
    engine.registerMesh('cone', createConeGeometry(16));
    engine.registerMesh('quad', createQuadGeometry());
  }

  // -------- Plushie Catalog & Part Builders --------

  const PLUSHIE_TYPES = [
    {
      id: 'bear',
      name: '焦糖泰迪',
      emoji: '🧸',
      points: 100,
      radius: 0.56,
      weight: 1.0,
      primary: [0.76, 0.48, 0.27],
      secondary: [0.95, 0.85, 0.72],
      accent: [0.92, 0.20, 0.30],
    },
    {
      id: 'bunny',
      name: '草莓兔兔',
      emoji: '🐰',
      points: 120,
      radius: 0.54,
      weight: 0.92,
      primary: [0.98, 0.68, 0.78],
      secondary: [1.0, 0.94, 0.96],
      accent: [0.96, 0.42, 0.60],
    },
    {
      id: 'panda',
      name: '团子熊猫',
      emoji: '🐼',
      points: 150,
      radius: 0.58,
      weight: 1.08,
      primary: [0.96, 0.97, 0.99],
      secondary: [0.12, 0.13, 0.17],
      accent: [0.22, 0.82, 0.56],
    },
    {
      id: 'cat',
      name: '奶酪猫猫',
      emoji: '🐱',
      points: 130,
      radius: 0.55,
      weight: 0.96,
      primary: [0.98, 0.74, 0.34],
      secondary: [1.0, 0.95, 0.82],
      accent: [0.95, 0.28, 0.38],
    },
    {
      id: 'duck',
      name: '宇航鸭鸭',
      emoji: '🐥',
      points: 110,
      radius: 0.54,
      weight: 0.9,
      primary: [1.0, 0.86, 0.24],
      secondary: [0.98, 0.48, 0.12],
      accent: [0.25, 0.78, 1.0],
    },
    {
      id: 'frog',
      name: '抹茶青蛙',
      emoji: '🐸',
      points: 140,
      radius: 0.56,
      weight: 0.98,
      primary: [0.42, 0.82, 0.46],
      secondary: [0.90, 0.97, 0.76],
      accent: [1.0, 0.56, 0.66],
    },
    {
      id: 'star',
      name: '星耀限定',
      emoji: '⭐',
      points: 300,
      radius: 0.55,
      weight: 1.05,
      primary: [1.0, 0.80, 0.18],
      secondary: [1.0, 0.95, 0.68],
      accent: [0.20, 0.92, 1.0],
      rare: true,
    },
  ];

  function makeMat(pos, rot, scl) {
    return Mat4.fromTRS(Mat4.create(), pos, rot, scl);
  }

  function childPart(parentMat, mesh, pos, rot, scl, matProps) {
    const local = makeMat(pos, rot, scl);
    const world = Mat4.multiply(Mat4.create(), parentMat, local);
    return Object.assign({ mesh, model: world }, matProps);
  }

  function appendPlushieDrawItems(drawList, plushie, time) {
    const spec = plushie.spec;
    const root = Mat4.create();
    Mat4.translate(root, root, plushie.x, plushie.y, plushie.z);
    Mat4.rotateY(root, root, plushie.rotY);
    Mat4.rotateX(root, root, plushie.rotX);
    Mat4.rotateZ(root, root, plushie.rotZ);
    const s = plushie.scale || 1.0;
    Mat4.scale(root, root, s, s, s);

    const plushMat = { color: spec.primary, shininess: 14, spec: 0.12, rim: 0.34 };
    const secMat = { color: spec.secondary, shininess: 14, spec: 0.12, rim: 0.28 };
    const eyeMat = { color: [0.06, 0.06, 0.09], shininess: 96, spec: 0.85, rim: 0.1 };
    const noseMat = { color: [0.14, 0.10, 0.12], shininess: 64, spec: 0.5, rim: 0.1 };
    const blushMat = { color: [1.0, 0.52, 0.64], shininess: 10, spec: 0.08, rim: 0.2 };
    const accMat = {
      color: spec.accent,
      emissive: spec.rare ? [0.12, 0.36, 0.45] : [0, 0, 0],
      shininess: spec.rare ? 72 : 30,
      spec: spec.rare ? 0.65 : 0.28,
      rim: 0.3,
    };

    if (spec.id === 'star') {
      const glowPulse = 0.14 + Math.sin(time * 3.4 + plushie.id) * 0.08;
      const goldMat = {
        color: spec.primary,
        emissive: [0.28 + glowPulse, 0.18 + glowPulse * 0.7, 0.02],
        shininess: 80,
        spec: 0.75,
        rim: 0.5,
      };
      // Radiant star core + 5 points
      drawList.push(childPart(root, 'sphere', [0, 0, 0], null, [0.78, 0.78, 0.56], goldMat));
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5;
        const sx = Math.sin(ang) * 0.42;
        const sy = Math.cos(ang) * 0.42;
        drawList.push(childPart(root, 'cone', [sx, sy, 0], [0, 0, -ang], [0.34, 0.44, 0.30], goldMat));
      }
      // Visor / cute face
      drawList.push(childPart(root, 'sphere', [-0.14, 0.06, 0.25], null, [0.11, 0.13, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [0.14, 0.06, 0.25], null, [0.11, 0.13, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [-0.23, -0.04, 0.23], null, [0.10, 0.06, 0.05], blushMat));
      drawList.push(childPart(root, 'sphere', [0.23, -0.04, 0.23], null, [0.10, 0.06, 0.05], blushMat));
      // Mini crystal gem on forehead
      drawList.push(childPart(root, 'sphere', [0, 0.25, 0.23], null, [0.11, 0.11, 0.09], accMat));
      return;
    }

    // Common chubby plush body & head
    drawList.push(childPart(root, 'sphere', [0, -0.17, 0], null, [0.68, 0.64, 0.62], plushMat));
    drawList.push(childPart(root, 'sphere', [0, 0.28, 0.02], null, [0.64, 0.58, 0.58], plushMat));

    // Tummy patch
    drawList.push(childPart(root, 'sphere', [0, -0.17, 0.24], null, [0.40, 0.42, 0.20], secMat));

    // Arms & Feet
    const limbMat = spec.id === 'panda' ? secMat : plushMat;
    drawList.push(childPart(root, 'sphere', [-0.34, -0.10, 0.10], [0, 0, 0.45], [0.22, 0.32, 0.22], limbMat));
    drawList.push(childPart(root, 'sphere', [0.34, -0.10, 0.10], [0, 0, -0.45], [0.22, 0.32, 0.22], limbMat));
    const footMat = spec.id === 'duck' ? secMat : limbMat;
    drawList.push(childPart(root, 'sphere', [-0.20, -0.44, 0.16], null, [0.24, 0.18, 0.30], footMat));
    drawList.push(childPart(root, 'sphere', [0.20, -0.44, 0.16], null, [0.24, 0.18, 0.30], footMat));

    if (spec.id === 'bear') {
      drawList.push(childPart(root, 'sphere', [-0.25, 0.54, 0.0], null, [0.22, 0.22, 0.14], plushMat));
      drawList.push(childPart(root, 'sphere', [0.25, 0.54, 0.0], null, [0.22, 0.22, 0.14], plushMat));
      drawList.push(childPart(root, 'sphere', [-0.25, 0.54, 0.05], null, [0.12, 0.12, 0.08], secMat));
      drawList.push(childPart(root, 'sphere', [0.25, 0.54, 0.05], null, [0.12, 0.12, 0.08], secMat));
      drawList.push(childPart(root, 'sphere', [0, 0.20, 0.27], null, [0.26, 0.20, 0.18], secMat));
      drawList.push(childPart(root, 'sphere', [0, 0.24, 0.36], null, [0.10, 0.07, 0.07], noseMat));
      drawList.push(childPart(root, 'sphere', [-0.13, 0.33, 0.26], null, [0.09, 0.09, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [0.13, 0.33, 0.26], null, [0.09, 0.09, 0.08], eyeMat));
      // Bowtie
      drawList.push(childPart(root, 'cone', [-0.09, 0.04, 0.28], [0, 0, -Math.PI / 2], [0.14, 0.16, 0.08], accMat));
      drawList.push(childPart(root, 'cone', [0.09, 0.04, 0.28], [0, 0, Math.PI / 2], [0.14, 0.16, 0.08], accMat));
    } else if (spec.id === 'bunny') {
      // Long cute ears
      drawList.push(childPart(root, 'sphere', [-0.18, 0.68, -0.02], [0.1, 0, 0.22], [0.17, 0.52, 0.13], plushMat));
      drawList.push(childPart(root, 'sphere', [0.18, 0.68, -0.02], [0.1, 0, -0.22], [0.17, 0.52, 0.13], plushMat));
      drawList.push(childPart(root, 'sphere', [-0.18, 0.67, 0.03], [0.1, 0, 0.22], [0.09, 0.36, 0.07], secMat));
      drawList.push(childPart(root, 'sphere', [0.18, 0.67, 0.03], [0.1, 0, -0.22], [0.09, 0.36, 0.07], secMat));
      drawList.push(childPart(root, 'sphere', [-0.13, 0.31, 0.27], null, [0.09, 0.10, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [0.13, 0.31, 0.27], null, [0.09, 0.10, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [0, 0.24, 0.30], null, [0.08, 0.06, 0.06], accMat));
      drawList.push(childPart(root, 'sphere', [-0.21, 0.23, 0.23], null, [0.10, 0.06, 0.05], blushMat));
      drawList.push(childPart(root, 'sphere', [0.21, 0.23, 0.23], null, [0.10, 0.06, 0.05], blushMat));
      drawList.push(childPart(root, 'sphere', [0, -0.24, -0.32], null, [0.20, 0.20, 0.20], secMat));
    } else if (spec.id === 'panda') {
      drawList.push(childPart(root, 'sphere', [-0.24, 0.53, 0.0], null, [0.21, 0.21, 0.14], secMat));
      drawList.push(childPart(root, 'sphere', [0.24, 0.53, 0.0], null, [0.21, 0.21, 0.14], secMat));
      // Eye patches
      drawList.push(childPart(root, 'sphere', [-0.14, 0.31, 0.24], [0, 0, 0.25], [0.18, 0.15, 0.09], secMat));
      drawList.push(childPart(root, 'sphere', [0.14, 0.31, 0.24], [0, 0, -0.25], [0.18, 0.15, 0.09], secMat));
      drawList.push(childPart(root, 'sphere', [-0.13, 0.32, 0.29], null, [0.05, 0.05, 0.05], { color: [1, 1, 1], emissive: [0.3, 0.3, 0.3], shininess: 90, spec: 0.9, rim: 0 }));
      drawList.push(childPart(root, 'sphere', [0.13, 0.32, 0.29], null, [0.05, 0.05, 0.05], { color: [1, 1, 1], emissive: [0.3, 0.3, 0.3], shininess: 90, spec: 0.9, rim: 0 }));
      drawList.push(childPart(root, 'sphere', [0, 0.22, 0.30], null, [0.09, 0.06, 0.07], secMat));
      // Bamboo scarf accent
      drawList.push(childPart(root, 'cylinder', [0, 0.04, 0.02], null, [0.46, 0.10, 0.44], accMat));
    } else if (spec.id === 'cat') {
      // Pointy cat ears
      drawList.push(childPart(root, 'cone', [-0.21, 0.56, 0.0], [0, 0, 0.28], [0.22, 0.28, 0.16], plushMat));
      drawList.push(childPart(root, 'cone', [0.21, 0.56, 0.0], [0, 0, -0.28], [0.22, 0.28, 0.16], plushMat));
      drawList.push(childPart(root, 'sphere', [-0.14, 0.31, 0.26], null, [0.09, 0.10, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [0.14, 0.31, 0.26], null, [0.09, 0.10, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [0, 0.22, 0.28], null, [0.20, 0.13, 0.14], secMat));
      drawList.push(childPart(root, 'sphere', [0, 0.25, 0.35], null, [0.07, 0.05, 0.05], blushMat));
      // Collar + golden bell
      drawList.push(childPart(root, 'cylinder', [0, 0.04, 0.02], null, [0.44, 0.08, 0.42], accMat));
      drawList.push(childPart(root, 'sphere', [0, 0.01, 0.26], null, [0.11, 0.11, 0.11], { color: [1.0, 0.84, 0.22], shininess: 90, spec: 0.8, rim: 0.2 }));
    } else if (spec.id === 'duck') {
      // Flat orange bill + head tuft + tiny visor badge
      drawList.push(childPart(root, 'sphere', [0, 0.22, 0.32], null, [0.26, 0.11, 0.22], secMat));
      drawList.push(childPart(root, 'sphere', [-0.14, 0.33, 0.26], null, [0.09, 0.09, 0.08], eyeMat));
      drawList.push(childPart(root, 'sphere', [0.14, 0.33, 0.26], null, [0.09, 0.09, 0.08], eyeMat));
      drawList.push(childPart(root, 'cone', [0, 0.59, 0.02], [-0.2, 0, 0.15], [0.11, 0.18, 0.11], plushMat));
      drawList.push(childPart(root, 'sphere', [-0.21, 0.25, 0.22], null, [0.09, 0.06, 0.05], blushMat));
      drawList.push(childPart(root, 'sphere', [0.21, 0.25, 0.22], null, [0.09, 0.06, 0.05], blushMat));
      drawList.push(childPart(root, 'sphere', [0, 0.03, 0.27], null, [0.16, 0.10, 0.08], accMat));
    } else if (spec.id === 'frog') {
      // Big top-mounted frog eyes
      drawList.push(childPart(root, 'sphere', [-0.19, 0.54, 0.10], null, [0.22, 0.22, 0.20], plushMat));
      drawList.push(childPart(root, 'sphere', [0.19, 0.54, 0.10], null, [0.22, 0.22, 0.20], plushMat));
      drawList.push(childPart(root, 'sphere', [-0.19, 0.55, 0.19], null, [0.13, 0.13, 0.08], { color: [1, 1, 1], shininess: 40, spec: 0.3, rim: 0.1 }));
      drawList.push(childPart(root, 'sphere', [0.19, 0.55, 0.19], null, [0.13, 0.13, 0.08], { color: [1, 1, 1], shininess: 40, spec: 0.3, rim: 0.1 }));
      drawList.push(childPart(root, 'sphere', [-0.19, 0.55, 0.23], null, [0.07, 0.07, 0.06], eyeMat));
      drawList.push(childPart(root, 'sphere', [0.19, 0.55, 0.23], null, [0.07, 0.07, 0.06], eyeMat));
      drawList.push(childPart(root, 'sphere', [-0.22, 0.25, 0.24], null, [0.12, 0.07, 0.06], accMat));
      drawList.push(childPart(root, 'sphere', [0.22, 0.25, 0.24], null, [0.12, 0.07, 0.06], accMat));
    }
  }

  // -------- Cabinet & Gantry & Articulated Claw Builder --------

  function appendCabinetDrawItems(drawList, time, options) {
    const W = 8.4;   // Interior X width: [-4.2, +4.2]
    const H = 5.5;   // Interior Y height: [-2.75, +2.75]
    const D = 6.8;   // Interior Z depth: [-6.8, 0.0]
    const midZ = -D * 0.5;

    // Floor (with tile + claw target spotlight pattern)
    drawList.push({
      mesh: 'box',
      model: makeMat([0, -2.85, midZ], null, [W + 0.4, 0.2, D + 0.4]),
      color: [0.18, 0.22, 0.35],
      shininess: 42,
      spec: 0.32,
      rim: 0.08,
      pattern: 1,
      castShadow: false,
    });

    // Ceiling
    drawList.push({
      mesh: 'box',
      model: makeMat([0, 2.85, midZ], null, [W + 0.4, 0.2, D + 0.4]),
      color: [0.14, 0.16, 0.26],
      shininess: 24,
      spec: 0.2,
      rim: 0.05,
      castShadow: false,
    });

    // Ceiling glowing dome light panels
    const lightMat = {
      color: [0.96, 0.98, 1.0],
      emissive: [0.75, 0.82, 0.96],
      shininess: 10,
      spec: 0.0,
      rim: 0.0,
      castShadow: false,
    };
    drawList.push({ mesh: 'box', model: makeMat([-2.0, 2.74, -3.4], null, [2.2, 0.05, 4.4]), ...lightMat });
    drawList.push({ mesh: 'box', model: makeMat([2.0, 2.74, -3.4], null, [2.2, 0.05, 4.4]), ...lightMat });

    // Left Wall (with depth grid pattern 2)
    drawList.push({
      mesh: 'box',
      model: makeMat([-4.3, 0, midZ], null, [0.2, H + 0.3, D + 0.4]),
      color: [0.13, 0.17, 0.30],
      shininess: 26,
      spec: 0.22,
      rim: 0.08,
      pattern: 2,
      castShadow: false,
    });

    // Right Wall (with depth grid pattern 2)
    drawList.push({
      mesh: 'box',
      model: makeMat([4.3, 0, midZ], null, [0.2, H + 0.3, D + 0.4]),
      color: [0.15, 0.15, 0.29],
      shininess: 26,
      spec: 0.22,
      rim: 0.08,
      pattern: 2,
      castShadow: false,
    });

    // Back Wall (with arcade aurora pattern 3)
    drawList.push({
      mesh: 'box',
      model: makeMat([0, 0, -D - 0.1], null, [W + 0.4, H + 0.3, 0.2]),
      color: [0.16, 0.15, 0.32],
      shininess: 30,
      spec: 0.24,
      rim: 0.08,
      pattern: 3,
      castShadow: false,
    });

    // 4 Vertical Corner Neon Pillars (strong stereo depth anchors!)
    const cyanGlow = { color: [0.3, 0.95, 1.0], emissive: [0.20, 0.82, 1.0], shininess: 80, spec: 0.6, rim: 0.1, castShadow: false };
    const pinkGlow = { color: [1.0, 0.4, 0.78], emissive: [0.95, 0.25, 0.65], shininess: 80, spec: 0.6, rim: 0.1, castShadow: false };
    const goldGlow = { color: [1.0, 0.85, 0.35], emissive: [0.85, 0.65, 0.15], shininess: 80, spec: 0.6, rim: 0.1, castShadow: false };

    drawList.push({ mesh: 'cylinder', model: makeMat([-4.12, 0, -0.35], null, [0.14, H - 0.1, 0.14]), ...cyanGlow });
    drawList.push({ mesh: 'cylinder', model: makeMat([4.12, 0, -0.35], null, [0.14, H - 0.1, 0.14]), ...pinkGlow });
    drawList.push({ mesh: 'cylinder', model: makeMat([-4.12, 0, -6.55], null, [0.15, H - 0.1, 0.15]), ...cyanGlow });
    drawList.push({ mesh: 'cylinder', model: makeMat([4.12, 0, -6.55], null, [0.15, H - 0.1, 0.15]), ...pinkGlow });

    // Depth ruler bars along left & right walls (Front / Mid / Back)
    const depthZs = [-1.6, -3.4, -5.2];
    for (let i = 0; i < depthZs.length; i++) {
      const z = depthZs[i];
      const pulse = 0.55 + 0.25 * Math.sin(time * 2.2 - i * 0.9);
      const markerMat = {
        color: [0.6, 0.9, 1.0],
        emissive: [0.15 * pulse, 0.55 * pulse, 0.85 * pulse],
        shininess: 50,
        spec: 0.4,
        rim: 0.1,
        castShadow: false,
      };
      drawList.push({ mesh: 'box', model: makeMat([-4.18, -1.65, z], null, [0.06, 0.72, 0.08]), ...markerMat });
      drawList.push({ mesh: 'box', model: makeMat([4.18, -1.65, z], null, [0.06, 0.72, 0.08]), ...markerMat });
    }

    // Back wall glowing decorative marquee frame
    drawList.push({ mesh: 'box', model: makeMat([0, 1.68, -6.68], null, [5.6, 0.10, 0.10]), ...pinkGlow });
    drawList.push({ mesh: 'box', model: makeMat([0, 0.92, -6.68], null, [5.6, 0.08, 0.10]), ...cyanGlow });
    drawList.push({ mesh: 'box', model: makeMat([-2.8, 1.30, -6.68], null, [0.10, 0.84, 0.10]), ...goldGlow });
    drawList.push({ mesh: 'box', model: makeMat([2.8, 1.30, -6.68], null, [0.10, 0.84, 0.10]), ...goldGlow });

    // Front-Left Prize Chute (Drop Zone)
    // Chute occupies X in [-4.15, -2.25], Z in [-2.15, -0.15]
    // Dark drop pit floor
    drawList.push({
      mesh: 'box',
      model: makeMat([-3.20, -2.73, -1.15], null, [1.88, 0.06, 1.98]),
      color: [0.02, 0.03, 0.06],
      shininess: 8,
      spec: 0.05,
      rim: 0.0,
      castShadow: false,
    });
    // Chute neon rim bars (at Y = -1.32)
    drawList.push({ mesh: 'box', model: makeMat([-2.22, -1.32, -1.15], null, [0.09, 0.09, 2.08]), ...cyanGlow });
    drawList.push({ mesh: 'box', model: makeMat([-3.20, -1.32, -2.18], null, [2.04, 0.09, 0.09]), ...cyanGlow });
    // Chute translucent acrylic walls (rendered in transparent pass)
    const acrylicMat = {
      color: [0.65, 0.92, 1.0],
      emissive: [0.05, 0.18, 0.25],
      alpha: 0.24,
      shininess: 90,
      spec: 0.7,
      rim: 0.35,
      doubleSided: true,
      castShadow: false,
    };
    drawList.push({ mesh: 'box', model: makeMat([-2.22, -2.04, -1.15], null, [0.06, 1.40, 2.04]), ...acrylicMat });
    drawList.push({ mesh: 'box', model: makeMat([-3.20, -2.04, -2.18], null, [1.98, 1.40, 0.06]), ...acrylicMat });

    // Outer Arcade Cabinet Bezel Frame (protrudes slightly in front of screen plane Z = 0 -> Z = +0.25 for pop-out 3D!)
    const bezelMat = { color: [0.16, 0.19, 0.30], shininess: 64, spec: 0.55, rim: 0.2, castShadow: false };
    const bezelAccent = { color: [0.98, 0.34, 0.66], emissive: [0.25, 0.06, 0.18], shininess: 70, spec: 0.5, rim: 0.2, castShadow: false };
    // Top & Bottom Bezel
    drawList.push({ mesh: 'box', model: makeMat([0, 2.86, 0.08], null, [9.1, 0.34, 0.42]), ...bezelMat });
    drawList.push({ mesh: 'box', model: makeMat([0, -2.86, 0.08], null, [9.1, 0.34, 0.42]), ...bezelMat });
    // Left & Right Bezel
    drawList.push({ mesh: 'box', model: makeMat([-4.36, 0, 0.08], null, [0.36, 6.06, 0.42]), ...bezelMat });
    drawList.push({ mesh: 'box', model: makeMat([4.36, 0, 0.08], null, [0.36, 6.06, 0.42]), ...bezelMat });
    // Inner glowing trim strip right at Z = 0.02
    drawList.push({ mesh: 'box', model: makeMat([0, 2.71, 0.02], null, [8.48, 0.05, 0.05]), ...bezelAccent });
    drawList.push({ mesh: 'box', model: makeMat([0, -2.71, 0.02], null, [8.48, 0.05, 0.05]), ...cyanGlow });

    // Subtle Front Glass Reflection Sheen right at Z = -0.02
    if (options.showGlass !== false) {
      drawList.push({
        mesh: 'quad',
        model: makeMat([0, 0, -0.02], null, [W, H, 1]),
        color: [0.8, 0.94, 1.0],
        emissive: [0.01, 0.02, 0.03],
        alpha: 0.025,
        pattern: 4,
        doubleSided: true,
        castShadow: false,
      });
    }
  }

  function appendClawDrawItems(drawList, claw, showLaser) {
    const metalMat = { color: [0.76, 0.80, 0.88], shininess: 96, spec: 0.85, rim: 0.25 };
    const darkMetal = { color: [0.22, 0.25, 0.34], shininess: 64, spec: 0.55, rim: 0.2 };
    const accentPink = { color: [1.0, 0.32, 0.64], emissive: [0.28, 0.05, 0.16], shininess: 72, spec: 0.6, rim: 0.25 };
    const gripTipMat = { color: [0.18, 0.92, 1.0], emissive: [0.08, 0.42, 0.50], shininess: 60, spec: 0.5, rim: 0.2 };

    // Fixed overhead side rails along Z
    drawList.push({ mesh: 'box', model: makeMat([-3.88, 2.52, -3.4], null, [0.16, 0.14, 6.2]), ...darkMetal, castShadow: false });
    drawList.push({ mesh: 'box', model: makeMat([3.88, 2.52, -3.4], null, [0.16, 0.14, 6.2]), ...darkMetal, castShadow: false });

    // Moving bridge spanning X at claw.z
    drawList.push({ mesh: 'box', model: makeMat([0, 2.40, claw.z], null, [7.95, 0.13, 0.24]), ...metalMat });
    drawList.push({ mesh: 'box', model: makeMat([-3.86, 2.44, claw.z], null, [0.28, 0.26, 0.42]), ...accentPink });
    drawList.push({ mesh: 'box', model: makeMat([3.86, 2.44, claw.z], null, [0.28, 0.26, 0.42]), ...accentPink });

    // Motorized Trolley at (claw.x, 2.34, claw.z)
    const statusColors = {
      IDLE: [0.18, 0.92, 1.0],
      DESCEND: [1.0, 0.68, 0.15],
      GRAB: [1.0, 0.28, 0.65],
      ASCEND: [0.95, 0.42, 1.0],
      RETURN: [0.28, 0.98, 0.56],
      RELEASE: [0.28, 0.98, 0.56],
    };
    const ledCol = statusColors[claw.state] || [0.18, 0.92, 1.0];

    drawList.push({ mesh: 'box', model: makeMat([claw.x, 2.32, claw.z], null, [0.74, 0.32, 0.58]), ...darkMetal });
    drawList.push({
      mesh: 'cylinder',
      model: makeMat([claw.x, 2.16, claw.z], null, [0.36, 0.14, 0.36]),
      color: ledCol,
      emissive: [ledCol[0] * 0.7, ledCol[1] * 0.7, ledCol[2] * 0.7],
      shininess: 80,
      spec: 0.6,
      rim: 0.1,
    });

    // Optional subtle vertical aim laser (when idle)
    if (showLaser && claw.state === 'IDLE') {
      const beamH = claw.hubY + 2.75;
      drawList.push({
        mesh: 'cylinder',
        model: makeMat([claw.x, claw.hubY - beamH * 0.5, claw.z], null, [0.035, beamH, 0.035]),
        color: [0.25, 0.95, 1.0],
        emissive: [0.18, 0.85, 1.0],
        alpha: 0.28,
        castShadow: false,
      });
    }

    // Cable + Claw assembly with gentle pendulum sway from anchor (claw.x, 2.15, claw.z)
    const anchorY = 2.15;
    const cableLen = Math.max(0.25, anchorY - claw.hubY);

    const pendRoot = Mat4.create();
    Mat4.translate(pendRoot, pendRoot, claw.x, anchorY, claw.z);
    Mat4.rotateZ(pendRoot, pendRoot, claw.swayZ);
    Mat4.rotateX(pendRoot, pendRoot, claw.swayX);

    // Steel cable
    drawList.push(childPart(pendRoot, 'cylinder', [0, -cableLen * 0.5, 0], null, [0.055, cableLen, 0.055], metalMat));

    // Claw hub at bottom of cable
    const hubMat = Mat4.create();
    Mat4.copy(hubMat, pendRoot);
    Mat4.translate(hubMat, hubMat, 0, -cableLen, 0);
    Mat4.rotateY(hubMat, hubMat, claw.spinAngle);

    drawList.push(childPart(hubMat, 'cylinder', [0, 0.06, 0], null, [0.34, 0.26, 0.34], metalMat));
    drawList.push(childPart(hubMat, 'sphere', [0, -0.07, 0], null, [0.30, 0.22, 0.30], accentPink));

    // 3 Articulated Prongs at 0, 120, 240 deg
    // claw.openAmount: 1.0 = wide open, 0.0 = tightly closed
    const upperTilt = 0.26 + claw.openAmount * 0.58; // radians outward
    const lowerBend = -0.68 - (1.0 - claw.openAmount) * 0.38; // radians inward hook

    for (let i = 0; i < 3; i++) {
      const yaw = (i * Math.PI * 2) / 3;
      const armBase = Mat4.create();
      Mat4.copy(armBase, hubMat);
      Mat4.rotateY(armBase, armBase, yaw);
      Mat4.translate(armBase, armBase, 0.12, -0.08, 0);
      Mat4.rotateZ(armBase, armBase, upperTilt);

      // Upper prong strut
      drawList.push(childPart(armBase, 'box', [0, -0.24, 0], null, [0.075, 0.48, 0.085], metalMat));
      // Elbow knuckle
      drawList.push(childPart(armBase, 'sphere', [0, -0.48, 0], null, [0.12, 0.12, 0.12], darkMetal));

      // Lower curved finger
      const finger = Mat4.create();
      Mat4.copy(finger, armBase);
      Mat4.translate(finger, finger, 0, -0.48, 0);
      Mat4.rotateZ(finger, finger, lowerBend);
      drawList.push(childPart(finger, 'box', [0, -0.22, 0], null, [0.068, 0.44, 0.075], metalMat));
      // Glowing rubberized grip tip
      drawList.push(childPart(finger, 'sphere', [-0.03, -0.44, 0], null, [0.10, 0.10, 0.10], gripTipMat));
    }
  }

  function appendParticlesDrawItems(drawList, particles) {
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const s = pt.size * Math.max(0.1, pt.life / pt.maxLife);
      drawList.push({
        mesh: 'sphere',
        model: makeMat([pt.x, pt.y, pt.z], null, [s, s, s]),
        color: pt.color,
        emissive: [pt.color[0] * 0.9, pt.color[1] * 0.9, pt.color[2] * 0.9],
        alpha: Math.min(1, (pt.life / pt.maxLife) * 1.4),
        castShadow: false,
      });
    }
  }

  NS.Models = {
    PLUSHIE_TYPES,
    registerAllMeshes,
    appendCabinetDrawItems,
    appendClawDrawItems,
    appendPlushieDrawItems,
    appendParticlesDrawItems,
  };
})(window);
