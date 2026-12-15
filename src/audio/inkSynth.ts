import type { DuelStyle } from '../engine/combat/DuelEngine';

declare global {
  interface AudioContext {
    setSinkId?(id: string): Promise<void>;
  }
}

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const MAX_VOICES = 12;
export type InkNote = readonly [tone: 'sine' | 'triangle' | 'brush', from: number, to: number, seconds: number, peak: number, delay?: number];

type Patch = (ctx: AudioContext, at: number) => void;

class InkAudioSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private audible = true;
  private resuming = false;
  private connecting = false;
  private useDefaultOutput = false;
  private pendingCue?: () => void;
  private voices = 0;
  private lastCue = new Map<string, number>();
  private lastBattle = -Infinity;

  set enabled(value: boolean) {
    this.audible = value;
    if (!value) this.pendingCue = undefined;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(value ? .8 : 0, this.ctx.currentTime, .008);
  }

  private ensureContext(): AudioContext | null {
    if (!this.audible || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      // Opening the physical output synchronously can stall the first game action.
      const connectAsync = !this.useDefaultOutput && typeof AudioCtx.prototype.setSinkId === 'function';
      const options: AudioContextOptions & { sinkId?: { type: 'none' } } = connectAsync ? { sinkId: { type: 'none' } } : {};
      const ctx = this.ctx = new AudioCtx(options);
      if (connectAsync) {
        this.connecting = true;
        void ctx.setSinkId!('').catch(() => {
          this.useDefaultOutput = true;
          this.ctx = null;
          this.master = null;
          void ctx.close();
        }).finally(() => {
          this.connecting = false;
          const play = this.pendingCue;
          this.pendingCue = undefined;
          play?.();
        });
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = .8;
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -16;
      limiter.knee.value = 16;
      limiter.ratio.value = 5;
      limiter.attack.value = .004;
      limiter.release.value = .16;
      this.master.connect(limiter).connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') {
      if (!this.resuming) {
        this.resuming = true;
        void this.ctx.resume().catch(() => {}).finally(() => { this.resuming = false; });
      }
    }
    return this.ctx;
  }

  private cue(id: string, interval: number, patch: Patch, battle = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.connecting) {
      // Keep only the latest sound so rapid taps don't play all at once.
      this.pendingCue = () => this.cue(id, interval, patch, battle);
      return;
    }
    const at = ctx.currentTime;
    if (at - (this.lastCue.get(id) ?? -Infinity) < interval || (battle && at - this.lastBattle < .045)) return;
    this.lastCue.set(id, at);
    if (battle) this.lastBattle = at;
    patch(ctx, at);
  }

  private voice(ctx: AudioContext, source: AudioScheduledSourceNode, output: AudioNode, at: number, duration: number, peak: number) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    output.connect(gain).connect(this.master!);
    this.voices++;
    source.onended = () => {
      this.voices--;
      source.disconnect();
      if (output !== source) output.disconnect();
      gain.disconnect();
    };
    source.start(at);
    source.stop(at + duration + .008);
  }

  private note(ctx: AudioContext, at: number, type: OscillatorType, from: number, to: number, duration: number, peak: number) {
    if (this.voices >= MAX_VOICES) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + duration);
    this.voice(ctx, osc, osc, at, duration, peak);
  }

  private brush(ctx: AudioContext, at: number, from: number, to: number, duration: number, peak: number) {
    if (this.voices >= MAX_VOICES) return;
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .4), ctx.sampleRate);
      const samples = this.noiseBuffer.getChannelData(0);
      // Keep audio randomness out of the combat random sequence.
      let seed = 913;
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        samples[i] = seed / 2147483648 - 1;
      }
    }
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .75;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    noise.connect(filter);
    this.voice(ctx, noise, filter, at, duration, peak);
  }

  // Tower scores live in its lazy chunk. They use the same output, mute
  // switch, limiter, 12-voice cap and cached brush as the other scenes.
  playInk(name: string, interval: number, notes: readonly InkNote[]) {
    this.cue(name, interval, (ctx, at) => {
      for (const [tone, from, to, duration, peak, delay = 0] of notes) {
        if (tone === 'brush') this.brush(ctx, at + delay, from, to, duration, peak);
        else this.note(ctx, at + delay, tone, from, to, duration, peak);
      }
    });
  }

  playChime(step = 0) {
    this.cue('chime', .075, (ctx, at) => {
      const pitch = PENTATONIC_HZ[Math.abs(step) % PENTATONIC_HZ.length];
      this.note(ctx, at, 'triangle', pitch, pitch, .35, .045);
    });
  }

  playBreakthrough() {
    this.cue('breakthrough', .36, (ctx, at) => {
      [0, 2, 3, 5].forEach((step, i) => {
        const pitch = PENTATONIC_HZ[step];
        this.note(ctx, at + i * .11, 'triangle', pitch, pitch, .35, .047);
      });
    });
  }

  playClash() {
    this.cue('clash', .075, (ctx, at) => this.note(ctx, at, 'triangle', 1280, 660, .13, .021), true);
  }

  playThunder() {
    this.cue('thunder', .075, (ctx, at) => {
      this.note(ctx, at, 'triangle', 156, 45, .24, .08);
      this.brush(ctx, at, 480, 130, .21, .07);
    }, true);
  }

  playSwordSwing() {
    this.cue('swing', .075, (ctx, at) => {
      this.brush(ctx, at, 1850, 550, .10, .044);
      this.note(ctx, at, 'sine', 870, 560, .08, .012);
    }, true);
  }

  playCrit() {
    this.cue('crit', .065, (ctx, at) => {
      this.note(ctx, at, 'triangle', 885, 680, .14, .053);
      this.note(ctx, at + .013, 'sine', 1510, 1420, .12, .027);
    }, true);
  }

  playParry() {
    this.cue('parry', .12, (ctx, at) => {
      this.brush(ctx, at, 2200, 1400, .066, .045);
      this.note(ctx, at, 'triangle', 1050, 990, .19, .052);
      this.note(ctx, at, 'sine', 1680, 1650, .16, .032);
    });
  }

  playPoiseBreak() {
    this.cue('poise', .22, (ctx, at) => {
      this.note(ctx, at, 'triangle', 138, 43, .32, .105);
      this.brush(ctx, at, 980, 220, .21, .078);
      this.note(ctx, at + .055, 'sine', 630, 600, .38, .036);
    });
  }

  playPerfectDodge() {
    this.cue('dodge', .18, (ctx, at) => {
      this.note(ctx, at, 'sine', 720, 330, .24, .051);
      this.note(ctx, at + .11, 'sine', 492, 660, .37, .04);
    });
  }

  playStyleSkill(style: DuelStyle) {
    this.cue('style', .20, (ctx, at) => {
      switch (style) {
        case 'sword':
          [660, 880, 1047].forEach((hz, i) => this.note(ctx, at + .035 * i, 'triangle', hz, hz * .78, .19, .034));
          this.brush(ctx, at, 1700, 640, .12, .045);
          break;
        case 'formation':
          [262, 392, 587].forEach((hz, i) => this.note(ctx, at + .07 * i, 'sine', hz, hz, .34, .043));
          break;
        case 'poison':
          this.brush(ctx, at, 760, 240, .28, .088);
          this.note(ctx, at, 'sine', 390, 155, .28, .046);
          break;
        case 'thunder':
          this.brush(ctx, at, 1460, 180, .22, .10);
          this.note(ctx, at + .016, 'triangle', 202, 54, .27, .088);
          break;
        case 'body':
          this.note(ctx, at, 'triangle', 108, 47, .24, .11);
          this.note(ctx, at + .1, 'sine', 164, 80, .21, .057);
          break;
      }
    });
  }

  playSingularityAwaken() {
    this.cue('awakening', .55, (ctx, at) => {
      PENTATONIC_HZ.slice(0, 5).forEach((hz, i) => this.note(ctx, at + .065 * i, 'triangle', hz / 2, hz / 2, .82 - .07 * i, .032));
      this.note(ctx, at, 'sine', 131, 129, .85, .054);
    });
  }

  playForge() {
    this.cue('forge', .19, (ctx, at) => {
      this.note(ctx, at, 'triangle', 890, 510, .2, .061);
      this.note(ctx, at + .07, 'sine', 1400, 1350, .25, .032);
      this.brush(ctx, at + .025, 1550, 320, .24, .080);
    });
  }

  playEventCard() {
    this.cue('event', .22, (ctx, at) => {
      this.brush(ctx, at, 950, 390, .16, .08);
      this.note(ctx, at + .035, 'triangle', 380, 235, .12, .044);
    });
  }
}

export const inkSynth = new InkAudioSynth();
