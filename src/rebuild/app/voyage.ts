import { ms, type EventId, type OperationId } from '../../game/contracts'
import {
  advanceJourney, chronicledAt, jadeBattle, readChronicle, receivedMessages, sendMessage, startJourney,
  worldSpeed, type ChronicleEvent, type JourneyState, type MessengerLetter,
} from '../../game/world'
import { ensure } from '../storage'
import type { Grand, Move } from './grand'

export type VoyageAction = { kind: 'voyage'; to: string } | { kind: 'exercise'; general: boolean }
export type Voyage = Readonly<{
  body: JourneyState
  letters: readonly MessengerLetter[]
  entries: readonly ChronicleEvent[]
  exercise: ReturnType<typeof jadeBattle> | null
  note: string
}>
const reader = '长生录·本卷'
const date = (t: number) => chronicledAt(ms(BigInt(t)))
export const newVoyage = (): Voyage => ({
  body: { at: '仙山', nowMs: 0 }, letters: [], entries: [], exercise: null, note: '山门初开',
})

export function actVoyage(game: Grand, action: VoyageAction, operation: OperationId): Grand {
  const v = game.voyage
  if (action.kind === 'exercise') {
    ensure(typeof action.general === 'boolean', '须说明是否有将')
    const exercise = jadeBattle(action.general)
    const note = '玉壶宗演阵 · ' + (action.general ? '有将' : '无将') +
      '，两击后余兵 ' + exercise.steps[1].remaining + '。不占地，不得实赏。'
    return { ...game, voyage: { ...v, exercise, note } }
  }
  const { at: from, nowMs: sentMs } = v.body
  const { to } = action
  ensure(from && !v.body.trip && from !== to && sentMs === game.time, '须先抵达当前目的地')
  const body = startJourney(v.body, { to, speed: worldSpeed(game.personal.self.growth.r) })
  ensure(body.trip, '此行未能启程')
  const note = '离开' + from + '，动身前往' + to + '。'
  const letters = sendMessage(v.letters, {
    sender: from + '值驿人', recipient: reader, from, to, sentMs, text: note,
    eventId: operation, channel: 'public', witness: true,
  })
  return { ...game, voyage: { ...v, body, letters, note } }
}

export function advanceVoyage(game: Grand, elapsedMs: number): Grand {
  const v = game.voyage
  const body = advanceJourney(v.body, v.body.nowMs + elapsedMs)
  const arrived = v.body.trip && !body.trip
  const note = arrived ? '已抵' + body.at + '。' : v.note
  return { ...game, voyage: { ...v, body, note } }
}

// The reader is the enduring chronicle, not the present body's private
// omniscience. Keep delayed third-party testimony dated separately; the
// current edition cannot cite a letter until its own journey has completed.
export function inscription(before: Grand, after: Grand, action: Move, evidence: EventId,
  title: string, category: ChronicleEvent['category'], operation: OperationId, elapsed = before): Grand {
  const { voyage } = after
  const life = before.personal.self.life
  const trial = action.kind === 'combat' || action.kind === 'exercise'
  const old = before.voyage.body.trip
  const place = voyage.body.at ?? '途中'
  const entries = [...voyage.entries]
  const occurred = date(after.time)
  if (action.kind !== 'theme') entries.push({
    id: operation, occurred, status: trial ? 'trial' : 'actual', category, life, ritualId: operation,
    accounts: [{ reader, learned: occurred, evidence, source: trial ? '演练记档' : '本卷实记', title,
      text: after.latest, knownPlace: place, ...(action.kind === 'gift' ? { knownPerson: '清玄' } : {}) }],
  })
  // Completed firings may be grouped by recipe in the G04 ledger. Date
  // each batch by its own last real completion, not by the enclosing G05
  // publication. The source is the actual product leg of that movement.
  const field = after.field.plantedAt === null ? elapsed.field : after.field
  if (field.plantedAt !== null) {
    for (const batch of field.history.slice(before.field.history.length)) {
      const when = field.plantedAt + Number(batch.due.value)
      const leg = after.personal.self.growth.book.history.find(m => m.request.subject === batch.batch &&
        m.request.action.kind === 'finish')?.legs.find(l => l.event === batch.finished && l.subject === batch.product)
      ensure(batch.finished && leg && when >= before.time && when <= after.time, '炉册交付时点不符')
      const n = Number(leg.quantity.value)
      entries.push({
        id: operation + ':' + batch.batch, status: 'actual', category: 'work', life, occurred: date(when),
        accounts: [{ reader, learned: occurred, evidence: batch.finished, source: '山居药库实收',
          title: n > 1 ? '本批末炉入库' : '聚气丹出炉', knownPlace: '洞府',
          text: '本批实收聚气丹 ' + n + ' 枚。' + (n > 1 ? '同方合记，以末炉交付为期。' : '') }],
      })
    }
  }
  if (old && (!voyage.body.trip || old.arrivalMs <= elapsed.time)) {
    const actual = date(old.arrivalMs)
    entries.push({
      id: operation + ':arrival', status: 'actual', category: 'news', occurred: actual, life,
      accounts: [{ reader, learned: occurred, evidence, source: '到站实记', title: '抵达' + old.to,
        text: old.from + '至' + old.to + '，沿途 ' + old.legs.length + ' 段。', knownPlace: old.to }],
    })
  }
  if (action.kind === 'voyage') {
    const mail = voyage.letters.at(-1)!
    entries.push({
      id: operation + ':mail', status: 'actual', category: 'news', occurred, life,
      accounts: [{ reader, learned: date(mail.arrivalMs), evidence, source: '闻 · ' + mail.source,
        title: '驿书到' + mail.to, text: mail.text, knownPlace: mail.from }],
    })
  }
  return { ...after, voyage: { ...voyage, entries } }
}

export function edition(game: Grand) {
  const { voyage, time } = game
  return {
    ...readChronicle(voyage.entries, reader, date(time)),
    received: receivedMessages(voyage.letters, reader, time),
  }
}
