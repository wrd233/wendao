import { draw, ms, sequence, version, type Fact, type Millis, type Remainder } from '../contracts'
import { advance, begin, type Domain, type Draft, type Scheduled } from '../time'
import { harvest, grow, plant, type Plot } from './garden'
import { payBrew } from './alchemy'
import { inspectCave } from './water'
import { idle, integer, work } from './work'
import type { CaveBoard } from './grid'

// Executable empty-stock comparison for one plot and one kiln. It is a G03
// proposal, not a second database. Manual inventory settlement goes via G04.
const actor = 'person:山中丹师'
const plotId = 'batch:青灵草田'
const kilnId = 'batch:地火炉'
type Kiln = { carry: Remainder; workMs: number; grass: number; output: number; ready: boolean }
type Yard = { plot: Plot; harvested: number; grass: number; pills: number; kiln: Kiln | null }

function carries(state: Yard) {
  return [{ batch: plotId, remainder: state.plot.carry }, { batch: kilnId, remainder: state.kiln?.carry ?? idle }] as const
}

export function beginYard() {
  const state: Yard = { plot: plant('青草'), harvested: 0, grass: 0, pills: 0, kiln: null }
  return begin<Yard>({
    anchor: {
      schema: 1, world: 'world:山居试田', version: version(0n), receipts: [], assets: [],
      cursor: { rules: 'rule:G13-1', completed: null, carries: carries(state),
        random: { seed: '17', streams: [{ lineage: plotId, purpose: '固定青种', triggered: draw(0n) }] } },
    },
    command: { world: 'world:山居试田', operation: 'op:对照', seen: version(0n), actor,
      authority: { kind: 'direct', basis: '自收，文火续聚气一方' },
      input: { action: '试田对照', subject: plotId, at: ms(0n), quantity: null } },
    state,
  })
}

function marker(at: Millis, stage: 1 | 5, action: string): Scheduled {
  return { at, stage, action, sequence: sequence(0n), event: `event:${action}${at.value}` }
}

function detail(subject: Fact['subject'], condition: string, effect: string, cost: string) {
  return { kind: 'asset' as const, where: '试田', subject, condition, effect, cost, knownBy: [actor] as const }
}

// The selected board applies only to this interval. Old work is not
// repriced on a move or a water change. Simultaneous harvest and completion
// share one delivery boundary; automatic recipe dispatch follows in stage 5.
export function advanceYard(input: Draft<Yard>, board: CaveBoard, targetMs: number) {
  const { rates } = inspectCave(board)
  const speed = (id: string) => {
    const rate = rates.find(r => r.id === id)
    if (!rate) throw Error('缺工位:' + id)
    return rate.speed
  }
  const growth = speed('field')
  const firing = speed('furnace')
  const domain: Domain<Yard> = {
    boundary({ state: { plot, kiln }, through }) {
      const fieldWait = work(plot.carry, 300_000, growth).next()
      const kilnWait = kiln ? work(kiln.carry, kiln.workMs, firing).next() : Infinity
      const at = ms(BigInt(through.value) + BigInt(Math.min(fieldWait, kilnWait)))
      return marker(at, 1, fieldWait === kilnWait ? '同刻收草成丹' : fieldWait < kilnWait ? '收草' : '成丹')
    },
    elapse({ through, state }, to) {
      const elapsed = Number(BigInt(to.value) - BigInt(through.value))
      const plot = grow(state.plot, elapsed, { cold: false, shade: false, speed: growth })
      let kiln = state.kiln
      if (kiln) {
        const tick = work(kiln.carry, kiln.workMs, firing).elapse(elapsed)
        kiln = { ...kiln, carry: tick.remainder, ready: tick.whole.value === '1' }
      }
      const next = { ...state, plot, kiln }
      return { state: next, carries: carries(next) }
    },
    react({ state }, event) {
      if (event.stage === 5) {
        if (state.kiln) throw Error('炉已有在制')
        const { materials, result } = payBrew({ materials: { 青草: state.grass }, focus: 0 }, { fire: '文' })
        const kiln = { carry: idle, workMs: result.workSeconds * 1000, grass: result.grass, output: result.output, ready: false }
        const next = { ...state, grass: materials.青草, kiln }
        return { state: next, carries: carries(next), detail: detail(kilnId, '空炉且草足', '转在制', '青草二') }
      }
      const next = { ...state }
      if (state.plot.ripe) {
        const result = harvest(state.plot)
        if (!result.plot || result.crop !== '青草') throw Error('青种未续')
        next.plot = result.plot
        next.harvested++
        next.grass++
      }
      if (state.kiln?.ready) {
        next.pills += state.kiln.output
        next.kiln = null
      }
      if (!state.plot.ripe && !state.kiln?.ready) throw Error('末点尚未到期')
      const schedule = !next.kiln && next.grass >= 2 ? [marker(event.at, 5, '开炉')] : []
      const subject = state.plot.ripe ? plotId : kilnId
      return { state: next, carries: carries(next), schedule,
        detail: detail(subject, '工量届满', event.action, state.kiln?.ready ? '在制二草' : '留根') }
    },
  }
  const result = advance(input, ms(BigInt(integer(targetMs, '四小时对照', 0, 14_400_000))), domain)
  if (result.kind !== 'ready') throw Error('超出四小时对照跳步预算')
  const { harvested, grass, kiln, pills } = result.draft.state
  if (harvested !== grass + (kiln?.grass ?? 0) + 2 * pills) throw Error('试田物料不守恒')
  return result.draft
}
