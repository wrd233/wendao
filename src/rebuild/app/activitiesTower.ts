import type { Book } from '../../game/assets'
import type { OperationId } from '../../game/contracts'
import type { Growth } from '../../game/cultivation'
import type { MigrationReport } from '../../game/migration'
import {
  advanceSuppression, BATTLE_FORMS, BATTLE_STYLES, canWaitFrontier, createExploration, createFrontier,
  createSuppression, nextTowerLife, refreshSuppression, towerPrizes, waitFrontier, type ExploreAction,
} from '../../game/tower'
import {
  createTreasury, gearView, receiveLot, REPRESENTATIVES, SOUL, STONE, TREASURE_OWNER, upgradeBox,
  type Treasury,
} from '../../game/treasures'
import { towerBuild, travel, type TowerIntent, type TowerState } from '../features/tower/journey'
import { ensure } from '../storage'
import { ActivityBook, wallet } from './activitiesBook'

export type Tower = Omit<TowerState, 'gear'> & { gear: Omit<Treasury, 'book'>; fractionMs: number; restingMs: number }

// G12's fixed-role owner administers the common rack, not the mortal purse.
// Take only the five attested originals, practice material and exploration
// tools; never copy its 660-stone demo wallet or its synthetic battle drugs.
function rack() {
  const initial = createTreasury()
  const { state, book } = createExploration(initial.book)
  const allowed = new Set<string>([SOUL, ...REPRESENTATIVES.map(r => r.subject)])
  const movements = book.history.filter((m, i) => i >= initial.book.history.length || allowed.has(m.request.subject))
  return { state, movements }
}
const station = rack()

export function commissionRack(ledger: ActivityBook) {
  for (const { request: { subject, action, quantity, reason } } of station.movements) {
    ensure(action.kind === 'receive' && quantity, '公架缺少出具凭据')
    ledger.receive(TREASURE_OWNER, subject, action.site, action.material, Number(quantity.value), reason)
  }
}

export function newTower(g: Growth, report: MigrationReport | null): Tower {
  const rights = report?.towerRights
  const cleared = Math.min(50, rights?.passage ?? 0)
  const peak = Math.min(50, Math.max(cleared, rights?.oldPeak ?? 0))
  // The G16 waterline is NOT a G12 real-win proof. Never pay legacy
  // rewards again, nor auto-patrol merely on the strength of an old number.
  const prizes = Array.from({ length: peak }, (_, i) => towerPrizes(i + 1)).flat()
  return {
    gear: { qualification: { realm: g.r }, box: 0, style: '甲', slots: { 兵器: 'bamboo' },
      practice: {}, battle: null, finished: [] },
    frontier: { ...createFrontier(), cleared, peak, prizes, status: cleared === 50 ? 'complete' : 'ready' },
    suppression: createSuppression(), exploration: structuredClone(station.state), tab: 'kit',
    fractionMs: 0, restingMs: 0,
  }
}

export function nextTower(state: Tower): Tower {
  const next = createSuppression()
  const previous = state.suppression.sites
  // Global batch serials cannot restart after mortality. Retain cumulative
  // delivered identities but never the previous body's paid work or orders.
  const old = (key: keyof typeof previous) => ({ ...next.sites[key],
    rounds: previous[key].rounds, attempted: previous[key].attempted, delivered: previous[key].delivered })
  return { ...state, frontier: nextTowerLife(state.frontier), fractionMs: 0, restingMs: 0,
    gear: { ...state.gear, style: '甲', slots: { 兵器: 'bamboo' }, battle: null },
    suppression: { ...next, sites: { 青林: old('青林'), 火狱: old('火狱'), 寒潭: old('寒潭') } } }
}

export function towerGear(t: Tower, g: Growth): Treasury {
  return { ...t.gear, book: g.book, qualification: { realm: g.r } }
}

function pack(state: Tower, next: TowerState) {
  const { book: _book, ...gear } = next.gear
  return { ...state, ...next, gear }
}

export function adopt(ledger: ActivityBook, book: Book) {
  const suffix = book.history.slice(ledger.book.history.length)
  for (const leg of suffix) ledger.append(leg)
  // Materials won through the tower's custody pass to the acting body
  // exactly once. A borrowed rack does not grant title to its equipment.
  for (const { request } of suffix) {
    const { action, subject, quantity } = request
    if (action.kind !== 'receive' || !quantity) continue
    ledger.move(TREASURE_OWNER, subject, Number(quantity.value), { kind: 'gift', to: ledger.actor, site: wallet },
      '塔阁验毕，本世战利归行囊')
  }
}

