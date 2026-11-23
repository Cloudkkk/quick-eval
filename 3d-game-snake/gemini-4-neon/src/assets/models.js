import * as THREE from 'three';
import {
  PLANET_RADIUS,
  SEA_LEVEL,
  createRng,
  sampleTerrain,
  orientObjectOnSphere,
  geodesicAngle,
} from '../math/sphere.js';
import {
  createPlanetMaterial,
  createOceanMaterial,
  createSkyDomeMaterial,
  createAtmosphereHaloMaterial,
  createWindStreakMaterial,
} from './shaders.js';
import { SNAKE_SKINS } from './textures.js';

export function buildPlanetWorld(sharedUniforms, comic) {
  const group = new THREE.Group();

  const terrainGeo = new THREE.IcosahedronGeometry(1, 56);
  const posAttr = terrainGeo.attributes.position;
  const vertCount = posAttr.count;
  const colors = new Float32Array(vertCount * 3);
  const elevations = new Float32Array(vertCount);
  const moistures = new Float32Array(vertCount);

  const dir = new THREE.Vector3();
  const color = new THREE.Color();
  const colDeepSea = new THREE.Color('#143f7d');
  const colShallowSand = new THREE.Color('#77cfc8');
  const colBeach = new THREE.Color('#f6db88');
  const colBeachWarm = new THREE.Color('#ecc26d');
  const colGrassFresh = new THREE.Color('#63d445');
  const colGrassLush = new THREE.Color('#3bb848');
  const colGrassSun = new THREE.Color('#9be54a');
  const colHighland = new THREE.Color('#47a84f');

  for (let idx = 0; idx < vertCount; idx++) {
    dir.fromBufferAttribute(posAttr, idx).normalize();
    const sample = sampleTerrain(dir);
    posAttr.setXYZ(idx, dir.x * sample.height, dir.y * sample.height, dir.z * sample.height);
    elevations[idx] = sample.elevation;
    moistures[idx] = sample.moisture;

    if (sample.elevation < -0.14) {
      color.copy(colDeepSea);
    } else if (sample.elevation < 0.015) {
      const t = THREE.MathUtils.clamp((sample.elevation + 0.14) / 0.155, 0, 1);
      color.copy(colDeepSea).lerp(colShallowSand, t);
    } else if (sample.elevation < 0.145) {
      const t = THREE.MathUtils.clamp((sample.elevation - 0.015) / 0.13, 0, 1);
      color.copy(colBeach).lerp(colBeachWarm, t * 0.45);
    } else if (sample.elevation < 0.24) {
      const t = THREE.MathUtils.clamp((sample.elevation - 0.145) / 0.095, 0, 1);
      color.copy(colBeachWarm).lerp(colGrassFresh, t);
    } else {
      const moistMix = THREE.MathUtils.clamp(sample.moisture, 0, 1);
      color.copy(colGrassFresh).lerp(colGrassSun, moistMix * 0.65);
      if (sample.elevation > 0.56) {
        const hiT = THREE.MathUtils.clamp((sample.elevation - 0.56) / 0.35, 0, 1);
        color.lerp(colHighland, hiT * 0.5);
      } else {
        color.lerp(colGrassLush, (1 - moistMix) * 0.35);
      }
    }

    colors[idx * 3] = color.r;
    colors[idx * 3 + 1] = color.g;
    colors[idx * 3 + 2] = color.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aElevation', new THREE.BufferAttribute(elevations, 1));
  terrainGeo.setAttribute('aMoisture', new THREE.BufferAttribute(moistures, 1));
  terrainGeo.computeVertexNormals();

  const terrainMat = createPlanetMaterial(sharedUniforms);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const oceanGeo = new THREE.IcosahedronGeometry(SEA_LEVEL, 48);
  const oPos = oceanGeo.attributes.position;
  const oceanTerrainElev = new Float32Array(oPos.count);
  for (let idx = 0; idx < oPos.count; idx++) {
    dir.fromBufferAttribute(oPos, idx).normalize();
    oceanTerrainElev[idx] = sampleTerrain(dir).elevation;
  }
  oceanGeo.setAttribute('aTerrainElev', new THREE.BufferAttribute(oceanTerrainElev, 1));
  const oceanMat = createOceanMaterial(sharedUniforms);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  group.add(oceanMesh);

  const haloGeo = new THREE.SphereGeometry(PLANET_RADIUS * 1.22, 48, 32);
  const haloMat = createAtmosphereHaloMaterial(sharedUniforms);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  group.add(haloMesh);

  const skyGeo = new THREE.SphereGeometry(128, 36, 24);
  const skyMat = createSkyDomeMaterial(sharedUniforms);
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  const windGroup = new THREE.Group();
  const windRibbons = [];
  const rng = createRng(918273);
  for (let idx = 0; idx < 18; idx++) {
    const arcLen = 0.55 + rng() * 0.7;
    const orbitRad = PLANET_RADIUS + 3.2 + rng() * 6.8;
    const curvePts = [];
    const segs = 16;
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * arcLen;
      curvePts.push(new THREE.Vector3(Math.cos(ang) * orbitRad, Math.sin(ang * 2.0) * 0.25, Math.sin(ang) * orbitRad));
    }
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const ribbonGeo = new THREE.TubeGeometry(curve, 22, 0.042 + rng() * 0.036, 5, false);
    const baseOpacity = 0.26 + rng() * 0.22;
    const ribbonMat = createWindStreakMaterial(baseOpacity);
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    const pivot = new THREE.Group();
    pivot.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
    pivot.add(ribbon);
    windGroup.add(pivot);
    windRibbons.push({
      pivot,
      mat: ribbonMat,
      baseOpacity,
      speed: 0.22 + rng() * 0.35,
    });
  }
  group.add(windGroup);

  return {
    group,
    terrainMesh,
    oceanMesh,
    skyMesh,
    windRibbons,
  };
}

