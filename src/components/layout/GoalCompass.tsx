import { ArrowUpRight, Check, Zap } from 'lucide-react';
import type { AttentionItem, cultivationGoal } from '../../engine/attentionEngine';
import type { mainQuestView, QuestRoute } from '../../engine/questEngine';
import type { BreakthroughGate } from '../../engine/tribulationEngine';
import { formatNumber } from '../../utils/format';
import { InkSheet } from '../modals/InkSheet';
import { RichRuleText } from '../glossary/RichRuleText';
import { GreaterGatePreview } from './RetreatActions';
import { attentionShortcutRoute } from './sceneRouting';

const line = { minHeight: 44, border: 0, background: 'none', paddingInline: '.5rem' };

export function GateProgress({ gate }: { gate: BreakthroughGate }) {
  return (
    <>
      {gate.label}
      {!gate.binary && <> <RichRuleText tone={gate.current >= gate.required ? 'gain' : 'number'}>
        {formatNumber(gate.current)} / {formatNumber(gate.required)}
      </RichRuleText>{gate.unit && ` ${gate.unit}`}</>}
    </>
  );
}

interface BreakthroughGatesSheetProps {
  quest: ReturnType<typeof mainQuestView>;
  goal: ReturnType<typeof cultivationGoal>;
  shortcut?: AttentionItem;
  onGuide: (route: QuestRoute) => void;
  onGate: (gate: BreakthroughGate) => void;
  onBreakthrough: () => void;
}

export function BreakthroughGatesSheet({
  quest,
  goal,
  shortcut,
  onGuide,
  onGate,
  onBreakthrough,
}: BreakthroughGatesSheetProps) {
  const actionLabel = goal.minor ? '境内冲关' : goal.requiresAscension ? '飞升上界' : goal.requiresLightning ? '引雷破境' : '凝气破境';

  const next = goal.gates.find(gate => gate.current < gate.required);
  return (
    <InkSheet id="shell:gates" title={goal.title}>
      <div className="gate-list">
        {goal.detail && <p><RichRuleText text={goal.detail} /></p>}
        {goal.trialGate && (
          <button className="goal-gate" style={line} onClick={() => goal.trialGate && onGate(goal.trialGate)}>
            <GateProgress gate={goal.trialGate} />
            <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        )}
        <ul>
          {goal.gates.map((gate) => {
            const met = gate.current >= gate.required;
            return (
              <li key={gate.id} className={met ? 'gate-met' : ''}>
                {met ? (
                  <span>
                    <Check size={15} aria-label="已达标" />
                    <span><GateProgress gate={gate} /></span>
                  </span>
                ) : (
                  <button className="goal-gate" style={gate === next ? { ...line, background: 'linear-gradient(90deg,#efd29619,transparent)' } : line}
                    onClick={() => onGate(gate)}>
                    <span><GateProgress gate={gate} />
                      {gate === next && !gate.binary && <small className="gate-gap">还差 <RichRuleText text={formatNumber(gate.required - gate.current)} />{gate.unit || gate.label}</small>}
                    </span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {goal.minor && <GreaterGatePreview onGuide={onGuide} />}
        {shortcut && (
          <button className="goal-gate goal-shortcut" style={line} onClick={() => onGuide(attentionShortcutRoute(shortcut))}>
            {shortcut.label} <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        )}
        {quest?.rebirthPreview && (
          <button
            className="goal-gate" style={line}
            onClick={() => onGuide({ system: 'prestige', anchor: 'rebirth-preview', hint: '推演兵解与传承' })}
          >
            打开轮回推演镜 <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        )}
        {goal.ready && (
          <button className="ink-primary" style={{ minHeight: 44 }} onClick={onBreakthrough}>
            <Zap size={16} aria-hidden="true" />{actionLabel}
          </button>
        )}
      </div>
    </InkSheet>
  );
}
