import { inspect, type Book } from '../../game/assets'
import { draw, type OperationId } from '../../game/contracts'
import { growthView, newGateBook, newGrowth, setOutlet, spendGateMind } from '../../game/cultivation'
import {
  GUARDIAN_RESPONSES, TALENTS, ascend, buyTalent, clearAbyss, defeatGuardian, guardianAt, pauseThunder,
  readArrival, receiveHeavenSupply, resumeThunder, returnMortal, startThunder, strikeThunder, thunderFromGrowth,
  upperAttack, validateThunder, withdrawThunder, type Ascension, type Talent, type ThunderWitness,
} from '../../game/heaven'
import type { MigrationReport } from '../../game/migration'
import { towerFloor } from '../../game/tower'
import type { Grand } from './grand'
import { mortalRoad, type Personal } from './personal'
import { alignGrowth } from './personalLedger'

// The actor, G04 book, private balances and current life exist only on the
// shared personal state. Reattach those fields for a single G15 transition.
export type HeavenMemory = Pick<Ascension, 'paid' | 'read' | 'heritage' | 'mapped' | 'dust' | 'dao' | 'archive' |
  'talents' | 'rank' | 'floor' | 'peak' | 'materials' | 'combatAttack' | 'guardianSource' | 'abyssSource' |
  'lastLayer' | 'lastDuel' | 'endless' | 'inscriptions' | 'watch'>

const core = 'item:r10-二代空核'
const relic = 'item:r10-归云'

export function summitBook(input: Book): Book {
  // Only the explicitly labelled, byte-verified bonus profile has these
  // props. They are not consequences of W2, rank, or selecting an item.
  let book = receiveHeavenSupply(input, 'person:沈砚', core, 1,
    { name: '二代空核', nature: '洞天原核', unit: 'piece' }, '天门合成剧本专供：二代空核')
  book = receiveHeavenSupply(book, 'person:沈砚', relic, 1,
    { name: '归云', nature: '玄天真器', unit: 'piece' }, '天门合成剧本专供：玄天铭器归云')
  return book
}

export function initialHeaven(report: MigrationReport | null, seed: string): HeavenMemory {
  const rank = report?.heaven.rank ?? 0
  const peak = report?.abyss ?? 0
  const immortal = report?.realmIndex === 11
  const talents = { 返照: 0, 四象: 0, 种庭: 0, 仙藏: 0, 推演: 0, 道体: 0 }
  return {
    paid: { ascended: !!report?.ascensionCount, domains: [], coreGeneration: 0, laws: [] },
    read: false, heritage: immortal ? '空行' : null, mapped: null,
    dust: 0, dao: Math.floor(report?.heaven.daoEssence ?? 0), archive: [],
    talents, rank, peak, floor: 0, materials: 0,
    combatAttack: immortal ? upperAttack(rank, talents) : 0, guardianSource: 0, abyssSource: 0,
    lastLayer: null, lastDuel: null, endless: rank === 5, inscriptions: rank === 5,
    watch: { throughMs: 0, deepMs: 0, daoMicros: 0, cursor: {
      completed: null, rules: 'rule:G15-实守', carries: [], random: { seed,
        streams: [{ lineage: 'batch:G15-仙藏', purpose: '实守寻宝', triggered: draw(0n) }] },
    } },
  }
}

