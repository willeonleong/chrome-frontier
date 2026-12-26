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

  /** Crisp metallic Steel-Ball / Blade slash whoosh scaled by combo step */
  playSlash(comboStep = 1) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const pitch = comboStep === 3 ? 1.32 : comboStep === 2 ? 1.12 : 1.0;

    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 2.4;
      f.frequency.setValueAtTime(1600 * pitch, now);
      f.frequency.exponentialRampToValueAtTime(380 * pitch, now + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(f); f.connect(g); g.connect(this.ctx.destination);
      src.start(now); src.stop(now + 0.18);
    }

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
    og.gain.setValueAtTime(0.055, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(og); og.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.14);
  }

  /** Hit impact thud + harmonic spark crack */
  playHit(heavy = false, combo = 1) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 180 : 140 + Math.min(combo, 12) * 8, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + (heavy ? 0.18 : 0.11));
    sg.gain.setValueAtTime(heavy ? 0.22 : 0.14, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.20 : 0.12));
    sub.connect(sg); sg.connect(this.ctx.destination);
    sub.start(now); sub.stop(now + 0.21);

    const ring = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime((heavy ? 980 : 720) + Math.min(combo, 10) * 35, now);
    ring.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    rg.gain.setValueAtTime(heavy ? 0.08 : 0.045, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    ring.connect(rg); rg.connect(this.ctx.destination);
    ring.start(now); ring.stop(now + 0.15);
  }

  /** Iconic Phantom Blade Zero Metallic Deflect / Perfect Parry Clang! */
  playParry(perfect = true) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = perfect ? [1174.66, 1760.0, 2637.02] : [659.25, 987.77];
    for (const freq of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + (perfect ? 0.55 : 0.22));
      g.gain.setValueAtTime(perfect ? 0.09 : 0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (perfect ? 0.58 : 0.24));
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 0.62);
    }
    if (perfect) {
      const boom = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(160, now);
      boom.frequency.exponentialRampToValueAtTime(34, now + 0.28);
      bg.gain.setValueAtTime(0.24, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      boom.connect(bg); bg.connect(this.ctx.destination);
      boom.start(now); boom.stop(now + 0.32);
    }
  }

  /** JJBA / Araki Color-Shift Sub-Drop + Harmonic Shimmer */
  playArakiShift() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(220, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.42);
    sg.gain.setValueAtTime(0.20, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    sub.connect(sg); sg.connect(this.ctx.destination);
    sub.start(now); sub.stop(now + 0.48);
    this.playChime(587.33, 0.35);
    this.playChime(880.0, 0.42);
  }

  /** Infinite Rotation / Enemy Defeat Shatter */
  playBreak() {
    if (!this.enabled || !this.ctx) return;
    this.playParry(true);
    this.playChime(523.25, 0.55);
    this.playChime(783.99, 0.65);
    this.playChime(1046.5, 0.75);
  }

  /** Honky-tonk Frontier Saloon Player-Piano arpeggio */
  playPianoRiff() {
    if (!this.enabled || !this.ctx) return;
    const notes = [293.66, 369.99, 440.0, 523.25, 587.33, 523.25, 659.25, 880.0];
    notes.forEach((freq, idx) => {
      const t = this.ctx.currentTime + idx * 0.095;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.006, t); // authentic saloon tack-piano detune!
      g.gain.setValueAtTime(0.065, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g); osc2.connect(g); g.connect(this.ctx.destination);
      osc.start(t); osc2.start(t);
      osc.stop(t + 0.26); osc2.stop(t + 0.26);
    });
  }

  /** Crisp Steel Ball Ricochet metallic harmonic ping */
  playRicochet() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(2420, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.26);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.30);
  }

  /** Style Rank Escalation triad chime */
  playRankUp() {
    if (!this.enabled || !this.ctx) return;
    [587.33, 880.0, 1174.66].forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.065, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.26);
    });
  }

  /** Dramatic Second Wind Meridian surge */
  playSecondWind() {
    if (!this.enabled || !this.ctx) return;
    this.playArakiShift();
    this.playChime(440, 0.7);
    this.playChime(659.25, 0.85);
  }
}