function createMountainCluster(comic, rng) {
  const root = new THREE.Group();
  const rockPalettes = [0x8b7e99, 0x9c8b7e, 0x7b7594, 0xa18e80];
  const snowMat = comic.createToonMaterial({ color: 0xfbfbff });

  const peakCount = 5;
  for (let idx = 0; idx < peakCount; idx++) {
    const isCenter = idx === 0;
    const height = isCenter ? 2.45 : 1.3 + rng() * 0.9;
    const radius = isCenter ? 0.95 : 0.56 + rng() * 0.32;
    const rockMat = comic.createToonMaterial({
      color: rockPalettes[idx % rockPalettes.length],
    });
    const peakGeo = new THREE.ConeGeometry(radius, height, 6).toNonIndexed();
    peakGeo.computeVertexNormals();
    const peak = new THREE.Mesh(peakGeo, rockMat);
    const angle = (idx / (peakCount - 1)) * Math.PI * 2 + rng() * 0.4;
    const dist = isCenter ? 0 : 0.62 + rng() * 0.32;
    peak.position.set(Math.cos(angle) * dist, height * 0.45, Math.sin(angle) * dist);
    peak.rotation.y = rng() * Math.PI;
    comic.addInkOutline(peak, 1.06);
    root.add(peak);

    const capH = height * 0.36;
    const capR = radius * 0.37;
    const capGeo = new THREE.ConeGeometry(capR, capH, 6);
    const cap = new THREE.Mesh(capGeo, snowMat);
    cap.position.y = height * 0.5 - capH * 0.48;
    peak.add(cap);
  }

  const ringGeo = new THREE.TorusGeometry(1.48, 0.08, 6, 20);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = comic.createToonMaterial({ color: 0xffe066 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.06;
  comic.addInkOutline(ring, 1.08);
  root.add(ring);

  return root;
}

function createLighthouse(comic, textures) {
  const root = new THREE.Group();

  const baseGeo = new THREE.CylinderGeometry(0.95, 1.2, 0.38, 10).toNonIndexed();
  baseGeo.computeVertexNormals();
  const baseMat = comic.createToonMaterial({ color: 0x8b8589 });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.14;
  comic.addInkOutline(base, 1.07);
  root.add(base);

  const towerGeo = new THREE.CylinderGeometry(0.42, 0.68, 2.35, 14);
  const towerMat = comic.createToonMaterial({ map: textures.lighthouse });
  const tower = new THREE.Mesh(towerGeo, towerMat);
  tower.position.y = 1.45;
  comic.addInkOutline(tower, 1.06);
  root.add(tower);

  const balconyGeo = new THREE.CylinderGeometry(0.56, 0.52, 0.14, 14);
  const darkMat = comic.createToonMaterial({ color: 0x26293b });
  const balcony = new THREE.Mesh(balconyGeo, darkMat);
  balcony.position.y = 2.66;
  comic.addInkOutline(balcony, 1.07);
  root.add(balcony);

  const lanternGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.42, 12);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff3a1 });
  const lantern = new THREE.Mesh(lanternGeo, lanternMat);
  lantern.position.y = 2.94;
  root.add(lantern);

  const domeGeo = new THREE.ConeGeometry(0.46, 0.46, 12);
  const roofMat = comic.createToonMaterial({ color: 0xef4444 });
  const dome = new THREE.Mesh(domeGeo, roofMat);
  dome.position.y = 3.36;
  comic.addInkOutline(dome, 1.08);
  root.add(dome);

  const beamPivot = new THREE.Group();
  beamPivot.position.y = 2.95;
  const beamGeo = new THREE.ConeGeometry(1.15, 5.2, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, 2.6);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff59d,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beamPivot.add(beam);
  root.add(beamPivot);

  const ringGeo = new THREE.TorusGeometry(1.38, 0.08, 6, 20);
  ringGeo.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, comic.createToonMaterial({ color: 0xffe066 }));
  ring.position.y = 0.06;
  comic.addInkOutline(ring, 1.08);
  root.add(ring);

  return { root, beamPivot, beamMat };
}

