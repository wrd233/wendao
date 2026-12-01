import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowRight, ArrowUpRight, Check, ScrollText, Sparkles, Zap } from 'lucide-react';
import { questRewardLabel, type MainQuestId } from '../../data/mainQuest';
import type { AttentionItem, cultivationGoal } from '../../engine/attentionEngine';
import type { mainQuestView, QuestRoute } from '../../engine/questEngine';
import type { BreakthroughGate } from '../../engine/tribulationEngine';
import type { SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { useMilestoneFlash } from './useMilestoneFlash';
import { useSceneUi } from './SceneUi';
import { InkSheet } from '../modals/InkSheet';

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
  const { sheet, openSheet } = useSceneUi();
  const [seal, setSeal] = useState<{ id: MainQuestId; reward: string } | null>(null);
  const reached = goal.gates.filter((gate) => gate.current >= gate.required).length;
  const questFlash = useMilestoneFlash(quest?.ready ? quest.step.id : null);
  const gateStatus = goal.gates.map((gate) => Number(gate.current >= gate.required)).join('');
  const breakthroughFlash = useMilestoneFlash(`${goal.realmName}|${gateStatus}`, crossedGate);
  const percent = Math.round((quest?.progress ?? 1) * 100);
  const actionLabel = goal.requiresAscension ? '飞升上界' : goal.requiresLightning ? '引雷破境' : '凝气破境';
  const caption = quest?.ready ? '已达成' : quest?.lockedUntil ? `修至${quest.lockedUntil}后继续` : quest?.route?.hint;

  useEffect(() => {
    if (!seal) return;
    const timer = window.setTimeout(() => setSeal(null), 2100);
    return () => window.clearTimeout(timer);
  }, [seal]);

  return (
    <section className="goal-compass" aria-label="仙途主线与破境总览">
      <div className={`quest-scroll ${quest?.ready ? 'glow-gold-ready' : ''} ${questFlash}`}>
        <div className="quest-scroll-icon"><ScrollText size={19} aria-hidden="true" /></div>
        <div className="quest-scroll-copy">
          <div className="quest-overline">
            <span className="quest-prefix">仙途</span>
            {quest && <><span className="quest-volume" title={quest.step.volume}>{quest.step.volume.split(' · ')[0]}</span><span className="num-tabular quest-position">{quest.position}/{quest.total}</span></>}
          </div>
          <div aria-live="polite"><h2 key={quest?.step.id ?? 'finish'}>{quest?.step.title ?? '仙途主线已成'}</h2></div>
          {(quest || seal) && (
            <div className="quest-progress-row">
              {quest && <div className="quest-track" role="progressbar" aria-label="本步主线进度" aria-valuenow={percent}>
                <span style={{ transform: `scaleX(${quest.progress})` }} />
              </div>}
              <div className="quest-progress-caption" role="status">
                {seal ? <span key={seal.id} className="quest-seal-note"><b className="ink-seal">已成</b>领取{seal.reward}</span> : caption}
              </div>
            </div>
          )}
        </div>
        <div className="quest-scroll-action">
          {quest && (quest.ready ? (
            <button className="ink-primary quest-button" onClick={() => {
              if (onClaim(quest.step.id)) setSeal({ id: quest.step.id, reward: questRewardLabel(quest.step.reward) });
            }} aria-label="领赏 · 下一章" title={questRewardLabel(quest.step.reward)}>领赏 <Sparkles size={15} aria-hidden="true" /></button>
          ) : (
            <button className="ink-action quest-button" onClick={() => quest.route && onGuide(quest.route)}>
              前往办理 <ArrowRight size={14} aria-hidden="true" />
            </button>
          ))}
          {quest?.ready && <span className="quest-reward">{questRewardLabel(quest.step.reward)}</span>}
        </div>
      </div>

      <div className={`breakthrough-compass ${goal.ready ? 'glow-gold-ready' : ''} ${breakthroughFlash}`}>
        <button type="button" className="breakthrough-entry" onClick={() => openSheet('shell:gates')}
          aria-label={`破境总览，${goal.realmName}，${reached}/${goal.gates.length}`} title={goal.realmName}>
          <span className="breakthrough-ring num-tabular" style={{ '--gate-progress': `${goal.gates.length ? reached / goal.gates.length * 100 : 100}%` } as CSSProperties}>
            <b>{goal.gates.length ? `${reached}/${goal.gates.length}` : '成'}</b>
          </span>
          <span className="breakthrough-entry-name">破境</span>
        </button>
        {goal.ready && <button type="button" className="breakthrough-quick" onClick={onBreakthrough}
          aria-label={actionLabel} title={actionLabel}>
          <Zap size={17} aria-hidden="true" />
        </button>}
      </div>
      {sheet === 'shell:gates' && (
        <InkSheet id="shell:gates" eyebrow="破境总览" title={goal.title}>
          <div className="gate-list">
            {goal.detail && <p>{goal.detail}</p>}
            {goal.trialGate && <button className="goal-gate" onClick={() => goal.trialGate && onGate(goal.trialGate)}><GateProgress gate={goal.trialGate} /><ArrowUpRight size={15} aria-hidden="true" /></button>}
            <ul>
              {goal.gates.map((gate) => {
                const met = gate.current >= gate.required;
                return (
                  <li key={gate.id} className={met ? 'gate-met' : ''}>
                    {met ? <span><Check size={15} aria-label="已达标" /><span><GateProgress gate={gate} /></span></span> :
                      <button className="goal-gate" onClick={() => onGate(gate)}><span><GateProgress gate={gate} /></span><ArrowUpRight size={15} aria-hidden="true" /></button>}
                  </li>
                );
              })}
            </ul>
            {shortcut && (
              <button className="goal-gate goal-shortcut" onClick={() => onNavigate(shortcut.system)}>{shortcut.label} <ArrowUpRight size={15} aria-hidden="true" /></button>
            )}
            {quest?.step.id === 'deity_or_rebirth' && !quest.ready && !quest.lockedUntil && (
              <button className="goal-gate" onClick={() => {
                onGuide({ system: 'prestige', anchor: 'prestige-rebirth', hint: '预览兵解与传承' });
              }}>查看兵解与传承 <ArrowUpRight size={15} aria-hidden="true" /></button>
            )}
            {goal.ready && <button className="ink-primary" onClick={onBreakthrough}><Zap size={16} aria-hidden="true" />{actionLabel}</button>}
          </div>
        </InkSheet>
      )}
    </section>
  );
}
