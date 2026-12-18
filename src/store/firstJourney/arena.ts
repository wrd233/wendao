// Lazy receipt-capable arena host. It cannot provide a result, seed, policy, custom stats
// or award callback. The old ArenaPanel continues to start its old fullReward duel.
import { ARENA_MASTER_MAP, type ArenaPactId, type MasterId } from '../../data/arena';
import { activeArenaPacts, applyArenaPacts, duelPlayerStats } from '../../engine/arenaRules';
import { previewArenaEncounter, settleArenaEncounter, encounterReceipt } from '../../engine/battleRewards/encounter23';
import { awardOrigin23, grantWithOrigin } from '../../engine/battleRewards/origin23';
import { resolveCuratedPick } from '../../engine/curatedPickEngine';
import { readLootReceipt } from '../../engine/lootReceipt';
import type { CuratedPick } from '../../types/market';
import { DuelEngine, type DuelOptions } from '../../engine/combat/DuelEngine';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { karmaBattleProfile } from '../../engine/karmaEngine';
import { fallingStarClue, recordDaoActivity, verifyWeaponClue } from '../../engine/daoLadderEngine';
import { useWorldStore } from '../worldStore';

type Host = { receipts: true } & Pick<DuelOptions,'onHud'|'onParry'|'screenShakeEnabled'|'render'|'onEnd'>;
type Result = {state:'battling'|'closed'|'defeat'|'session-changed'|'cannot-save'} |
  {state:'credited';receipt:ReturnType<typeof encounterReceipt>};
const current = useWorldStore.getState;
let open: (() => void) | null = null;
// A witness identifies origin only. Actual ownership of a choice is always the saved queue.
// An old anonymous head still settles normally; matching option text cannot recreate provenance.
let witnessed: {epoch:number; master:MasterId; head:CuratedPick} | null = null;

export type ArenaChoiceTicket = Readonly<{epoch:number; optionIds:readonly string[]}>;
const heads = new WeakMap<ArenaChoiceTicket, CuratedPick>();
/** Retain this exact view with the rendered buttons. A repeated id is not a box identity. */
export function readArenaChoice():ArenaChoiceTicket|null {
  const s=current(), head=s.pendingCuratedPick;
  if (!head) return null;
  const ticket=Object.freeze({epoch:s.saveEpoch,optionIds:Object.freeze(head.optionIds.slice())});
  heads.set(ticket,head);
  return ticket;
}
export function claimArenaChoice(ticket:ArenaChoiceTicket,optionId: string) {
  const before=current(), head=before.pendingCuratedPick;
  if (!head || heads.get(ticket)!==head || ticket.epoch!==before.saveEpoch)
    return {ok:false as const,reason:'stale-choice' as const};
  if (!head.optionIds.includes(optionId)) return {ok:false as const,reason:'not-offered' as const};
  const w = witnessed;
  const origin = w && before.saveEpoch===w.epoch && before.pendingCuratedPick===w.head ?
    awardOrigin23(before,'arena',w.master,'full:choice') : null;
  const paid = before.chronicleAction(s=>s!==before ? null : resolveCuratedPick(s,optionId,Math.random,
    origin ? (world,item)=>grantWithOrigin(world,item,origin) : undefined));
  if (!paid) return {ok:false as const,reason:'cannot-commit' as const};
  witnessed=null;
  return {ok:true as const,origin,receipt:readLootReceipt(before,current(),{kind:'curated',optionId})};
}
export function readArenaEntry(id: MasterId,pacts: readonly ArenaPactId[] = []) {
  return previewArenaEncounter(current(),id,pacts);
}

export function startArenaEncounter(id: MasterId, host: Host, pacts: readonly ArenaPactId[] = []) {
  const initial = current(), epoch = initial.saveEpoch;
  if (host.receipts !== true || initial.saveStatus !== 'ready' || initial.tribulation || initial.ascensionTrial ||
    initial.refiningTrial || initial.pendingDestinyChoices.length || isBattleActive() || !previewArenaEncounter(initial,id,pacts)) return null;
  const signed = activeArenaPacts(initial,id,pacts);
  const {stats,duelMods} = applyArenaPacts(id,duelPlayerStats(initial),signed);
  // Starting a new encounter invalidates a previous headless handle too.
  open?.();
  let result:Result={state:'battling'};
  const valid = () => initial.saveEpoch===current().saveEpoch && result.state==='battling' && open===close;
  const duel = new DuelEngine(ARENA_MASTER_MAP[id],stats,{
    ...duelMods,karma:karmaBattleProfile(initial),onHud:host.onHud,onParry:host.onParry,render:host.render,screenShakeEnabled:host.screenShakeEnabled,
    onStart:()=>valid()?current().consumeBattlePills():undefined,
    onDaoMoment:m=>{if(valid())current().recordDaoCombat(m);},
    onLawWitness:i=>{if(valid())current().attestLaw(i);},
    onDaoForm:(f,c)=>valid()?current().recordWeaponForm(f,c):undefined,
    onTechniqueMastery:x=>{if(valid())current().gainTechniqueMastery(x);},
    onEnd:(outcome,proof)=>{
      if (!valid() || duel.getHud().result !== outcome) return;
      const before = current();
      // Callback closure is single-use. No public settlement function on the Store.
      open=null;
      if(outcome!=='victory'){
        result = {state:'defeat'};
        if(before.daoEvidence.arenaWinStreak)before.chronicleAction(s=>({daoEvidence:{...s.daoEvidence,arenaWinStreak:0}}));
      } else {
        const step=settleArenaEncounter(before,id,signed);
        const ok=!!step && before.chronicleAction(s=>{
          if(s!==before || current().saveEpoch!==epoch || current().saveStatus!=='ready')return null;
          let after={...s,...step.patch};
          if(signed.length){
            after={...after,...recordDaoActivity(after,'gear_soul',[{source:'arena'}])};
            after={...after,...verifyWeaponClue(after,'arena')};
          }
          const streak=(s.daoEvidence.arenaWinStreak??0)+1;
          if(streak>=2)after={...after,...fallingStarClue(after,'arena')};
          return {...step.patch,daoClues:after.daoClues,daoPity:after.daoPity,relicEssence:after.relicEssence,
            ownedStarCores:after.ownedStarCores,daoEvidence:{...after.daoEvidence,arenaWinStreak:streak}};
        });
        result=ok && step ? {state:'credited',receipt:encounterReceipt(before,current(),step.detail)} : {state:'cannot-save'};
        const head = current().pendingCuratedPick;
        if (ok && step?.detail.extra==='distinct-choice' && head) witnessed={epoch,master:id,head};
      }
      host.onEnd?.(outcome,proof);
    }
  });
  function close(){if(open===close)open=null;result={state:'closed'};duel.stop();}
  open=close;
  function read():Result{return current().saveEpoch===epoch?result:{state:'session-changed'};}
  return {duel,read,close};
}