const explores: readonly ExploreAction[] = ['copy', 'groove', 'water', 'low-water', 'note', 'hook', 'dodge', 'pick']
function intent(text: string): TowerIntent {
  const [verb, param, style] = text.split(':')
  if (verb === 'equip') {
    const form = BATTLE_FORMS.find(f => f === param)
    const chosen = BATTLE_STYLES.find(s => s === style)
    if (form && chosen && text === [verb, form, chosen].join(':')) return ['equip', form, chosen]
  }
  if (text === 'push' || text === 'pause') return [text]
  if (text === 'enter') return ['enter']
  if (text === 'prove:5' || text === 'prove:35' || text === 'prove:50') return ['prove', Number(param) as 5 | 35 | 50]
  if (text === 'assign:' + param && ['青林', '火狱', '寒潭', '平分', '收队'].includes(param)) {
    return ['assign', param as '青林' | '火狱' | '寒潭' | '平分' | '收队']
  }
  const move = explores.find(key => text === 'explore:' + key)
  if (move) return ['explore', move]
  throw Error('塔令须写明兵形、招式或一处实地')
}

export function towerAction(t: Tower, g: Growth, text: string, op: OperationId) {
  const ledger = new ActivityBook(g)
  const gear = towerGear(t, g)
  const before: TowerState = { ...t, gear }
  let next: TowerState
  let note: string
  if (text === 'box') {
    // G12 expects one specifically named STONE batch. Stage the exact
    // escrow from the ACTUAL free wallet, then let upgradeBox quote and
    // check the practice proof. Only real purse payment + real soul use
    // publish. The local escrow projection is never an asset of the world.
    const cost = (gear.box + 1) * 12
    ledger.pay(g.actor, 'person:剑池', cost, '兵匣共修实付')
    const escrow = receiveLot(ledger.book, STONE, '灵石', '共修实料', cost, '剑池', '本笔共修已收讫')
    const after = upgradeBox({ ...gear, book: escrow })
    const changes = after.book.history.slice(escrow.history.length)
    const bill = changes.find(m => m.request.subject === STONE)
    ensure(bill?.request.quantity?.value === String(cost), '兵匣计价变化，请重读')
    for (const { request } of changes) if (request.subject !== STONE) {
      ensure(request.action.kind === 'consume' && request.quantity, '器魄实扣不合')
      ledger.move(TREASURE_OWNER, request.subject, Number(request.quantity.value),
        { kind: 'consume', demand: '共修付魄:' + op + ':' + request.subject }, request.reason)
    }
    const revised = { ...after, book: ledger.book }
    next = { ...before, gear: revised,
      suppression: refreshSuppression(t.suppression, { frontier: t.frontier, build: towerBuild(revised) }) }
    note = `共修至 ${after.box} 级，实付 ${cost} 石、${8 * after.box} 魄。`
  } else {
    const order = intent(text)
    next = travel(before, order, op)
    adopt(ledger, next.gear.book)
    const { frontier, exploration } = next
    const view = gearView(next.gear)
    note = order[0] === 'equip' ? `换作${view.form} · ${view.style}，旧胜须核新式。` :
      order[0] === 'assign' ? `镇妖调令：${order[1]}。` :
      order[0] === 'explore' ? exploration.shore.phase === 'stems' && order[1] === 'pick' ? '浅岸取莲，本季留茎。' :
        exploration.stele.learned ? '试石回槽实证：两次改水，仍留两份。' : '已记下浅岸水痕与试石变化。' :
      order[0] === 'prove' ? `第 ${order[1]} 层复战${frontier.last?.outcome === 'win' ? '胜' : '败'}，不重发首赏。` :
      frontier.status === 'gate' ? `止于第 ${frontier.cleared + 1} 层门外，候本人赴战。` :
      frontier.status === 'defeat' ? `第 ${frontier.cleared + 1} 层失利，前沿仍在。` :
      frontier.status === 'paused' ? '停在当前塔层。' : `本世已过 ${frontier.cleared} 层，首赏随战入囊。`
  }
  return { tower: pack(t, next), growth: { ...g, book: ledger.book }, note }
}

export function patrol(t: Tower, g: Growth, elapsedMs: number, workMs: number, fighting = false) {
  const effective = t.fractionMs + workMs
  const idle = t.restingMs + elapsedMs - workMs
  const seconds = Math.floor(effective / 1000)
  const resting = Math.floor(idle / 1000)
  const fractionMs = effective % 1000, restingMs = idle % 1000
  const waiting = !fighting && canWaitFrontier(t.frontier)
  const frontier = waiting ? waitFrontier(t.frontier, seconds) : t.frontier
  if (!t.frontier.cleared || (!seconds && !resting)) {
    return { tower: { ...t, frontier, fractionMs, restingMs }, growth: g }
  }
  const proof = { frontier, build: towerBuild(towerGear(t, g)) }
  const step = advanceSuppression(t.suppression, g.book, seconds, proof)
  const next = resting ? advanceSuppression(step.state, step.book, resting, proof, 0) : step
  const ledger = new ActivityBook(g)
  adopt(ledger, next.book)
  return { tower: { ...t, frontier, suppression: next.state, fractionMs, restingMs },
    growth: { ...g, book: ledger.book } }
}
