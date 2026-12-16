// Browser-side test entry. Vite resolves the same cue mapping and graph as the
// game; there are no test oscillators, sample banks or reference recordings.
import { createSoundscape } from '../../../src/audio/soundscape';
import { auditSamples, auditViolations } from '../../../src/audio/auditMetrics';
import { inkSynth, INK_PRESETS } from '../../../src/audio/inkSynth';
import { BattleScore } from '../../../src/components/towerInk/score';

const forms = ['sword', 'heavy', 'poison', 'thunder', 'star'];
const places = ['mountain', 'rain', 'snow', 'kiln', 'stars', 'incense', 'mist', 'lantern',
  'blade', 'pond', 'tomb', 'ferry', 'map', 'market', 'alchemy', 'battle'];
const silence = { ambient: 0, music: 0, effects: 0 };
const { all, effects } = INK_PRESETS;
const air = { ...silence, ambient: all.ambient };
const strings = { ...silence, music: all.music };
const db = x => 20 * Math.log10(Math.max(x, 1e-12));

// Hann-windowed, non-overlapping 1024-sample DFT blocks, summed as power
// per channel. No A-weighting; this is a colour indicator, not a hearing test.
function colour(channels, rate) {
  const n = 1024, reverse = [], cos = [], sin = [];
  for (let i = 0; i < n; i++) {
    reverse[i] = parseInt(i.toString(2).padStart(10, '0').split('').reverse().join(''), 2);
    cos[i] = Math.cos(2 * Math.PI * i / n);
    sin[i] = -Math.sin(2 * Math.PI * i / n);
  }
  const a = new Float64Array(n), b = new Float64Array(n);
  let power = 0, high = 0, moment = 0;
  for (const lane of channels) for (let at = 0; at + n <= lane.length; at += n) {
    b.fill(0);
    for (let i = 0; i < n; i++) a[reverse[i]] = lane[at + i] * (.5 - .5 * cos[i]);
    for (let size = 2; size <= n; size *= 2) {
      for (let start = 0; start < n; start += size) for (let d = 0; d < size / 2; d++) {
        const i = start + d, j = i + size / 2, k = d * n / size;
        const real = cos[k] * a[j] - sin[k] * b[j], imag = sin[k] * a[j] + cos[k] * b[j];
        a[j] = a[i] - real; b[j] = b[i] - imag;
        a[i] += real; b[i] += imag;
      }
    }
    for (let i = 1; i < n / 2; i++) {
      const hz = i * rate / n, p = a[i] ** 2 + b[i] ** 2;
      power += p; moment += hz * p;
      if (hz >= 5000) high += p;
    }
  }
  return { centroidHz: power ? moment / power : 0, highPercent: power ? 100 * high / power : 0 };
}

function slope(channels, rate, from, to) {
  const a = Math.max(1, Math.round(from * rate)), b = Math.round(to * rate);
  let maximum = 0;
  for (const lane of channels) for (let i = a; i < b; i++) maximum = Math.max(maximum, Math.abs(lane[i] - lane[i - 1]));
  return maximum;
}

function windowRms(channels, rate, from, to) {
  const a = Math.round(from * rate), b = Math.round(to * rate);
  let sum = 0;
  for (const lane of channels) for (let i = a; i < b; i++) sum += lane[i] ** 2;
  return Math.sqrt(sum / (channels.length * (b - a)));
}

// Encode only after analysing the unaltered floating-point graph output.
// No normalisation, fade or concatenation is performed by the exporter.
function pcm16([left, right]) {
  const view = new DataView(new ArrayBuffer(4 * left.length));
  for (let i = 0; i < left.length; i++) {
    view.setInt16(i * 4, Math.round(left[i] * 32767), true);
    view.setInt16(i * 4 + 2, Math.round(right[i] * 32767), true);
  }
  const bytes = new Uint8Array(view.buffer);
  if (bytes.toBase64) return bytes.toBase64();
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}

// Only redirect the synchronous notifications, not the score or voice code.
// Keep the live game's exact intervals, pitches, note arrays and octave caps.
function harvestScore() {
  const cues = [], score = new BattleScore(), old = inkSynth.playInk;
  inkSynth.playInk = (name, interval, notes) => cues.push({ kind: 'ink', name, interval, notes });
  try {
    for (let i = 0; i < 9; i++) {
      score.listen({ tick: 24 * i, effects: [], log: [],
        flow: { kills: 1 + i, picked: 1 + 3 * i, streak: 1 + 2 * i } });
    }
  } finally { inkSynth.playInk = old; }
  return cues;
}

