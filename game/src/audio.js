// Synthesized sound for Lantern Sky Courier. No audio files: a
// soft burner hum that follows airspeed, wind that rises with the
// crosswind, and small chimes, thuds and fanfares built from
// oscillators. Everything starts on the first user gesture, as
// browsers require, and M mutes the lot.

export class CourierAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.windGain = null;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(this.ctx.destination);
    this.startBurner();
    this.startWind();
  }

  startBurner() {
    const ctx = this.ctx;
    this.engine = ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engine.frequency.value = 62;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(filter).connect(this.engineGain).connect(this.master);
    this.engine.start();
  }

  startWind() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brown-ish, soft
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    source.connect(filter).connect(this.windGain).connect(this.master);
    source.start();
  }

  // Called every frame while flying; silent on the title screen.
  followFlight(speed, wind, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const hum = flying ? 0.028 + speed / 2400 : 0;
    this.engineGain.gain.setTargetAtTime(hum, t, 0.12);
    this.engine.frequency.setTargetAtTime(48 + speed * 0.85, t, 0.12);
    const rush = flying ? 0.012 + Math.abs(wind) / 260 + speed / 4200 : 0;
    this.windGain.gain.setTargetAtTime(rush, t, 0.2);
  }

  tone(freq, at, dur, type = 'sine', gain = 0.16) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    osc.connect(env).connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  cue(name) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (name === 'chime') {
      this.tone(880, now, 0.5, 'sine', 0.18);
      this.tone(1318, now + 0.09, 0.65, 'sine', 0.14);
    } else if (name === 'miss') {
      this.tone(392, now, 0.3, 'triangle', 0.12);
      this.tone(330, now + 0.14, 0.4, 'triangle', 0.1);
    } else if (name === 'thud') {
      this.tone(74, now, 0.35, 'sine', 0.34);
      this.tone(52, now + 0.03, 0.45, 'triangle', 0.26);
    } else if (name === 'win') {
      [523, 659, 784, 1046].forEach((f, i) => this.tone(f, now + i * 0.14, 0.8, 'triangle', 0.16));
    } else if (name === 'crash') {
      this.tone(196, now, 0.7, 'sawtooth', 0.1);
      this.tone(98, now + 0.1, 1.1, 'sine', 0.3);
    } else if (name === 'click') {
      this.tone(660, now, 0.12, 'triangle', 0.1);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }
}
