import { sideQuestView, chooseStoryPath, recordStoryVictory, storyChaptersView } from './questEngine';
import { detailFor, destination, guideFor, titleFor } from '../components/nextStep';
import { resetOpening } from '../components/opening';
import { createStarterCaveGrid } from './caveGrid';
import { describe, expect, it } from 'vitest';
import { MAIN_QUEST, STORY_CHAPTERS, type MainQuestId } from '../data/mainQuest';
import { REALMS } from '../data/realms';
import { previewChapterReward } from './chapterRewards';
import { sideVisibleInScroll, nextAction, type NextQuery } from './nextAction';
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
    expect(nextAction(s,direct('meditate')).primary).toMatchObject({anchor:'dantian',status:'locate',reason:'mastered-no-record',progress:{current:0}});
    const c = nextAction(s,{source:'chapter',target:{kind:'chapter',id:chapterId}});
    expect(c.primary).toMatchObject({anchor:'dantian',status:'locate',reason:'mastered-no-record',progress:{current:4,required:5},stepProgress:{current:0,required:1}});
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
        pending: { meditationCandidate: true }, primary: source === 'home' ? { chain: { id: 'enhance_second_spike' } } : null,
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

describe('target survives a live prerequisite', () => {
  it('earned founding proofs lead to the stele, not a still-disabled name field', () => {
    const s = atRealm(6);
    s.daoEvidence = { ...s.daoEvidence, journeyChoice: true, cloneService: true };
    s.spiritStones = 50_000;
    const d = nextAction(s, { source: 'chapter', target: {kind:'dao', id:'sect_court'} }).primary;
    expect(d).toMatchObject({ status:'ready', sheet:'shell:dao:sect_court' });
    for (const id of ['puppet_master','vein_survey'] as const)
      expect(nextAction(s,{source:'chapter',target:{kind:'side',id}}).primary).toMatchObject({
        target:{kind:'side',id},reason:'needs-sect-proof',sheet:'shell:dao:sect_court',anchor:null });
    for (const id of ['found_sect','recruit_disciple','first_vein'] as const) {
      expect(nextAction(s, direct(id)).primary).toMatchObject({target:{kind:'goal',id}, reason:'needs-sect-proof',
        sheet:'shell:dao:sect_court', anchor:null, system:d!.system});
    }
  });
  it('a named realm milestone must not send a player already in a rite back to the start button', () => {
    const s = atRealm(1);
    s.qi = 10_000; s.spirit = 140; s.spiritStones = 300; s.bestTowerWave = 10;
    s.unlockedMeridians.push('small_cycle');
    s.realmCelebration = {before:0,after:1};
    const v = nextAction(s,direct('foundation')).primary;
    expect(v).toMatchObject({ target:{kind:'goal',id:'foundation'}, status:'continue', reason:'pending-ritual', anchor:null });
  });
  it('a full bottle cannot preempt an actionable breakthrough; direct and pending still preserve the fixed award', () => {
    const s = atRealm(1);
    for (const x of MAIN_QUEST.slice(0,3)) s.mainQuest[x.id] = 'claimed';
    s.mainQuest.small_cycle = 'complete'; s.timeDew = 120;
    s.qi = 10_000; s.spirit = 140; s.spiritStones = 300; s.bestTowerWave = 10;
    s.unlockedMeridians.push('small_cycle');
    expect(nextAction(s,{source:'home',tracking:'gates'}).primary?.status).toBe('ready');
    expect(nextAction(s,direct('small_cycle')).primary?.reason).toBe('reward-capacity');
    expect(nextAction(s,{source:'home'})).toMatchObject({pending:{fixed:'small_cycle'},primary:{target:{kind:'cultivation'},status:'ready'}});
  });
});

