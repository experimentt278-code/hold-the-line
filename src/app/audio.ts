/** Tiny synthesised WebAudio kit. No external files, no network. */
export class Sound {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number, delay = 0): void {
    const c = this.ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, gain: number, delay = 0): void {
    const c = this.ensure();
    if (!c) return;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    // deterministic-enough hiss; sound only, never touches the simulation
    let s = 1234567;
    for (let i = 0; i < n; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      d[i] = ((s / 4294967296) * 2 - 1) * (1 - i / n);
    }
    const src = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = gain;
    src.buffer = buf;
    src.connect(g).connect(c.destination);
    src.start(c.currentTime + delay);
  }

  tick(): void { this.tone(660, 0.05, 'square', 0.04); }
  step(): void { this.tone(220, 0.04, 'triangle', 0.03); }
  smoke(): void { this.noise(0.35, 0.08); this.tone(180, 0.3, 'sine', 0.05, 90); }
  flash(): void { this.tone(1400, 0.12, 'sawtooth', 0.03, 400); }
  ping(): void { this.tone(988, 0.1, 'sine', 0.07); this.tone(1318, 0.14, 'sine', 0.06, undefined, 0.09); }
  good(combo: number): void {
    const base = 440 * Math.pow(2, Math.min(combo, 6) / 12);
    this.tone(base, 0.12, 'triangle', 0.09);
    this.tone(base * 1.5, 0.18, 'triangle', 0.08, undefined, 0.08);
  }
  bad(): void { this.noise(0.25, 0.15); this.tone(140, 0.4, 'sawtooth', 0.12, 50); }
  go(): void { this.tone(880, 0.25, 'square', 0.07); }
  strike(): void { this.tone(1400, 0.16, 'sawtooth', 0.05, 220); this.noise(0.12, 0.06); }
  broke(): void { this.noise(0.4, 0.16); this.tone(120, 0.45, 'sawtooth', 0.13, 40); this.tone(660, 0.2, 'triangle', 0.08, undefined, 0.05); }
  parry(): void { this.tone(1760, 0.09, 'square', 0.07); this.tone(2349, 0.16, 'sine', 0.06, undefined, 0.06); }
  shift(): void { this.tone(520, 0.12, 'triangle', 0.05, 780); }
  boss(): void { this.tone(70, 0.7, 'sawtooth', 0.12, 45); this.noise(0.5, 0.08); }
  fanfare(): void { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.09, undefined, i * 0.12)); }
  win(): void { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.09, undefined, i * 0.1)); }
  over(): void { [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.08, undefined, i * 0.16)); }
}
