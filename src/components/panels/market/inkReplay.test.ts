import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inkSynth } from '../../../audio/inkSynth'
import { cards } from '../../../data/marketDao/poker'
import { relics } from '../../../data/marketDao/artifacts'
import { appraise } from '../../../engine/marketDao/pokerScore'
import { newSession as newSpiritNight } from '../../../engine/marketDao/pokerSession'
import { playNight } from '../../../engine/marketDao/balance'
import { act, newSession } from '../../../engine/marketDao/session'
import type { Action } from '../../../engine/marketDao/types'
import type { Beat } from '../../../engine/marketDao/pokerTypes'
import type { PowerMode } from '../../../utils/powerProfile'
import { dwell, useInkReplay } from './inkReplay'
import { chime, sound } from './inkSound'

// Host only: one ref, one state slot and effect cleanup. Explicitly render after each
// timeout. The real hook owns locking, visibility, pacing, note order and completion.
// Native React/DOM and touch rendering are checked separately in Chromium.
const host = vi.hoisted(() => {
  let ref: { current: unknown } | undefined
  let state: unknown
  let clear: void | (() => void)
  return {
    useRef(value: unknown) { return ref ??= { current: value } },
    useState(initial: unknown) { return [state ?? initial, (next: unknown) => { state = next }] },
    useEffect(effect: () => void | (() => void)) { clear?.(); clear = effect() },
    useCallback<T>(fn: T) { return fn },
    dispose() { clear?.(); clear = undefined; ref = undefined; state = undefined },
  }
})
vi.mock('react', () => host)
vi.mock('../../../audio/inkSynth', () => ({ inkSynth: { enabled: true, playInk: vi.fn(), play: vi.fn() } }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  inkSynth.enabled = true
})
afterEach(() => {
  host.dispose()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  vi.useRealTimers()
})

