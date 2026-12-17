import { practiceStatus } from '../../engine/practice';
import { TermText } from '../glossary/TermText';
import { ABYSS_START } from '../../data/abyss';
import { checkpointUnlocked } from '../../engine/combat/runRules';
import { SINGULARITIES } from '../../data/singularities';
import { DAO_CLUE_TIERS, DAO_IDS, DAO_LADDER, DAO_ORDINALS } from '../../data/daoLadder';
import { daoPity, daoTier, daoTierStatus } from '../../engine/daoLadderEngine';
import { daoSheetId } from '../layout/SingularityEntry';
import { sideQuestRoute, storyGoalRoute } from '../layout/sceneRouting';
import { type Tracking, useViewSelection, useSceneUi } from '../layout/SceneUi';
import { RichRuleText } from '../glossary/RichRuleText';
import { DaoClueRow } from './DaoClueRow';
import { ArrowRight, Check, Compass, ScrollText, Sparkles, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { CURIO_MAP } from '../../data/curios';
import { type StoryChapterId } from '../../data/mainQuest';
import { getRealmByIndex } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { SIDE_QUESTS, type SideReward } from '../../data/sideQuests';
import { STAR_CORE_MAP } from '../../data/starCores';
import { sideQuestView, storyChaptersView } from '../../engine/questEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { InkSheet } from './InkSheet';

const TRACKS: [Tracking, string][] = [['main','主线'], ['gates','破境'], ['combat','锁妖塔'], ['gear','装备'], ['sect','宗门'], ['prestige','传承'], ['dao','大道升阶'], ['off','自由修行']];
const CHAPTER_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'] as const;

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
    (q.metric !== 'depth' || checkpointUnlocked(ABYSS_START, state.bestTowerWave) || q.current >= ABYSS_START));
  const visibleDaos = DAO_IDS.filter((id) => (state.unlockedSystems.includes(SINGULARITIES[id].system) || (id === 'sect_court' && state.unlockedSystems.includes('clones'))) &&
    (id !== 'gear_soul' || state.realmIndex >= 2) && (id !== 'market_tycoon' || state.realmIndex >= 4));
  const clueDaos = visibleDaos.filter((id) => DAO_CLUE_TIERS[id].some((tier) => tier === daoTier(state, id) + 1));
  const clues = state.daoClues.filter(({ dao }) => visibleDaos.includes(dao));

  const defaultChapter = chapters.find((c) => !c.won)?.id ?? chapters[chapters.length - 1].id;
  const [tab, setTab] = useViewSelection<'main' | 'side' | 'dao'>('scroll-tab', 'main');
  const [selectedId, setSelectedId] = useViewSelection<StoryChapterId>('chapter', defaultChapter);

  const chapterIndex = Math.max(0, chapters.findIndex((c) => c.id === selectedId));
  const chapter = chapters[chapterIndex] ?? chapters[0];
  const readySides = sideQuests.filter(q => q.ready);
  const sideReadyCount = readySides.length;
  const mainActionableCount = chapters.filter((c) => (c.ready && !c.choice) || c.challengeReady).length;

  const nextStep = chapter.steps.find(step => !step.completed && state.unlockedSystems.includes(step.system));
  const pinned = tracking === 'dao' ? state.trackedDaoId : null;
  const trackingLabel = pinned ? DAO_LADDER[pinned].name : TRACKS.find(([id]) => id === tracking)?.[1];

  function chapterEnd() {
    return <>
      <div className="story-choice-grid">
        {(['resolve', 'mercy'] as const).map(key => {
          const opt = chapter.choices[key];
          const picked = chapter.choice === key;
          const available = opt.type === 'supplies' || state.unlockedSystems.includes(opt.type === 'core' ? 'talents' : 'codex');
          const reward = !available ? '破境后揭晓' : opt.type === 'core'
            ? STAR_CORE_MAP[opt.reward].name : opt.type === 'curio' ? CURIO_MAP[opt.reward].name :
              [opt.essence && `器魄 ×${opt.essence}`, opt.grass && `青灵草 ×${opt.grass}`,
                opt.dew && `凝露 ×${opt.dew}`, `灵石 ×${opt.stones}`].filter(Boolean).join(' · ');
          const canChoose = available && chapter.ready && !chapter.choice;
          return (
            <button key={key} type="button" disabled={!canChoose}
              className={`ink-action story-choice-btn ${picked ? 'is-picked' : canChoose ? 'is-open' : ''}`}
              style={{ ...leaf, background: canChoose || picked ? '#6fd8b412' : 'none' }}
              onClick={() => { if (state.chooseStoryPath(chapter.id, key)) inkSynth.playChime(5); }}>
              <strong>{picked && '✓ '}{opt.title.split('·')[0]}</strong>
              <small><RichRuleText text={reward} /></small>
            </button>
          );
        })}
      </div>
      <div className="story-boss-box" style={{ border: 0 }}>
        <div className="story-boss-copy">
          <strong>{chapter.opponent.name}</strong>
          <p style={muted}>{chapter.opponent.openingLine}</p>
          <small className="num-tabular">
            <RichRuleText text={`胜得悟道点 +2 · 灵石 +${formatNumber(Math.floor(90 * 1.8 ** chapter.realm))}`} />
          </small>
        </div>
        {chapter.challengeReady && (
          <button type="button" className="ink-primary glow-gold-ready" style={{ minHeight: 44 }}
            onClick={() => onStartStoryDuel(chapter.id)}>
            <Swords size={14} aria-hidden="true" />迎战宿敌
          </button>
        )}
      </div>
    </>;
  }

  return (
    <InkSheet id="shell:story" title="长生仙途录">
      <div className="story-sheet-tabs" role="group" aria-label="切换仙途录分卷" style={{ margin: 0 }}>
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
          aria-pressed={tab === 'dao'} onClick={() => setTab('dao')}>道途线索</button>
      </div>

      {tab === 'main' ? (
        <div className="story-main-body" style={{ minWidth: 0 }}>
          <div ref={horizontalWheelRef} className="story-chapter-strip"
            style={{ display: 'grid', gap: 0, gridTemplateColumns: 'repeat(auto-fit,minmax(264px,1fr))' }} role="group" aria-label="选择章节" data-local-scroll>
            {/* One row on a wide scroll, two complete rows on a phone. No clipped 十一 / 十二. */}
            {[0, 6].map(start => (
              <div key={start} style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(44px, 1fr))' }}>
                {chapters.slice(start, start + 6).map((ch, offset) => {
                  const idx = start + offset;
                  const active = ch.id === chapter.id;
                  const actionable = (ch.ready && !ch.choice) || ch.challengeReady;
                  return (
                    <button key={ch.id} type="button" aria-pressed={active}
                      aria-label={`第${CHAPTER_NUMS[idx]}章 · ${ch.name}${ch.won ? '，已完成' : actionable ? '，可继续' : ''}`}
                      className={`ink-action story-ch-pill ${ch.won ? 'is-won' : actionable ? 'is-ready' : ''}`}
                      style={{ ...(active ? page : leaf), padding: 0, justifyContent: 'center',
                        color: active ? page.color : ch.won ? '#6fd8b4' : actionable ? '#f0c475' : '#c2bab0' }}
                      onClick={() => setSelectedId(ch.id)}>
                      {CHAPTER_NUMS[idx]}{ch.won && <Check size={11} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <section className="story-chapter-card" style={{ border: 0, background: 'none', padding: '.3rem .2rem' }}>
            <header className="story-chapter-head">
              <div>
                <h3>{chapter.name}</h3>
                <p className="story-epigraph" style={muted}>{chapter.epigraph}</p>
              </div>
              <span style={{ color: '#a3dac7', fontSize: '.84rem' }}>
                {chapter.won ? '本章已过' : state.realmIndex < chapter.realm ?
                  `需${getRealmByIndex(chapter.realm).name}` :
                  `${chapter.steps.filter(step => step.completed).length} / ${chapter.steps.length}`}
              </span>
            </header>
            <ul className="story-goal-list num-tabular">
              {chapter.steps.map(step => {
                const canJump = !step.completed && state.unlockedSystems.includes(step.system);
                const next = nextStep === step && !chapter.won;
                return (
                  <li key={step.id} className={step.completed ? 'is-done' : ''}
                    style={{ background: next ? 'linear-gradient(90deg,#d8b05f1a,transparent)' : 'none', padding: '.15rem 0 .15rem .4rem' }}>
                    <span className="story-goal-mark">
                      {step.completed ? <Check size={15} aria-label="已完成" /> : <span aria-hidden="true">{next ? '◆' : '·'}</span>}
                    </span>
                    <span className="story-goal-title"><RichRuleText text={step.title} /></span>
                    {!step.completed && (
                      <div className="story-goal-right">
                        {step.target > 1 && <RichRuleText tone="number">{step.current}/{step.target}</RichRuleText>}
                        {canJump && <button type="button" aria-label={`前往：${step.title}`}
                          className={`${next ? 'ink-primary' : 'ink-action'} story-jump-btn`}
                          style={next ? { minWidth: 58, minHeight: 44 } : leaf}
                          onClick={() => followGuide(storyGoalRoute(state, step.id))}>
                          前往 <ArrowRight size={12} aria-hidden="true" />
                        </button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {chapter.ready && !chapter.won ? (
              <div className="story-choice-box">
                <strong>{chapter.choice ? '已领赏' : '挑一份奖励，再战宿敌'}</strong>
                {chapterEnd()}
              </div>
            ) : (
              <details key={chapter.id}>
                <summary style={fold}>{chapter.won ? '回看奖励与宿敌' : '完成后可选一份奖励，再战宿敌'}</summary>
                {chapterEnd()}
              </details>
            )}
          </section>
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
                    <button type="button" className="ink-action" style={leaf} onClick={() => followGuide(sideQuestRoute(state, q.metric))}>
                      前往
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
                      <button className="ink-action" style={leaf} onClick={() => navigateTo(system)}>前往</button>}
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
