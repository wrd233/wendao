import { describe, expect, it } from 'vitest';
import { REALMS } from '../../data/realms';
import { MAIN_QUEST } from '../../data/mainQuest';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { beginTaskPursuit, isTaskTarget, listTaskOffers, readJourneyTasks, resumeTaskPursuit } from './taskRoutes';

const NOW=1780000000000;
const make=(realm:number)=>({...createInitialState(NOW),realmIndex:realm,unlockedSystems:[...REALMS[realm].unlocksSystems]});
describe('read-only guidance join',()=>{
  it('labels seven books, twelve chapters, twelve side trails and seven Daos without treating a queued achievement as paid',()=>{
    const s=make(0);s.mainQuest.first_meridian='complete';
    const before=serializeSave(s,NOW), v=readJourneyTasks(s,{source:'home',tracking:'off'});
    expect(v.primary).toBeNull();
    expect(new Set(v.fixed.map(x=>x.volume)).size).toBe(7);expect(v.fixed).toHaveLength(34);
    expect([v.chapters.length,v.sides.length,v.dao.length]).toEqual([12,12,7]);
    expect(v.fixed.find(x=>x.id==='first_meridian')).toMatchObject({phase:'earned-out-of-order',paid:false,blockingPredecessor:'meditate'});
    expect(v.fixed[0]).toMatchObject({id:'meditate',atPointer:true});
    expect(v.chapters.find(c=>c.id==='primordial')?.phase).toBe('later');
    expect(serializeSave(s,NOW)).toBe(before);
    s.mainQuest.meditate='archived';expect(readJourneyTasks(s).fixed[0]).toMatchObject({phase:'archived',paid:true});
  });
  it('refuses to conflate a visible anchor with an enabled or executed gesture',()=>{
    const s=make(2);s.bestTowerWave=10;s.imprintedSweepWave=5;
    const q={source:'chapter',target:{kind:'goal',id:'imprint_ten'}} as const;
    expect(readJourneyTasks(s,q).route.step).toBe('unobserved');
    expect(readJourneyTasks(s,q,{observed:{system:'gear',sheet:null,anchors:['tower-imprint']}}).route.step).toBe('open-scene');
    expect(readJourneyTasks(s,q,{observed:{system:'combat',sheet:null,anchors:[]}}).route.step).toBe('missing-control');
    expect(readJourneyTasks(s,q,{observed:{system:'combat',sheet:null,anchors:['tower-imprint'],disabled:['tower-imprint']}}).route.step).toBe('disabled-control');
    expect(readJourneyTasks(s,q,{observed:{system:'combat',sheet:null,anchors:['tower-imprint']}}).route.step).toBe('inspect-control');
    expect(s.imprintedSweepWave).toBe(5);
  });
  it('puts the owning scene before its sheet; never makes a paid chapter synonymous with a defeated opponent',()=>{
    const s=make(2);
    for(const q of MAIN_QUEST.slice(0,5))s.mainQuest[q.id]='claimed';
    const target={kind:'chapter',id:'awakening'} as const;
    expect(readJourneyTasks(s,{source:'chapter',target},{observed:{system:'meridian',sheet:null,anchors:[]}})).toMatchObject({
      route:{step:'open-sheet',sheet:'shell:story'},primary:{reason:'chapter-choice'}});
    s.storyChoices.awakening='mercy';
    const v=readJourneyTasks(s,{source:'chapter',target},{observed:{system:'meridian',sheet:'shell:story',anchors:[]}});
    expect(v.chapters.find(x=>x.id==='awakening')).toMatchObject({phase:'boss-available',choice:'mercy',won:false});
    expect(v.route.step).toBe('inspect-sheet');
    s.spiritStones=10_000;
    const q={source:'chapter',target:{kind:'goal',id:'plant_herb'}} as const;
    const host={sheetFor:()=>'cave:seed'};
    expect(readJourneyTasks(s,q,{...host,observed:{system:'meridian',sheet:null,anchors:[]}}).route.step).toBe('open-scene');
    expect(readJourneyTasks(s,q,{...host,observed:{system:'cave',sheet:null,anchors:[]}}).route.step).toBe('open-sheet');
  });
  it('keeps the requested target on a detour, and rejects stale true-world epochs even with matching stale arguments',()=>{
    const s={...make(2),saveEpoch:4};s.bestTowerWave=5;s.imprintedSweepWave=5;
    const ticket=beginTaskPursuit(4,{kind:'goal',id:'imprint_ten'});
    expect(resumeTaskPursuit(s,4,ticket)).toMatchObject({ok:true,result:{primary:{target:ticket.target,reason:'needs-tower-record'}}});
    const saved=parseSave(serializeSave({...s,bestTowerWave:10},NOW),NOW)!;
    expect(resumeTaskPursuit(saved,4,ticket)).toMatchObject({ok:true,result:{primary:{target:ticket.target,anchor:'tower-imprint'}}});
    expect(resumeTaskPursuit({...saved,saveEpoch:5},4,ticket)).toEqual({ok:false,reason:'session-changed'});
    expect(resumeTaskPursuit(saved,5,ticket)).toEqual({ok:false,reason:'session-changed'});
    expect(resumeTaskPursuit(s,NaN,ticket).ok).toBe(false);
  });
  it('does not rank unlike expenditures or demand another path if the tower proof is already sufficient',()=>{
    const s=make(3);s.realmSubStage=2;s.bestTowerWave=30;
    const v=readJourneyTasks(s,{source:'chapter',target:{kind:'cultivation'}});
    expect(v.proof).toMatchObject({satisfied:true,anyOne:expect.arrayContaining([{id:'sword',system:'combat',progress:1}])});
    expect(v.primary?.requirement?.id).not.toBe('dao-proof');
    expect(v.gates.find(x=>x.id==='qi')).toHaveProperty('current',s.qi);
  });
  it('keeps an explicitly postponed reward in the ledger without hiding paid choices, other claims or a later side stage',()=>{
    const s=make(6);for(const g of MAIN_QUEST.slice(0,5))s.mainQuest[g.id]='complete';
    s.sideQuestBest.journey_letters=15;
    const a=readJourneyTasks(s,{source:'home',tracking:'off'});
    expect(a.quiet).toBe('tracking-off');
    const offers=listTaskOffers(a,['fixed:meditate','side:journey_letters:1']);
    expect(offers.deferred.map(o=>o.key)).toEqual(['fixed:meditate','side:journey_letters:1']);
    expect(offers.available.some(o=>o.key==='chapter:awakening:choice')).toBe(true);
    s.sideQuestProgress.journey_letters=1;
    expect(listTaskOffers(readJourneyTasks(s),['side:journey_letters:1']).available.some(o=>o.key==='side:journey_letters:2')).toBe(true);
  });
  it('validates external selection IDs against native definitions, not guessed routes',()=>{
    for(const id of [{kind:'goal',id:'fourth_star'},{kind:'chapter',id:'primordial'},{kind:'dao',id:'sect_court'},
      {kind:'side',id:'sky_circuits'},{kind:'cultivation'}])expect(isTaskTarget(id)).toBe(true);
    for(const id of [null,'gear',{kind:'goal',id:'made_up'},{kind:'dao',id:'constructor'},{kind:'system',id:'laws'},42])
      expect(isTaskTarget(id)).toBe(false);
  });
});
