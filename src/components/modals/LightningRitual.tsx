import { Shield, Zap } from 'lucide-react';
import { strikeDuration, TRIBULATION_GUARD_WINDOW } from '../../engine/tribulationEngine';
import type { LightningState } from '../../types/longLife';
import { InkDialog } from './InkDialog';

interface LightningRitualProps {
  trial: LightningState;
  maxHp: number;
  spirit: number;
  spiritCost: number;
  title: string;
  eyebrow: string;
  onGuard: (guard: 'spirit' | 'relic') => void;
  hint: string;
  ascension?: { phases: readonly string[]; lawCharges: number; onLawGuard: () => void };
}

export function LightningRitual({ trial, maxHp, spirit, spiritCost, title, eyebrow, onGuard, hint, ascension }: LightningRitualProps) {
  const windowOpen = trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW;
  const progress = 1 - trial.strikeTimeLeft / strikeDuration(trial.strike);
  const phase = (ascension?.phases ?? ['引雷', '淬体', '问道'])[Math.floor(trial.strike / 3)];

  return (
    <InkDialog eyebrow={eyebrow} title={title} sheetId={ascension ? 'prestige:ascension:rite' : undefined}>
      <div className={`tribulation-scene ${ascension ? 'ascension-ritual' : ''}`} key={trial.strike} aria-hidden="true">
        <div className="tribulation-halo" />
        {trial.lastHit && <div className={`tribulation-bolt ${trial.lastHit.absorbed > 0 ? 'guarded' : ''}`} />}
        <div className="tribulation-seal">{ascension ? '仙' : '雷'}</div>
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
          <span>护体气血 {trial.hp} / {maxHp}</span><span>雷劫淬炼 {trial.insight}</span>
        </div>
        <div className="ink-meter" role="progressbar" aria-label="护体气血" aria-valuenow={trial.hp} aria-valuemax={maxHp}>
          <div style={{ width: `${trial.hp / maxHp * 100}%` }} />
        </div>
        <p className={`text-sm ${windowOpen ? 'text-[#f8de92]' : 'text-[#b6afa0]'}`}>
          {trial.guard ? '护法已就绪，等候落雷。' : windowOpen ? '雷眼已现，择一道护法。' : hint}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="ink-action" disabled={!windowOpen || !!trial.guard || spirit < spiritCost} onClick={() => onGuard('spirit')}>
            <Shield size={15} /> 神识护持（{spiritCost} 神识）
          </button>
          <button className="ink-action" disabled={!windowOpen || !!trial.guard || trial.relicCharges === 0} onClick={() => onGuard('relic')}>
            <Zap size={15} /> 祭出法宝（余 {trial.relicCharges} 次）
          </button>
          {ascension && <button className="ink-action" disabled={!windowOpen || !!trial.guard || ascension.lawCharges === 0} onClick={ascension.onLawGuard}>
            <Shield size={15} aria-hidden="true" />法则承雷（余 {ascension.lawCharges} 次）
          </button>}
        </div>
      </div>
    </InkDialog>
  );
}
