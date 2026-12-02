// Sound, synthesized live with WebAudio — no audio files. An engine hum
// that rises with speed, a skid hiss when the tyres let go, countdown beeps
// and a little finish fanfare. Everything is guarded: if the browser refuses
// audio, the game plays on silently.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.skidGain = null;
    this._engineOn = false;
  }

  // Call from a user gesture (a key press or a click) — browsers only let
  // audio start after one.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._buildEngineLoop();
      this._buildSkidLoop();
    } catch {
      this.ctx = null;
    }
  }

  _buildEngineLoop() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60;
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineOsc2.frequency.value = 30;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    this.engineOsc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);
    this.engineOsc.start();
    this.engineOsc2.start();
  }

  _buildSkidLoop() {
    const ctx = this.ctx;
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 1.2;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    src.connect(filter);
    filter.connect(this.skidGain);
    this.skidGain.connect(ctx.destination);
    src.start();
  }

  // Called every frame while racing: engine pitch follows speed, the skid
  // hiss follows drifting or scraping the wall. The engine idles quietly
  // on the menu so the first note is never a surprise.
  update(speedKmh, drifting, scraping, racing) {
    if (!this.ctx || this.muted) {
      if (this.engineGain) this.engineGain.gain.value = 0;
      if (this.skidGain) this.skidGain.gain.value = 0;
      return;
    }
    const on = racing && speedKmh > 2;
    if (this.engineOsc) {
      this.engineOsc.frequency.value = 55 + speedKmh * 1.15;
      this.engineOsc2.frequency.value = 28 + speedKmh * 0.6;
    }
    if (this.engineGain) {
      const target = on ? 0.045 + (speedKmh / 240) * 0.035 : 0;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
    if (this.skidGain) {
      const target = drifting || scraping ? 0.06 : 0;
      this.skidGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
  }

  beep(freq, duration, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    } catch {
      // A beep is garnish; never let it break the race.
    }
  }

  countdownTick(final) {
    this.beep(final ? 880 : 440, final ? 0.5 : 0.18);
  }

  finishFanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.35, i * 0.14));
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