function hide(hidden: boolean) {
  Object.assign(document, { hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}

function recital(mode: PowerMode, fast: boolean, actions: Action[]) {
  host.dispose()
  const painted: Beat[] = []
  let delay = 0
  let s = newSession(8, 1, [], '连环复判')
  let hook = useInkReplay(mode, fast)
  for (const action of actions) {
    s = act(s, action)
    if (action.type !== 'hammer') continue
    const receipt = s.last!
    const done = vi.fn()
    expect(hook.play(receipt, done)).toBe(true)
    expect(hook.play(receipt, done)).toBe(false)
    for (const [i, beat] of receipt.beats.entries()) {
      hook = useInkReplay(mode, fast)
      expect(hook.beat).toEqual(beat)
      expect(hook.sequence).toBe(i)
      expect(hook.locked()).toBe(true)
      expect(done).not.toHaveBeenCalled()
      expect(vi.getTimerCount()).toBe(1)
      const ms = dwell(beat, i, fast, mode)
      expect(ms).toBeGreaterThanOrEqual(mode === 'still' ? 145 : 96)
      delay += ms
      painted.push(hook.beat!)
      vi.advanceTimersToNextTimer()
    }
    hook = useInkReplay(mode, fast)
    expect(done).toHaveBeenCalledTimes(1)
    expect(hook.locked()).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  }
  return { s, delay, painted }
}

describe('夜渡落槌演出', () => {
  it('同一局五更：三档画质 × 两档速度只改节拍，不丢拍、不重复落槌、终局一致', () => {
    const actions: Action[] = []
    const policy = playNight(8, 1, '连环复判', (_, action) => actions.push(action))
    expect(policy.won).toBe(true)
    const reference = recital('rich', false, actions)
    expect(reference.s).toMatchObject({ phase: 'won', watch: 5, best: policy.best })
    expect(reference.painted.filter(b => b.kind === 'total')).toHaveLength(policy.strikes)
    for (const mode of ['rich', 'eco', 'still'] as const) {
      const normal = mode === 'rich' ? reference : recital(mode, false, actions)
      const fast = recital(mode, true, actions)
      expect(fast.delay).toBeLessThan(normal.delay)
      for (const run of [normal, fast]) {
        expect(run.s).toEqual(reference.s)
        expect(run.painted).toEqual(reference.painted)
      }
    }
  })

  it('四色灵牌：同牌六响、玄铁留手、铜镜照邻席，逐拍不漏且只收一次槌', () => {
    const s = newSpiritNight(19, 1)
    s.hand = [
      { ...cards[0], seal: '血契红印', finish: '鎏金' }, cards[13],
      { ...cards[11], finish: '玄铁' }, ...cards.slice(2, 7),
    ]
    s.relics = ['mirror', 'phoenix', 'bird'].map(id => relics.find(r => r.id === id)!)
    const score = appraise(s, [s.hand[0].id, s.hand[1].id])
    expect(score.beats.filter(t => t.kind === 'good' && t.index === 0)).toHaveLength(6)
    expect(score.beats.filter(t => t.kind === 'held').map(t => t.index)).toEqual([2, 2])
    expect(score.beats.find(t => t.kind === 'relic')).toMatchObject({ index: 0, echo: 1 })
    for (const mode of ['rich', 'eco', 'still'] as const) {
      host.dispose()
      const done = vi.fn()
      const player = useInkReplay(mode, false)
      expect(player.play(score, done)).toBe(true)
      for (const [i, beat] of score.beats.entries()) {
        const shown = useInkReplay(mode, i % 2 === 0)
        expect(shown.sequence).toBe(i)
        expect(shown.beat).toEqual(beat)
        expect(done).not.toHaveBeenCalled()
        vi.advanceTimersToNextTimer()
      }
      expect(done).toHaveBeenCalledTimes(1)
      expect(player.locked()).toBe(false)
    }
  })

  it('隐去抑声停表，切速与复明不重鸣，取消后绝不补领', () => {
    const s = newSession(41, 1)
    const price = act(s, { type: 'hammer', ids: s.hand.slice(0, 5).map(g => g.id) }).last!
    const done = vi.fn()
    const hook = useInkReplay('rich', false)
    expect(hook.play({ ...price, beats: price.beats.slice(0, -1) }, done)).toBe(false)
    expect(hook.play(price, done)).toBe(true)
    useInkReplay('rich', false)
    vi.advanceTimersToNextTimer()
    const first = useInkReplay('rich', false)
    expect(first.beat?.kind).toBe('good')
    expect(inkSynth.playInk).toHaveBeenCalledTimes(1)
    hide(true)
    sound('beat', 2)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(12000)
    const paused = useInkReplay('still', true)
    expect(paused.sequence).toBe(first.sequence)
    expect(vi.getTimerCount()).toBe(0)
    hide(false)
    expect(vi.getTimerCount()).toBe(1)
    expect(inkSynth.playInk).toHaveBeenCalledTimes(1)
    vi.advanceTimersToNextTimer()
    const second = useInkReplay('still', true)
    expect(second.sequence).toBe(first.sequence + 1)
    expect(inkSynth.playInk).toHaveBeenCalledTimes(2)
    second.cancel()
    useInkReplay('still', true)
    vi.runAllTimers()
    expect(done).not.toHaveBeenCalled()
    expect(second.locked()).toBe(false)
  })

  it('五声逐高，第八响添金石，长链不折返，静音不开声', () => {
    const voices = Array.from({ length: 40 }, (_, i) => chime(i))
    const notes = voices.map(voice => voice[1][2])
    expect(notes.slice(0, 6)).toEqual([261.63, 293.66, 329.63, 392, 440, 523.26])
    expect(notes.every((hz, i) => hz < 3400 && (i === 0 || hz > notes[i - 1]))).toBe(true)
    expect(voices[6]).toHaveLength(2)
    expect(voices[7]).toHaveLength(3)
    expect(voices[11][2][4]).toBeGreaterThan(voices[7][2][4])
    expect(voices.every(v => v[0][2] * 2 === v[1][2])).toBe(true)
    sound('beat', 7)
    expect(inkSynth.playInk).toHaveBeenCalledWith('点筹', 0.052, voices[7])
    inkSynth.enabled = false
    sound('beat', 8)
    sound('gold')
    expect(inkSynth.playInk).toHaveBeenCalledTimes(1)
    expect(inkSynth.play).not.toHaveBeenCalled()
  })
})
