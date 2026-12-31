// Test helpers exercise the real hand-fired recipe and the same two-step authorization as the Store.
import { PILL_MAP } from '../../data/pills'
import type { GameState } from '../../types/game'
import { evaluateGameCave } from '../caveGrid'
import { finishKiln, startAlchemyBatch, resolveAlchemyBatch } from '../alchemyEngine'
import { confirmDelegationPatch, previewDelegation, type DelegationRequest } from './delegation'

export function withHandProof(s:GameState):GameState {
  const cave = evaluateGameCave(s)
  const hand = startAlchemyBatch(PILL_MAP.qi_gathering_pill,'gentle',{green_spirit_grass:2},0,cave)!
  const result = resolveAlchemyBatch(hand.batch,()=>.99)
  return {...s,alchemy:finishKiln(s.alchemy,hand.batch,result)}
}

export function authorize(s:GameState,r:DelegationRequest):GameState {
  const session = {...s,saveStatus:'ready',saveEpoch:0}
  const quote = previewDelegation(session,r,s.lastSavedAt)
  if (!quote) throw Error('未能报价')
  const patch = confirmDelegationPatch(session,quote,s.lastSavedAt)
  if (!patch || patch === 'already') throw Error('未能授权')
  return {...s,...patch}
}
