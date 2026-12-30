import { baseValues, goods, schools, starter } from '../../data/marketDao/catalog.ts'
import type { Beat, Good, Kind, Pattern, School, Score, Session } from './types.ts'

export function maxShelf(s: Session): number {
  return s.rules.some(r => r.id === 'narrow') ? 3 : 5
}

/** The two cloth covers stay over positions on the cloth, not over specific stock. */
export function isHidden(s: Session, g: Good): boolean {
  return s.phase === 'play' && s.rules.some(r => r.id === 'veil')
    && (s.hand[0]?.id === g.id || s.hand[1]?.id === g.id)
}

export function schoolOf(s: Session): School {
  // 不能让公共起手两件把每一桌都记作连环复判。
  const bought = s.relics.filter(r => !starter.includes(r.id))
  const tally = new Map<School, number>()
  for (const { school } of bought) tally.set(school, (tally.get(school) ?? 0) + 1)
  const most = Math.max(0, ...tally.values())
  if (s.route && tally.get(s.route) === most) return s.route
  return bought.find(r => tally.get(r.school) === most)?.school ?? s.relics[0]?.school ?? s.route ?? schools[0]
}

function classify(kinds: Map<Kind, number>, sameEra: number, fakes: number): Pattern {
  if (fakes >= 2) return '浑水摸鱼'
  if (kinds.size === 5) return '五德镇堂'
  if (sameEra >= 4) return '四象同朝'
  let pairs = 0
  for (const count of kinds.values()) {
    if (count >= 3) return '同窑三绝'
    if (count === 2) pairs++
  }
  if (kinds.has('玉器') && kinds.has('青铜') && kinds.has('古瓷')) return '三才清供'
  if (pairs === 2) return '两两相映'
  return pairs ? '成双成对' : '孤品单鉴'
}

/** Preview, committed hammer and policy search use the same arithmetic, in the same order.
 * Units are whole base and 1/10,000 eye. Each chime settles then, never on a render frame. */
const SCALE = 10_000
const copySeats = new Set(['first', 'last', 'left', 'twin'])