function createWindmill(comic, textures) {
  const root = new THREE.Group();

  const bodyGeo = new THREE.CylinderGeometry(0.46, 0.85, 2.1, 10);
  const bodyMat = comic.createToonMaterial({ color: 0xfff4d9 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.02;
  comic.addInkOutline(body, 1.07);
  root.add(body);

  const roofGeo = new THREE.ConeGeometry(0.66, 0.65, 10);
  const roofMat = comic.createToonMaterial({ color: 0xe65345 });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 2.36;
  comic.addInkOutline(roof, 1.08);
  root.add(roof);

  const doorGeo = new THREE.BoxGeometry(0.32, 0.56, 0.14);
  const woodMat = comic.createToonMaterial({ color: 0x8b5a2b });
  const door = new THREE.Mesh(doorGeo, woodMat);
  door.position.set(0, 0.3, 0.78);
  comic.addInkOutline(door, 1.08);
  root.add(door);

  const rotor = new THREE.Group();
  rotor.position.set(0, 1.92, 0.54);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), woodMat);
  comic.addInkOutline(hub, 1.12);
  rotor.add(hub);

  const sailMat = comic.createToonMaterial({ map: textures.windmillSail, side: THREE.DoubleSide });
  for (let idx = 0; idx < 4; idx++) {
    const armGroup = new THREE.Group();
    armGroup.rotation.z = (idx * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 0.06), woodMat);
    spar.position.y = 0.68;
    armGroup.add(spar);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.08), sailMat);
    sail.position.set(0.22, 0.76, 0.02);
    armGroup.add(sail);
    rotor.add(armGroup);
  }
  root.add(rotor);

  const ringGeo = new THREE.TorusGeometry(1.36, 0.08, 6, 20);
  ringGeo.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, comic.createToonMaterial({ color: 0xffe066 }));
  ring.position.y = 0.06;
  comic.addInkOutline(ring, 1.08);
  root.add(ring);

  return { root, rotor };
}

function createObservatory(comic) {
  const root = new THREE.Group();
  const wallMat = comic.createToonMaterial({ color: 0xf4f7ff });
  const trimMat = comic.createToonMaterial({ color: 0x3b82f6 });
  const brassMat = comic.createToonMaterial({ color: 0xfacc15 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.9, 14), wallMat);
  base.position.y = 0.44;
  comic.addInkOutline(base, 1.06);
  root.add(base);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.16, 14), trimMat);
  band.position.y = 0.88;
  comic.addInkOutline(band, 1.06);
  root.add(band);

  const turret = new THREE.Group();
  turret.position.y = 0.92;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    wallMat
  );
  comic.addInkOutline(dome, 1.06);
  turret.add(dome);

  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.95, 10), brassMat);
  scope.rotation.x = Math.PI * 0.34;
  scope.position.set(0, 0.55, 0.65);
  comic.addInkOutline(scope, 1.1);
  turret.add(scope);
  root.add(turret);

  const ringGeo = new THREE.TorusGeometry(1.38, 0.08, 6, 20);
  ringGeo.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, comic.createToonMaterial({ color: 0xffe066 }));
  ring.position.y = 0.06;
  comic.addInkOutline(ring, 1.08);
  root.add(ring);

  return { root, turret };
}

function createCottage(comic, textures, roofColorHex) {
  const root = new THREE.Group();
  const wallMat = comic.createToonMaterial({
    map: textures.cottage.map,
    emissive: new THREE.Color('#ffbd38'),
    emissiveMap: textures.cottage.emissiveMap,
    emissiveIntensity: 0.08,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 0.62), wallMat);
  body.position.y = 0.27;
  comic.addInkOutline(body, 1.08);
  root.add(body);

  const roofMat = comic.createToonMaterial({ color: roofColorHex });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.42, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.72;
  comic.addInkOutline(roof, 1.08);
  root.add(roof);

  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.28, 0.14),
    comic.createToonMaterial({ color: 0x9ca3af })
  );
  chimney.position.set(0.18, 0.76, -0.1);
  comic.addInkOutline(chimney, 1.12);
  root.add(chimney);

  return { root, wallMat };
}

function createPineTree(comic, scale = 1) {
  const root = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, 0.34, 6),
    comic.createToonMaterial({ color: 0x7c4a2d })
  );
  trunk.position.y = 0.16;
  comic.addInkOutline(trunk, 1.14);
  root.add(trunk);

  const foliageMat = comic.createToonMaterial({ color: 0x269b4e });
  const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 7), foliageMat);
  tier1.position.y = 0.52;
  comic.addInkOutline(tier1, 1.09);
  root.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 7), foliageMat);
  tier2.position.y = 0.82;
  comic.addInkOutline(tier2, 1.1);
  root.add(tier2);

  root.scale.setScalar(scale);
  return root;
}

function createOakTree(comic, scale = 1, blossom = false) {
  const root = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.1, 0.42, 6),
    comic.createToonMaterial({ color: 0x8a5636 })
  );
  trunk.position.y = 0.2;
  comic.addInkOutline(trunk, 1.14);
  root.add(trunk);

  const leafMat = comic.createToonMaterial({ color: blossom ? 0xff9ec7 : 0x52c445 });
  const offsets = [
    [0, 0.56, 0, 0.28],
    [0.16, 0.48, 0.1, 0.2],
    [-0.16, 0.48, -0.08, 0.21],
  ];
  for (const [ox, oy, oz, rad] of offsets) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), leafMat);
    puff.position.set(ox, oy, oz);
    comic.addInkOutline(puff, 1.1);
    root.add(puff);
  }
  root.scale.setScalar(scale);
  return root;
}

