import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InkMix } from './inkTypes';

const key = 'wendao:ink-mix:1';
const quiet = { ambient: 0, music: 0, effects: 0 };
const custom: InkMix = { ambient: .3, music: .7, effects: .9 };

function gate() {
  let finish!: () => void;
  const promise = new Promise<void>(resolve => { finish = resolve; });
  return { promise, finish };
}

// Only the browser boundary is faked. Drive the same listeners and async module
// load as the app; the separate Chromium audit checks native WebAudio graphs.
async function game(saved?: string) {
  vi.useFakeTimers();
  vi.resetModules();
  const storage = {
    getItem: vi.fn(() => saved ?? null),
    setItem: vi.fn(),
  };
  const events = new Map<string, Set<(event: unknown) => void>>();
  const doc = {
    hidden: false,
    addEventListener(name: string, listener: (event: unknown) => void) {
      const group = events.get(name) ?? new Set();
      events.set(name, group.add(listener));
    },
    removeEventListener(name: string, listener: (event: unknown) => void) {
      events.get(name)?.delete(listener);
    },
  };
  const activation = { isActive: true };
  const sink = vi.fn(async (_id: string) => {});
  const resume = vi.fn(async () => {});
  const contexts: Context[] = [];
  class Context {
    state = 'suspended';
    constructor(readonly options: unknown) { contexts.push(this); }
    setSinkId(id: string) { return sink(id); }
    resume = vi.fn(async () => {
      await resume();
      if (this.state !== 'closed') this.state = 'running';
    });
    suspend = vi.fn(async () => { this.state = 'suspended'; });
    close = vi.fn(async () => { this.state = 'closed'; });
  }
  const create = vi.fn(() => ({ sync: vi.fn(), play: vi.fn(), fadeOut: vi.fn(), dispose: vi.fn() }));
  const load = vi.fn(() => ({ createSoundscape: create }));
  vi.doMock('./soundscape', load);
  vi.stubGlobal('window', { AudioContext: Context, localStorage: storage });
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { userActivation: activation });
  const { inkSynth: ink, INK_PRESETS } = await import('./inkSynth');
  const emit = (type = 'click', fields = {}) => {
    for (const fn of events.get(type) ?? []) fn({ isTrusted: true, type, target: null, ...fields });
  };
  function hide(value: boolean) {
    doc.hidden = value;
    emit('visibilitychange');
  }
  return { ink, presets: INK_PRESETS, emit, hide, activation, contexts, load, sink, resume, create, storage };
}

