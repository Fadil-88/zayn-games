export class SoundFX {
  constructor(muted = false) {
    this.ctx = null;
    this.muted = muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  _ready() {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return null;
    return this.ctx;
  }

  _tone(freqStart, freqEnd, dur, type = "sine", gainVal = 0.12, delay = 0) {
    const ctx = this._ready();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainVal, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, gainVal = 0.1, filterFreq = 1200, filterType = "lowpass", delay = 0) {
    const ctx = this._ready();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.value = filterFreq;
    const g = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  click() {
    this._tone(520, 680, 0.055, "triangle", 0.09);
  }

  countdown(final = false) {
    if (final) {
      this._tone(587.33, 587.33, 0.09, "triangle", 0.14);
      this._tone(880, 1174.66, 0.24, "triangle", 0.16, 0.06);
    } else {
      this._tone(440, 415, 0.11, "triangle", 0.11);
    }
  }

  shoot() {
    this._tone(420, 110, 0.11, "square", 0.08);
    this._noise(0.08, 0.07, 1800, "bandpass");
  }

  bounce() {
    this._tone(640, 820, 0.06, "sine", 0.07);
  }

  explode() {
    this._tone(160, 42, 0.34, "sawtooth", 0.14);
    this._noise(0.32, 0.18, 700, "lowpass");
  }

  bump(intensity = 0.6) {
    const amp = Math.min(1, Math.max(0.2, intensity));
    this._tone(180 + amp * 120, 65, 0.12, "triangle", 0.08 + amp * 0.1);
    this._noise(0.06, 0.04 + amp * 0.06, 900, "lowpass");
  }

  splash() {
    this._noise(0.34, 0.13, 1400, "bandpass");
    this._tone(320, 140, 0.22, "sine", 0.09);
  }

  boost() {
    this._tone(240, 680, 0.18, "sawtooth", 0.07);
    this._tone(360, 920, 0.2, "triangle", 0.06, 0.03);
  }

  lap() {
    this._tone(523.25, 523.25, 0.09, "triangle", 0.1);
    this._tone(659.25, 659.25, 0.09, "triangle", 0.1, 0.08);
    this._tone(783.99, 783.99, 0.18, "triangle", 0.12, 0.16);
  }

  kick() {
    this._tone(220, 80, 0.11, "triangle", 0.16);
    this._noise(0.05, 0.08, 1100, "lowpass");
  }

  goal() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, f, 0.18, "triangle", 0.13, i * 0.07));
    this._noise(0.25, 0.08, 2200, "highpass", 0.08);
  }

  eat() {
    this._tone(520, 880, 0.09, "sine", 0.1);
  }

  launch() {
    this._tone(180, 520, 0.14, "triangle", 0.12);
    this._noise(0.07, 0.06, 1500, "bandpass");
  }

  zap() {
    this._tone(240, 95, 0.22, "sawtooth", 0.12);
  }

  ding() {
    this._tone(880, 1046.5, 0.14, "sine", 0.12);
  }

  winFanfare() {
    const melody = [
      [523.25, 0, 0.14],
      [659.25, 0.11, 0.14],
      [783.99, 0.22, 0.14],
      [1046.5, 0.34, 0.42],
      [783.99, 0.56, 0.14],
      [1046.5, 0.7, 0.5],
    ];
    for (const [f, d, len] of melody) {
      this._tone(f, f, len, "triangle", 0.13, d);
    }
  }
}
