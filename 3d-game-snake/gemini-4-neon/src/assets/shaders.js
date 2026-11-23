import * as THREE from 'three';

export function createSharedShaderUniforms() {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.65, 0.58, 0.48).normalize() },
    uComicInk: { value: 1.0 },
    uDayFactor: { value: 1.0 },
    uSunsetFactor: { value: 0.0 },
    uNightFactor: { value: 0.0 },
    uBoostIntensity: { value: 0.0 },
    uRimColor: { value: new THREE.Color('#8be9fd') },
    uAmbientColor: { value: new THREE.Color('#6aa8e8') },
    uSunColor: { value: new THREE.Color('#fff9e6') },
  };
}

const HALFTONE_GLSL = /* glsl */ `
float comicHalftone(vec2 fragCoord, float darkness, float spacing) {
  float angle = 0.48;
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  vec2 uv = rot * fragCoord / spacing;
  vec2 cell = fract(uv) - 0.5;
  float dist = length(cell);
  float radius = clamp(darkness * 0.56, 0.0, 0.46);
  return 1.0 - smoothstep(radius - 0.06, radius + 0.06, dist);
}
`;

export function createPlanetMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uComicInk: shared.uComicInk,
      uDayFactor: shared.uDayFactor,
      uSunsetFactor: shared.uSunsetFactor,
      uNightFactor: shared.uNightFactor,
      uRimColor: shared.uRimColor,
      uAmbientColor: shared.uAmbientColor,
      uSunColor: shared.uSunColor,
    },
    vertexShader: /* glsl */ `
      attribute float aElevation;
      attribute float aMoisture;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vColor;
      varying float vElevation;
      varying float vMoisture;

      void main() {
        vColor = color;
        vElevation = aElevation;
        vMoisture = aMoisture;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uComicInk;
      uniform float uDayFactor;
      uniform float uSunsetFactor;
      uniform float uNightFactor;
      uniform vec3 uRimColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uSunColor;

      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vColor;
      varying float vElevation;
      varying float vMoisture;

      ${HALFTONE_GLSL}

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 normalDir = normalize(vNormalWorld);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndl = dot(normalDir, normalize(uSunDir));

        float smoothShade = smoothstep(-0.22, 0.72, ndl);
        float toonBand = mix(
          0.42,
          1.0,
          smoothstep(-0.08, 0.04, ndl) * 0.58 + smoothstep(0.36, 0.46, ndl) * 0.42
        );
        float lightLevel = mix(smoothShade * 0.65 + 0.35, toonBand, 0.68);

        float patchA = sin(vWorldPos.x * 1.9 + vWorldPos.z * 2.3) * cos(vWorldPos.y * 2.1 - vWorldPos.x * 1.4);
        float patchB = sin(vWorldPos.x * 4.7 - vWorldPos.y * 3.9 + vWorldPos.z * 4.1);
        float meadowVar = (patchA * 0.65 + patchB * 0.35) * 0.032;
        vec3 baseCol = vColor + vec3(meadowVar * 0.55, meadowVar, meadowVar * 0.18);

        float shoreOutline = smoothstep(0.01, 0.045, vElevation) * (1.0 - smoothstep(0.055, 0.09, vElevation));
        baseCol = mix(baseCol, baseCol * 0.72, shoreOutline * 0.42 * uComicInk);

        vec3 litColor = baseCol * mix(uAmbientColor * 0.75 + vec3(0.28), uSunColor, lightLevel);

        if (uComicInk > 0.01) {
          float shadowMask = smoothstep(0.26, -0.35, ndl);
          float dots = comicHalftone(gl_FragCoord.xy, shadowMask * 0.92, 6.2);
          vec3 dotTint = mix(vec3(0.11, 0.16, 0.34), vec3(0.07, 0.08, 0.22), uNightFactor);
          litColor = mix(litColor, mix(litColor * 0.74, dotTint, 0.44), dots * shadowMask * 0.62 * uComicInk);
        }

        float fresnel = pow(1.0 - max(dot(normalDir, viewDir), 0.0), 3.1);
        float sunRim = smoothstep(-0.3, 0.8, dot(normalDir, normalize(uSunDir)) + 0.35);
        litColor += uRimColor * fresnel * (0.28 + 0.25 * sunRim);

        litColor = mix(litColor, litColor * vec3(1.06, 0.92, 0.84), uSunsetFactor * 0.55);
        litColor = mix(litColor, litColor * vec3(0.42, 0.52, 0.82), uNightFactor * 0.72);

        gl_FragColor = vec4(litColor, 1.0);
      }
    `,
    vertexColors: true,
  });
}

