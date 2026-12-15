// UI projections only. The G10 host publishes the verified inventories and
// reports. Even a hypothetical matchup is computed by the combat domain.
import { FROST_HZ, FrostBattle, simulateFrost, type FrostEvent, type FrostReport } from '../../game/combat'
import { ms, type Millis, type PersonId, type Receipt } from '../../game/contracts'
import { qing, type Path } from '../../game/relationships'
import type { Game } from '../app'

export const paths: Record<Path, string> = { gift: '赠剑清玄', carry: '携剑转世' }
export const nameOf = (id: PersonId | null) => id?.slice('person:'.length) ?? '无人持有'

export function swordLine(gift: Game['gift']) {
  const title = '候潮现主为' + nameOf(gift.owner)
  if (gift.owner === qing) return title + '，已赠出，原身不再持有。'
  if (gift.borrowed) return title + '，' + nameOf(gift.holder) + '借持，可用不可转赠。'
  return title + (gift.settlement ? '，随新身封护。' : '，真剑在手。')
}

// String arithmetic is intentional: a millisecond must survive a long save.
export function seconds(at: Millis) {
  const value = at.value.padStart(4, '0')
  const fraction = value.slice(-3).replace(/0+$/, '')
  return value.slice(0, -3) + (fraction ? '.' + fraction : '')
}

// Bookmarks to visit, never a table of production outcomes.
const visits = [200, 400, 490, 580, 600, 800, 980].map(t => ms(BigInt(t) * 1000n))
export function fieldStops(at: Millis, next: Millis | null) {
  const stops = visits.filter(t => BigInt(t.value) > BigInt(at.value))
  if (next && BigInt(next.value) > BigInt(at.value) && !stops.some(t => t.value === next.value)) {
    stops.push(next)
    stops.sort((a, b) => BigInt(a.value) < BigInt(b.value) ? -1 : 1)
  }
  return stops
}

export function latestDelivery(receipts: readonly Receipt[]) {
  for (let i = receipts.length - 1; i >= 0; i--) {
    const { result } = receipts[i]
    if (result.status !== 'accepted') continue
    for (let j = result.facts.length - 1; j >= 0; j--) {
      const fact = result.facts[j]
      if (fact.kind === 'control' && ['聚气丹入库', '按方开炉', '采青灵草', '撤续炉', '许续炉', '确认播种续炉'].includes(fact.action)) {
        return fact
      }
    }
  }
  return null
}

export function receiptLabel({ command, result }: Receipt) {
  const label = command.input.action
  switch (label) {
    case 'G08/2:loan': return '借剑清玄'
    case 'G08/2:return': return '清玄还剑'
    case 'G08/2:gift': return paths.gift
    case 'G08/2:carry': return paths.carry
    case 'G08/2:give': return '赠剑'
    case 'G08/2:reclaim': return '收回候潮'
    case '照水': case '迟归': return label + ' · 试影第 ' + command.input.quantity?.value + ' 击'
    case '推进': case '确认播种续炉': case '撤续炉': case '许续炉':
      return label + ' · ' + seconds(command.input.at) + ' 秒'
    default: return result.facts[0]?.condition ?? label
  }
}

export const moves = { 去: '去剑', 回: '回剑', 来: '寒气', 神: '神通' }
export const contacts = { 常: '常势', 冰: '撞冰', 露: '穿隙', 中: '击中', 护: '护持' }
export const hitLabel = (e: FrostEvent) => moves[e.move] + (e.contact === '常' ? '' : contacts[e.contact])
export const iceMarks = (report: FrostReport) => report.events.filter(e => e.move === '回' && e.contact === '冰')
export const firstReturn = (report: FrostReport) => report.events.find(e => e.move === '回')!
export const opening = new FrostBattle().view()
export const rematch = simulateFrost({ style: '迟归' })
export function heldSpell(holdBeat: 33 | 34) {
  const report = simulateFrost({ style: '照水', holdBeat })
  return { report, cast: report.events.find(e => e.move === '神')! }
}

export function nextDelay(report: FrostReport, step: number) {
  const event = report.events[step]
  if (!event) return null
  const previous = report.events[step - 1]?.tick ?? 0
  return Math.round((event.tick - previous) * 1000 / FROST_HZ)
}
