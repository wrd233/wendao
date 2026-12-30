// A score is struck once, then kept as one short mono buffer. A bell with six
// partials costs one playback voice, not six oscillators on every collision.
export type Room = 'mountain' | 'cave' | 'water' | 'battle';
export type StringKind = 'qin' | 'zheng' | 'harmonic';
type Material = 'bronze' | 'jade' | 'wood' | 'iron' | 'stone';
type Mode = readonly [multiple: number, level: number, decay: number];

// The closely split low mode on the bowl gives it a slow beating tail. The
// upper modes and the wood block's cavity lose energy much sooner.
const modes: Record<Material, readonly Mode[]> = {
  bronze: [[1, .86, 4], [1.009, .32, 5], [1.48, .38, 6], [2.106, .43, 6.2], [2.81, .21, 9], [4.13, .14, 15]],
  jade: [[1, 1, 5], [2.056, .34, 6], [2.621, .15, 10], [3.913, .11, 17], [5.14, .05, 25]],
  wood: [[1, 1, 6], [1.47, .42, 11], [2.87, .32, 18], [4.61, .16, 24]],
  iron: [[1, .74, 6], [1.421, .34, 10], [2.756, .4, 8], [3.015, .15, 11], [4.72, .22, 19]],
  stone: [[1, .83, 5], [1.66, .35, 6], [2.31, .29, 11], [3.82, .13, 15]],
};

export function stream(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const TAU = Math.PI * 2;
const rooms = {
  mountain: { length: .72, path: .037, damping: .61 },
  cave: { length: .87, path: .018, damping: .42 },
  water: { length: .51, path: .024, damping: .32 },
  battle: { length: .19, path: .009, damping: .73 },
};

// Low-pass one innovation into the next rather than cutting two unrelated
// hiss samples together. The 12 ms equal-power join ends on the exact
// predecessor of sample zero; unlike fading to silence it leaves no pulse.
export function weatherTape(samples: Float32Array, rate: number, seed: number) {
  const lead = new Float32Array(Math.round(rate * .012));
  let previous = 0;
  let state = seed;
  for (let i = -lead.length; i < samples.length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const next = state / 2147483648;
    const filtered = .75 * next + .25 * previous;
    if (i < 0) lead[i + lead.length] = filtered;
    else samples[i] = filtered;
    previous = next;
  }
  for (let i = 0; i < lead.length; i++) {
    const theta = Math.PI * .5 * i / (lead.length - 1);
    const at = samples.length - lead.length + i;
    samples[at] = Math.cos(theta) * samples[at] + Math.sin(theta) * lead[i];
  }
}

export function makeImpulse(room: Room, rate: number, channel: number) {
  const { length, path, damping } = rooms[room];
  const random = stream(9929 + channel * 283 + Math.round(length * 1000));
  const ir = new Float32Array(Math.ceil(rate * length));
  const start = Math.floor(rate * path);
  // Early wall / bank reflections, then a denser, progressively darker field.
  for (let n = 0; n < 6; n++) {
    const delay = path * (1 + .55 * n + .2 * random());
    ir[Math.floor(rate * delay)] = (n % 2 ? -1 : 1) * 6 / (n + 1);
  }
  let shade = 0;
  let dc = 0;
  let total = 0;
  let amplitude = 1;
  const decay = Math.exp(-7 / (ir.length - start));
  for (let i = start; i < ir.length; i++) {
    const t = (i - start) / (ir.length - start);
    shade += (2 * random() - 1 - shade) * damping * (1 - .8 * t);
    dc += (shade - dc) * .026;
    ir[i] += (shade - dc) * amplitude * Math.min(1, t * 34);
    amplitude *= decay;
    total += ir[i] * ir[i];
  }
  const normal = 1 / Math.sqrt(total);
  for (let i = start; i < ir.length; i++) ir[i] *= normal;
  return ir;
}

// Unity gain in the useful range. The last 0.4 of headroom is an emergency
// rounded shoulder after the compressor, never a clipped 0 dBFS sample.
export function makeLimiter() {
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 2048 - 1;
    curve[i] = Math.abs(x) < .6 ? x : Math.sign(x) * (.6 + .34 * Math.tanh((Math.abs(x) - .6) / .34));
  }
  return curve;
}

type Draw = (samples: Float32Array, rate: number, random: () => number) => void;

export class Score {
  private parts: { at: number; seconds: number; draw: Draw }[] = [];

  private add(at: number, seconds: number, draw: Draw) {
    this.parts.push({ at, seconds, draw });
    return this;
  }

  render(rate: number, seed: number) {
    const random = stream(seed);
    const end = Math.max(.01, ...this.parts.map(p => p.at + p.seconds));
    const out = new Float32Array(Math.ceil(end * rate));
    for (const { at, seconds, draw } of this.parts) {
      const start = Math.round(at * rate);
      const part = new Float32Array(Math.min(out.length - start, Math.round(seconds * rate)));
      draw(part, rate, random);
      const attack = Math.min(part.length / 4, rate * .0025);
      const release = Math.min(part.length / 3, rate * .022);
      // Each delayed onset and each decay has its own exact zero endpoints.
      for (let i = 0; i < attack; i++) {
        const t = i / attack;
        part[i] *= t * t * (3 - 2 * t);
      }
      for (let i = 0; i < release; i++) {
        const t = i / release;
        part[part.length - 1 - i] *= t * t * (3 - 2 * t);
      }
      for (let i = 0; i < part.length; i++) out[start + i] += part[i];
    }
    return out;
  }

