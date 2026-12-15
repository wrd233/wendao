import {
  addDaoEvent, applyMethods, auditCapacity, beginDao, DAOS, nextDaoLife, selectMain, setDaoRealm,
  type Dao, type DaoHistory,
} from '../../game/dao'
import type { Book } from '../../game/assets'
import type { EventId, OperationId } from '../../game/contracts'
import type { Growth } from '../../game/cultivation'
import { sword } from '../../game/relationships'
import { makeOrder, planGrant, treasuryView, type GrantPolicy } from '../../game/sect'
import { applyScene, policies, readSect, seedSect, type RecordBook } from '../features/sect/diary'
import { ensure } from '../storage'
import { ActivityBook } from './activitiesBook'

export type Sect = Omit<RecordBook, 'fund' | 'selected'> & {
  fund: Omit<RecordBook['fund'], 'book'>
  selected: readonly Dao[]
  history: DaoHistory
}

function pack(data: RecordBook, history: DaoHistory): Sect {
  const { book: _book, ...fund } = data.fund
  return { ...data, fund, history, selected: history.uses.flatMap(u => u.dao ? [u.dao] : []) }
}

const seed = readSect(seedSect('world:问鼎长生-r10'))
export function commissionFund(ledger: ActivityBook) {
  ledger.append(seed.fund.book.history[0])
}

export function newSect(g: Growth): Sect {
  return pack(structuredClone(seed), beginDao(g.actor, g.r))
}

export function resetSect(s: Sect, g: Growth): Sect {
  return {
    ...s, history: nextDaoLife(s.history, g.actor), selected: [], encounters: [],
    friend: { ...seed.friend }, decision: null, fund: { ...s.fund, delegated: false },
  }
}

export function sectBalance(sect: Sect, book: Book) {
  return treasuryView({ ...sect.fund, book })
}

export function capacity(s: Sect, g: Growth) {
  const { main, anchor, uses, ranks } = s.history
  return auditCapacity({ r: g.r, main, anchor: !!anchor, uses, tiers: ranks })
}

// Only the acting scene supplies a contrast; no command accepts a rank,
// caller-supplied historical evidence, or a list of unlocked powers.
export const school = {
  剑: ['塔门', '兵形换势', '同一塔门，换势之后仍须按当前构筑验胜。'],
  丹: ['丹炉', '火候见微', '草价相同，炉温向靶心收束才有上品。'],
  阵: ['洞府', '古木分流', '古木接地火，温炉便会让出凝石的水。'],
  宗: ['东峰', '公私分账', '能动八成公储，不等于可以占为私物。'],
  商: ['市坊', '托卖净额', '佣金按每笔实收扣，不拿开价当到手钱。'],
  星: ['驿船', '候潮班期', '下一个船期在货齐以后，不以开价时刻代替离岸。'],
  脉: ['灵泉', '泉脉导流', '水入田和稳修各有去处，断了接点就不交付。'],
} as const

export function witness(s: Sect, g: Growth, dao: Dao, op: string, choice: string, alternative: string,
  baseline: string, effect: string): Sect {
  if (baseline === effect || choice === alternative) return s
  const [site, rule] = school[dao]
  const record = setDaoRealm(s.history, g.r)
  const event: EventId = `event:r10-行:${dao}:${op}`
  const history = addDaoEvent(record, { actor: g.actor, executor: g.actor, step: '行', mode: '实事',
    event, dao, site, rule, choice, alternative, baseline, effect })
  return { ...s, history }
}

export function latestAction(s: Sect, dao: Dao) {
  return s.history.log.slice().reverse().find(e => e.step === '行' && e.dao === dao && e.life === s.history.life &&
    !s.history.principles.some(p => p.run === e.event))
}

