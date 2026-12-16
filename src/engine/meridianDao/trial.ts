import { GATES, NODE_NAMES, PATHS, SCENES, TRIALS, VERBS, type NodeId, type Pressure } from '../../data/meridianDao/trials.ts'
import type { Gate, TrialId, TrialMove, TrialProof, TrialRoute } from '../../data/meridianDao/titles.ts'

export { GATES, NODE_NAMES, PATHS, TRIALS, VERBS }
export type { NodeId, Pressure }
export type { Gate, TrialId, TrialMove, TrialProof, TrialRoute, Verb } from '../../data/meridianDao/titles.ts'

export interface TrialState {
  id: TrialId
  /** 行功时为下一息；落定后停在最后一息，不虚增天数。 */
  day: number
  gate: Gate
  history: TrialMove[]
  status: 'playing' | 'won' | 'lost'
  proof: TrialProof | null
  last: string
  mind: number
  body: number
  rerouteDay: number
  quiet: number
  opening: number
  warmth: number
  pupil: number
  taught: number
  independent: number
  spring: boolean
  river: boolean
  poolStore: number
  damage: number
  healed: number
  rebuilt: number
}

export function createTrial(id: TrialId): TrialState {
  const { mind, body } = SCENES[id]
  return {
    id, mind, body, day: 1, gate: 'main', history: [], status: 'playing', proof: null, last: '',
    rerouteDay: 0, quiet: 0, opening: 0, warmth: 0,
    pupil: id === 4 ? 3 : 0, taught: 0, independent: 0,
    spring: false, river: false, poolStore: 0, damage: 0, healed: 0, rebuilt: 0,
  }
}

export function readTurn(s: TrialState): Pressure {
  const turn = SCENES[s.id].turns[s.day - 1]
  const blocked = [...turn.blocked]
  if (s.id === 2 && s.opening < 3) blocked.push('main', 'lung')
  if (s.id === 3 && s.day === 5 && s.opening === 3 && s.body >= 3) {
    return { ...turn, blocked, hint: '还可燃血补气，逆冲最后三股。' }
  }
  return { ...turn, blocked }
}

const capacity: Record<Gate, number> = { main: 2, mind: 4, body: 4, break: 3, student: 3 }

/** 同一份配流既画预览，也结算。未通的气止于断口，不能再到下游。 */
export function flowTrial(s: TrialState, move: TrialMove) {
  const p = readTurn(s)
  const { gate, verb } = move
  const route = PATHS[gate]
  const borrowable = (p.force === 'cold' && (gate === 'mind' || gate === 'body'))
    || (p.force === 'river' && gate === 'mind')
    || (p.force === 'spring' && gate === 'body')
    || (p.force === 'bolt' && gate === 'break')
  const channel = verb === 'borrow' && s.body >= 2 && borrowable
  const ignite = gate === 'break' && verb === 'rush' && s.body >= 3
  const canCross = ignite || (channel && p.force === 'bolt')
  const blocked = route.find(n => p.blocked.includes(n) && !(canCross && (n === 'lung' || n === 'main'))) ?? null
  const path = blocked ? route.slice(0, route.indexOf(blocked) + 1) : [...route]

  const borrowed = channel && !blocked ? 2 : 0
  const strain = borrowed || (ignite && !blocked ? 3 : 0)
  const warmth = s.id === 3 && verb === 'rest' && p.qi < 3 && s.warmth > 0 ? 1 : 0
  // 血可补石门前的短缺，不会凭空留下可再用的余气。
  const blood = ignite && !blocked ? Math.max(0, 4 - p.qi) : 0
  const inhale = (verb === 'rest' ? Math.min(p.qi, 3) : p.qi) + warmth + borrowed + blood
  const spare = inhale - 1 // 先留一股持身；后面的分流只能从余数中扣。
  const narrow = gate === 'mind' && s.id === 2 && s.opening < 3
  const cap = narrow ? 1 : capacity[gate]
  const amount = blocked || (gate === 'student' && s.id !== 4) ? 0 : Math.min(spare, cap)
  const studentSupply = gate === 'student' ? Math.max(0, amount - 1) : 0
  const returning = gate === 'student' && !p.blocked.includes('left') ? Math.min(2, spare - amount) : 0
  const mindSupply = gate === 'mind' || gate === 'main' ? amount : returning
  const bodySupply = gate === 'body' ? amount : 0
  const spent = 1 + amount + returning
  const sealed = !!p.wound && verb === 'seal' && amount > 0 && !route.includes(p.wound)
  return { path, blocked, amount, mindSupply, bodySupply, studentSupply, borrowed, strain, warmth, blood, inhale, spent, sealed }
}

type Flow = ReturnType<typeof flowTrial>
const bound = (n: number, top = 10) => Math.min(top, Math.max(0, n))
const numerals = ['零', '一', '二', '三', '四', '五', '六', '七']

