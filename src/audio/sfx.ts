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
  | "notice:worm"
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
  private foot = 1;
  private stepEcho: GainNode | null = null;
  private mawBus: GainNode | null = null;
  enabled = true;
  private started = false;

  init() {
    if (this.started) {
      if (this.ctx && this.ctx.state !== "running" && this.enabled) void this.ctx.resume();
      if (this.silentEl && this.silentEl.paused && this.enabled) void this.silentEl.play().catch(() => undefined);
      return;
    }
    try {
      const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = this.enabled ? 0.85 : 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      comp.attack.value = 0.01;
      comp.release.value = 0.3;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;
      this.unlockIOS();
      if (ctx.state === "suspended") void ctx.resume();
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend();
        else if (this.enabled) void this.ctx.resume();
      });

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

      // a short slap-back echo for footsteps: one repeat or two, darkened, into the hall
      const echoIn = ctx.createGain();
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.19;
      const fb = ctx.createGain();
      fb.gain.value = 0.28;
      const elp = ctx.createBiquadFilter();
      elp.type = "lowpass";
      elp.frequency.value = 700;
      echoIn.connect(delay);
      delay.connect(elp);
      elp.connect(fb);
      fb.connect(delay);
      const eout = ctx.createGain();
      eout.gain.value = 0.45;
      elp.connect(eout);
      eout.connect(master);
      eout.connect(send);
      this.stepEcho = echoIn;

      // Old Maw's voice: dry, plus a long darkening echo that repeats and sinks into a deep hall
      const mawIn = ctx.createGain();
      mawIn.connect(dry);
      const mDelay = ctx.createDelay(2);
      mDelay.delayTime.value = 0.34;
      const mFb = ctx.createGain();
      mFb.gain.value = 0.52;
      const mLp = ctx.createBiquadFilter();
      mLp.type = "lowpass";
      mLp.frequency.value = 1100;
      mawIn.connect(mDelay);
      mDelay.connect(mLp);
      mLp.connect(mFb);
      mFb.connect(mDelay);
      const mOut = ctx.createGain();
      mOut.gain.value = 0.6;
      mLp.connect(mOut);
      mOut.connect(master);
      const mVerb = ctx.createGain();
      mVerb.gain.value = 1.1;
      mawIn.connect(mVerb);
      mOut.connect(mVerb);
      mVerb.connect(verb);
      this.mawBus = mawIn;

      // cave air: a soft band of filtered noise under everything
      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.0;
      const filt = ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = 320;
      filt.Q.value = 0.8;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(filt);
      filt.connect(bedGain);
      bedGain.connect(master);
      src.start();
      this.bed = bedGain;
      this.bedFilter = filt;
      bedGain.gain.setTargetAtTime(0.05, ctx.currentTime, 2);

      // the dungeon hum: two slightly detuned low saws through a slowly breathing filter.
      // The fundamental is felt on headphones; its harmonics (110-330 Hz) carry on phones.
      const hum = ctx.createGain();
      hum.gain.value = 0;
      const hf = ctx.createBiquadFilter();
      hf.type = "lowpass";
      hf.frequency.value = 280;
      hf.Q.value = 2.5;
      for (const f of [55, 55.35, 82.6]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = f > 80 ? 0.35 : 1;
        o.connect(og);
        og.connect(hf);
        o.start();
      }
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lg = ctx.createGain();
      lg.gain.value = 90;
      lfo.connect(lg);
      lg.connect(hf.frequency);
      lfo.start();
      hf.connect(hum);
      hum.connect(master);
      hum.connect(this.verbSend!);
      this.hum = hum;
      this.humFilter = hf;

      this.startMusic();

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
    if (this.silentEl) {
      if (on) void this.silentEl.play().catch(() => undefined);
      else this.silentEl.pause();
    }
  }

  /** 0 = calm descent, 1 = the walls are coming down. In the dungeon this only tightens the hum. */
  setIntensity(v: number) {
    this.intensity = v;
    this.applyScene();
  }

  /** Menus get the score; the dungeon gets the hum and nothing else. */
  setScene(scene: "menu" | "dungeon") {
    if (this.scene === scene) return;
    this.scene = scene;
    if (scene === "menu" && this.ctx) {
      // restart the score cleanly on the next bar
      const t = this.ctx.currentTime + 0.2;
      this.nextChord = this.nextBell = this.nextBeat = t;
      this.chordIdx = 0;
    }
    this.applyScene();
  }

  private scene: "menu" | "dungeon" = "menu";
  private hum: GainNode | null = null;
  private humFilter: BiquadFilterNode | null = null;

  private applyScene() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dungeon = this.scene === "dungeon";
    const v = dungeon ? this.intensity : 0;
    this.musicBus?.gain.setTargetAtTime(dungeon ? 0 : 1, t, dungeon ? 0.8 : 2.5);
    this.hum?.gain.setTargetAtTime(dungeon ? 0.09 + v * 0.05 : 0, t, dungeon ? 2 : 0.8);
    this.humFilter?.frequency.setTargetAtTime(280 + v * 220, t, 1.2);
    this.bedFilter?.frequency.setTargetAtTime(320 + v * 500, t, 0.6);
    this.bed?.gain.setTargetAtTime(dungeon ? 0.05 + v * 0.05 : 0.03, t, 0.6);
    if (this.padFilter) this.padFilter.frequency.setTargetAtTime(1400, t, 1.5);
    if (this.pulseBus) this.pulseBus.gain.setTargetAtTime(0, t, 0.8);
  }

  /**
   * Old Maw talks the way Banjo's Gruntilda or an Animal Crossing villager does: one deep,
   * grumbling "blah" per word, falling as the line goes on. Vowel formants keep it audible on phones.
   */
  mawSpeak(text: string) {
    const ctx = this.ctx;
    if (!ctx || !this.dry || !this.enabled) return;
    const words = text.split(/\s+/).filter(Boolean).slice(0, 18);
    let t = ctx.currentTime + 0.05;
    const n = words.length;
    words.forEach((w, i) => {
      const syl = w.replace(/[^a-z]/gi, "").length > 6 ? 2 : 1;
      for (let k = 0; k < syl; k++) {
        const contour = 1.12 - (i / Math.max(1, n - 1)) * 0.28;
        this.blah(t, 64 * contour * (0.93 + Math.random() * 0.14), i === n - 1 && k === syl - 1);
        t += 0.12 + Math.random() * 0.05;
      }
      if (/[.,!?;:—]$/.test(w)) t += 0.22;
    });
    // a low breath under the whole line
    this.swell(Math.min(3, t - ctx.currentTime + 0.4), 0.04, "lowpass", 220, 2);
  }

  private blah(t: number, f0: number, last: boolean) {
    const ctx = this.ctx!;
    const dur = last ? 0.32 : 0.15;
    const src = ctx.createOscillator();
    src.type = "sawtooth";
    src.frequency.setValueAtTime(f0 * 1.06, t);
    src.frequency.exponentialRampToValueAtTime(f0 * (last ? 0.82 : 0.96), t + dur);
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.value = f0 / 2;
    // "bl" -> "ah": the first formant opens up as the mouth does
    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass";
    f1.Q.value = 5;
    f1.frequency.setValueAtTime(300, t);
    f1.frequency.linearRampToValueAtTime(720, t + 0.045);
    f1.frequency.linearRampToValueAtTime(600, t + dur);
    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass";
    f2.Q.value = 7;
    f2.frequency.setValueAtTime(900, t);
    f2.frequency.linearRampToValueAtTime(1150, t + 0.05);
    const g2 = ctx.createGain();
    g2.gain.value = 0.5;
    // the grumble: a fast wobble in the throat
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.9, t + 0.018);
    env.gain.setValueAtTime(0.82, t + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const trem = ctx.createOscillator();
    trem.frequency.value = 26 + Math.random() * 6;
    const tg = ctx.createGain();
    tg.gain.value = 0.22;
    trem.connect(tg);
    tg.connect(env.gain);
    src.connect(f1);
    src.connect(f2);
    f2.connect(g2);
    f1.connect(env);
    g2.connect(env);
    const sg = ctx.createGain();
    sg.gain.value = 0.12;
    sub.connect(sg);
    sg.connect(env);
    env.connect(this.mawBus ?? this.dry!);
    for (const o of [src, sub, trem]) {
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }

  // ------------------------------------------------------------------ music
  // A generative score, all synthesised. Descent: slow minor pads, a low bass and a music box
  // in the dark. Ascent: the harmony turns (a flat second creeps in), the filter opens and a
  // drum and an arpeggio start driving you up the ladder. Kept in the 100 Hz - 2 kHz range so
  // phone speakers carry it.
  private intensity = 0;
  private musicBus: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private pulseBus: GainNode | null = null;
  private nextChord = 0;
  private nextBell = 0;
  private nextBeat = 0;
  private chordIdx = 0;
  private beatIdx = 0;
  private bellNote = 4;
  private chord: number[] = [];

  private static readonly CALM = [
    [50, 57, 60, 65], // Dm(add11)
    [46, 53, 57, 62], // Bb maj7
    [43, 50, 55, 58], // Gm
    [45, 52, 57, 61], // A
  ];
  private static readonly DREAD = [
    [50, 57, 62, 65], // Dm
    [51, 58, 63, 67], // Eb: the flat second
    [50, 57, 62, 65], // Dm
    [48, 55, 60, 63], // Cm
  ];
  private static readonly BELLS = [74, 77, 79, 81, 84, 86, 89, 91, 93]; // D minor pentatonic

  private hz(m: number) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  private startMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.verbSend) return;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(this.master);
    bus.connect(this.verbSend);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 3);
    this.musicBus = bus;
    const pf = ctx.createBiquadFilter();
    pf.type = "lowpass";
    pf.frequency.value = 1400;
    pf.Q.value = 0.6;
    pf.connect(bus);
    this.padFilter = pf;
    const pulse = ctx.createGain();
    pulse.gain.value = 0;
    pulse.connect(bus);
    this.pulseBus = pulse;
    const t0 = ctx.currentTime + 0.3;
    this.nextChord = t0;
    this.nextBell = t0 + 3;
    this.nextBeat = t0;
    const tick = () => {
      this.schedule();
      this.timers.push(window.setTimeout(tick, 120));
    };
    tick();
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || this.scene !== "menu") return;
    const ahead = ctx.currentTime + 0.5;
    const dread = false; // the climb score is retired: the dungeon has only its hum
    const len = dread ? 4.6 : 9.2; // seconds per chord

    while (this.nextChord < ahead) {
      const prog = dread ? Sfx.DREAD : Sfx.CALM;
      this.chord = prog[this.chordIdx % prog.length];
      this.pad(this.chord.map((n) => n + 12), this.nextChord, len);
      this.bass(this.chord[0], this.nextChord, len);
      this.chordIdx++;
      this.nextChord += len;
    }
    while (this.nextBell < ahead) {
      // a slow random walk along the scale, so the bells feel like a tune rather than noise
      const step = [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)];
      this.bellNote = Math.max(0, Math.min(Sfx.BELLS.length - 1, this.bellNote + step));
      if (!dread || Math.random() < 0.5) this.bell(Sfx.BELLS[this.bellNote], this.nextBell, (Math.random() * 2 - 1) * 0.6);
      this.nextBell += dread ? 0.9 + Math.random() * 1.4 : 1.8 + Math.random() * 3.2;
    }
    const beat = 60 / 104;
    while (this.nextBeat < ahead) {
      if (dread && this.chord.length) {
        const i = this.beatIdx % 8;
        if (i === 0 || i === 3 || i === 4) this.drum(this.nextBeat, i === 0 ? 1 : 0.7);
        const arp = [0, 2, 3, 2, 1, 2, 3, 2];
        this.pluck(this.chord[arp[i]] + 24, this.nextBeat);
        if (i % 2 === 1) this.tick(this.nextBeat);
      }
      this.beatIdx++;
      this.nextBeat += beat / 2;
    }
  }

  /** A slow pad: each chord tone as two detuned saws, swelling in and out. */
  private pad(notes: number[], t: number, len: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.035, t + Math.min(2.6, len * 0.3));
    g.gain.setValueAtTime(0.035, t + len * 0.75);
    g.gain.linearRampToValueAtTime(0, t + len + 1.2);
    g.connect(this.padFilter!);
    for (const n of notes) {
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = det < 0 ? "sawtooth" : "triangle";
        o.frequency.value = this.hz(n);
        o.detune.value = det;
        o.connect(g);
        o.start(t);
        o.stop(t + len + 1.3);
      }
    }
  }

  /** The bass: a triangle an octave down with a little body, so phones still hear the root. */
  private bass(note: number, t: number, len: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06, t + 1.2);
    g.gain.setValueAtTime(0.06, t + len * 0.8);
    g.gain.linearRampToValueAtTime(0, t + len + 0.6);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    g.connect(f);
    f.connect(this.musicBus!);
    for (const [mul, type] of [[1, "triangle"], [2, "triangle"], [3, "sine"]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = this.hz(note) * mul;
      o.connect(g);
      o.start(t);
      o.stop(t + len + 0.7);
    }
  }

  /** A music-box bell: a little FM, a long ring, wet in the hall. */
  private bell(note: number, t: number, pan: number) {
    const ctx = this.ctx!;
    const f = this.hz(note);
    const car = ctx.createOscillator();
    car.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f * 3.5;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.2, t);
    mg.gain.exponentialRampToValueAtTime(1, t + 1.6);
    mod.connect(mg);
    mg.connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 2.8);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    car.connect(g);
    g.connect(p);
    p.connect(this.musicBus!);
    car.start(t);
    mod.start(t);
    car.stop(t + 2.9);
    mod.stop(t + 2.9);
  }

  /** A short plucked arpeggio note for the climb. */
  private pluck(note: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = this.hz(note);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.03, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.25);
    o.connect(f);
    f.connect(g);
    g.connect(this.pulseBus!);
    o.start(t);
    o.stop(t + 0.3);
  }

  /** A floor tom: a pitch drop with a click on top, so it reads on small speakers. */
  private drum(t: number, v: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g);
    g.connect(this.pulseBus!);
    o.start(t);
    o.stop(t + 0.4);
    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const nf = ctx.createBiquadFilter();
      nf.type = "bandpass";
      nf.frequency.value = 1800;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.05 * v, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(this.pulseBus!);
      n.start(t, Math.random());
      n.stop(t + 0.05);
    }
  }

  /** A dry stick on the off-beat. */
  private tick(t: number) {
    const ctx = this.ctx!;
    if (!this.noiseBuf) return;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const nf = ctx.createBiquadFilter();
    nf.type = "highpass";
    nf.frequency.value = 3000;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.025, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    n.connect(nf);
    nf.connect(ng);
    ng.connect(this.pulseBus!);
    n.start(t, Math.random());
    n.stop(t + 0.04);
  }

  /**
   * iPhones play Web Audio through the "ambient" channel, which the silent switch mutes.
   * Asking for the playback session (Safari 16.4+), and playing a looping silent <audio> clip
   * for older versions, moves it to the media channel like a video would.
   */
  private unlockIOS() {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) nav.audioSession.type = "playback";
    } catch {
      /* not supported */
    }
    try {
      const rate = 8000, n = rate / 2;
      const bytes = new Uint8Array(44 + n * 2);
      const v = new DataView(bytes.buffer);
      const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      str(36, "data"); v.setUint32(40, n * 2, true);
      const el = document.createElement("audio");
      el.src = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      el.loop = true;
      el.setAttribute("playsinline", "");
      void el.play().catch(() => undefined);
      this.silentEl = el;
    } catch {
      /* fine */
    }
  }
  private silentEl: HTMLAudioElement | null = null;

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
      case "step": {
        // one padded thud. Pitched where phone speakers can play it (a falling 170 -> 80 Hz body
        // and a muffled knock around 250-500 Hz), with a faint echo off the stone.
        const side = (this.foot = -this.foot) * 0.1;
        const fv = this.voice(side, 1);
        const out = this.stepEcho ?? fv;
        this.tone(165 + Math.random() * 15, 0.13, 0.42, "sine", 78, 0, fv);
        this.tone(260 + Math.random() * 20, 0.05, 0.1, "triangle", 160, 0, fv);
        this.noise(0.08, 0.32, "lowpass", 520 + Math.random() * 80, 0.9, fv, 0.002);
        this.tone(165, 0.1, 0.11, "sine", 78, 0, out);
        this.noise(0.07, 0.05, "lowpass", 520, 0.9, out, 0.002);
        break;
      }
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
        // the voice itself is mawSpeak(text); this is only the rumble when there are no words
        this.swell(1.6, 0.06, "lowpass", 240, 2);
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
      case "notice:worm":
        this.noise(0.5, 0.2, "lowpass", 260, 2, v);
        this.tone(90, 0.45, 0.09, "sawtooth", 60, 0.05, v);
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
