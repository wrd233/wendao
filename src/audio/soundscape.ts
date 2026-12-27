import { makeImpulse, makeLimiter, stream, weatherTape, type Room, type Score } from './acoustics';
import { landscapes, particle, phrase, textures, type Texture } from './landscapes';
import type { InkCue, InkMix, InkScene } from './inkTypes';
import { cueScore } from './voices';

const CROSSFADE = .76;
const TRACKS = ['ambient', 'music', 'effects'] as const;
const SLOTS = { ordinary: 8, accent: 10, backdrop: 12 };
const cooldown: Partial<Record<InkCue['kind'], number>> = {
  'tap-wood': .055, 'tap-jade': .055, 'sheet-open': .08, 'sheet-close': .08, deny: .13,
  preview: .12, breath: .17, page: .15, seal: .25, unroll: .33, heat: .18, golden: .34, pill: .31,
  scan: .32, confluence: .72, charge: .53, chime: .075, breakthrough: .67, clash: .078, thunder: .17,
  swing: .078, crit: .092, parry: .15, poise: .23, dodge: .19, style: .21, stroke: .083,
  awakening: .84, forge: .19, event: .22,
};
// A crit often shares a simulation tick with the stroke that caused it.
// The highlight has its own cooldown; don't let the attack swallow it.
const fighting = new Set(['clash', 'thunder', 'swing', 'style', 'stroke']);
const accent = new Set(['parry', 'dodge', 'crit', 'poise', 'thunder', 'breakthrough', 'awakening', 'charge', 'seal', 'confluence', 'pill', 'gavel']);
type Role = keyof typeof SLOTS;
type Track = keyof InkMix;

// A ramp may be interrupted halfway, including on WebKit versions without
// cancelAndHoldAtTime. Keep its knots so the next segment starts precisely
// where that ramp was, not at the previous target or at AudioParam.value.
function envelope(param: AudioParam, initial: number) {
  let knots = [[0, initial]];
  param.value = initial;
  return (at: number, to: number, seconds: number, hold?: number) => {
    let value = knots[0][1];
    for (let i = 1; i < knots.length; i++) {
      const [t, end] = knots[i];
      if (t > at) {
        const start = knots[i - 1][0];
        value += (end - value) * Math.max(0, at - start) / (t - start);
        break;
      }
      value = end;
    }
    param.cancelScheduledValues(at);
    param.linearRampToValueAtTime(value, at);
    knots = [[at, value], [at + seconds, to]];
    if (hold !== undefined) {
      knots.push([at + seconds + hold, to], [at + seconds + hold + .47, 1]);
    }
    for (const [t, gain] of knots.slice(1)) param.linearRampToValueAtTime(gain, t);
  };
}

interface Stem {
  ramp: ReturnType<typeof envelope>;
  retire: number;
  disconnect: () => void;
}
interface Bed extends Stem {
  filter: BiquadFilterNode;
  swell: GainNode;
}
interface Voice {
  role: Role;
  end: number;
  source: AudioBufferSourceNode;
  level: GainNode;
  leaving: boolean;
}