afterEach(() => {
  vi.doUnmock('./soundscape');
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('device mix, independent of the V21 save', () => {
  it('reads a bounded set of preferences; no-op writes preserve snapshot identity', async () => {
    const { ink, storage } = await game(JSON.stringify({ ...custom, soundEnabled: false }));
    const notify = vi.fn();
    const off = ink.subscribeMix(notify);
    const original = ink.getMix();
    expect(original).toEqual(custom);
    expect(ink.enabled).toBe(true);
    ink.setMix(custom);
    expect(ink.getMix()).toBe(original);
    expect(storage.getItem.mock.calls).toEqual([[key]]);
    expect(storage.setItem).not.toHaveBeenCalled();
    ink.setMix({ ambient: 2, music: -1, effects: .5 });
    expect(ink.getMix()).toEqual({ ambient: 1, music: 0, effects: .5 });
    expect(storage.setItem).toHaveBeenCalledWith(key, JSON.stringify(ink.getMix()));
    off();
    ink.setMix(custom);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('treats corrupt data and refused writes as local-only, not a reason to block play', async () => {
    const { ink, presets, storage } = await game('{bad');
    expect(ink.getMix()).toEqual(presets.all);
    storage.setItem.mockImplementation(() => { throw new Error('quota'); });
    ink.setMix({ ...custom, effects: Number.NaN });
    expect(ink.getMix()).toEqual({ ...custom, effects: presets.all.effects });
    ink.enabled = false;
    ink.enabled = true;
    expect(ink.getMix().music).toBe(custom.music);
  });

  it('tolerates private browsing with unavailable settings storage', async () => {
    const { ink, storage, presets } = await game();
    storage.getItem.mockImplementation(() => { throw new Error('blocked'); });
    expect(ink.getMix()).toEqual(presets.all);
    ink.setMix(presets.effects);
    expect(ink.getMix()).toEqual({ ...quiet, effects: .8 });
  });
});

describe('gesture-gated ink audio', () => {
  it('fetches nothing before a trusted active gesture or on the first mute tap', async () => {
    const { ink, emit, contexts, load, activation, hide } = await game();
    const off = ink.bind();
    ink.setScene('rain');
    ink.playThunder();
    emit('click', { isTrusted: false });
    activation.isActive = false;
    emit('pointerdown', { pointerType: 'touch' });
    activation.isActive = true;
    hide(true);
    emit('keydown');
    hide(false);
    emit('click', { target: { closest: (s: string) => s === '[data-ink-mute]' } });
    ink.enabled = false;
    emit();
    ink.playCrit();
    await vi.dynamicImportSettled();
    expect(contexts).toHaveLength(0);
    expect(load).not.toHaveBeenCalled();
    ink.enabled = true;
    await vi.dynamicImportSettled();
    expect(contexts).toHaveLength(1);
    expect(load).toHaveBeenCalledTimes(1);
    off();
  });

  it('can unlock with the same marked control when starting from a muted V21 save', async () => {
    const { ink, emit, load, create } = await game();
    ink.enabled = false;
    const off = ink.bind();
    emit('click', { target: { closest: () => true } });
    expect(load).not.toHaveBeenCalled();
    ink.enabled = true;
    await vi.dynamicImportSettled();
    expect(create).toHaveBeenCalledTimes(1);
    off();
  });

  it('does not load DSP on a device with no usable output', async () => {
    const { ink, emit, storage, load } = await game();
    vi.stubGlobal('window', { localStorage: storage });
    const off = ink.bind();
    emit();
    ink.playCrit();
    await vi.dynamicImportSettled();
    expect(load).not.toHaveBeenCalled();
    off();
  });

  it('opens the physical output asynchronously, keeping only the latest cue and scene', async () => {
    const { ink, emit, contexts, sink, create } = await game();
    const ready = gate();
    sink.mockReturnValueOnce(ready.promise);
    const off = ink.bind();
    emit('pointerup', { pointerType: 'touch' });
    ink.playForge();
    emit();
    ink.setScene('stars');
    ink.setDialogue(true);
    ink.setMix(custom);
    ink.preview('music');
    await vi.dynamicImportSettled();
    expect(contexts).toHaveLength(1);
    expect(contexts[0].options).toMatchObject({ sinkId: { type: 'none' } });
    expect(sink.mock.calls).toEqual([['']]);
    expect(create).not.toHaveBeenCalled();
    ready.finish();
    await vi.dynamicImportSettled();
    const graph = create.mock.results[0].value;
    expect(graph.sync).toHaveBeenCalledWith('stars', true, custom);
    expect(graph.play.mock.calls).toEqual([[{ kind: 'preview', track: 'music' }]]);
    off();
  });

  it('retries a stalled resume under a fresh gesture, never by polling or repeating a touch chain', async () => {
    const { ink, emit, contexts, create, resume } = await game();
    const blocked = gate();
    resume.mockReturnValueOnce(blocked.promise).mockImplementationOnce(async () => blocked.finish());
    const off = ink.bind();
    emit('pointerup');
    emit('touchend');
    emit('click');
    await vi.advanceTimersByTimeAsync(100);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    emit('pointerup');
    ink.playCrit();
    await vi.dynamicImportSettled();
    expect(resume).toHaveBeenCalledTimes(2);
    expect(contexts).toHaveLength(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.results[0].value.play.mock.calls).toEqual([[{ kind: 'crit' }]]);
    off();
  });

  it('never reopens a context or replays a pending effect from before mute', async () => {
    const { ink, emit, contexts, sink, create } = await game();
    const first = gate();
    sink.mockReturnValueOnce(first.promise);
    const off = ink.bind();
    emit();
    ink.playParry();
    ink.enabled = false;
    expect(contexts[0].close).toHaveBeenCalledTimes(1);
    ink.enabled = true;
    ink.playCrit();
    first.finish();
    await vi.dynamicImportSettled();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(contexts[1]);
    expect(create.mock.results[0].value.play.mock.calls).toEqual([[{ kind: 'crit' }]]);
    off();
  });

  it('falls back once when the silent-output handshake fails', async () => {
    const { ink, emit, contexts, sink, create } = await game();
    sink.mockRejectedValueOnce(new Error('unsupported sink'));
    const off = ink.bind();
    emit();
    ink.playEventCard();
    await vi.dynamicImportSettled();
    expect(contexts).toHaveLength(2);
    expect(contexts[0].state).toBe('closed');
    expect(sink).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(contexts[1]);
    expect(create.mock.results[0].value.play).toHaveBeenCalledWith({ kind: 'event' });
    off();
  });

  it('fades and suspends on hide, restores current scene only, releases every listener on teardown', async () => {
    const { ink, emit, hide, contexts, create, presets } = await game();
    const off = ink.bind();
    emit();
    await vi.dynamicImportSettled();
    const first = create.mock.results[0].value;
    hide(true);
    ink.setScene('pond');
    ink.playClash();
    expect(first.fadeOut).toHaveBeenCalledTimes(1);
    expect(first.dispose).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(75);
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(contexts[0].suspend).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    hide(false);
    await vi.dynamicImportSettled();
    const second = create.mock.results[1].value;
    expect(contexts).toHaveLength(1);
    expect(second.sync).toHaveBeenCalledWith('pond', false, presets.all);
    expect(second.play).not.toHaveBeenCalled();
    off();
    emit();
    expect(contexts).toHaveLength(1);
    expect(contexts[0].close).toHaveBeenCalledTimes(1);
    expect(second.dispose).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('preserves all-zero settings on re-enable; lifting one fader starts only that track', async () => {
    const { ink, emit, contexts, create } = await game(JSON.stringify(quiet));
    const off = ink.bind();
    emit();
    expect(contexts).toHaveLength(0);
    ink.enabled = false;
    ink.enabled = true;
    await vi.dynamicImportSettled();
    expect(ink.getMix()).toEqual(quiet);
    expect(contexts).toHaveLength(0);
    ink.setMix({ ...quiet, music: .45 });
    await vi.dynamicImportSettled();
    ink.playBreakthrough();
    ink.preview('effects');
    ink.preview('music');
    expect(create.mock.results[0].value.play.mock.calls).toEqual([[{ kind: 'preview', track: 'music' }]]);
    ink.setMix(quiet);
    await vi.advanceTimersByTimeAsync(75);
    expect(contexts[0].state).toBe('suspended');
    expect(vi.getTimerCount()).toBe(0);
    off();
  });

  it('sheds the silent device if the native suspend request fails', async () => {
    const { ink, emit, contexts, hide } = await game();
    const off = ink.bind();
    emit();
    await vi.dynamicImportSettled();
    contexts[0].suspend.mockRejectedValueOnce(new Error('unavailable'));
    hide(true);
    await vi.advanceTimersByTimeAsync(75);
    expect(contexts[0].state).toBe('closed');
    hide(false);
    await vi.dynamicImportSettled();
    expect(contexts[1].state).toBe('running');
    off();
  });

  it('queues resume behind an outstanding suspend even if the device still says running', async () => {
    const { ink, emit, contexts, hide, create } = await game();
    const off = ink.bind();
    emit();
    await vi.dynamicImportSettled();
    const ready = gate();
    contexts[0].suspend.mockReturnValueOnce(ready.promise);
    hide(true);
    await vi.advanceTimersByTimeAsync(75);
    hide(false);
    ready.finish();
    await vi.dynamicImportSettled();
    expect(contexts).toHaveLength(1);
    expect(contexts[0].resume).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledTimes(2);
    off();
  });

  it('survives mute/unmute during fade without leaving a second graph or stale suspension', async () => {
    const { ink, emit, contexts, create } = await game();
    const off = ink.bind();
    emit();
    await vi.dynamicImportSettled();
    ink.enabled = false;
    ink.playCrit();
    ink.enabled = true;
    ink.playThunder();
    await vi.advanceTimersByTimeAsync(80);
    await vi.dynamicImportSettled();
    expect(contexts).toHaveLength(1);
    expect(contexts[0].state).toBe('running');
    expect(create.mock.results[0].value.dispose).toHaveBeenCalledTimes(1);
    expect(create.mock.results[1].value.play.mock.calls).toEqual([[{ kind: 'thunder' }]]);
    expect(vi.getTimerCount()).toBe(0);
    off();
  });

  it('forwards scores and legacy signals; a furnace finish cannot recolour later rituals', async () => {
    const { ink, emit, create } = await game();
    const off = ink.bind();
    emit();
    await vi.dynamicImportSettled();
    const notes = [['brush', 2200, 1400, .066, .045]] as const;
    ink.playInk('拾珠', .073, notes);
    ink.playChime(2);
    ink.playStyleSkill('formation');
    ink.playSwordSwing();
    ink.playClash();
    ink.playThunder();
    ink.playCrit();
    ink.playParry();
    ink.playPoiseBreak();
    ink.playPerfectDodge();
    ink.playForge();
    ink.playEventCard();
    ink.playSingularityAwaken();
    ink.asPill(() => ink.playBreakthrough());
    expect(() => ink.asPill(() => { throw new Error('stopped'); })).toThrow('stopped');
    ink.playBreakthrough();
    expect(create.mock.results[0].value.play.mock.calls.flat()).toEqual([
      { kind: 'ink', name: '拾珠', interval: .073, notes }, { kind: 'chime', step: 2 },
      { kind: 'style', style: 'formation' },
      ...['swing', 'clash', 'thunder', 'crit', 'parry', 'poise', 'dodge', 'forge', 'event',
        'awakening', 'pill', 'breakthrough'].map(kind => ({ kind })),
    ]);
    off();
  });
});

it('题音在手势前、设备连接中、后台、淡出和静音期直接丢弃，不覆盖旧 pending', async () => {
  const { ink, emit, hide, create, resume, contexts } = await game(JSON.stringify(custom));
  const off = ink.bind();
  const strike = () => ink.playInk('v15:Q4:open', .12, [['brush',1325,409,.048,.021]]);
  expect(strike()).toBeUndefined();
  emit('click', {isTrusted:false});
  expect(contexts).toHaveLength(0);
  const waiting = gate();
  resume.mockImplementationOnce(() => waiting.promise);
  emit();
  ink.playThunder();
  strike();
  waiting.finish();
  await vi.dynamicImportSettled();
  const first = create.mock.results[0].value;
  expect(first.play.mock.calls).toEqual([[{kind:'thunder'}]]);
  hide(true);
  strike();
  hide(false);
  strike();
  await vi.advanceTimersByTimeAsync(75);
  await vi.dynamicImportSettled();
  const graph = create.mock.results.at(-1)!.value;
  ink.setMix({...custom,effects:0});
  strike();
  ink.setMix(custom);
  expect(graph.play).not.toHaveBeenCalled();
  graph.play.mockReturnValue(true);
  expect(strike()).toMatchObject({effects:custom.effects,trustedGesture:true});
  expect(graph.play).toHaveBeenCalledOnce();
  off();
});
