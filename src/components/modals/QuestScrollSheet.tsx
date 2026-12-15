import { practiceStatus } from '../../engine/practice';
import { TermText } from '../glossary/TermText';
import { ABYSS_START } from '../../data/abyss';
import { checkpointUnlocked } from '../../engine/combat/runRules';
import { SINGULARITIES } from '../../data/singularities';
import { DAO_CLUE_TIERS, DAO_IDS, DAO_LADDER, DAO_ORDINALS } from '../../data/daoLadder';
import { daoDots, daoPity, daoTier, daoTierStatus } from '../../engine/daoLadderEngine';
import { daoSheetId } from '../layout/SingularityEntry';
import { sideQuestRoute, storyGoalRoute } from '../layout/sceneRouting';
import { type Tracking, useViewSelection, useSceneUi } from '../layout/SceneUi';
import { CueText } from '../visuals/CueText';
import { DaoClueRow } from './DaoClueRow';
import { ArrowRight, Check, Compass, ScrollText, Sparkles, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { CURIO_MAP } from '../../data/curios';
import { type HeartChoice, type StoryChapterId } from '../../data/mainQuest';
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

interface QuestScrollSheetProps {
  onStartStoryDuel: (id: StoryChapterId) => void;
}

export function QuestScrollSheet({ onStartStoryDuel }: QuestScrollSheetProps) {
  const state = useGameStore();
  const { openSheet, navigateTo, followGuide, tracking, track } = useSceneUi();
  const chapters = storyChaptersView(state);
  const sideQuests = sideQuestView(state).filter((q) => state.unlockedSystems.includes(SIDE_SYSTEM[q.metric]) &&
    (q.metric !== 'depth' || checkpointUnlocked(ABYSS_START, state.bestTowerWave) || q.current >= ABYSS_START));
  const hiddenSideCount = SIDE_QUESTS.length - sideQuests.length;
  const visibleDaos = DAO_IDS.filter((id) => (state.unlockedSystems.includes(SINGULARITIES[id].system) || (id === 'sect_court' && state.unlockedSystems.includes('clones'))) &&
    (id !== 'gear_soul' || state.realmIndex >= 2) && (id !== 'market_tycoon' || state.realmIndex >= 4));
  const clueDaos = visibleDaos.filter((id) => DAO_CLUE_TIERS[id].some((tier) => tier === daoTier(state, id) + 1));
  const clues = state.daoClues.filter(({ dao }) => visibleDaos.includes(dao));

  const defaultChapter = chapters.find((c) => !c.won)?.id ?? chapters[chapters.length - 1].id;
  const [tab, setTab] = useViewSelection<'main' | 'side' | 'dao'>('scroll-tab', 'main');
  const [selectedId, setSelectedId] = useViewSelection<StoryChapterId>('chapter', defaultChapter);

  const chapterIndex = Math.max(0, chapters.findIndex((c) => c.id === selectedId));
  const chapter = chapters[chapterIndex] ?? chapters[0];
  const sideReadyCount = sideQuests.filter((q) => q.ready).length;
  const mainActionableCount = chapters.filter((c) => (c.ready && !c.choice) || c.challengeReady).length;

  function handleChoose(choice: HeartChoice) {
    if (state.chooseStoryPath(chapter.id, choice)) {
      inkSynth.playChime(5);
    }
  }

  return (
    <InkSheet
      id="shell:story"
      title="长生仙途录"
      eyebrow={`正传 ${chapters.filter((c) => c.won).length}/12 章 · 奇闻 ${sideQuests.filter((q) => q.claimed >= q.goals.length).length}/${sideQuests.length} 卷`}
    >
      <details className="track-options">
        <summary>仙山追踪 · {tracking === 'dao' && state.trackedDaoId ? DAO_LADDER[state.trackedDaoId].name : TRACKS.find(([id]) => id === tracking)?.[1]}</summary>
        <div className="sheet-actions">{TRACKS.filter(([id]) => id === 'main' || id === 'off' || id === 'gates' ||
          (id === 'dao' ? !!state.trackedDaoId : state.unlockedSystems.includes(id))).map(([id, label]) =>
          <button key={id} className="ink-action" aria-pressed={tracking === id} onClick={() => track(id)}>{label}</button>)}</div>
      </details>
      <div className="story-sheet-tabs" role="group" aria-label="切换仙途录分卷">
        <button type="button" className="ink-action" aria-pressed={tab === 'main'} onClick={() => setTab('main')}>
          <ScrollText size={14} aria-hidden="true" />
          主线{mainActionableCount > 0 ? ` (${mainActionableCount})` : ''}
        </button>
        <button type="button" className="ink-action" aria-pressed={tab === 'side'} onClick={() => setTab('side')}>
          <Compass size={14} aria-hidden="true" />
          支线{sideReadyCount > 0 ? ` (${sideReadyCount})` : ''}
        </button>
        <button type="button" className="ink-action" aria-pressed={tab === 'dao'} onClick={() => setTab('dao')}>
          道途线索
        </button>
      </div>

      {tab === 'main' ? (
        <div className="story-main-body">
          <div ref={horizontalWheelRef} className="story-chapter-strip" role="group" aria-label="选择章节" data-local-scroll>
            {chapters.map((ch, idx) => {
              const active = ch.id === chapter.id;
              const actionable = (ch.ready && !ch.choice) || ch.challengeReady;
              return (
                <button
                  key={ch.id}
                  type="button"
                  aria-pressed={active}
                  className={`ink-action story-ch-pill ${ch.won ? 'is-won' : actionable ? 'is-ready' : ''}`}
                  onClick={() => setSelectedId(ch.id)}
                >
                  <span>第{CHAPTER_NUMS[idx]}章</span>
                  {ch.won && <Check size={11} aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <section className="story-chapter-card">
            <header className="story-chapter-head">
              <div>
                <h3>第{CHAPTER_NUMS[chapterIndex]}章 · {chapter.name}</h3>
                <p className="story-epigraph">「{chapter.epigraph}」</p>
              </div>
              <span className={`ink-tag ${chapter.won ? 'ink-tag-jade' : state.realmIndex >= chapter.realm ? 'ink-tag-gold' : ''}`}>
                {chapter.won ? '本章圆满' : getRealmByIndex(chapter.realm).name}
              </span>
            </header>

            <ul className="story-goal-list num-tabular">
              {chapter.steps.map((step) => {
                const canJump = !step.completed && state.unlockedSystems.includes(step.system);
                return (
                  <li key={step.id} className={step.completed ? 'is-done' : ''}>
                    <span className="story-goal-mark" aria-hidden="true">
                      {step.completed ? <Check size={13} /> : '○'}
                    </span>
                    <span className="story-goal-title"><CueText text={step.title} /></span>
                    {step.completed ? (
                      <strong className="is-done">已成</strong>
                    ) : (
                      <div className="story-goal-right">
                        <small>{Math.min(step.current, step.target)}/{step.target}</small>
                        {canJump && (
                          <button type="button" className="ink-action story-jump-btn" onClick={() => followGuide(storyGoalRoute(state, step.id))}>
                            前往<ArrowRight size={11} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="story-choice-box">
              <div className="story-subhead">
                <strong>道心抉择</strong>
                <small>{chapter.choice ? '已定本心' : chapter.ready ? '二选一赐宝' : '完成本章步点后启'}</small>
              </div>
              <div className="story-choice-grid">
                {(['resolve', 'mercy'] as const).map((key) => {
                  const opt = chapter.choices[key];
                  const picked = chapter.choice === key;
                  const available = opt.type === 'supplies' || state.unlockedSystems.includes(opt.type === 'core' ? 'talents' : 'codex');
                  const rewardName = !available ? '破境后揭晓' : opt.type === 'core'
                    ? `星核 · ${STAR_CORE_MAP[opt.reward].name}`
                    : opt.type === 'curio' ? `奇珍 · ${CURIO_MAP[opt.reward].name}`
                    : [
                      opt.essence && `器魄 ×${opt.essence}`, opt.grass && `青灵草 ×${opt.grass}`,
                      opt.dew && `岁月凝露 ×${opt.dew}`, `灵石 ×${opt.stones}`,
                    ].filter(Boolean).join(' · ');
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!available || !chapter.ready || !!chapter.choice}
                      className={`ink-action story-choice-btn ${picked ? 'is-picked' : chapter.ready && !chapter.choice ? 'is-open' : ''}`}
                      onClick={() => handleChoose(key)}
                    >
                      <strong>{opt.title}</strong>
                      <small>{rewardName}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="story-boss-box">
              <div className="story-boss-copy">
                <strong>章末宿敌 · {chapter.opponent.name}</strong>
                <p>「{chapter.opponent.openingLine}」</p>
                <small className="num-tabular">
                  胜赏：悟道点 +2 · 灵石 +{formatNumber(Math.floor(90 * 1.8 ** chapter.realm))}
                </small>
              </div>
              {chapter.won ? (
                <span className="ink-tag ink-tag-jade">宿敌已伏</span>
              ) : (
                <button
                  type="button"
                  className={chapter.challengeReady ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                  disabled={!chapter.challengeReady}
                  onClick={() => onStartStoryDuel(chapter.id)}
                >
                  <Swords size={14} aria-hidden="true" />
                  {chapter.challengeReady ? '迎战宿敌' : chapter.ready ? '先择道心' : '未至终战'}
                </button>
              )}
            </div>
          </section>
        </div>
      ) : tab === 'side' ? (
        <>
          <ul className="sheet-list story-side-list num-tabular">
            {sideQuests.map((q) => {
              const done = q.claimed >= q.goals.length;
              const target = done ? q.goals[q.goals.length - 1] : q.goals[q.claimed];
              const canJump = !done && !q.ready;
              const [rewardKind] = q.reward;
              const rewardVisible = rewardKind === 'relic' ||
                state.unlockedSystems.includes(rewardKind === 'curio' ? 'codex' : 'talents');
              return (
                <li key={q.id} className={`story-side-row ${done ? 'is-done' : q.ready ? 'is-ready' : ''}`}>
                  <div className="story-side-copy">
                    <div className="story-side-head">
                      <strong>{q.name}</strong>
                      <span className={`ink-tag ${done ? 'ink-tag-jade' : q.ready ? 'ink-tag-gold' : ''}`}>
                        {done ? '已圆满' : `第 ${q.claimed + 1}/${q.goals.length} 阶`}
                      </span>
                    </div>
                    <p>
                      <CueText text={`${SIDE_HINT[q.metric]}：${Math.min(q.current, target)} / ${target}${rewardVisible ? ` · 终赏 ${sideRewardText(q.reward)}` : ''}`} />
                    </p>
                  </div>
                  {done ? (
                    <Check size={15} className="story-side-check" aria-label="已完成" />
                  ) : q.ready ? (
                    <button
                      type="button"
                      className="ink-primary"
                      onClick={() => {
                        if (state.claimSideQuestStage(q.id)) inkSynth.playBreakthrough();
                      }}
                    >
                      <Sparkles size={13} aria-hidden="true" />领赏
                    </button>
                  ) : canJump ? (
                    <button type="button" className="ink-action" onClick={() => followGuide(sideQuestRoute(state, q.metric))}>
                      前往
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {hiddenSideCount > 0 && <p className="progression-whisper is-inline">尚有 {hiddenSideCount} 卷奇闻随破境渐启</p>}
        </>
      ) : (
        <>
          <ul className="sheet-list">
            {visibleDaos.sort((a, b) => Number(tracking === 'dao' && b === state.trackedDaoId) - Number(tracking === 'dao' && a === state.trackedDaoId)).map((id) => {
              const { tier, next, ready, system } = daoTierStatus(state, id);
              const current = tier > 0 ? DAO_LADDER[id].tiers[tier - 1][0] : DAO_ORDINALS[0];
              const tracked = tracking === 'dao' && state.trackedDaoId === id;
              return (
                <li key={id} className={`dao-scroll-row ${ready && tracked ? 'is-ready' : ''}`}>
                  <div>
                    <strong>{DAO_LADDER[id].name} · {current} <span aria-label={DAO_ORDINALS[tier]}>{daoDots(tier, DAO_LADDER[id].maxTier)}</span></strong>
                    <p>{practiceStatus(state,id)}</p>
                    {next && <details className="practice-note" open={tracked || undefined}>
                      <summary>下一阶 · {next[0]}</summary>
                      <TermText text={next[2]}/>
                      {next[3] && <p>得 · {next[3]}</p>}
                    </details>}
                  </div>
                  <div className="dao-scroll-actions">
                    {tracked && state.unlockedSystems.includes(system) && <button className="ink-action" onClick={() => navigateTo(system)}>前往</button>}
                    <button type="button" className={ready && tracked ? 'ink-action glow-gold-ready' : 'ink-action'}
                      onClick={() => openSheet(daoSheetId(id))}>
                      {ready ? '可破壁' : '看阶碑'}
                    </button>
                    <button type="button" className="ink-action" aria-pressed={tracked}
                      onClick={() => { state.trackDao(tracked ? null : id); }}>{tracked ? '已追踪' : '追踪'}</button>
                  </div>
                </li>
              );
            })}
          </ul>
          {(clueDaos.length > 0 || clues.length > 0) && <>
            <h3>机缘线索</h3>
            {clueDaos.length > 0 && <p>{clueDaos.map((id) => `${DAO_LADDER[id].name} ${daoPity(state, id)}/3`).join(' · ')}</p>}
            <ul className="sheet-list">
              {clues.sort((a, b) => Number(b.dao === state.trackedDaoId) - Number(a.dao === state.trackedDaoId))
                .map((clue) => <DaoClueRow key={`${clue.dao}:${clue.source}`} clue={clue} showPity={false} />)}
            </ul>
          </>}
        </>
      )}
    </InkSheet>
  );
}
