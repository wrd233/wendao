import { Array_from, Math_floor, Object_freeze } from '../../data/natalCraft/builtinRules';
import { K_includes, K_length } from '../../data/natalCraft/compactKeys';
// U2 and model/fight.py phase(). Every interval starts on a beat, ends
// before the next boundary, and is looked up in 120 Hz ticks, not frames.
const BEAT = 12
const TELL = 6 * BEAT
type Test = (kind: string, power: number) => boolean
export type TowerPhase = Readonly<{ name: string; percent: number }>
export type TowerForecast = Readonly<{ now: string; next: string; inTicks: number }>
type Segment = {
  beat: number
  tag: string
  contact: (kind: string, power: number) => TowerPhase
}
export const NEUTRAL = Object_freeze({ name: '常', percent: 100 })
export const QUIET = Object_freeze({ now: '常', next: '', inTicks: -1 })

// Named Qs, 神 and 返击 aren't substrings of ordinary move tags.
function among(kinds: string): Test {
  return kind => kind[K_length] === 1 && kinds[K_includes](kind)
}

function segment(beat: number, name: string, percent: number, test?: Test,
  other = '常', alternate = 100): Segment {
  const matched = Object_freeze({ name, percent })
  const unmatched = Object_freeze({ name: other, percent: alternate })
  return { beat, tag: name, contact: (k, c) => !test || test(k, c) ? matched : unmatched }
}
const clear = (beat: number) => segment(beat, '常', 100)
const ice = (start: number) => [segment(start, '冰', 24), segment(start + 8, '露', 132), clear(start + 13)]

// One short clock per terrain. Only an actual named onset is forecast.
// A tell can overlap the previous window (冰心渐裂, 星轨离合). The
// current terrain tag doesn't assert that this particular strike qualifies.
function clock(period: number, ...windows: Segment[]) {
  const ticks = period * BEAT
  const windowsByBeat = Array_from({ [K_length]: period }, (_, beat) =>
    windows.reduce((current, s) => s.beat <= beat ? s : current))
  const tells: TowerForecast[] = Array_from({ [K_length]: ticks }, (_, tick) => {
    const now = windowsByBeat[Math_floor(tick / BEAT)].tag
    let next = ''
    let inTicks = -1
    for (const s of windows) {
      if (s.tag === '常') continue
      const delay = (ticks + s.beat * BEAT - tick) % ticks
      if (delay > 0 && delay <= TELL && (inTicks < 0 || delay < inTicks)) {
        next = s.tag
        inTicks = delay
      }
    }
    return Object_freeze({ now, next, inTicks })
  })
  return {
    period,
    forecast: (tick: number) => tells[tick % ticks],
    contact: (tick: number, kind: string, power: number) =>
      windowsByBeat[Math_floor((tick % ticks) / BEAT)].contact(kind, power),
  }
}

const notMist: Test = kind => kind !== '蛊' && kind !== '爆' && kind !== '环'
const small: Test = (_, c) => c <= 85
const heavy: Test = (_, c) => c >= 152
const tide = among('劈环束扫')
const echo = among('回劈束')
const terrain = [
  clock(60, segment(0, '遮', 56, among('去霆余束')), segment(12, '露', 125), clear(18)),
  clock(40, clear(0), segment(12, '焰', 65, among('蛊环扫')), segment(24, '露', 130), clear(30)),
  clock(60, clear(0), ...ice(6), ...ice(26)),
  clock(40, segment(0, '群', 134, among('扫束劈霆')), clear(11), segment(26, '濯', 42, among('蛊爆'))),
  clock(60, segment(0, '应', 58, echo), segment(40, '露', 166, echo)),
  clock(40, segment(0, '渡', 140, among('余回束')), segment(12, '落', 60, among('霆爆')), clear(24)),
  clock(20, segment(0, '影', 52, notMist), segment(10, '真', 121, notMist)),
  clock(30, segment(0, '迁', 40, among('束回余劈爆')), segment(9, '露', 138), clear(15)),
  clock(20, segment(0, '潮', 136, tide), segment(10, '逐', 60, tide)),
  clock(40, segment(0, '截', 145, among('环余')), segment(24, '舟', 64, among('回劈霆')), clear(32)),
  clock(60, segment(0, '蔽', 65, (_, c) => c < 82), clear(40)),
  clock(20, segment(0, '离', 72), clear(5), segment(11, '会', 140), clear(17)),
  clock(40, segment(0, '幼', 120, small, '退', 65), segment(20, '成', 121, (_, c) => c > 85, '退', 65)),
  clock(60, segment(0, '云', 55), segment(10, '露', 122),
    segment(20, '隙', 58, (_, c) => c >= 110, '透', 125), segment(40, '返', 162, among('爆束回余劈'), '落', 72)),
]
const sun = Object_freeze({ name: '破', percent: 108 })

export function domainPhase(domain: number, tick: number, kind: string, power: number): TowerPhase {
  // 烈原: the heavy-hit bonus is present for the entire cycle, including
  // the first 40 beats when the flag obscures smaller blows.
  if (domain === 11 && heavy(kind, power)) return sun
  return terrain[domain - 1].contact(tick, kind, power)
}

export function domainForecast(domain: number, tick: number): TowerForecast {
  return terrain[domain - 1].forecast(tick)
}
