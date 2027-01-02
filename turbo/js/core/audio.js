// Procedural Web Audio sound engine: per-class engine synth, tire screech, nitro jet, impacts, and arcade fanfares.

export class SoundEngine {
  constructor(initialMute = false) {
    this.muted = initialMute;
    this.ctx = null;
    this.master = null;
    this.engOsc1 = null;
    this.engOsc2 = null;
    this.engGain = null;
    this.engFilter = null;
    this.screechGain = null;
    this.screechFilter = null;
    this.nitroGain = null;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      const ctx = new AC();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.master = master;

      // Dual-oscillator engine synth
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const engGain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 2.2;
      engGain.gain.value = 0;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(engGain);
      engGain.connect(master);
      osc1.start();
      osc2.start();

      this.engOsc1 = osc1;
      this.engOsc2 = osc2;
      this.engFilter = filter;
      this.engGain = engGain;

      // Shared white noise buffer for tire screech & nitro jet
      const buf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = buf;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1450;
      screechFilter.Q.value = 5.5;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;
      screechSrc.connect(screechFilter).connect(screechGain).connect(master);
      screechSrc.start();
      this.screechFilter = screechFilter;
      this.screechGain = screechGain;

      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = buf;
      nitroSrc.loop = true;
      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 520;
      nitroFilter.Q.value = 1.1;
      const nitroGain = ctx.createGain();
      nitroGain.gain.value = 0;
      nitroSrc.connect(nitroFilter).connect(nitroGain).connect(master);
      nitroSrc.start();
      this.nitroGain = nitroGain;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  updateContinuous(vehicle, active) {
    if (!this.ctx || !this.engGain) return;
    const now = this.ctx.currentTime;
    if (!active || !vehicle) {
      this.engGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const base = vehicle.phys.enginePitchBase || 70;
    const gearMod = (vehicle.speed % 24) / 24;
    const rpmHz = base + vehicle.speed * 1.9 + gearMod * 26 + (vehicle.nitroOn ? 40 : 0);

    this.engOsc1.type = vehicle.phys.engineWave || 'sawtooth';
    this.engOsc1.frequency.setTargetAtTime(rpmHz, now, 0.05);
    this.engOsc2.frequency.setTargetAtTime(rpmHz * 0.502, now, 0.05);
    this.engFilter.frequency.setTargetAtTime(260 + vehicle.speed * 11 + (vehicle.nitroOn ? 500 : 0), now, 0.05);
    this.engGain.gain.setTargetAtTime(0.11 + Math.min(0.08, vehicle.speed * 0.001), now, 0.06);

    const screech = vehicle.grounded && vehicle.drifting ? Math.min(0.14, vehicle.speed * 0.0025) : 0;
    this.screechGain.gain.setTargetAtTime(screech, now, 0.05);
    this.screechFilter.frequency.setTargetAtTime(1200 + vehicle.driftCharge * 220, now, 0.05);

    const jet = vehicle.flameIntensity > 0.1 ? 0.24 * vehicle.flameIntensity : 0;
    this.nitroGain.gain.setTargetAtTime(jet, now, 0.05);
  }

  tone(freq, dur = 0.14, vol = 0.22, type = 'triangle', toFreq = freq, delay = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  playClick() {
    this.tone(540, 0.065, 0.14, 'triangle', 720);
  }

  playCountdown(go = false) {
    if (go) {
      this.tone(880, 0.34, 0.28, 'triangle', 1046);
      this.tone(440, 0.25, 0.18, 'sawtooth', 523);
    } else {
      this.tone(440, 0.15, 0.22, 'triangle', 440);
    }
  }

  playNitro() {
    this.tone(180, 0.26, 0.26, 'sawtooth', 520);
    this.tone(90, 0.3, 0.28, 'sine', 48);
  }

  playDriftBoost(tier) {
    const base = 440 + tier * 110;
    this.tone(base, 0.11, 0.22, 'triangle', base * 1.25, 0);
    this.tone(base * 1.5, 0.18, 0.24, 'triangle', base * 1.8, 0.07);
  }

  playBoostPad() {
    this.tone(520, 0.12, 0.2, 'sine', 960, 0);
    this.tone(780, 0.18, 0.2, 'triangle', 1320, 0.06);
  }

  playRampLaunch(zeroG = false) {
    this.tone(zeroG ? 320 : 210, 0.28, 0.22, 'sine', zeroG ? 920 : 540);
  }

  playImpact(strength = 0.5) {
    const v = Math.min(0.42, 0.14 + strength * 0.26);
    this.tone(135, 0.18, v, 'sine', 42);
    this.tone(420, 0.08, v * 0.45, 'square', 110);
  }

  playLap(finalLap = false) {
    const notes = finalLap ? [587, 740, 880, 1175] : [523, 659, 784];
    notes.forEach((n, i) => this.tone(n, 0.22, 0.22, 'triangle', n, i * 0.09));
  }

  playFinish(won = true) {
    const notes = won ? [523, 659, 784, 1046, 1318] : [440, 392, 349, 330];
    notes.forEach((n, i) => this.tone(n, 0.28, 0.26, 'triangle', n, i * 0.11));
  }
}