  ring(material: Material, at: number, hz: number, seconds: number, level: number) {
    return this.add(at, seconds, (x, rate) => {
      for (const [multiple, weight, loss] of modes[material]) {
        if (hz * multiple >= rate * .44) continue;
        const theta = TAU * hz * multiple / rate;
        const r = Math.exp(-loss / x.length);
        const a = 2 * r * Math.cos(theta);
        const b = r * r;
        // Impulsively excited second-order resonator, no per-sample trig.
        let prev = 0;
        let y = Math.sin(theta) * level * weight;
        // Modes below -87 dB of their initial amplitude no longer need a
        // full-length pass. This matters in the five-note ascension flourish.
        const end = Math.min(x.length, Math.ceil(10 * x.length / loss));
        for (let i = 0; i < end; i++) {
          x[i] += y;
          const next = a * y - b * prev;
          prev = y;
          y = next;
        }
      }
    });
  }

  silk(at: number, hz: number, seconds: number, level: number, kind: StringKind) {
    return this.add(at, seconds, (x, rate, random) => {
      const touched = kind === 'harmonic';
      const f = touched ? hz / 2 : hz;
      const period = rate / f;
      const delay = period - .5; // two-point string averaging adds half a sample
      const loop = new Float32Array(Math.floor(delay) + 2);
      const fraction = delay - Math.floor(delay);
      const pluck = kind === 'zheng' ? .12 : .24;
      const damping = Math.exp(-(kind === 'zheng' ? 2.6 : 3.35) / (f * seconds));
      // Displacement at the nail + fibrous scrape. A light touch halfway
      // along the string excites the even harmonics, not a separate sine.
      for (let i = 0; i < loop.length; i++) {
        const t = ((touched ? 2 : 1) * i / period) % 1;
        const triangle = t < pluck ? t / pluck : (1 - t) / (1 - pluck);
        loop[i] = triangle * 2 - 1 + (random() - .5) * (touched ? .085 : .29);
      }
      const wood = (freq: number, width: number) => {
        const r = Math.exp(-Math.PI * width / rate);
        const a = 2 * r * Math.cos(TAU * freq / rate);
        const b = r * r;
        let prev = 0;
        let y = 0;
        return (input: number) => {
          const next = input * (1 - r) + a * y - b * prev;
          const output = next - prev;
          prev = y;
          y = next;
          return output;
        };
      };
      const body = wood(208, 78);
      const bridge = wood(534, 145);
      let tap = 0;
      let nail = 0;
      const contact = rate * (kind === 'zheng' ? .023 : .036);
      for (let i = 0; i < x.length; i++) {
        const middle = (tap + 1) % loop.length;
        const last = (tap + 2) % loop.length;
        const sample = .5 * (loop[middle] + loop[last] + fraction * (loop[tap] - loop[last]));
        loop[tap] = sample * damping;
        tap = middle;
        let scrape = 0;
        if (i < contact) {
          nail += (random() - .5 - nail) * .36;
          scrape = nail * (1 - i / contact) * (touched ? .21 : .57);
        }
        x[i] = level * (.72 * sample + .35 * body(sample) + .24 * bridge(sample) + scrape);
      }
    });
  }

  // A swept band of fibre or air; longer attacks model the bow of a page,
  // while two short, slightly offset accents make the fibres catch and part.
  air(at: number, from: number, to: number, seconds: number, level: number, rise = .14) {
    return this.add(at, seconds, (x, rate, random) => {
      let fast = 0;
      let slow = 0;
      let k = Math.min(.89, TAU * from / rate);
      const step = Math.pow(Math.min(.89, TAU * to / rate) / k, 1 / x.length);
      for (let i = 0; i < x.length; i++) {
        fast += (2 * random() - 1 - fast) * k;
        slow += (fast - slow) * (k * .25);
        const t = i / x.length;
        const env = t < rise ? t / rise : (1 - t) / (1 - rise);
        x[i] = (fast - slow) * level * env * env / Math.sqrt(k);
        k *= step;
      }
    });
  }

  // A short gliding body underneath mallet, bubble and impact transients.
  bend(at: number, from: number, to: number, seconds: number, level: number) {
    return this.add(at, seconds, (x, rate) => {
      let phase = 0;
      let omega = TAU * from / rate;
      const step = Math.pow(to / from, 1 / x.length);
      const decay = Math.exp(-5.2 / x.length);
      let amplitude = level;
      for (let i = 0; i < x.length; i++) {
        x[i] = amplitude * (Math.sin(phase) + .22 * Math.sin(2.02 * phase));
        phase += omega;
        omega *= step;
        amplitude *= decay;
      }
    });
  }
}