export function heavenOf(game: Grand): Ascension {
  const p = game.personal
  const { growth: g, life, fruit, paid, fate } = p.self
  const available = { installed: false, promised: false, willing: true, washing: false }
  const frontier = game.activities.tower.frontier
  const domains = [...new Set(frontier.wins
    .filter(w => towerFloor(w.floor).sample && w.ticks > 0)
    .map(w => towerFloor(w.floor).domain))]
  const generation = inspect(g.book, core, g.actor).owner ? 2 : 0
  const upper = g.r === 11
  return {
    ...p.sky, book: g.book, actor: g.actor, plane: upper ? '上界' : '凡间',
    realm: upper ? 'r11' : g.r === 10 && g.s === 2 ? 'r10.2' : 'r0',
    qi: g.qi, spirit: g.mind, stones: growthView(g).stoneCount,
    epoch: p.epoch, life, rebirths: p.self.archive.length + Math.max(0, (game.migration?.life.life ?? 1) - 1),
    frontier: frontier.cleared, familiar: p.self.peak, pending: [],
    core: { ...available, subject: core, generation: 2, empty: true, qi: '100', spirit: '1075', forge: '50' },
    relic: { ...available, subject: relic, grade: '玄天', inscription: '云归何处' },
    facts: { domains, coreGeneration: generation, laws: p.inner?.law ? [p.inner.law] : [] },
    source: p.source, fruit, fruitPaid: paid, claims: p.self.current.claims ?? {}, fate,
  }
}

// D3 medicine-boat case. 5/0/3 supply, 3/2/3 demand. The passenger can only
// take two at a time. The loss of the shore supply and the early tide happen
// together; a trace is evidence only if the chosen handover really balanced.
export function medicineBoat(delayed: boolean) {
  const supplied = [5, 0, 3]
  let stored = 0
  return supplied.map((receipt, leg) => {
    const needed = leg === 1 ? 2 : 3
    const available = receipt + stored
    const now = Math.min(needed, available, 2)
    const later = delayed ? Math.min(needed - now, available - now) : 0
    stored = available - now - later
    return { receipt, needed, now, later, stored, met: now + later === needed }
  })
}

export function setupOf(p: Personal) {
  if (!p.witness) throw Error('须亲历一处能验证所悟的变化')
  return thunderFromGrowth(p.self.growth, p.witness, '药船移交')
}

function acceptHeaven(p: Personal, s: Ascension, note: string): Personal {
  const { paid, read, heritage, mapped, dust, dao, archive, talents, rank, floor, peak, materials, combatAttack,
    guardianSource, abyssSource, lastLayer, lastDuel, endless, inscriptions, watch } = s
  const sky = { paid, read, heritage, mapped, dust, dao, archive, talents, rank, floor, peak, materials,
    combatAttack, guardianSource, abyssSource, lastLayer, lastDuel, endless, inscriptions, watch }
  let self = p.self
  const changed = s.actor !== self.growth.actor
  if (changed && s.plane === '上界') {
    const growth = alignGrowth({
      ...self.growth, r: 11, s: 0, actor: s.actor, book: s.book, qi: s.qi, mind: s.spirit, guard: 0, lockedQi: 0,
    })
    self = { ...self, growth, peak: { r: 10, s: 2 }, current: { person: '真仙' } }
  } else if (changed) {
    // returnMortal has already issued the allowance and fate. Only read the
    // growth shape from G11: never install its additional opening G04 grants.
    const fresh = newGrowth({ actor: s.actor, book: s.book, stones: 0, elapsedMs: self.growth.elapsedMs })
    const known = [2, 4, 5, 6, 8, 9, 10]
    self = {
      ...self, growth: { ...setOutlet(fresh, '淬体'), book: s.book }, gates: newGateBook(self.gates.learned),
      life: s.life, fruit: s.fruit, paid: s.fruitPaid, fate: s.fate, current: {}, seal: null, known,
      peak: { r: 10, s: 2 }, road: mortalRoad({ ...self, known }),
    }
  }
  return {
    ...p, sky, self, note, epoch: s.epoch, source: s.source, irreversible: changed,
    swordBeat: changed ? null : p.swordBeat, guess: changed ? null : p.guess,
    trial: changed ? null : p.trial, witness: changed ? null : p.witness,
    inner: changed ? null : p.inner, spring: changed ? null : p.spring,
  }
}