export function appraise(s: Session, ids: string[], timeline = true): Score {
  const beats: Beat[] = []
  const empty: Score = { pattern: '孤品单鉴', base: 0, eye: 0, total: 0, beats }
  if (!ids.length || ids.length > maxShelf(s) || new Set(ids).size !== ids.length) return empty
  const shelf: Good[] = []
  const kinds = new Map<Kind, number>()
  const eras = new Map<Good['era'], number>()
  let fakes = 0, gold = 0, patina = 0, blood = 0
  for (const id of ids) {
    const g = s.hand.find(item => item.id === id)
    if (!g) return empty
    shelf.push(g)
    kinds.set(g.kind, (kinds.get(g.kind) ?? 0) + 1)
    eras.set(g.era, (eras.get(g.era) ?? 0) + 1)
    if (g.finish === '裂纹赝品') fakes++
    if (g.finish === '点翠贴金') gold++
    if (g.finish === '包浆古韵') patina++
    if (g.finish === '血契异珍') blood++
  }

  const pattern = classify(kinds, Math.max(...eras.values()), fakes)
  const [price, gaze] = baseValues[pattern]
  const rank = s.levels[pattern] ?? 0
  let base = price + rank * 30
  let eye = (gaze + rank) * SCALE
  const record = (kind: Beat['kind'], index: number, label: string) => {
    if (timeline) beats.push({ kind, index, label, base, eye: eye / SCALE })
  }
  record('pattern', 0, pattern)

  const has = (id: string) => s.rules.some(rule => rule.id === id)
  const bronze = kinds.has('青铜')
  const jade = kinds.get('玉器') ?? 0
  const china = kinds.get('古瓷') ?? 0
  const pure = jade + china
  const n = shelf.length
  const mixed = fakes > 0 && fakes < n
  const mute = has('mute')
  const live = s.relics.length - Number(mute && s.relics.length === 5)
  for (const [i, g] of shelf.entries()) {
    const blocked = g.finish === '裂纹赝品' || (i === 0 && has('first'))
      || (g.kind === '青铜' && has('copper')) || (g.kind === '古瓷' && has('ice'))
    const value = blocked ? 0 : g.value + (g.finish === '包浆古韵' ? 30 : 0)
    base += value
    const gilded = g.finish === '点翠贴金'
    const signed = g.finish === '血契异珍'
    if (gilded) eye = Math.round(eye * 1.5)
    if (signed) eye += 2 * SCALE
    record('good', i, '+' + value + (gilded ? ' · ×1.5' : signed ? ' · 眼+2' : ''))
  }

  // 回声只复判实器，不复判复判器。封住第五席时，借位也借不出它的本事。
  const ring = (i: number, copy = false): void => {
    const relic = s.relics[i]
    if (!relic || (copy && (i >= live || copySeats.has(relic.id)))) return
    if (i >= live) return record('relic', i, '封印')
    let sounded = false
    const gain = (axis: '眼' | '底' | '倍', amount: number, times = 1) => {
      if (!amount) return
      for (let t = 0; t < times; t++) {
        if (axis === '底') base += amount
        if (axis === '眼') eye += amount * SCALE
        if (axis === '倍') eye = Math.round(eye * amount)
        if (timeline) record('relic', i, (copy ? '复·' : '') + (axis === '倍' ? '×' : axis + '+') + amount)
        sounded = true
      }
    }
    switch (relic.id) {
      case 'ink': gain('眼', 4); break
      case 'bell': gain('倍', 2); break
      case 'dew': gain('眼', 3, pure); break
      case 'bowl': gain('底', 80, pure); break
      case 'pure': if (pure === n && n >= 2) gain('倍', 2.5); break
      case 'glaze': gain('倍', 1.4, china); break
      case 'bridge': if (jade && china) gain('倍', 2); break
      case 'mirror': gain('眼', 7, fakes); break
      case 'black': if (fakes) gain('倍', 2.5); break
      case 'seal': gain('底', 160, fakes); break
      case 'crowd': if (fakes >= 2) gain('倍', 3); break
      case 'mask': if (mixed) gain('倍', 2); break
      case 'bank': gain('眼', Math.min(12, Math.floor(s.silver / 3))); break
      case 'abacus': gain('底', Math.min(240, s.silver * 8)); break
      case 'vault': if (s.silver >= 12) gain('倍', 2); break
      case 'debt': if (s.silver <= 4) gain('倍', 2.2); break
      case 'cash': gain('倍', 1.2, Math.min(4, Math.floor(s.silver / 8))); break
      case 'lamp': if (n === 1) gain('底', 300); break
      case 'pearl': if (n === 1) gain('眼', 16); break
      case 'solitary': if (n === 1) gain('倍', 3); break
      case 'stamp': if (n === 1 && gold) gain('倍', 4); break
      case 'trim': if (goods.length - s.stock.length >= 2) gain('倍', 2); break
      case 'ring': gain('眼', 2, s.relics.length); break
      case 'first': case 'last': case 'left': case 'twin': {
        const seats = relic.id === 'twin' ? [0, 1] : [relic.id === 'first' ? 0 : relic.id === 'left' ? i - 1 : s.relics.length - 1]
        const sources = seats.filter(k => k >= 0 && k < live && !copySeats.has(s.relics[k].id))
        record('relic', i, sources.length ? '复判' : '无应')
        for (const k of sources) ring(k, true)
        return
      }
      case 'oath': gain('眼', s.opened * 4); break
      case 'scar': if (s.curses > 0) gain('倍', 3); break
      case 'blade': if (blood) gain('倍', 2); break
      case 'bone': gain('底', 130, blood); break
      case 'pact': if (s.opened >= 2) gain('倍', 2); break
      case 'scroll': gain('眼', kinds.size * 3); break
      case 'host': gain('底', 40 * s.relics.length); break
      case 'lantern': if (gold || patina) gain('倍', 2.5); break
      case 'tide': if (eras.size >= 3) gain('倍', 3); break
    }
    if (!sounded) record('relic', i, '未应')
  }
  for (let i = 0; i < s.relics.length; i++) ring(i)

  // 暗规在货底和秘器落定后才折算眼力，不能靠把加法放在末席逃掉。
  for (const [i, rule] of s.rules.entries()) {
    const adjust = (factor: number) => {
      eye = Math.round(eye * factor)
      record('rule', i, rule.name + ' ×' + factor)
    }
    switch (rule.id) {
      case 'copper': if (jade) adjust(1.5); break
      case 'judge': if (mixed && !s.relics.slice(0, live).some(r => r.id === 'black')) adjust(0.5); break
      case 'ice': if (bronze) adjust(1.5); break
      case 'crowd':
        if (n === 5) adjust(0.5)
        if (n <= 2) adjust(1.5)
        break
      case 'clan': if (eras.size >= 3) adjust(0.5); break
      case 'tithe':
        if (s.hammers === 3) adjust(0.75)
        if (s.hammers === 1) adjust(1.5)
        break
      case 'rust':
        if (gold) adjust(0.75)
        if (patina) adjust(1.5)
        break
      case 'solitary': adjust(n === 1 ? 2 : 0.8); break
    }
  }
  // 五席最多六次实器结算（双生鉴多一席）。四摊最多共五十六两，
  // 同一行话最多涨八级。即便各自取上界，含两道叠规也远低于安全整数。
  const total = Math.floor((base * eye) / SCALE)
  record('total', 0, String(total))
  return { pattern, base, eye: eye / SCALE, total, beats }
}
