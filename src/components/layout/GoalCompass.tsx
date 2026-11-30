import { ArrowUpRight, Compass, Zap } from 'lucide-react';
import type { AttentionItem, cultivationGoal } from '../../engine/attentionEngine';
import type { BreakthroughGate } from '../../engine/tribulationEngine';
import type { SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';

export function GateProgress({ gate }: { gate: BreakthroughGate }) {
  return (
    <>
      {gate.label}
      {!gate.binary && <span className="num-tabular"> {formatNumber(gate.current)} / {formatNumber(gate.required)}{gate.unit ? ` ${gate.unit}` : ''}</span>}
    </>
  );
}

interface GoalCompassProps {
  goal: ReturnType<typeof cultivationGoal>;
  shortcut?: AttentionItem;
  onNavigate: (system: SystemId) => void;
  onBreakthrough: () => void;
}

export function GoalCompass({ goal, shortcut, onNavigate, onBreakthrough }: GoalCompassProps) {
  return (
    <section className="goal-compass" aria-label="问道罗盘">
      <div className="goal-compass-heading">
        <Compass size={21} aria-hidden="true" />
        <div>
          <p>问道罗盘</p>
          <h2>{goal.title}</h2>
          {goal.detail && <span>{goal.detail}</span>}
        </div>
      </div>
      <div className="goal-compass-actions">
        {goal.ritualInProgress ? (
          <span className="goal-compass-status"><Zap size={15} aria-hidden="true" /> 雷劫进行中</span>
        ) : (
          <>
            {goal.missing.map((gate) => (
              <button key={gate.id} className="goal-gate" onClick={() => onNavigate(gate.system)}>
                <span><GateProgress gate={gate} /></span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            ))}
            {goal.hiddenCount > 0 && (
              <button className="goal-gate goal-gate-extra" onClick={() => onNavigate('meridian')}>
                另有 {goal.hiddenCount} 项
              </button>
            )}
            {goal.ready ? (
              <button className="ink-primary goal-breakthrough" onClick={onBreakthrough}>
                <Zap size={15} aria-hidden="true" /> {goal.requiresLightning ? '引雷破境' : '凝气破境'}
              </button>
            ) : shortcut && (
              <button className="goal-gate goal-shortcut" data-level={shortcut.level} onClick={() => onNavigate(shortcut.system)}>
                {shortcut.label} <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
