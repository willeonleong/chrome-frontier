/**
 * Surface-Aware Procedural WebAudio Soundscape for Chrome Frontier:
 *  - Gust-reactive desert wind ambience (synced to worldLife wind strength)
 *  - Surface-specific footsteps & hoofbeats ('sand' | 'metal' | 'rock')
 *  - Frontier Dodge whoosh, Horse Whistle, Guiding Wind harmonic breeze, dialogue & Meridian chords
 */
export class FrontierAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.windGain = null;
    this.windFilter = null;
    this.noiseBuf = null;
    this.isIndoor = false;
    this.started = false;
  }

  init() {
    if (this.started || !this.enabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.started = true;

      const bufSize = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuf;
      noise.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 340;
      this.windFilter.Q.value = 1.6;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.025;

      noise.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);
      noise.start();
    } catch {
      this.enabled = false;
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(flag ? 0.025 : 0.0, this.ctx.currentTime, 0.12);
    }
  }

  /** Smoothly muffles desert wind acoustics when Silas steps inside an enterable building interior */
  setIndoor(flag) {
    this.isIndoor = !!flag;
  }

  /** Modulates desert wind ambience in real time with worldLife's gust intensity & indoor acoustics */
  updateWind(strength = 0.55) {
    if (!this.enabled || !this.ctx || !this.windGain || !this.windFilter) return;
    if (!Number.isFinite(strength)) return;
    const s = Math.max(0, Math.min(2.5, strength));
    const now = this.ctx.currentTime;
    const gainMul = this.isIndoor ? 0.30 : 1.0;
    const freqCap = this.isIndoor ? 140 : (240 + s * 360);
    this.windGain.gain.setTargetAtTime((0.015 + s * 0.036) * gainMul, now, 0.25);
    this.windFilter.frequency.setTargetAtTime(freqCap, now, 0.25);
  }

  /** Surface-aware footsteps & hoofbeats: 'sand' | 'metal' | 'rock' */
  playStep(isHorse = false, surface = 'sand') {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (surface === 'metal') {
      // Resonant metallic steel-plate step/clank
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isHorse ? 310 : 240, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.09);
      gain.gain.setValueAtTime(isHorse ? 0.075 : 0.042, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    } else if (surface === 'rock') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(isHorse ? 220 : 175, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.06);
      gain.gain.setValueAtTime(isHorse ? 0.055 : 0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    } else {
      // Soft desert sand thud + subtle sand crunch noise
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isHorse ? 145 : 98, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.075);
      gain.gain.setValueAtTime(isHorse ? 0.068 : 0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    }

    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.11);

    if (surface === 'sand' && this.noiseBuf) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 1400;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(isHorse ? 0.032 : 0.016, now);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
      nSrc.connect(f); f.connect(ng); ng.connect(this.ctx.destination);
      nSrc.start(now); nSrc.stop(now + 0.075);
    }
  }

  playDodge() {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(280, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(f); f.connect(g); g.connect(this.ctx.destination);
    src.start(now); src.stop(now + 0.25);
  }

  playWhistle() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(1680, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.36);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.40);
  }

  playGuidingWind() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 3.2;
      f.frequency.setValueAtTime(320, now);
      f.frequency.exponentialRampToValueAtTime(1100, now + 0.65);
      f.frequency.exponentialRampToValueAtTime(420, now + 1.45);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      src.connect(f); f.connect(g); g.connect(this.ctx.destination);
      src.start(now); src.stop(now + 1.55);
    }
    this.playChime(523.25, 0.75);
  }

  playChime(freq = 587.33, dur = 0.28) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + dur);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  }

  playMeridianChord() {
    if (!this.enabled || !this.ctx) return;
    for (const f of [293.66, 440.0, 587.33, 880.0]) {
      this.playChime(f, 0.9);
    }
  }
}
