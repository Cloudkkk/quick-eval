(function (global) {
  'use strict';

  const NS = (global.StereoClaw = global.StereoClaw || {});
  const { clamp, lerp } = NS.Math3D;

  const BOUNDS = {
    minX: -4.15,
    maxX: 4.15,
    floorY: -2.74,
    ceilY: 2.60,
    minZ: -6.65,
    maxZ: -0.22,
    chuteMaxX: -2.22,
    chuteMinZ: -2.18,
    chuteWallTopY: -1.28,
    chuteDropX: -3.20,
    chuteDropZ: -1.15,
  };

  const CLAW_LIMITS = {
    minX: -3.45,
    maxX: 3.45,
    minZ: -5.95,
    maxZ: -0.95,
    restHubY: 1.52,
    minHubY: -1.62,
  };

  class ClawGameWorld {
    constructor(callbacks = {}) {
      this.callbacks = callbacks;
      this.plushies = [];
      this.particles = [];
      this.nextId = 1;

      this.claw = {
        x: 0.4,
        z: -3.2,
        vx: 0,
        vz: 0,
        hubY: CLAW_LIMITS.restHubY,
        openAmount: 0.55,
        spinAngle: 0.35,
        swayX: 0,
        swayZ: 0,
        swayVelX: 0,
        swayVelZ: 0,
        state: 'IDLE',
        stateTimer: 0,
        grabbedPlushie: null,
        grabOffsetY: -0.78,
        slipPlanned: false,
        slipTriggerY: 0,
        lastAlignScore: 0,
      };

      this.spawnInitialPlushies();
    }

    spawnInitialPlushies() {
      this.plushies = [];
      const catalog = NS.Models.PLUSHIE_TYPES;
      const slots = [
        { typeIdx: 0, x: -0.95, z: -1.35, layer: 0 },
        { typeIdx: 1, x: 0.55, z: -1.30, layer: 0 },
        { typeIdx: 4, x: 2.15, z: -1.35, layer: 0 },
        { typeIdx: 3, x: 3.25, z: -1.95, layer: 0 },

        { typeIdx: 2, x: -3.15, z: -3.20, layer: 0 },
        { typeIdx: 5, x: -1.55, z: -2.95, layer: 0 },
        { typeIdx: 0, x: 0.10, z: -2.85, layer: 0 },
        { typeIdx: 1, x: 1.65, z: -2.95, layer: 0 },
        { typeIdx: 4, x: 3.10, z: -3.55, layer: 0 },

        { typeIdx: 3, x: -2.90, z: -5.10, layer: 0 },
        { typeIdx: 2, x: -1.10, z: -5.25, layer: 0 },
        { typeIdx: 5, x: 0.75, z: -5.20, layer: 0 },
        { typeIdx: 0, x: 2.45, z: -5.15, layer: 0 },

        { typeIdx: 6, x: 0.90, z: -4.05, layer: 1 },
        { typeIdx: 1, x: -0.55, z: -3.95, layer: 1 },
        { typeIdx: 3, x: 1.80, z: -2.15, layer: 1 },
      ];

      for (const slot of slots) {
        const spec = catalog[slot.typeIdx % catalog.length];
        const jitterX = (Math.random() - 0.5) * 0.25;
        const jitterZ = (Math.random() - 0.5) * 0.25;
        const x = clamp(slot.x + jitterX, BOUNDS.minX + 0.7, BOUNDS.maxX - 0.7);
        const z = clamp(slot.z + jitterZ, BOUNDS.minZ + 0.7, BOUNDS.maxZ - 0.7);
        const y = BOUNDS.floorY + spec.radius + (slot.layer === 1 ? 1.15 : 0.06);

        this.plushies.push({
          id: this.nextId++,
          spec,
          x,
          y,
          z,
          vx: 0,
          vy: 0,
          vz: 0,
          rotX: (Math.random() - 0.5) * 0.28,
          rotY: (Math.random() - 0.5) * 1.1,
          rotZ: (Math.random() - 0.5) * 0.28,
          angVx: 0,
          angVy: 0,
          angVz: 0,
          scale: 0.95 + Math.random() * 0.1,
          grabbed: false,
          scored: false,
          chuteDropping: false,
        });
      }

      for (let i = 0; i < 45; i++) {
        this.stepPlushiePhysics(1 / 60, true);
      }
    }

    getClawTipWorldPos() {
      const c = this.claw;
      const anchorY = 2.15;
      const len = Math.max(0.25, anchorY - c.hubY) + 0.68;
      return {
        x: c.x + Math.sin(c.swayZ) * len,
        y: anchorY - Math.cos(c.swayZ) * Math.cos(c.swayX) * len,
        z: c.z - Math.sin(c.swayX) * len,
      };
    }

    triggerDrop() {
      if (this.claw.state !== 'IDLE') return false;
      this.claw.state = 'DESCEND';
      this.claw.stateTimer = 0;
      this.claw.vx = 0;
      this.claw.vz = 0;
      this.claw.grabbedPlushie = null;
      this.claw.slipPlanned = false;
      if (this.callbacks.onStateChange) this.callbacks.onStateChange('DESCEND');
      return true;
    }

    spawnCelebration(x, y, z, color) {
      const palette = [
        color || [1.0, 0.82, 0.22],
        [0.2, 0.94, 1.0],
        [1.0, 0.35, 0.72],
        [0.45, 1.0, 0.58],
      ];
      for (let i = 0; i < 36; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 3.0;
        this.particles.push({
          x,
          y,
          z,
          vx: Math.cos(ang) * spd,
          vy: 2.0 + Math.random() * 3.4,
          vz: Math.sin(ang) * spd,
          size: 0.08 + Math.random() * 0.11,
          life: 1.0 + Math.random() * 0.8,
          maxLife: 1.8,
          color: palette[i % palette.length],
        });
      }
    }

    update(dt, input) {
      const clampedDt = Math.min(dt, 0.04);
      this.updateClaw(clampedDt, input);
      this.stepPlushiePhysics(clampedDt, false);
      this.updateParticles(clampedDt);
    }

    updateClaw(dt, input) {
      const c = this.claw;
      const prevVx = c.vx;
      const prevVz = c.vz;

      if (c.state === 'IDLE') {
        const moveSpeed = 2.65;
        const targetVx = (input.moveX || 0) * moveSpeed;
        const targetVz = (input.moveZ || 0) * moveSpeed;
        c.vx = lerp(c.vx, targetVx, Math.min(1, dt * 11));
        c.vz = lerp(c.vz, targetVz, Math.min(1, dt * 11));

        c.x = clamp(c.x + c.vx * dt, CLAW_LIMITS.minX, CLAW_LIMITS.maxX);
        c.z = clamp(c.z + c.vz * dt, CLAW_LIMITS.minZ, CLAW_LIMITS.maxZ);
        c.hubY = lerp(c.hubY, CLAW_LIMITS.restHubY, Math.min(1, dt * 6));
        c.openAmount = lerp(c.openAmount, 0.58, Math.min(1, dt * 5));
        c.spinAngle += dt * 0.15;
      } else if (c.state === 'DESCEND') {
        c.vx = lerp(c.vx, 0, Math.min(1, dt * 10));
        c.vz = lerp(c.vz, 0, Math.min(1, dt * 10));
        c.openAmount = lerp(c.openAmount, 1.0, Math.min(1, dt * 9));
        c.hubY -= 2.45 * dt;

        const tip = this.getClawTipWorldPos();
        let touched = false;
        for (let i = 0; i < this.plushies.length; i++) {
          const p = this.plushies[i];
          if (p.scored) continue;
          const horiz = Math.hypot(p.x - tip.x, p.z - tip.z);
          if (horiz < p.spec.radius * 0.92 && tip.y <= p.y + p.spec.radius * 0.55) {
            touched = true;
            break;
          }
        }

        const overChute = c.x < BOUNDS.chuteMaxX + 0.15 && c.z > BOUNDS.chuteMinZ - 0.15;
        const minY = overChute ? -0.95 : CLAW_LIMITS.minHubY;

        if (touched || c.hubY <= minY) {
          c.hubY = Math.max(c.hubY, minY);
          c.state = 'GRAB';
          c.stateTimer = 0;
          if (this.callbacks.onStateChange) this.callbacks.onStateChange('GRAB');
        }
      } else if (c.state === 'GRAB') {
        c.stateTimer += dt;
        c.openAmount = lerp(c.openAmount, 0.12, Math.min(1, dt * 8));

        if (c.stateTimer >= 0.48 && !c.grabbedPlushie) {
          this.attemptGrab();
        }

        if (c.stateTimer >= 0.62) {
          c.state = 'ASCEND';
          c.stateTimer = 0;
          if (this.callbacks.onStateChange) this.callbacks.onStateChange('ASCEND', c.grabbedPlushie);
        }
      } else if (c.state === 'ASCEND') {
        const liftSpeed = c.grabbedPlushie ? 1.85 : 2.55;
        c.hubY += liftSpeed * dt;
        c.openAmount = lerp(c.openAmount, c.grabbedPlushie ? 0.24 : 0.12, Math.min(1, dt * 6));

        if (c.grabbedPlushie && c.slipPlanned && c.hubY >= c.slipTriggerY) {
          this.releaseGrabbed(true);
        }

        if (c.hubY >= CLAW_LIMITS.restHubY) {
          c.hubY = CLAW_LIMITS.restHubY;
          c.state = 'RETURN';
          c.stateTimer = 0;
          if (this.callbacks.onStateChange) this.callbacks.onStateChange('RETURN', c.grabbedPlushie);
        }
      } else if (c.state === 'RETURN') {
        const dx = BOUNDS.chuteDropX - c.x;
        const dz = BOUNDS.chuteDropZ - c.z;
        const dist = Math.hypot(dx, dz);
        const returnSpeed = 2.45;
        if (dist > 0.06) {
          const step = Math.min(dist, returnSpeed * dt);
          c.vx = (dx / dist) * returnSpeed;
          c.vz = (dz / dist) * returnSpeed;
          c.x += (dx / dist) * step;
          c.z += (dz / dist) * step;
        } else {
          c.x = BOUNDS.chuteDropX;
          c.z = BOUNDS.chuteDropZ;
          c.vx = 0;
          c.vz = 0;
          c.state = 'RELEASE';
          c.stateTimer = 0;
          if (this.callbacks.onStateChange) this.callbacks.onStateChange('RELEASE', c.grabbedPlushie);
        }
      } else if (c.state === 'RELEASE') {
        c.stateTimer += dt;
        c.openAmount = lerp(c.openAmount, 1.0, Math.min(1, dt * 9));
        if (c.stateTimer >= 0.20 && c.grabbedPlushie) {
          this.releaseGrabbed(false);
        }
        if (c.stateTimer >= 0.85) {
          c.state = 'IDLE';
          c.stateTimer = 0;
          if (this.callbacks.onStateChange) this.callbacks.onStateChange('IDLE');
        }
      }

      const accX = (c.vx - prevVx) / Math.max(dt, 0.004);
      const accZ = (c.vz - prevVz) / Math.max(dt, 0.004);
      const stiffness = 18.0;
      const damping = 4.2;

      c.swayVelZ += (-stiffness * c.swayZ - damping * c.swayVelZ + clamp(accX * 0.025, -0.8, 0.8)) * dt;
      c.swayVelX += (-stiffness * c.swayX - damping * c.swayVelX - clamp(accZ * 0.025, -0.8, 0.8)) * dt;
      c.swayZ = clamp(c.swayZ + c.swayVelZ * dt, -0.26, 0.26);
      c.swayX = clamp(c.swayX + c.swayVelX * dt, -0.26, 0.26);

      if (c.grabbedPlushie) {
        const p = c.grabbedPlushie;
        const tip = this.getClawTipWorldPos();
        p.x = lerp(p.x, tip.x, Math.min(1, dt * 20));
        p.y = lerp(p.y, tip.y - 0.12, Math.min(1, dt * 20));
        p.z = lerp(p.z, tip.z, Math.min(1, dt * 20));
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.rotZ = lerp(p.rotZ, c.swayZ * 1.4, Math.min(1, dt * 10));
        p.rotX = lerp(p.rotX, c.swayX * 1.4, Math.min(1, dt * 10));
        p.rotY += dt * 0.45;
      }
    }

    attemptGrab() {
      const c = this.claw;
      const tip = this.getClawTipWorldPos();
      let best = null;
      let bestScore = -1;

      for (let i = 0; i < this.plushies.length; i++) {
        const p = this.plushies[i];
        if (p.scored) continue;
        const horiz = Math.hypot(p.x - tip.x, p.z - tip.z);
        const vert = Math.abs((p.y + 0.12) - tip.y);

        if (horiz < 1.15 && vert < 1.0 && horiz > 0.05) {
          const push = (1.15 - horiz) * 0.55;
          p.vx += ((p.x - tip.x) / horiz) * push;
          p.vz += ((p.z - tip.z) / horiz) * push;
        }

        const grabRadius = p.spec.radius * 1.38;
        if (horiz <= grabRadius && vert <= 0.98) {
          const align = clamp(1.0 - horiz / grabRadius, 0, 1);
          const score = align + (p.y > -1.8 ? 0.15 : 0);
          if (score > bestScore) {
            bestScore = score;
            best = { plushie: p, align };
          }
        }
      }

      if (best && best.align > 0.22) {
        const p = best.plushie;
        p.grabbed = true;
        c.grabbedPlushie = p;
        c.lastAlignScore = best.align;

        let successProb;
        if (best.align >= 0.64) {
          successProb = 0.94;
        } else if (best.align >= 0.44) {
          successProb = 0.62 + (best.align - 0.44) * 1.3;
        } else {
          successProb = 0.22;
        }
        if (p.spec.rare) successProb *= 0.88;

        if (Math.random() > successProb) {
          c.slipPlanned = true;
          c.slipTriggerY = lerp(c.hubY + 0.45, CLAW_LIMITS.restHubY - 0.15, 0.35 + Math.random() * 0.55);
        } else {
          c.slipPlanned = false;
        }

        if (this.callbacks.onGrabAttempt) {
          this.callbacks.onGrabAttempt({ caught: true, plushie: p, align: best.align });
        }
      } else {
        c.lastAlignScore = 0;
        if (this.callbacks.onGrabAttempt) {
          this.callbacks.onGrabAttempt({ caught: false, plushie: null, align: 0 });
        }
      }
    }

    releaseGrabbed(wasSlip) {
      const c = this.claw;
      const p = c.grabbedPlushie;
      if (!p) return;
      p.grabbed = false;
      c.grabbedPlushie = null;
      c.slipPlanned = false;

      if (wasSlip) {
        p.vx = (Math.random() - 0.5) * 1.1;
        p.vz = (Math.random() - 0.5) * 1.1;
        p.vy = -0.4;
        p.angVx = (Math.random() - 0.5) * 4.5;
        p.angVz = (Math.random() - 0.5) * 4.5;
        c.swayVelZ += (Math.random() - 0.5) * 1.4;
        if (this.callbacks.onSlip) this.callbacks.onSlip(p);
      } else {
        p.chuteDropping = true;
        p.vx = (BOUNDS.chuteDropX - p.x) * 1.2;
        p.vz = (BOUNDS.chuteDropZ - p.z) * 1.2;
        p.vy = -0.8;
      }
    }

    stepPlushiePhysics(dt, settling) {
      const gravity = -12.5;
      const list = this.plushies;

      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.grabbed || p.scored) continue;

        p.vy += gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        p.rotX += p.angVx * dt;
        p.rotY += p.angVy * dt;
        p.rotZ += p.angVz * dt;

        const damp = settling ? 0.86 : Math.pow(0.24, dt);
        p.vx *= damp;
        p.vz *= damp;
        p.angVx *= Math.pow(0.08, dt);
        p.angVy *= Math.pow(0.18, dt);
        p.angVz *= Math.pow(0.08, dt);

        const speed = Math.hypot(p.vx, p.vy, p.vz);
        if (speed < 0.35 && !p.chuteDropping) {
          p.rotX = lerp(p.rotX, 0, Math.min(1, dt * 1.4));
          p.rotZ = lerp(p.rotZ, 0, Math.min(1, dt * 1.4));
        }
      }

      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < list.length; i++) {
          const a = list[i];
          if (a.grabbed || a.scored || a.chuteDropping) continue;
          const ra = a.spec.radius * a.scale;

          for (let j = i + 1; j < list.length; j++) {
            const b = list[j];
            if (b.grabbed || b.scored || b.chuteDropping) continue;
            const rb = b.spec.radius * b.scale;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dz = b.z - a.z;
            const distSq = dx * dx + dy * dy + dz * dz;
            const minDist = (ra + rb) * 0.95;

            if (distSq < minDist * minDist && distSq > 1e-6) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              const nz = dz / dist;
              const overlap = (minDist - dist) * 0.5;

              a.x -= nx * overlap;
              a.y -= ny * overlap;
              a.z -= nz * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;
              b.z += nz * overlap;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const rvz = b.vz - a.vz;
              const vn = rvx * nx + rvy * ny + rvz * nz;
              if (vn < 0) {
                const restitution = settling ? 0.05 : 0.22;
                const jImp = -(1 + restitution) * vn * 0.5;
                a.vx -= nx * jImp;
                a.vy -= ny * jImp;
                a.vz -= nz * jImp;
                b.vx += nx * jImp;
                b.vy += ny * jImp;
                b.vz += nz * jImp;
              }
            }
          }
        }

        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (p.grabbed || p.scored) continue;
          const r = p.spec.radius * p.scale;

          const inChuteXZ = p.x < BOUNDS.chuteMaxX - 0.05 && p.z > BOUNDS.chuteMinZ + 0.05;

          if (inChuteXZ && (p.chuteDropping || p.y < BOUNDS.chuteWallTopY)) {
            p.x = clamp(p.x, BOUNDS.minX + r * 0.7, BOUNDS.chuteMaxX - r * 0.75);
            p.z = clamp(p.z, BOUNDS.chuteMinZ + r * 0.75, BOUNDS.maxZ - r * 0.7);
            if (p.y < BOUNDS.floorY + 0.15) {
              p.scored = true;
              this.spawnCelebration(BOUNDS.chuteDropX, -1.65, BOUNDS.chuteDropZ, p.spec.primary);
              if (this.callbacks.onScore) this.callbacks.onScore(p);
            }
            continue;
          }

          if (p.x < BOUNDS.minX + r) { p.x = BOUNDS.minX + r; p.vx = Math.abs(p.vx) * 0.25; }
          if (p.x > BOUNDS.maxX - r) { p.x = BOUNDS.maxX - r; p.vx = -Math.abs(p.vx) * 0.25; }
          if (p.z < BOUNDS.minZ + r) { p.z = BOUNDS.minZ + r; p.vz = Math.abs(p.vz) * 0.25; }
          if (p.z > BOUNDS.maxZ - r) { p.z = BOUNDS.maxZ - r; p.vz = -Math.abs(p.vz) * 0.25; }

          if (p.y < BOUNDS.floorY + r) {
            p.y = BOUNDS.floorY + r;
            if (p.vy < -1.0) {
              p.vy = -p.vy * 0.18;
            } else {
              p.vy = 0;
            }
            p.vx *= 0.82;
            p.vz *= 0.82;
          }

          if (p.y < BOUNDS.chuteWallTopY + r * 0.4) {
            const penX = (BOUNDS.chuteMaxX + r) - p.x;
            const penZ = p.z - (BOUNDS.chuteMinZ - r);
            if (penX > 0 && penZ > 0) {
              if (penX < penZ) {
                p.x = BOUNDS.chuteMaxX + r;
                p.vx = Math.max(0, p.vx);
              } else {
                p.z = BOUNDS.chuteMinZ - r;
                p.vz = Math.min(0, p.vz);
              }
            }
          }
        }
      }

      if (!settling) {
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i].scored) list.splice(i, 1);
        }
      }
    }

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.vy -= 5.8 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
      }
    }

    getActivePlushieCount() {
      return this.plushies.length;
    }
  }

  NS.ClawGameWorld = ClawGameWorld;
})(window);
