import { createStarterCaveGrid } from './caveGrid';
import { describe, expect, it } from 'vitest';
import { MAIN_QUEST, STORY_CHAPTERS, type MainQuestId } from '../data/mainQuest';
import { REALMS } from '../data/realms';
import { previewChapterReward } from './chapterRewards';
import { nextAction, type NextQuery } from './nextAction';
import { createInitialState } from './saveEngine';

const chapterId = STORY_CHAPTERS[0].id;
function atRealm(realm: number) {
  const s = createInitialState(200); s.realmIndex = realm;
  s.unlockedSystems = [...REALMS[realm].unlocksSystems];
  return s;
}
function firstChapter() {
  const s = atRealm(2);
  for (const step of MAIN_QUEST.slice(0, 5)) s.mainQuest[step.id] = 'claimed';
  return s;
}
const direct = (id: MainQuestId): NextQuery => ({ source: 'chapter', target: { kind: 'goal', id } });

describe('one pursuit shared by the three entrances', () => {
  it('distinguishes missing tower record, available imprint and already done; never promises a DOM node', () => {
    const s = atRealm(2); s.imprintedSweepWave = 5; s.bestTowerWave = 5;
    const q = direct('imprint_ten');
    const base = nextAction(s, q);
    expect(base.primary).toMatchObject({ status: 'continue', reason: 'needs-tower-record', anchor: 'tower-enter',
      progress: { current: 5, required: 10, gap: 5 }, requirement: { id: 'tower', progress: { gap: 5 } } });
    expect(base.focus).toBe('unverified');
    expect(nextAction(s, { ...q, mounted: { system: 'combat', anchors: [] } }).focus).toBe('not-mounted');
    expect(nextAction(s, { ...q, mounted: { system: 'combat', anchors: ['tower-enter'] } }).focus).toBe('mounted');
    for (const source of ['home', 'offline', 'chapter'] as const)
      expect(nextAction(s, { ...q, source }).primary).toEqual(base.primary);
    s.bestTowerWave = 10;
    expect(nextAction(s,q).primary).toMatchObject({ status: 'locate', anchor: 'tower-imprint' });
    s.imprintedSweepWave = 10;
    expect(nextAction(s,q)).toMatchObject({ primary: { status: 'complete', anchor: null }, focus: 'none' });
  });
  it('free tracking is quiet and explicit tracking beats unrelated claims; history remains discoverable', () => {
    const s = firstChapter(); s.sideQuestBest.journey_letters = 15;
    expect(nextAction(s,{source:'home',tracking:'off'})).toMatchObject({ primary: null,
      pending: { chapters: [{ id: chapterId, phase: 'choice' }], sides: expect.arrayContaining([{ id: 'journey_letters', stage: 1, visibleInScroll:false }]) } });
    for (const source of ['offline','home'] as const) expect(nextAction(s,{source,tracking:'gear'}).primary?.target)
      .toEqual({ kind:'system', id:'gear' });
    const named = nextAction(s,{source:'home',tracking:'off',target:{kind:'side',id:'journey_letters'}});
    expect(named.primary).toMatchObject({status:'wait',reason:'system-locked',visibleInScroll:false,sheet:null});
    expect(named.history.fixed).toHaveLength(5);
    s.unlockedSystems.push('clones');
    expect(nextAction(s,{source:'chapter',target:{kind:'side',id:'journey_letters'}}).primary)
      .toMatchObject({status:'claim',visibleInScroll:true,sheet:'shell:story'});
    s.sideQuestProgress.journey_letters = 3;
    expect(nextAction(s,{source:'chapter',target:{kind:'side',id:'journey_letters'}})).toMatchObject({
      primary: { status:'complete' }, history: { sides: [{id:'journey_letters',stages:3}] } });
  });
  it.each([117,119,120])('chapter alternatives at %i dew are exactly the transaction previews; no auto-choice or duel', dew => {
    const s = firstChapter(); s.timeDew = dew; const old = JSON.stringify(s);
    const q: NextQuery = { source:'chapter',target:{kind:'chapter',id:chapterId} };
    const r = nextAction(s,q);
    expect(r.primary).toMatchObject({ target:q.target, reason:'chapter-choice', needsConfirmation:true });
    expect(r.primary!.choices).toEqual((['resolve','mercy'] as const).map(id => ({id,preview:previewChapterReward(s,chapterId,id)})));
    expect(r.primary!.choices![1].preview.ok).toBe(dew === 117);
    expect(JSON.stringify(s)).toBe(old);
    s.storyChoices[chapterId] = 'resolve';
    expect(nextAction(s,q).primary?.reason).toBe('chapter-boss');
    s.storyBossVictories.push(chapterId);
    expect(nextAction(s,q)).toMatchObject({primary:{status:'complete',reason:'chapter-won'},history:{chapters:[{id:chapterId,choice:'resolve',won:true}]}});
  });
  it('foundation without a manual breath skips the stale nudge but does not satisfy story or pay; no extrapolation to sowing', () => {
    const s = firstChapter(); delete s.mainQuest.meditate;
    const before = JSON.stringify(s); const home = nextAction(s,{source:'home'});
    expect(home.primary?.target).not.toEqual({kind:'goal',id:'meditate'}); expect(home.pending.meditationCandidate).toBe(true);
    expect(nextAction(s,direct('meditate')).primary).toMatchObject({status:'wait',reason:'mastered-no-record',progress:{current:0}});
    const c = nextAction(s,{source:'chapter',target:{kind:'chapter',id:chapterId}});
    expect(c.primary).toMatchObject({status:'wait',reason:'mastered-no-record',progress:{current:4,required:5},stepProgress:{current:0,required:1}});
    expect(c.journal?.remaining.map(x => x.id)).toEqual(['meditate']); expect(c.journal?.completed).toHaveLength(4);
    expect(nextAction(s,direct('plant_herb')).primary?.status).not.toBe('complete');
    expect(JSON.stringify(s)).toBe(before);
  });
  it('keeps implicit guidance inside the opening when a mastered breath is still unrecorded', () => {
    const s = atRealm(2);
    s.unlockedMeridians = ['dantian', 'qi_1', 'qi_2', 'sword_1', 'sword_2', 'spirit_1', 'spirit_2', 'small_cycle'];
    s.caveGrid = createStarterCaveGrid(5, 200);
    s.bestTowerWave = s.imprintedSweepWave = 5;
    s.qi = 0;
    for (const source of ['home', 'offline'] as const) {
      expect(nextAction(s, { source, onboarding: { returnedHome: true } })).toMatchObject({
        pending: { meditationCandidate: true }, primary: null,
      });
      expect(nextAction(s, { source, target: { kind: 'goal', id: 'plant_herb' } }).primary)
        .toMatchObject({ system: 'cave', anchor: 'cave-seed-corrosive_vine' });
    }
    expect(s.mainQuest.meditate).toBeUndefined();
  });
  it('independent trial, celebrations and pending destiny cannot mislabel a paid breakthrough', () => {
    const s = atRealm(0); s.qi = 1000; s.bestTowerWave = 1; s.trials.activeId = 'lone_sword';
    const q: NextQuery = {source:'home',tracking:'gates'};
    expect(nextAction(s,q).primary).toMatchObject({status:'ready',anchor:'breakthrough'});
    expect(nextAction(s,{source:'home',target:{kind:'trial'}}).primary).toMatchObject({status:'locate',entityId:'lone_sword',progress:{gap:19},anchor:'tower-enter'});
    s.realmCelebration = {before:0,after:1};
    expect(nextAction(s,q).primary?.status).toBe('continue');
    s.realmCelebration = null; s.pendingDestinyChoices = ['destiny_thunder_body'];
    expect(nextAction(s,q).primary?.reason).toBe('destiny');
  });
  it('zero-rank sect locates prerequisites, not a name field; nodes show an actual resource gap', () => {
    const s = atRealm(6);
    expect(nextAction(s,direct('found_sect')).primary).toMatchObject({reason:'needs-sect-proof',entityId:'sect_court',system:'clones'});
    const n = atRealm(0); n.mainQuest.meditate = 'claimed'; n.qi = 0;
    expect(nextAction(n,direct('first_meridian')).primary).toMatchObject({reason:'resource-gap',requirement:{id:'qi',progress:{current:0,gap:expect.any(Number)}},anchor:'dantian'});
  });
  it('reported return priority uses true evidence, but cannot override a named goal or disabled tracking', () => {
    const s = atRealm(4); s.ownedRelics.push('relic_silk_sword');
    const summary = { relicDrops: ['relic_silk_sword'] };
    expect(nextAction(s, {source:'offline',summary}).primary).toMatchObject({reason:'return-relic',entityId:'relic_silk_sword'});
    expect(nextAction(s, {source:'offline',summary,tracking:'off'}).primary).toBeNull();
    expect(nextAction(s,{...direct('tower_ten'),source:'offline',summary}).primary).toEqual(nextAction(s,direct('tower_ten')).primary);
    expect(nextAction(s,{source:'offline',summary:null}).offline?.source).toBe('unrecorded');
    expect(nextAction(s,{source:'offline',summary:{relicDrops:['not-owned']}}).primary?.reason).not.toBe('return-relic');
  });
});
