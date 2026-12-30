// Load on demand when a scene is mounted. No timers, DOM, IO, autoplay or implicit reward.
import { DAO_IDS } from '../../data/daoLadder';
import { SINGULARITIES } from '../../data/singularities';
import { SYSTEM_LABELS } from '../../data/systems';
import type { startArenaEncounter } from '../../store/firstJourney/arena';
import { ARENA_MASTER_MAP, type MasterId } from '../../data/arena';
import type { GameState, SingularityId, SystemId } from '../../types/game';
import { daoTierStatus } from '../daoLadderEngine';
import { readLifetime, body23 } from '../natalCraft/lifetime/core';
import { canUnlockMeridian } from '../meridianEngine';
import { MERIDIAN_NODES } from '../../data/meridians';
import { readTowerSettlement } from '../lootReceipt';
import { previewArenaEncounter } from '../battleRewards/encounter23';
import { PILL_MAP } from '../../data/pills';
import { hasIngredients, isKnownRecipe } from '../alchemyEngine';
import { cultivationGoal } from '../attentionEngine';
import { evaluateGameCave } from '../caveGrid';
import { type createJourneyGuide } from './guide';
import { readJourneyTasks } from './taskRoutes';
import { teachingVisitKey } from './teaching';

type Live = GameState & {saveEpoch:number;nextLifeDoctrine?:string};
type Guide = ReturnType<typeof createJourneyGuide>;
type SystemLesson = Exclude<SystemId, 'forge' | 'annals'> | 'breath'|'breakthrough'|'contract';
export type LessonKey = SystemLesson | SingularityId;
type Handhold = 'manualMeditate'|'unlockMeridian'|'settleInk'|'chooseLoadoutAndReturn'|'attemptBreakthrough'|
 'placeCaveBuilding'|'craftPillNow'|'startArenaEncounter'|'commitOriginalAction23'|'buyBazaarSlot'|'displayCurio'|
 'unlockTalent'|'assignCloneJob'|'joinSchool'|'selectLifeDoctrine'|'recruitSectDisciple'|'beginRefinement'|'comprehendLaw'|'practiceDao';
const actions = {
  breath:'manualMeditate', meridian:'unlockMeridian', combat:'settleInk', gear:'chooseLoadoutAndReturn',
  breakthrough:'attemptBreakthrough', cave:'placeCaveBuilding', alchemy:'craftPillNow', arena:'startArenaEncounter',
  contract:'commitOriginalAction23', market:'buyBazaarSlot', codex:'displayCurio', talents:'unlockTalent',
  clones:'assignCloneJob', school:'joinSchool', prestige:'selectLifeDoctrine', sect:'recruitSectDisciple',
  refining:'beginRefinement', laws:'comprehendLaw',
} as const satisfies Record<SystemLesson,Handhold>;
type LessonInput = { verb:Handhold; entity?:string; floor?:number; won?:boolean };
type Surface = {system:SystemId; mounted:boolean; disabled?:boolean; entity?:string; localOwner?:boolean};
const isDao=(k:LessonKey):k is SingularityId=>Object.hasOwn(SINGULARITIES,k);
const systemOf=(k:LessonKey):SystemId=>isDao(k)?SINGULARITIES[k].system:k==='breath'||k==='breakthrough'?'meridian':k==='contract'?'gear':k;
export const lessonKeys24: readonly LessonKey[]=[...(Object.keys(SYSTEM_LABELS) as SystemId[]).filter((k): k is Exclude<SystemId, 'forge' | 'annals'> => k !== 'forge' && k !== 'annals'), 'breath','breakthrough','contract',...DAO_IDS];
const verbOf=(k:LessonKey):Handhold=>isDao(k)?'practiceDao':actions[k];
const grow=(a:readonly string[],b:readonly string[],id?:string)=>id!==undefined&&!a.includes(id)&&b.includes(id);
const gain=(a:Record<string,number>,b:Record<string,number>,id?:string)=>id!==undefined&&(b[id]??0)>(a[id]??0);
const sku=(n:GameState['bazaar']['slots'][number],i:number)=>i+':'+n.productId;
const point=(e?:string)=>{const m=/^(\d+),(\d+):([\w-]+)$/.exec(e??'');return m?{r:Number(m[1]),c:Number(m[2]),id:m[3]}:null};