function createPalmTree(comic, scale = 1) {
  const root = new THREE.Group();
  const trunkMat = comic.createToonMaterial({ color: 0xb67d46 });
  const frondMat = comic.createToonMaterial({ color: 0x45bf4a, side: THREE.DoubleSide });

  let prevY = 0;
  for (let seg = 0; seg < 4; seg++) {
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.055 - seg * 0.006, 0.07 - seg * 0.006, 0.22, 6), trunkMat);
    piece.position.set(seg * 0.04, prevY + 0.1, 0);
    piece.rotation.z = -0.14 * seg;
    comic.addInkOutline(piece, 1.14);
    root.add(piece);
    prevY += 0.19;
  }

  const crown = new THREE.Group();
  crown.position.set(0.14, prevY + 0.02, 0);
  for (let idx = 0; idx < 5; idx++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 4), frondMat);
    frond.rotation.y = (idx / 5) * Math.PI * 2;
    frond.rotation.z = 1.15;
    frond.position.set(Math.cos((idx / 5) * Math.PI * 2) * 0.22, 0, Math.sin((idx / 5) * Math.PI * 2) * 0.22);
    comic.addInkOutline(frond, 1.1);
    crown.add(frond);
  }
  root.add(crown);
  root.scale.setScalar(scale);
  return root;
}

function createSheep(comic) {
  const root = new THREE.Group();
  const woolMat = comic.createToonMaterial({ color: 0xfffdf6 });
  const faceMat = comic.createToonMaterial({ color: 0x2b2d3c });

  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), woolMat);
  body.scale.set(1, 0.9, 1.25);
  body.position.y = 0.22;
  comic.addInkOutline(body, 1.12);
  root.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), faceMat);
  head.position.set(0, 0.27, 0.22);
  root.add(head);

  const legGeo = new THREE.CylinderGeometry(0.028, 0.024, 0.16, 5);
  const legPositions = [[-0.08, 0.08, 0.1], [0.08, 0.08, 0.1], [-0.08, 0.08, -0.1], [0.08, 0.08, -0.1]];
  for (const [lx, ly, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, faceMat);
    leg.position.set(lx, ly, lz);
    root.add(leg);
  }

  return root;
}

function createSailboat(comic, sailColorHex) {
  const root = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.14, 0.62),
    comic.createToonMaterial({ color: 0xf4f1de })
  );
  hull.position.y = 0.08;
  comic.addInkOutline(hull, 1.1);
  root.add(hull);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.64, 5),
    comic.createToonMaterial({ color: 0x7c4a2d })
  );
  mast.position.y = 0.4;
  root.add(mast);

  const sail = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.52, 3),
    comic.createToonMaterial({ color: sailColorHex })
  );
  sail.position.set(0, 0.44, 0.06);
  sail.scale.set(0.25, 1, 1);
  comic.addInkOutline(sail, 1.1);
  root.add(sail);
  return root;
}

function createHotAirBalloon(comic, balloonTex) {
  const root = new THREE.Group();
  const envGeo = new THREE.SphereGeometry(0.68, 16, 14);
  envGeo.scale(1, 1.18, 1);
  const envMat = comic.createToonMaterial({ map: balloonTex });
  const envelope = new THREE.Mesh(envGeo, envMat);
  envelope.position.y = 0.95;
  comic.addInkOutline(envelope, 1.06);
  root.add(envelope);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.16, 0.24, 10),
    comic.createToonMaterial({ color: 0xfff4d6 })
  );
  neck.position.y = 0.18;
  comic.addInkOutline(neck, 1.1);
  root.add(neck);

  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.24, 0.28),
    comic.createToonMaterial({ color: 0xb07542 })
  );
  basket.position.y = -0.26;
  comic.addInkOutline(basket, 1.12);
  root.add(basket);

  const burner = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  burner.position.y = 0.0;
  root.add(burner);

  return root;
}

function createTinyBiplane(comic) {
  const root = new THREE.Group();
  const redMat = comic.createToonMaterial({ color: 0xff595e });
  const creamMat = comic.createToonMaterial({ color: 0xfffdf4 });
  const darkMat = comic.createToonMaterial({ color: 0x22223b });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.85, 8), redMat);
  fuselage.rotation.x = Math.PI / 2;
  comic.addInkOutline(fuselage, 1.12);
  root.add(fuselage);

  const wingTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.24), creamMat);
  wingTop.position.set(0, 0.14, 0.08);
  comic.addInkOutline(wingTop, 1.1);
  root.add(wingTop);

  const wingBot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.22), creamMat);
  wingBot.position.set(0, -0.06, 0.08);
  comic.addInkOutline(wingBot, 1.1);
  root.add(wingBot);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.2), redMat);
  tailFin.position.set(0, 0.12, -0.36);
  comic.addInkOutline(tailFin, 1.12);
  root.add(tailFin);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.14), creamMat);
  tailWing.position.set(0, 0.04, -0.38);
  comic.addInkOutline(tailWing, 1.12);
  root.add(tailWing);

  const propeller = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.03), darkMat);
  propeller.position.set(0, 0, 0.46);
  root.add(propeller);

  return { root, propeller };
}

