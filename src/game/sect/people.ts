import { distinct, name, natural } from './check'

export interface Household {
  count: number
  share: number
  named: readonly { event: string; id: string; share: number }[]
}

export function allocateName(pool: Household, event: string, id: string, share: number): Household {
  name(event)
  name(id)
  natural(share, '所携份额')
  if (pool.named.some(x => x.event === event || x.id === id)) return pool
  if (!natural(pool.count, '人数') || share > natural(pool.share, '群体份额')) throw new Error('群体人数或份额不足')
  return { count: pool.count - 1, share: pool.share - share, named: [...pool.named, { event, id, share }] }
}

export interface Memory {
  id: string
  at: number
  learned: number
  text: string
  source: string
  shared: boolean
}

export interface NamedPerson {
  id: string
  wish: string
  place: string
  promises: readonly string[]
  possessions: readonly string[]
  methods: readonly string[]
  events: readonly Memory[]
  notes: readonly string[]
  notesAllowed: boolean
}

export function personRecord(id: string, wish: string, place: string): NamedPerson {
  return { id: name(id), wish: name(wish), place: name(place), promises: [], possessions: [],
    methods: [], events: [], notes: [], notesAllowed: false }
}

export function encounter(person: NamedPerson, event: Memory): NamedPerson {
  name(event.id)
  name(event.text)
  name(event.source)
  if (natural(event.at, '发生') > natural(event.learned, '获知')) throw new Error('不得预知未来')
  const prior = person.events.find(e => e.id === event.id)
  if (prior) {
    if (prior.at !== event.at || prior.text !== event.text || prior.source !== event.source ||
        prior.shared !== event.shared) throw new Error('同号异事；相反证言另立来源')
    if (prior.learned <= event.learned) return person
  }
  const events = [...person.events.filter(e => e.id !== event.id), { ...event }]
  events.sort((a, b) => a.at - b.at || a.learned - b.learned || (a.id < b.id ? -1 : 1))
  return { ...person, events }
}

// The dossier only contains disclosed attributes. The true inventory is never
// fetched from the book by this projection, even for a former teacher.
export function memoryCard(person: NamedPerson, at: number) {
  natural(at, '阅时')
  const events = person.events.filter(e => e.learned <= at)
  return { id: person.id, wish: person.wish, place: person.place, promises: person.promises,
    possessions: person.possessions, methods: person.methods, events,
    notes: person.notesAllowed && events.some(e => e.shared) ? person.notes : [] }
}

export type Match = { observation: string; origin: string; public: boolean }
export interface Recognition {
  oldFriend: string
  witnessedPrivate: boolean
  willing: boolean
  contrary: boolean
  evidence: readonly Match[]
}

/** An origin labels the independent cause, not the number of times it was shown. */
export function decideRecognition(input: Recognition) {
  const evidence = input.evidence
  for (const e of evidence) { name(e.observation); name(e.origin) }
  const two = evidence.some(a => evidence.some(b =>
    a.observation !== b.observation && a.origin !== b.origin && (!a.public || !b.public)))
  const recognized = input.witnessedPrivate && two && !input.contrary && input.willing
  const reason = !input.witnessedPrivate ? '他没有亲历那件私事。'
    : input.contrary ? '另有相反的实证，他暂且没有开口。'
    : !two ? '传本也能解释的动作，或同一件物反复出示，都不足作证。'
    : !input.willing ? '他有自己的顾虑，未作追问。'
    : input.oldFriend + '先问道：「那道暗槽，还是你我当年改的么？」'
  return { recognized, reason, speaker: recognized ? name(input.oldFriend) : null }
}

export type RecognitionCase = 'repeat' | 'private' | 'public' | 'counter'
export function recognitionExample(scenario: RecognitionCase) {
  const sword = { observation: '亮剑', origin: '候潮', public: true }
  return decideRecognition({
    oldFriend: '清玄', witnessedPrivate: true, willing: true, contrary: scenario === 'counter',
    evidence: scenario === 'repeat' ? [sword, { ...sword, observation: '再亮剑' }] : [
      { observation: '回锋先护左舷', origin: '回锋次序', public: true },
      { observation: '两人改过的暗槽', origin: '旧舟底稿', public: scenario === 'public' },
    ],
  })
}