/** 只写新建的下一息，不回写上一步或共用场景。 */
function disciple(s: TrialState, move: TrialMove, f: Flow) {
  const withdrawn = move.gate !== 'student'
  // 学会两次完整引导后，弟子才可把自己的两股迅避改走旁路。
  const own = s.taught === 2 && withdrawn ? 2 : 0
  const supplied = own + f.studentSupply
  s.pupil = bound(s.pupil + (supplied >= 2 ? 1 : supplied - 2), 5)
  s.independent = own === 2 ? s.independent + 1 : 0
  if (f.studentSupply === 2) {
    s.taught = bound(s.taught + 1, 2)
    s.last = s.taught === 2 ? '他认得路了。试着撤手。' : '三股过掌，抵去一股。他醒了。'
  } else if (own) {
    s.last = '你的手已离开。他用自己的两股，走完了周天。'
  } else if (!withdrawn && f.amount) {
    s.last = '掌心相抵，余气还不够他清醒。'
  }
}

function pool(s: TrialState, p: Pressure, f: Flow) {
  if (p.force === 'river' && f.borrowed) s.river = true
  if (p.force === 'spring' && f.borrowed) s.spring = true
  if (p.force) {
    if (f.borrowed) s.last = p.force === 'river' ? '左脉接上了暗河。' : '右脉接上了暖泉。'
    return
  }
  // 人已离山。不给潭添一股人身余气，先养根，余二才修一处伤。
  s.damage += p.scar ?? 0
  const water = (s.spring ? p.spring ?? 0 : 0) + (s.river ? 2 : 0)
  const excess = Math.max(0, water + s.poolStore - 4)
  const repair = Math.min(s.damage, Math.floor(excess / 2))
  s.poolStore = Math.min(1, excess - 2 * repair)
  s.damage -= repair
  s.healed += repair
  s.last = repair ? '无人伸手，泉河相合，自续了一枝。'
    : s.poolStore ? '潭根自足，石罅存下一股余水。' : '泉河未合，潭水无余力养枝。'
}

function evidence(s: TrialState, route: TrialRoute): TrialProof {
  const first = '第' + numerals[s.rerouteDay] + TRIALS[s.id - 1].unit + '改道'
  const ruins = '第一日惯路已断，' + (s.rerouteDay === 1 ? '当日改道' : first)
  const copy: Record<TrialRoute, [string, string]> = {
    guard: s.id === 3
      ? ['守神亲证', ruins + '。清醒七日，第八日同门来迎。']
      : ['形寂神明', first + '。潭中四肢渐冷，独有一缕上眉心。'],
    cycle: ['回暖亦醒', first + '。冲开胸中暗结，离了寒潭也能独养识海。'],
    force: ['燃血破关', ruins + '。第' + numerals[s.day] + '日断骨续脉，燃血自出。'],
    teach: ['撤手自持', first + '。我撤去双掌，他用自己的气走完了周天。'],
    heal: ['生息自复', first + '。人已远游，寒潭还会用自己的泉水续伤。'],
    thunder: ['借毁为生', first + '。两道雷，续两处断脉。末了一息，仍是少年时的水声。'],
  }
  const [title, note] = copy[route]
  return { id: s.id, days: s.day, rerouteDay: s.rerouteDay, route, title, note }
}

function finish(s: TrialState, quiet: boolean, p: Pressure, f: Flow) {
  const left = TRIALS[s.id - 1].days - s.day
  function lost(message: string) {
    s.status = 'lost'
    s.last = message
  }
  function won(route: TrialRoute) {
    s.status = 'won'
    s.proof = evidence(s, route)
    s.last = s.proof.note
  }

  // 先核当息清醒，再承认亲证。错过最后的时机就告知，不空走余下几息。
  if (!s.mind) return lost('识海暗了。先给眉心留足两股，伤枝要绕开再封。')
  switch (s.id) {
    case 1:
      if (s.quiet + left < 2) return lost('尚未静足两息。拨向守神，试一试蛰伏。')
      if (!left) return won('guard')
      break
    case 2:
      if (s.opening < 3 && left <= 2) return lost('暗结还在。第二息就该贯冲，才有两息验法。')
      if (s.quiet + left < 2) return lost('暖处又昏沉了。冲开暗结后，连守两息。')
      if (!left) return won('cycle')
      break
    case 3:
      if (s.opening >= 6) return won('force')
      if (!left && !s.rerouteDay) return lost('旧路断了，须亲自寻一条新路。')
      if (!left) return won('guard')
      break
    case 4:
      if (!s.pupil) return lost('他的气散了。掌心有阻，须一回渡足三股。')
      if (s.taught + s.independent + left < 4) return lost('渡足两回后，要给他留两息独自行气。')
      if (!left) return won('teach')
      break
    case 5: {
      const future = SCENES[s.id].turns.slice(s.day)
      if (!s.spring && !future.some(t => t.force === 'spring')) return lost('盛夏一过，暖泉归地。试着走右脉，借泉水。')
      if (!s.river && !future.some(t => t.force === 'river')) return lost('秋尽，暗河封冻。行前要沿左脉把它接入潭中。')
      if (!left && s.healed !== 2) return lost('潭中还有断枝。自养之外，须有两股余水才能续一枝。')
      if (!left) return won('heal')
      break
    }
    case 6:
      if (p.force === 'bolt' && !f.borrowed) return lost('雷已过去。挨过雷和借雷续脉，是两件事。试着在破封处借势。')
      if (!left && (s.rebuilt !== 2 || !quiet)) return lost('两道雷都要借往断处，末了一息还须蛰伏守神。')
      if (!left) return won('thunder')
      break
  }
  s.day++
}

