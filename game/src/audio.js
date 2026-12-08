// Synthesised match audio: whistle, kicks, posts and a reacting crowd. No audio files.
export class MatchAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2; }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 520; filter.Q.value = 0.45;
    this.crowdGain = this.ctx.createGain(); this.crowdGain.gain.value = 0.028;
    src.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
    src.start();
  }
  tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination); osc.start(t); osc.stop(t + dur);
  }
  kick(power = 0.5) { this.tone(92 + power * 50, 0.13, 'sine', 0.16, -55); }
  whistle(long = false) {
    if (!this.ctx || this.muted) return;
    const n = long ? 3 : 1;
    for (let i = 0; i < n; i++) setTimeout(() => this.tone(2350, long ? 0.42 : 0.22, 'square', 0.035, 180), i * 480);
  }
  post() { this.tone(1180, 0.5, 'triangle', 0.14, -260); }
  cheer() {
    if (!this.ctx || this.muted || !this.crowdGain) return;
    const t = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(t);
    this.crowdGain.gain.setValueAtTime(0.22, t);
    this.crowdGain.gain.exponentialRampToValueAtTime(0.03, t + 2.8);
    [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'triangle', 0.07), i * 110));
  }
  toggleMute() { this.muted = !this.muted; if (this.crowdGain) this.crowdGain.gain.value = this.muted ? 0 : 0.028; return this.muted; }
}