function createComicCloud(comic, rng) {
  const root = new THREE.Group();
  const cloudMat = comic.createToonMaterial({ color: 0xffffff });
  const puffs = [
    [0, 0, 0, 0.45],
    [0.36, -0.06, 0.08, 0.34],
    [-0.35, -0.05, -0.05, 0.36],
    [0.14, 0.12, -0.18, 0.3],
  ];
  for (const [px, py, pz, rad] of puffs) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad * (0.9 + rng() * 0.22), 1), cloudMat);
    puff.position.set(px, py, pz);
    comic.addInkOutline(puff, 1.08);
    root.add(puff);
  }
  return root;
}

function findTerrainSpot(rng, predicate, existingDirs, minAngle, maxAttempts = 400) {
  const dir = new THREE.Vector3();
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    dir.set(s * Math.cos(theta), u, s * Math.sin(theta)).normalize();
    const sample = sampleTerrain(dir);
    if (!predicate(sample, dir)) continue;

    let tooClose = false;
    for (let idx = 0; idx < existingDirs.length; idx++) {
      if (geodesicAngle(dir, existingDirs[idx]) < minAngle) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      return { dir: dir.clone(), sample };
    }
  }
  return null;
}

export function populatePlanetDiorama(comic, textures) {
  const rng = createRng(4042026);
  const group = new THREE.Group();
  const spawnSafeDir = new THREE.Vector3(0, 0.22, 0.97).normalize();

  const obstacles = [];
  const obstacleDirs = [spawnSafeDir];
  const interactiveProps = [];
  const cottageMaterials = [];
  const animated = {
    windmillRotors: [],
    lighthouseBeams: [],
    observatoryTurrets: [],
    balloons: [],
    clouds: [],
    boats: [],
    biplane: null,
    moon: null,
  };

  const landmarkSpecs = [
    { type: 'mountain', label: 'Alpine Peaks' },
    { type: 'mountain', label: 'Twin Spires' },
    { type: 'lighthouse', label: 'Starlight Point' },
    { type: 'windmill', label: 'Breeze Mill' },
    { type: 'observatory', label: 'Sky Observatory' },
  ];

  for (const spec of landmarkSpecs) {
    const spot = findTerrainSpot(
      rng,
      (sample, dir) => {
        if (geodesicAngle(dir, spawnSafeDir) < 0.62) return false;
        if (spec.type === 'lighthouse') {
          return !sample.isWater && sample.elevation > 0.08 && sample.elevation < 0.36;
        }
        return !sample.isWater && sample.elevation > 0.28;
      },
      obstacleDirs,
      0.72
    );
    if (!spot) continue;
    obstacleDirs.push(spot.dir);

    let meshRoot;
    if (spec.type === 'mountain') {
      meshRoot = createMountainCluster(comic, rng);
    } else if (spec.type === 'lighthouse') {
      const lh = createLighthouse(comic, textures);
      meshRoot = lh.root;
      animated.lighthouseBeams.push(lh);
    } else if (spec.type === 'windmill') {
      const wm = createWindmill(comic, textures);
      meshRoot = wm.root;
      animated.windmillRotors.push(wm.rotor);
    } else {
      const obs = createObservatory(comic);
      meshRoot = obs.root;
      animated.observatoryTurrets.push(obs.turret);
    }

    const forwardHint = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    orientObjectOnSphere(meshRoot, spot.dir, forwardHint, spot.sample.height - 0.05);
    group.add(meshRoot);

    obstacles.push({
      dir: spot.dir,
      radius: 1.48,
      type: spec.type,
      label: spec.label,
      mesh: meshRoot,
    });
  }

  const propDirs = [...obstacleDirs];
  const roofColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0xec4899, 0x8b5cf6];
  for (let idx = 0; idx < 9; idx++) {
    const spot = findTerrainSpot(
      rng,
      (sample, dir) => !sample.isWater && sample.elevation > 0.22 && geodesicAngle(dir, spawnSafeDir) > 0.34,
      propDirs,
      0.24
    );
    if (!spot) continue;
    propDirs.push(spot.dir);
    const cottage = createCottage(comic, textures, roofColors[idx % roofColors.length]);
    cottageMaterials.push(cottage.wallMat);
    const fwd = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    orientObjectOnSphere(cottage.root, spot.dir, fwd, spot.sample.height - 0.03);
    group.add(cottage.root);
    interactiveProps.push({
      dir: spot.dir,
      mesh: cottage.root,
      baseScale: 1,
      bounce: 0,
      cooldown: 0,
      kind: 'cottage',
      word: 'HOME!',
    });
  }

  for (let idx = 0; idx < 14; idx++) {
    const spot = findTerrainSpot(
      rng,
      (sample, dir) => !sample.isWater && sample.elevation > 0.2 && geodesicAngle(dir, spawnSafeDir) > 0.25,
      propDirs,
      0.16
    );
    if (!spot) continue;
    propDirs.push(spot.dir);
    const sheep = createSheep(comic);
    const fwd = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    orientObjectOnSphere(sheep, spot.dir, fwd, spot.sample.height - 0.02);
    group.add(sheep);
    interactiveProps.push({
      dir: spot.dir,
      mesh: sheep,
      baseScale: 1,
      bounce: 0,
      cooldown: 0,
      kind: 'sheep',
      word: 'BAA!',
    });
  }

  for (let idx = 0; idx < 64; idx++) {
    const spot = findTerrainSpot(
      rng,
      (sample, dir) => {
        if (sample.isWater) return false;
        if (geodesicAngle(dir, spawnSafeDir) < 0.22) return false;
        for (let o = 0; o < obstacles.length; o++) {
          if (geodesicAngle(dir, obstacles[o].dir) < 0.22) return false;
        }
        return true;
      },
      propDirs,
      0.11
    );
    if (!spot) continue;
    propDirs.push(spot.dir);

    let tree;
    const scale = 0.78 + rng() * 0.48;
    if (spot.sample.isBeach) {
      tree = createPalmTree(comic, scale);
    } else if (rng() < 0.45) {
      tree = createPineTree(comic, scale);
    } else {
      tree = createOakTree(comic, scale, rng() < 0.16);
    }
    const fwd = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    orientObjectOnSphere(tree, spot.dir, fwd, spot.sample.height - 0.03);
    group.add(tree);
    interactiveProps.push({
      dir: spot.dir,
      mesh: tree,
      baseScale: scale,
      bounce: 0,
      cooldown: 0,
      kind: 'tree',
      word: null,
    });
  }

  const sailColors = [0xff595e, 0xffca3a, 0x38bdf8, 0x8ac926, 0xff70a6];
  const flowerColors = [0xffe14d, 0xff70a6, 0xffffff, 0x70d6ff];
  for (let idx = 0; idx < 42; idx++) {
    const spot = findTerrainSpot(
      rng,
      (sample) => !sample.isWater && !sample.isBeach && sample.elevation > 0.2,
      obstacleDirs,
      0.16,
      80
    );
    if (!spot) continue;
    const tuft = new THREE.Group();
    const col = flowerColors[idx % flowerColors.length];
    const petalMat = new THREE.MeshBasicMaterial({ color: col });
    for (let fl = 0; fl < 3; fl++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), petalMat);
      dot.position.set((fl - 1) * 0.09, 0.06 + (fl % 2) * 0.02, (fl % 2 ? 0.07 : -0.05));
      tuft.add(dot);
    }
    orientObjectOnSphere(tuft, spot.dir, null, spot.sample.height);
    group.add(tuft);
  }
  for (let idx = 0; idx < 7; idx++) {
    const spot = findTerrainSpot(
      rng,
      (sample) => sample.isWater && sample.elevation < -0.14,
      propDirs,
      0.26
    );
    if (!spot) continue;
    propDirs.push(spot.dir);
    const boat = createSailboat(comic, sailColors[idx % sailColors.length]);
    const fwd = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    orientObjectOnSphere(boat, spot.dir, fwd, SEA_LEVEL + 0.02);
    group.add(boat);
    animated.boats.push({
      mesh: boat,
      dir: spot.dir,
      phase: rng() * Math.PI * 2,
    });
  }

  for (let idx = 0; idx < 4; idx++) {
    const balloon = createHotAirBalloon(comic, textures.balloons[idx % textures.balloons.length]);
    const pivot = new THREE.Group();
    const altitude = PLANET_RADIUS + 3.2 + (idx % 2) * 1.1;
    balloon.position.set(0, altitude, 0);
    pivot.rotation.set(0.5 + idx * 1.35, idx * 1.6, 0.35 * (idx % 2 ? 1 : -1));
    pivot.add(balloon);
    group.add(pivot);
    animated.balloons.push({
      pivot,
      mesh: balloon,
      altitude,
      speed: 0.08 + idx * 0.022,
      phase: idx * 1.7,
    });
  }

  const biplane = createTinyBiplane(comic);
  const biplanePivot = new THREE.Group();
  biplane.root.position.set(0, PLANET_RADIUS + 2.9, 0);
  biplane.root.rotation.y = Math.PI / 2;
  biplanePivot.add(biplane.root);
  biplanePivot.rotation.set(0.55, 0.2, 0.25);
  group.add(biplanePivot);
  animated.biplane = {
    pivot: biplanePivot,
    mesh: biplane.root,
    propeller: biplane.propeller,
  };

  const moonPivot = new THREE.Group();
  const moonGeo = new THREE.SphereGeometry(1.55, 22, 18);
  moonGeo.rotateY(-Math.PI / 2);
  const moonMesh = new THREE.Mesh(
    moonGeo,
    comic.createToonMaterial({
      map: textures.moonFace,
      emissive: new THREE.Color('#fff2b2'),
      emissiveIntensity: 0.22,
    })
  );
  comic.addInkOutline(moonMesh, 1.06);
  moonMesh.position.set(PLANET_RADIUS + 9.2, 4.2, 0);
  moonPivot.add(moonMesh);
  group.add(moonPivot);
  animated.moon = { pivot: moonPivot, mesh: moonMesh };

  for (let idx = 0; idx < 15; idx++) {
    const cloud = createComicCloud(comic, rng);
    const pivot = new THREE.Group();
    const altitude = PLANET_RADIUS + 2.3 + rng() * 2.1;
    cloud.position.set(0, altitude, 0);
    cloud.scale.setScalar(0.75 + rng() * 0.55);
    pivot.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
    pivot.add(cloud);
    group.add(pivot);
    animated.clouds.push({
      pivot,
      speed: 0.035 + rng() * 0.045,
    });
  }

  return {
    group,
    obstacles,
    interactiveProps,
    cottageMaterials,
    animated,
  };
}

