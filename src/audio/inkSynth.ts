import type { DuelStyle } from '../engine/combat/DuelEngine';
import type { InkCue, InkMix, InkNote, InkScene, MaterialCue } from './inkTypes';
import { INK_PRESETS, readMix, safeMix, writeMix } from './inkMix';

export type { InkCue, InkMix, InkNote, InkScene } from './inkTypes';
export { INK_PRESETS };

declare global {
  interface AudioContext {
    setSinkId?(id: string): Promise<void>;
  }
}

type Soundscape = ReturnType<typeof import('./soundscape').createSoundscape>;

class InkAudioSynth {
  private audible = true;
  private mix?: InkMix;
  private listeners = new Set<() => void>();
  private scene: InkScene = 'mountain';
  private dialogue = false;
  private pressingPill = false;

  private granted = false;
  private ctx?: AudioContext;
  private engine?: Soundscape;
  private opening = false;
  private defaultOutput = false;
  private retryAfter = 0;
  private pending?: InkCue;
  private fadeTimer?: ReturnType<typeof setTimeout>;
  private fadeStart = 0;

  get enabled() { return this.audible; }
  set enabled(value: boolean) {
    if (value === this.audible) return;
    this.audible = value;
    this.sync();
  }

  // Stable snapshots for the settings panel. No storage access on module load.
  getMix = (): InkMix => this.mix ??= readMix();
  subscribeMix = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  setMix(value: InkMix) {
    const before = this.getMix();
    const next = safeMix(value);
    if (before.ambient === next.ambient && before.music === next.music && before.effects === next.effects) return;
    this.mix = next;
    writeMix(next);
    this.sync();
    this.listeners.forEach(notify => notify());
  }

