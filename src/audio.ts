// Synthesised sound effects via Web Audio API — no audio files required.
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private humLevel = 0;
  muted = false;

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      // soft limiter
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 8;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.humLevel > 0) this.applyHum();
    return this.ctx;
  }

  private applyHum() {
    if (!this.ctx || !this.master) return;
    if (!this.humOsc) {
      this.humOsc = this.ctx.createOscillator();
      this.humOsc.type = 'sawtooth';
      this.humOsc.frequency.value = 58;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 180;
      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0;
      this.humOsc.connect(f);
      f.connect(this.humGain);
      this.humGain.connect(this.master);
      this.humOsc.start();
    }
    if (this.humGain) {
      const target = this.muted ? 0 : Math.min(0.09, this.humLevel * 0.025);
      this.humGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
    }
  }

  /** Call from a user gesture so the AudioContext is allowed to start. */
  unlock() {
    this.ensure();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  private tone(opts: {
    freq: number;
    to?: number;
    type?: OscillatorType;
    dur?: number;
    vol?: number;
    delay?: number;
    attack?: number;
    filter?: number;
  }) {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.muted) return;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.dur ?? 0.15;
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), t0);
    if (opts.to !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    }
    const g = ctx.createGain();
    const vol = opts.vol ?? 0.15;
    const atk = opts.attack ?? 0.006;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node: AudioNode = osc;
    if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.filter;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private noise(opts: { dur?: number; vol?: number; delay?: number; freq?: number; q?: number; type?: BiquadFilterType }) {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.muted) return;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.dur ?? 0.08;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // decaying white noise
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.value = opts.freq ?? 1800;
    f.Q.value = opts.q ?? 0.9;
    const g = ctx.createGain();
    g.gain.value = opts.vol ?? 0.12;
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  ui() {
    this.tone({ freq: 660, to: 880, type: 'triangle', dur: 0.06, vol: 0.08 });
  }
  select() {
    this.tone({ freq: 520, to: 720, type: 'triangle', dur: 0.07, vol: 0.09 });
  }
  deny() {
    this.tone({ freq: 180, to: 120, type: 'sawtooth', dur: 0.16, vol: 0.12, filter: 700 });
    this.tone({ freq: 140, to: 100, type: 'square', dur: 0.14, vol: 0.06, delay: 0.06, filter: 600 });
  }
  place() {
    this.tone({ freq: 170, to: 62, type: 'sine', dur: 0.2, vol: 0.32 });
    this.noise({ dur: 0.07, vol: 0.1, freq: 900, q: 0.7 });
    this.tone({ freq: 620, to: 940, type: 'triangle', dur: 0.1, vol: 0.08, delay: 0.07 });
  }
  upgrade() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone({ freq: n, type: 'triangle', dur: 0.16, vol: 0.12, delay: i * 0.055 }));
    this.tone({ freq: 130, to: 190, type: 'sine', dur: 0.24, vol: 0.14 });
  }
  sell() {
    this.tone({ freq: 700, to: 380, type: 'triangle', dur: 0.14, vol: 0.1 });
    this.tone({ freq: 1040, type: 'sine', dur: 0.1, vol: 0.06, delay: 0.06 });
  }
  shot() {
    this.tone({ freq: 1250, to: 420, type: 'square', dur: 0.085, vol: 0.055, filter: 3200 });
    this.tone({ freq: 1900, to: 700, type: 'sawtooth', dur: 0.06, vol: 0.03, filter: 4000 });
  }
  hit() {
    this.noise({ dur: 0.045, vol: 0.05, freq: 2600, q: 1.4 });
  }
  zap() {
    this.noise({ dur: 0.09, vol: 0.04, freq: 3400, q: 0.7 });
    this.tone({ freq: 240, to: 180, type: 'sawtooth', dur: 0.09, vol: 0.025, filter: 900 });
  }
  pulse() {
    this.tone({ freq: 900, to: 180, type: 'sawtooth', dur: 0.34, vol: 0.11, filter: 2600 });
    this.tone({ freq: 1400, to: 2200, type: 'sine', dur: 0.22, vol: 0.07, delay: 0.02 });
    this.noise({ dur: 0.26, vol: 0.07, freq: 1200, q: 0.5 });
  }
  kill() {
    this.noise({ dur: 0.09, vol: 0.1, freq: 700, q: 0.6 });
    this.tone({ freq: 330, to: 660, type: 'triangle', dur: 0.09, vol: 0.11 });
    this.tone({ freq: 1320, type: 'sine', dur: 0.09, vol: 0.07, delay: 0.07 });
    this.tone({ freq: 1760, type: 'sine', dur: 0.1, vol: 0.055, delay: 0.12 });
  }
  bossKill() {
    this.tone({ freq: 110, to: 55, type: 'sawtooth', dur: 0.6, vol: 0.22, filter: 500 });
    this.noise({ dur: 0.4, vol: 0.16, freq: 500, q: 0.4 });
    [523, 659, 784, 1046, 1318].forEach((n, i) =>
      this.tone({ freq: n, type: 'triangle', dur: 0.24, vol: 0.12, delay: 0.12 + i * 0.07 }),
    );
  }
  breach() {
    this.tone({ freq: 392, type: 'square', dur: 0.18, vol: 0.1, filter: 1400 });
    this.tone({ freq: 311, type: 'square', dur: 0.22, vol: 0.1, filter: 1400, delay: 0.18 });
    this.noise({ dur: 0.2, vol: 0.1, freq: 380, q: 0.6, delay: 0.02 });
  }
  waveStart() {
    // horn call + rising noise sweep
    this.tone({ freq: 196, type: 'sawtooth', dur: 0.75, vol: 0.1, attack: 0.08, filter: 900 });
    this.tone({ freq: 293.66, type: 'sawtooth', dur: 0.75, vol: 0.075, attack: 0.1, filter: 1100 });
    this.tone({ freq: 392, type: 'triangle', dur: 0.6, vol: 0.09, delay: 0.26 });
    this.tone({ freq: 587.33, type: 'triangle', dur: 0.5, vol: 0.075, delay: 0.4 });
    this.noise({ dur: 0.5, vol: 0.05, freq: 600, q: 0.4 });
  }
  bossSpawn() {
    this.tone({ freq: 82, type: 'sawtooth', dur: 1.0, vol: 0.2, attack: 0.1, filter: 420 });
    this.tone({ freq: 123, type: 'square', dur: 0.9, vol: 0.08, attack: 0.15, filter: 600, delay: 0.1 });
    this.noise({ dur: 0.6, vol: 0.08, freq: 260, q: 0.5 });
  }
  waveClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone({ freq: n, type: 'sine', dur: 0.3, vol: 0.12, delay: i * 0.09 }));
    notes.forEach((n, i) => this.tone({ freq: n / 2, type: 'triangle', dur: 0.34, vol: 0.06, delay: i * 0.09 }));
  }
  win() {
    const seq: [number, number][] = [
      [523.25, 0], [659.25, 0.14], [783.99, 0.28], [1046.5, 0.42], [783.99, 0.62], [1046.5, 0.72], [1318.5, 0.86],
    ];
    for (const [f, d] of seq) {
      this.tone({ freq: f, type: 'triangle', dur: 0.4, vol: 0.13, delay: d });
      this.tone({ freq: f / 2, type: 'sine', dur: 0.45, vol: 0.08, delay: d });
    }
  }
  lose() {
    const seq: [number, number][] = [[392, 0], [349.23, 0.2], [311.13, 0.4], [261.63, 0.6]];
    for (const [f, d] of seq) {
      this.tone({ freq: f, to: f * 0.94, type: 'sawtooth', dur: 0.42, vol: 0.11, delay: d, filter: 1100 });
    }
    this.tone({ freq: 98, type: 'sine', dur: 1.1, vol: 0.2, delay: 0.6 });
  }

  /** Low ambient hum whose level follows the number of active firewalls. */
  setHum(level: number) {
    this.humLevel = level;
    // don't create the AudioContext before a user gesture
    if (!this.ctx) return;
    this.applyHum();
    if (this.humGain && this.ctx) {
      const target = this.muted ? 0 : Math.min(0.09, level * 0.025);
      this.humGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
    }
  }
}
