import { ALL_MERIDIANS } from '../../data/meridians'
import { realmForState } from '../../data/realms'
import type { GameState, OfflineSummary } from '../../types/game'
import { canStartAscension } from '../ascensionEngine'
import { canUnlockMeridian } from '../meridianEngine'
import { grandCultivationGoal } from '../tribulationEngine'
import { evaluateDisclosureNode } from '../disclosureEngine'
import { mainWeapon } from '../../data/strongTutorials'
import { readInvestment } from './investment'

const wait = (reason:string) => ({kind:'wait', reason} as const)

// Only a navigation target. Never invoke combat, pay for a step, or settle a second wake.
export function buildHomecomingSingleAction(s: GameState, report: OfflineSummary | null) {
  if (!report || s.pendingOfflineSummary !== report || s.grandTowerScale !== 600)
    return wait('这份记录不属于当前回访。')
  if (s.pendingDestinyChoices.length || s.reincarnationArtifacts?.pendingChoices.length || s.pendingCuratedPick ||
      s.pendingRelicRoll || s.realmCelebration || s.tribulation || s.tribulationResult || s.refiningTrial ||
      s.refiningResult || s.ascensionTrial || s.ascensionResult) return wait('先处理正在进行的选择或仪式。')
  const goal = grandCultivationGoal(s)
  if (goal.ready && goal.requiresAscension && canStartAscension(s))
    return { kind:'ascension', title:s.ascensionMirrorCleared ? '准备应劫' : '去照心镜', guide:'ascend-start' } as const
  if (goal.ready && !goal.requiresAscension)
    return {kind:'breakthrough', title:goal.minor ? '突破小境' : '查看破境条件', guide:'breakthrough'} as const
  const node = s.unlockedSystems.includes('meridian') && ALL_MERIDIANS.find(n => canUnlockMeridian(s,n))
  if (node) return {kind:'meridian', title:'可开'+node.name, cost:node.qiCost, guide:'meridian-'+node.id, id:node.id} as const
  const item = mainWeapon(s)
  if (item && s.ownedRelics.includes(item.species) && evaluateDisclosureNode(s,'gear_enhance_main').unlocked) {
    const reserve = realmForState(s).breakthroughReq.spiritStones ?? 0
    const view = readInvestment(s)
    const step = view?.choices.find(c => c.ok && c.attained === c.to && c.cost <= s.spiritStones-reserve && c.combat)
    if (view && step?.ok && step.combat && step.combat.targetDpsGain > 0)
      return {kind:'investment', title:'比较主兵淬锋', guide:'read-weapon-quote', id:item.id,
        floor:view.floor, to:step.to, cost:step.cost, reserve, gain:step.combat.targetDpsGain} as const
  }
  const gap = goal.gates.find(g => g.current < g.required)
  return wait(gap ? '还差'+Math.ceil(gap.required-gap.current)+(gap.unit ?? '')+gap.label+'，先回山中。' :
    '这次所得已入账，眼下还没有能确认可做的一步。')
}
