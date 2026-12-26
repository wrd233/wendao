import { closedDaoTrial, closedDaoTrialTitle, type ClosedDaoTrial } from '../../engine/daoExamEngine';
import { BossInsight } from '../layout/RetreatActions';
import { lazy, Suspense, useEffect, useState } from 'react';
import { DaoPressureBadge, DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { HERB_MAP } from '../../data/herbs';
import { STORY_CHAPTER_MAP, type StoryChapterId } from '../../data/mainQuest';
import { resolveStoryDuelOpponent } from '../../engine/storyJournalEngine';
import { StoryTheatreModal } from '../modals/StoryTheatreModal';
import { KARMA_REALM_MAP, hasKarmaClear, type KarmaRealmId } from '../../data/karmaRealms';
import { daoPressure, karmaBattleProfile } from '../../engine/karmaEngine';
import { rescueRewards } from '../../engine/rescueEngine';
import { cultivationOpponent, useGameStore, type CultivationDuelKind } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';

export function CultivationDuel({ kind, onExit }: { kind: CultivationDuelKind; onExit: () => void }) {
  const [run, setRun] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [opponent] = useState(() => cultivationOpponent(useGameStore.getState(), kind));
  const [pressure] = useState(() => daoPressure(opponent?.daoPressureTier ?? 0, karmaBattleProfile(useGameStore.getState())));
  const [event] = useState(() => useGameStore.getState().rescueEvent);
  const rescue = kind === 'rescue' && event ? rescueRewards(event) : null;
  const createDuel = useGameStore((state) => state.createCultivationDuel);
  const { returnToHub } = useSceneUi();
  const mirror = kind === 'mirror';
  useEffect(() => {
    if (!run) return;
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onExit();
    };
    window.addEventListener('keydown', exitOnEscape);
    return () => window.removeEventListener('keydown', exitOnEscape);
  }, [onExit, run]);
  if (!opponent) return null;
  const exit = onExit;
  return (
    <SceneFrame variant="arena" title={mirror ? '心魔破境擂台' : rescue ? '老祖降临' : '上界试仙台'} onBack={returnToHub} onInfo={() => setShowHelp(true)}>
      {run === 0 ? (
        <InkSheet id="arena:cultivation" title={rescue ? '禁地遇险' : opponent.name} eyebrow={opponent.title} onClose={exit}>
          <p>{mirror ? '心魔照见主修道法。胜后叩关，败可归山再备。' : rescue ? '同门被劫修截下。扫清险地，带同门归山。' : '守关仙尊立于云巅。胜则受封，仙阶道果永存。'}</p>
          {mirror && <BossInsight target="demon" index={useGameStore.getState().realmIndex + 1} />}
          {pressure.tier > 0 && <DaoPressureBadge pressure={pressure} showHint />}
          {(pressure.taunt || opponent.openingLine) && (
            <blockquote className="arena-taunt-quote">「{pressure.taunt ?? opponent.openingLine}」</blockquote>
          )}
          <ul className="sheet-list">{opponent.patterns.map((pattern) => <li key={pattern}>{DUEL_PATTERN_LABEL[pattern]}</li>)}</ul>
          <button className="ink-primary" onClick={() => setRun(1)}>{rescue ? '老祖救场' : '登台'}</button>
        </InkSheet>
      ) : (
        <DuelStage battleKey={`${opponent.id}-${run}`} paused={showHelp} manualOnly={kind !== 'rescue'} createEngine={(options) => createDuel(kind, options)}
          opponentName={opponent.name} opponentTitle={opponent.title}
          victoryStamp={mirror ? '斩妄' : rescue ? '护归' : '受封'} victoryHeadline={mirror ? '心魔已斩' : rescue ? '同门已护回' : '仙阶已立'}
          victoryBadges={rescue ? [`${HERB_MAP[rescue.herb].name} ×${rescue.baselineHerbs * 2}`, `${CAVE_BUILDING_MAP[rescue.blueprint].name}图 ×2`, `灵石 +${rescue.baselineStones * 2}`] : []} defeatTip="归山服丹、洗宝、布阵，或闭关淬体后再来。"
          exitLabel="收剑" onExit={exit} onRematch={() => setRun(run + 1)}
          onResult={(result) => {
            const state = useGameStore.getState();
            if (result === 'victory' && (state.tribulation || state.realmCelebration)) exit();
          }} />
      )}
      {showHelp && <InkSheet id="arena:cultivation-help" title="擂台要诀" onClose={() => setShowHelp(false)}>
        <ul className="sheet-list">
          <li>移动避弹。右键或 Shift 墨影闪避。</li>
          <li>Q 施展本命战技，E 弹开来袭剑气。空格消耗满怒打断蓄力。</li>
          <li>对手定力归零时，趁气海失守出手可造成双倍伤害。</li>
        </ul>
        <button className="ink-action" onClick={() => setShowHelp(false)}>收卷</button>
      </InkSheet>}
    </SceneFrame>
  );
}

