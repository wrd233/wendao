import { Shield, Zap } from 'lucide-react';
import { REALMS } from '../../data/realms';
import { spiritGuardCost, strikeDuration, TRIBULATION_GUARD_WINDOW } from '../../engine/tribulationEngine';
import { useGameStore } from '../../store/useGameStore';
import { InkDialog } from './InkDialog';

export function TribulationModal() {
  const trial = useGameStore((state) => state.tribulation);
  const result = useGameStore((state) => state.tribulationResult);
  const spirit = useGameStore((state) => state.spirit);
  const coreGrade = useGameStore((state) => state.goldenCoreGrade);
  const guardTribulation = useGameStore((state) => state.guardTribulation);
  const dismiss = useGameStore((state) => state.dismissTribulationResult);
  if (!trial && !result) return null;
  const realm = REALMS[(trial ?? result)!.targetRealmIndex];

  if (result) {
    return (
      <InkDialog eyebrow="九霄渡劫" title={result.success ? `破云 · ${realm.name}` : '雷劫未渡'} onClose={dismiss}>
        <div className={result.success ? 'tribulation-scene tribulation-cleared' : 'tribulation-scene'} aria-hidden="true">
          <div className="tribulation-halo" />
          <div className="tribulation-seal">{result.success ? '成' : '劫'}</div>
        </div>
        <div className="ink-dialog-body space-y-3">
          {result.success ? (
            <>
              <p className="text-sm text-[#eae3d2]">{realm.tribulation?.unlockHint}</p>
              <p className="text-sm text-[#e5b95c] num-tabular">
                {realm.id === 'golden_core_1' && `凝成${coreGrade}品金丹 · `}
                渡劫底蕴 +{result.foundationGain}
              </p>
            </>
          ) : (
            <p className="text-sm text-[#eae3d2]">护体气血耗尽，损失一成破境所需灵气。回满神识后，可在落雷前祭宝或护持。</p>
          )}
          <button className="ink-primary" onClick={dismiss}>{result.success ? '收功出关' : '调息回元'}</button>
        </div>
      </InkDialog>
    );
  }

  if (!trial) return null;
  const cost = spiritGuardCost(trial.targetRealmIndex);
  const windowOpen = trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW;
  const progress = 1 - trial.strikeTimeLeft / strikeDuration(trial.strike);
  const phase = ['引雷', '淬体', '问道'][Math.floor(trial.strike / 3)];

  return (
    <InkDialog eyebrow="九霄渡劫" title={`引雷 · ${realm.name}`}>
      <div className="tribulation-scene" key={trial.strike} aria-hidden="true">
        <div className="tribulation-halo" />
        {trial.lastHit && <div className={`tribulation-bolt ${trial.lastHit.absorbed > 0 ? 'guarded' : ''}`} />}
        <div className="tribulation-seal">雷</div>
        {trial.lastHit && (
          <span className="tribulation-impact num-tabular">
            {trial.lastHit.absorbed > 0 ? `化去 ${trial.lastHit.absorbed} · ` : ''}
            气血 −{trial.lastHit.damage}
          </span>
        )}
      </div>
      <div className="ink-dialog-body space-y-4">
        <div className="flex justify-between text-sm num-tabular text-[#e5b95c]">
          <span>{phase} · 第 {trial.strike + 1} / 9 道</span>
          <span>{trial.strikeTimeLeft.toFixed(1)} 秒</span>
        </div>
        <div className="ink-meter" role="progressbar" aria-label="落雷蓄力" aria-valuenow={Math.round(progress * 100)}>
          <div className={windowOpen ? 'ink-meter-danger' : 'ink-meter-violet'} style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="text-xs flex justify-between num-tabular text-[#c7c0b0]">
          <span>护体气血 {trial.hp} / 100</span><span>雷劫淬炼 {trial.insight}</span>
        </div>
        <div className="ink-meter" role="progressbar" aria-label="护体气血" aria-valuenow={trial.hp}>
          <div style={{ width: `${trial.hp}%` }} />
        </div>
        <p className={`text-sm ${windowOpen ? 'text-[#f8de92]' : 'text-[#b6afa0]'}`}>
          {trial.guard ? '护法已就绪，等候落雷。' : windowOpen ? '雷眼已现，可以护持或祭宝。' : '朱砂亮起时可护持。化去天雷可积攒渡劫底蕴。'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="ink-action" disabled={!windowOpen || !!trial.guard || spirit < cost} onClick={() => guardTribulation('spirit')}>
            <Shield size={15} /> 神识护持（{cost} 神识）
          </button>
          <button className="ink-action" disabled={!windowOpen || !!trial.guard || trial.relicCharges === 0} onClick={() => guardTribulation('relic')}>
            <Zap size={15} /> 祭出法宝（余 {trial.relicCharges} 次）
          </button>
        </div>
      </div>
    </InkDialog>
  );
}
