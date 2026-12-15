import {
  activePills, createTreasury, equipForm, gearView, lockPills, settleBattle, upgradeBox,
  type GearForm, type GearStyle, type Treasury,
} from '../../../game/treasures'
import {
  advanceSuppression, assignSuppression, battleStats, canWaitFrontier, createExploration, createFrontier, createSuppression,
  depositPrizes, enterFrontier, explore, pauseFrontier, pushFrontier, refreshSuppression, replayTowerFloor, waitFrontier,
  type BattleBuild, type ExploreAction, type Exploration, type Frontier, type Suppression,
} from '../../../game/tower'
import { ensure } from '../../storage'

export const tabs = { kit: '器法兵匣', frontier: '登塔前沿', route: '镇妖产路', explore: '景中探幽' } as const
export type Tab = keyof typeof tabs
export type TowerState = Readonly<{
  gear: Treasury
  frontier: Frontier
  suppression: Suppression
  exploration: Exploration
  tab: Tab
}>
export type TowerIntent =
  | readonly ['equip', GearForm, GearStyle]
  | readonly ['box' | 'push' | 'pause' | 'wait']
  | readonly ['enter', ...string[]]
  | readonly ['prove', 5 | 35 | 50]
  | readonly ['assign', '青林' | '火狱' | '寒潭' | '平分' | '收队']
  | readonly ['advance', 300 | 600]
  | readonly ['explore', ExploreAction]

export function beginJourney(): TowerState {
  const gear = createTreasury()
  const { state, book } = createExploration(gear.book)
  return { gear: { ...gear, book }, frontier: createFrontier(), suppression: createSuppression(),
    exploration: state, tab: 'kit' }
}

// A disclosed reference base for this test world, not an auto-scaling difficulty boost.
// A changed physical loadout really changes both the battle and the repeatability proof.
export const basePower = 1200
export function towerBuild(gear: Treasury): BattleBuild {
  const { form, style, effects } = gearView(gear)
  const pills = activePills(gear)
  return { form, style, ...battleStats(basePower, effects), pricing: { base: basePower, effects },
    q: true, magic: 'attack', seed: 812,
    ...(pills.length ? { pills } : {}) }
}

function reviseProof(state: TowerState, gear: Treasury, frontier: Frontier, tab: Tab): TowerState {
  const suppression = refreshSuppression(state.suppression, { frontier, build: towerBuild(gear) })
  return { ...state, gear, frontier, suppression, tab }
}

function climb(state: TowerState, intent: readonly ['push'] | readonly ['enter', ...string[]], id: string) {
  let { frontier, gear } = state
  const auto = intent[0] === 'push'
  ensure(frontier.cleared < 50, '本卷已到寒潭尽头')
  ensure(!auto || (frontier.status !== 'gate' && frontier.status !== 'defeat'), '尚待亲赴')
  do {
    const floor = frontier.cleared + 1
    const battleId = id + ':' + floor
    // Lock only inside a private proposal, never in a comparison, on a gate
    // or for a skipped floor. Auto is expressly the no-consumable policy.
    const ready = lockPills(gear, battleId, auto ? [] : intent.slice(1))
    const build = towerBuild(ready)
    const next = auto ? pushFrontier(frontier, build, floor) : enterFrontier(frontier, build)
    if (next.battleTicks > frontier.battleTicks) {
      ensure(next.last && next.last.floor === floor && next.last.outcome !== 'fast', '缺少实战证明')
      gear = settleBattle(ready, battleId, next.last.ticks, next.last.triggers)
    }
    frontier = next
    if (frontier.status !== 'ready') break
    ensure(frontier.cleared === floor, '本层未通过')
  } while (auto && frontier.cleared < 50)
  const earned = frontier.prizes.slice(state.frontier.prizes.length)
  if (earned.length) gear = { ...gear, book: depositPrizes(gear.book, earned) }
  return reviseProof(state, gear, frontier, 'frontier')
}

export function travel(state: TowerState, intent: TowerIntent, id: string): TowerState {
  const { gear, frontier, suppression, exploration } = state
  switch (intent[0]) {
    case 'equip': {
      const worn = gearView(gear)
      ensure(worn.form !== intent[1] || worn.style !== intent[2], '已是此式')
      return reviseProof(state, equipForm(gear, intent[1], intent[2]), frontier, 'kit')
    }
    case 'box': return reviseProof(state, upgradeBox(gear), frontier, 'kit')
    case 'push': return climb(state, ['push'], id)
    case 'enter': return climb(state, intent, id)
    case 'pause': return { ...state, frontier: pauseFrontier(frontier), tab: 'frontier' }
    case 'wait':
      ensure(canWaitFrontier(frontier), '只在门外待决时积势')
      ensure(frontier.creditSeconds < 1800, '乘势已满')
      return { ...state, frontier: waitFrontier(frontier, 120), tab: 'frontier' }
    case 'prove': {
      const ready = lockPills(gear, id, [])
      const proof = replayTowerFloor(frontier, intent[1], towerBuild(ready))
      ensure(proof.last && proof.last.floor === intent[1] && proof.last.via === 'repeat', '缺少复战凭据')
      return reviseProof(state, settleBattle(ready, id, proof.last.ticks, proof.last.triggers), proof, 'route')
    }
    case 'assign': {
      const split = intent[1] === '平分' ? { 青林: 6, 寒潭: 6 } :
        intent[1] === '收队' ? {} : { [intent[1]]: 12 }
      const assigned = assignSuppression(suppression, split, { frontier, build: towerBuild(gear) })
      return { ...state, suppression: assigned, tab: 'route' }
    }
    case 'advance': {
      const result = advanceSuppression(suppression, gear.book, intent[1], { frontier, build: towerBuild(gear) })
      return { ...state, suppression: result.state, gear: { ...gear, book: result.book }, tab: 'route' }
    }
    case 'explore': {
      ensure(intent[1] !== 'pick' || exploration.shore.phase !== 'stems', '本季只余莲茎')
      ensure(intent[1] !== 'pick' || exploration.shore.phase === 'safe', '先避开落冰')
      const result = explore(exploration, gear.book, intent[1])
      return { ...state, exploration: result.state, gear: { ...gear, book: result.book }, tab: 'explore' }
    }
  }
}
