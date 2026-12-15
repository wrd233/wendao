import { borrowGrade, highWater, loadout, wornGear } from './gear'
import { moveLot, requireGear, stock } from './ledger'
import { PILL_BATCHES, type FieldKit, type PillBatch, type PillGrade, type PillName, type Treasury } from './model'

export function pillPower(grade: PillGrade, bonus = 0) {
  const base = { 普: 100, 上: 125, 仙: 160 }[grade]
  requireGear(base && Number.isSafeInteger(bonus) && bonus >= 0, '药效参数无效')
  return Math.min(25000, base * (100 + Math.min(100, bonus))) / 10000
}

function getBatch(id: string) {
  const pill = PILL_BATCHES.find(p => p.id === id)
  requireGear(pill, '未知战备丹批')
  return pill
}

const immediate = (name: PillName) => name === '燃血' || name === '天元'

export function gearView(state: Treasury) {
  return { ...loadout(state), pills: PILL_BATCHES.map(p => ({
    ...p, ...stock(state.book, p.subject), u: pillPower(p.grade), immediate: immediate(p.name),
  })) }
}

function choose(state: Treasury, ids: readonly string[], trial: boolean) {
  const choices = new Map<PillName, PillBatch>()
  for (const id of ids) {
    const p = getBatch(id)
    const { count, locked } = stock(state.book, p.subject)
    if (!trial && count <= locked) continue
    const prev = choices.get(p.name)
    if (!prev || pillPower(p.grade) > pillPower(prev.grade) ||
      (pillPower(p.grade) === pillPower(prev.grade) &&
        (p.expires < prev.expires || (p.expires === prev.expires && p.price < prev.price)))) choices.set(p.name, p)
  }
  requireGear(new Set(ids.map(id => getBatch(id).name)).size === choices.size, '战备丹不足，请重选')
  requireGear(choices.size <= 2, '每场至多两种战备丹')
  return [...choices.values()]
}

// One battle, one set of reservation identities. Replay of a live lock returns the same kit.
export function lockPills(state: Treasury, id: string, ids: readonly string[], trial = false): Treasury {
  requireGear(id.trim().length > 0 && !state.finished.includes(id), '已结算或无效战号，重试须换号重验')
  if (state.battle) {
    requireGear(state.battle.id === id && state.battle.trial === trial &&
      JSON.stringify(state.battle.selected) === JSON.stringify(ids), '已有战场锁定或同号异案')
    return state
  }
  const worn = wornGear(state).map(({ slot, id, custody }) => ({ slot, id, custody }))
  let book = state.book
  const pills = choose(state, ids, trial).map(p => {
    const demand = `战备:${id}:${p.subject}`
    if (trial) return { id: p.id, demand, lock: null, used: false }
    book = moveLot(book, p.subject, 1, { kind: 'reserve', demand, use: 'consume' }, '战前按丹批冻结')
    return { id: p.id, demand, lock: book.history[book.history.length - 1].request.operation, used: false }
  })
  return { ...state, book, battle: { id, selected: [...ids], pills, trial, started: false, worn } }
}

export function activePills(state: Treasury): readonly Readonly<{ name: PillName; u: number }>[] {
  return (state.battle?.pills ?? []).map(({ id }) => {
    const p = getBatch(id)
    return { name: p.name, u: pillPower(p.grade) }
  })
}

function train(state: Treasury, battle: FieldKit) {
  if (battle.trial || battle.started) return state.practice
  const practice = { ...state.practice }
  const current = wornGear(state)
  requireGear(battle.worn.length === current.length, '战前装束已变')
  for (const { slot, item, custody } of current) {
    requireGear(battle.worn.some(w => w.slot === slot && w.id === item.id && w.custody === custody), '原物或持有已变')
    const high = highWater(state, slot)
    const { z, d } = borrowGrade(item, high, state.box)
    if (z !== item.stars || d !== item.temper || (high.stars >= z && high.temper >= d)) continue
    practice[slot] = [...(practice[slot] ?? []), { id: item.id, custody, battle: battle.id }]
  }
  return practice
}

// The step API allows a save after a real frame but before a later trigger. The lock is consumed
// directly (never release-then-consume); a lost battle only returns unused reservations.
export function settlePills(state: Treasury, id: string, event: 'first' | 'trigger' | 'exit', name?: PillName): Treasury {
  if (state.finished.includes(id)) return state
  const battle = state.battle
  requireGear(battle && battle.id === id, '未找到本场战备')
  requireGear(event === 'first' || event === 'trigger' || event === 'exit', '未知战备时点')
  if (event === 'first' && battle.started) return state
  if (event === 'trigger') {
    requireGear(battle.started && name && battle.pills.some(p => getBatch(p.id).name === name), '无此战备或尚未开战')
  }
  let book = state.book
  const practice = event === 'first' ? train(state, battle) : state.practice
  const pills = battle.pills.map(reservation => {
    if (reservation.used) return reservation
    const pill = getBatch(reservation.id)
    const consume = event === 'first' ? immediate(pill.name) : event === 'trigger' && name === pill.name
    if (!consume && event !== 'exit') return reservation
    if (!battle.trial) {
      const { lock, demand } = reservation
      requireGear(lock, '实战缺少批锁')
      book = consume
        ? moveLot(book, pill.subject, 1, { kind: 'consume', lock, demand },
          `${id}·${event === 'first' ? '首刻' : '触发'}实耗${pill.name}`)
        : moveLot(book, pill.subject, 1, { kind: 'release', lock }, '离场归还未动战药')
    }
    return { ...reservation, used: consume }
  })
  if (event === 'exit') {
    return { ...state, book, battle: null, finished: battle.trial ? state.finished : [...state.finished, id] }
  }
  return { ...state, book, practice, battle: { ...battle, started: true, pills } }
}

// Fast path consumes exactly the same events as step mode. Immediate trigger lines from the
// battle report are idempotent, since the first frame already spent them.
export function settleBattle(state: Treasury, id: string, ticks: number,
  triggers: readonly Readonly<{ name: PillName; tick: number }>[], trial = false): Treasury {
  if (state.finished.includes(id)) return state
  requireGear(state.battle?.id === id && state.battle.trial === trial, '试影与实战不得串账')
  requireGear(Number.isSafeInteger(ticks) && ticks >= 0, '战刻无效')
  let next = ticks ? settlePills(state, id, 'first') : state
  let previous = 0
  for (const signal of triggers) {
    requireGear(ticks && Number.isSafeInteger(signal.tick) && signal.tick >= previous && signal.tick <= ticks, '触发不在本场')
    next = settlePills(next, id, 'trigger', signal.name)
    previous = signal.tick
  }
  return settlePills(next, id, 'exit')
}