/** No engine time elapses in this check. Support IDs must be real arrivals. */
export function resolveDanger(input: {
  danger: number; method: boolean; charms: number; support: readonly string[]; safeExit: boolean; deep: boolean
  confirmedLastTry?: boolean
}) {
  const danger = natural(input.danger, '险情', 1)
  if (danger > 6) throw new Error('险情限一至六')
  const afterSelf = Math.max(0, danger - (input.method ? 2 : 0))
  const used = natural(input.charms, '护符') && afterSelf ? 1 : 0
  const left = Math.max(0, afterSelf - used * 2 - new Set(input.support.map(name)).size * 2)
  const outcome = !left ? 'safe' : input.safeExit ? 'rest' :
    input.deep && !input.confirmedLastTry ? 'pending' : 'lost'
  return { outcome, left, used, restMonths: outcome === 'rest' ? 1 : 0, mayWork: outcome === 'safe' }
}

export interface Pupil {
  id: string
  method: string
  status: 'active' | 'expelled' | 'deceased'
  graduation: string | null
  transmission: string | null
}
export type School = readonly Pupil[]
export function emptySchool(): School { return [] }
export function seatLimit(school: School) {
  distinct(school.map(p => p.id))
  const teaching = school.filter(p => p.graduation && p.transmission).length
  return Math.min(6, 3 + Math.ceil(teaching / 2))
}

export function admitPupil(school: School, id: string, proof: {
  mutual: boolean; sharedEvent: string; method: string; authorized: boolean; knewBefore: boolean
}): School {
  name(id)
  name(proof.sharedEvent)
  name(proof.method)
  if (!proof.mutual || !proof.authorized || proof.knewBefore) throw new Error('未得双方应许或无新法可传')
  const prior = school.find(p => p.id === id)
  if (prior?.status === 'deceased') throw new Error('故人不可重拜')
  if (prior) return school.map(p => p.id === id ? { ...p, status: 'active' } : p)
  if (school.length >= seatLimit(school)) throw new Error('本世亲传席已用尽')
  return [...school, { id, method: proof.method, status: 'active', graduation: null, transmission: null }]
}

export function dismissPupil(school: School, id: string, status: 'expelled' | 'deceased'): School {
  if (!school.some(p => p.id === id && p.status !== 'deceased')) throw new Error('人已不在')
  return school.map(p => p.id === id ? { ...p, status } : p)
}

export function completeStudy(school: School, id: string, graduation: string, transmission: string | null): School {
  const pupil = school.find(p => p.id === id)
  if (!pupil || pupil.status === 'deceased') throw new Error('不能替故人补学')
  name(graduation)
  if (transmission !== null) {
    name(transmission)
    if (transmission === graduation || school.some(p => p.id !== id && p.transmission === transmission)) {
      throw new Error('需另一次独立传成实证')
    }
  }
  return school.map(p => p.id !== id ? p : { ...p, graduation: p.graduation ?? graduation,
    transmission: p.transmission ?? transmission })
}

export function seatExample() {
  let school = emptySchool()
  const seats = [seatLimit(school)]
  for (let i = 1; i <= 6; i++) {
    const id = '师徒卷' + i
    school = admitPupil(school, id, { mutual: true, sharedEvent: '同守船', method: '护一舟',
      authorized: true, knewBefore: false })
    school = completeStudy(school, id, '异地护舟' + i, '另授一人' + i)
    seats.push(seatLimit(school))
  }
  return seats
}

export function studySession(lesson: {
  version: string; authorized: boolean; mind: number; availableSeconds: number
  listeners: readonly { name: string; workstation: boolean; material: boolean; replicated: boolean; understoodChange: boolean }[]
}, preview = false) {
  name(lesson.version)
  distinct(lesson.listeners.map(l => l.name))
  if (!lesson.authorized) throw new Error('未得版本外授许可')
  if (natural(lesson.mind, '师识') < 60 || natural(lesson.availableSeconds, '本人行程') < 60) {
    throw new Error('须本人空出六十秒与六十识')
  }
  if (preview) return { mind: lesson.mind, seconds: 0, results: [] }
  const results = lesson.listeners.map(l =>
    !l.workstation || !l.material || !l.replicated ? '未成' : l.understoodChange ? '悟' : '习')
  return { mind: lesson.mind - 60, seconds: 60, results }
}