export function createSnakeVisuals(skinId, comic, textures) {
  const skin = SNAKE_SKINS.find((item) => item.id === skinId) || SNAKE_SKINS[0];
  const skinTex = textures.snakeSkins[skin.id];
  const bodyMat = comic.createToonMaterial({
    map: skinTex,
    emissive: new THREE.Color(skin.accent),
    emissiveIntensity: 0.04,
  });
  const accentMat = comic.createToonMaterial({ color: skin.accent });
  const bellyMat = comic.createToonMaterial({ color: skin.belly });
  const darkMat = comic.createToonMaterial({ color: 0x18181b });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff7aa2, transparent: true, opacity: 0.72 });

  const headGroup = new THREE.Group();

  const craniumGeo = new THREE.SphereGeometry(0.46, 18, 14);
  craniumGeo.scale(1.06, 0.84, 1.24);
  const cranium = new THREE.Mesh(craniumGeo, bodyMat);
  cranium.position.set(0, 0.36, 0.06);
  comic.addInkOutline(cranium, 1.07);
  headGroup.add(cranium);

  const snoutGeo = new THREE.SphereGeometry(0.35, 14, 12);
  snoutGeo.scale(1.04, 0.72, 1.18);
  const snout = new THREE.Mesh(snoutGeo, bodyMat);
  snout.position.set(0, 0.3, 0.42);
  comic.addInkOutline(snout, 1.08);
  headGroup.add(snout);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), bellyMat);
  chin.scale.set(1.0, 0.48, 1.22);
  chin.position.set(0, 0.16, 0.28);
  headGroup.add(chin);

  const eyes = [];
  for (const side of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.27, 0.56, 0.32);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), whiteMat);
    comic.addInkOutline(sclera, 1.12);
    eyePivot.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), darkMat);
    pupil.position.set(0, 0.01, 0.115);
    eyePivot.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), whiteMat);
    glint.position.set(0.03, 0.05, 0.175);
    eyePivot.add(glint);

    headGroup.add(eyePivot);
    eyes.push(eyePivot);

    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.095, 10), blushMat);
    cheek.position.set(side * 0.36, 0.29, 0.42);
    cheek.rotation.y = side * 0.65;
    headGroup.add(cheek);

    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), darkMat);
    nostril.position.set(side * 0.13, 0.37, 0.74);
    headGroup.add(nostril);
  }

  const tongueGroup = new THREE.Group();
  tongueGroup.position.set(0, 0.23, 0.75);
  const tongueMat = new THREE.MeshBasicMaterial({ color: skin.tongue });
  const tongueStem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.28), tongueMat);
  tongueStem.position.z = 0.12;
  tongueGroup.add(tongueStem);
  for (const side of [-1, 1]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 0.16), tongueMat);
    fork.position.set(side * 0.055, 0, 0.29);
    fork.rotation.y = side * 0.42;
    tongueGroup.add(fork);
  }
  headGroup.add(tongueGroup);

  if (skin.id === 'emerald') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), accentMat);
      horn.position.set(side * 0.22, 0.72, -0.1);
      horn.rotation.z = -side * 0.38;
      horn.rotation.x = -0.35;
      comic.addInkOutline(horn, 1.14);
      headGroup.add(horn);
    }
    const sproutStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 6), accentMat);
    sproutStem.position.set(0, 0.76, -0.02);
    headGroup.add(sproutStem);
  } else if (skin.id === 'aviator') {
    const brassMat = comic.createToonMaterial({ color: 0xfacc15 });
    const lensMat = comic.createToonMaterial({ color: 0x38bdf8 });
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 18), darkMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.62, 0.04);
    headGroup.add(strap);
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.042, 8, 14), brassMat);
      rim.position.set(side * 0.21, 0.72, 0.25);
      rim.rotation.x = -0.32;
      comic.addInkOutline(rim, 1.12);
      headGroup.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), lensMat);
      lens.position.set(side * 0.21, 0.72, 0.27);
      lens.rotation.x = -0.32;
      headGroup.add(lens);
    }
  } else {
    const goldMat = comic.createToonMaterial({ color: 0xffd43b });
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 5), goldMat);
    crown.position.set(0, 0.78, 0.02);
    comic.addInkOutline(crown, 1.14);
    headGroup.add(crown);
    for (const side of [-1, 1]) {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.42, 6), goldMat);
      whisker.position.set(side * 0.34, 0.26, 0.56);
      whisker.rotation.z = side * 1.25;
      whisker.rotation.y = side * 0.35;
      headGroup.add(whisker);
    }
  }

  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.3);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
  });
  const headShadow = new THREE.Mesh(shadowGeo, shadowMat);
  headShadow.position.y = 0.04;
  headGroup.add(headShadow);

  const maxSegments = 110;
  const segGeo = new THREE.SphereGeometry(0.36, 14, 12);
  segGeo.scale(1.0, 0.84, 1.16);
  const ridgeGeo = new THREE.ConeGeometry(0.095, 0.22, 4);

  const segments = [];
  for (let idx = 0; idx < maxSegments; idx++) {
    const segGroup = new THREE.Group();
    const mesh = new THREE.Mesh(segGeo, bodyMat);
    mesh.position.y = 0.3;
    comic.addInkOutline(mesh, 1.075);
    segGroup.add(mesh);

    if (idx % 2 === 0) {
      const ridge = new THREE.Mesh(ridgeGeo, accentMat);
      ridge.position.set(0, 0.62, 0);
      ridge.rotation.x = -0.25;
      comic.addInkOutline(ridge, 1.12);
      segGroup.add(ridge);
    }

    const segShadow = new THREE.Mesh(shadowGeo, shadowMat);
    segShadow.scale.setScalar(0.84);
    segShadow.position.y = 0.03;
    segGroup.add(segShadow);

    segGroup.visible = false;
    segments.push({ group: segGroup, mesh });
  }

  const compassGroup = new THREE.Group();
  const arrowShape = new THREE.ConeGeometry(0.18, 0.42, 4);
  arrowShape.rotateX(Math.PI / 2);
  const compassMat = comic.createToonMaterial({
    color: 0xffd43b,
    emissive: new THREE.Color('#ff9f1c'),
    emissiveIntensity: 0.35,
  });
  const compassMesh = new THREE.Mesh(arrowShape, compassMat);
  compassMesh.position.set(0, 0.72, 1.45);
  comic.addInkOutline(compassMesh, 1.14);
  compassGroup.add(compassMesh);

  return {
    skin,
    headGroup,
    eyes,
    tongueGroup,
    segments,
    bodyMat,
    compassGroup,
    compassMesh,
    compassMat,
  };
}

