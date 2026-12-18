import { MAIN_QUEST, STORY_CHAPTERS } from '../../data/mainQuest';
import { SIDE_QUESTS } from '../../data/sideQuests';
import { DAO_IDS } from '../../data/daoLadder';
import { ABYSS_START } from '../../data/abyss';
import { REALMS } from '../../data/realms';
import { type GameState } from '../../types/game';
import { nextAction, type NextDecision,type NextTarget } from '../nextAction';
import { previewMasteredMeditation } from '../chapterRewards';
import { teachingVisitKey } from './teaching';
import { readJourneyTasks, type TaskHost } from './taskRoutes';

type Live=GameState & {saveEpoch:number};
export type ReachTarget24=NextTarget|{kind:'compensation';id:'meditate'};
const direct=(target:NextTarget)=>({source:'chapter' as const,target});
const uniqueGoals=[...new Set([...MAIN_QUEST.map(r=>r.id), ...STORY_CHAPTERS.flatMap(ch=>ch.goals)])];
// Enumerate the original registries. No detached copy of the quest rules/rewards.
export const reachTargets24: readonly ReachTarget24[]=[
  ...uniqueGoals.map(id=>({kind:'goal' as const,id})),...STORY_CHAPTERS.map(({id})=>({kind:'chapter' as const,id})),
  ...SIDE_QUESTS.map(({id})=>({kind:'side' as const,id})),...DAO_IDS.map(id=>({kind:'dao' as const,id})),
  {kind:'cultivation'},{kind:'trial'},{kind:'compensation',id:'meditate'},
];
function key(t:ReachTarget24){return t.kind+('id'in t?':'+t.id:'')}
const idx=(d:NextDecision)=>d.system?REALMS.find(r=>r.unlocksSystems.includes(d.system!))?.index:null;
function fallback(s:GameState,d:NextDecision):NextTarget|null{
  if(d.reason!=='system-locked'||!d.system)return null;
  const threshold=idx(d);
  if(threshold!=null&&s.realmIndex<threshold)return {kind:'cultivation'};
  if(d.target.kind==='side'&&SIDE_QUESTS.find(q=>q.id===('id' in d.target?d.target.id:null))?.metric==='depth'&&s.bestTowerWave<ABYSS_START)
    return {kind:'system',id:'combat'};
  // A corrupt or imported noncanonical unlock list cannot receive a made-up guarantee.
  return null;
}
/** Preserve the selected end and project the nearest reachable prerequisite. A claim is
 * not navigation and a complete, archived or expired target has no call-to-action. */
export function locateJourneyTask24(s:GameState,target:ReachTarget24,host:TaskHost={}) {
  if(target.kind==='compensation'){
    const p=previewMasteredMeditation(s);
    return {target,requirement:null,trail:[key(target)],step:p.ok?'confirm-compensation':'none',
      reason:p.reason??'explicit-compensation',decision:null,route:null,evidence:p} as const;
  }
  const picked=new Set<string>(); let current=target;
  for(;;){
    const id=key(current);
    if(picked.has(id))return {target,requirement:null,trail:[...picked,id],step:'refused',reason:'cycle',decision:null,route:null} as const;
    picked.add(id);
    const task=readJourneyTasks(s,direct(current),host), d=task.primary;
    if(!d)return {target, requirement:null,trail:[...picked],step:'none',reason:'unavailable',decision:null,route:null} as const;
    const prior=fallback(s,d);
    if(prior){current=prior;continue}
    const step=d.status==='complete'?'none':d.reason==='system-locked'&&!task.route.anchor?'refused':
      d.reason==='fixed-reward'?'confirm-fixed':d.reason==='chapter-choice'?'choose-chapter':
      d.reason==='chapter-boss'?'challenge-chapter':d.reason==='side-stage'?'claim-side':task.route.step;
    return {target,requirement:current===target?null:current,trail:[...picked],step,reason:d.reason,decision:d,route:task.route} as const;
  }
}
export type RouteEvidence24='completed'|'advanced'|'prerequisite-advanced'|'payment-once'|'no-evidence'|'expired';
export function measureJourneyAction24(a:Live,b:Live,t:ReachTarget24):RouteEvidence24{
  if(teachingVisitKey(a.saveEpoch,a)!==teachingVisitKey(b.saveEpoch,b))return 'expired';
  if(t.kind==='compensation')return previewMasteredMeditation(a).ok && !previewMasteredMeditation(b).ok &&
    !a.mainQuest.meditate&&b.mainQuest.meditate==='archived'?'payment-once':'no-evidence';
  const pre=nextAction(a,direct(t)).primary, post=nextAction(b,direct(t)).primary;
  if(!pre||!post||pre.status==='complete')return 'no-evidence';
  if(t.kind==='goal'&& b.mainQuest[t.id as keyof typeof b.mainQuest]==='claimed'&&a.mainQuest[t.id as keyof typeof a.mainQuest]!=='claimed')return 'payment-once';
  if(t.kind==='chapter'&&(a.storyChoices[t.id]!==b.storyChoices[t.id]||!a.storyBossVictories.includes(t.id)&&b.storyBossVictories.includes(t.id)))return 'advanced';
  if(t.kind==='side'&&(b.sideQuestProgress[t.id]??0)>(a.sideQuestProgress[t.id]??0))return 'payment-once';
  if(t.kind==='cultivation'&&(b.realmIndex>a.realmIndex||b.realmSubStage>a.realmSubStage))return 'advanced';
  if(post.status==='complete')return 'completed';
  if(post.progress&&pre.progress&&post.progress.required===pre.progress.required&&post.progress.current>pre.progress.current)return 'advanced';
  if(pre.requirement&&post.requirement?.id===pre.requirement.id&&post.requirement.progress.gap<pre.requirement.progress.gap)return 'prerequisite-advanced';
  if(post.stepProgress&&pre.stepProgress&&pre.step===post.step&&post.stepProgress.gap<pre.stepProgress.gap)return 'advanced';
  if(pre.requirement&&pre.requirement.id==='realm' && b.realmIndex>a.realmIndex)return 'prerequisite-advanced';
  const detour=fallback(a,pre);
  if(detour?.kind==='system'&&detour.id==='combat'&&b.bestTowerWave>a.bestTowerWave)return 'prerequisite-advanced';
  if(detour?.kind==='cultivation'){
    const p=measureJourneyAction24(a,b,detour);
    if(p!=='no-evidence'&&p!=='expired')return 'prerequisite-advanced';
  }
  return 'no-evidence';
}
