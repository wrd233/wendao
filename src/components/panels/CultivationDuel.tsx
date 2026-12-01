import { useState } from 'react';
import { DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { cultivationOpponent, useGameStore, type CultivationDuelKind } from '../../store/useGameStore';

export function CultivationDuel({ kind, onExit }: { kind: CultivationDuelKind; onExit: () => void }) {
  const [run, setRun] = useState(0);
  const [opponent] = useState(() => cultivationOpponent(useGameStore.getState(), kind));
  const createDuel = useGameStore((state) => state.createCultivationDuel);
  const { closeSheet } = useSceneUi();
  const mirror = kind === 'mirror';
  if (!opponent) return null;
  const exit = () => { closeSheet(); onExit(); };
  return (
    <SceneFrame variant="arena" title={mirror ? '心魔破境擂台' : '上界试仙台'} onBack={exit}>
      {run === 0 ? (
        <InkSheet id="arena:cultivation" title={opponent.name} eyebrow={opponent.title} onClose={exit}>
          <p>{mirror ? '心魔照见主修道法。胜后叩关，败可归山再备。' : '守关仙尊立于云巅。胜则受封，仙阶道果永存。'}</p>
          <ul className="sheet-list">{opponent.patterns.map((pattern) => <li key={pattern}>{DUEL_PATTERN_LABEL[pattern]}</li>)}</ul>
          <button className="ink-primary" onClick={() => setRun(1)}>登台</button>
        </InkSheet>
      ) : (
        <DuelStage battleKey={`${opponent.id}-${run}`} createEngine={(options) => createDuel(kind, options)}
          opponentName={opponent.name} opponentTitle={opponent.title}
          victoryStamp={mirror ? '斩妄' : '受封'} victoryHeadline={mirror ? '心魔已斩' : '仙阶已立'}
          victoryBadges={[]} defeatTip="归山服丹、洗宝、布阵，或闭关淬体后再来。"
          exitLabel="收剑" onExit={exit} onRematch={() => setRun(run + 1)}
          onResult={(result) => { if (result === 'victory' && useGameStore.getState().tribulation) exit(); }} />
      )}
    </SceneFrame>
  );
}
