// These are observations of the frozen engine, not a replacement simulation.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { START as start } from './engine.mjs'

const seed = 17
const half = () => 0.5
const grass = 'green_spirit_grass'
const pill = 'qi_gathering_pill'

function fieldState(s) {
  const batch = s.alchemy.batch
  return {
    grass: s.herbs[grass] ?? 0,
    fieldSec: s.caveGrid[0][0].farm.progressSec,
    pills: s.pills[pill] ?? 0,
    successfulBrews: s.alchemyBrewCount,
    batch: batch && {
      recipe: batch.recipeId,
      elapsedSec: batch.elapsedSec,
      remainingSec: batch.durationSec - batch.elapsedSec,
    },
  }
}

// Preserve both spendable stones and the two different fractional ledgers.
function receipts(s, initial) {
  return {
    paid: s.spiritStones - initial.spiritStones,
    carry: s.dispatchStoneCarry - initial.dispatchStoneCarry,
    overflow: s.dispatchStoneOverflow - initial.dispatchStoneOverflow,
    memoirs: s.clones.memoirs - initial.clones.memoirs,
  }
}

export async function behavior(get) {
  const { createInitialState, resumeCultivation, serializeSave } = await get('engine/saveEngine')
  const { useGameStore: store } = await get('store/useGameStore')
  const { REALMS } = await get('data/realms')
  const { RETREAT_INTENTS } = await get('data/balance')
  const { seededRandom } = await get('utils/random')
  const { advanceSect } = await get('engine/sectEngine')
  const { calculateOfflineProgress, sideStoneCap } = await get('engine/offlineEngine')
  const { computeDerivedStats } = await get('engine/modifierEngine')
  const { HERB_MAP } = await get('data/herbs')
  const { PILL_MAP, FIRE_MODES } = await get('data/pills')
  const { warmSeconds } = await get('engine/alchemyEngine')

  const previous = { now: Date.now, random: Math.random, state: store.getState() }
  const fresh = realmIndex => ({
    ...createInitialState(start, half),
    realmIndex, unlockedSystems: [...REALMS[realmIndex].unlocksSystems], soundEnabled: false,
  })
  const input = s => ({
    realmIndex: s.realmIndex, unlockedSystems: s.unlockedSystems, retreatIntent: s.retreatIntent,
    initialSaveSha256: createHash('sha256').update(serializeSave(s, start)).digest('hex'),
  })

  // Full replacement avoids carrying transient store-only fields from the last path.
  // All methods are original except the write boundary: probes have no browser storage.
  function run(initial, mode, stepsMs, observe = () => {}) {
    let s = structuredClone(initial)
    if (mode === 'tick') {
      Math.random = seededRandom(seed)
      store.setState({ ...store.getInitialState(), ...s, saveNow() {} }, true)
    } else {
      assert.equal(mode, 'resume')
      Math.random = half
    }
    let tMs = 0
    for (const ms of stepsMs) {
      const before = s
      if (mode === 'tick') {
        store.getState().tick(ms / 1000)
        s = store.getState()
      } else {
        s = resumeCultivation(s, s.lastSavedAt + ms)
      }
      tMs += ms
      observe(before, s, ms, tMs)
    }
    Math.random = half
    return s
  }

  function qiCase(s) {
    const online = run(s, 'tick', Array(100).fill(100))
    // Treasure requires a tower clear. Compare both intents at the same wave,
    // rather than letting a new-save selection silently fall back to breakthrough.
    const unlocked = { ...s, bestTowerWave: 1 }
    const offline = (initial, ms) => {
      const next = run(initial, 'resume', Array(10000 / ms).fill(ms))
      return { qi: next.qi, savedMs: next.lastSavedAt - start }
    }
    return {
      input: { ...input(s), qi: s.qi, rate: computeDerivedStats(s).qiPerSec,
        breakthroughFactor: RETREAT_INTENTS.breakthrough.qi },
      tick100x100ms: online.qi,
      resume10s: offline(s, 10000),
      resume10x1s: offline(s, 1000),
      resume20x500ms: offline(s, 500),
      control10s: {
        bestTowerWave: unlocked.bestTowerWave,
        breakthrough: offline(unlocked, 10000),
        treasure: offline({ ...unlocked, retreatIntent: 'treasure' }, 10000),
      },
    }
  }

  function fieldCase(s) {
    s.caveLeylines = []
    s.herbs = { [grass]: 1 }
    s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
      farm: { herbId: grass, plantedAt: start, progressSec: 0 } }
    const stats = computeDerivedStats(s)
    const split = steps => {
      const trace = []
      run(s, 'resume', steps.map(seconds => seconds * 1000), (before, next, ms) => {
        const step = { atSec: (next.lastSavedAt - start) / 1000, ...fieldState(next) }
        if (step.successfulBrews > before.alchemyBrewCount) {
          // One crop roll, one success roll, one extra-yield roll on this fixture.
          // Replay only this step through the real injected-RNG API as a control.
          const draws = []
          const rng = seededRandom(before.lastSavedAt)
          const replay = random => {
            const sample = structuredClone(before)
            const { nextState } = calculateOfflineProgress(sample, ms / 1000, random)
            return fieldState({ ...sample, ...nextState })
          }
          const replayed = replay(() => {
            const value = rng()
            draws.push(value)
            return value
          })
          assert.deepEqual(replayed, fieldState(next))
          assert.ok(draws.length >= 3)
          step.random = {
            seed: before.lastSavedAt, firstThree: draws.slice(0, 3), pillsAtConstantHalf: replay(half).pills,
          }
        }
        trace.push(step)
      })
      return trace
    }
    const online = ms => {
      const events = []
      const normal = 300000 / ms
      // Continue the original branch a single step beyond the common endpoint.
      run(s, 'tick', Array(normal + 1).fill(ms), (before, next, _, tMs) => {
        if (tMs >= 300000 || before.alchemy.batch?.recipeId !== next.alchemy.batch?.recipeId)
          events.push({ atMs: tMs, ...fieldState(next) })
      })
      return events
    }
    return {
      input: { ...input(s), cell: s.caveGrid[0][0], caveLeylines: s.caveLeylines, herbs: s.herbs,
        alchemy: s.alchemy, growthSec: HERB_MAP[grass].growthSec, herbSpeed: stats.herbGrowthSpeed,
        materials: PILL_MAP[pill].ingredients, warmSec: warmSeconds(stats.furnaceSpeed),
        gentleExtraYield: FIRE_MODES.gentle.extraYield },
      resume300s: split([300]), resume150plus150s: split([150, 150]), resume299plus1s: split([299, 1]),
      tick300x1sPlusOne: online(1000), tick3000x100msPlusOne: online(100),
    }
  }

  function sectCase(s) {
    // AA10's inner mine, outer mine and zero-worker control. No other source of stones.
    s.bestTowerWave = 60
    s.towerAuto.enabled = false
    s.daoTiers = { sect_court: 2 }
    s.everDaoTiers = { sect_court: 2 }
    s.sectRts.firstClearedVeins = ['jade_spring']
    s.sect.name = '照影'
    const miner = (tier, rank) => ({ id: 1, name: '问1', root: 'wood', trait: 'steady_hand',
      job: 'mine', tier, rank, progressSec: 0 })
    function scenario(disciples, includeTicks) {
      const initial = { ...s, sect: { ...s.sect, serial: disciples.length, disciples } }
      function measure(mode, steps) {
        let gross = 0
        const lots = []
        const result = run(initial, mode, steps, (before, after, ms, tMs) => {
          // Offline summary.sect.stones already contains the post-cap amount.
          // Read the actual pre-cap production function on the pre-step state.
          const produced = advanceSect(before, ms / 1000, half)
          const amount = produced.report.stones
          gross += amount
          if (amount) {
            assert.deepEqual(produced.nextState.sect.disciples, after.sect.disciples)
            if (disciples[0]?.tier === 'inner') lots.push({ atMs: tMs, gross: amount })
          }
        })
        const net = receipts(result, initial)
        const accounted = net.paid + net.carry + 300 * net.memoirs + net.overflow
        assert.ok(Math.abs(accounted - gross) <= 1e-8, 'AA10: unaccounted sect income')
        return { gross, ...net, ...(lots.length && { lots }) }
      }
      return {
        input: { ...input(initial), disciples },
        resume600s: measure('resume', [600000]),
        resume10x60s: measure('resume', Array(10).fill(60000)),
        resume3x180plus60s: measure('resume', [180000, 180000, 180000, 60000]),
        ...(includeTicks && { tick6000x100ms: measure('tick', Array(6000).fill(100)) }),
      }
    }
    return {
      input: { sect: s.sect.name, highestWave: s.bestTowerWave, towerAuto: s.towerAuto.enabled,
        imprintedWave: s.imprintedSweepWave, tier: s.daoTiers, historical: s.everDaoTiers,
        cleared: s.sectRts.firstClearedVeins, capPerSec: sideStoneCap(s), stones: s.spiritStones,
        preCapProbeRandom: half() },
      innerMine: scenario([miner('inner', 2)], true),
      outerMine: scenario([miner('outer', 4)], false),
      noWorker: scenario([], false),
    }
  }

  try {
    Date.now = () => start
    Math.random = half
    return {
      clock: { nowMs: start, initRandom: half(), tickSeed: seed, resumeSeed: 'seededRandom(lastSavedAt)',
        soundEnabled: false, resumeTowerPaused: false },
      qi: qiCase(fresh(0)),
      field: fieldCase(fresh(4)),
      sect: sectCase(fresh(6)),
    }
  } finally {
    store.setState(previous.state, true)
    Math.random = previous.random
    Date.now = previous.now
  }
}
