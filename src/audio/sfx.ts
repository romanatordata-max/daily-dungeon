/**
 * Tiny WebAudio kit. Everything is synthesised — no assets, no loading.
 * Every sound runs through a shared stone-hall reverb, can be panned to where it came from,
 * and sits on top of a living ambience: drips, creaks, distant groans, and (on the way out)
 * a heartbeat and the Keeper's hum.
 */
export type Cue =
  | "step"
  | "splash"
  | "turn"
  | "bump"
  | "hit"
  | "kill"
  | "hurt"
  | "pickup"
  | "chest"
  | "trap"
  | "ability"
  | "relic"
  | "collapse"
  | "win"
  | "lose"
  | "ui"
  // class abilities
  | "brace"
  | "block"
  | "disarm"
  | "fireball"
  | "survey"
  // items
  | "drink"
  | "smoke"
  | "ward"
  | "ember"
  // moments
  | "levelup"
  | "laststand"
  | "maw"
  | "keeperRise"
  | "guardianWake"
  | "windup"
  | "throw"
  | "dart"
  // enemies (spatial)
  | "notice:rat"
  | "notice:bat"
  | "notice:goblin"
  | "notice:skeleton"
  | "notice:guardian"
  | "notice:keeper"
  | "swing";

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private dry: GainNode | null = null;
  private verbSend: GainNode | null = null;
  private bed: GainNode | null = null;
  private bedFilter: BiquadFilterNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timers: number[] = [];
  private keeperGain: GainNode | null = null;
  private keeperPan: StereoPannerNode | null = null;
  private heart = 0;
  enabled = true;
  private started = false;

  init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    try {
      const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = this.enabled ? 0.85 : 0;
      master.connect(ctx.destination);
      this.master = master;

      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      // stone-hall reverb: a generated, darkened 2.4s tail
      const irLen = Math.floor(ctx.sampleRate * 2.4);
      const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const o = ir.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          lp += ((Math.random() * 2 - 1) - lp) * 0.35;
          o[i] = lp * Math.pow(1 - i / irLen, 2.6);
        }
      }
      const verb = ctx.createConvolver();
      verb.buffer = ir;
      const verbOut = ctx.createGain();
      verbOut.gain.value = 0.55;
      verb.connect(verbOut);
      verbOut.connect(master);
      const send = ctx.createGain();
      send.gain.value = 0.4;
      send.connect(verb);
      this.verbSend = send;
      const dry = ctx.createGain();
      dry.gain.value = 1;
      dry.connect(master);
      dry.connect(send);
      this.dry = dry;

      // low drone bed
      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.0;
      const filt = ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.value = 180;
      filt.Q.value = 3;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(filt);
      filt.connect(bedGain);
      bedGain.connect(master);
      src.start();
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 42;
      const og = ctx.createGain();
      og.gain.value = 0.055;
      osc.connect(og);
      og.connect(bedGain);
      osc.start();
      this.bed = bedGain;
      this.bedFilter = filt;
      bedGain.gain.setTargetAtTime(0.5, ctx.currentTime, 2);

      // the Keeper's hum: two detuned low saws through a narrow filter, silent until it's near
      const kg = ctx.createGain();
      kg.gain.value = 0;
      const kp = ctx.createStereoPanner();
      const kf = ctx.createBiquadFilter();
      kf.type = "bandpass";
      kf.frequency.value = 220;
      kf.Q.value = 6;
      for (const f of [55, 58.3, 110.7]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        o.connect(kf);
        o.start();
      }
      kf.connect(kg);
      kg.connect(kp);
      kp.connect(dry);
      this.keeperGain = kg;
      this.keeperPan = kp;

      this.started = true;
      this.loop(() => this.drip(), 3200, 9700);
      this.loop(() => this.distant(), 6000, 15000);
      this.heartLoop();
    } catch {
      this.ctx = null;
    }
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.05);
  }

  /** 0 = calm descent, 1 = the walls are coming down */
  setIntensity(v: number) {
    if (!this.ctx || !this.bedFilter || !this.bed) return;
    this.bedFilter.frequency.setTargetAtTime(150 + v * 520, this.ctx.currentTime, 0.6);
    this.bed.gain.setTargetAtTime(0.45 + v * 0.55, this.ctx.currentTime, 0.6);
  }

  /** 0 = calm, 1 = the collapse or the Keeper is right on you: a heartbeat that quickens. */
  setHeart(urgency: number) {
    this.heart = Math.max(0, Math.min(1, urgency));
  }

  /** The Keeper's hum: distance in tiles (null = gone), and pan -1..1. */
  setKeeper(dist: number | null, pan = 0) {
    if (!this.ctx || !this.keeperGain || !this.keeperPan) return;
    const g = dist === null ? 0 : Math.max(0, 1 - dist / 7) ** 2 * 0.09;
    this.keeperGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.4);
    this.keeperPan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime, 0.2);
  }

  private loop(fn: () => void, min: number, max: number) {
    const go = () => {
      const t = window.setTimeout(() => {
        if (this.enabled) fn();
        go();
      }, min + Math.random() * (max - min));
      this.timers.push(t);
    };
    go();
  }

  private heartLoop() {
    const beat = () => {
      const u = this.heart;
      if (u > 0.05 && this.enabled) {
        const v = 0.05 + u * 0.09;
        this.tone(58, 0.16, v, "sine", 40);
        this.tone(52, 0.14, v * 0.7, "sine", 36, 0.17);
      }
      const t = window.setTimeout(beat, u > 0.05 ? 1100 - u * 600 : 500);
      this.timers.push(t);
    };
    beat();
  }

  /** A voice routed to the hall: optional pan (-1..1) and loudness (0..1). */
  private voice(pan = 0, vol = 1): AudioNode | null {
    const ctx = this.ctx;
    if (!ctx || !this.dry) return null;
    if (pan === 0 && vol === 1) return this.dry;
    const g = ctx.createGain();
    g.gain.value = vol;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p);
    p.connect(this.dry);
    return g;
  }

  private noise(dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1, out?: AudioNode | null, delay = 0, slideTo?: number) {
    const ctx = this.ctx;
    const dest = out ?? this.dry;
    if (!ctx || !this.noiseBuf || !dest) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    const t = ctx.currentTime + delay;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** A slow swell of filtered noise (wind, rumbles, smoke). */
  private swell(dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1, out?: AudioNode | null, slideTo?: number) {
    const ctx = this.ctx;
    const dest = out ?? this.dry;
    if (!ctx || !this.noiseBuf || !dest) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    const t = ctx.currentTime;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType = "sine", slideTo?: number, delay = 0, out?: AudioNode | null) {
    const ctx = this.ctx;
    const dest = out ?? this.dry;
    if (!ctx || !dest) return;
    const o = ctx.createOscillator();
    o.type = type;
    const g = ctx.createGain();
    const t = ctx.currentTime + delay;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private drip() {
    const f = 700 + Math.random() * 900;
    const v = this.voice(Math.random() * 1.6 - 0.8, 0.8);
    this.tone(f, 0.16, 0.035, "sine", f * 0.35, 0, v);
  }

  /** Something far off in the dark: a creak, a groan, a chain, or a draught. */
  private distant() {
    const v = this.voice(Math.random() * 1.8 - 0.9, 0.5);
    const r = Math.random();
    if (r < 0.3) {
      // stone creak
      this.noise(0.9, 0.08, "bandpass", 260, 9, v, 0, 180);
    } else if (r < 0.55) {
      // a groan from somewhere deep
      this.tone(92 + Math.random() * 30, 1.6, 0.03, "sawtooth", 70, 0, v);
      this.tone(96 + Math.random() * 30, 1.5, 0.02, "sawtooth", 66, 0.1, v);
    } else if (r < 0.75) {
      // a chain settling
      for (let k = 0; k < 4; k++) this.tone(1800 + Math.random() * 900, 0.08, 0.012, "triangle", undefined, k * (0.09 + Math.random() * 0.06), v);
    } else {
      // a draught through the halls
      this.swell(3.2, 0.05, "bandpass", 500, 1.5, v, 900);
    }
  }

  /** Play a cue. `pan` (-1 left .. 1 right) and `dist` (tiles) place it in the hall. */
  play(cue: Cue, pan = 0, dist = 0) {
    if (!this.ctx || !this.enabled) return;
    const v = this.voice(pan, dist > 0 ? Math.max(0.15, 1 - dist / 9) : 1);
    switch (cue) {
      case "step":
        this.noise(0.13, 0.16, "lowpass", 340, 1);
        this.tone(88 + Math.random() * 16, 0.09, 0.05, "sine", 55);
        break;
      case "splash":
        this.noise(0.22, 0.14, "bandpass", 1400, 1.2);
        this.noise(0.12, 0.1, "lowpass", 300, 1);
        break;
      case "turn":
        this.noise(0.1, 0.05, "bandpass", 900, 1.4);
        break;
      case "bump":
        this.noise(0.16, 0.2, "lowpass", 200, 1);
        this.tone(60, 0.14, 0.09, "square", 40);
        break;
      case "hit":
        this.noise(0.1, 0.2, "highpass", 2200, 0.8);
        this.tone(420, 0.13, 0.09, "square", 160);
        break;
      case "kill":
        this.noise(0.34, 0.22, "bandpass", 700, 0.6);
        this.tone(220, 0.3, 0.08, "sawtooth", 60);
        break;
      case "hurt":
        this.tone(150, 0.3, 0.16, "sawtooth", 52);
        this.noise(0.24, 0.18, "lowpass", 700, 1);
        break;
      case "pickup":
        this.tone(660, 0.14, 0.07, "triangle");
        this.tone(990, 0.2, 0.06, "triangle", undefined, 0.07);
        this.tone(1320, 0.26, 0.045, "triangle", undefined, 0.14);
        break;
      case "chest":
        this.noise(0.42, 0.13, "bandpass", 420, 5);
        this.tone(180, 0.4, 0.05, "sawtooth", 300);
        break;
      case "trap":
        this.noise(0.09, 0.26, "highpass", 3200, 1);
        this.tone(900, 0.18, 0.09, "square", 180);
        break;
      case "ability":
        this.tone(300, 0.32, 0.09, "sawtooth", 900);
        this.noise(0.3, 0.1, "bandpass", 1500, 2);
        break;
      case "relic":
        this.tone(196, 1.4, 0.1, "sine");
        this.tone(294, 1.2, 0.07, "sine", undefined, 0.05);
        this.tone(392, 1.0, 0.05, "triangle", undefined, 0.1);
        this.noise(1.6, 0.14, "lowpass", 140, 1);
        break;
      case "collapse":
        this.noise(1.1, 0.24, "lowpass", 130, 1);
        this.tone(48, 0.9, 0.12, "sine", 30);
        this.noise(0.5, 0.06, "bandpass", 900, 3, null, 0.25);
        break;
      case "win":
        [262, 330, 392, 523].forEach((f, i) => this.tone(f, 0.9, 0.08, "triangle", undefined, i * 0.13));
        this.swell(2.4, 0.06, "highpass", 3000, 0.7);
        break;
      case "lose":
        [330, 262, 208, 156].forEach((f, i) => this.tone(f, 1.0, 0.09, "sawtooth", undefined, i * 0.18));
        this.noise(1.6, 0.16, "lowpass", 220, 1);
        break;
      case "ui":
        this.tone(520, 0.06, 0.05, "square");
        break;

      // ---- class abilities
      case "brace":
        this.tone(220, 0.25, 0.1, "square", 180);
        this.noise(0.18, 0.18, "bandpass", 1800, 4);
        break;
      case "block":
        this.tone(330, 0.5, 0.1, "triangle", 300);
        this.tone(495, 0.45, 0.06, "triangle", 470);
        this.noise(0.12, 0.25, "highpass", 2600, 1);
        break;
      case "disarm":
        this.tone(1400, 0.05, 0.07, "square");
        this.tone(900, 0.06, 0.06, "square", undefined, 0.08);
        this.noise(0.06, 0.1, "highpass", 4000, 1, null, 0.16);
        break;
      case "fireball":
        this.swell(0.9, 0.22, "bandpass", 300, 1.2, null, 1600);
        this.noise(0.6, 0.2, "lowpass", 600, 1, null, 0.15);
        this.tone(120, 0.6, 0.08, "sawtooth", 50, 0.1);
        break;
      case "survey":
        [880, 1175, 1568, 1760].forEach((f, i) => this.tone(f, 0.9, 0.03, "sine", undefined, i * 0.07));
        this.swell(1.2, 0.04, "highpass", 2400, 1);
        break;

      // ---- items
      case "drink":
        for (let k = 0; k < 3; k++) this.tone(320 + k * 40, 0.12, 0.05, "sine", 260, k * 0.13);
        this.tone(520, 0.5, 0.05, "triangle", 780, 0.42);
        break;
      case "smoke":
        this.noise(0.08, 0.2, "highpass", 2500, 1);
        this.swell(1.6, 0.12, "lowpass", 900, 1, null, 300);
        break;
      case "ward":
        this.tone(660, 1.2, 0.05, "sine");
        this.tone(990, 1.1, 0.04, "sine", undefined, 0.05);
        this.tone(1650, 0.9, 0.02, "sine", undefined, 0.1);
        break;
      case "ember":
        this.noise(0.1, 0.15, "highpass", 3000, 1);
        this.swell(0.8, 0.2, "bandpass", 400, 1, null, 1200);
        break;

      // ---- moments
      case "levelup":
        [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.5, 0.06, "triangle", undefined, i * 0.08));
        break;
      case "laststand":
        this.tone(110, 1.2, 0.14, "sawtooth", 220);
        this.tone(165, 1.2, 0.1, "sawtooth", 330);
        this.noise(0.3, 0.25, "lowpass", 300, 1);
        break;
      case "maw":
        // a low, breathy swell with a minor chord buried in it
        this.swell(2.2, 0.07, "lowpass", 260, 2);
        [73.4, 87.3, 110].forEach((f, i) => this.tone(f, 2.0, 0.035, "sawtooth", f * 0.98, i * 0.06));
        break;
      case "keeperRise":
        this.tone(55, 2.4, 0.12, "sawtooth", 41, 0, v);
        this.tone(58, 2.4, 0.09, "sawtooth", 39, 0.08, v);
        this.swell(2.6, 0.1, "bandpass", 180, 3, v, 90);
        break;
      case "guardianWake":
        this.noise(1.4, 0.2, "lowpass", 110, 1, v);
        this.tone(41, 1.6, 0.16, "sine", 33, 0, v);
        this.tone(82, 1.2, 0.06, "sawtooth", 60, 0.2, v);
        break;
      case "windup":
        this.swell(0.9, 0.12, "bandpass", 160, 4, v, 520);
        break;
      case "throw":
        this.noise(0.4, 0.2, "lowpass", 200, 1, v);
        this.tone(70, 0.5, 0.12, "sine", 40, 0, v);
        break;
      case "dart":
        this.noise(0.12, 0.14, "bandpass", 3200, 6, v);
        break;

      // ---- enemies noticing you, from where they are
      case "notice:rat":
        this.tone(2400, 0.07, 0.05, "square", 3100, 0, v);
        this.tone(2600, 0.06, 0.04, "square", 3300, 0.1, v);
        break;
      case "notice:bat":
        for (let k = 0; k < 3; k++) this.tone(3800 + k * 300, 0.04, 0.03, "sine", 5200, k * 0.07, v);
        break;
      case "notice:goblin":
        this.tone(330, 0.25, 0.07, "sawtooth", 520, 0, v);
        this.tone(440, 0.2, 0.05, "square", 300, 0.18, v);
        break;
      case "notice:skeleton":
        for (let k = 0; k < 5; k++) this.noise(0.04, 0.12, "bandpass", 1600 + k * 120, 8, v, k * 0.05);
        break;
      case "notice:guardian":
        this.noise(1.2, 0.18, "lowpass", 100, 1, v);
        break;
      case "notice:keeper":
        this.tone(55, 1.0, 0.08, "sawtooth", 49, 0, v);
        break;
      case "swing":
        this.noise(0.16, 0.12, "bandpass", 700, 1.5, v, 0, 2200);
        break;
    }
  }

  dispose() {
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.started = false;
  }
}

export const sfx = new Sfx();