// Capture automation while leaving WebAudio to calculate the actual wave.
function transition(graph, at) {
  graph.planUntil(at); // exclude wind filter automation placed before the switch
  const ramps = [], saved = new Map();
  for (const name of ['linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setValueCurveAtTime']) {
    const old = AudioParam.prototype[name];
    saved.set(name, old);
    AudioParam.prototype[name] = function (value, t, duration) {
      const seconds = duration ?? t - at;
      if (seconds >= .6 && seconds <= .9) ramps.push({ name, seconds, to: duration ? value.at(-1) : value });
      return Reflect.apply(old, this, arguments);
    };
  }
  try { graph.sync('kiln', false, air, at); }
  finally { for (const [name, fn] of saved) AudioParam.prototype[name] = fn; }
  return ramps;
}

// Count native short-source schedules independently of the engine's slots.
// Interval ends include explicit stops (a silent, still playing source costs
// render work). Small playback-rate bends are integrated between their knots.
function observeSources(ctx) {
  const make = ctx.createBufferSource.bind(ctx), spans = [];
  let beds = 0;
  ctx.createBufferSource = () => {
    const source = make(), speed = source.playbackRate, changes = [];
    const start = source.start.bind(source), stop = source.stop.bind(source);
    for (const key of ['setValueAtTime', 'linearRampToValueAtTime']) {
      const fn = speed[key].bind(speed);
      speed[key] = (value, t) => {
        changes.push([t, value, key === 'linearRampToValueAtTime']);
        return fn(value, t);
      };
    }
    let span;
    source.start = (at = 0, ...args) => {
      start(at, ...args);
      if (source.loop) { beds++; return; }
      let remain = source.buffer.duration, cursor = at, pitch = speed.value;
      for (const [time, value, linear] of changes) {
        if (time > cursor) {
          const dt = time - cursor, delta = linear ? value - pitch : 0;
          const consumed = dt * (pitch + delta / 2);
          if (consumed >= remain) {
            cursor += 2 * remain / (pitch + Math.sqrt(pitch ** 2 + 2 * delta * remain / dt));
            remain = 0;
            break;
          }
          remain -= consumed;
          cursor = time;
        }
        pitch = value;
      }
      span = [at, cursor + remain / pitch];
      spans.push(span);
    };
    source.stop = (at = ctx.currentTime) => {
      stop(at);
      if (span) span[1] = Math.min(span[1], at);
    };
    return source;
  };
  return () => ({
    short: Math.max(0, ...spans.map(([at]) => spans.filter(([start, end]) => start <= at && end > at).length)),
    beds,
  });
}

