/**
 * 程序化五声音阶国风微音效合成器（零外部音频依赖）
 * 宫(C5) 商(D5) 角(E5) 徵(G5) 羽(A5)
 */
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

class InkAudioSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private audible = true;

  set enabled(value: boolean) {
    this.audible = value;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(value ? 1 : 0, this.ctx.currentTime, 0.01);
  }

  private ensureContext(): AudioContext | null {
    if (!this.audible || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
      }
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playChime(step = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freq = PENTATONIC_HZ[Math.abs(step) % PENTATONIC_HZ.length];
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain).connect(this.master ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playBreakthrough(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [0, 2, 3, 5].forEach((idx, i) => {
      setTimeout(() => this.playChime(idx), i * 110);
    });
  }

  public playClash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const string = ctx.createOscillator();
    const envelope = ctx.createGain();
    string.type = 'triangle';
    string.frequency.setValueAtTime(PENTATONIC_HZ[4] * 2, now);
    string.frequency.exponentialRampToValueAtTime(PENTATONIC_HZ[2], now + 0.11);
    envelope.gain.setValueAtTime(0.025, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    string.connect(envelope).connect(this.master ?? ctx.destination);
    string.start(now);
    string.stop(now + 0.15);
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(this.master ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }
}

export const inkSynth = new InkAudioSynth();