export function createOceanMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uComicInk: shared.uComicInk,
      uDayFactor: shared.uDayFactor,
      uSunsetFactor: shared.uSunsetFactor,
      uNightFactor: shared.uNightFactor,
      uRimColor: shared.uRimColor,
    },
    vertexShader: /* glsl */ `
      attribute float aTerrainElev;
      uniform float uTime;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vUnitDir;
      varying float vTerrainElev;

      void main() {
        vUnitDir = normalize(position);
        vTerrainElev = aTerrainElev;
        float wave = sin(vUnitDir.x * 16.0 + uTime * 2.1) * cos(vUnitDir.z * 16.0 - uTime * 1.7) * 0.028;
        vec3 displaced = position + vUnitDir * wave;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uComicInk;
      uniform float uDayFactor;
      uniform float uSunsetFactor;
      uniform float uNightFactor;
      uniform vec3 uRimColor;

      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vUnitDir;
      varying float vTerrainElev;

      ${HALFTONE_GLSL}

      void main() {
        vec3 normalDir = normalize(vNormalWorld);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 sunDir = normalize(uSunDir);
        float ndl = dot(normalDir, sunDir);

        float depth = clamp(-vTerrainElev, 0.0, 0.85);
        vec3 deepDay = vec3(0.11, 0.43, 0.86);
        vec3 midDay = vec3(0.18, 0.59, 0.94);
        vec3 shallowDay = vec3(0.32, 0.85, 0.89);

        vec3 deepNight = vec3(0.06, 0.13, 0.34);
        vec3 midNight = vec3(0.10, 0.22, 0.48);
        vec3 shallowNight = vec3(0.16, 0.42, 0.64);

        vec3 deepCol = mix(deepDay, deepNight, uNightFactor);
        vec3 midCol = mix(midDay, midNight, uNightFactor);
        vec3 shallowCol = mix(shallowDay, shallowNight, uNightFactor);

        vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.02, 0.18, depth));
        waterCol = mix(waterCol, deepCol, smoothstep(0.18, 0.56, depth));

        float w1 = sin(dot(vUnitDir, vec3(28.0, 14.0, -19.0)) + uTime * 2.1);
        float w2 = sin(dot(vUnitDir, vec3(-17.0, 31.0, 22.0)) - uTime * 1.6);
        float w3 = sin(dot(vUnitDir, vec3(11.0, -24.0, 33.0)) + uTime * 1.3);
        float waveSum = (w1 + w2 * 0.8 + w3 * 0.6) / 2.4;
        float rippleHighlight = smoothstep(0.54, 0.88, waveSum);
        waterCol += vec3(0.22, 0.36, 0.44) * rippleHighlight * (0.32 + 0.28 * uDayFactor);

        float shoreDist = abs(vTerrainElev - 0.015);
        float foamPulse = 0.016 * sin(uTime * 3.0 + vUnitDir.x * 24.0 + vUnitDir.z * 24.0);
        float foamRing1 = 1.0 - smoothstep(0.008, 0.042, abs(vTerrainElev + 0.018 + foamPulse));
        float foamRing2 = 1.0 - smoothstep(0.006, 0.032, abs(vTerrainElev + 0.088 - foamPulse * 0.8));
        float foam = clamp(foamRing1 * 0.95 + foamRing2 * 0.48, 0.0, 1.0) * smoothstep(0.24, 0.01, shoreDist);
        vec3 foamCol = mix(vec3(0.95, 0.99, 1.0), vec3(1.0, 0.92, 0.84), uSunsetFactor * 0.5);
        foamCol = mix(foamCol, vec3(0.68, 0.84, 0.98), uNightFactor * 0.55);
        waterCol = mix(waterCol, foamCol, foam * 0.86);

        float shadeBand = mix(0.66, 1.06, smoothstep(-0.14, 0.14, ndl) * 0.65 + smoothstep(0.32, 0.48, ndl) * 0.35);
        waterCol *= shadeBand;

        vec3 halfVec = normalize(sunDir + viewDir);
        float spec = pow(max(dot(normalDir, halfVec), 0.0), 42.0);
        float sparkle = step(0.32, spec + rippleHighlight * 0.22) * smoothstep(0.0, 0.5, ndl);
        vec3 specCol = mix(vec3(1.0, 0.98, 0.88), vec3(1.0, 0.72, 0.45), uSunsetFactor);
        waterCol += specCol * (spec * 0.55 + sparkle * 0.28) * (1.0 - uNightFactor * 0.5);

        if (uComicInk > 0.01) {
          float shadowMask = smoothstep(0.22, -0.38, ndl);
          float dots = comicHalftone(gl_FragCoord.xy, shadowMask * 0.95, 6.0);
          vec3 dotColor = mix(vec3(0.07, 0.22, 0.55), vec3(0.03, 0.06, 0.20), uNightFactor);
          waterCol = mix(waterCol, dotColor, dots * shadowMask * 0.58 * uComicInk);
        }

        float fresnel = pow(1.0 - max(dot(normalDir, viewDir), 0.0), 2.8);
        waterCol += uRimColor * fresnel * 0.38;
        waterCol = mix(waterCol, waterCol * vec3(1.08, 0.88, 0.82), uSunsetFactor * 0.45);

        gl_FragColor = vec4(waterCol, 0.93);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

export function createSkyDomeMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uDayFactor: shared.uDayFactor,
      uSunsetFactor: shared.uSunsetFactor,
      uNightFactor: shared.uNightFactor,
      uComicInk: shared.uComicInk,
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDayFactor;
      uniform float uSunsetFactor;
      uniform float uNightFactor;
      uniform float uComicInk;
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        float y = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 dayTop = vec3(0.16, 0.42, 0.78);
        vec3 dayMid = vec3(0.35, 0.78, 0.95);
        vec3 dayBot = vec3(0.99, 0.94, 0.65);
        vec3 dayCol = mix(dayBot, dayMid, smoothstep(0.08, 0.52, y));
        dayCol = mix(dayCol, dayTop, smoothstep(0.48, 0.95, y));

        vec3 sunTop = vec3(0.24, 0.16, 0.48);
        vec3 sunMid = vec3(0.94, 0.48, 0.46);
        vec3 sunBot = vec3(1.00, 0.84, 0.48);
        vec3 sunsetCol = mix(sunBot, sunMid, smoothstep(0.12, 0.54, y));
        sunsetCol = mix(sunsetCol, sunTop, smoothstep(0.50, 0.95, y));

        vec3 nightTop = vec3(0.07, 0.07, 0.22);
        vec3 nightMid = vec3(0.12, 0.12, 0.34);
        vec3 nightBot = vec3(0.18, 0.17, 0.42);
        vec3 nightCol = mix(nightBot, nightMid, smoothstep(0.1, 0.55, y));
        nightCol = mix(nightCol, nightTop, smoothstep(0.55, 0.95, y));

        vec3 col = dayCol * uDayFactor + sunsetCol * uSunsetFactor + nightCol * uNightFactor;

        vec2 gridUv = fract(gl_FragCoord.xy / 22.0) - 0.5;
        float skyDot = 1.0 - smoothstep(0.12, 0.2, length(gridUv));
        col += vec3(0.16, 0.18, 0.34) * skyDot * 0.28 * uNightFactor * uComicInk;

        vec3 starCell = floor(vDir * 95.0);
        float starSeed = hash31(starCell);
        if (starSeed > 0.985) {
          vec3 localPos = fract(vDir * 95.0) - 0.5;
          float starDist = length(localPos);
          float twinkle = 0.55 + 0.45 * sin(uTime * (2.5 + starSeed * 6.0) + starSeed * 40.0);
          float starAlpha = smoothstep(0.24, 0.02, starDist) * twinkle;
          float visibility = uNightFactor * 1.0 + uSunsetFactor * 0.45 + uDayFactor * 0.08;
          col += vec3(1.0, 0.98, 0.88) * starAlpha * visibility;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createAtmosphereHaloMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor: shared.uRimColor,
      uDayFactor: shared.uDayFactor,
      uSunsetFactor: shared.uSunsetFactor,
      uNightFactor: shared.uNightFactor,
    },
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      uniform float uDayFactor;
      uniform float uSunsetFactor;
      uniform float uNightFactor;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(normalize(vNormalWorld), -viewDir), 0.0, 1.0);
        float intensity = pow(ndv, 3.6) * smoothstep(0.02, 0.42, ndv);
        float strength = 0.85 * uDayFactor + 0.92 * uSunsetFactor + 0.72 * uNightFactor;
        gl_FragColor = vec4(uRimColor, clamp(intensity * strength, 0.0, 0.85));
      }
    `,
  });
}