describe('仙山变强向导', () => {
  const home: NextQuery = { source: 'home', onboarding: { returnedHome: true } };
  it('开局提示说清操作和收益，剑骨穴不套用灵海穴的收益', () => {
    const s = atRealm(0);
    const next = () => nextAction(s, home).primary!;
    expect([titleFor(next()), detailFor(next())]).toEqual(['点人物打坐吐纳', '先聚第一口灵气，准备冲穴']);
    s.mainQuest.meditate = 'complete';
    expect(detailFor(next())).toContain('灵海穴');
    s.qi = 180;
    expect([titleFor(next()), detailFor(next())]).toEqual(['冲开「灵海穴」', '吐纳基础灵气 +9/秒，产速立刻翻倍']);
    s.unlockedMeridians.push('qi_1');
    expect(detailFor(next())).toContain('第 3 层');
    s.towerInk.seen.push(5);
    expect([titleFor(next()), detailFor(next())]).toEqual(['冲开「剑骨穴」', '凝聚第 2 柄飞剑，输出质变']);
  });
  it('首层打完，够灵气就引导解锁藏剑阁；之后小境就绪也有去处', () => {
    const s = atRealm(0);
    const qi1Need = REALMS[0].breakthroughReq.qi;
    s.unlockedMeridians.push('qi_1');
    s.bestTowerWave = s.towerInk.bouts = 1;
    s.qi = qi1Need;
    expect(nextAction(s, home).primary?.reason).toBe('major-pass');
    s.bestTowerWave = s.towerInk.bouts = 2;
    s.qi = qi1Need - 1;
    expect(nextAction(s, home).primary?.chain).toMatchObject({ anchor: 'dantian', tip: expect.stringContaining('1 灵气') });
    s.qi++;
    const pass = nextAction(s, home).primary!;
    expect(pass).toMatchObject({ anchor: 'breakthrough', status: 'ready', reason: 'major-pass' });
    expect(detailFor(pass)).toContain('藏剑阁');
    s.realmIndex = 1;
    s.unlockedSystems = [...REALMS[1].unlocksSystems];
    s.qi = Math.ceil(REALMS[1].breakthroughReq.qi * 0.25);
    expect(nextAction(s, home).primary).toMatchObject({ anchor: 'breakthrough', reason: 'minor-pass' });
    expect(nextAction(s, { ...home, tracking: 'off' }).primary).toBeNull();
    expect(nextAction(s, { ...home, onboarding: { pendingConfirmation: true } }).primary).toBeNull();
  });
  it('淬锋定位当前主兵刃，锚点实装后才报告已挂载，跳过后仍可回塔', () => {
    const s = atRealm(1);
    const id = 'relic_silk_sword';
    s.ownedRelics.push(id);
    s.unlockedMeridians.push('qi_1');
    s.bestTowerWave = s.towerInk.bouts = 3;
    s.qi = 2000;
    const onboarding = { gear: { id, comparison: 'kept' as const } };
    const query = { ...home, onboarding };
    const { primary, focus } = nextAction(s, query);
    expect(focus).toBe('unverified');
    expect(primary).toMatchObject({ reason: 'enhance-gear', anchor: 'gear-enhance', system: 'gear',
      entityId: s.equippedBySlot.weapon, sheet: null, needsConfirmation: false });
    expect(nextAction(s, { ...query, mounted: { system: 'gear', anchors: ['gear-enhance'] } }).focus).toBe('mounted');
    expect(destination(primary!)).toContain('淬锋');
    try {
      expect(guideFor(primary!)).toEqual({ system: 'gear', anchor: 'gear-enhance',
        hint: '花灵石淬锋主兵刃', stepHint: '花 12 灵石，主兵刃攻势 +12%' });
    } finally { resetOpening(); }
    const retry = nextAction(s, { ...home, onboarding: { ...onboarding, skippedEnhanceId: s.equippedBySlot.weapon! } }).primary!;
    expect(retry.reason).toBe('retry-tower');
    expect(detailFor(retry)).toContain('第 5 层');
  });
});

it('二层归山关闭聚光后仍追踪剑骨，主动关闭追踪才静默', () => {
  const s = atRealm(1);
  s.bestTowerWave = 2;
  s.unlockedMeridians.push('qi_1');
  s.qi = 140;
  for (const mute of [{ dismissed: true }, { spotlightMuted: true }, {}]) {
    const onboarding = { returnedHome: true, firstOpening: true, ...mute };
    expect(nextAction(s, { source: 'home', onboarding }).primary).toMatchObject({
      anchor: 'meridian-sword_1', chain: { id: 'open_sword_1' },
    });
    expect(nextAction(s, { source: 'home', onboarding, tracking: 'off' }).primary).toBeNull();
  }
});

it('赴约领赏就翻篇，暂缓的精英能补战且仅发一次首杀', () => {
  const s = firstChapter();
  const home = () => nextAction(s,{source:'home',tracking:'main'});
  expect(titleFor(home().primary!)).toContain('赴约抉择');
  Object.assign(s,chooseStoryPath(s,chapterId,'resolve'));
  expect(chooseStoryPath(s,chapterId,'mercy')).toBeNull();
  expect(storyChaptersView(s)[0]).toMatchObject({resolved:true,challengeReady:true,won:false});
  expect(home().pending.chapters.map(c=>c.id)).not.toContain(chapterId);
  expect(home().primary?.reason).not.toBe('chapter-boss');
  expect(storyChaptersView(s).find(c=>!c.resolved)?.id).toBe(STORY_CHAPTERS[1].id);
  const before = s.spiritStones;
  Object.assign(s,recordStoryVictory(s,chapterId));
  expect(s.spiritStones).toBeGreaterThan(before);
  expect(recordStoryVictory(s,chapterId)).toBeNull();
  expect(storyChaptersView(s)[0].challengeReady).toBe(false);
});

it('600 关提前开请星台不会泄露后期收集支线，连闯提示不再复用旧试塔', () => {
  const s = atRealm(1);
  s.grandTowerScale = 600;
  s.bestTowerWave = 10;
  s.unlockedSystems.push('talents', 'codex');
  s.unlockedMeridians.push('qi_1');
  const visible = () => sideQuestView(s).filter(q => sideVisibleInScroll(s, q)).map(q => q.metric);
  expect(visible()).toEqual([]);
  expect(['try-tower', 'retry-tower']).not.toContain(nextAction(s).primary?.reason);
  s.realmIndex = 2;
  expect(visible()).toEqual(['qingming', 'meridians']);
  s.realmIndex = 5;
  expect(visible()).toContain('constellations');
  expect(visible()).not.toContain('veins');
});
