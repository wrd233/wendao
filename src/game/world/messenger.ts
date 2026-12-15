import { messengerRoute } from './journey'
import { worldCount, worldPlace, type WorldPair } from './map'

// P2. The caller checks witness identity and the public office/authorized
// relationship. A forwarded letter needs the sender's delivered copy as well.
export type MessengerInput = Readonly<{
  eventId: string
  sender: string
  recipient: string
  from: string
  to: string
  sentMs: number
  text: string
  channel: 'public' | 'private' | 'ally'
  witness: boolean
  willing?: boolean
  reason?: string
  linked?: boolean
  sigil?: string
  refutes?: string // An independent later observation has its own event id.
}>
export type MessengerLetter = MessengerInput & Readonly<{
  mark: '闻'
  arrivalMs: number
  via: readonly string[]
  source: string // First witness, not a claim that the contents are proven.
}>

export function receivedMessages(letters: readonly MessengerLetter[], recipient: string, nowMs: number) {
  worldCount(nowMs)
  return letters.filter(l => l.recipient === recipient && l.arrivalMs <= nowMs)
    .sort((a, b) => a.arrivalMs - b.arrivalMs)
}

export function sendMessage(letters: readonly MessengerLetter[], input: MessengerInput,
  blocked: readonly WorldPair[] = []): readonly MessengerLetter[] {
  const { sender, recipient, eventId, sentMs, channel, sigil, from, to } = input
  worldCount(sentMs)
  worldPlace(from)
  worldPlace(to)
  if (![sender, recipient, eventId, input.text].every(s => s.trim()) || sender === recipient) {
    throw RangeError('a letter requires a real event, text and distinct parties')
  }
  if (letters.some(l => l.eventId === eventId && l.recipient === recipient)) return letters
  const source = letters.find(l => l.eventId === eventId && l.recipient === sender && l.arrivalMs <= sentMs)
  if (!input.witness && !source) throw Error('sender has not received the event')
  if (!['public', 'private', 'ally'].includes(channel)) throw RangeError('unknown relationship')
  if (channel !== 'public' && (!input.willing || !input.reason?.trim())) throw Error('no permission to tell')
  if (!input.witness && source?.channel !== 'public' && channel === 'public') throw Error('not a public notice')
  if (letters.some(l => l.eventId === eventId && l.sender === sender)) throw Error('one recipient per relay')
  if (sigil !== undefined && (!sigil.trim() || letters.some(l => l.sigil === sigil))) throw Error('invalid or spent sigil')
  if (input.refutes !== undefined && !letters.some(l => l.eventId === input.refutes && l.recipient === recipient
    && l.arrivalMs <= sentMs)) throw Error('original letter not yet known')
  const route = input.linked || sigil ? null : messengerRoute(from, to, sentMs, blocked)
  const letter: MessengerLetter = { ...input, mark: '闻', arrivalMs: route?.arrivalMs ?? sentMs,
    via: route ? [from, ...route.legs.map(step => step.to)] : [],
    source: input.witness ? sender : source!.source }
  return [...letters, letter]
}

// A remote action is never performed just because the sender knew a place.
// A local-only act (e.g. reading the stone itself) needs bodily presence.
export function actionArrival(input: {
  from: string | null; to: string; nowMs: number
  kind: 'read-known' | 'visit' | 'manage'
  executor?: boolean; linked?: boolean; blocked?: readonly WorldPair[]
}): number | null {
  const { from, to, nowMs, kind } = input
  worldPlace(to)
  if (from !== null) worldPlace(from)
  worldCount(nowMs)
  if (kind === 'read-known' || from === to) return nowMs
  if (kind !== 'manage' || !input.executor) return null
  if (input.linked) return nowMs
  return from ? messengerRoute(from, to, nowMs, input.blocked).arrivalMs : null
}
