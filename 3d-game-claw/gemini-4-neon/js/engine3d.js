(function (global) {
  'use strict';

  const NS = (global.StereoClaw = global.StereoClaw || {});
  const { Mat4 } = NS.Math3D;

  const SHADOW_SIZE = 1024;

  const SHADOW_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPosition;
  uniform mat4 uLightVP;
  uniform mat4 uModel;
  void main() {
    gl_Position = uLightVP * uModel * vec4(aPosition, 1.0);
  }`;

  const SHADOW_FS = `#version 300 es
  precision highp float;
  void main() {}`;

  const MAIN_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPosition;
  layout(location = 1) in vec3 aNormal;
  layout(location = 2) in vec2 aUV;

  uniform mat4 uProj;
  uniform mat4 uView;
  uniform mat4 uModel;
  uniform mat3 uNormalMat;
  uniform mat4 uLightVP;

  out vec3 vWorldPos;
  out vec3 vNormal;
  out vec2 vUV;
  out vec4 vLightSpacePos;

  void main() {
    vec4 worldPos = uModel * vec4(aPosition, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(uNormalMat * aNormal);
    vUV = aUV;
    vLightSpacePos = uLightVP * worldPos;
    gl_Position = uProj * uView * worldPos;
  }`;

  const MAIN_FS = `#version 300 es
  precision highp float;

  in vec3 vWorldPos;
  in vec3 vNormal;
  in vec2 vUV;
  in vec4 vLightSpacePos;

  uniform vec3 uEyePos;
  uniform vec3 uBaseColor;
  uniform vec3 uEmissive;
  uniform float uAlpha;
  uniform float uShininess;
  uniform float uSpecStrength;
  uniform float uRimStrength;
  uniform int uPattern;
  uniform float uTime;
  uniform vec3 uClawSpotPos;
  uniform float uAnaglyphDesat;
  uniform sampler2D uShadowMap;

  out vec4 fragColor;

  float computeShadow(vec4 lightSpacePos, vec3 N, vec3 L) {
    vec3 projCoords = lightSpacePos.xyz / lightSpacePos.w;
    projCoords = projCoords * 0.5 + 0.5;
    if (projCoords.z > 0.999 || projCoords.x < 0.0 || projCoords.x > 1.0 || projCoords.y < 0.0 || projCoords.y > 1.0) {
      return 0.0;
    }
    float bias = max(0.0022 * (1.0 - dot(N, L)), 0.0008);
    vec2 texelSize = vec2(1.0 / ${SHADOW_SIZE}.0);
    float shadow = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        float pcfDepth = texture(uShadowMap, projCoords.xy + vec2(float(x), float(y)) * texelSize).r;
        shadow += (projCoords.z - bias > pcfDepth) ? 1.0 : 0.0;
      }
    }
    return shadow / 9.0;
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uEyePos - vWorldPos);
    vec3 baseCol = uBaseColor;
    vec3 extraEmissive = uEmissive;
    float alpha = uAlpha;

    if (uPattern == 1) {
      // Arcade floor tile grid + subtle depth lanes
      vec2 tile = fract(vWorldPos.xz * 1.15);
      float edge = smoothstep(0.03, 0.055, tile.x) * smoothstep(0.03, 0.055, tile.y)
                 * smoothstep(0.03, 0.055, 1.0 - tile.x) * smoothstep(0.03, 0.055, 1.0 - tile.y);
      float checker = mod(floor(vWorldPos.x * 1.15) + floor(vWorldPos.z * 1.15), 2.0);
      baseCol = mix(baseCol * 0.88, baseCol * 1.08, checker);
      baseCol = mix(vec3(0.24, 0.36, 0.58), baseCol, edge);
      extraEmissive += vec3(0.05, 0.14, 0.24) * (1.0 - edge) * 0.55;

      // Subtle circular drop target glow right beneath the claw
      float distClaw = length(vWorldPos.xz - uClawSpotPos.xz);
      float ring = smoothstep(0.11, 0.04, abs(distClaw - 0.52));
      float core = smoothstep(0.55, 0.0, distClaw);
      extraEmissive += vec3(0.18, 0.86, 1.0) * (ring * 0.55 + core * 0.14);
    } else if (uPattern == 2) {
      // Side walls: depth ruler grid so head-tilt parallax pops dramatically
      float zLine = smoothstep(0.035, 0.0, abs(fract(vWorldPos.z * 0.85) - 0.5));
      float yLine = smoothstep(0.035, 0.0, abs(fract(vWorldPos.y * 0.85) - 0.5));
      float grid = max(zLine, yLine * 0.65);
      baseCol = mix(baseCol, baseCol * 1.25 + vec3(0.04, 0.07, 0.14), grid * 0.55);
      extraEmissive += vec3(0.16, 0.48, 0.85) * zLine * 0.22;
    } else if (uPattern == 3) {
      // Back wall: glowing retro-modern arcade stripes & pastel aurora
      float wave = sin(vWorldPos.x * 1.3 + uTime * 1.2) * 0.5 + 0.5;
      float diag = smoothstep(0.06, 0.0, abs(fract((vWorldPos.x + vWorldPos.y) * 0.55) - 0.5));
      float horz = smoothstep(0.03, 0.0, abs(fract(vWorldPos.y * 0.9) - 0.5));
      baseCol = mix(baseCol, baseCol + vec3(0.08, 0.05, 0.16), wave * 0.5);
      extraEmissive += vec3(0.95, 0.30, 0.68) * diag * 0.14 + vec3(0.22, 0.78, 1.0) * horz * 0.18;
    } else if (uPattern == 4) {
      // Front/chute glass: Fresnel sheen + diagonal specular streak
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
      float streak = smoothstep(0.18, 0.0, abs((vUV.x * 1.2 - vUV.y) - 0.15 + sin(uTime * 0.35) * 0.03));
      float edgeFrame = smoothstep(0.04, 0.0, min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y)));
      vec3 glassCol = vec3(0.75, 0.93, 1.0);
      float outA = clamp(alpha + fresnel * 0.16 + streak * 0.055 + edgeFrame * 0.28, 0.0, 0.55);
      fragColor = vec4(glassCol * (0.8 + streak * 0.5) + extraEmissive, outA);
      return;
    }

    // Primary overhead directional light (matches shadow map)
    vec3 L = normalize(vec3(0.18, 0.95, 0.24));
    float NdotL = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), uShininess) * uSpecStrength;

    float shadow = computeShadow(vLightSpacePos, N, L);

    // Hemisphere ambient fill (bright arcade ceiling + soft lavender floor bounce)
    float hemiMix = N.y * 0.5 + 0.5;
    vec3 ambient = mix(vec3(0.24, 0.20, 0.34), vec3(0.56, 0.58, 0.66), hemiMix);

    // Moving warm spotlight right under the claw gantry
    vec3 toClaw = uClawSpotPos - vWorldPos;
    float distC = length(toClaw);
    vec3 Lc = toClaw / max(distC, 0.001);
    float attenC = 1.0 / (1.0 + 0.12 * distC + 0.04 * distC * distC);
    float diffC = max(dot(N, Lc), 0.0) * attenC;
    vec3 clawLight = vec3(1.0, 0.95, 0.84) * diffC * 0.62;

    // Left neon cyan strip light
    vec3 pLeft = vec3(-3.95, clamp(vWorldPos.y, -2.0, 2.0), clamp(vWorldPos.z, -5.8, -0.8));
    vec3 toL = pLeft - vWorldPos;
    float dL = length(toL);
    float attL = 1.0 / (1.0 + 0.28 * dL + 0.12 * dL * dL);
    vec3 neonCyan = vec3(0.15, 0.88, 1.0) * max(dot(N, toL / max(dL, 0.001)), 0.0) * attL * 0.65;

    // Right neon pink strip light
    vec3 pRight = vec3(3.95, clamp(vWorldPos.y, -2.0, 2.0), clamp(vWorldPos.z, -5.8, -0.8));
    vec3 toR = pRight - vWorldPos;
    float dR = length(toR);
    float attR = 1.0 / (1.0 + 0.28 * dR + 0.12 * dR * dR);
    vec3 neonPink = vec3(1.0, 0.28, 0.68) * max(dot(N, toR / max(dR, 0.001)), 0.0) * attR * 0.65;

    // Velvet / plush Fresnel rim lighting
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * uRimStrength;
    vec3 rimCol = mix(vec3(0.75, 0.92, 1.0), vec3(1.0, 0.82, 0.94), vWorldPos.x * 0.12 + 0.5) * rim;

    vec3 lit = baseCol * (ambient + vec3(1.0, 0.97, 0.92) * NdotL * 0.92 * (1.0 - shadow * 0.58) + clawLight + neonCyan + neonPink)
             + vec3(1.0, 0.98, 0.95) * spec * (1.0 - shadow * 0.7)
             + rimCol
             + extraEmissive;

    // Gentle depth haze inside the deep back of the cabinet for extra spatial separation
    float depthFactor = clamp((-vWorldPos.z - 2.0) / 14.0, 0.0, 0.22);
    lit = mix(lit, vec3(0.11, 0.12, 0.24), depthFactor);

    // Slight tone mapping & gamma
    lit = lit / (lit + vec3(0.72)) * 1.48;
    lit = pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 1.12));

    if (uAnaglyphDesat > 0.01) {
      float lum = dot(lit, vec3(0.299, 0.587, 0.114));
      lit = mix(lit, vec3(lum), uAnaglyphDesat);
    }

    fragColor = vec4(lit, alpha);
  }`;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Shader compile failed: ' + info);
    }
    return shader;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error('Program link failed: ' + info);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return program;
  }

  class Engine3D {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      if (!gl) {
        throw new Error('当前浏览器不支持 WebGL2，请使用最新版 Chrome / Edge / Safari / Firefox。');
      }
      this.gl = gl;
      this.meshes = new Map();
      this.initShaders();
      this.initShadowMap();

      this.projMat = Mat4.create();
      this.viewMat = Mat4.create();
      this.normalMat = new Float32Array(9);
      this.lightProj = Mat4.create();
      this.lightView = Mat4.create();
      this.lightVP = Mat4.create();

      Mat4.ortho(this.lightProj, -5.2, 5.2, -5.0, 5.0, 0.5, 16.0);
      Mat4.lookAt(this.lightView, [1.1, 6.2, -1.6], [0.0, -1.8, -3.4], [0, 0, -1]);
      Mat4.multiply(this.lightVP, this.lightProj, this.lightView);
    }

    initShaders() {
      const gl = this.gl;
      this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
      this.shadowLoc = {
        uLightVP: gl.getUniformLocation(this.shadowProg, 'uLightVP'),
        uModel: gl.getUniformLocation(this.shadowProg, 'uModel'),
      };

      this.mainProg = createProgram(gl, MAIN_VS, MAIN_FS);
      this.mainLoc = {
        uProj: gl.getUniformLocation(this.mainProg, 'uProj'),
        uView: gl.getUniformLocation(this.mainProg, 'uView'),
        uModel: gl.getUniformLocation(this.mainProg, 'uModel'),
        uNormalMat: gl.getUniformLocation(this.mainProg, 'uNormalMat'),
        uLightVP: gl.getUniformLocation(this.mainProg, 'uLightVP'),
        uEyePos: gl.getUniformLocation(this.mainProg, 'uEyePos'),
        uBaseColor: gl.getUniformLocation(this.mainProg, 'uBaseColor'),
        uEmissive: gl.getUniformLocation(this.mainProg, 'uEmissive'),
        uAlpha: gl.getUniformLocation(this.mainProg, 'uAlpha'),
        uShininess: gl.getUniformLocation(this.mainProg, 'uShininess'),
        uSpecStrength: gl.getUniformLocation(this.mainProg, 'uSpecStrength'),
        uRimStrength: gl.getUniformLocation(this.mainProg, 'uRimStrength'),
        uPattern: gl.getUniformLocation(this.mainProg, 'uPattern'),
        uTime: gl.getUniformLocation(this.mainProg, 'uTime'),
        uClawSpotPos: gl.getUniformLocation(this.mainProg, 'uClawSpotPos'),
        uAnaglyphDesat: gl.getUniformLocation(this.mainProg, 'uAnaglyphDesat'),
        uShadowMap: gl.getUniformLocation(this.mainProg, 'uShadowMap'),
      };
    }

    initShadowMap() {
      const gl = this.gl;
      this.shadowTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.DEPTH_COMPONENT24,
        SHADOW_SIZE,
        SHADOW_SIZE,
        0,
        gl.DEPTH_COMPONENT,
        gl.UNSIGNED_INT,
        null
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.shadowFBO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    registerMesh(name, geom) {
      const gl = this.gl;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.positions), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.normals), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.uvs), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      const useUint32 = geom.positions.length / 3 > 65535;
      gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        useUint32 ? new Uint32Array(geom.indices) : new Uint16Array(geom.indices),
        gl.STATIC_DRAW
      );

      gl.bindVertexArray(null);
      this.meshes.set(name, {
        vao,
        count: geom.indices.length,
        indexType: useUint32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      });
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      return { width: w, height: h, aspect: w / h };
    }

    renderShadowPass(drawList) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.clear(gl.DEPTH_BUFFER_BIT);

      gl.useProgram(this.shadowProg);
      gl.uniformMatrix4fv(this.shadowLoc.uLightVP, false, this.lightVP);

      for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        if (item.castShadow === false || (item.alpha !== undefined && item.alpha < 0.99)) continue;
        const mesh = this.meshes.get(item.mesh);
        if (!mesh) continue;
        gl.uniformMatrix4fv(this.shadowLoc.uModel, false, item.model);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
      }
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    renderEyePass(drawList, eye, screenW, screenH, time, clawSpotPos, anaglyphDesat) {
      const gl = this.gl;
      Mat4.offAxisProjection(
        this.projMat,
        this.viewMat,
        eye.x,
        eye.y,
        eye.z,
        screenW,
        screenH,
        0.25,
        40.0,
        eye.roll || 0
      );

      gl.useProgram(this.mainProg);
      gl.uniformMatrix4fv(this.mainLoc.uProj, false, this.projMat);
      gl.uniformMatrix4fv(this.mainLoc.uView, false, this.viewMat);
      gl.uniformMatrix4fv(this.mainLoc.uLightVP, false, this.lightVP);
      gl.uniform3f(this.mainLoc.uEyePos, eye.x, eye.y, eye.z);
      gl.uniform1f(this.mainLoc.uTime, time);
      gl.uniform3f(this.mainLoc.uClawSpotPos, clawSpotPos[0], clawSpotPos[1], clawSpotPos[2]);
      gl.uniform1f(this.mainLoc.uAnaglyphDesat, anaglyphDesat);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.uniform1i(this.mainLoc.uShadowMap, 0);

      // 1. Opaque pass
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        if (item.alpha !== undefined && item.alpha < 0.99) continue;
        this.drawItem(item);
      }

      // 2. Transparent pass
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        if (item.alpha === undefined || item.alpha >= 0.99) continue;
        this.drawItem(item);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }

    drawItem(item) {
      const gl = this.gl;
      const mesh = this.meshes.get(item.mesh);
      if (!mesh) return;

      if (item.doubleSided) {
        gl.disable(gl.CULL_FACE);
      } else {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
      }

      Mat4.normalMat3FromMat4(this.normalMat, item.model);
      gl.uniformMatrix4fv(this.mainLoc.uModel, false, item.model);
      gl.uniformMatrix3fv(this.mainLoc.uNormalMat, false, this.normalMat);

      const c = item.color || [1, 1, 1];
      const e = item.emissive || [0, 0, 0];
      gl.uniform3f(this.mainLoc.uBaseColor, c[0], c[1], c[2]);
      gl.uniform3f(this.mainLoc.uEmissive, e[0], e[1], e[2]);
      gl.uniform1f(this.mainLoc.uAlpha, item.alpha !== undefined ? item.alpha : 1.0);
      gl.uniform1f(this.mainLoc.uShininess, item.shininess !== undefined ? item.shininess : 28.0);
      gl.uniform1f(this.mainLoc.uSpecStrength, item.spec !== undefined ? item.spec : 0.25);
      gl.uniform1f(this.mainLoc.uRimStrength, item.rim !== undefined ? item.rim : 0.16);
      gl.uniform1i(this.mainLoc.uPattern, item.pattern || 0);

      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
    }

    render(drawList, eye, options) {
      const gl = this.gl;
      const { width, height, aspect } = this.resize();
      const stereoMode = options.stereoMode || 'offaxis';
      const ipd = options.ipd !== undefined ? options.ipd : 0.36;
      const time = options.time || 0;
      const clawSpotPos = options.clawSpotPos || [0, 2.2, -3.4];

      // Screen window height fixed at 5.6 world units; width adapts cleanly to aspect
      const baseH = 5.6;
      const baseW = Math.min(Math.max(baseH * aspect, 7.6), 9.4);

      this.renderShadowPass(drawList);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.colorMask(true, true, true, true);
      gl.clearColor(0.055, 0.062, 0.115, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      if (stereoMode === 'anaglyph') {
        gl.viewport(0, 0, width, height);
        // Left eye (Red channel)
        gl.colorMask(true, false, false, true);
        this.renderEyePass(
          drawList,
          { x: eye.x - ipd * 0.5, y: eye.y, z: eye.z, roll: eye.roll },
          baseW,
          baseH,
          time,
          clawSpotPos,
          0.42
        );
        // Right eye (Green + Blue = Cyan channel)
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.colorMask(false, true, true, true);
        this.renderEyePass(
          drawList,
          { x: eye.x + ipd * 0.5, y: eye.y, z: eye.z, roll: eye.roll },
          baseW,
          baseH,
          time,
          clawSpotPos,
          0.42
        );
        gl.colorMask(true, true, true, true);
      } else if (stereoMode === 'sbs') {
        const halfW = Math.floor(width * 0.5);
        const halfAspect = halfW / Math.max(1, height);
        const sbsW = Math.min(Math.max(baseH * halfAspect, 5.8), 8.6);

        gl.viewport(0, 0, halfW, height);
        this.renderEyePass(
          drawList,
          { x: eye.x - ipd * 0.5, y: eye.y, z: eye.z, roll: eye.roll },
          sbsW,
          baseH,
          time,
          clawSpotPos,
          0.0
        );

        gl.viewport(halfW, 0, width - halfW, height);
        this.renderEyePass(
          drawList,
          { x: eye.x + ipd * 0.5, y: eye.y, z: eye.z, roll: eye.roll },
          sbsW,
          baseH,
          time,
          clawSpotPos,
          0.0
        );
      } else {
        // Default: Off-Axis Looking-Glass 3D Window
        gl.viewport(0, 0, width, height);
        this.renderEyePass(drawList, eye, baseW, baseH, time, clawSpotPos, 0.0);
      }
    }
  }

  NS.Engine3D = Engine3D;
})(window);
