import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Compass, ScrollText, Sparkles, Zap } from 'lucide-react';
import { questRewardLabel, type MainQuestId } from '../../data/mainQuest';
import type { AttentionItem, cultivationGoal } from '../../engine/attentionEngine';
import type { mainQuestView, QuestRoute } from '../../engine/questEngine';
import type { BreakthroughGate } from '../../engine/tribulationEngine';
import type { SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { useMilestoneFlash } from './useMilestoneFlash';

function crossedGate(previous: string, current: string) {
  const [beforeRealm, before] = previous.split('|');
  const [realm, status] = current.split('|');
  return beforeRealm === realm && [...status].some((value, index) => value === '1' && before[index] === '0');
}

export function GateProgress({ gate }: { gate: BreakthroughGate }) {
  return (
    <>
      {gate.label}
      {!gate.binary && <span className="num-tabular"> {formatNumber(gate.current)} / {formatNumber(gate.required)}{gate.unit ? ` ${gate.unit}` : ''}</span>}
    </>
  );
}

interface GoalCompassProps {
  quest: ReturnType<typeof mainQuestView>;
  goal: ReturnType<typeof cultivationGoal>;
  shortcut?: AttentionItem;
  onGuide: (route: QuestRoute) => void;
  onNavigate: (system: SystemId) => void;
  onGate: (gate: BreakthroughGate) => void;
  onClaim: (id: MainQuestId) => boolean;
  onBreakthrough: () => void;
}

export function GoalCompass({ quest, goal, shortcut, onGuide, onNavigate, onGate, onClaim, onBreakthrough }: GoalCompassProps) {
  const breakdown = useRef<HTMLDetailsElement>(null);
  const [seal, setSeal] = useState<{ id: MainQuestId; reward: string } | null>(null);
  const reached = goal.gates.filter((gate) => gate.current >= gate.required).length;
  const questFlash = useMilestoneFlash(quest?.ready ? quest.step.id : null);
  const gateStatus = goal.gates.map((gate) => Number(gate.current >= gate.required)).join('');
  const breakthroughFlash = useMilestoneFlash(`${goal.realmName}|${gateStatus}`, crossedGate);
  const percent = Math.round((quest?.progress ?? 1) * 100);

  useEffect(() => {
    if (!seal) return;
    const timer = window.setTimeout(() => setSeal(null), 2100);
    return () => window.clearTimeout(timer);
  }, [seal]);

  return (
    <section className="goal-compass" aria-label="仙途主线与破境总览">
      <div className={`quest-scroll ${quest?.ready ? 'glow-gold-ready' : ''} ${questFlash}`}>
        <div className="quest-scroll-icon"><ScrollText size={23} aria-hidden="true" /></div>
        <div className="quest-scroll-copy">
          <div className="quest-overline">
            <span>仙途主线</span>
            {quest && <><span className="quest-volume">{quest.step.volume}</span><span className="num-tabular quest-position">第 {quest.position} / {quest.total} 步</span></>}
          </div>
          <div aria-live="polite"><h2 key={quest?.step.id ?? 'finish'}>{quest?.step.title ?? '五卷仙途已成'}</h2></div>
          {quest ? (
            <div className="quest-progress-row">
              <div className="quest-track" role="progressbar" aria-label="本步主线进度" aria-valuenow={percent}>
                <span style={{ transform: `scaleX(${quest.progress})` }} />
              </div>
              <span className="quest-progress-caption">
                {quest.ready ? '已达成' : quest.lockedUntil ? `修至${quest.lockedUntil}后继续` : quest.route?.hint}
              </span>
            </div>
          ) : <p className="quest-progress-caption">炼虚之后，仍可征伐灵脉或挑战轮回。</p>}
        </div>
        <div className="quest-scroll-action">
          {quest && (quest.ready ? (
            <button className="ink-primary quest-button" onClick={() => {
              if (onClaim(quest.step.id)) setSeal({ id: quest.step.id, reward: questRewardLabel(quest.step.reward) });
            }}>领赏 · 下一章 <Sparkles size={16} aria-hidden="true" /></button>
          ) : (
            <button className="ink-action quest-button" onClick={() => quest.route && onGuide(quest.route)}>
              前往办理 <ArrowRight size={16} aria-hidden="true" />
            </button>
          ))}
          {quest && <span className="quest-reward">{questRewardLabel(quest.step.reward)}</span>}
        </div>
        <div className="quest-seal-region" role="status">
          {seal && <span key={seal.id} className="quest-seal-note"><b className="ink-seal">已成</b><span>领取{seal.reward}</span></span>}
        </div>
      </div>

      <div className={`breakthrough-compass ${goal.ready ? 'glow-gold-ready' : ''} ${breakthroughFlash}`}>
        <details ref={breakdown} className="breakthrough-details">
          <summary>
            <div className="breakthrough-ring" style={{ '--gate-progress': `${goal.gates.length ? reached / goal.gates.length * 100 : 100}%` } as React.CSSProperties}>
              <Compass size={17} aria-hidden="true" />
            </div>
            <div className="breakthrough-compass-copy">
              <span>破境总览 {goal.gates.length > 0 && <span className="num-tabular">{reached} / {goal.gates.length}</span>}</span>
              <strong>{goal.realmName}</strong>
            </div>
            <ChevronDown size={16} className="breakthrough-chevron" aria-hidden="true" />
          </summary>
          <div className="breakthrough-gates">
            {goal.detail && <p>{goal.detail}</p>}
            {goal.trialGate && <button className="goal-gate" onClick={() => {
              if (breakdown.current) breakdown.current.open = false;
              if (goal.trialGate) onGate(goal.trialGate);
            }}><GateProgress gate={goal.trialGate} /><ArrowUpRight size={15} aria-hidden="true" /></button>}
            <ul>
              {goal.gates.map((gate) => {
                const met = gate.current >= gate.required;
                return (
                  <li key={gate.id} className={met ? 'gate-met' : ''}>
                    {met ? <span><Check size={15} aria-label="已达标" /><span><GateProgress gate={gate} /></span></span> :
                      <button className="goal-gate" onClick={() => {
                        if (breakdown.current) breakdown.current.open = false;
                        onGate(gate);
                      }}><span><GateProgress gate={gate} /></span><ArrowUpRight size={15} aria-hidden="true" /></button>}
                  </li>
                );
              })}
            </ul>
            {shortcut && (
              <button className="goal-gate goal-shortcut" onClick={() => {
                if (breakdown.current) breakdown.current.open = false;
                onNavigate(shortcut.system);
              }}>{shortcut.label} <ArrowUpRight size={15} aria-hidden="true" /></button>
            )}
            {quest?.step.id === 'deity_or_rebirth' && !quest.ready && !quest.lockedUntil && (
              <button className="goal-gate" onClick={() => {
                if (breakdown.current) breakdown.current.open = false;
                onGuide({ system: 'prestige', anchor: 'prestige-rebirth', hint: '预览兵解与传承' });
              }}>查看兵解与传承 <ArrowUpRight size={15} aria-hidden="true" /></button>
            )}
          </div>
        </details>
        {goal.ritualInProgress ? <span className="goal-compass-status"><Zap size={15} aria-hidden="true" /> 雷劫进行中</span>
          : goal.ready && <button className="ink-action goal-breakthrough" onClick={onBreakthrough}>
            <Zap size={15} aria-hidden="true" /> {goal.requiresLightning ? '引雷破境' : '凝气破境'}
          </button>}
      </div>
    </section>
  );
}