export function createWindStreakMaterial(baseOpacity) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: baseOpacity },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float edgeFade = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
        float alpha = pow(edgeFade, 1.7) * uOpacity;
        gl_FragColor = vec4(1.0, 0.99, 0.96, alpha);
      }
    `,
  });
}

export function createComicSystem(toonGradientMap) {
  const outlineMeshes = [];
  const inkMaterial = new THREE.MeshBasicMaterial({
    color: 0x16161d,
    side: THREE.BackSide,
  });
  let enabled = true;

  function createToonMaterial(options = {}) {
    return new THREE.MeshToonMaterial({
      gradientMap: toonGradientMap,
      ...options,
    });
  }

  function addInkOutline(mesh, scaleFactor = 1.06) {
    if (!mesh.geometry) return null;
    const outline = new THREE.Mesh(mesh.geometry, inkMaterial);
    outline.scale.setScalar(scaleFactor);
    outline.visible = enabled;
    outline.renderOrder = -1;
    outline.userData.isComicOutline = true;
    mesh.add(outline);
    outlineMeshes.push(outline);
    return outline;
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    for (let idx = 0; idx < outlineMeshes.length; idx++) {
      outlineMeshes[idx].visible = enabled;
    }
  }

  return {
    inkMaterial,
    createToonMaterial,
    addInkOutline,
    setEnabled,
  };
}
