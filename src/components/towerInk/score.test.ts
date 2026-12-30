import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inkSynth } from '../../audio/inkSynth'
import { createInitialState } from '../../engine/saveEngine'
import { makeHordeSetup } from '../../engine/towerFusion'
import { createArena, stepArena } from '../../engine/towerInk'
import { cue, record } from '../../engine/towerInk/exchange'
import { BattleScore } from './score'

vi.mock('../../audio/inkSynth', () => ({ inkSynth: {
  play: vi.fn(), playInk: vi.fn(), playStyleSkill: vi.fn(), playThunder: vi.fn(), playCrit: vi.fn(),
  playParry: vi.fn(), playClash: vi.fn(), playPoiseBreak: vi.fn(), playPerfectDodge: vi.fn(),
} }))

const forms = { sword: 'sword', blade: 'heavy', thunder: 'thunder', gu: 'poison', star: 'star' } as const
describe('斗法声部只听已发生的招式', () => {
  beforeEach(() => { vi.clearAllMocks() })
  afterEach(() => { vi.restoreAllMocks() })

  it.each(Object.keys(forms) as (keyof typeof forms)[])('%s 甲乙双式：群击逐刻一声，听与不听同战报', form => {
    for (const stance of ['A', 'B'] as const) {
      vi.clearAllMocks()
      const setup = makeHordeSetup(createInitialState(1), { form, stance, auto: true }, 1)
      const live = createArena(setup)
      const quiet = createArena(setup)
      const score = new BattleScore()
      const random = vi.spyOn(Math, 'random')
      for (let i = 0; i < 410 && live.status === 'running'; i++) {
        stepArena(live)
        score.listen(live)
        score.listen(live)
      }
      stepArena(quiet, live.tick)
      expect(random).not.toHaveBeenCalled()
      random.mockRestore()
      expect(live.log).toEqual(quiet.log)
      expect(live.flow).toEqual(quiet.flow)
      const attacks = new Set(live.log.filter(h => /^[去回扫劈霆余蛊爆环束]$/.test(h.kind)).map(h => h.tick))
      expect(attacks.size).toBeGreaterThan(0)
      expect(inkSynth.play).toHaveBeenCalledTimes(attacks.size)
      expect(inkSynth.play).toHaveBeenCalledWith({ kind: 'stroke', form: forms[form] })
    }
  })

  it('白尖化解与金钟群震合为一响；极闪不冒认普通闪避，破定不与暴击叠响', () => {
    const s = createArena(makeHordeSetup(createInitialState(1), { form: 'sword', stance: 'A', auto: true }, 5))
    const score = new BattleScore()
    s.flow.bellAt = ++s.tick
    cue(s, '金钟', s.player, s.player, 3)
    record(s, '化解', '')
    for (let i = 0; i < 30; i++) record(s, '金钟', '')
    score.listen(s)
    expect(inkSynth.playParry).toHaveBeenCalledOnce()
    expect(inkSynth.playInk).not.toHaveBeenCalled()
    s.tick++
    record(s, '闪避', '')
    score.listen(s)
    expect(inkSynth.playPerfectDodge).not.toHaveBeenCalled()
    s.tick++
    record(s, '极闪', '')
    score.listen(s)
    expect(inkSynth.playPerfectDodge).toHaveBeenCalledOnce()
    s.tick++
    record(s, '劈', '', { critical: true, broken: true })
    score.listen(s)
    expect(inkSynth.playPoiseBreak).toHaveBeenCalledOnce()
    expect(inkSynth.playCrit).not.toHaveBeenCalled()
    s.tick++
    record(s, '追', '', { critical: true })
    score.listen(s)
    expect(inkSynth.playCrit).toHaveBeenCalledOnce()
  })
})
