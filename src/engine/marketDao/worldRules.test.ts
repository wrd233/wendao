import { expect, it } from 'vitest'
import { createInitialState } from '../saveEngine'
import { blank } from './archive'
import { settlement } from './worldRules'

it.each([1, 2, 3] as const)('金丹难度 %i 仅前三胜有礼，奇珍不重复，升境另计', difficulty => {
  const state = { ...createInitialState(1790100000000), realmIndex: 4 }
  const page = blank({ life: 1, era: 0, start: 1, seed: 7, replaced: 0 })
  const win = () => {
    page.night = { difficulty, unlocked: [], moves: [],
      reward: { stones: 0, marks: 0, curios: [], capped: false, uncertain: false } }
    return settlement(state, page, 0,
      { difficulty, phase: 'won', best: 200, treasures: 0, relics: [] }, '玉瓷清供')
  }
  const stones = [360, 540, 720][difficulty - 1]
  expect(win()).toEqual({ stones, curio: 'merchant_weights' })
  state.ownedCurios.push('merchant_weights')
  expect(win()).toEqual({ stones, curio: 'jade_calculator' })
  state.ownedCurios.push('jade_calculator')
  expect(win()).toEqual({ stones, curio: null })
  expect(win()).toBeUndefined()
  expect(page.night?.reward.capped).toBe(true)
  state.realmIndex = 11
  expect(win()).toEqual({ stones: 4500, curio: difficulty === 1 ? null : 'old_vault_key' })
})
