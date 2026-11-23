import * as THREE from 'three';

export const PLANET_RADIUS = 14.0;
export const SEA_LEVEL = 14.0;

export function createRng(seed = 20261120) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(ix, iy, iz) {
  let hash = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  hash = (hash ^ (hash >>> 13)) | 0;
  hash = Math.imul(hash, 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
}

function fade(value) {
  return value * value * value * (value * (value * 6 - 15) + 10);
}

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

export function smoothstep(edge0, edge1, value) {
  const clamped = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return clamped * clamped * (3 - 2 * clamped);
}

export function valueNoise3D(px, py, pz) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  const fx = fade(px - ix);
  const fy = fade(py - iy);
  const fz = fade(pz - iz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);

  const nxy0 = lerp(nx00, nx10, fy);
  const nxy1 = lerp(nx01, nx11, fy);

  return lerp(nxy0, nxy1, fz) * 2 - 1;
}

export function fbm3D(px, py, pz, octaves = 4) {
  let total = 0;
  let amplitude = 0.55;
  let frequency = 1.0;
  let norm = 0;
  for (let idx = 0; idx < octaves; idx++) {
    total += valueNoise3D(px * frequency, py * frequency, pz * frequency) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.04;
  }
  return total / norm;
}

const CONTINENT_SEEDS = [
  { dir: new THREE.Vector3(0.0, 0.22, 0.97).normalize(), radius: 0.72, strength: 0.78 },
  { dir: new THREE.Vector3(0.88, 0.34, -0.32).normalize(), radius: 0.66, strength: 0.74 },
  { dir: new THREE.Vector3(-0.84, 0.25, -0.48).normalize(), radius: 0.64, strength: 0.72 },
  { dir: new THREE.Vector3(0.18, -0.82, -0.54).normalize(), radius: 0.62, strength: 0.68 },
  { dir: new THREE.Vector3(-0.24, 0.88, -0.41).normalize(), radius: 0.52, strength: 0.66 },
  { dir: new THREE.Vector3(0.55, -0.48, 0.68).normalize(), radius: 0.42, strength: 0.58 },
  { dir: new THREE.Vector3(-0.62, -0.52, 0.58).normalize(), radius: 0.44, strength: 0.60 },
];

export function sampleTerrain(unitDir) {
  const nx = unitDir.x;
  const ny = unitDir.y;
  const nz = unitDir.z;

  let blob = -0.32;
  for (let idx = 0; idx < CONTINENT_SEEDS.length; idx++) {
    const seed = CONTINENT_SEEDS[idx];
    const dot = Math.max(-1, Math.min(1, nx * seed.dir.x + ny * seed.dir.y + nz * seed.dir.z));
    const angular = Math.acos(dot);
    const falloff = 1 - smoothstep(seed.radius * 0.35, seed.radius * 1.15, angular);
    blob = Math.max(blob, -0.32 + falloff * seed.strength);
  }

  const warp = fbm3D(nx * 2.1 + 4.2, ny * 2.1 - 1.7, nz * 2.1 + 2.5, 4);
  const fine = fbm3D(nx * 5.2 - 3.1, ny * 5.2 + 6.4, nz * 5.2 - 2.2, 3);
  const raw = blob + warp * 0.36 + fine * 0.11;

  let elevation;
  if (raw < 0) {
    elevation = raw * 1.05;
  } else {
    const plateau = smoothstep(0.0, 0.14, raw) * 0.34;
    const gentleHills = Math.pow(Math.max(0, raw - 0.1), 1.35) * 0.62;
    elevation = plateau + gentleHills;
  }

  const moisture = 0.5 + 0.5 * fbm3D(nx * 3.4 - 7.5, ny * 3.4 + 2.2, nz * 3.4 + 5.1, 3);
  const height = PLANET_RADIUS + elevation;
  const isWater = elevation < 0.025;
  const isBeach = !isWater && elevation < 0.16;
  const surfaceRadius = isWater ? SEA_LEVEL + 0.04 : height;

  return {
    raw,
    elevation,
    height,
    surfaceRadius,
    moisture,
    isWater,
    isBeach,
  };
}

const _right = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _temp = new THREE.Vector3();

export function orthonormalizeFrame(up, forward, rightOut) {
  up.normalize();
  const dot = forward.dot(up);
  forward.addScaledVector(up, -dot);
  if (forward.lengthSq() < 1e-8) {
    const fallback = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    forward.crossVectors(fallback, up);
  }
  forward.normalize();
  if (rightOut) {
    rightOut.crossVectors(forward, up).normalize();
  }
}

export function advanceOnSphere(up, forward, angleRadians) {
  _right.crossVectors(up, forward).normalize();
  _quat.setFromAxisAngle(_right, angleRadians);
  up.applyQuaternion(_quat);
  forward.applyQuaternion(_quat);
  orthonormalizeFrame(up, forward);
}

export function steerOnSphere(up, forward, yawRadians) {
  _quat.setFromAxisAngle(up, yawRadians);
  forward.applyQuaternion(_quat);
  orthonormalizeFrame(up, forward);
}

export function geodesicAngle(dirA, dirB) {
  return Math.acos(Math.max(-1, Math.min(1, dirA.dot(dirB))));
}

export function geodesicDistance(dirA, dirB, radius = PLANET_RADIUS) {
  return geodesicAngle(dirA, dirB) * radius;
}

export function tangentDirectionTo(fromDir, toDir, targetOut = new THREE.Vector3()) {
  targetOut.copy(toDir).addScaledVector(fromDir, -toDir.dot(fromDir));
  if (targetOut.lengthSq() < 1e-8) {
    const fallback = Math.abs(fromDir.y) < 0.9 ? _temp.set(0, 1, 0) : _temp.set(1, 0, 0);
    targetOut.crossVectors(fallback, fromDir);
  }
  return targetOut.normalize();
}

const _basisX = new THREE.Vector3();
const _basisY = new THREE.Vector3();
const _basisZ = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();

export function makeSphereMatrix(unitDir, forwardHint, radius, matrixOut = new THREE.Matrix4()) {
  _basisY.copy(unitDir).normalize();
  if (forwardHint && forwardHint.lengthSq() > 1e-6) {
    _basisZ.copy(forwardHint).addScaledVector(_basisY, -forwardHint.dot(_basisY));
  } else {
    const fallback = Math.abs(_basisY.y) < 0.9 ? _temp.set(0, 1, 0) : _temp.set(1, 0, 0);
    _basisZ.crossVectors(fallback, _basisY);
  }
  if (_basisZ.lengthSq() < 1e-8) {
    _basisZ.set(0, 0, 1).addScaledVector(_basisY, -_basisY.z);
  }
  _basisZ.normalize();
  _basisX.crossVectors(_basisY, _basisZ).normalize();
  _basisMat.makeBasis(_basisX, _basisY, _basisZ);
  _basisMat.setPosition(_basisY.x * radius, _basisY.y * radius, _basisY.z * radius);
  return matrixOut.copy(_basisMat);
}

export function orientObjectOnSphere(object3d, unitDir, forwardHint, radius) {
  makeSphereMatrix(unitDir, forwardHint, radius, _basisMat);
  object3d.position.setFromMatrixPosition(_basisMat);
  object3d.quaternion.setFromRotationMatrix(_basisMat);
}
