import type { WorldBossId } from '../../data/playerLoopContract'
import type { GameState } from '../../types/game'
import { previewWarmOrder, type WarmLimits } from '../alchemyEngine'
import { planCaveRestoration, restoreCaveBlueprint } from '../caveBlueprint'
import { footprintAt } from '../caveFootprint'
import { rememberCaveGeneration } from '../questEngine'
import { planWorldBossBatch } from '../worldBossMetaEngine'

export type DelegationRequest =
  | {kind:'boss'; bossId: WorldBossId; count?:number|'all'}
  | {kind:'cave'; reserve:number; useProof?:boolean}
  | ({kind:'warm'} & WarmLimits)

type Session = GameState & { saveEpoch:number; saveStatus:string }

function plan(s: Session, r: DelegationRequest, now: number) {
  if (s.grandTowerScale !== 600 || s.saveStatus !== 'ready' || !r || !Number.isSafeInteger(now) ||
      now < s.lastSavedAt || s.tribulation || s.ascensionTrial || s.refiningTrial) return null
  const serial = (s.delegationReceipt?.serial ?? 0)+1
  if (!Number.isSafeInteger(serial)) return null
  const scope = {seed:s.idleClock?.seed, epoch:s.saveEpoch, life:s.reincarnationCount, ascension:s.ascensionCount, serial}
  switch (r.kind) {
    case 'warm': {
      const data = previewWarmOrder(s,r)
      if (!data) return null
      const request = {kind:r.kind,batches:r.batches,offline:r.offline,reserve:r.reserve,target:r.target}
      const alchemy = {...s.alchemy, autoCraft:true, entrusted:true, orderOnly:true as const, reserve:r.reserve,
        order:data.order, stopped:undefined}
      return {quote:{scope,request,...data},patch:{alchemy}}
    }
    case 'cave': {
      if (!s.caveBlueprint || !Number.isSafeInteger(r.reserve) || r.reserve < 0 ||
          (r.useProof !== undefined && typeof r.useProof !== 'boolean')) return null
      const {cost,conflicts,missing,placements} = planCaveRestoration(s)
      if (!placements.length || placements.length !== missing || cost > s.spiritStones-r.reserve ||
          placements.some(p => (p.carriedWonder && !r.useProof) || footprintAt(p.buildingId,p)
            .some(({row,col}) => !!s.caveGrid[row]?.[col]?.farm))) return null
      const restoration = restoreCaveBlueprint(s,now)
      if (!restoration || restoration.restored !== missing || restoration.cost !== cost) return null
      const {caveGrid,spiritStones,daoEvidence} = restoration
      const layout = s.caveGrid.map(row => row.map(c => [c.buildingId,c.farm?.herbId,c.farm?.keptSec !== undefined]))
      const request = {kind:r.kind, reserve:r.reserve, useProof:!!r.useProof}
      return {quote:{scope,request,blueprint:JSON.stringify(s.caveBlueprint),layout,conflicts,placements,cost},
        patch:{caveGrid, spiritStones, ...(daoEvidence && {daoEvidence}), mainQuest:rememberCaveGeneration(s,caveGrid)}}
    }
    case 'boss': {
      const data = planWorldBossBatch(s,r.bossId,r.count,now)
      if (!data) return null
      const request = {kind:r.kind,bossId:r.bossId,count:r.count ?? 1}
      return {quote:{scope,request,...data.quote},patch:data.patch}
    }
    default: return null
  }
}

export function previewDelegation(s: Session, request: DelegationRequest, now: number) {
  return plan(s,request,now)?.quote ?? null
}
export type DelegationQuote = NonNullable<ReturnType<typeof previewDelegation>>

export function confirmDelegationPatch(s: Session, quote: DelegationQuote, now: number) {
  if (!quote?.scope || s.saveStatus !== 'ready' || s.saveEpoch !== quote.scope.epoch ||
      s.reincarnationCount !== quote.scope.life || s.ascensionCount !== quote.scope.ascension ||
      s.idleClock?.seed !== quote.scope.seed) return null
  const intent = JSON.stringify(quote)
  if (intent.length > 16384) return null
  const serial = quote.scope.serial
  if (serial === s.delegationReceipt?.serial) return intent === s.delegationReceipt.intent ? 'already' : null
  const fresh = plan(s,quote.request,now)
  if (!fresh || JSON.stringify(fresh.quote) !== intent) return null
  return {...fresh.patch, delegationReceipt:{serial,intent}} satisfies Partial<GameState>
}
