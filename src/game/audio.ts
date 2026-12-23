// Procedural Web Audio API synthesizer for warm tactile cooking foley & classical piano BGM
import { PIANO_TRACKS } from './music';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private pianoBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sizzleSource: AudioBufferSourceNode | null = null;
  private sizzleFilter: BiquadFilterNode | null = null;
  private sizzleGain: GainNode | null = null;
  private sizzleLevel = 0;

  private muted = false;
  private musicMuted = false;
  private musicTimer: number | null = null;
  private trackIdx = SoundEngine.loadTrack();
  private evIdx = 0;
  private loopIdx = 0;
  private loopStart = 0;

  private static loadTrack(): number {
    try {
      const raw = localStorage.getItem('btet-track');
      const v = Number(raw);
      if (raw !== null && Number.isInteger(v) && v >= 0 && v < PIANO_TRACKS.length) return v;
    } catch { /* ignore */ }
    const x = PIANO_TRACKS.findIndex((t) => t.group === 'xmas');
    return x >= 0 ? x : 0;
  }

  private saveTrack(): void {
    try { localStorage.setItem('btet-track', String(this.trackIdx)); } catch { /* ignore */ }
  }

  private nextInGroup(i: number): number {
    const g = PIANO_TRACKS[i].group;
    for (let k = 1; k <= PIANO_TRACKS.length; k++) {
      const j = (i + k) % PIANO_TRACKS.length;
      if (PIANO_TRACKS[j].group === g) return j;
    }
    return i;
  }

  private resetPianoBus(): void {
    if (!this.ctx || !this.musicGain || !this.pianoBus) return;
    const old = this.pianoBus;
    old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    window.setTimeout(() => old.disconnect(), 700);
    this.pianoBus = this.ctx.createGain();
    this.pianoBus.connect(this.musicGain);
    if (this.reverb) this.pianoBus.connect(this.reverb);
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      try {
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = 'playback';
      } catch { /* ignore */ }
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.3;
      this.musicGain.connect(this.masterGain);

      const conv = this.ctx.createConvolver();
      conv.buffer = this.makeImpulse(2.6, 2.4);
      this.reverb = conv;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.3;
      this.pianoBus = this.ctx.createGain();
      this.pianoBus.connect(this.musicGain);
      this.pianoBus.connect(conv);
      conv.connect(wet);
      wet.connect(this.musicGain);

      // Reusable 2s white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      this.startSizzleLoop();
      this.startMusicLoop();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.3, this.ctx.currentTime, 0.08);
    }
    return this.musicMuted;
  }

  public getNowPlaying(): string {
    if (!this.ctx || this.musicMuted || this.muted) return '';
    const t = PIANO_TRACKS[this.trackIdx];
    return `${t.title} — ${t.composer}`;
  }

  public nextTrack(): void {
    this.playTrack(this.nextInGroup(this.trackIdx));
  }

  public playTrack(i: number): void {
    if (i < 0 || i >= PIANO_TRACKS.length) return;
    this.resetPianoBus();
    this.trackIdx = i;
    this.evIdx = 0;
    this.loopIdx = 0;
    this.loopStart = this.ctx ? this.ctx.currentTime + 0.15 : 0;
    this.saveTrack();
  }

  public getCurrentTrackIndex(): number {
    return this.trackIdx;
  }

  private startSizzleLoop(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start();

    this.sizzleSource = src;
    this.sizzleFilter = filter;
    this.sizzleGain = gain;
  }

  public setSizzleIntensity(intensity: number, boosted = false): void {
    this.sizzleLevel = Math.max(0, Math.min(1, intensity));
    if (!this.ctx || !this.sizzleGain || !this.sizzleFilter) return;
    const t = this.ctx.currentTime;
    const targetGain = this.sizzleLevel * (boosted ? 0.14 : 0.08);
    this.sizzleGain.gain.setTargetAtTime(targetGain, t, 0.12);
    this.sizzleFilter.frequency.setTargetAtTime(boosted ? 4200 : 2500 + this.sizzleLevel * 900, t, 0.18);
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.pianoBus || this.muted || this.musicMuted || this.ctx.state !== 'running') {
        return;
      }
      this.scheduleMusic();
    }, 60);
  }

  private scheduleMusic(): void {
    const ctx = this.ctx!;
    const horizon = ctx.currentTime + 0.3;
    for (let guard = 0; guard < 64; guard++) {
      let tr = PIANO_TRACKS[this.trackIdx];
      if (this.evIdx >= tr.events.length) {
        const loopEnd = this.loopStart + tr.lengthSteps * tr.stepSec;
        this.loopIdx++;
        this.evIdx = 0;
        if (this.loopIdx >= tr.repeats) {
          this.trackIdx = this.nextInGroup(this.trackIdx);
          this.loopIdx = 0;
          this.loopStart = loopEnd + 1.5;
        } else {
          this.loopStart = loopEnd;
        }
        tr = PIANO_TRACKS[this.trackIdx];
      }
      const ev = tr.events[this.evIdx];
      let t = this.loopStart + ev.step * tr.stepSec;
      if (t < ctx.currentTime - 0.05) {
        this.loopStart += ctx.currentTime + 0.05 - t;
        t = ctx.currentTime + 0.05;
      }
      if (t > horizon) break;
      for (const f of ev.freqs) {
        this.playPianoNote(f, t, ev.dur * tr.stepSec, ev.vel);
      }
      this.evIdx++;
    }
  }

  private playPianoNote(freq: number, time: number, dur: number, vel: number): void {
    const ctx = this.ctx!;
    const decay = Math.min(4.5, Math.max(0.9, dur * 1.4 + 0.7)) * (freq > 1000 ? 0.6 : 1);
    const peak = 0.16 * vel * (freq < 200 ? 1.15 : 1);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, time);
    out.gain.exponentialRampToValueAtTime(peak, time + 0.006);
    out.gain.exponentialRampToValueAtTime(peak * 0.45, time + 0.18);
    out.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, freq * 7), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2), time + decay * 0.7);
    lp.connect(out);
    out.connect(this.pianoBus!);
    const partials: [number, number, OscillatorType][] = [
      [1, 1, 'triangle'],
      [2, 0.35, 'sine'],
      [3, 0.12, 'sine'],
      [4.01, 0.05, 'sine'],
    ];
    for (const [mul, g, type] of partials) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq * mul, time);
      o.detune.setValueAtTime((Math.random() - 0.5) * 4, time);
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(lp);
      o.start(time);
      o.stop(time + decay + 0.05);
    }
  }

  public playPaperPlace(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.14);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.18);
  }

  public playEggCrack(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Crisp shell snap
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, t);
    bp.Q.value = 3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.07);

    // Cute yolk plop
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, t + 0.04);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.15);
    og.gain.setValueAtTime(0.18, t + 0.04);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(t + 0.04);
    osc.stop(t + 0.19);
  }

  public playSwirl(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900 + Math.random() * 500, t);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.14);
  }

  public playSprinkle(pitchOffset = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 520 + pitchOffset * 65 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.055);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playSauce(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(650, t);
    bp.frequency.linearRampToValueAtTime(1150, t + 0.09);
    bp.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.12);
  }

  public playFanWhoosh(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, t);
    lp.frequency.exponentialRampToValueAtTime(1500, t + 0.09);
    lp.frequency.exponentialRampToValueAtTime(280, t + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.26, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.32);
  }

  public playRotate(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.09);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playCrunchFold(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Double crispy crunch bursts
    for (let i = 0; i < 2; i++) {
      const delay = i * 0.075;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600 + i * 700, t + delay);
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t + delay);
      g.gain.linearRampToValueAtTime(0.24, t + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(t + delay);
      src.stop(t + delay + 0.12);
    }
  }

  public playCoinChime(combo = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const scaleBoost = Math.min(combo - 1, 6) * 0.05;
    const freqs = [1046.5, 1318.5, 1568.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t + idx * 0.055;
      osc.frequency.setValueAtTime(f * (1 + scaleBoost), st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.18, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.38);
    });
  }

  public playCustomerBell(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(784, t);
    osc2.frequency.setValueAtTime(1568, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.58);
    osc2.stop(t + 0.58);
  }

  public playTrash(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.18);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playError(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.setValueAtTime(180, t + 0.09);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playUpgradeBuy(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.065;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.34);
    });
  }

  public playClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.04);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playBark(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    [0, 0.2].forEach((off, i) => {
      const t = t0 + off;
      const f0 = i === 0 ? 620 : 560;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0 * 0.7, t);
      osc.frequency.linearRampToValueAtTime(f0, t + 0.025);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.38, t + 0.16);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, t);
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.2);

      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 1800;
      nf.Q.value = 0.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(this.sfxGain!);
      n.start(t, Math.random() * 1.5);
      n.stop(t + 0.14);
    });
  }

  public playDogHappy(): void {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    [0, 0.12, 0.24].forEach((off, i) => {
      const t = t0 + off;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(820 + i * 120, t);
      o.frequency.exponentialRampToValueAtTime(1350 + i * 150, t + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g);
      g.connect(this.sfxGain!);
      o.start(t);
      o.stop(t + 0.12);
    });
  }

  public playDogEat(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    for (let k = 0; k < 12; k++) {
      const t = t0 + 0.05 + k * 0.24 + Math.random() * 0.05;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2200 + Math.random() * 900;
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(t, Math.random() * 1.5);
      src.stop(t + 0.09);
    }
  }

  public playBikeBell(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [0, 0.14].forEach((off) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2150, t + off);
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.08, t + off + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + off + 0.35);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + off);
      osc.stop(t + off + 0.37);
    });
  }

  public playScooterHonk(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(415, t);
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.012);
    g.gain.setValueAtTime(0.075, t + 0.085);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playDrawerOpen(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [1318.5, 1975.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.035;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.11, st + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.30);
    });
  }

  public playCashRustle(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400;
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.13, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 1.2);
    src.stop(t + 0.085);
  }

  public playTingTing(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [
      [1046.5, 0],
      [1318.5, 0.11],
      [1567.98, 0.22],
    ].forEach(([freq, off]) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + off);
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.12, t + off + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + off + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + off);
      osc.stop(t + off + 0.38);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.sizzleSource?.stop();
    void this.ctx?.close();
  }
}

export const sound = new SoundEngine();