export function actHeaven(game: Grand, action: string, operation: OperationId): Grand {
  const p = game.personal
  const { trial, self } = p
  const g = self.growth
  const out = (patch: Partial<Personal>, note: string): Grand => ({ ...game, personal: { ...p, ...patch, note } })
  const commit = (s: Ascension, note: string) => ({ ...game, personal: acceptHeaven(p, s, note) })
  if (g.r === 11) {
    const s = heavenOf(game)
    if (action === '登临纸') return commit(readArrival(s), '已看登临纸，可入混沌深渊。')
    if (action === '入渊' || action === '下一层') {
      const cap = guardianAt(s.rank)?.at ?? s.floor + 15
      const after = clearAbyss(s, action === '入渊' ? cap : s.floor + 1)
      return commit(after, '进至深渊 ' + after.floor + ' 层，本次新得 ' + (after.source - s.source) + ' 仙源。')
    }
    const response = GUARDIAN_RESPONSES.find(r => action === '应法:' + r)
    if (response) {
      const next = defeatGuardian(s, response)
      return commit(next, next.lastDuel?.won ? '守关已破，升阶得 ' + (next.source - s.source) + ' 仙源。' : '守关未胜，换一手再来。')
    }
    const talent = (Object.keys(TALENTS) as Talent[]).find(t => action === '天赋:' + t)
    if (talent) {
      const next = buyTalent(s, talent)
      return commit(next, talent + '升至 ' + next.talents[talent] + ' 阶，实付 ' + (s.source - next.source) + ' 仙源。')
    }
    if (action === '确认回凡') return commit(returnMortal(s), '回凡初醒。纪元不变，前缘已记，今生重新择命。')
    throw Error('未知上界安排')
  }
  if (g.r !== 10 || g.s !== 2) throw Error('须至大乘圆满')
  if (action === '合证' || action === '直给') {
    if (!growthView(g).atGate || p.witness || trial) throw Error('未至关前，或已经有据')
    const trace = medicineBoat(action === '合证')
    if (!trace.every(step => step.met)) return out({}, '换了只能受两份的乘客。首段缺一，余药未能缓释。')
    const witness: ThunderWitness = {
      actor: g.actor, event: `event:r10:药船:${operation}`, mode: '实事', method: '药船移交',
      changes: [
        { axis: '身', scene: '实地', mastered: false }, { axis: '地', scene: '实地', mastered: false },
        { axis: '时', scene: '实地', mastered: false },
      ],
      proof: { kind: '合证', simultaneous: ['身', '地', '时'] },
    }
    return out({ witness }, '首尾分作二加一，留二渡堤。药船三段用足八份，无一份挪用。')
  }
  if (action === '引劫') {
    if (trial && !['failed', 'withdrawn'].includes(trial.status)) throw Error('不可重复引劫')
    return out({ trial: startThunder(setupOf(p)) }, '天门已开，待本人应第一击。')
  }
  if (!trial || !p.witness || trial.setup.proof !== p.witness.event) throw Error('无本人待续的仙劫')
  validateThunder(trial)
  if (trial.status === 'ready') {
    for (const choice of ['空行', '空核', '铭器'] as const) {
      if (action === '确认登临:' + choice) {
        const s = ascend(heavenOf(game), choice, trial)
        return commit(s, '天门交割已成，入第 ' + s.epoch + ' 纪元。新得 ' + (s.source - p.source) + ' 仙源。')
      }
    }
  }
  if (action === '挂起') return out({ trial: pauseThunder(trial) }, '本击挂起，只留下已落笔的实耗。')
  if (action === '续劫') return out({ trial: resumeThunder(trial) }, '原势未变，继续这一击。')
  if (action === '退劫') return out({ trial: withdrawThunder(trial) }, '退出本轮，余识已解留。已耗不返。')
  if (action === '引' || action === '承' || action === '消') {
    const next = strikeThunder(trial, action)
    const growth = spendGateMind(g, next.spent - trial.spent)
    return out({ self: { ...self, growth }, trial: next },
      next.hint || (next.status === 'ready' ? '九霄劫尽，天门待你最后确认。' : '应过第 ' + next.steps.length + ' 击。'))
  }
  throw Error('未知九劫指令')
}