  setScene(scene: InkScene) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.sync();
  }

  setDialogue(active: boolean) {
    if (active === this.dialogue) return;
    this.dialogue = active;
    this.sync();
  }

  private active() {
    if (!this.granted || !this.audible || document.hidden) return false;
    const { ambient, music, effects } = this.getMix();
    return ambient + music + effects > 0;
  }

  // Mount in the game shell, not in imported simulation modules. Touch browsers
  // may grant activation only on release. A first tap on mute must not fetch DSP.
  bind() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};
    const gestures = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
    const unlock = (event: Event) => {
      if (this.engine && this.ctx?.state === 'running') return;
      if (!event.isTrusted || document.hidden || navigator.userActivation?.isActive === false) return;
      if (event.type === 'pointerdown' && (event as PointerEvent).pointerType !== 'mouse') return;
      if (this.audible && (event.target as Element | null)?.closest?.('[data-ink-mute]')) return;
      this.granted = true;
      if (!this.active()) return;
      if (this.ctx?.state === 'closed') this.close();
      if (!this.engine && !this.opening) this.sync();
      else if (this.ctx && this.ctx.state !== 'running' && this.fadeTimer === undefined && performance.now() >= this.retryAfter) {
        void this.resume(this.ctx).catch(() => {});
      }
    };
    const visible = () => this.sync();
    for (const type of gestures) document.addEventListener(type, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', visible);
    return () => {
      for (const type of gestures) document.removeEventListener(type, unlock, true);
      document.removeEventListener('visibilitychange', visible);
      this.granted = false;
      this.close();
    };
  }

  private sync() {
    if (!this.active()) {
      this.pending = undefined;
      // A partially connected output has nothing to fade. Retire its identity
      // immediately, so a stale import/resume cannot win a race with re-enable.
      if (this.opening) this.close();
      else if (this.engine && this.fadeTimer === undefined) {
        this.engine.fadeOut(.035);
        this.fadeStart = performance.now();
        this.fadeTimer = setTimeout(this.release, 60);
      }
      return;
    }
    if (this.fadeTimer !== undefined) {
      // A hidden tab may throttle the timeout long past the end of the fade.
      if (performance.now() - this.fadeStart >= 60) this.release();
    } else if (this.engine) this.engine.sync(this.scene, this.dialogue, this.getMix());
    else if (!this.opening) void this.open();
  }

  private release = () => {
    this.disposeGraph();
    // A quick hide/show can finish before the tail. Don't suspend a live page.
    if (this.active()) this.sync();
    else if (this.ctx) {
      const ctx = this.ctx;
      void ctx.suspend().catch(() => {
        if (ctx === this.ctx && !this.active()) this.close();
      });
    }
  };

  private disposeGraph() {
    clearTimeout(this.fadeTimer);
    this.fadeTimer = undefined;
    this.engine?.dispose();
    this.engine = undefined;
  }

  private close() {
    this.disposeGraph();
    this.pending = undefined;
    this.opening = false;
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = undefined;
  }

  private resume(ctx: AudioContext) {
    // Interrupted output may leave the original promise pending. Retry on a
    // later trusted gesture, not on each pointerup, touchend and click of one tap.
    this.retryAfter = performance.now() + 50;
    return ctx.resume();
  }

  private async open() {
    const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.opening = true;
    let ctx = this.ctx;
    // Prefer a silent sink so acquiring the physical device doesn't block input.
    const silent = !ctx && !this.defaultOutput && typeof AudioCtx.prototype.setSinkId === 'function';
    const options: AudioContextOptions & { sinkId?: { type: 'none' } } = silent ? { sinkId: { type: 'none' } } : {};
    let retry = silent;
    try {
      this.ctx = ctx ??= new AudioCtx(options);
      const output = silent ? ctx.setSinkId?.('').catch(error => { retry = true; throw error; }) : undefined;
      retry = false;
      // Always enqueue resume, even if a preceding suspend hasn't settled yet.
      const [module] = await Promise.all([import('./soundscape'), this.resume(ctx), output]);
      if (ctx !== this.ctx) return;
      this.opening = false;
      if (!this.active()) return this.close();
      this.engine = module.createSoundscape(ctx);
      this.engine.sync(this.scene, this.dialogue, this.getMix());
      const cue = this.pending;
      this.pending = undefined;
      if (cue) this.play(cue);
    } catch {
      if (ctx !== this.ctx) return;
      const cue = this.pending;
      this.close();
      if (retry && this.active()) {
        this.defaultOutput = true;
        this.pending = cue;
        await this.open();
      }
    }
  }

  play(cue: InkCue) {
    if (!this.active() || !this.getMix()[cue.kind === 'preview' ? cue.track : 'effects']) return;
    if (this.engine && this.fadeTimer === undefined) this.engine.play(cue);
    else if (this.opening || this.fadeTimer !== undefined) this.pending = cue;
  }

  preview(track: keyof InkMix) { this.play({ kind: 'preview', track }); }

  // The existing store emits breakthrough only upon a successful press.
  // Scope its timbre to this synchronous action, never to unrelated overlays.
  asPill<T>(action: () => T): T {
    const previous = this.pressingPill;
    this.pressingPill = true;
    try { return action(); }
    finally { this.pressingPill = previous; }
  }

  // A window is a transient edge. Never unlock, open or fill pending for it.
  get examReady() {
    return this.active() && this.getMix().effects > 0 && !!this.engine &&
      !this.opening && this.fadeTimer === undefined && this.ctx?.state === 'running';
  }

  playInk(name: string, interval: number, notes: readonly InkNote[]): void | { audioSec: number; effects: number; trustedGesture: boolean } {
    if (name.startsWith('v15:Q')) {
      if (!this.examReady) return;
      const audioSec = this.ctx!.currentTime;
      if (this.engine!.play({ kind: 'ink', name, interval, notes }, audioSec))
        return { audioSec, effects: this.getMix().effects, trustedGesture: this.granted };
      return;
    }
    this.play({ kind: 'ink', name, interval, notes });
  }
  playMaterial(kind: MaterialCue | 'seal') { this.play({ kind }); }
  playChime(step = 0) { this.play({ kind: 'chime', step }); }
  playBreakthrough() { this.play({ kind: this.pressingPill ? 'pill' : 'breakthrough' }); }
  playClash() { this.play({ kind: 'clash' }); }
  playThunder() { this.play({ kind: 'thunder' }); }
  playSwordSwing() { this.play({ kind: 'swing' }); }
  playCrit() { this.play({ kind: 'crit' }); }
  playParry() { this.play({ kind: 'parry' }); }
  playPoiseBreak() { this.play({ kind: 'poise' }); }
  playPerfectDodge() { this.play({ kind: 'dodge' }); }
  playStyleSkill(style: DuelStyle) { this.play({ kind: 'style', style }); }
  playSingularityAwaken() { this.play({ kind: 'awakening' }); }
  playForge() { this.play({ kind: 'forge' }); }
  playEventCard() { this.play({ kind: 'event' }); }
}

export const inkSynth = new InkAudioSynth();
