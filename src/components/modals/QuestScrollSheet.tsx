import { questBadges } from '../../engine/uxSignals';
import {RedDotBadge,ActionForgeButton,JadePopover,LootGrid,StoryRichText} from '../gameUi';
import { DaoEmblemIcon } from '../visuals/GameIcons';
import {MAIN_QUEST} from '../../data/mainQuest';
import { readHome } from '../hub/mountainGuide';
import { ItemMark } from '../ItemMark';
import { journey as guide } from '../journeySession';
import { practiceStatus } from '../../engine/practice';


import { DAO_CLUE_TIERS, DAO_IDS, DAO_LADDER, DAO_ORDINALS, type DaoTargetTier } from '../../data/daoLadder';
import { daoTierCopy } from '../../engine/deepCopyCatalog';
import { daoPity, daoTier, daoTierStatus } from '../../engine/daoLadderEngine';
import { daoSheetId } from '../layout/SingularityEntry';
import { readDaoMasteryView } from '../layout/daoMasteryView';
import { useState } from 'react';
import { daoVisibleInScroll, sideVisibleInScroll, type NextTarget, type NextDecision } from '../../engine/nextAction';
import { isResourceSinkUnlocked } from '../../engine/resourceDisclosure';
import { previewChapterReward, type RewardRequest } from '../../engine/chapterRewards';
import { useOpening } from '../opening';
import { destination, titleFor, detailFor, guideFor, rewardProblem } from '../nextStep';
import './questLeaf.css';
import { type Tracking, useSceneUi, useViewSelection } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { RichRuleText } from '../glossary/RichRuleText';
import { DaoClueRow } from './DaoClueRow';
import { Check, ScrollText, Sparkles, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { CURIO_MAP } from '../../data/curios';
import { type StoryChapterId } from '../../data/mainQuest';
import { MAIN_STORY_SCRIPTS, type StoryActKind } from '../../data/storyScript';
import {
  chapterActAvailability,
  resolveStoryDuelOpponent,
  sageEchoesView,
  STORY_AXIS_LABELS,
  storyCausalProfile,
} from '../../engine/storyJournalEngine';
import { portraitFile } from '../chronicle/InkAvgBlocking';
import { StoryTheatreModal, type StoryTheatreTarget } from './StoryTheatreModal';

import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { SIDE_QUESTS, type SideReward } from '../../data/sideQuests';
import { STAR_CORE_MAP } from '../../data/starCores';
import { readChapterLoot } from '../../engine/lootReceipt';
import { getItemIdentity } from '../../engine/itemCatalog';
import { recordStoryVictory, sideQuestView, storyChaptersView } from '../../engine/questEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';

import { InkSheet } from './InkSheet';

const TRACKS: [Tracking, string][] = [['main','主线'], ['gates','破境'], ['combat','锁妖塔'], ['gear','装备'], ['sect','宗门'], ['prestige','传承'], ['dao','大道升阶'], ['off','自由修行']];
const SIDE_HINT: Record<(typeof SIDE_QUESTS)[number]['metric'], string> = {
  fires: '收集异火',
  qingming: '集齐「青冥剑套」部件',
  constellations: '点亮十二星宿',
  jiuyou: '集齐「九幽万毒套」部件',
  curios: '收集奇珍',
  disciples: '招收宗门弟子',
  meridians: '打通经脉穴位',
  veins: '占领九州灵脉',
  journeys: '完成分身游历',
  masters: '击败天骄高手',
  depth: '通关无尽深渊层数',
  recipes: '试药解锁隐藏丹方',
};

function sideRewardText(reward: SideReward): string {
  const [kind, val] = reward;
  if (kind === 'core') return `星核 · ${STAR_CORE_MAP[val]?.name ?? val}`;
  if (kind === 'curio') return `奇珍 · ${CURIO_MAP[val]?.name ?? val}`;
  if (kind === 'relic') return `法宝 · ${RELIC_MAP[val]?.name ?? val}`;
  return `悟道点 +${val}`;
}

function Meter({value,total,label}:{value:number;total:number;label:string}){
 return <div className="quest-meter" role="progressbar" aria-label={label} aria-valuemax={total} aria-valuenow={Math.min(total,value)}>
   <i style={{width:Math.min(100,value/total*100)+'%'}}/>
 </div>
}

function Reward({goal}:{goal:string}){
 const step=MAIN_QUEST.find(x=>x.id===goal);
 if(!step)return null;
 const {amount,kind}=step.reward;
 const [id,name,use]={
   stones:['spiritStones','灵石','可用于强化器物或参悟功法'],
   dew:['timeDew','凝露','可用于加速修行'],
   grass:['green_spirit_grass','青灵草','可入丹炉炼药'],
   spirit:['spirit','神识','可用于开穴和修行'],
 }[kind];
 return <LootGrid columns={1} items={[{id,name,rank:'rare',badge:'×'+amount,icon:<ItemMark id={id} kind={kind==='grass'?'herb':'resource'} size={28}/>,
  detail:<><p>{step.title} · {name} ×{amount}</p><p>{use}</p></>}]}/>;
}

interface QuestScrollSheetProps {
  onStartStoryDuel: (id: StoryChapterId) => void;
}

export function QuestScrollSheet({ onStartStoryDuel }: QuestScrollSheetProps) {
  const state = useGameStore();
  const { openSheet, navigateTo, followGuide, tracking, track } = useSceneUi();
  const chapters = storyChaptersView(state);
  const badges = questBadges(state, chapters);
  const elites = chapters.filter(c => c.challengeReady);
  const sideQuests = sideQuestView(state).filter(q => sideVisibleInScroll(state,q))
    .sort((a,b)=>Number(b.ready)-Number(a.ready)||Number(a.claimed>=a.goals.length)-Number(b.claimed>=b.goals.length));
  const visibleDaos = DAO_IDS.filter(id => daoVisibleInScroll(state,id));
  const clueDaos = visibleDaos.filter((id) => DAO_CLUE_TIERS[id].some((tier) => tier === daoTier(state, id) + 1));
  const clues = state.daoClues.filter(({ dao }) => visibleDaos.includes(dao));

  const opening = useOpening();

  const home = readHome({source:'home',tracking,opening});
  const [tab,setTab] = useViewSelection<'now'|'main'|'dao'|'side'|'track'>('scroll-tab','now');
  const [selectedId,setSelectedId] = useViewSelection<StoryChapterId|undefined>('scroll-chapter',undefined);
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [theatre, setTheatre] = useState<StoryTheatreTarget | null>(null);
  const explicit = (target: NextTarget) => guide.read({source:'chapter',target,opening}).primary;
  const pendingChoice = home.pending.chapters[0];
  const primary = pendingChoice ? explicit({kind:'chapter', id:pendingChoice.id})
    : home.pending.fixed ? explicit({kind:'goal', id:home.pending.fixed}) : home.primary;
  const currentId = primary?.target.kind === 'chapter' ? primary.target.id : undefined;
  const chapter = chapters.find(c=>c.id === (tab==='main' ? selectedId ?? currentId : currentId))
    ?? chapters.find(c=>!c.resolved) ?? chapters[chapters.length-1];
  const decision = tab === 'main' || (!primary && !chapter.resolved)
    ? explicit({kind:'chapter',id:chapter.id}) : primary;
  const trial = tab==='main'||tab==='now' ? explicit({kind:'trial'}) : null;
  const completed = chapter.steps.filter(s=>s.completed);
  const focusId=decision?.target.kind==='goal'?decision.target.id:decision?.step;
  const fixed=MAIN_QUEST.filter(x=>chapter.steps.some(step=>step.id===x.id));
  const claimed=fixed.filter(x=>state.mainQuest[x.id]==='claimed').length;
  const prize = (['resolve', 'mercy'] as const).map((choiceKey) => {
    const opt = chapter.choices[choiceKey];
    if (opt.type === 'core') return state.unlockedSystems.includes('talents') ? STAR_CORE_MAP[opt.reward].name : '星核';
    if (opt.type === 'curio') return state.unlockedSystems.includes('codex') ? CURIO_MAP[opt.reward].name : '奇珍';
    const quote = previewChapterReward(state, chapter.id, choiceKey);
    const hideEssence = !isResourceSinkUnlocked(state, 'relicEssence');
    const hideHerb = !isResourceSinkUnlocked(state, 'herb');
    const names = { stones: '灵石', essence: '器魄', grass: '青灵草', dew: '凝露', spirit: '神识' } as const;
    return quote.entries
      .filter((e) => e.nominal > 0 && (e.resource !== 'essence' || !hideEssence) && (e.resource !== 'grass' || !hideHerb))
      .map((e) => `${e.nominal} ${names[e.resource as keyof typeof names] ?? e.resource}`)
      .join('、');
  }).filter(Boolean).join(' 或 ');

  async function settle(request: RewardRequest) {
    if (busy) return;
    setBusy(true);
    const result = await state.settleQuestReward(request, state.saveEpoch);
    if (useGameStore.getState().saveEpoch !== state.saveEpoch) { setBusy(false); setNotice('存档已更换，请重新查看。'); return; }
    setBusy(false);
    setNotice(result.ok ? '已收入行囊' : rewardProblem(result));
    if (result.ok) {
      inkSynth.playChime(5);
    }
  }

  function jump(d: NextDecision) {
    if (d.sheet === 'combat:prepare') followGuide(guideFor(d));
    else if (d.sheet) openSheet(d.sheet);
    else if (d.system && d.anchor) followGuide(guideFor(d));
    else if (d.system) navigateTo(d.system);
  }
  function action(d: NextDecision|null, featured = false) {
    if (!d) return <p>{tracking==='off'?'自由修行中':'眼下没有紧要的事'}，可按心意翻阅各章。</p>;
    if (d.reason === 'fixed-reward') {
      const id = home.pending.fixed;
      if (id && id === (d.target.kind==='goal' ? d.target.id : d.step)) return <ActionForgeButton className="ui-ready" redDot disabled={busy} onClick={()=>settle({kind:'fixed',id})}>领赏</ActionForgeButton>;
    }
    if (d.choices || d.reason==='chapter-boss') return null;
    if (d.status==='wait' || d.status==='complete' || (!d.system && !d.sheet)) return <p>{d.reward ? rewardProblem(d.reward) : d.status==='complete' ? '已完成' : '暂不可做'}</p>;
    return <ActionForgeButton tone={featured ? 'gold' : 'jade'} aria-label={destination(d)} onClick={()=>jump(d)}>前往</ActionForgeButton>;
  }

  const pinned = tracking === 'dao' ? state.trackedDaoId : null;
  const trackingLabel = pinned ? DAO_LADDER[pinned].name : TRACKS.find(([id]) => id === tracking)?.[1];
  const script = MAIN_STORY_SCRIPTS[chapter.id];
  const actState = chapterActAvailability(state, chapter.id);
  const causal = storyCausalProfile(state);
  const duelInfo = resolveStoryDuelOpponent(state, chapter.id);
  const sageList = sageEchoesView(state);
  const totalCausalMarks = causal.axes.refine + causal.axes.anchor + causal.axes.break;

  function chapterEnd() {
    const award = chapter.challengeReady && readChapterLoot(state, recordStoryVictory(state, chapter.id), chapter.id);
    return <>
      {!chapter.choice && (
        <div className="story-climax-callout">
          <div>
            <strong>{script.acts.climax.title} · 抉择已至</strong>
            <small>展开本卷第二幕，先听当事人的账，再落笔定下因果走向。</small>
          </div>
          <ActionForgeButton tone="gold" onClick={() => setTheatre({ kind: 'main', chapterId: chapter.id, act: 'climax' })}>
            展开抉择剧情
          </ActionForgeButton>
        </div>
      )}
      {chapter.choice && <p>已择 · {script.choices[chapter.choice].label}</p>}
      {chapter.choice && <div className="story-boss-box" style={{ border: 0 }}>
        <div className="story-boss-copy">
          <strong>{duelInfo.opponent.name}</strong>
          <small className="story-mechanic-tag">
            特殊机制 · {duelInfo.mechanicTitle}{duelInfo.extraTag ? ` · ${duelInfo.extraTag}` : ''}
          </small>
          <JadePopover title="战前局势与对手原话">
            <p>「{duelInfo.opponent.openingLine}」</p>
            <p>{duelInfo.mechanicHint}</p>
          </JadePopover>
          <small className="num-tabular">
            {award ? <RichRuleText text={'胜得' + award.amounts.map(a =>
              (getItemIdentity(a.kind,a.id)?.name ?? '奖励')+' +'+formatNumber(a.delta)).join(' · ')} /> : '精英已退'}
          </small>
        </div>
        {chapter.challengeReady ? (
          <button type="button" className="ink-primary glow-gold-ready" style={{ minHeight: 44 }}
            onClick={() => onStartStoryDuel(chapter.id)}>
            <Swords size={14} aria-hidden="true" />拔剑斩敌
          </button>
        ) : chapter.won && (
          <button type="button" className="ink-action" style={{ minHeight: 44 }}
            onClick={() => setTheatre({ kind: 'main', chapterId: chapter.id, act: 'epilogue' })}>
            <ScrollText size={14} aria-hidden="true" />{actState.epilogue.seen ? '重温余波' : '展开战后余波'}
          </button>
        )}
      </div>}
    </>;
  }

  const qiPhase = !state.reincarnationCount && !state.ascensionCount && state.realmIndex < 2;
  const unlockedChapters = chapters.filter((c, i) => !qiPhase || i === 0 || c.realm <= state.realmIndex || c.won || c.choice);
  const showSideTab = unlockedChapters.length > 0;
  const showDaoTab = !qiPhase || visibleDaos.some((id) => daoTierStatus(state, id).ready);
  const visibleTabs = ([
    ['now', '当前任务', true],
    ['side', '支线与故事', showSideTab],
    ['dao', '大道阶途', showDaoTab],
    ['track', '追踪目标', !qiPhase || state.realmIndex >= 1],
  ] as const).filter(([, , show]) => show);
  const alerts = { now: badges.main + Number(home.pending.meditationCandidate), side: badges.side + badges.sage, dao: badges.dao, track: 0 };
  const activeTab = (tab === 'side' && !showSideTab) || (tab === 'dao' && !showDaoTab) ? 'now' : tab;

  return (
    <InkSheet id="shell:story" title="任务与故事">
      {visibleTabs.length > 1 && (
        <div className="ui-tabs quest-tabs" role="group" aria-label="切换任务分类">
          {visibleTabs.map(([key, label]) =>
            <button key={key} aria-pressed={activeTab === key || (key === 'side' && activeTab === 'main')} onClick={() => setTab(key)}>
              {label}<RedDotBadge show={alerts[key] > 0} compact />
            </button>)}
        </div>
      )}
      {activeTab === 'now' ? (
        <div className="quest-leaf quest-current">
          <section data-current-task={decision?.reason ?? 'journal'}>
            <div className="quest-hero-eyebrow">{chapter.name} · 行迹 {completed.length}/{chapter.steps.length}</div>
            <h3>{decision ? titleFor(decision) : chapter.resolved ? '十二卷已读尽' : '循迹修行'}</h3>
            <p>{decision?.choices ? detailFor(decision, state.grandTowerScale === 600) : chapter.epigraph}</p>
            <Meter value={completed.length} total={chapter.steps.length} label="本章行迹" />
            {decision?.choices && !chapter.choice ?
              <ActionForgeButton tone="gold" redDot={decision.status === 'claim'} onClick={() => setTheatre({kind:'main',chapterId:chapter.id,act:'climax'})}>
                展开抉择剧情
              </ActionForgeButton> : action(decision, true)}
            <div role="status">{notice}</div>
          </section>
          {home.pending.meditationCandidate && <button className="ink-action" disabled={busy}
            onClick={()=>settle({kind:'mastered-meditation'})}>旧档补领 · 8 灵石<RedDotBadge compact /></button>}
          <ol className="quest-remaining">
            {chapter.steps.filter(step=>!step.completed && step.id!==focusId).slice(0,4).map(step=>
              <li key={step.id}>{step.title}<small>{Math.min(step.current,step.target)} / {step.target}</small></li>)}
          </ol>
          {elites.length > 0 && <div className="quest-elites">
            <strong>待斩剧情精英 · {elites.length}</strong>
            <div data-local-scroll>
              {elites.map(c => <button key={c.id} className="ink-action" onClick={() => onStartStoryDuel(c.id)}>
                <Swords size={15} aria-hidden="true" />{c.opponent.name} · 首杀悟道点 +2
              </button>)}
            </div>
          </div>}
        </div>
      ) : activeTab === 'main' ? (
        <div className="quest-leaf">
          <button className="ink-action" onClick={() => setTab('side')}>回到支线与故事</button>
          {chapter.ready || chapter.choice ? chapterEnd() : action(decision)}
          <div role="status">{notice}</div>
          <div className="quest-chapter">
            <div className="quest-chapter-head">
              <h3>{chapter.name}</h3>
              <small className="num-tabular">行迹 {completed.length}/{chapter.steps.length}{fixed.length>0&&` · 已领 ${claimed}/${fixed.length}`}</small>
            </div>
            <Meter value={fixed.length?claimed:completed.length} total={fixed.length||chapter.steps.length} label={fixed.length?'本章已领':'本章行迹'}/>
            <blockquote className="story-fable-card">
              <span className="story-fable-eyebrow">{script.fableTitle}</span>
              <p>{script.fable}</p>
              <small>{script.systemHook}</small>
            </blockquote>
            <div className="story-act-strip" role="group" aria-label="本卷剧情分幕">
              {([
                ['intro', '一幕·引子', script.acts.intro.title, '破境开启'],
                ['climax', '二幕·抉择', script.acts.climax.title, '行迹齐备开启'],
                ['epilogue', '三幕·余波', script.acts.epilogue.title, '斩精英后开启'],
              ] as readonly [StoryActKind, string, string, string][]).map(([actKey, tag, title, lockNote]) => {
                const info = actState[actKey];
                const unread = info.unlocked && !info.seen;
                return (
                  <button
                    key={actKey}
                    type="button"
                    disabled={!info.unlocked}
                    className={`story-act-btn ${unread ? 'is-unread' : ''} ${info.seen ? 'is-seen' : ''}`}
                    onClick={() => setTheatre({ kind: 'main', chapterId: chapter.id, act: actKey })}
                  >
                    <span className="story-act-head">
                      <span>{tag}</span>
                      {unread ? <em className="story-act-pill is-new">新</em> : info.seen ? <em className="story-act-pill">已阅</em> : null}
                    </span>
                    <b>{info.unlocked || info.seen ? title : lockNote}</b>
                  </button>
                );
              })}
            </div>
            {totalCausalMarks > 0 && (
              <div className="story-axis-bar num-tabular" aria-label="当前道心账本">
                <span>道心 · {STORY_AXIS_LABELS[causal.dominantAxis].name}</span>
                <small>炼天 {causal.axes.refine} · 立锚 {causal.axes.anchor} · 破局 {causal.axes.break}</small>
              </div>
            )}
            <small className="quest-chapter-prize">章赏 · {prize}</small>
            {unlockedChapters.length > 1 && (
              <div className="quest-chapter-rail-wrap">
                <div ref={horizontalWheelRef} className="ui-tabs quest-chapter-rail" data-local-scroll aria-label="选择章节">
                  {unlockedChapters.map((c,i)=><button key={c.id} aria-label={c.name} aria-pressed={c.id===chapter.id}
                    onClick={()=>{setSelectedId(c.id);setTab('main')}}>{i+1}{c.won?' ✓':c.ready&&!c.choice?' ✦':''}</button>)}
                </div>
              </div>
            )}
          </div>
          <div className="quest-step-list">
            {chapter.steps.filter(step=>step.id!==focusId).map(step=>
              <div className="quest-card" key={step.id}>
                <div><strong>{step.title}</strong><small className="num-tabular">{Math.min(step.current,step.target)} / {step.target}</small>
                  <Meter label={step.title} value={step.current} total={step.target}/></div>
                <Reward goal={step.id}/>
                {step.completed?<Check size={20} className="quest-done-check" aria-label="已达成"/>:action(explicit({kind:'goal',id:step.id}))}
              </div>)}
          </div>
          <div className="quest-foot-tools">
            <JadePopover title="回顾行迹与因果账"><p>{chapter.epigraph}</p>
              {completed.map(step=><p key={step.id}>✓ {step.title}</p>)}
              {causal.records.length > 0 && <>
                <hr />
                {causal.records.map((rec) => (
                  <p key={rec.chapterId}>【{rec.chapterName} · {rec.label}】{rec.consequence}</p>
                ))}
              </>}
            </JadePopover>
            {trial && trial.reason!=='trial-inactive' && <JadePopover title={titleFor(trial)}>
              <p>{detailFor(trial)}</p>{action(trial)}</JadePopover>}
            {home.pending.meditationCandidate && <JadePopover title="旧档补领 · 8 灵石">
              <p>只补发未领的任务奖，章赏仍可另选。</p>
              <button className="ink-action" disabled={busy} onClick={()=>settle({kind:'mastered-meditation'})}>确认补领 8 灵石</button>
            </JadePopover>}
          </div>
        </div>
      ) : activeTab === 'side' ? (
        <div className="story-side-wrap">
          <button className="ink-action story-archive" onClick={()=>{ setSelectedId(chapter.id); setTab('main'); }}>
            <ScrollText size={17} aria-hidden="true" /> 碎天残纪 · 十二章回看与道心因果
          </button>
          {badges.side > 0 && <button type="button" className="ink-action story-side-jump" onClick={event => {
            event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.story-side-list .ui-ready')?.focus();
          }}>前往支线领赏 · {badges.side}<RedDotBadge compact /></button>}
          {(() => {
            // 未解锁的先贤星影彻底隐藏，不再提前剧透陌生人物
            const unlockedSages = sageList
              .filter((item) => item.unlocked)
              .sort((a, b) => Number(!b.completed) - Number(!a.completed));
            if (!unlockedSages.length) return null;
            return (
              <section className="sage-echo-section" aria-label="先贤星影机缘">
                <header className="sage-echo-head">
                  <strong><Sparkles size={14} aria-hidden="true" />先贤星影 · 支线机缘</strong>
                  <small>已在星盘与山河间结缘的古修残影，其指点与抉择会影响后续主线。</small>
                </header>
                <ul className="sage-echo-list">
                  {unlockedSages.map(({ echo, chosenId, completed }) => {
                    const chosen = chosenId ? echo.choices.find((c) => c.id === chosenId) : null;
                    const portrait = portraitFile(echo.portrait);
                    return (
                      <li key={echo.id} className={`sage-echo-card ${!completed ? 'is-ready' : ''}`}>
                        {portrait && (
                          <img
                            className="sage-echo-avatar"
                            src={import.meta.env.BASE_URL + portrait}
                            alt={echo.sageName}
                            loading="lazy"
                          />
                        )}
                        <div className="sage-echo-body">
                          <div className="sage-echo-title">
                            <strong>{echo.title}</strong>
                            <small>{echo.sageName} · {echo.sageTitle}</small>
                          </div>
                          <p>{echo.teaser}</p>
                          {chosen && <small className="sage-echo-picked">已择「{chosen.label}」· {STORY_AXIS_LABELS[chosen.axis].short}</small>}
                        </div>
                        <ActionForgeButton
                          redDot={!completed} tone={completed ? 'jade' : 'gold'}
                          onClick={() => setTheatre({ kind: 'sage', echoId: echo.id })}
                        >
                          {completed ? '重温' : '拆阅'}
                        </ActionForgeButton>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })()}
          <ul className="sheet-list story-side-list num-tabular">
            {sideQuests.map(q => {
              const done = q.claimed >= q.goals.length;
              const target = done ? q.goals[q.goals.length - 1] : q.goals[q.claimed];
              const [rewardKind] = q.reward;
              const rewardVisible = rewardKind === 'relic' ||
                state.unlockedSystems.includes(rewardKind === 'curio' ? 'codex' : 'talents');
              const final=q.claimed+1>=q.goals.length;
              const prizeKind=final&&rewardKind!=='points'?(rewardKind==='core'?'star-core':rewardKind):'resource';
              const prizeId=final?rewardKind==='points'?'talentPoints':String(q.reward[1]):'spiritStones';
              const prizeName=final?(rewardVisible?sideRewardText(q.reward):'终赏'):'灵石';
              const amount=(q.claimed+1)*100;
              const route = explicit({kind:'side',id:q.id});
              return (
                <li key={q.id} className="quest-card">
                  <div className="story-side-copy">
                    <div className="story-side-head">
                      <strong>{q.name}</strong>
                      {!done && <small>{q.claimed + 1}/{q.goals.length} 阶</small>}
                    </div>
                    <p><RichRuleText text={`${SIDE_HINT[q.metric]} ${Math.min(q.current, target)}/${target}`} /></p>
                    <Meter value={q.current} total={target} label={q.name}/>
                    {rewardVisible && <small><RichRuleText tone="gain">终赏 · {sideRewardText(q.reward)}</RichRuleText></small>}
                  </div>
                  {!done&&<LootGrid columns={1} items={[{id:q.id,name:prizeName,short:final?'终赏':'灵石',badge:final?undefined:'×'+amount,
                    rank:final?'mythic':'rare',icon:final&&!rewardVisible?'？':<ItemMark id={prizeId} kind={prizeKind} size={28}/>,detail:<p>{q.name} · {final?prizeName:'灵石 ×'+amount+'，悟道点 +1。可用于强化器物和点亮天赋。'}</p>}]}/>}
                  {done?<Check aria-label="已完成"/>:q.ready?
                    <ActionForgeButton className="ui-ready" redDot onClick={()=>{if(state.claimSideQuestStage(q.id))inkSynth.playBreakthrough()}}>领赏</ActionForgeButton>:
                    <ActionForgeButton tone="jade" disabled={!route||route.status==='wait'} aria-label={route?destination(route):'尚未开启'} onClick={()=>route&&jump(route)}>前往</ActionForgeButton>}
                </li>
              );
            })}
            {!sideQuests.length && <li>修为精进后，山中自有奇闻。</li>}
          </ul>
        </div>
      ) : activeTab==='dao' ? (
        <>
          <ul className="sheet-list sb-dao-list">
            {visibleDaos.sort((a, b) => Number(daoTierStatus(state,b).ready) - Number(daoTierStatus(state,a).ready) || Number(b === pinned) - Number(a === pinned)).map(id => {
              const { tier: rawTier, ready, system } = daoTierStatus(state, id);
              const mastery = readDaoMasteryView(state, id);
              const tier = state.grandTowerScale === 600 ? mastery.effectiveTier : rawTier;
              const tracked = id === pinned;
              const def = DAO_LADDER[id];
              const nextTierRow = tier < def.maxTier ? def.tiers[tier] : null;
              const summaryText = nextTierRow
                ? (daoTierCopy(id, (tier + 1) as DaoTargetTier) ?? `下一阶 **${nextTierRow[0]}**：${nextTierRow[2]}${nextTierRow[3] ? `；晋阶解锁 ++${nextTierRow[3]}++。` : '。'}`)
                : `此道已臻 **${def.maxTier} 阶圆满**，${practiceStatus(state, id)}。`;
              return (
                <li key={id} className={`dao-scroll-row sb-dao-card ${ready ? 'is-ready' : ''} ${tracked ? 'is-tracked' : ''}`}>
                  <div className="sb-dao-top">
                    <DaoEmblemIcon daoId={id} size={42} className="sb-dao-emblem" />
                    <div className="sb-dao-meta">
                      <div className="sb-dao-head">
                        <strong>{def.name}</strong>
                        <span className="sb-dao-tier-pill">{tier ? `${tier}/${def.maxTier} 阶` : DAO_ORDINALS[0]}</span>
                        {ready && <span className="sb-dao-ready-pill">可升阶</span>}
                      </div>
                      <p className="sb-dao-desc">
                        <StoryRichText text={summaryText} />
                      </p>
                    </div>
                  </div>
                  <div className="dao-scroll-actions sb-dao-actions">
                    <button
                      type="button"
                      className={`sb-dao-track-btn ${tracked ? 'is-active' : ''}`}
                      aria-pressed={tracked}
                      onClick={() => state.trackDao(tracked ? null : id)}
                    >
                      {tracked ? '取消追踪' : '追踪'}
                    </button>
                    <div className="sb-dao-cta-group">
                      {tracked && state.unlockedSystems.includes(system) && (
                        <button type="button" className="ink-action sb-dao-go-btn" onClick={() => navigateTo(system)}>
                          去修行
                        </button>
                      )}
                      <ActionForgeButton
                        tone={ready ? 'gem' : 'gold'}
                        redDot={ready}
                        onClick={() => openSheet(daoSheetId(id))}
                      >
                        {ready ? '立即升阶' : '看阶碑'}
                      </ActionForgeButton>
                    </div>
                  </div>
                </li>
              );
            })}
            {!visibleDaos.length && <li>开启经脉后可在这里追踪修行。</li>}
          </ul>
          {(clueDaos.length > 0 || clues.length > 0) && <>
            <h3>机缘线索</h3>
            {clueDaos.length > 0 && <p>{clueDaos.map(id => `${DAO_LADDER[id].name} ${daoPity(state, id)}/3`).join(' · ')}</p>}
            <ul className="sheet-list">
              {clues.sort((a, b) => Number(b.dao === state.trackedDaoId) - Number(a.dao === state.trackedDaoId))
                .map(clue => <DaoClueRow key={`${clue.dao}:${clue.source}`} clue={clue} showPity={false} />)}
            </ul>
          </>}
        </>
      ) : <div>
        <h3>仙山追踪 · {trackingLabel}</h3>
        <div className="ui-tiles">{TRACKS.filter(([id]) => id === 'main' || id === 'off' || id === 'gates' ||
          (id === 'dao' ? !!state.trackedDaoId : state.unlockedSystems.includes(id))).map(([id, label]) =>
          <button key={id}
            aria-pressed={tracking === id} onClick={() => track(id)}>{label}</button>)}</div>
      </div>}
      {theatre && (
        <StoryTheatreModal
          target={theatre}
          onClose={() => {
            if (theatre.kind === 'main' && theatre.act === 'climax' && !chapter.choice && useGameStore.getState().storyChoices[chapter.id]) setTab('now');
            setTheatre(null);
          }}
          onStartStoryDuel={(id) => {
            setTheatre(null);
            onStartStoryDuel(id);
          }}
        />
      )}
    </InkSheet>
  );
}
