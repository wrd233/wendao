// Scene-only ranked encounter for both public Store entry points. Nothing
// accepts a victory flag or stats from a caller. The Store supplies its existing
// durable writer; previews/abandonment do not consume or manufacture rights.
import {ARENA_MASTER_MAP,type ArenaPactId,type MasterId} from '../../data/arena';
import type {GameState} from '../../types/game';
import type {CuratedPick} from '../../types/market';
import type {useWorldStore} from '../../store/worldStore';
import {activeArenaPacts,applyArenaPacts,duelPlayerStats} from '../arenaRules';
import {encounterReceipt,previewArenaEncounter,settleArenaEncounter} from '../battleRewards/encounter23';
import {DuelEngine,type DuelOptions} from '../combat/DuelEngine';
import {isBattleActive} from '../combat/battleActivity';
import {validLifetime23} from '../natalCraft/lifetime/validate';
import {karmaBattleProfile} from '../karmaEngine';
import {fallingStarClue,recordDaoActivity,verifyWeaponClue} from '../daoLadderEngine';
import {readArenaMaterial27,tradeFromVictory27} from './arenaRoutes';

type Session=ReturnType<typeof useWorldStore.getState>;
export type ArenaStage27=Pick<DuelOptions,'onHud'|'onParry'|'render'|'screenShakeEnabled'|'onEnd'|'manualOnly'>;
type Exchange=NonNullable<ReturnType<typeof tradeFromVictory27>>['receipt'];
type Result = {state:'battling'|'closed'|'defeat'|'session-changed'} |
  {state:'cannot-save';reason:'reward-overflow'|'invalid-original-book'|'storage-or-session'} |
  {state:'credited';receipt:ReturnType<typeof encounterReceipt> & {exchange:Exchange|null}};
let open:(()=>void)|null=null;
const witnesses=new WeakMap<CuratedPick,{epoch:number;master:MasterId}>();
export function choiceMaster27(head:CuratedPick,epoch:number) {
  const w=witnesses.get(head); return w?.epoch===epoch?w.master:null;
}
export function arenaPatchFits27(s:GameState,p:Partial<GameState>) {
  return !p.relicLifetime || validLifetime23({...s,...p});
}

// A scene unmount calls the engine's stop() directly; a queued frame or a
// headless test must not revive that right. Native start() calls stop() itself
// when attaching its Canvas, which is not an abandonment.
class RankedDuel27 extends DuelEngine {
  private attaching=false;
  constructor(args:ConstructorParameters<typeof DuelEngine>,private readonly abandon:()=>void){super(...args);}
  override start(canvas:HTMLCanvasElement){
    this.attaching=true;
    try {super.start(canvas);} finally {this.attaching=false;}
  }
  override stop(){
    super.stop();
    if(!this.attaching)this.abandon();
  }
}

export function openRanked27(current:()=>Session,id:MasterId,host:ArenaStage27,
  pacts:readonly ArenaPactId[]=[], material?:string) {
  const initial = current(), epoch = initial.saveEpoch;
  if (initial.saveStatus !== 'ready' || initial.tribulation || initial.ascensionTrial ||
    initial.refiningTrial || initial.pendingDestinyChoices.length || isBattleActive() || !previewArenaEncounter(initial,id,pacts)) return null;
  const signed = activeArenaPacts(initial,id,pacts);
  const trade = material ? readArenaMaterial27(initial,id) : null;
  if (material !== undefined && (!trade?.ready || trade.material!==material ||
    trade.pacts.length!==signed.length || !trade.pacts.every(p=>signed.includes(p)))) return null;
  const {stats,duelMods} = applyArenaPacts(id,duelPlayerStats(initial),signed);
  // Starting a new encounter invalidates a previous headless handle too.
  open?.();
  let result:Result={state:'battling'};
  const sameLife = () => {const s=current();return epoch===s.saveEpoch && s.reincarnationCount===initial.reincarnationCount && s.ascensionCount===initial.ascensionCount;};
  const valid = () => sameLife() && result.state==='battling' && open===close;
  const duel = new RankedDuel27([ARENA_MASTER_MAP[id],stats,{
    ...duelMods,manualOnly:host.manualOnly,karma:karmaBattleProfile(initial),onHud:host.onHud,onParry:host.onParry,render:host.render,screenShakeEnabled:host.screenShakeEnabled,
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
        const exchange=step ? tradeFromVictory27(before,id,signed,trade,step.patch) : null;
        const fits=!!step && arenaPatchFits27(before,step.patch);
        const ok=!!step && fits && before.chronicleAction(s=>{
          if(s!==before || current().saveEpoch!==epoch || current().saveStatus!=='ready')return null;
          let after={...s,...step.patch,...exchange?.patch};
          if(signed.length){
            after={...after,...recordDaoActivity(after,'gear_soul',[{source:'arena'}])};
            after={...after,...verifyWeaponClue(after,'arena')};
          }
          const streak=(s.daoEvidence.arenaWinStreak??0)+1;
          if(streak>=2)after={...after,...fallingStarClue(after,'arena')};
          return {...step.patch,...exchange?.patch,daoClues:after.daoClues,daoPity:after.daoPity,relicEssence:after.relicEssence,
            ownedStarCores:after.ownedStarCores,daoEvidence:{...after.daoEvidence,arenaWinStreak:streak}};
        });
        result=ok && step ? {state:'credited',receipt:{...encounterReceipt(before,current(),step.detail),exchange:exchange?.receipt??null}} :
          {state:'cannot-save',reason:!step?'reward-overflow':!fits?'invalid-original-book':'storage-or-session'};
        const head = current().pendingCuratedPick;
        if (ok && step?.detail.extra==='distinct-choice' && head) witnesses.set(head,{epoch,master:id});
      }
      host.onEnd?.(outcome,proof);
    }
  }],()=>{if(valid()){open=null;result={state:'closed'};}});
  function close(){if(open===close)open=null;result={state:'closed'};duel.stop();}
  open=close;
  function read():Result{return sameLife()?result:{state:'session-changed'};}
  return {duel,read,close};
}