const KARMA_CLEAR_BADGES: Record<KarmaRealmId, readonly string[]> = {
  sword_abyss: ['本命位 +20% · 淬锋 +2', '星核 · 剑魄星核', '破压底蕴 +0.8'],
  venom_chasm: ['异火仙品率翻倍', '战备神丹 +35%', '破压底蕴 +0.8'],
  five_ruins: ['先天地眼 +1', '奇观共鸣 +25%', '破压底蕴 +0.8'],
  thunder_pool: ['万象神铭出率翻倍', '天劫铭文 +25%', '破压底蕴 +0.8'],
  astral_palace: ['常驻星宿 +1 席', '悟道上限 +12', '破压底蕴 +0.8'],
};

export function KarmaDuel({ id, onExit }: { id: KarmaRealmId; onExit: () => void }) {
  const [run, setRun] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [snapshot] = useState(() => {
    const state = useGameStore.getState();
    const realm = KARMA_REALM_MAP[id];
    return {
      realm,
      firstClear: !hasKarmaClear(state, id),
      pressure: daoPressure(realm.opponent.daoPressureTier, karmaBattleProfile(state)),
    };
  });
  const createDuel = useGameStore((state) => state.createKarmaDuel);
  const { name, opponent, reward } = snapshot.realm;

  useEffect(() => {
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onExit();
    };
    window.addEventListener('keydown', exitOnEscape);
    return () => window.removeEventListener('keydown', exitOnEscape);
  }, [onExit]);

  return (
    <SceneFrame
      variant="arena"
      title={name}
      status={<DaoPressureBadge pressure={snapshot.pressure} />}
      onInfo={() => setShowHelp(true)}
    >
      <DuelStage
        battleKey={`${id}-${run}`}
        paused={showHelp}
        createEngine={(options) => createDuel(id, options)}
        opponentName={opponent.name}
        opponentTitle={name}
        opponentTag={snapshot.firstClear ? '首破秘境' : '再会老祖'}
        victoryStamp="破因果"
        victoryHeadline={snapshot.firstClear ? `${name} · 因果首破` : `再胜 ${opponent.name}`}
        victorySubline={snapshot.firstClear ? reward : '首破秘传已刻入历世道果碑。'}
        victoryBadges={snapshot.firstClear ? KARMA_CLEAR_BADGES[id] : ['因果重验 · 剑意愈澄']}
        defeatTip={
          snapshot.pressure.gap > 0
            ? `太古道压尚未崩碎（已聚 ${snapshot.pressure.power.toFixed(1)} / 需 ${snapshot.pressure.required.toFixed(1)}），历经轮回、秘境或试炼积蓄底蕴后再来破关。`
            : '归山调阵、服丹或寻宝升星后再来破关。'
        }
        exitLabel="返回因果秘境"
        onExit={onExit}
        onRematch={() => setRun(run + 1)}
      />
      {showHelp && <InkSheet id="arena:karma-help" title="守关要诀" onClose={() => setShowHelp(false)}>
        <p>飞剑自动出击。Q 释放战技，E 弹反。Shift 或右键闪避，空格释放神通。</p>
        <p>轮回、试炼和秘境首破都可累积破压底蕴，破去老祖太古道压。</p>
      </InkSheet>}
    </SceneFrame>
  );
}