export async function render(rate, keepSamples) {
  const rows = {}, failures = [], cues = harvestScore();
  const insist = (result, why) => { if (!result) failures.push(why); };
  insist(cues.length === 18 && new Set(cues.map(c => c.name)).size === 2, 'BattleScore notifications');
  const flight = (s, time) => cues.forEach((cue, i) => s.play(cue, time + .1 * i));

  async function take(name, scene, mix, seconds, arrange = () => {}, muted = false, fade = .06) {
    const ctx = new OfflineAudioContext(2, Math.round((seconds + .35) * rate), rate);
    const observe = observeSources(ctx);
    const graph = createSoundscape(ctx);
    let buffer, scheduled, native;
    try {
      graph.sync(scene, false, mix, 0);
      arrange(graph);
      graph.planUntil(seconds);
      scheduled = graph.snapshot();
      graph.fadeOut(fade, seconds);
      native = observe();
      buffer = await ctx.startRendering();
    } finally { graph.dispose(); }
    const clean = graph.snapshot();
    insist(clean.disposed && clean.activeNodes === 0 && clean.timers === 0 && clean.layers === 0 && clean.voices === 0,
      name + ': incomplete release ' + JSON.stringify(clean));
    insist(scheduled.timers === 0 && scheduled.maxVoices <= 12, name + ': offline timers or excess voices');
    insist(native.beds <= 7 && native.short <= scheduled.maxVoices, name + ': native sources exceed voice budget');
    const samples = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const m = auditSamples(samples, rate);
    for (const violation of auditViolations(m, muted)) failures.push(name + ': ' + violation);
    rows[name] = { ...m, ...colour(samples, rate), fadeStep: slope(samples, rate, seconds, seconds + fade + .1),
      seconds: buffer.duration, native, maxVoices: scheduled.maxVoices,
      played: scheduled.played, dropped: scheduled.dropped };
    if (rate === 48000 && (name === 'audition' || keepSamples) && m.peak <= .95 && !m.invalid) {
      await window.publishWav(name, pcm16(samples));
    }
    return samples;
  }

  const oldRandom = Math.random;
  Math.random = () => { throw Error('Audio touched the game random stream'); };
  try {
    for (const place of places) await take(place, place, air, 8);
    for (const place of places.slice(0, 5)) await take(place + '-full', place, all, 12);

    const specimens = {
      qin: ['mountain', { kind: 'preview', track: 'music' }],
      bell: ['stars', { kind: 'confluence' }],
      seal: ['rain', { kind: 'seal' }],
      pill: ['kiln', { kind: 'pill' }],
      brush: ['mist', { kind: 'unroll' }],
      ...Object.fromEntries(forms.map(form => [form, ['battle', { kind: 'stroke', form }]])),
      ...Object.fromEntries(['crit', 'parry', 'poise', 'dodge'].map(k => [k, ['battle', { kind: k }]])),
    };
    for (const [key, [scene, cue]] of Object.entries(specimens)) {
      const sample = await take(key, scene, key === 'qin' ? strings : effects, 3, s => {
        insist(s.play(cue, .25), key + ': cue rejected');
      });
      rows[key].attackStep = slope(sample, rate, .25, .35);
    }
    await take('harvest', 'battle', effects, 3, s => flight(s, .25));
    insist(rows.harvest.played === cues.length, 'not all score steps voiced');

    const strongestBed = Math.max(...places.slice(0, 5).map(k => rows[k].rms));
    const headroomDb = Object.fromEntries(['sword', 'parry', 'seal'].map(k => [k, db(rows[k].active / strongestBed)]));
    insist(Math.min(...Object.values(headroomDb)) >= 6, 'insufficient foreground/background separation');
    const ref = await take('reference', 'rain', air, 8);
    const halfDb = {};
    for (const [track, reference, scene, mix, cue] of [
      ['ambient', 'reference', 'rain', air],
      ['music', 'qin', 'mountain', strings, specimens.qin[1]],
      ['effects', 'seal', 'rain', effects, specimens.seal[1]],
    ]) {
      const key = 'half-' + track;
      await take(key, scene, { ...mix, [track]: mix[track] / 2 }, cue ? 3 : 8,
        s => { if (cue) insist(s.play(cue, .25), key + ': rejected'); });
      halfDb[track] = db(rows[key].rms / rows[reference].rms);
      insist(Math.abs(halfDb[track] + 6.0206) < 1, key + ': slider gain');
    }
    const solo = await take('strings', 'mountain', strings, 8);
    const padded = await take('strings-duck', 'mountain', strings, 8, s => {
      s.sync('mountain', true, strings, 2);
      s.sync('mountain', false, strings, 7);
    });
    const stringsDb = db(windowRms(padded, rate, 3, 6.9) / windowRms(solo, rate, 3, 6.9));
    insist(stringsDb <= -3, 'music did not recede');
    const duck = await take('dialogue', 'rain', air, 8, s => {
      s.sync('rain', true, air, 2);
      s.sync('rain', false, air, 5);
    });
    const relative = (from, to) => db(windowRms(duck, rate, from, to) / windowRms(ref, rate, from, to));
    const dialogueDb = [relative(1, 1.8), relative(3, 4.7), relative(6.5, 7.9)];
    insist(Math.abs(dialogueDb[0]) < .1 && dialogueDb[1] <= -3 && Math.abs(dialogueDb[2]) < 1, 'duck or recovery');
    let ramps;
    const cross = await take('crossfade', 'rain', air, 5, s => { ramps = transition(s, 2); });
    const quietest = Math.min(...Array.from({ length: 18 }, (_, i) => windowRms(cross, rate, 2 + i / 20, 2.05 + i / 20)));
    const near = Math.min(windowRms(cross, rate, 1, 2), windowRms(cross, rate, 3, 4));
    const dipDb = db(quietest / near);
    const crossStep = slope(cross, rate, 2, 2.9);
    insist(ramps.some(r => r.to < .001 && ramps.some(q => q.to > .001 && q.seconds === r.seconds))
      && dipDb > -20, 'crossfade path or dropout');

    await take('mute', 'rain', silence, 3, s => {
      s.play({ kind: 'parry' }, .5);
      s.play({ kind: 'seal' }, 1.2);
    }, true);
    // Force a fade in the middle of an audible hit, not after its tail.
    const stopped = await take('mute-mid-hit', 'rain', all, .85, s => {
      insist(s.play({ kind: 'parry' }, .81), 'interrupted cue rejected');
    }, false, .035);
    const afterStop = windowRms(stopped, rate, .96, 1.19);
    insist(windowRms(stopped, rate, .83, .85) > .001 && afterStop < 1e-5, 'mid-hit mute did not settle');
    let attempts = 0, accepted = 0;
    await take('horde', 'battle', { ambient: 1, music: 1, effects: 1 }, 6.2, s => {
      for (let frame = 0; frame < 300; frame++) {
        const at = .1 + frame / 60;
        for (const cue of [{ kind: 'stroke', form: forms[frame % 5] }, { kind: 'crit' }, { kind: 'parry' },
          { kind: 'poise' }, { kind: 'thunder' }, cues[frame % 18], cues[frame % 18]]) {
          attempts++;
          if (s.play(cue, at)) accepted++;
        }
      }
    });
    insist(accepted > 0 && accepted < attempts / 2 && rows.horde.dropped > 0, 'no effective burst protection');

    await take('crit-pair', 'battle', effects, 1, s => {
      s.play({ kind: 'stroke', form: 'sword' }, .25);
      s.play({ kind: 'crit' }, .25);
      s.play({ kind: 'crit' }, .25);
    });
    insist(rows['crit-pair'].played === 2 && rows['crit-pair'].dropped === 1, 'same-tick accent mask or duplicate');
    const stressMix = { ambient: 1, music: 1, effects: 1 };
    await take('switch-storm', 'mountain', stressMix, 28, s => {
      const scenes = ['mountain', 'rain', 'tomb', 'stars', 'battle', 'map', 'pond', 'kiln', 'market', 'ferry'];
      const verbs = ['crit', 'parry', 'thunder', 'swing', 'poise', 'seal', 'chime', 'dodge', 'charge', 'confluence', 'clash', 'ink'];
      for (let n = 0; n < 670; n++) {
        const at = .04 * n, phase = n % 105;
        if (!phase) s.sync(scenes[n / 105], n % 2 === 0, stressMix, at);
        if (phase >= 89 && phase % 3 === 0) s.sync(scenes[n % scenes.length], false, stressMix, at);
        const kind = verbs[n % verbs.length];
        s.play(kind === 'chime' ? { kind, step: n % 6 } : kind === 'ink'
          ? { kind, name: '拾珠', interval: .073, notes: [['sine', 880, 880, .18, .021]] } : { kind }, at);
      }
    });
    const storm = rows['switch-storm'];
    insist(storm.played + storm.dropped === 670 && storm.native.short > 0, 'transition stress skipped a cue');

    // One continuous production graph. Scene changes and taps, not a
    // separate composition; all times below are relative to the same clock.
    const events = [
      [0, '仙山'], [.65, '拨弦', { kind: 'preview', track: 'music' }],
      [3.5, '夜雨', 'rain'], [4.45, '展卷', { kind: 'unroll' }], [5.55, '落印', { kind: 'seal' }],
      [6.9, '药窟', 'kiln'], [7.95, '黄金窗口', { kind: 'golden' }], [9.1, '成丹', { kind: 'pill' }],
      [10.6, '问星废殿', 'stars'], [11.55, '三景合流', { kind: 'confluence' }],
      [14.1, '斗法', 'battle'],
      ...forms.map((form, i) => [15 + i * .55, ['御剑', '斩岳', '千蛊', '引雷', '星轨'][i], { kind: 'stroke', form }]),
      [18.1, '金钟弹反', { kind: 'parry' }], [19.7, '连斩、拾珠'], [22.8, '淡出'],
    ];
    await take('audition', 'mountain', all, 22.8, s => {
      for (const [at, title, cue] of events) {
        if (typeof cue === 'string') s.sync(cue, false, all, at);
        else if (cue) insist(s.play(cue, at), 'missed audition cue ' + title);
        else if (title === '连斩、拾珠') {
          // Illustrative, irregular taps on the 120 Hz game clock. The
          // isolated harvest test above deliberately stays at 100 ms.
          const ticks = [0, 10, 29, 36, 52, 64, 100, 107, 122, 132, 145, 151, 199, 208, 226, 236, 257, 272];
          cues.forEach((item, i) => insist(s.play(item, at + ticks[i] / 120), 'missed ' + item.name));
        }
      }
    });
    return { rate, rows, headroomDb, dialogueDb, halfDb, stringsDb, ramps, dipDb, crossStep, afterStop, attempts, accepted, failures,
      playlist: events.map(([at, title]) => [at, title]) };
  } finally { Math.random = oldRandom; }
}