export function learn(s: Sect, g: Growth, text: string, op: OperationId): Sect {
  const [verb, input] = text.split(':')
  const dao = DAOS.find(d => d === input)
  ensure(dao && text === verb + ':' + dao, '无此道')
  const [site, rule, reason] = school[dao]
  const record = setDaoRealm(s.history, g.r)
  const source = { dao, site, rule, actor: g.actor }
  let history: DaoHistory, note: string
  if (verb === '悟') {
    const run = latestAction(s, dao)
    ensure(run?.step === '行', '尚无本世亲行，不能凭空领悟')
    const insight: EventId = `event:r10-悟:${op}`
    history = addDaoEvent(record, { ...source, step: '悟', event: insight, run: run.event, reason })
    const prior = record.log.find(x => x.life === record.life && x.dao === dao && x.step === '行' &&
      x.event !== run.event && x.mode === '实事' &&
      (x.baseline !== run.baseline || x.effect !== run.effect))
    if (prior?.step === '行') {
      history = addDaoEvent(history, { ...source, step: '证', event: `event:r10-证:${op}`, insight,
        proof: { kind: '解压', pressure: run.baseline, consequence: run.effect } })
    }
    note = reason + (prior ? '已记对证。' : '再亲历一次变化，方可对证。')
  } else if (verb === '领') {
    const active = s.selected.includes(dao)
    const uses = active ? record.uses.filter(u => u.dao !== dao) :
      [...record.uses, { kind: '权柄' as const, key: rule, dao, target: site, level: 3 }]
    history = applyMethods(record, uses)
    note = (active ? '已卸下' : '已承接') + rule + '，其余道证仍存。'
  } else if (verb === '立') {
    history = selectMain(record, record.main === dao ? null : dao, reason)
    note = history.main ? '立' + history.main + '为主修。' : '暂卸主修。'
  } else throw Error('此处只可回想、承接或立道')
  return { ...s, history, selected: history.uses.flatMap(u => u.dao ? [u.dao] : []), note }
}

export function sectAction(s: Sect, g: Growth, text: string, op: OperationId) {
  const state: RecordBook = { ...s, selected: [...s.selected], fund: { ...s.fund, book: g.book } }
  const ledger = new ActivityBook(g)
  let sect: Sect
  if (text.startsWith('议款:')) {
    const key = text.slice(3)
    ensure(Object.hasOwn(policies, key), '无此门风')
    const policy = key as GrantPolicy
    ensure(!s.requests[policy], '此案已有批词')
    const fund = { ...state.fund, policy }
    ensure(fund.delegated && fund.actor === g.actor, '新身未获旧印，不能动公库')
    const until = Number(g.book.world.cursor.completed?.at.value ?? '0') + 3_600_000
    // Once paid, changing the policy on that same receipt would invalidate
    // its proof. Record any outstanding non-paying opinions at the *same*
    // pre-payment cursor, even if the founder was consulted first.
    const opinions = { ...s.requests }
    if (policy === 'founder') for (const alternative of ['council', 'autonomy'] as const) {
      if (opinions[alternative]) continue
      const review = { ...fund, policy: alternative }
      const other = planGrant(review, { ...makeOrder(review, 800, `op:r10-议款:${alternative}:${op}`), until })
      ensure(!other.approved, '对照门风不得实拨')
      const { balance, places } = treasuryView(other.next)
      opinions[alternative] = { balance, places, text: other.reason, approved: false }
    }
    const plan = planGrant(fund, { ...makeOrder(fund, 800, `op:r10-议款:${op}`), until })
    const { balance, places } = treasuryView(plan.next)
    const row = { balance, places, text: plan.reason, approved: plan.approved }
    if (plan.approved) {
      ensure(policy === 'founder', '对照门风不得实拨')
      for (const leg of plan.next.book.history.slice(g.book.history.length)) ledger.append(leg)
    }
    sect = pack({ ...state, requests: { ...opinions, [policy]: row }, lastPolicy: policy,
      fund: plan.approved ? plan.next : state.fund, note: policies[policy] + '：' + plan.reason }, s.history)
    sect = witness(sect, g, '宗', op, policies[policy], '不提议', '未批', plan.reason)
  } else if (/^(旧渡|南阵):/.test(text)) {
    if (text === '旧渡:sword') ensure(g.book.world.assets.some(a => a.subject === sword && a.holder === g.actor &&
      a.state === 'stock' && a.users.includes(g.actor)), '候潮不在手，不可只凭图录亮剑')
    const result = applyScene(state, text, op)
    sect = pack(result, s.history)
  } else sect = learn(s, g, text, op)
  return { sect, growth: { ...g, book: ledger.book }, note: sect.note }
}
