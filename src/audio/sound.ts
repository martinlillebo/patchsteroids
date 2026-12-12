import type { Severity } from "../content.ts";
import type { Game } from "../game/game.ts";
import { heartbeatInterval, hitsToClear } from "./heartbeat.ts";

// All sounds are synthesised with Web Audio: no asset files, in the spirit of the 1979 original.

const VOLUME = 0.55;
const MUTED_KEY = "patchsteroids.muted";

const BANG: Record<Severity, { seconds: number; from: number; to: number; gain: number }> = {
  Critical: { seconds: 0.6, from: 800, to: 90, gain: 0.55 },
  Important: { seconds: 0.4, from: 1400, to: 180, gain: 0.45 },
  Moderate: { seconds: 0.24, from: 2800, to: 400, gain: 0.35 },
};

export class Sound {
  muted: boolean;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private beatIn = 0;
  private beatLow = false;
  private beatGame: Game | null = null;
  private beatWave = -1;
  private beatWaveHits = 0;

  constructor() {
    this.muted = loadMuted();
    // Browsers only allow audio to start from a user gesture.
    const unlock = () => this.unlock();
    for (const type of ["keydown", "pointerdown", "touchstart", "touchend"]) {
      window.addEventListener(type, unlock, { capture: true, passive: true });
    }
  }

  toggleMute(): void {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTED_KEY, this.muted ? "1" : "0");
    } catch {
      // Storage can be unavailable in private browsing; the choice then lasts for the session.
    }
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : VOLUME, this.ctx.currentTime, 0.02);
  }

  fire(): void {
    this.tone("square", 1300, 420, 0.075, 0.05);
  }

  patched(severity: Severity): void {
    const b = BANG[severity];
    this.noiseBurst(b.seconds, b.from, b.to, b.gain);
  }

  satelliteLost(): void {
    this.noiseBurst(1.2, 1600, 70, 0.6);
    this.tone("sine", 240, 38, 1, 0.3);
  }

  fridayPatched(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone("triangle", f, f, 0.14, 0.14, i * 0.08));
    this.noiseBurst(0.3, 3000, 600, 0.2);
  }

  capsuleProvisioned(): void {
    for (let i = 0; i < 6; i++) this.tone("square", 1760, 1760, 0.05, 0.04, i * 0.09);
  }

  /** Two alternating low notes that quicken as the Wave is patched; silent between Waves. */
  heartbeat(dt: number, game: Game | null, playing: boolean): void {
    if (!playing || !game || game.vulnerabilities.length === 0) {
      this.beatIn = 0.4;
      return;
    }
    if (game !== this.beatGame || game.wave !== this.beatWave) {
      this.beatGame = game;
      this.beatWave = game.wave;
      this.beatWaveHits = hitsToClear(game.vulnerabilities);
    }
    this.beatIn -= dt;
    if (this.beatIn > 0) return;
    this.beatIn = heartbeatInterval(hitsToClear(game.vulnerabilities), this.beatWaveHits);
    this.beatLow = !this.beatLow;
    const f = this.beatLow ? 49 : 55;
    this.tone("square", f, f * 0.9, 0.13, 0.22, 0, 420);
  }

  private unlock(): void {
    if (!this.ctx) {
      const ctx = new AudioContext();
      const compressor = ctx.createDynamicsCompressor();
      compressor.connect(ctx.destination);
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : VOLUME;
      master.connect(compressor);
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.ctx = ctx;
      this.master = master;
      this.noise = noise;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private ready(): { ctx: AudioContext; master: GainNode } | null {
    if (this.muted || !this.ctx || !this.master || this.ctx.state !== "running") return null;
    return { ctx: this.ctx, master: this.master };
  }

  private tone(
    type: OscillatorType,
    from: number,
    to: number,
    seconds: number,
    gain: number,
    delay = 0,
    lowpass?: number,
  ): void {
    const a = this.ready();
    if (!a) return;
    const t = a.ctx.currentTime + delay;
    const osc = a.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    const env = envelope(a.ctx, t, seconds, gain);
    if (lowpass) {
      const filter = a.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = lowpass;
      osc.connect(filter).connect(env);
    } else {
      osc.connect(env);
    }
    env.connect(a.master);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  private noiseBurst(seconds: number, from: number, to: number, gain: number): void {
    const a = this.ready();
    if (!a || !this.noise) return;
    const t = a.ctx.currentTime;
    const src = a.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + seconds);
    const env = envelope(a.ctx, t, seconds, gain);
    src.connect(filter).connect(env).connect(a.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + seconds + 0.05);
  }
}

function envelope(ctx: AudioContext, t: number, seconds: number, gain: number): GainNode {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  return env;
}

function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
}