// The audio clock is the only score clock. A live context wakes at low
// frequency to place gestures; an offline one can schedule the same score in
// chronological order using sync / play / planUntil before startRendering.
export function createSoundscape(ctx: BaseAudioContext) {
  const offline = 'startRendering' in ctx;
  const nodes = new Set<AudioNode>();
  const own = <T extends AudioNode>(node: T) => { nodes.add(node); return node; };
  const release = (...list: AudioNode[]) => {
    for (const node of list) if (nodes.delete(node)) node.disconnect();
  };
  const gain = (level = 1) => {
    const g = own(ctx.createGain());
    g.gain.value = level;
    return g;
  };

  const tracks = { ambient: gain(), music: gain(), effects: gain() };
  const levels = {
    ambient: envelope(tracks.ambient.gain, 0),
    music: envelope(tracks.music.gain, 0),
    effects: envelope(tracks.effects.gain, 0),
  };
  const reading = gain();
  const impact = gain();
  const sum = gain();
  const dialogue = envelope(reading.gain, 1);
  const dip = envelope(impact.gain, 1);
  tracks.ambient.connect(reading);
  tracks.music.connect(reading);
  reading.connect(impact).connect(sum);
  tracks.effects.connect(sum);

  const highpass = own(ctx.createBiquadFilter());
  highpass.type = 'highpass';
  highpass.frequency.value = 43;
  highpass.Q.value = 1 / Math.SQRT2;
  const compressor = own(ctx.createDynamicsCompressor());
  compressor.threshold.value = -14;
  compressor.knee.value = 9;
  compressor.ratio.value = 4;
  compressor.attack.value = .003;
  compressor.release.value = .14;
  const soft = own(ctx.createWaveShaper());
  soft.curve = makeLimiter();
  const out = gain();
  const master = envelope(out.gain, 1);
  sum.connect(highpass).connect(compressor).connect(soft).connect(out).connect(ctx.destination);

  const rooms = new Map<Room, Stem>();
  const beds = new Map<Texture, Bed>();
  const voices = new Set<Voice>();
  const recent = new Map<string, number>();
  const bank = new Map<string, AudioBuffer>();
  let samples = 0;
  let noise: AudioBuffer | undefined;
  let scene: InkScene | undefined;
  let mix: InkMix = { ambient: 0, music: 0, effects: 0 };
  let duck = false;
  let closing = false;
  let disposed = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let maxVoices = 0;
  let dropped = 0;
  let played = 0;
  let battle = -Infinity;
  let nextWind = Infinity;
  let nextGrain = Infinity;
  let nextString = Infinity;
  const breeze = stream(2731);
  const clouds = stream(18293);
  const musician = stream(65539);
  const touch = stream(1676149);

  function setRoom(space: Room, at: number) {
    if (!rooms.has(space)) {
      const convolver = own(ctx.createConvolver());
      const left = makeImpulse(space, ctx.sampleRate, 0);
      const ir = ctx.createBuffer(2, left.length, ctx.sampleRate);
      ir.getChannelData(0).set(left);
      ir.getChannelData(1).set(makeImpulse(space, ctx.sampleRate, 1));
      convolver.normalize = false;
      convolver.buffer = ir;
      const send = gain(0);
      sum.connect(send).connect(convolver).connect(highpass);
      rooms.set(space, {
        ramp: envelope(send.gain, 0), retire: Infinity,
        disconnect() { sum.disconnect(send); release(send, convolver); },
      });
    }
    const wet = { mountain: .21, cave: .27, water: .17, battle: .091 };
    for (const [id, room] of rooms) {
      if (id === space) {
        room.ramp(at, wet[id], CROSSFADE);
        room.retire = Infinity;
      } else if (room.retire === Infinity) {
        room.ramp(at, 0, CROSSFADE);
        room.retire = at + CROSSFADE + .9;
      }
    }
  }

  function atmosphere(texture: Texture, at: number) {
    if (!noise) {
      // Each stem enters an independent place on this stereo tape and runs
      // at a different speed. No event, note or whole scene is looped.
      noise = ctx.createBuffer(2, Math.round(ctx.sampleRate * 2.37), ctx.sampleRate);
      for (let c = 0; c < 2; c++) weatherTape(noise.getChannelData(c), ctx.sampleRate, 57311 + c * 3499);
    }
    const [freq, q, speed, level] = textures[texture];
    const source = own(ctx.createBufferSource());
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = speed;
    const filter = own(ctx.createBiquadFilter());
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const swell = gain(level);
    const volume = gain(0);
    source.connect(filter).connect(swell).connect(volume).connect(tracks.ambient);
    source.start(at, noise.duration * breeze());
    beds.set(texture, {
      filter, swell, ramp: envelope(volume.gain, 0), retire: Infinity,
      disconnect() { source.stop(); release(source, filter, swell, volume); },
    });
  }

  function blend(id: InkScene, at: number, audible: boolean) {
    const air = audible ? landscapes[id].air : {};
    for (const key of Object.keys(air) as Texture[]) {
      if (!beds.has(key)) atmosphere(key, at);
    }
    for (const [key, layer] of beds) {
      const target = air[key] ?? 0;
      if (!target && layer.retire !== Infinity) continue;
      layer.ramp(at, target, CROSSFADE);
      layer.retire = target ? Infinity : at + CROSSFADE + .02;
    }
  }

  function buffer(key: string, score: () => Score) {
    const known = bank.get(key);
    if (known) {
      bank.delete(key);
      bank.set(key, known);
      return known;
    }
    let seed = 97;
    for (let i = 0; i < key.length; i++) seed = (Math.imul(seed, 31) + key.charCodeAt(i)) >>> 0;
    const pcm = score().render(ctx.sampleRate, seed);
    const audio = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
    audio.getChannelData(0).set(pcm);
    bank.set(key, audio);
    samples += audio.length;
    // At most 24s of mono strikes, even with arbitrary legacy score names.
    for (const [old, entry] of bank) {
      if (samples <= ctx.sampleRate * 24 && bank.size <= 96) break;
      bank.delete(old);
      samples -= entry.length;
    }
    return audio;
  }

  function releaseVoice(v: Voice) {
    v.source.onended = null;
    release(v.source, v.level);
    voices.delete(v);
  }

  function emit(key: string, score: () => Score, track: Track, at: number, role: Role, pitch: number, silk = false) {
    if (!mix[track]) return false;
    let total = 0;
    let front = 0;
    let plain = 0;
    for (const v of voices) if (v.end > at) {
      total++;
      if (v.role !== 'backdrop') front++;
      if (v.role === 'ordinary') plain++;
    }
    if (total >= SLOTS.backdrop || (role !== 'backdrop' && front >= SLOTS.accent) ||
        (role === 'ordinary' && plain >= SLOTS.ordinary)) return false;
    const audio = buffer(key, score);
    const source = own(ctx.createBufferSource());
    const level = gain();
    source.buffer = audio;
    source.playbackRate.setValueAtTime(pitch, at);
    if (silk) {
      // A tiny, late left-hand vibrato. The onset is left clean.
      source.playbackRate.setValueAtTime(pitch, at + .19);
      for (let i = 1; i <= 9; i++) {
        const depth = .004 * (1 - i / 9);
        source.playbackRate.linearRampToValueAtTime(pitch + (i % 2 ? depth : -depth), at + .19 + .108 * i);
      }
    }
    source.connect(level).connect(tracks[track]);
    const voice = { role, end: at + audio.duration / pitch + .005, source, level, leaving: false };
    voices.add(voice);
    maxVoices = Math.max(maxVoices, total + 1);
    source.onended = () => releaseVoice(voice);
    source.start(at);
    return true;
  }

  function collect() {
    // In an offline render, scheduling a future ramp must never disconnect
    // today's graph: cleanup uses rendered time, not lookahead.
    for (const [key, room] of rooms) if (room.retire <= ctx.currentTime) {
      room.disconnect();
      rooms.delete(key);
    }
    for (const [key, bed] of beds) if (bed.retire <= ctx.currentTime) {
      bed.disconnect();
      beds.delete(key);
    }
  }

  function planUntil(until: number) {
    if (!scene || closing || !Number.isFinite(until)) return;
    collect();
    const landscape = landscapes[scene];
    const now = ctx.currentTime;
    // Skip missed grains after a frozen tab. There is no backlog to replay.
    if (!offline) {
      nextWind = Math.max(now, nextWind);
      nextGrain = Math.max(now, nextGrain);
      nextString = Math.max(now, nextString);
    }
    while (Math.min(nextWind, nextGrain, nextString) <= until) {
      const at = Math.min(nextWind, nextGrain, nextString);
      if (at === nextWind) {
        const span = 1.2 + breeze() * 2.1;
        for (const [key, layer] of beds) if (layer.retire === Infinity) {
          const [hz, , , level] = textures[key];
          const depth = key === 'iron' || key === 'vault' ? .05 : .44;
          const freq = hz * (1 + depth * (breeze() - .5));
          layer.filter.frequency.linearRampToValueAtTime(freq, at + span);
          layer.swell.gain.linearRampToValueAtTime(level * (.72 + .48 * breeze()), at + span);
        }
        nextWind = at + span;
      } else if (at === nextGrain) {
        const { grain, interval } = landscape;
        emit(grain, () => particle(grain), 'ambient', at, 'backdrop', .78 + .46 * clouds());
        nextGrain = at + interval * (.61 + clouds() * 1.28);
      } else {
        const degree = musician() < .42 ? 0 : 1 + Math.floor(musician() * 4);
        const reply = musician() < .22;
        const key = [landscape.voice, landscape.key, degree, reply].join(':');
        emit(key, () => phrase(landscape, degree, reply), 'music', at, 'backdrop',
          .995 + .01 * musician(), landscape.voice !== 'bell');
        nextString = at + 8.2 + musician() * 13.8;
      }
    }
  }

  function stopClock() {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  }

  function tick() {
    planUntil(ctx.currentTime + .46);
    if (nextWind === Infinity && nextString === Infinity && !beds.size && rooms.size <= 1) stopClock();
  }

  function sync(id: InkScene, spoken: boolean, next: InkMix, at = ctx.currentTime) {
    if (closing) return;
    planUntil(at);
    const changed = scene !== id;
    for (const track of TRACKS) if (next[track] !== mix[track]) levels[track](at, next[track], .026);
    if (duck !== spoken) dialogue(at, spoken ? .49 : 1, spoken ? .17 : .44);
    if (changed) {
      if (!scene || landscapes[scene].room !== landscapes[id].room) setRoom(landscapes[id].room, at);
      for (const v of voices) if (v.role === 'backdrop' && !v.leaving) {
        v.leaving = true;
        v.level.gain.setValueAtTime(1, at);
        v.level.gain.linearRampToValueAtTime(0, at + CROSSFADE);
        v.end = Math.min(v.end, at + CROSSFADE);
        // Free the actual source at the same boundary as its voice slot.
        // A gain of zero by itself would still leave a pluck running.
        v.source.stop(v.end);
      }
    }
    if (changed || !mix.ambient !== !next.ambient) {
      blend(id, at, next.ambient > 0);
      nextWind = next.ambient ? at : Infinity;
      nextGrain = next.ambient ? at + .62 + clouds() * landscapes[id].interval : Infinity;
    }
    if (changed || !mix.music !== !next.music) {
      nextString = next.music && landscapes[id].voice !== 'none' ? at + 2.3 + 3.6 * musician() : Infinity;
    }
    scene = id;
    mix = next;
    duck = spoken;
    if (!offline && timer === undefined && (beds.size || nextString !== Infinity || rooms.size > 1)) {
      tick();
      if (beds.size || nextString !== Infinity || rooms.size > 1) timer = setInterval(tick, 360);
    }
  }

  function play(cue: InkCue, at = ctx.currentTime) {
    const track = cue.kind === 'preview' ? cue.track : 'effects';
    if (closing || !mix[track]) return false;
    if (offline) planUntil(at);
    const id = cue.kind === 'ink' ? 'ink:' + cue.name : cue.kind === 'preview' ? 'preview:' + track : cue.kind;
    const gap = cue.kind === 'ink' ? Math.max(.045, cue.interval) : cooldown[cue.kind] ?? .11;
    const combat = fighting.has(cue.kind);
    if (at - (recent.get(id) ?? -Infinity) < gap || (combat && at - battle < .045)) {
      dropped++;
      return false;
    }
    const high = accent.has(cue.kind);
    // Vary playback, keeping one cached PCM buffer per material.
    const material = cue.kind.startsWith('tap-') || cue.kind.startsWith('sheet-') || cue.kind === 'deny';
    const pitch = 1 + (material ? .12 : .072) * (touch() - .5);
    const playedNow = emit(JSON.stringify(cue), () => cueScore(cue), track, at, high ? 'accent' : 'ordinary',
      pitch, cue.kind === 'preview' && track === 'music');
    if (!playedNow) {
      dropped++;
      return false;
    }
    if (high) dip(at, .58, .032, cue.kind === 'breakthrough' || cue.kind === 'awakening' ? .88 : .24);
    if (combat) battle = at;
    if (recent.size >= 96) recent.delete(recent.keys().next().value ?? '');
    recent.set(id, at);
    played++;
    return true;
  }

  function fadeOut(seconds = .035, at = ctx.currentTime) {
    if (closing) return;
    planUntil(at);
    closing = true;
    stopClock();
    master(at, 0, seconds);
  }

  function dispose() {
    if (disposed) return;
    disposed = closing = true;
    stopClock();
    for (const v of voices) {
      v.source.stop();
      releaseVoice(v);
    }
    for (const layer of beds.values()) layer.disconnect();
    beds.clear();
    rooms.clear();
    bank.clear();
    recent.clear();
    noise = undefined;
    for (const node of nodes) release(node);
  }

  function snapshot() {
    return { voices: voices.size, layers: beds.size, activeNodes: nodes.size,
      timers: Number(timer !== undefined), played, dropped, maxVoices, disposed };
  }

  return { sync, play, planUntil, fadeOut, dispose, snapshot };
}
