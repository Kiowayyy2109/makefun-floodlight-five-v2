// Floodlight Five — tiny synthesized sound kit (WebAudio, no audio files).
// One job: whistles, kicks and crowd swells, all generated.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  tone(freq, dur, type = 'square', vol = 0.5, slideTo = null) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur);
  }

  noise(dur, vol = 0.4, freq = 800, q = 0.8) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
  }

  kick(power = 0.5) { this.tone(120, 0.09, 'sine', 0.4 + power * 0.4, 45); }
  bounce() { this.tone(220, 0.05, 'sine', 0.18, 110); }
  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      setTimeout(() => { this.tone(2350, 0.16, 'square', 0.16, 2250); this.noise(0.16, 0.05, 2400, 4); }, i * 220);
    }
  }
  cheer() {
    this.noise(1.4, 0.5, 900, 0.4);
    this.noise(1.1, 0.3, 1400, 0.5);
    this.tone(523, 0.5, 'triangle', 0.12);
    this.tone(659, 0.6, 'triangle', 0.12);
    this.tone(784, 0.8, 'triangle', 0.12);
  }
  groan() { this.tone(320, 0.5, 'sawtooth', 0.08, 180); this.noise(0.6, 0.16, 500, 0.5); }
}
