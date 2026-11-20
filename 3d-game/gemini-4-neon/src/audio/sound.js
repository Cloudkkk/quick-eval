export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.enabled = true;
    this.musicTimer = null;
    this.stepIndex = 0;
    this.mood = 'day';
    this.isPlayingMusic = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.55 : 0;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.72;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0, this.ctx.currentTime, 0.04);
    }
    if (this.enabled && !this.isPlayingMusic) {
      this.startMusic();
    }
  }

  setMood(mood) {
    this.mood = mood;
  }

  startMusic() {
    if (!this.ensureContext()) return;
    if (this.musicTimer) return;
    this.isPlayingMusic = true;
    const dayScale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const sunsetScale = [440.0, 493.88, 554.37, 659.25, 739.99, 880.0];
    const nightScale = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
    const pattern = [0, 2, 3, 2, 4, 3, 2, 1, 0, 3, 5, 3, 4, 2, 1, 2];
    const bassPattern = [0, -1, 2, -1, 3, -1, 1, -1];

    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const scale = this.mood === 'night' ? nightScale : this.mood === 'sunset' ? sunsetScale : dayScale;
      const noteIdx = pattern[this.stepIndex % pattern.length];
      const freq = scale[noteIdx];

      this._playTone({
        freq,
        type: this.mood === 'night' ? 'sine' : 'triangle',
        duration: this.mood === 'night' ? 0.42 : 0.24,
        volume: this.mood === 'night' ? 0.18 : 0.22,
        target: this.musicGain,
        time: now,
      });

      if (this.stepIndex % 2 === 0) {
        const bassIdx = bassPattern[(this.stepIndex / 2) % bassPattern.length];
        if (bassIdx >= 0) {
          this._playTone({
            freq: scale[bassIdx] * 0.5,
            type: 'sine',
            duration: 0.48,
            volume: 0.2,
            target: this.musicGain,
            time: now,
          });
        }
      }
      this.stepIndex++;
    }, 340);
  }

  _playTone({ freq, endFreq = null, type = 'triangle', duration = 0.18, volume = 0.3, target = null, time = null }) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = time ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(target || this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _playNoiseBurst({ duration = 0.14, freq = 1200, q = 2.0, volume = 0.2 }) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let idx = 0; idx < len; idx++) {
      data[idx] = (Math.random() * 2 - 1) * (1 - idx / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  playClick() {
    this._playTone({ freq: 520, endFreq: 760, type: 'triangle', duration: 0.08, volume: 0.25 });
  }

  playChomp(combo = 1) {
    const pitchBoost = Math.pow(1.06, Math.min(combo, 10));
    this._playTone({ freq: 290 * pitchBoost, endFreq: 580 * pitchBoost, type: 'triangle', duration: 0.11, volume: 0.34 });
    this._playTone({ freq: 540 * pitchBoost, endFreq: 860 * pitchBoost, type: 'sine', duration: 0.13, volume: 0.26, time: (this.ctx?.currentTime || 0) + 0.05 });
  }

  playStar() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((freq, idx) => {
      this._playTone({ freq, type: 'triangle', duration: 0.22, volume: 0.26, time: now + idx * 0.055 });
    });
  }

  playBerry() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    this._playTone({ freq: 440, endFreq: 880, type: 'sine', duration: 0.16, volume: 0.28, time: now });
    this._playTone({ freq: 660, endFreq: 1320, type: 'triangle', duration: 0.18, volume: 0.24, time: now + 0.07 });
  }

  playDonut() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    this._playTone({ freq: 523.25, endFreq: 659.25, type: 'triangle', duration: 0.15, volume: 0.3, time: now });
    this._playTone({ freq: 783.99, endFreq: 1046.5, type: 'sine', duration: 0.22, volume: 0.28, time: now + 0.08 });
  }

  playSplash() {
    this._playNoiseBurst({ duration: 0.15, freq: 1400, q: 1.8, volume: 0.18 });
    this._playTone({ freq: 340, endFreq: 620, type: 'sine', duration: 0.09, volume: 0.12 });
  }

  playPoke(kind) {
    if (kind === 'sheep') {
      this._playTone({ freq: 390, endFreq: 310, type: 'sawtooth', duration: 0.16, volume: 0.12 });
    } else {
      this._playTone({ freq: 260, endFreq: 490, type: 'sine', duration: 0.12, volume: 0.16 });
    }
  }

  playBoost() {
    this._playNoiseBurst({ duration: 0.22, freq: 950, q: 1.2, volume: 0.16 });
  }

  playNearMiss() {
    this._playTone({ freq: 740, endFreq: 1120, type: 'sine', duration: 0.14, volume: 0.2 });
  }

  playBonk() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    this._playTone({ freq: 260, endFreq: 85, type: 'sawtooth', duration: 0.28, volume: 0.34, time: now });
    this._playTone({ freq: 180, endFreq: 62, type: 'triangle', duration: 0.36, volume: 0.36, time: now + 0.08 });
    this._playNoiseBurst({ duration: 0.2, freq: 420, q: 1.1, volume: 0.28 });
  }
}
