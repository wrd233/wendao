import { TitleBadge } from '../visuals/Badges';
import type { CSSProperties } from 'react';
import { Shield, Zap } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { strikeDuration, TRIBULATION_GUARD_WINDOW } from '../../engine/tribulationEngine';
import type { LightningState } from '../../types/longLife';
import { InkDialog } from './InkDialog';

interface LightningRitualProps {
  trial: LightningState;
  maxHp: number;
  spirit: number;
  spiritCost: number;
  guardWindow?: number;
  title: string;
  eyebrow: string;
  onGuard: (guard: 'spirit' | 'relic') => void;
  hint: string;
  ascension?: { phases: readonly string[]; lawCharges: number; onLawGuard: () => void };
}

export function LightningRitual({ trial, maxHp, spirit, spiritCost, guardWindow = TRIBULATION_GUARD_WINDOW, title, eyebrow, onGuard, hint, ascension }: LightningRitualProps) {
  const windowOpen = trial.strikeTimeLeft <= guardWindow;
  const progress = Math.max(0, Math.min(1, 1 - trial.strikeTimeLeft / strikeDuration(trial.strike)));
  const phase = (ascension?.phases ?? ['引雷', '淬体', '问道'])[Math.floor(trial.strike / 3)];
  const guardKind = trial.guard ?? 'none';

  function triggerGuard(kind: 'spirit' | 'relic') {
    inkSynth.playChime(kind === 'relic' ? 5 : 4);
    onGuard(kind);
  }

  function triggerLawGuard() {
    if (!ascension) return;
    inkSynth.playChime(5);
    ascension.onLawGuard();
  }

  return (
    <InkDialog eyebrow={eyebrow} title={title} sheetId={ascension ? 'prestige:ascension:rite' : undefined}>
      <div
        className={`tribulation-scene ${ascension ? 'ascension-ritual' : ''}`}
        data-window={windowOpen ? 'open' : 'charging'}
        data-guard={guardKind}
        data-struck={trial.lastHit ? 'true' : 'false'}
        style={{ '--charge': progress.toFixed(3) } as CSSProperties}
        aria-hidden="true"
      >
        <div className="tribulation-clouds">
          <span className="tribulation-cloud-layer is-back" />
          <span className="tribulation-cloud-layer is-front" />
        </div>
        <svg className="tribulation-arcs" viewBox="0 0 320 156" preserveAspectRatio="none">
          <path className="tribulation-arc is-a" d="M28 10 L76 34 L62 46 L118 74 L144 98" />
          <path className="tribulation-arc is-b" d="M292 12 L242 38 L256 50 L204 76 L176 98" />
          <path className="tribulation-arc is-c" d="M160 4 L152 30 L170 46 L154 74 L162 96" />
          <path className="tribulation-arc is-d" d="M98 6 L122 36 L112 52 L148 84" />
          <path className="tribulation-arc is-e" d="M222 6 L198 38 L210 54 L172 86" />
        </svg>
        <div className="tribulation-halo" />
        {trial.lastHit && (
          <div key={trial.strike} className={`tribulation-strike-fx ${trial.lastHit.absorbed > 0 ? 'is-guarded' : ''}`}>
            <span className="tribulation-flash" />
            <span className="tribulation-pillar" />
            <div className={`tribulation-bolt ${trial.lastHit.absorbed > 0 ? 'guarded' : ''}`} />
          </div>
        )}
        <div className="tribulation-seal-wrap">
          {trial.guard && (
            <div className={`tribulation-ward is-${guardKind}`}>
              <span className="tribulation-ward-ring" />
              <span className="tribulation-ward-rune" />
            </div>
          )}
          <div className="tribulation-seal"><TitleBadge title={ascension ? 'true_immortal' : 'tribulation'} size={52} /></div>
        </div>
        {trial.guard && (
          <span className="tribulation-guard-tag">
            {guardKind === 'relic' ? '祭宝金钟护体' : guardKind === 'law' ? '仙法星环承雷' : '神识金钟护体'}
          </span>
        )}
        {trial.lastHit && (
          <span key={`hit-${trial.strike}`} className="tribulation-impact num-tabular">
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
          {trial.guard ? '护体金钟已成，静候天雷贯顶。' : windowOpen ? '雷眼已现，择一道护法。' : hint}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="ink-action" disabled={!windowOpen || !!trial.guard || spirit < spiritCost} onClick={() => triggerGuard('spirit')}>
            <Shield size={15} aria-hidden="true" /> 神识护持（{spiritCost} 神识）
          </button>
          <button type="button" className="ink-action" disabled={!windowOpen || !!trial.guard || trial.relicCharges === 0} onClick={() => triggerGuard('relic')}>
            <Zap size={15} aria-hidden="true" /> 祭出法宝（余 {trial.relicCharges} 次）
          </button>
          {ascension && <button type="button" className="ink-action" disabled={!windowOpen || !!trial.guard || ascension.lawCharges === 0} onClick={triggerLawGuard}>
            <Shield size={15} aria-hidden="true" />法则承雷（余 {ascension.lawCharges} 次）
          </button>}
        </div>
      </div>
    </InkDialog>
  );
}
