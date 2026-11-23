import * as THREE from 'three';
import {
  PLANET_RADIUS,
  sampleTerrain,
  advanceOnSphere,
  steerOnSphere,
  geodesicDistance,
  geodesicAngle,
  tangentDirectionTo,
  orientObjectOnSphere,
  orthonormalizeFrame,
} from '../math/sphere.js';
import {
  createToonGradientTexture,
  createSnakeSkinTexture,
  createBalloonTexture,
  createLighthouseTexture,
  createCottageTextures,
  createMoonFaceTexture,
  createWindmillSailTexture,
  createContactShadowTexture,
  createAppleTexture,
  SNAKE_SKINS,
} from '../assets/textures.js';
import { createSharedShaderUniforms, createComicSystem } from '../assets/shaders.js';
import {
  buildPlanetWorld,
  populatePlanetDiorama,
  createSnakeVisuals,
  createCollectibleMesh,
} from '../assets/models.js';

const MODE_CONFIGS = {
  cozy: {
    id: 'cozy',
    label: 'Cozy',
    baseSpeed: 6.2,
    maxSpeed: 8.4,
    steerRate: 2.85,
    solidLandmarks: false,
    scoreMult: 1.0,
  },
  arcade: {
    id: 'arcade',
    label: 'Arcade',
    baseSpeed: 7.5,
    maxSpeed: 10.6,
    steerRate: 3.1,
    solidLandmarks: true,
    scoreMult: 1.25,
  },
  turbo: {
    id: 'turbo',
    label: 'Turbo',
    baseSpeed: 9.2,
    maxSpeed: 12.8,
    steerRate: 3.45,
    solidLandmarks: true,
    scoreMult: 1.6,
  },
};

const TIME_THEMES = {
  day: {
    day: 1,
    sunset: 0,
    night: 0,
    sunDir: new THREE.Vector3(0.62, 0.62, 0.48).normalize(),
    sunColor: new THREE.Color('#fff9e8'),
    ambientColor: new THREE.Color('#74b5ef'),
    rimColor: new THREE.Color('#7be8ff'),
    hemiSky: new THREE.Color('#b6ecff'),
    hemiGround: new THREE.Color('#3b7a57'),
    dirIntensity: 1.85,
    hemiIntensity: 1.05,
    cottageGlow: 0.06,
    beamOpacity: 0.12,
  },
  sunset: {
    day: 0,
    sunset: 1,
    night: 0,
    sunDir: new THREE.Vector3(0.88, 0.24, 0.41).normalize(),
    sunColor: new THREE.Color('#ffbd7a'),
    ambientColor: new THREE.Color('#8e63a8'),
    rimColor: new THREE.Color('#ff9a62'),
    hemiSky: new THREE.Color('#ffb59e'),
    hemiGround: new THREE.Color('#4a2f5c'),
    dirIntensity: 1.65,
    hemiIntensity: 0.9,
    cottageGlow: 0.65,
    beamOpacity: 0.3,
  },
  night: {
    day: 0,
    sunset: 0,
    night: 1,
    sunDir: new THREE.Vector3(-0.55, 0.52, 0.65).normalize(),
    sunColor: new THREE.Color('#b8d4ff'),
    ambientColor: new THREE.Color('#303d78'),
    rimColor: new THREE.Color('#6498ff'),
    hemiSky: new THREE.Color('#4a62ad'),
    hemiGround: new THREE.Color('#191f42'),
    dirIntensity: 1.0,
    hemiIntensity: 0.72,
    cottageGlow: 1.45,
    beamOpacity: 0.48,
  },
};

const STORAGE_BEST_KEY = 'planet_coil_best_score_v1';

export class PlanetSnakeEngine {
  constructor({ container, radarCanvas, sound, callbacks }) {
    this.container = container;
    this.radarCanvas = radarCanvas;
    this.radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;
    this.sound = sound;
    this.callbacks = callbacks || {};

    this.state = 'title';
    this.modeId = 'arcade';
    this.skinId = 'emerald';
    this.timeOfDay = 'day';
    this.comicInkEnabled = true;
    this.bestScore = Number(window.localStorage.getItem(STORAGE_BEST_KEY) || 0);

    this.input = {
      left: false,
      right: false,
      boost: false,
      touchSteer: 0,
    };

    this.orbitDrag = {
      active: false,
      lastX: 0,
      lastY: 0,
      yaw: 0.35,
      pitch: 0.25,
      distance: 35,
      targetDistance: 35,
    };

    this.elapsed = 0;
    this.lastTime = performance.now();
    this.rafId = null;
    this.particles = [];
    this.collectibles = [];
    this.bulges = [];

    this._initScene();
    this._initWorld();
    this._initSnake(this.skinId);
    this._spawnInitialCollectibles();
    this._bindResize();
    this._bindOrbitPointer();
    this._emitHud();
    this._loop(performance.now());
  }

  _initScene() {
    this.scene = new THREE.Scene();
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 280);
    this.camera.position.set(0, 8, 35);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.sharedUniforms = createSharedShaderUniforms();
    this.toonGradient = createToonGradientTexture();
    this.comic = createComicSystem(this.toonGradient);

    this.textures = {
      snakeSkins: {
        emerald: createSnakeSkinTexture('emerald'),
        aviator: createSnakeSkinTexture('aviator'),
        koi: createSnakeSkinTexture('koi'),
      },
      balloons: [
        createBalloonTexture(0),
        createBalloonTexture(1),
        createBalloonTexture(2),
        createBalloonTexture(3),
      ],
      lighthouse: createLighthouseTexture(),
      cottage: createCottageTextures(),
      moonFace: createMoonFaceTexture(),
      windmillSail: createWindmillSailTexture(),
      contactShadow: createContactShadowTexture(),
      apple: createAppleTexture(),
    };