function validMove(id: TrialId, input: unknown): input is TrialMove {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false
  if (!Object.hasOwn(input, 'gate') || !Object.hasOwn(input, 'verb') || Object.keys(input).length !== 2) return false
  if (!('gate' in input) || !('verb' in input)) return false
  return (input.gate !== 'student' || id === 4) && GATES.some(g => g.id === input.gate) && VERBS.some(v => v.id === input.verb)
}

export function advanceTrial(s: TrialState, move: TrialMove): TrialState {
  if (s.status !== 'playing' || !validMove(s.id, move)) return s
  const { gate, verb } = move
  const p = readTurn(s)
  const f = flowTrial(s, move)
  const next: TrialState = { ...s, gate, history: [...s.history, { gate, verb }] }
  if (!next.rerouteDay && gate !== 'main' && f.amount) next.rerouteDay = s.day
  const quiet = gate === 'mind' && verb === 'rest' && f.mindSupply >= 2
  const leak = p.wound && !f.sealed ? 6 : 0
  next.mind = bound(s.mind + 2 * (f.mindSupply - 2) + Number(quiet) - leak - (p.noise ?? 0))
  next.body = bound(s.body + f.bodySupply - f.strain - p.chill - Number(verb === 'rest'))
  if (quiet) next.quiet++
  if (s.id === 3) {
    const stored = quiet && p.qi > 3 ? 1 : 0
    next.warmth = bound(s.warmth - f.warmth + stored, 2)
  }
  if (leak) next.last = '伤口未合，白白漏去六分心神。'
  else if (f.sealed) next.last = '伤枝合拢，气不再从断处流失。'
  else if (f.blocked) next.last = NODE_NAMES[f.blocked] + '已断，气止在这里。'
  else if (quiet) next.last = f.warmth ? '衣上余温续了一股，眉心仍明。' : '形体沉下去，眉心反而更明。'
  else if (f.borrowed) next.last = '顺着来势，多引了两股气。'
  else if (f.bodySupply) next.last = '气走四肢，指尖回暖。'
  else if (f.mindSupply === 1) next.last = '只一股到眉心，眼前又暗了些。'
  else next.last = f.mindSupply >= 2 ? '气到眉心，仍听得清。' : '真气没有送到眉心。'

  if (gate === 'break' && verb === 'rush' && f.strain && (s.id === 2 || s.id === 3)) {
    next.opening = bound(s.opening + f.amount, s.id === 2 ? 3 : 6)
    next.last = s.id === 2 ? '寒关一松，温痕终于到了眉心。' : '碎石落下，门缝透出一点光。'
  }
  if (s.id === 4) disciple(next, move, f)
  if (s.id === 5) pool(next, p, f)
  if (s.id === 6 && p.force === 'bolt' && f.borrowed && gate === 'break') {
    next.rebuilt++
    next.last = '雷穿断处，焦痕里生出一条细脉。'
  }
  finish(next, quiet, p, f)
  return next
}

/** 伴生纸页只可信动作，不能用页上的胜负或余量反填试炼。 */
export function replayTrial(id: TrialId, history: unknown): TrialState | null {
  if (!TRIALS.some(t => t.id === id) || !Array.isArray(history) || history.length > TRIALS[id - 1].days) return null
  let s = createTrial(id)
  for (const move of history) {
    if (s.status !== 'playing' || !validMove(id, move)) return null
    s = advanceTrial(s, move)
  }
  return s
}

export function trialProgress(s: TrialState): string {
  switch (s.id) {
    case 1: return '蛰伏养识 ' + Math.min(2, s.quiet) + '/2'
    case 2: return (s.opening < 3 ? '暗结未开' : '暗结已开') + ' · 养识 ' + Math.min(2, s.quiet) + '/2'
    case 3: return '衣温 ' + s.warmth + ' · 冲关 ' + s.opening + '/6'
    case 4: return '渡气 ' + s.taught + '/2 · 自守 ' + s.independent + '/2'
    case 5: return (s.river ? '河通' : '待引河') + ' · ' + (s.spring ? '泉通' : '待引泉') + ' · 续枝 ' + s.healed + '/2'
    case 6: return '借雷续脉 ' + s.rebuilt + '/2'
  }
}
