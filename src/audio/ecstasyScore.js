/**
 * ORIGINAL ENNIO MORRICONE / "THE ECSTASY OF GOLD"–INSPIRED SPAGHETTI WESTERN SCORE
 * 100% original procedural WebAudio synthesis (zero copyrighted audio, zero cost!).
 *  - Driving A-minor galloping bass ostinato
 *  - Haunting soaring wordless-soprano choir formant melody with canyon echo
 *  - Twanging tremolo western guitar accents
 *  - Deep timpani war drum swells
 *  - Exposes live beatPulse (0..1) to drive hallucinogenic shader, flames & Dali moon!
 */
export class EcstasyScore {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.delay = null;
    this.playing = false;
    this.enabled = true;
    this.timer = null;
    this.step = 0;
    this.beatPulse = 0;
  }

  start() {
    if (this.playing || !this.enabled) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.22;

        // Wide Sergio Leone Canyon Echo Delay
        this.delay = this.ctx.createDelay(1.0);
        this.delay.delayTime.value = 0.36;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.42;
        const dFilter = this.ctx.createBiquadFilter();
        dFilter.type = 'lowpass';
        dFilter.frequency.value = 1800;

        this.delay.connect(dFilter);
        dFilter.connect(fb);
        fb.connect(this.delay);
        dFilter.connect(this.master);
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.master) this.master.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.06);

      this.playing = true;
      this.step = 0;

      // 136 BPM driving 8th-note gallop (~220ms per step)
      if (!this.timer) this.timer = setInterval(() => this._tick(), 220);
    } catch {
      this.playing = false;
    }
  }

  stop() {
    this.playing = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.05);
    }
  }

  setEnabled(flag) {
    this.enabled = !!flag;
    if (!this.enabled) {
      this.stop();
    } else if (this.ctx && !this.playing) {
      this.start();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) this.stop();
    else this.start();
    return this.enabled;
  }

  getBeatPulse() {
    this.beatPulse *= 0.88;
    return this.beatPulse;
  }

  _tick() {
    if (!this.playing || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const s = this.step % 32;
    this.step++;

    // 1. Driving A-minor / F / G / E-minor galloping bass ostinato
    const bassProg = [
      110, 110, 110, 110, 110, 110, 110, 110, // Am
      87.31, 87.31, 87.31, 87.31, 98.0, 98.0, 98.0, 98.0, // F -> G
      110, 110, 110, 110, 110, 110, 110, 110, // Am
      82.41, 82.41, 98.0, 98.0, 110, 110, 110, 110, // Em -> G -> Am
    ];
    this._playGallopBass(now, bassProg[s], s % 2 === 0 ? 0.28 : 0.16);

    // 2. Deep timpani war drum swells on downbeats
    if (s % 4 === 0) {
      this._playTimpani(now, s % 8 === 0 ? 68 : 55);
      this.beatPulse = Math.max(this.beatPulse, s % 8 === 0 ? 1.0 : 0.65);
    }

    // 3. Haunting soaring soprano-choir formant melody (original heroic western theme!)
    const melody = [
      440, 0, 0, 0, 493.88, 0, 523.25, 0,
      587.33, 0, 0, 0, 659.25, 0, 587.33, 0,
      523.25, 0, 493.88, 0, 440, 0, 0, 0,
      659.25, 0, 783.99, 0, 880, 0, 0, 0,
    ];
    if (melody[s] > 0) {
      this._playChoirSoprano(now, melody[s], s === 28 ? 0.95 : 0.56);
      this.beatPulse = Math.max(this.beatPulse, 0.85);
    }

    // 4. Twanging Spaghetti Western tremolo guitar stab
    if (s === 2 || s === 10 || s === 18 || s === 26) {
      this._playWesternTwang(now, s >= 24 ? 329.63 : 220.0);
    }
  }

  _playGallopBass(now, freq, vol) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  _playTimpani(now, freq) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.35, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.34);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  _playChoirSoprano(now, freq, dur) {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const f1 = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 1.004, now);

    // Expressive opera vibrato
    lfo.frequency.value = 5.6;
    lfoGain.gain.value = 4.2;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    // Warm vocal "Aah" formant resonance
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(920, now);
    f1.Q.value = 2.1;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(f1);
    osc2.connect(f1);
    f1.connect(g);
    g.connect(this.master);
    g.connect(this.delay);

    osc1.start(now); osc2.start(now); lfo.start(now);
    osc1.stop(now + dur + 0.04); osc2.stop(now + dur + 0.04); lfo.stop(now + dur + 0.04);
  }

  _playWesternTwang(now, freq) {
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.25);
    f.type = 'bandpass';
    f.frequency.value = 1450;
    f.Q.value = 3.2;
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(f);
    f.connect(g);
    g.connect(this.delay);
    osc.start(now);
    osc.stop(now + 0.38);
  }
}