    this.hemiLight = new THREE.HemisphereLight('#b6ecff', '#3b7a57', 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff9e8', 1.85);
    this.sunLight.position.set(28, 28, 22);
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#7cc7ff', 0.45);
    this.fillLight.position.set(-22, -14, -18);
    this.scene.add(this.fillLight);

    this.themeBlend = {
      day: 1,
      sunset: 0,
      night: 0,
      sunDir: TIME_THEMES.day.sunDir.clone(),
      sunColor: TIME_THEMES.day.sunColor.clone(),
      ambientColor: TIME_THEMES.day.ambientColor.clone(),
      rimColor: TIME_THEMES.day.rimColor.clone(),
      hemiSky: TIME_THEMES.day.hemiSky.clone(),
      hemiGround: TIME_THEMES.day.hemiGround.clone(),
      dirIntensity: TIME_THEMES.day.dirIntensity,
      hemiIntensity: TIME_THEMES.day.hemiIntensity,
      cottageGlow: TIME_THEMES.day.cottageGlow,
      beamOpacity: TIME_THEMES.day.beamOpacity,
    };
  }

  _initWorld() {
    this.world = buildPlanetWorld(this.sharedUniforms, this.comic);
    this.scene.add(this.world.group);

    this.diorama = populatePlanetDiorama(this.comic, this.textures);
    this.scene.add(this.diorama.group);

    this.collectibleGroup = new THREE.Group();
    this.scene.add(this.collectibleGroup);

    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);
    this.particleGeo = new THREE.IcosahedronGeometry(0.14, 0);
  }

  _initSnake(skinId) {
    if (this.snakeRoot) {
      this.scene.remove(this.snakeRoot);
    }
    this.skinId = skinId;
    this.snakeRoot = new THREE.Group();
    this.snakeVis = createSnakeVisuals(skinId, this.comic, this.textures);
    this.snakeRoot.add(this.snakeVis.headGroup);
    this.snakeRoot.add(this.snakeVis.compassGroup);
    for (const seg of this.snakeVis.segments) {
      this.snakeRoot.add(seg.group);
    }
    this.scene.add(this.snakeRoot);
    this.comic.setEnabled(this.comicInkEnabled);
    this._resetSnakeState();
  }

  _resetSnakeState() {
    this.snakeUp = new THREE.Vector3(0, 0.22, 0.97).normalize();
    this.snakeFwd = new THREE.Vector3(1, 0.25, 0).normalize();
    orthonormalizeFrame(this.snakeUp, this.snakeFwd);

    this.score = 0;
    this.starsCollected = 0;
    this.applesCollected = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.boostEnergy = 100;
    this.magnetTimer = 0;
    this.screenShake = 0;
    this.blinkTimer = 2.4;
    this.tongueTimer = 0;
    this.wasInWater = sampleTerrain(this.snakeUp).isWater;
    this.nearMissCooldown = 0;
    this.deflectCooldown = 0;

    this.segmentCount = 10;
    this.segmentSpacing = 0.56;
    this.totalDistance = 0;
    this.trail = [];
    this.bulges = [];
    this.segmentWorldPos = [];

    const backUp = this.snakeUp.clone();
    const backFwd = this.snakeFwd.clone();
    const initPoints = 140;
    const stepArc = 0.085;
    const reversedPoints = [];
    for (let idx = 0; idx < initPoints; idx++) {
      const sample = sampleTerrain(backUp);
      reversedPoints.push({
        dir: backUp.clone(),
        fwd: backFwd.clone(),
        radius: sample.surfaceRadius,
        dist: -idx * stepArc,
      });
      advanceOnSphere(backUp, backFwd, -stepArc / PLANET_RADIUS);
    }
    reversedPoints.reverse();
    this.trail = reversedPoints;

    this.camPos = this.snakeUp.clone().multiplyScalar(PLANET_RADIUS + 11).addScaledVector(this.snakeFwd, -10);
    this.camUp = this.snakeUp.clone();
    this.camLook = this.snakeUp.clone().multiplyScalar(PLANET_RADIUS);
    this._syncSnakeMeshes();
  }

  setSkin(skinId) {
    if (!SNAKE_SKINS.some((item) => item.id === skinId)) return;
    this.sound.playClick();
    this._initSnake(skinId);
    this._emitHud();
  }

  setMode(modeId) {
    if (!MODE_CONFIGS[modeId]) return;
    this.modeId = modeId;
    this.sound.playClick();
    this._emitHud();
  }

  cycleTimeOfDay() {
    const order = ['day', 'sunset', 'night'];
    const nextIdx = (order.indexOf(this.timeOfDay) + 1) % order.length;
    this.setTimeOfDay(order[nextIdx]);
  }

  setTimeOfDay(mode) {
    if (!TIME_THEMES[mode]) return;
    this.timeOfDay = mode;
    this.sound.setMood(mode);
    this.sound.playClick();
    this._emitHud();
  }

  toggleComicInk() {
    this.comicInkEnabled = !this.comicInkEnabled;
    this.comic.setEnabled(this.comicInkEnabled);
    this.sound.playClick();
    this._emitHud();
  }

  toggleSound() {
    this.sound.setEnabled(!this.sound.enabled);
    if (this.sound.enabled) this.sound.playClick();
    this._emitHud();
  }

  startGame() {
    this.sound.ensureContext();
    this.sound.startMusic();
    this.sound.playClick();
    this._clearParticles();
    this._resetSnakeState();
    this._spawnInitialCollectibles();
    this.state = 'playing';
    this._spawnPopup(this._headWorldPos(), "LET'S ROLL!", '#ffe14d');
    this._emitHud();
    this._emitState();
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.sound.playClick();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.sound.playClick();
    }
    this._emitState();
  }

  toggleOrbitView() {
    if (this.state === 'playing' || this.state === 'paused') {
      this.state = 'orbit';
      const dir = this.snakeUp.clone().normalize();
      this.orbitDrag.yaw = Math.atan2(dir.x, dir.z);
      this.orbitDrag.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.85, 0.85));
      this.orbitDrag.targetDistance = 35;
      this.sound.playClick();
      this._emitState();
    } else if (this.state === 'orbit') {
      this.state = 'playing';
      this.sound.playClick();
      this._emitState();
    }
  }

  returnToTitle() {
    this.state = 'title';
    this.orbitDrag.targetDistance = 35;
    this.sound.playClick();
    this._emitState();
  }

  _headWorldPos() {
    const sample = sampleTerrain(this.snakeUp);
    return this.snakeUp.clone().multiplyScalar(sample.surfaceRadius + 0.6);
  }

  _clearCollectibles() {
    for (const item of this.collectibles) {
      this.collectibleGroup.remove(item.mesh.root);
    }
    this.collectibles = [];
  }

  _spawnInitialCollectibles() {
    this._clearCollectibles();
    this._spawnCollectible('apple', true);
    this._spawnCollectible('apple', false);
    this._spawnCollectible('apple', false);
    this._spawnCollectible('star', false);
    this._spawnCollectible('berry', false);
    this._spawnCollectible('donut', false);
  }

  _spawnCollectible(type, preferNearFront = false) {
    const dir = new THREE.Vector3();
    let chosen = null;

    for (let attempt = 0; attempt < 220; attempt++) {
      if (preferNearFront && attempt < 20) {
        const upCopy = this.snakeUp.clone();
        const fwdCopy = this.snakeFwd.clone();
        steerOnSphere(upCopy, fwdCopy, (Math.random() - 0.5) * 0.9);
        advanceOnSphere(upCopy, fwdCopy, 0.34 + Math.random() * 0.25);
        dir.copy(upCopy);
      } else {
        const u = Math.random() * 2 - 1;
        const theta = Math.random() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        dir.set(s * Math.cos(theta), u, s * Math.sin(theta)).normalize();
      }

      if (geodesicAngle(dir, this.snakeUp) < 0.24) continue;

      let blocked = false;
      for (const obs of this.diorama.obstacles) {
        if (geodesicDistance(dir, obs.dir) < obs.radius + 1.45) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (const col of this.collectibles) {
        if (geodesicAngle(dir, col.dir) < 0.36) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const sample = sampleTerrain(dir);
      if (type === 'apple' && sample.isWater && attempt < 80) continue;
      chosen = { dir: dir.clone(), sample };
      break;
    }

    if (!chosen) {
      const fallback = this.snakeUp.clone().negate();
      chosen = { dir: fallback, sample: sampleTerrain(fallback) };
    }

    const mesh = createCollectibleMesh(type, this.comic, this.textures);
    orientObjectOnSphere(mesh.root, chosen.dir, null, chosen.sample.surfaceRadius);
    this.collectibleGroup.add(mesh.root);
    this.collectibles.push({
      type,
      dir: chosen.dir,
      radius: chosen.sample.surfaceRadius,
      mesh,
      phase: Math.random() * Math.PI * 2,
      scalePop: 0.05,
    });
  }

  _emitParticles(worldPos, normalDir, colorHex, count = 10, speed = 3.2) {
    for (let idx = 0; idx < count; idx++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(worldPos);
      const vel = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(speed * (0.45 + Math.random() * 0.85))
        .addScaledVector(normalDir, speed * 0.55);
      this.particleGroup.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vel,
        normal: normalDir.clone(),
        life: 0.45 + Math.random() * 0.42,
        maxLife: 0.85,
      });
    }
  }

  _clearParticles() {
    for (const p of this.particles) {
      this.particleGroup.remove(p.mesh);
      p.mat.dispose();
    }
    this.particles = [];
  }

  _spawnPopup(worldPos, text, color = '#ffe14d') {
    if (this.callbacks.onPopup) {
      const projected = worldPos.clone().project(this.camera);
      if (projected.z > 1) return;
      const sx = (projected.x * 0.5 + 0.5) * this.container.clientWidth;
      const sy = (-projected.y * 0.5 + 0.5) * this.container.clientHeight;
      this.callbacks.onPopup({ text, color, x: sx, y: sy });
    }
  }

  _updateTheme(dt) {
    const target = TIME_THEMES[this.timeOfDay];
    const rate = Math.min(1, dt * 3.4);

    this.themeBlend.day = THREE.MathUtils.lerp(this.themeBlend.day, target.day, rate);
    this.themeBlend.sunset = THREE.MathUtils.lerp(this.themeBlend.sunset, target.sunset, rate);
    this.themeBlend.night = THREE.MathUtils.lerp(this.themeBlend.night, target.night, rate);
    this.themeBlend.sunDir.lerp(target.sunDir, rate).normalize();
    this.themeBlend.sunColor.lerp(target.sunColor, rate);
    this.themeBlend.ambientColor.lerp(target.ambientColor, rate);
    this.themeBlend.rimColor.lerp(target.rimColor, rate);
    this.themeBlend.hemiSky.lerp(target.hemiSky, rate);
    this.themeBlend.hemiGround.lerp(target.hemiGround, rate);
    this.themeBlend.dirIntensity = THREE.MathUtils.lerp(this.themeBlend.dirIntensity, target.dirIntensity, rate);
    this.themeBlend.hemiIntensity = THREE.MathUtils.lerp(this.themeBlend.hemiIntensity, target.hemiIntensity, rate);
    this.themeBlend.cottageGlow = THREE.MathUtils.lerp(this.themeBlend.cottageGlow, target.cottageGlow, rate);
    this.themeBlend.beamOpacity = THREE.MathUtils.lerp(this.themeBlend.beamOpacity, target.beamOpacity, rate);

    this.sharedUniforms.uDayFactor.value = this.themeBlend.day;
    this.sharedUniforms.uSunsetFactor.value = this.themeBlend.sunset;
    this.sharedUniforms.uNightFactor.value = this.themeBlend.night;
    this.sharedUniforms.uSunDir.value.copy(this.themeBlend.sunDir);
    this.sharedUniforms.uSunColor.value.copy(this.themeBlend.sunColor);
    this.sharedUniforms.uAmbientColor.value.copy(this.themeBlend.ambientColor);
    this.sharedUniforms.uRimColor.value.copy(this.themeBlend.rimColor);
    this.sharedUniforms.uComicInk.value = THREE.MathUtils.lerp(
      this.sharedUniforms.uComicInk.value,
      this.comicInkEnabled ? 1.0 : 0.0,
      Math.min(1, dt * 8)
    );

    this.sunLight.position.copy(this.themeBlend.sunDir).multiplyScalar(42);
    this.sunLight.color.copy(this.themeBlend.sunColor);
    this.sunLight.intensity = this.themeBlend.dirIntensity;
    this.hemiLight.color.copy(this.themeBlend.hemiSky);
    this.hemiLight.groundColor.copy(this.themeBlend.hemiGround);
    this.hemiLight.intensity = this.themeBlend.hemiIntensity;

    for (const mat of this.diorama.cottageMaterials) {
      mat.emissiveIntensity = this.themeBlend.cottageGlow;
    }
    for (const lh of this.diorama.animated.lighthouseBeams) {
      lh.beamMat.opacity = this.themeBlend.beamOpacity;
    }
  }

  _updateDioramaAnimations(dt) {
    const boostFactor = this.sharedUniforms.uBoostIntensity.value;
    for (const ribbon of this.world.windRibbons) {
      ribbon.pivot.rotation.y += dt * ribbon.speed * (1 + boostFactor * 1.9);
      ribbon.mat.uniforms.uOpacity.value =
        ribbon.baseOpacity * (0.65 + 0.55 * this.themeBlend.day + boostFactor * 0.95);
    }

    for (const rotor of this.diorama.animated.windmillRotors) {
      rotor.rotation.z -= dt * 1.65;
    }
    for (const lh of this.diorama.animated.lighthouseBeams) {
      lh.beamPivot.rotation.y += dt * 1.2;
    }
    for (const turret of this.diorama.animated.observatoryTurrets) {
      turret.rotation.y = Math.sin(this.elapsed * 0.45) * 0.9;
    }
    for (const balloon of this.diorama.animated.balloons) {
      balloon.pivot.rotation.y += dt * balloon.speed;
      balloon.mesh.position.y = balloon.altitude + Math.sin(this.elapsed * 1.6 + balloon.phase) * 0.25;
    }
    for (const cloud of this.diorama.animated.clouds) {
      cloud.pivot.rotation.y += dt * cloud.speed;
      cloud.pivot.rotation.x += dt * cloud.speed * 0.25;
    }
    for (const boat of this.diorama.animated.boats) {
      boat.mesh.scale.y = 1 + Math.sin(this.elapsed * 2.4 + boat.phase) * 0.05;
    }
    if (this.diorama.animated.biplane) {
      this.diorama.animated.biplane.pivot.rotation.x += dt * 0.28;
      this.diorama.animated.biplane.propeller.rotation.z += dt * 26;
    }
    if (this.diorama.animated.moon) {
      this.diorama.animated.moon.pivot.rotation.y += dt * 0.09;
      this.diorama.animated.moon.mesh.lookAt(this.camera.position);
    }

    for (const prop of this.diorama.interactiveProps) {
      if (prop.cooldown > 0) prop.cooldown -= dt;
      if (prop.bounce > 0) {
        prop.bounce = Math.max(0, prop.bounce - dt * 3.2);
        const wobble = 1 + Math.sin(prop.bounce * Math.PI * 3) * 0.28 * prop.bounce;
        prop.mesh.scale.set(
          prop.baseScale * (2 - wobble),
          prop.baseScale * wobble,
          prop.baseScale * (2 - wobble)
        );
      } else {
        prop.mesh.scale.setScalar(prop.baseScale);
      }
    }
  }

  _updateGameplay(dt) {
    const cfg = MODE_CONFIGS[this.modeId];
    const steerDir = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0) + this.input.touchSteer;
    const boosting = this.input.boost && this.boostEnergy > 4;

    if (boosting) {
      if (this.sharedUniforms.uBoostIntensity.value < 0.2) {
        this.sound.playBoost();
      }
      this.boostEnergy = Math.max(0, this.boostEnergy - dt * 36);
    } else {
      this.boostEnergy = Math.min(100, this.boostEnergy + dt * 15);
    }
    this.sharedUniforms.uBoostIntensity.value = THREE.MathUtils.lerp(
      this.sharedUniforms.uBoostIntensity.value,
      boosting ? 1.0 : 0.0,
      Math.min(1, dt * 8)
    );

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }
    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    }
    if (this.nearMissCooldown > 0) this.nearMissCooldown -= dt;
    if (this.deflectCooldown > 0) this.deflectCooldown -= dt;

    const speedRamp = Math.min(1, (this.segmentCount - 10) / 55);
    const baseLinearSpeed = THREE.MathUtils.lerp(cfg.baseSpeed, cfg.maxSpeed, speedRamp);
    const linearSpeed = baseLinearSpeed * (boosting ? 1.54 : 1.0);

    if (Math.abs(steerDir) > 0.001) {
      steerOnSphere(this.snakeUp, this.snakeFwd, steerDir * cfg.steerRate * dt);
    }

    const moveDist = linearSpeed * dt;
    advanceOnSphere(this.snakeUp, this.snakeFwd, moveDist / PLANET_RADIUS);
    this.totalDistance += moveDist;

    const terrain = sampleTerrain(this.snakeUp);
    const lastTrail = this.trail[this.trail.length - 1];
    if (!lastTrail || this.totalDistance - lastTrail.dist >= 0.075) {
      this.trail.push({
        dir: this.snakeUp.clone(),
        fwd: this.snakeFwd.clone(),
        radius: terrain.surfaceRadius,
        dist: this.totalDistance,
      });
    }
    const maxNeededDist = (this.segmentCount + 12) * this.segmentSpacing;
    while (this.trail.length > 6 && this.totalDistance - this.trail[0].dist > maxNeededDist) {
      this.trail.shift();
    }

    if (terrain.isWater !== this.wasInWater) {
      this.wasInWater = terrain.isWater;
      this.sound.playSplash();
      this._emitParticles(this._headWorldPos(), this.snakeUp, 0x7be8ff, 12, 3.6);
    } else if (Math.random() < (boosting ? 0.55 : 0.22)) {
      const trailColor = boosting
        ? 0xffe14d
        : terrain.isWater
          ? 0x9ef0ff
          : terrain.isBeach
            ? 0xf7e3a1
            : 0xa6f47e;
      const backPos = this.snakeUp
        .clone()
        .multiplyScalar(terrain.surfaceRadius + 0.12)
        .addScaledVector(this.snakeFwd, -0.35);
      this._emitParticles(backPos, this.snakeUp, trailColor, 1, 1.5);
    }

    for (const prop of this.diorama.interactiveProps) {
      if (prop.cooldown <= 0 && geodesicDistance(this.snakeUp, prop.dir) < 1.25) {
        prop.bounce = 1.0;
        prop.cooldown = 2.6;
        if (prop.word) {
          this.sound.playPoke(prop.kind);
          this._spawnPopup(prop.mesh.position.clone().addScaledVector(prop.dir, 0.9), prop.word, '#fffdf4');
          this._emitParticles(prop.mesh.position, prop.dir, 0xffd43b, 6, 2.4);
        }
      }
    }

    for (const obs of this.diorama.obstacles) {
      const dist = geodesicDistance(this.snakeUp, obs.dir);
      if (dist < obs.radius + 0.14) {
        if (cfg.solidLandmarks) {
          this._triggerGameOver(`Bonked ${obs.label}!`);
          return;
        } else if (this.deflectCooldown <= 0) {
          const away = tangentDirectionTo(this.snakeUp, obs.dir).negate();
          this.snakeFwd.lerp(away, 0.85);
          orthonormalizeFrame(this.snakeUp, this.snakeFwd);
          advanceOnSphere(this.snakeUp, this.snakeFwd, 0.3 / PLANET_RADIUS);
          this.deflectCooldown = 0.35;
          this.sound.playPoke('boing');
          this._spawnPopup(this._headWorldPos(), 'BOING!', '#7be8ff');
        }
      } else if (cfg.solidLandmarks && this.nearMissCooldown <= 0 && dist < obs.radius + 0.65) {
        this.nearMissCooldown = 2.5;
        this.score += 15;
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          window.localStorage.setItem(STORAGE_BEST_KEY, String(this.bestScore));
        }
        this.boostEnergy = Math.min(100, this.boostEnergy + 18);
        this.sound.playNearMiss();
        this._spawnPopup(this._headWorldPos(), 'CLOSE CALL! +15', '#38bdf8');
      }
    }

    this._syncSnakeMeshes();

    const headPos = this.snakeVis.headGroup.position;
    for (let idx = 7; idx < this.segmentCount; idx++) {
      const segPos = this.segmentWorldPos[idx];
      if (segPos && headPos.distanceTo(segPos) < 0.56) {
        this._triggerGameOver('Tangled in your own tail!');
        return;
      }
    }

    for (let idx = this.collectibles.length - 1; idx >= 0; idx--) {
      const item = this.collectibles[idx];
      const dist = geodesicDistance(this.snakeUp, item.dir);

      if (this.magnetTimer > 0 && dist < 5.6 && dist > 0.2) {
        const pullDir = tangentDirectionTo(item.dir, this.snakeUp);
        const pullAngle = Math.min(dist, dt * 8.4) / PLANET_RADIUS;
        const axis = new THREE.Vector3().crossVectors(item.dir, pullDir).normalize();
        item.dir.applyAxisAngle(axis, pullAngle).normalize();
        item.radius = sampleTerrain(item.dir).surfaceRadius;
        orientObjectOnSphere(item.mesh.root, item.dir, null, item.radius);
      }

      if (dist < 1.08) {
        this._eatCollectible(idx);
      }
    }

    for (let idx = this.bulges.length - 1; idx >= 0; idx--) {
      this.bulges[idx].progress += dt * 1.45;
      if (this.bulges[idx].progress > 1.15) {
        this.bulges.splice(idx, 1);
      }
    }

    this._emitHud();
  }

  _eatCollectible(index) {
    const item = this.collectibles[index];
    this.collectibleGroup.remove(item.mesh.root);
    this.collectibles.splice(index, 1);

    const cfg = MODE_CONFIGS[this.modeId];
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = 4.6;
    const comboMult = 1 + Math.min(this.combo - 1, 6) * 0.2;

    const worldPos = item.dir.clone().multiplyScalar(item.radius + 0.7);
    let points = 10;
    let popupText = 'CHOMP!';
    let popupColor = '#ff6b6b';
    let burstColor = 0xff595e;

    if (item.type === 'apple') {
      points = Math.round(10 * cfg.scoreMult * comboMult);
      this.applesCollected++;
      this.segmentCount = Math.min(this.snakeVis.segments.length, this.segmentCount + 2);
      this.boostEnergy = Math.min(100, this.boostEnergy + 20);
      this.sound.playChomp(this.combo);
      popupText = this.combo >= 3 ? `CRUNCH x${this.combo}! +${points}` : `CHOMP! +${points}`;
      popupColor = '#ff6b6b';
      burstColor = 0xff595e;
    } else if (item.type === 'star') {
      points = Math.round(35 * cfg.scoreMult * comboMult);
      this.starsCollected++;
      this.segmentCount = Math.min(this.snakeVis.segments.length, this.segmentCount + 3);
      this.boostEnergy = 100;
      this.sound.playStar();
      popupText = `STAR! +${points}`;
      popupColor = '#ffe14d';
      burstColor = 0xffd43b;
    } else if (item.type === 'berry') {
      points = Math.round(20 * cfg.scoreMult * comboMult);
      this.segmentCount = Math.min(this.snakeVis.segments.length, this.segmentCount + 1);
      this.magnetTimer = 6.2;
      this.boostEnergy = Math.min(100, this.boostEnergy + 35);
      this.sound.playBerry();
      popupText = `MAGNET! +${points}`;
      popupColor = '#38bdf8';
      burstColor = 0x38bdf8;
    } else {
      points = Math.round(45 * cfg.scoreMult * comboMult);
      if (this.segmentCount > 14) {
        this.segmentCount = Math.max(10, this.segmentCount - 2);
        popupText = `TRIM TREAT! +${points}`;
      } else {
        popupText = `YUM! +${points}`;
      }
      this.boostEnergy = Math.min(100, this.boostEnergy + 30);
      this.sound.playDonut();
      popupColor = '#ff70a6';
      burstColor = 0xff70a6;
    }

    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      window.localStorage.setItem(STORAGE_BEST_KEY, String(this.bestScore));
    }

    this.bulges.push({ progress: 0 });
    this._emitParticles(worldPos, item.dir, burstColor, 14, 4.2);
    this._emitParticles(worldPos, item.dir, 0xfffdf4, 6, 3.0);
    this._spawnPopup(worldPos, popupText, popupColor);

    this._spawnCollectible(item.type, false);
  }

  _triggerGameOver(reason) {
    this.state = 'gameover';
    this.gameoverReason = reason;
    this.screenShake = 0.55;
    this.sound.playBonk();
    const pos = this._headWorldPos();
    this._emitParticles(pos, this.snakeUp, 0xffe14d, 18, 4.8);
    this._emitParticles(pos, this.snakeUp, 0xff595e, 14, 4.2);
    this._spawnPopup(pos, 'BONK!', '#ff595e');
    this._emitHud();
    this._emitState();
  }

  _sampleTrailAt(targetDist, dirOut, fwdOut) {
    const trail = this.trail;
    if (trail.length === 0) {
      dirOut.copy(this.snakeUp);
      fwdOut.copy(this.snakeFwd);
      return PLANET_RADIUS + 0.2;
    }
    if (targetDist <= trail[0].dist) {
      dirOut.copy(trail[0].dir);
      fwdOut.copy(trail[0].fwd);
      return trail[0].radius;
    }
    for (let idx = trail.length - 1; idx > 0; idx--) {
      const hi = trail[idx];
      const lo = trail[idx - 1];
      if (targetDist >= lo.dist && targetDist <= hi.dist) {
        const span = Math.max(1e-5, hi.dist - lo.dist);
        const frac = (targetDist - lo.dist) / span;
        dirOut.copy(lo.dir).lerp(hi.dir, frac).normalize();
        fwdOut.copy(lo.fwd).lerp(hi.fwd, frac).normalize();
        return THREE.MathUtils.lerp(lo.radius, hi.radius, frac);
      }
    }
    const last = trail[trail.length - 1];
    dirOut.copy(last.dir);
    fwdOut.copy(last.fwd);
    return last.radius;
  }

  _syncSnakeMeshes() {
    const headSample = sampleTerrain(this.snakeUp);
    orientObjectOnSphere(this.snakeVis.headGroup, this.snakeUp, this.snakeFwd, headSample.surfaceRadius);

    const nearest = this._findPriorityCollectible();
    if (nearest) {
      const toTarget = tangentDirectionTo(this.snakeUp, nearest.dir);
      orientObjectOnSphere(this.snakeVis.compassGroup, this.snakeUp, toTarget, headSample.surfaceRadius);
      this.snakeVis.compassGroup.visible = this.state === 'playing';
      this.snakeVis.compassMat.color.setHex(
        nearest.type === 'star' ? 0xffd43b : nearest.type === 'berry' ? 0x38bdf8 : 0xff6b6b
      );
      this.snakeVis.compassMesh.position.z = 1.48 + Math.sin(this.elapsed * 6.5) * 0.1;
    } else {
      this.snakeVis.compassGroup.visible = false;
    }

    const segDir = new THREE.Vector3();
    const segFwd = new THREE.Vector3();
    this.segmentWorldPos.length = this.segmentCount;

    for (let idx = 0; idx < this.snakeVis.segments.length; idx++) {
      const seg = this.snakeVis.segments[idx];
      if (idx >= this.segmentCount) {
        seg.group.visible = false;
        continue;
      }
      seg.group.visible = true;
      const dist = this.totalDistance - (idx + 1) * this.segmentSpacing;
      const rad = this._sampleTrailAt(dist, segDir, segFwd);
      orientObjectOnSphere(seg.group, segDir, segFwd, rad);
      this.segmentWorldPos[idx] = seg.group.position.clone();

      const tailRatio = idx / Math.max(1, this.segmentCount - 1);
      let scale = 1.0 - Math.pow(tailRatio, 1.8) * 0.56;
      for (const bulge of this.bulges) {
        const delta = Math.abs(tailRatio - bulge.progress);
        if (delta < 0.16) {
          scale += (1 - delta / 0.16) * 0.26;
        }
      }
      seg.group.scale.setScalar(scale);
    }
  }

  _updateSnakeExpression(dt) {
    this.blinkTimer -= dt;
    const isBlinking = this.blinkTimer < 0.11;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.2 + Math.random() * 2.8;
    }
    for (const eye of this.snakeVis.eyes) {
      eye.scale.y = isBlinking ? 0.15 : 1.0;
    }

    const nearest = this._findPriorityCollectible();
    const nearFood = nearest && geodesicDistance(this.snakeUp, nearest.dir) < 4.5;
    this.tongueTimer += dt * (nearFood ? 10 : 3.2);
    const flick = nearFood
      ? 0.65 + 0.35 * Math.sin(this.tongueTimer * 2.2)
      : Math.max(0, Math.sin(this.tongueTimer) - 0.68) * 3.1;
    this.snakeVis.tongueGroup.scale.set(1, 1, Math.max(0.05, flick));
    this.snakeVis.tongueGroup.visible = flick > 0.08;

    this.snakeVis.bodyMat.emissiveIntensity =
      this.magnetTimer > 0 ? 0.25 + 0.15 * Math.sin(this.elapsed * 10) : 0.04 + this.themeBlend.night * 0.14;
  }

  _findPriorityCollectible() {
    let best = null;
    let bestScore = Infinity;
    for (const item of this.collectibles) {
      const dist = geodesicDistance(this.snakeUp, item.dir);
      const weight = item.type === 'star' ? 0.72 : 1.0;
      if (dist * weight < bestScore) {
        bestScore = dist * weight;
        best = item;
      }
    }
    return best;
  }

  _updateCollectiblesAndParticles(dt) {
    for (const item of this.collectibles) {
      item.scalePop = THREE.MathUtils.lerp(item.scalePop, 1.0, Math.min(1, dt * 8));
      item.mesh.visual.scale.setScalar(item.scalePop);
      item.mesh.visual.rotation.y += dt * (item.type === 'star' ? 2.6 : 1.6);
      item.mesh.visual.position.y = Math.sin(this.elapsed * 3.4 + item.phase) * 0.16;
      const pulse = 0.88 + 0.22 * Math.sin(this.elapsed * 4.2 + item.phase);
      item.mesh.ring.scale.setScalar(pulse);
      item.mesh.beam.material.opacity =
        (0.16 + this.themeBlend.night * 0.18) * (0.75 + 0.25 * Math.sin(this.elapsed * 3 + item.phase));
    }

    for (let idx = this.particles.length - 1; idx >= 0; idx--) {
      const p = this.particles[idx];
      p.life -= dt;
      if (p.life <= 0) {
        this.particleGroup.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(idx, 1);
        continue;
      }
      p.vel.addScaledVector(p.normal, -7.2 * dt);
      p.mesh.position.addScaledVector(p.vel, dt);
      const ratio = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(ratio);
    }
  }

  _updateCamera(dt) {
    if (this.state === 'title' || this.state === 'orbit') {
      if (!this.orbitDrag.active && this.state === 'title') {
        this.orbitDrag.yaw += dt * 0.16;
      }
      this.orbitDrag.distance = THREE.MathUtils.lerp(
        this.orbitDrag.distance,
        this.orbitDrag.targetDistance,
        Math.min(1, dt * 6)
      );
      const dist = this.orbitDrag.distance;
      const cp = Math.cos(this.orbitDrag.pitch);
      const targetPos = new THREE.Vector3(
        Math.sin(this.orbitDrag.yaw) * cp * dist,
        Math.sin(this.orbitDrag.pitch) * dist,
        Math.cos(this.orbitDrag.yaw) * cp * dist
      );
      this.camera.position.lerp(targetPos, Math.min(1, dt * 6));
      this.camera.up.lerp(new THREE.Vector3(0, 1, 0), Math.min(1, dt * 6)).normalize();
      this.camera.lookAt(0, 0, 0);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 46, Math.min(1, dt * 5));
      this.camera.updateProjectionMatrix();
      return;
    }

    const boostFov = this.sharedUniforms.uBoostIntensity.value * 6.5;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 48 + boostFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();

    const camHeight = 9.4;
    const camBack = 10.8;
    const desiredPos = this.snakeUp
      .clone()
      .multiplyScalar(PLANET_RADIUS + camHeight)
      .addScaledVector(this.snakeFwd, -camBack);

    const desiredLook = this.snakeUp
      .clone()
      .multiplyScalar(PLANET_RADIUS + 0.5)
      .addScaledVector(this.snakeFwd, 4.6);

    const smooth = Math.min(1, dt * 6.2);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, smooth);
    this.camUp.lerp(this.snakeUp, smooth).normalize();

    this.camera.position.copy(this.camPos);
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 1.4);
      const amt = this.screenShake * 0.65;
      this.camera.position.x += (Math.random() - 0.5) * amt;
      this.camera.position.y += (Math.random() - 0.5) * amt;
      this.camera.position.z += (Math.random() - 0.5) * amt;
    }
    this.camera.up.copy(this.camUp);
    this.camera.lookAt(this.camLook);
  }

  _renderRadar() {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const size = this.radarCanvas.width;
    const half = size * 0.5;
    const rad = half - 8;

    ctx.clearRect(0, 0, size, size);
    ctx.save();

    ctx.beginPath();
    ctx.arc(half, half, rad, 0, Math.PI * 2);
    ctx.fillStyle = this.timeOfDay === 'night' ? 'rgba(20, 26, 58, 0.88)' : 'rgba(255, 253, 244, 0.9)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#18181b';
    ctx.stroke();

    ctx.strokeStyle = this.timeOfDay === 'night' ? 'rgba(148, 163, 184, 0.25)' : 'rgba(24, 24, 27, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(half, half, rad * 0.52, 0, Math.PI * 2);
    ctx.moveTo(half - rad, half);
    ctx.lineTo(half + rad, half);
    ctx.moveTo(half, half - rad);
    ctx.lineTo(half, half + rad);
    ctx.stroke();

    const right = new THREE.Vector3().crossVectors(this.snakeFwd, this.snakeUp).normalize();
    const projectPoint = (unitDir) => {
      const dotUp = THREE.MathUtils.clamp(unitDir.dot(this.snakeUp), -1, 1);
      const angle = Math.acos(dotUp);
      const frac = Math.min(1, angle / Math.PI);
      const rx = unitDir.dot(right);
      const ry = unitDir.dot(this.snakeFwd);
      const len = Math.hypot(rx, ry) || 1;
      return {
        x: half + (rx / len) * frac * (rad - 5),
        y: half - (ry / len) * frac * (rad - 5),
        front: dotUp >= 0,
      };
    };

    for (const obs of this.diorama.obstacles) {
      const pt = projectPoint(obs.dir);
      ctx.fillStyle = pt.front ? '#7c6f91' : 'rgba(124, 111, 145, 0.45)';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 4.5);
      ctx.lineTo(pt.x - 4, pt.y + 3.5);
      ctx.lineTo(pt.x + 4, pt.y + 3.5);
      ctx.closePath();
      ctx.fill();
    }

    for (const item of this.collectibles) {
      const pt = projectPoint(item.dir);
      const color =
        item.type === 'star'
          ? '#facc15'
          : item.type === 'berry'
            ? '#38bdf8'
            : item.type === 'donut'
              ? '#ff70a6'
              : '#ef4444';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, item.type === 'star' ? 5.2 : 4, 0, Math.PI * 2);
      if (pt.front) {
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#18181b';
        ctx.stroke();
      } else {
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(half, half - 7);
    ctx.lineTo(half - 5.5, half + 5.5);
    ctx.lineTo(half + 5.5, half + 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  _emitHud() {
    if (this.callbacks.onHud) {
      this.callbacks.onHud({
        score: this.score,
        bestScore: this.bestScore,
        length: this.segmentCount,
        stars: this.starsCollected,
        apples: this.applesCollected,
        combo: this.combo,
        boost: Math.round(this.boostEnergy),
        magnet: this.magnetTimer,
        timeOfDay: this.timeOfDay,
        comicInk: this.comicInkEnabled,
        soundOn: this.sound.enabled,
        skinId: this.skinId,
        modeId: this.modeId,
      });
    }
  }

  _emitState() {
    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange({
        state: this.state,
        reason: this.gameoverReason || '',
        score: this.score,
        bestScore: this.bestScore,
        stars: this.starsCollected,
        length: this.segmentCount,
      });
    }
  }

  _loop(now) {
    this.rafId = window.requestAnimationFrame((ts) => this._loop(ts));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;
    this.sharedUniforms.uTime.value = this.elapsed;

    this._updateTheme(dt);
    this._updateDioramaAnimations(dt);
    this._updateCollectiblesAndParticles(dt);

    if (this.state === 'playing') {
      this._updateGameplay(dt);
      this._updateSnakeExpression(dt);
    } else {
      this._updateSnakeExpression(dt);
    }

    this._updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    if (this.state === 'playing' || this.state === 'paused' || this.state === 'orbit') {
      this._renderRadar();
    }
  }

  _bindResize() {
    this._onResize = () => {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    };
    window.addEventListener('resize', this._onResize);
  }

  _bindOrbitPointer() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (ev) => {
      if (this.state !== 'title' && this.state !== 'orbit') return;
      this.orbitDrag.active = true;
      this.orbitDrag.lastX = ev.clientX;
      this.orbitDrag.lastY = ev.clientY;
      dom.setPointerCapture(ev.pointerId);
    });
    dom.addEventListener('pointermove', (ev) => {
      if (!this.orbitDrag.active) return;
      const dx = ev.clientX - this.orbitDrag.lastX;
      const dy = ev.clientY - this.orbitDrag.lastY;
      this.orbitDrag.lastX = ev.clientX;
      this.orbitDrag.lastY = ev.clientY;
      this.orbitDrag.yaw -= dx * 0.0075;
      this.orbitDrag.pitch = THREE.MathUtils.clamp(this.orbitDrag.pitch + dy * 0.0065, -1.25, 1.25);
    });
    const endDrag = () => {
      this.orbitDrag.active = false;
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);
    dom.addEventListener(
      'wheel',
      (ev) => {
        if (this.state !== 'title' && this.state !== 'orbit') return;
        this.orbitDrag.targetDistance = THREE.MathUtils.clamp(
          this.orbitDrag.targetDistance + ev.deltaY * 0.02,
          24,
          52
        );
      },
      { passive: true }
    );
  }
}

export { MODE_CONFIGS, SNAKE_SKINS };