export function StoryDuel({ chapterId, onExit }: { chapterId: StoryChapterId; onExit: () => void }) {
  const [run, setRun] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [showEpilogue, setShowEpilogue] = useState(false);
  const chapter = STORY_CHAPTER_MAP[chapterId];
  const createStoryDuel = useGameStore((state) => state.createStoryDuel);
  const { returnToHub } = useSceneUi();
  const [duelMeta] = useState(() => resolveStoryDuelOpponent(useGameStore.getState(), chapterId));

  useEffect(() => {
    if (!run) return;
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onExit();
    };
    window.addEventListener('keydown', exitOnEscape);
    return () => window.removeEventListener('keydown', exitOnEscape);
  }, [onExit, run]);

  if (!chapter) return null;
  const { opponent, mechanicTitle, mechanicHint, extraTag } = duelMeta;
  const stonesReward = Math.floor(90 * 1.8 ** chapter.realm);

  return (
    <SceneFrame variant="arena" title={`仙途宿敌 · ${chapter.name}`} onBack={returnToHub} onInfo={() => setShowHelp(true)}>
      {run === 0 ? (
        <InkSheet id="arena:story-duel" title={opponent.name} eyebrow={`正传宿敌 · ${chapter.name}${extraTag ? ` · ${extraTag}` : ''}`} onClose={onExit}>
          <blockquote className="arena-taunt-quote">「{opponent.openingLine}」</blockquote>
          <section className="story-duel-mechanic" aria-label="特殊战局机制">
            <strong>特殊机制 · {mechanicTitle}</strong>
            <p>{mechanicHint}</p>
          </section>
          <ul className="sheet-list">{opponent.patterns.map((pattern) => <li key={pattern}>{DUEL_PATTERN_LABEL[pattern]}</li>)}</ul>
          <button type="button" className="ink-primary" onClick={() => setRun(1)}>拔剑迎敌</button>
        </InkSheet>
      ) : (
        <DuelStage
          battleKey={`${opponent.id}-${run}`}
          paused={showHelp || showEpilogue}
          createEngine={(options) => createStoryDuel(chapterId, options)}
          opponentName={opponent.name}
          opponentTitle={chapter.name}
          opponentTag={extraTag ?? mechanicTitle}
          victoryStamp="破妄"
          victoryHeadline={`${opponent.name}已退`}
          victorySubline={chapter.epigraph}
          victoryBadges={['悟道点 +2', `灵石 +${formatNumber(stonesReward)}`]}
          primaryVictoryAction={{
            label: '展开战后余波',
            onClick: () => setShowEpilogue(true),
          }}
          defeatTip={`归山调阵、换装或借「${mechanicTitle}」破局后再战。`}
          exitLabel="合卷归山"
          onExit={onExit}
          onRematch={() => setRun(run + 1)}
        />
      )}
      {showEpilogue && (
        <StoryTheatreModal
          target={{ kind: 'main', chapterId, act: 'epilogue' }}
          onClose={() => {
            setShowEpilogue(false);
            onExit();
          }}
        />
      )}
      {showHelp && (
        <InkSheet id="arena:story-duel-help" title="宿敌对决要诀" onClose={() => setShowHelp(false)}>
          <ul className="sheet-list">
            <li>本战机制【{mechanicTitle}】：{mechanicHint}</li>
            <li>移动避弹，右键或 Shift 墨影闪避。</li>
            <li>Q 使出本命战技，E 弹反。神通蓄满后按空格打断宿敌蓄力。</li>
          </ul>
          <button type="button" className="ink-action" onClick={() => setShowHelp(false)}>收卷</button>
        </InkSheet>
      )}
    </SceneFrame>
  );
}

const SwordDeck = lazy(() => import('../swordDeck/SwordDeck'));

export function ClosedDaoDuel({ trial, onExit }: { trial: ClosedDaoTrial; onExit: () => void }) {
  if (trial.kind === 'tomb' || trial.dao === 'gear_soul') {
    return <Suspense fallback={<InkSheet id="arena:closed-dao" title="问剑牌局" onClose={onExit}>松风入席……</InkSheet>}>
      <SwordDeck mode={trial.kind} onExit={onExit} />
    </Suspense>;
  }
  return <OtherDaoDuel trial={trial} onExit={onExit} />;
}

function OtherDaoDuel({ trial, onExit }: { trial: ClosedDaoTrial; onExit: () => void }) {
  const [encounter] = useState(() => closedDaoTrial(useGameStore.getState(), trial));
  const [started, setStarted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const create = useGameStore((state) => state.createClosedDaoDuel);
  const title = closedDaoTrialTitle(trial);
  useEffect(() => {
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        onExit();
      }
    };
    window.addEventListener('keydown', exitOnEscape);
    return () => window.removeEventListener('keydown', exitOnEscape);
  }, [onExit]);
  if (!encounter) return <InkSheet id="arena:closed-dao" title={title} onClose={onExit}><p>此考场已结清或尚未取得入场实证。</p></InkSheet>;

  const { opponent, terms } = encounter;
  return <SceneFrame variant="arena" title={title} onBack={onExit}>
    {started ? <DuelStage battleKey={`${opponent.id}-${attempt}`} manualOnly createEngine={(options) => create(trial, options)}
      opponentName={opponent.name} opponentTitle={title} victoryStamp="证成"
      victoryHeadline={trial.kind === 'tomb' ? `${opponent.name}已过` : '获颁封闭考官道证'}
      victoryBadges={[]} defeatTip="重整构筑，或调整走位与主动招式后再试。"
      exitLabel={trial.kind === 'tomb' ? '回古剑冢' : '回阶碑'} onExit={onExit} onRematch={() => setAttempt(attempt + 1)} />
    : <InkSheet id="arena:closed-dao" title={opponent.name} eyebrow={title} onClose={onExit}>
        <p>两相均须以战技、弹反或神通主动命中。</p>
        {terms.gap > 0 && <p className={`ink-tag ${terms.gap === 2 ? 'ink-tag-danger' : 'ink-tag-gold'}`}>
          {terms.gap === 2 ? '逆天证道' : '逆境证道'} · 后相亲手弹反或破定 {terms.gap} 次
        </p>}
        <dl className="sheet-metrics">
          <div><dt>考官气血</dt><dd>{formatNumber(opponent.maxHp)}</dd></div>
          <div><dt>考官伤害</dt><dd>{formatNumber(opponent.damage)}</dd></div>
          <div><dt>战技与弹反间隔</dt><dd>×{terms.examCost}</dd></div>
          <div><dt>弹反窗口</dt><dd>{terms.examWindow.toFixed(2)} 秒</dd></div>
        </dl>
        <button className="ink-primary" onClick={() => setStarted(true)}>入场应考</button>
      </InkSheet>}
  </SceneFrame>;
}
