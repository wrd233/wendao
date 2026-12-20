import { BridgeView } from '../BridgeView';
import { ItemMark } from '../ItemMark';
import { journey as guide } from '../journeySession';
import { practiceStatus } from '../../engine/practice';
import { TermText } from '../glossary/TermText';
import { ABYSS_START } from '../../data/abyss';
import { checkpointUnlocked } from '../../engine/combat/runRules';
import { SINGULARITIES } from '../../data/singularities';
import { DAO_CLUE_TIERS, DAO_IDS, DAO_LADDER, DAO_ORDINALS } from '../../data/daoLadder';
import { daoPity, daoTier, daoTierStatus } from '../../engine/daoLadderEngine';
import { daoSheetId } from '../layout/SingularityEntry';
import { useState } from 'react';
import { type NextTarget, type NextDecision } from '../../engine/nextAction';
import { previewChapterReward, type RewardRequest } from '../../engine/chapterRewards';
import { useOpening } from '../opening';
import { destination, titleFor, detailFor, guideFor, rewardProblem } from '../nextStep';
import './questLeaf.css';
import { type Tracking, useSceneUi, useViewSelection } from '../layout/SceneUi';
import { RichRuleText } from '../glossary/RichRuleText';
import { DaoClueRow } from './DaoClueRow';
import { ArrowRight, Check, Compass, ScrollText, Sparkles, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { CURIO_MAP } from '../../data/curios';
import { type StoryChapterId } from '../../data/mainQuest';

import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { SIDE_QUESTS, type SideReward } from '../../data/sideQuests';
import { STAR_CORE_MAP } from '../../data/starCores';
import { readChapterLoot } from '../../engine/lootReceipt';
import { getItemIdentity } from '../../engine/itemCatalog';
import { recordStoryVictory, sideQuestView, storyChaptersView } from '../../engine/questEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';

import { InkSheet } from './InkSheet';

const TRACKS: [Tracking, string][] = [['main','主线'], ['gates','破境'], ['combat','锁妖塔'], ['gear','装备'], ['sect','宗门'], ['prestige','传承'], ['dao','大道升阶'], ['off','自由修行']];
const SIDE_SYSTEM: Record<(typeof SIDE_QUESTS)[number]['metric'], SystemId> = {
  fires: 'alchemy',
  qingming: 'gear',
  constellations: 'talents',
  jiuyou: 'gear',
  curios: 'codex',
  disciples: 'sect',
  meridians: 'meridian',
  veins: 'sect',
  journeys: 'clones',
  masters: 'arena',
  depth: 'combat',
  recipes: 'alchemy',
};

const SIDE_HINT: Record<(typeof SIDE_QUESTS)[number]['metric'], string> = {
  fires: '收服「五色异火」',
  qingming: '集齐「青冥剑君」套装件',
  constellations: '点亮「上古星宿」',
  jiuyou: '集齐「九幽万蛊」套装件',
  curios: '收集「稀世奇珍」',
  disciples: '招纳「宗门弟子」',
  meridians: '贯通「周天穴位」',
  veins: '占领「九州灵脉」',
  journeys: '完成「分身游历」',
  masters: '击败「天骄高手」',
  depth: '闯过「混沌深渊」层',
  recipes: '悟出「隐藏古丹方」',
};

function sideRewardText(reward: SideReward): string {
  const [kind, val] = reward;
  if (kind === 'core') return `星核 · ${STAR_CORE_MAP[val]?.name ?? val}`;
  if (kind === 'curio') return `奇珍 · ${CURIO_MAP[val]?.name ?? val}`;
  if (kind === 'relic') return `法宝 · ${RELIC_MAP[val]?.name ?? val}`;
  return `悟道点 +${val}`;
}

const leaf = { border: 0, background: 'none', boxShadow: 'none', padding: '.42rem .55rem', minWidth: 44, minHeight: 44 };
const page = { ...leaf, color: '#f0dcb0', boxShadow: 'inset 0 -2px #eac57b', background: 'linear-gradient(transparent,#d5aa5715)' };
const fold = { cursor: 'pointer', minHeight: 44, paddingBlock: '.65rem', color: '#aec9c0' };
const muted = { color: '#a6b6b3', fontSize: '.78rem', fontStyle: 'normal' };

interface QuestScrollSheetProps {
  onStartStoryDuel: (id: StoryChapterId) => void;
}

export function QuestScrollSheet({ onStartStoryDuel }: QuestScrollSheetProps) {
  const state = useGameStore();
  const { openSheet, navigateTo, followGuide, tracking, track } = useSceneUi();
  const chapters = storyChaptersView(state);
  const sideQuests = sideQuestView(state).filter((q) => state.unlockedSystems.includes(SIDE_SYSTEM[q.metric]) &&
    (q.metric !== 'depth' || checkpointUnlocked(ABYSS_START, state.bestTowerWave) || q.current >= ABYSS_START)).sort((a,b)=>Number(b.ready)-Number(a.ready)||Number(a.claimed>=a.goals.length)-Number(b.claimed>=b.goals.length));
  const visibleDaos = DAO_IDS.filter((id) => (state.unlockedSystems.includes(SINGULARITIES[id].system) || (id === 'sect_court' && state.unlockedSystems.includes('clones'))) &&
    (id !== 'gear_soul' || state.realmIndex >= 2) && (id !== 'market_tycoon' || state.realmIndex >= 4));
  const clueDaos = visibleDaos.filter((id) => DAO_CLUE_TIERS[id].some((tier) => tier === daoTier(state, id) + 1));
  const clues = state.daoClues.filter(({ dao }) => visibleDaos.includes(dao));

  const opening = useOpening();

  const home = guide.read({source:'home',tracking,opening});
  const [tab,setTab] = useViewSelection<'now'|'main'|'dao'|'side'>('scroll-tab','now');
  const [selectedId,setSelectedId] = useViewSelection<StoryChapterId|undefined>('scroll-chapter',undefined);
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const missing = chapters[0].steps.filter(step=>!step.completed);
  const breathOnly = tracking==='main' && !chapters[0].won && missing.length===1 && missing[0].id==='meditate';
  const primary = breathOnly ? guide.read({source:'chapter', target:{kind:'chapter',id:chapters[0].id},opening}).primary : home.primary;
  const later = primary && (primary.status==='claim'||primary.reason==='chapter-boss') &&
    home.offers.available.find(({target})=>target.kind===primary.target.kind &&
      'id' in target && 'id' in primary.target && target.id===primary.target.id);
  const currentId = primary?.target.kind === 'chapter' ? primary.target.id : undefined;
  const chapter = chapters.find(c=>c.id === (tab==='main' ? selectedId ?? currentId : currentId))
    ?? chapters.find(c=>!c.won) ?? chapters[chapters.length-1];
  const explicit = (target: NextTarget) => guide.read({source:'chapter',target,opening}).primary;
  const decision = tab === 'main' ? explicit({kind:'chapter',id:chapter.id}) : primary;
  const trial = tab==='main' ? explicit({kind:'trial'}) : null;
  const completed = chapter.steps.filter(s=>s.completed);
  const showReward = tab === 'main' || (tab === 'now' && currentId === chapter.id);
  const readySides = sideQuests.filter(q => q.ready);
  const sideReadyCount = readySides.length;
  const mainActionableCount = chapters.filter((c) => (c.ready && !c.choice) || c.challengeReady).length;

  async function settle(request: RewardRequest) {
    if (busy) return;
    setBusy(true);
    const result = await state.settleQuestReward(request, state.saveEpoch);
    if (useGameStore.getState().saveEpoch !== state.saveEpoch) { setBusy(false); setNotice('存档已更换，请重新查看。'); return; }
    setBusy(false);
    setNotice(result.ok ? '已收入行囊' : rewardProblem(result));
    if (result.ok) {
      inkSynth.playChime(5);
      if (request.kind === 'chapter') {
        setSelectedId(request.id);
        setTab('main');
      }
    }
  }

  function jump(d: NextDecision) {
    if (d.sheet === 'combat:prepare') followGuide(guideFor(d));
    else if (d.sheet) openSheet(d.sheet);
    else if (d.system && d.anchor) followGuide(guideFor(d));
    else if (d.system) navigateTo(d.system);
  }
  function action(d: NextDecision|null) {
    if (!d) return <p>{tracking==='off'?'自由修行中':'眼下没有紧要的事'}，可按心意翻阅各章。</p>;
    if (d.reason === 'fixed-reward') {
      const id = home.pending.fixed;
      if (id && id === (d.target.kind==='goal' ? d.target.id : d.step)) return <button className="ink-primary" disabled={busy} onClick={()=>settle({kind:'fixed',id})}>领取任务奖</button>;
    }
    if (d.choices || d.reason==='chapter-boss') return null;
    if (d.status==='wait' || d.status==='complete' || (!d.system && !d.sheet)) return <p>{d.reward ? rewardProblem(d.reward) : d.status==='complete' ? '已完成' : '暂不可做'}</p>;
    return <button className="ink-primary" onClick={()=>jump(d)}>{destination(d)} <ArrowRight size={15}/></button>;
  }

  const pinned = tracking === 'dao' ? state.trackedDaoId : null;
  const trackingLabel = pinned ? DAO_LADDER[pinned].name : TRACKS.find(([id]) => id === tracking)?.[1];

  function chapterEnd() {
    const award = chapter.challengeReady && readChapterLoot(state, recordStoryVictory(state, chapter.id), chapter.id);
    return <>
      <div className="story-choice-grid">
        {(['resolve', 'mercy'] as const).map(key => {
          const opt = chapter.choices[key];
          const picked = chapter.choice === key;
          const available = opt.type === 'supplies' || state.unlockedSystems.includes(opt.type === 'core' ? 'talents' : 'codex');
          const reward = !available ? '破境后揭晓' : opt.type === 'core'
            ? STAR_CORE_MAP[opt.reward].name : opt.type === 'curio' ? CURIO_MAP[opt.reward].name :
              <>
                {!!opt.essence && <span><ItemMark id="relicEssence" size={20}/>器魄 ×{opt.essence}</span>}
                {!!opt.grass && <span><ItemMark kind="herb" id="green_spirit_grass" size={20}/>青灵草 ×{opt.grass}</span>}
                {!!opt.dew && <span><ItemMark id="timeDew" size={20}/>凝露 ×{opt.dew}</span>}
                <span><ItemMark id="spiritStones" size={20}/>灵石 ×{opt.stones}</span>
              </>;
          const quote = previewChapterReward(state, chapter.id, key);
          const canChoose = !busy && quote.ok;
          return (
            <button key={key} type="button" disabled={!canChoose}
              className={`ink-action story-choice-btn ${picked ? 'is-picked' : canChoose ? 'is-open' : ''}`}
              style={{ ...leaf, background: canChoose || picked ? '#6fd8b412' : 'none' }}
              onClick={() => { void settle({kind:'chapter',id:chapter.id,choice:key}); }}>
              <strong>{picked && '✓ '}{opt.title.split('·')[0]}</strong>
              <small>{reward}</small>{!quote.ok && !chapter.choice && <small className="quest-block">{rewardProblem(quote)}</small>}
            </button>
          );
        })}
      </div>
      {chapter.choice && <div className="story-boss-box" style={{ border: 0 }}>
        <div className="story-boss-copy">
          <strong>{chapter.opponent.name}</strong>
          <details style={muted}><summary>听他怎么说</summary>{chapter.opponent.openingLine}</details>
          <small className="num-tabular">
            {award ? <RichRuleText text={'胜得' + award.amounts.map(a =>
              (getItemIdentity(a.kind,a.id)?.name ?? '奖励')+' +'+formatNumber(a.delta)).join(' · ')} /> : '宿敌已败'}
          </small>
        </div>
        {chapter.challengeReady && (
          <button type="button" className="ink-primary glow-gold-ready" style={{ minHeight: 44 }}
            onClick={() => onStartStoryDuel(chapter.id)}>
            <Swords size={14} aria-hidden="true" />迎战宿敌
          </button>
        )}
      </div>}
    </>;
  }

  return (
    <InkSheet id="shell:story" title="仙途录">
      <div className="story-sheet-tabs" role="group" aria-label="切换仙途录分卷" style={{ margin: 0,gridTemplateColumns:"repeat(4,1fr)" }}>
        <button type="button" className="ink-action" style={tab==='now'?page:leaf} aria-pressed={tab==='now'} onClick={()=>setTab('now')}>当前</button>
        <button type="button" className="ink-action" style={tab === 'main' ? page : leaf}
          aria-pressed={tab === 'main'} onClick={() => setTab('main')}>
          <ScrollText size={14} aria-hidden="true" />
          主线{mainActionableCount > 0 ? ` (${mainActionableCount})` : ''}
        </button>
        <button type="button" className="ink-action" style={tab === 'side' ? page : leaf}
          aria-pressed={tab === 'side'} onClick={() => setTab('side')}>
          <Compass size={14} aria-hidden="true" />
          支线{sideReadyCount > 0 ? ` (${sideReadyCount})` : ''}
        </button>
        <button type="button" className="ink-action" style={tab === 'dao' ? page : leaf}
          aria-pressed={tab === 'dao'} onClick={() => setTab('dao')}>道途</button>
      </div>

      {(tab === 'now' || tab === 'main') ? (
        <div className="story-main-body quest-leaf">
          {tab==='main' && <select aria-label="选择章节" value={chapter.id} onChange={e=>setSelectedId(e.target.value as StoryChapterId)}>
            {chapters.map(c=><option key={c.id} value={c.id}>{c.name}{c.won?' · 已完成':c.challengeReady?' · 可挑战':c.ready?' · 可选奖':''}</option>)}
          </select>}
          <section data-current-task={decision?.reason}>
            {decision && <>
              <h3>{titleFor(decision)}</h3>
              <small>{detailFor(decision) || (decision.anchor === 'breakthrough' && decision.status === 'ready'
                ? '条件已齐，回仙山点破境印。' : '')}</small>
            </>}
            {action(decision)}
            {tab==='now' && <BridgeView q={{view:'next'}}/>}
            {showReward && chapter.ready && chapterEnd()}
            {tab==='now' && later && <button className="ink-action" onClick={()=>{
              if(guide.defer(later.key))setNotice('本次暂缓，仍可在分卷查看。');
            }}>稍后再看</button>}
            <div role="status">{notice}</div>
            {tab==='now' && <button className="chapter-trace" onClick={()=>{setSelectedId(chapter.id);setTab('main')}}>
              {chapter.name} · {completed.length}/{chapter.steps.length}　看行迹 ›
            </button>}
          </section>
          {tab==='main' && <>
            {chapter.steps.filter(step=>!step.completed && step.id!==decision?.step).map(step=>
              <div className="quest-step" key={step.id}><span>{step.title}</span>
                {action(explicit({kind:'goal',id:step.id}))}
              </div>)}
            <details><summary>回顾 · 已做 {completed.length}/{chapter.steps.length}</summary>
              <p>{chapter.epigraph}</p>
              {completed.map(step=><div key={step.id} className="quest-step is-done"><span>{step.title}</span><Check size={15}/></div>)}
            </details>
          </>}
          {trial && trial.reason!=='trial-inactive' && <details>
            <summary>{titleFor(trial)} · {detailFor(trial)}</summary>
            {action(trial)}
          </details>}
          {home.pending.meditationCandidate && <details>
            <summary>旧档补领 · <ItemMark id="spiritStones" size={20}/>8 灵石</summary>
            <p>只补发未领的任务奖，章赏仍可另选。</p>
            <button className="ink-action" disabled={busy} onClick={()=>settle({kind:'mastered-meditation'})}>确认补领 8 灵石</button>
          </details>}
        </div>
      ) : tab === 'side' ? (
        <ul className="sheet-list story-side-list num-tabular">
          {sideQuests.map(q => {
            const done = q.claimed >= q.goals.length;
            const target = done ? q.goals[q.goals.length - 1] : q.goals[q.claimed];
            const [rewardKind] = q.reward;
            const rewardVisible = rewardKind === 'relic' ||
              state.unlockedSystems.includes(rewardKind === 'curio' ? 'codex' : 'talents');
            const first = q === readySides[0];
            const route = explicit({kind:'side',id:q.id});
            return (
              <li key={q.id} className={`story-side-row ${done ? 'is-done' : q.ready ? 'is-ready' : ''}`}
                style={{ border: 0, background: 'none', padding: '.55rem 0' }}>
                <div className="story-side-copy">
                  <div className="story-side-head">
                    <strong>{q.name}</strong>
                    {!done && <small>{q.claimed + 1}/{q.goals.length} 阶</small>}
                  </div>
                  <p><RichRuleText text={`${SIDE_HINT[q.metric]} ${Math.min(q.current, target)}/${target}`} /></p>
                  {rewardVisible && <small><RichRuleText tone="gain">终赏 · {sideRewardText(q.reward)}</RichRuleText></small>}
                </div>
                {done ? <Check size={15} className="story-side-check" aria-label="已完成" />
                  : q.ready ? (
                    <button type="button" className={first ? 'ink-primary' : 'ink-action'} style={first ? { minHeight: 44 } : leaf}
                      onClick={() => { if (state.claimSideQuestStage(q.id)) inkSynth.playBreakthrough(); }}>
                      <Sparkles size={13} aria-hidden="true" />领赏
                    </button>
                  ) : (
                    <button type="button" className="ink-action" style={leaf} disabled={!route || route.status==='wait'} onClick={() => route && jump(route)}>
                      {route && route.status!=='wait' ? destination(route) : '尚未开启'}
                    </button>
                  )}
              </li>
            );
          })}
          {!sideQuests.length && <li>修为精进后，山中自有奇闻。</li>}
        </ul>
      ) : (
        <>
          <ul className="sheet-list">
            {visibleDaos.sort((a, b) => Number(b === pinned) - Number(a === pinned)).map(id => {
              const { tier, next, ready, system } = daoTierStatus(state, id);
              const tracked = id === pinned;
              return (
                <li key={id} className={`dao-scroll-row ${ready && tracked ? 'is-ready' : ''}`}
                  style={{ border: 0, background: tracked ? 'linear-gradient(90deg,#6fd8b411,transparent)' : 'none' }}>
                  <div>
                    <strong>{DAO_LADDER[id].name} · {tier ? `${tier} 阶` : DAO_ORDINALS[0]}</strong>
                    <details className="practice-note" open={tracked || undefined}>
                      <summary style={fold}>{next ? `下一阶 · ${next[0]}` : '已圆满 · 修行近况'}</summary>
                      {next && <p><TermText text={next[2]} /></p>}
                      {next?.[3] && <p><RichRuleText tone="gain">开启 {next[3]}</RichRuleText></p>}
                      <small>{practiceStatus(state, id)}</small>
                    </details>
                  </div>
                  <div className="dao-scroll-actions">
                    {tracked && state.unlockedSystems.includes(system) &&
                      <button className="ink-action" style={leaf} onClick={() => navigateTo(system)}>去修行</button>}
                    <button type="button" className={ready && tracked ? 'ink-primary glow-gold-ready' : 'ink-action'}
                      style={ready && tracked ? { minHeight: 44 } : leaf} onClick={() => openSheet(daoSheetId(id))}>
                      {ready ? '可升阶' : '看阶碑'}
                    </button>
                    <button type="button" className="ink-action" style={{ ...leaf, color: tracked ? '#6fd8b4' : '#b7cac4' }}
                      aria-pressed={tracked} onClick={() => state.trackDao(tracked ? null : id)}>{tracked ? '取消追踪' : '追踪'}</button>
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
      )}
      <details className="track-options">
        <summary style={fold}>仙山追踪 · {trackingLabel}</summary>
        <div className="sheet-actions">{TRACKS.filter(([id]) => id === 'main' || id === 'off' || id === 'gates' ||
          (id === 'dao' ? !!state.trackedDaoId : state.unlockedSystems.includes(id))).map(([id, label]) =>
          <button key={id} className="ink-action" style={tracking === id ? page : leaf}
            aria-pressed={tracking === id} onClick={() => track(id)}>{label}</button>)}</div>
      </details>
    </InkSheet>
  );
}
