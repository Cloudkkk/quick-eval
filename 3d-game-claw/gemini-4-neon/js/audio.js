(function (global) {
  'use strict';

  const NS = (global.StereoClaw = global.StereoClaw || {});

  class ArcadeAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    ensureCtx() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, slideTo = null) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    playDrop() {
      this.tone(420, 0.16, 'triangle', 0.12, 0, 190);
      this.tone(240, 0.25, 'sine', 0.07, 0.12, 130);
    }

    playGrab(caught) {
      this.tone(320, 0.08, 'square', 0.06, 0, 220);
      if (caught) {
        this.tone(523.25, 0.12, 'triangle', 0.11, 0.06);
        this.tone(659.25, 0.16, 'triangle', 0.11, 0.15);
      } else {
        this.tone(220, 0.18, 'triangle', 0.08, 0.06, 150);
      }
    }

    playSlip() {
      this.tone(440, 0.18, 'sawtooth', 0.07, 0, 220);
      this.tone(260, 0.26, 'triangle', 0.09, 0.14, 130);
    }

    playWin(isRare = false) {
      const notes = isRare
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.tone(n, 0.22, 'triangle', 0.14, idx * 0.09);
        this.tone(n * 0.5, 0.22, 'sine', 0.07, idx * 0.09);
      });
    }

    playCalibrate() {
      this.tone(587.33, 0.08, 'sine', 0.09, 0);
      this.tone(880, 0.12, 'sine', 0.09, 0.07);
    }

    playRestock() {
      this.tone(392, 0.09, 'triangle', 0.09, 0);
      this.tone(523.25, 0.10, 'triangle', 0.09, 0.08);
      this.tone(659.25, 0.14, 'triangle', 0.09, 0.16);
    }
  }

  NS.ArcadeAudio = ArcadeAudio;
})(window);
