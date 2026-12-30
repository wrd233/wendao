/** Scene-only integration. The global guide, tower ticket, original book and smith remain authoritative. */
import { createJourneyCompass26, type Pursuit26 } from '../../engine/journey26/compass';
import type { GuideQuery } from '../../engine/journeyGuidance/guide';
import { readRelicSources27 } from '../../engine/hunt27/catalog';
import { readArenaRoutes27 } from '../../engine/hunt27/arenaRoutes';
import { huntBudgets27, huntEncounter27, forgeCost27, observeEncounter27, type ForgeChoice27 } from '../../engine/hunt27/encounters';
import { isStock, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import { currentStep } from '../../engine/questEngine';
import { previewFixedReward } from '../../engine/chapterRewards';
import { towerAutoRates } from '../../engine/towerAutoEngine';
import { readMaterialRoutes25 } from '../../engine/battleRewards/sources25';
import { createOriginalApi23 } from '../natalCraft';
import { hasIssuedTower23 } from '../towerActions';
import { isBattleActive } from '../../engine/combat/battleActivity';
import type { TowerPlan, InkResult } from '../../engine/towerFusion';
import { createHuntTracker27, huntBusy27, type HuntHost27, type HuntVisit27, type HuntIntent27, type HuntWin27 } from './track';

type Pace27='direct'|'patient'|'natural';
type NativeCraft = Pick<ReturnType<typeof createOriginalApi23>, 'previewOriginalAction23'|'commitOriginalAction23'>;
const field: ForgeChoice27 = {method:'field',keep:'all'};
const no = (reason:string)=>({ok:false,reason} as const);
const off = (reason:string)=>({primary:null,reason});
const alternatives = ['old-choice','arena-fixed','synthesis','clone-fragments','shard-exchange','bazaar-stock','clone-auction','arena-linked','market-draw'];

/** No argument represents a prize. The optional native craft dependency is for testing with a *real*
 * isolated Store and original tickets; do not mix issuers or worlds. No recipe outcome comes out of preview. */
export function createHuntJourney27(get:()=>HuntHost27, visit:HuntVisit27,
  craft:NativeCraft=createOriginalApi23(get,()=>isBattleActive()||hasIssuedTower23(get()))) {
  const track=createHuntTracker27(get,visit), main=createJourneyCompass26(get);
  let pace:Pace27='direct';
  let ended=false, onMain=false, used:HuntWin27|null=null, serial=0;
  let observation:{owner:HuntWin27; outcome:NonNullable<ReturnType<typeof observeEncounter27>>}|null=null;
  function invalidate() { observation=null; used=null; serial++; }
  function select(species:string|null,intent:HuntIntent27='first') {
    if(ended||visit.signal.aborted)return false;
    invalidate(); main.clear(); onMain=false;
    if (intent==='encounter' && (!species || !huntEncounter27(species))) {track.clear();return false;}
    return track.track(species,intent);
  }
  function backToMain(request:Pursuit26={kind:'journey',request:{pace:'mixed'}}) {
    invalidate(); track.clear(); onMain=!ended&&!visit.signal.aborted;
    if (onMain) main.track(request);
  }
  function clear() { invalidate(); track.clear(); main.clear(); onMain=false; }
  function close() { ended=true; clear(); track.close(); }
  function status() {
    const win=track.lastWin();
    return win && win.intent==='encounter' && observation?.owner===win ? observation : null;
  }
  function begin(plan:TowerPlan) {
    if(ended||onMain||pace==='natural'||visit.signal.aborted)return null;
    const native=track.begin(plan); if (!native) return null;
    invalidate();
    return {...native, settle(result:InkResult) {
      const selected=track.selection();
      const candidate=selected?.intent==='encounter'?observeEncounter27(selected.species,native.setup,result):null;
      const approved=native.settle(result), win=track.lastWin();
      if (approved&&win?.intent==='encounter') {
        if(candidate)observation={owner:win,outcome:candidate};
      }
      return approved;
    }};
  }
  function supply(species:string,nowMs?:number) {
    const catalog=readRelicSources27(get(),species,{nowMs});
    const rows=catalog?.sources??[];
    return alternatives.flatMap(key=>rows.filter(row=>row.channel===key&&(
      row.state==='available'||row.state==='opportunity'&&row.probability!==null&&row.probability>0)));
  }
  function details(nowMs?:number) {
    const g=track.selection(); if(!g||onMain||visit.signal.aborted)return null;
    const s=get(),e=huntEncounter27(g.species),material=isStock(g.species)?ore[g.species]:null;
    const routes=material?readMaterialRoutes25(s,material):null;
    const o=status();
    return {species:g.species,intent:g.intent,encounter:e,combat:o?structuredClone(o.outcome):null,
      // Alternative details never silently queue a second goal or spend idle/patrol income.
      deliberate:material?readArenaRoutes27(s,material):[],slow:routes?.patrol??[],
      natural:{changesMainline:false as const,sweep:routes?.sweep??null,
        crop:routes?.crop??null,noGuaranteedCompletionTime:true as const},
      supply:supply(g.species,nowMs),resources:huntBudgets27(s,g.species),rawSources:routes};
  }
  function prepareResources(live:HuntHost27,quote:NonNullable<ReturnType<typeof forgeCost27>>) {
    if(quote.reason!=='materials')return null;
    if(quote.gap.units){
      const routes=readMaterialRoutes25(live,quote.material);
      // If a natural patrol is already assigned, don't replace it or demand a duel.
      const patrol=routes?.patrol.find(x=>x.active)??routes?.patrol[0];
      const arena=readArenaRoutes27(live,quote.material).find(x=>x.ready);
      if(arena&&(!patrol||!patrol.active&&pace==='direct'))return {kind:'inspect-arena' as const,
        masterId:arena.masterId,material:quote.material,conditionalCost:arena.stones,pacts:arena.pacts};
      if(patrol)return {kind:patrol.active?'allow-patrol' as const:'choose-patrol' as const,floor:patrol.floor,
        material:quote.material,remainingSeconds:patrol.remaining,unitsMissing:quote.gap.units};
      const letter=routes?.letters[0];
      if(letter)return {kind:'inspect-letter' as const,serial:letter.serial,decision:letter.decision,
        material:quote.material,quotedStoneDelta:letter.stoneDelta,unitsMissing:quote.gap.units};
      if(routes?.crop.alreadyGrowing)return {kind:'inspect-growing-crop' as const,material:quote.material,unitsMissing:quote.gap.units};
    }
    if(quote.gap.stones){
      const step=currentStep(live),p=step&&previewFixedReward(live,step.id);
      const amount=p&&p.ok&&p.entries.find(x=>x.resource==='stones'&&x.receivable>0)?.receivable;
      if(step&&amount)return {kind:'inspect-earned-stones' as const,quest:step.id,amount,missing:quote.gap.stones};
      if(towerAutoRates(live).stones>0)return {kind:'allow-existing-income' as const,missing:quote.gap.stones};
    }
    return null;
  }
  function read(q:GuideQuery={source:'home'},nowMs?:number) {
    if (ended||visit.signal.aborted)return off('closed');
    if(onMain)return main.read(q);
    const live=get(),goal=track.selection();
    if(!goal)return off('no-goal');
    if(pace==='natural')return off('natural');
    if(track.isPaused())return off('paused');
    if(huntBusy27(live)||q.host?.busy||q.opening?.dismissed||q.opening?.exploring||
       q.opening?.pendingConfirmation||(q.tracking??live.tracking)==='off')return off('quiet');
    const r=track.read();
    if(r.reason==='in-bout')return r;
    const o=status();
    if (o?.outcome.achieved&&o.owner!==used) {
      const quote=forgeCost27(live,goal.species,field);
      if(quote&&!quote.reason)return {primary:{kind:'preview-forge' as const,species:goal.species,cost:quote.cost},reason:null};
      const prep=quote&&prepareResources(live,quote);
      if(prep)return {primary:prep,reason:null};
      if(quote)return off(quote.reason??'unavailable');
      const alternate=supply(goal.species,nowMs)[0];
      return alternate?{primary:{kind:'inspect-source' as const,route:alternate},reason:null}:off('no-existing-stock');
    }
    if(o?.owner===used)return off('finished');
    if(o&&!o.outcome.achieved)return {primary:{kind:'review-finished-fight' as const,floor:o.owner.floor,
      rule:o.outcome.rule},reason:'ordinary-win-optional-missed'};
    if(goal.intent==='encounter' && r.primary) {
      // Prepare before going out, if desired; elsewhere the honest battle is still available
      // through begin(). Errands in another battle must never revive a previous victory.
      const terms=forgeCost27(live,goal.species,field);
      const next=terms&&prepareResources(live,terms);
      if(next)return {primary:next,reason:'prepare-before-journey'};
    }
    if(pace==='patient' && goal.intent==='first' && r.primary) {
      const supplied=supply(goal.species,nowMs).find(x=>x.state==='available');
      if(supplied)return {primary:{kind:'inspect-source' as const,route:supplied},reason:'optional-steady-route'};
    }
    if(r.primary||r.reason==='held')return r;
    if(goal.intent==='first'&&['unproven','paid','not-source','closed'].includes(r.reason??'')) {
      const alternative=supply(goal.species,nowMs)[0];
      if(alternative)return {primary:{kind:'inspect-source' as const,route:alternative},reason:r.reason};
    }
    return r;
  }
  function previewForge(choice:ForgeChoice27=field) {
    const observation=status(), win=observation?.owner;
    if(!win)return no('need-fresh-encounter');
    if(!observation.outcome.achieved)return no('encounter-condition-not-met');
    if(win===used)return no('opportunity-spent');
    const s=get(), quote=forgeCost27(s,win.species,choice);
    if(!quote)return no('no-valid-recipe'); if(quote.reason)return no(quote.reason);
    const action={kind:'smith' as const,species:win.species,method:choice.method,keep:choice.keep,
      ...(choice.target!==undefined?{target:choice.target}:{})};
    const q=craft.previewOriginalAction23({type:'growth',action});
    if(!q.ok)return no(q.reason);
    const {wallet}=q.preview;
    if(!('reveal' in q.preview) || q.preview.reveal!=='on-commit'||wallet.stones!==-quote.cost.stones ||
       wallet.herbs.length!==1 || wallet.herbs[0][0]!==quote.material || wallet.herbs[0][1]!==-quote.cost.units)
      return no('native-quote-changed');
    const stamp=++serial, realm=s.realmIndex, rev=s.relicLifetime?.rev, slots=JSON.stringify(s.equippedBySlot);
    let pending=false;
    return {ok:true as const,cost:quote.cost,breakthroughBudget:quote.breakthroughBudget,
      confirm(deliberate:boolean) {
        if(deliberate!==true)return no('confirmation-required');
        if(pending || stamp!==serial || status()?.owner!==win || used===win)return no('stale-opportunity');
        const live=get();
        if(live.realmIndex!==realm || live.relicLifetime?.rev!==rev || JSON.stringify(live.equippedBySlot)!==slots ||
           live.spiritStones!==s.spiritStones || live.herbs[quote.material]!==s.herbs[quote.material])
          return no('price-or-owner-changed');
        pending=true;
        try {
          const outcome=craft.commitOriginalAction23(q.ticket,{deliberate:true});
          if(outcome.ok){used=win; serial++;}
          return outcome;
        } finally {pending=false;}
      }};
  }
  function choosePace(next:Pace27) {
    if(!['direct','patient','natural'].includes(next)||ended||visit.signal.aborted)return false;
    if(next!==pace){ invalidate(); if(next==='natural'){track.pause();} else if(pace==='natural')track.resume(); pace=next; }
    return true;
  }
  return {track:select,choosePace,read,details,begin,previewForge,backToMain,clear,close,
    lastWin:track.lastWin,selection:track.selection,
    pause(){invalidate();track.pause();if(onMain){main.clear();onMain=false;}},
    resume:track.resume};
}