export function createCollectibleMesh(type, comic, textures) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  let beaconColor = 0xff595e;
  let beamHeight = 3.2;

  if (type === 'apple') {
    const bodyGeo = new THREE.SphereGeometry(0.38, 16, 14);
    bodyGeo.scale(1.06, 0.94, 1.06);
    const apple = new THREE.Mesh(
      bodyGeo,
      comic.createToonMaterial({
        map: textures.apple,
        emissive: new THREE.Color('#ff3b30'),
        emissiveIntensity: 0.14,
      })
    );
    apple.position.y = 0.48;
    comic.addInkOutline(apple, 1.08);
    visual.add(apple);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 0.24, 6),
      comic.createToonMaterial({ color: 0x6c4223 })
    );
    stem.position.set(0, 0.88, 0);
    stem.rotation.z = 0.18;
    visual.add(stem);

    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      comic.createToonMaterial({ color: 0x4ade80 })
    );
    leaf.scale.set(1.4, 0.35, 0.7);
    leaf.position.set(0.16, 0.9, 0);
    leaf.rotation.z = 0.42;
    comic.addInkOutline(leaf, 1.12);
    visual.add(leaf);

    beaconColor = 0xff6b6b;
    beamHeight = 3.2;
  } else if (type === 'star') {
    const starShape = new THREE.Shape();
    const spikes = 5;
    const outerR = 0.48;
    const innerR = 0.22;
    for (let idx = 0; idx < spikes * 2; idx++) {
      const rad = idx % 2 === 0 ? outerR : innerR;
      const ang = (idx / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (idx === 0) starShape.moveTo(px, py);
      else starShape.lineTo(px, py);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    starGeo.center();
    const star = new THREE.Mesh(
      starGeo,
      comic.createToonMaterial({
        color: 0xffda3d,
        emissive: new THREE.Color('#ff9f1c'),
        emissiveIntensity: 0.36,
      })
    );
    star.position.y = 0.65;
    comic.addInkOutline(star, 1.09);
    visual.add(star);

    beaconColor = 0xffd43b;
    beamHeight = 5.4;
  } else if (type === 'berry') {
    const berryMat = comic.createToonMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 0.35,
    });
    const offsets = [
      [0, 0.66, 0],
      [0.2, 0.44, 0.14],
      [-0.2, 0.44, 0.12],
      [0, 0.42, -0.18],
    ];
    for (const [bx, by, bz] of offsets) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), berryMat);
      orb.position.set(bx, by, bz);
      comic.addInkOutline(orb, 1.1);
      visual.add(orb);
    }
    beaconColor = 0x38bdf8;
    beamHeight = 4.2;
  } else {
    const dough = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.15, 10, 18),
      comic.createToonMaterial({ color: 0xf4a261 })
    );
    dough.position.y = 0.56;
    dough.rotation.x = 0.5;
    comic.addInkOutline(dough, 1.09);
    visual.add(dough);

    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.125, 10, 18),
      comic.createToonMaterial({
        color: 0xff70a6,
        emissive: new THREE.Color('#ff4d8d'),
        emissiveIntensity: 0.22,
      })
    );
    icing.position.y = 0.61;
    icing.rotation.x = 0.5;
    visual.add(icing);

    beaconColor = 0xff70a6;
    beamHeight = 4.0;
  }

  const ringGeo = new THREE.TorusGeometry(0.55, 0.045, 6, 20);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: beaconColor,
    transparent: true,
    opacity: 0.72,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.08;
  root.add(ring);

  const beamGeo = new THREE.CylinderGeometry(0.06, 0.28, beamHeight, 10, 1, true);
  beamGeo.translate(0, beamHeight * 0.5, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: beaconColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  root.add(beam);

  return { root, visual, ring, beam };
}
