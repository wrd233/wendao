import { useEffect, useState } from 'react';
import { DaoPressureBadge, DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { HERB_MAP } from '../../data/herbs';
import { STORY_CHAPTER_MAP, type StoryChapterId } from '../../data/mainQuest';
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
          <DaoPressureBadge pressure={pressure} />
          <ul className="sheet-list">{opponent.patterns.map((pattern) => <li key={pattern}>{DUEL_PATTERN_LABEL[pattern]}</li>)}</ul>
          <button className="ink-primary" onClick={() => setRun(1)}>{rescue ? '老祖救场' : '登台'}</button>
        </InkSheet>
      ) : (
        <DuelStage battleKey={`${opponent.id}-${run}`} paused={showHelp} createEngine={(options) => createDuel(kind, options)}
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
          <li>神通蓄满后按空格，可打断劫修蓄力。</li>
          <li>用「手动」按钮切换辅助走位。</li>
        </ul>
        <button className="ink-action" onClick={() => setShowHelp(false)}>收卷</button>
      </InkSheet>}
    </SceneFrame>
  );
}

export function KarmaDuel({ id, onExit }: { id: KarmaRealmId; onExit: () => void }) {
  const [run, setRun] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [firstClear] = useState(() => !hasKarmaClear(useGameStore.getState(), id));
  const createDuel = useGameStore((state) => state.createKarmaDuel);
  const { name, opponent, reward } = KARMA_REALM_MAP[id];

  useEffect(() => {
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onExit();
    };
    window.addEventListener('keydown', exitOnEscape);
    return () => window.removeEventListener('keydown', exitOnEscape);
  }, [onExit]);

  return <SceneFrame variant="arena" title={name} onInfo={() => setShowHelp(true)}>
    <DuelStage battleKey={id + '-' + run} paused={showHelp} createEngine={(options) => createDuel(id, options)} opponentName={opponent.name} opponentTitle={name}
      victoryStamp="破因果" victoryHeadline={firstClear ? '因果首破' : '再破因果'} victorySubline={firstClear ? reward : '首破秘传已刻入历世道果碑。'}
      victoryBadges={[]} defeatTip="查看当前破压底蕴，历经轮回或完成试炼后再战。"
      exitLabel="返回因果秘境" onExit={onExit} onRematch={() => setRun(run + 1)} />
    {showHelp && <InkSheet id="arena:karma-help" title="守关要诀" onClose={() => setShowHelp(false)}>
      <p>飞剑自动出击。用 Shift 或右键闪避，按空格释放神通。</p>
      <p>轮回、试炼和秘境首破都可累积破压底蕴。</p>
    </InkSheet>}
  </SceneFrame>;
}

export function StoryDuel({ chapterId, onExit }: { chapterId: StoryChapterId; onExit: () => void }) {
  const [run, setRun] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const chapter = STORY_CHAPTER_MAP[chapterId];
  const createStoryDuel = useGameStore((state) => state.createStoryDuel);
  const { returnToHub } = useSceneUi();

  useEffect(() => {
    if (!run) return;
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onExit();
    };
    window.addEventListener('keydown', exitOnEscape);
    return () => window.removeEventListener('keydown', exitOnEscape);
  }, [onExit, run]);

  if (!chapter) return null;
  const { opponent } = chapter;
  const stonesReward = Math.floor(90 * 1.8 ** chapter.realm);

  return (
    <SceneFrame variant="arena" title={`仙途宿敌 · ${chapter.name}`} onBack={returnToHub} onInfo={() => setShowHelp(true)}>
      {run === 0 ? (
        <InkSheet id="arena:story-duel" title={opponent.name} eyebrow={`正传宿敌 · ${chapter.name}`} onClose={onExit}>
          <p>「{opponent.openingLine}」</p>
          <ul className="sheet-list">{opponent.patterns.map((pattern) => <li key={pattern}>{DUEL_PATTERN_LABEL[pattern]}</li>)}</ul>
          <button type="button" className="ink-primary" onClick={() => setRun(1)}>拔剑迎敌</button>
        </InkSheet>
      ) : (
        <DuelStage
          battleKey={`${opponent.id}-${run}`}
          paused={showHelp}
          createEngine={(options) => createStoryDuel(chapterId, options)}
          opponentName={opponent.name}
          opponentTitle={chapter.name}
          victoryStamp="破妄"
          victoryHeadline={`${opponent.name}已退`}
          victorySubline={chapter.epigraph}
          victoryBadges={['悟道点 +2', `灵石 +${formatNumber(stonesReward)}`]}
          defeatTip="归山点星、换装或服丹后再来叩剑。"
          exitLabel="合卷归山"
          onExit={onExit}
          onRematch={() => setRun(run + 1)}
        />
      )}
      {showHelp && (
        <InkSheet id="arena:story-duel-help" title="宿敌对决要诀" onClose={() => setShowHelp(false)}>
          <ul className="sheet-list">
            <li>移动避弹，右键或 Shift 墨影闪避。</li>
            <li>神通蓄满后按空格释放，可打断宿敌绝学。</li>
          </ul>
          <button type="button" className="ink-action" onClick={() => setShowHelp(false)}>收卷</button>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