function performed(k:LessonKey, a:Live,b:Live, x:LessonInput, before:ReturnType<Guide['read']>, after:ReturnType<Guide['read']>) {
  if(isDao(k)){
    const p=daoTierStatus(a,k), q=daoTierStatus(b,k);
    if(q.tier>p.tier)return true;
    return p.detail?.checklist.some((v,i)=>!v.met && v.action===x.entity &&
      (q.detail?.checklist[i]?.current??v.current)>v.current)??false;
  }
  switch(k){
    case 'breath':return a.mainQuest.meditate!==b.mainQuest.meditate && b.mainQuest.meditate==='complete';
    case 'meridian':return grow(a.unlockedMeridians,b.unlockedMeridians,x.entity);
    case 'combat':return x.floor!==undefined&&x.won!==undefined&&!!readTowerSettlement(a,b,{floor:x.floor,won:x.won});
    case 'gear':{const old=before.evidence.opening.comparison, now=after.evidence.opening.comparison;
      return !!now && now.id===x.entity&&now.comparison!=='seen'&&!!now.retriedTower&&!old?.retriedTower;}
    case 'breakthrough':return b.realmIndex>a.realmIndex||b.realmSubStage>a.realmSubStage||!a.tribulation&&!!b.tribulation;
    case 'cave':{const p=point(x.entity);return !!p && a.caveGrid[p.r]?.[p.c]?.buildingId!==p.id && b.caveGrid[p.r]?.[p.c]?.buildingId===p.id;}
    case 'alchemy':return !a.alchemy.batch&&!!b.alchemy.batch&&!b.alchemy.batch.autoWarm&&b.alchemy.batch.recipeId===x.entity;
    case 'arena':return false; // Async: only watchArena consumes the official handle.
    case 'contract':return !!x.entity && !readLifetime(a).contract && b.relicLifetime?.contract===x.entity &&
      !!b.relicLifetime.items.find(item=>item.id===x.entity&&item.bonded&&body23(item));
    case 'market':return a.bazaar.slots.some((r,i)=>sku(r,i)===x.entity&&!r.sold&&b.bazaar.slots[i]?.productId===r.productId&&b.bazaar.slots[i].sold);
    case 'codex':return grow(a.equippedCurios,b.equippedCurios,x.entity);
    case 'talents':return grow(a.unlockedTalents,b.unlockedTalents,x.entity)||gain(a.talentRanks,b.talentRanks,x.entity);
    case 'clones':return a.clones.slots.some((r,i)=>i.toString()===x.entity && r.job!==b.clones.slots[i]?.job);
    case 'school':return !!x.entity&&a.activeSchoolId!==x.entity&&b.activeSchoolId===x.entity;
    case 'prestige':return !!x.entity&&a.nextLifeDoctrine!==x.entity&&b.nextLifeDoctrine===x.entity;
    case 'sect':return b.sect.disciples.length>a.sect.disciples.length;
    case 'refining':return !a.refiningTrial&&!!b.refiningTrial&&b.refiningTrial.relicId===x.entity;
    case 'laws':return grow(a.learnedLaws,b.learnedLaws,x.entity);
  }
}
export type LessonHandle24 = Readonly<{id:LessonKey;serial:number;system:SystemId;entity:string|null;verb:Handhold}>;
export function createLessonSession24(get:()=>Live,guide:Guide) {
  const mastered=new Set<LessonKey>();
  let world=teachingVisitKey(get().saveEpoch,get()),serial=0, live:LessonHandle24|null=null, mounted=false;
  let routeStamp=guide.lessonVersion(), placement=0;
  let phase:'idle'|'loading'|'ready'|'confirmed'|'skipped'|'background'|'changed'|'native-owner'='idle';
  function cancel(p:typeof phase){serial++; live=null; mounted=false; phase=p}
  function sync(){const s=get(), key=teachingVisitKey(s.saveEpoch,s);
    if(world!==key){world=key;mastered.clear();cancel('changed')}
    const route=guide.lessonVersion();if(route!==routeStamp){routeStamp=route;if(live)cancel('changed')}
    return s}
  function state(){sync();return {phase,active:live,proofs:[...mastered]}}
  function request(k:LessonKey, entity?:string){
    const s=sync(), view=guide.read(), dao=isDao(k)?readJourneyTasks(s,{source:'chapter',target:{kind:'dao',id:k}}).primary:null;
    const sys=dao?.system??systemOf(k), row=view.teaching.systems.find(r=>r.system===sys)!;
    // Even a failed new navigation revokes the old click's authority.
    cancel('idle');
    const open=row.normalEntrance||sys==='gear'&&row.alternate==='combat:prepare'||k==='breath';
    if(!open)return {ok:false,reason:'unopened'} as const;
    if(view.teaching.localOwner||view.localRequirement)return {ok:false,reason:'local-owner'} as const;
    if(isDao(k)&&(!view.teaching.daos.find(r=>r.id===k)?.visible||dao?.reason==='dao-realm'))return {ok:false,reason:'unopened'} as const;
    let id=entity??dao?.requirement?.id??null;
    if(k==='meridian'){const node=MERIDIAN_NODES.find(n=>(!id||id===n.id)&&canUnlockMeridian(s,n));if(!node)return {ok:false,reason:'no-affordable-node'} as const;id=node.id}
    if(k==='alchemy'){id??=s.alchemy.selectedRecipeId; const recipe=PILL_MAP[id];
      if(s.alchemy.batch||!recipe||!isKnownRecipe(recipe,s.learnedRecipes)||!hasIngredients(recipe,s.herbs))return {ok:false,reason:'kiln-unavailable'} as const;}
    if(k==='arena'){id??='lu_qingsong';if(!Object.hasOwn(ARENA_IDS,id)||!previewArenaEncounter(s,ARENA_IDS[id]))return {ok:false,reason:'opponent-unavailable'} as const;}
    if(k==='contract'){const book=readLifetime(s), item=book.items.find(i=>(!id||i.id===id)&&body23(i)&&i.used>0);
      if(book.contract||s.realmIndex<2||!item)return {ok:false,reason:'no-eligible-original'} as const;id=item.id}
    if(k==='breakthrough'){const c=evaluateGameCave(s);if(!cultivationGoal(s,c.totalQiPerSec,c).ready)return {ok:false,reason:'breakthrough-not-ready'} as const;}
    live=Object.freeze({id:k,serial,system:sys,verb:verbOf(k),entity:id});phase='loading';
    return {ok:true,ticket:live} as const;
  }
  function mount(t:LessonHandle24, surface:Surface){sync();if(live!==t)return 'stale';
    if(surface.localOwner){cancel('native-owner');return 'local-owner'}
    const reason=!surface.mounted?'loading':surface.system!==t.system && !(t.id==='gear'&&surface.system==='combat')?'wrong-scene':
      surface.disabled?'disabled-control':t.entity!==null&&surface.entity!==t.entity?'wrong-entity':null;
    if(reason){if(mounted)placement++;mounted=false;phase='loading';return reason}
    mounted=true;phase='ready';return 'ready';
  }
  /** Call from the trusted actual input/settlement handler. Snapshots bracket one
   * synchronous Store command. Unrelated/async tick income cannot count as an input. */
  function observe(t:LessonHandle24, x:LessonInput, perform:()=>unknown) {
    const a=sync(), pre=guide.read(), pos=placement;
    const problem=live!==t?'stale':!mounted?'not-mounted':x.verb!==t.verb||t.entity!==null&&t.entity!==x.entity?'wrong-action':
      pre.teaching.localOwner?'local-owner':null;
    // The lesson is an observer, not a gate in front of a paid or deliberate player action.
    const result=perform(), b=sync();
    if(problem)return problem;
    if(t!==live||pos!==placement||!mounted)return 'stale';
    if(result===false||!performed(t.id,a,b,x,pre,guide.read()))return 'no-action-evidence';
    mastered.add(t.id);cancel('confirmed');return 'confirmed';
  }
  function watchArena(t:LessonHandle24,id:MasterId,encounter:NonNullable<ReturnType<typeof startArenaEncounter>>){
    const a=sync(), pos=placement, applicable=t===live&&t.id==='arena'&&t.entity===id&&mounted&&encounter.read().state==='battling';
    return ()=>{
      const b=sync();if(!applicable||t!==live||pos!==placement||!mounted||guide.read().teaching.localOwner)return 'stale';
      const result=encounter.read();
      if(result.state==='battling')return 'not-settled';
      if(result.state==='defeat'){cancel('idle');return 'defeated-retry';}
      if(result.state!=='credited'||result.receipt.detail.source!==id||!b.lifeDefeatedMasters.includes(id)||
        b===a)return 'no-action-evidence';
      mastered.add('arena');cancel('confirmed');return 'confirmed';
    };
  }
  return {request,mount,observe,watchArena,state,skip(){sync();cancel('skipped')},background(){sync();cancel('background')},
    clear(){mastered.clear();cancel('changed')},
    catalog(){const s=sync(), v=guide.read();return lessonKeys24.map(id=>{const system=systemOf(id), row=v.teaching.systems.find(r=>r.system===system)!;
      return {id,system,verb:verbOf(id), open:row.normalEntrance||id==='breath'||system==='gear'&&row.alternate==='combat:prepare',
        recommended:v.primary?.target.kind==='opening'&&({meditate:'breath',meridian:'meridian',tower:'combat',gear:'gear'} as const)[v.primary.target.id]===id,
        mastered:mastered.has(id), executable:mounted&&live?.id===id, native:row.localHandles, gate:isDao(id)?daoTierStatus(s,id).detail?.realmMet??true:null};})}};
}
// An unsupported ID must never reach the target lookup in the arena.
const ARENA_IDS:Record<string,MasterId>=Object.fromEntries(Object.values(ARENA_MASTER_MAP).map(m=>[m.id,m.id]));
