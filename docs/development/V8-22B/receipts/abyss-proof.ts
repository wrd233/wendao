// Test tool only. The caller supplies an isolated in-memory save session, fixed clock and RNG.
import { ABYSS_START } from '../../../../src/data/abyss';
import { HERB_MAP } from '../../../../src/data/herbs';
import { REALMS } from '../../../../src/data/realms';
import { inspectSettlement } from '../../../../src/engine/natalCraft/receipts';
import { createInitialState } from '../../../../src/engine/saveEngine';
import { runInkDuel } from '../../../../src/engine/towerInk';
import { useWorldStore as store } from '../../../../src/store/worldStore';
import { seededRandom } from '../../../../src/utils/random';

type Gate = 'as-saved'|'disable-fallback';
const floor = ABYSS_START, reed = HERB_MAP.heaven_reed;
const check = (pass:unknown, message:string) => { if(!pass) throw Error(message); };

export function proveAbyssHerb(resetSyntheticSession:()=>void) {
  const time=1_790_000_000_000, state=createInitialState(time,seededRandom(17)), realmIndex=REALMS.length-1;
  const plan={form:'sword',stance:'A',auto:true} as const;
  function fight(life:number,gate:Gate) {
    resetSyntheticSession();
    store.setState({...state,realmIndex,unlockedSystems:[...REALMS[realmIndex].unlocksSystems],
      ascensionCount:1,reincarnationCount:life,bestTowerWave:floor-1,towerPeakWave:floor-1,
      abyssBestWave:0,qi:900_000,spirit:900_000,saveEpoch:12,saveStatus:'ready'});
    const st=store.getState(), setup=st.beginInk(plan,floor);
    if (!setup) throw Error('missing original tower ticket');
    // Causal control: change only this one synthetic bit AFTER issue fixes dropRate, equipment and the fight.
    // Pre-setting the codex before issue would also alter its stat bonus and ticket fingerprint.
    if(gate==='disable-fallback') store.setState({discoveredCodex:[...st.discoveredCodex,reed.codexId]});
    check(st.launchInk(setup),'original launch failed');
    const before=store.getState(), duel=runInkDuel(setup);
    check(duel.won && before.settleInk(setup,duel),'original settlement failed');
    const after=store.getState(), witness={kind:'tower',floor,won:duel.won} as const;
    const receipt=inspectSettlement(before,after,witness), unwitnessed=inspectSettlement(before,after);
    const stockBefore=before.herbs[reed.id]??0, stockAfter=after.herbs[reed.id]??0;
    const lines=receipt.items.filter(row=>row.kind==='herb' && row.id===reed.id);
    const plainLine=unwitnessed.items.find(row=>row.kind==='herb' && row.id===reed.id);
    check(receipt.phase==='checked' && !receipt.issues.length,'receipt rejected a real native clear');
    check(lines.length===(stockAfter>stockBefore?1:0),'item line missing or duplicated');
    check(plainLine?.basis===(lines.length?'unknown':undefined) && !unwitnessed.detail.abyssHerb,'unwitnessed source claim');
    const corrupt=inspectSettlement(before,{...after,herbs:{...after.herbs,[reed.id]:stockBefore}},witness);
    return {setup,duel,result:{gate,firstAbyss:before.abyssBestWave<floor,
      codexAtSettlementStart:before.discoveredCodex.includes(reed.codexId),
      stockBefore,stockAfter,net:stockAfter-stockBefore,basis:lines[0]?.basis??null,
      detail:receipt.detail.abyssHerb??null,unwitnessedBasis:plainLine?.basis??null,
      removalDetected:corrupt.issues.includes('first-abyss-herb-minimum-not-met')}};
  }
  const pairs=[0,13,89].map((life,index)=>{
    const first=fight(life,'as-saved'), control=fight(life,'disable-fallback');
    const sameSetup=JSON.stringify(first.setup)===JSON.stringify(control.setup);
    const sameDuel=JSON.stringify(first.duel)===JSON.stringify(control.duel);
    const expectedUnseen=[1,1,2][index], expectedCause=index===2?'forage':'fallback-or-forage';
    check(sameSetup && sameDuel,'counterfactual changed the issued fight');
    check(first.result.net===expectedUnseen && control.result.net===index,'unexpected native outcome');
    check(first.result.detail?.minimum===1 && first.result.detail?.credited===expectedUnseen &&
      first.result.detail?.cause===expectedCause && first.result.basis===(index===2?'random':'net-only'),
      'source or lower bound overstated for an unseen first-Abyss herb');
    check(!control.result.detail && control.result.basis===(index?'random':null),'already discovered got a fictitious guarantee');
    check(first.result.removalDetected && !control.result.removalDetected,'credit below the guaranteed minimum was not rejected only in eligible cases');
    return {reincarnationCount:life,floor,setupFingerprint:first.setup.fingerprint,sameSetup,sameDuel,won:first.duel.won,ticks:first.duel.ticks,
      discoveryAbsent:first.result,discoveryAlreadyPresent:control.result};
  });
  return {ok:true,synthetic:true,scope:'isolated 100 → 101; initial-state +17, success checked by native begin/launch/duel/settle',
    method:'Freeze the original ticket, then toggle only discovery in control before launch. No synthetic loot or replayed reward calculation.',
    pairs};
}
