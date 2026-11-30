import { useRef, useState } from 'react';
import { ChevronDown, Droplets, Flame, Sparkles, Swords, Wind, Zap } from 'lucide-react';
import { MERIDIAN_NODES } from '../../data/meridians';
import { getRealmByIndex, REALMS } from '../../data/realms';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { breakthroughGates, meetsBreakthroughRequirements } from '../../engine/tribulationEngine';
import { canUnlockMeridian } from '../../engine/meridianEngine';
import { CombatLedger } from '../layout/CombatLedger';
import { GateProgress } from '../layout/GoalCompass';
import { DantianVessel } from '../visuals/DantianVessel';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';
import type { StatId, StatModifier } from '../../types/modifiers';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';

const STAT_LABELS: Partial<Record<StatId, string>> = {
  qiPerSec: '吐纳灵气',
  swordDamage: '飞剑伤害',
  swordCount: '飞剑数量',
  swordAttackSpeed: '飞剑攻速',
  critChance: '暴击率',
  spiritPerSec: '神识恢复',
  spiritMax: '神识上限',
  alchemyQualityBonus: '成丹率',
};

function describeModifier({ stat, bucket, value }: StatModifier): string {
  const percentage = bucket === 'additive' || stat === 'critChance' || stat === 'alchemyQualityBonus';
  const perSecond = bucket === 'flat' && (stat === 'spiritPerSec' || stat === 'qiPerSec');
  const amount = percentage ? `+${Math.round(value * 100)}%` : bucket === 'more' ? `×${value}` : `+${value}`;
  return `${STAT_LABELS[stat] ?? stat} ${amount}${perSecond ? '/秒' : ''}`;
}

export function MeridianPanel() {
  const state = useGameStore();
  const stats = computeDerivedStats(state);
  const realm = getRealmByIndex(state.realmIndex);
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const gates = breakthroughGates(state, stats.caveQiPerSec);
  const canBreakthrough = meetsBreakthroughRequirements(state, gates);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const meditate = useRef<HTMLButtonElement>(null);
  const inspected = MERIDIAN_NODES.find((node) => node.id === (hovered ?? focused));
  const unlocked = new Set(state.unlockedMeridians);
  const cycleOpen = unlocked.has('small_cycle');
  const readyFlash = useMilestoneFlash(canBreakthrough);

  const map = (
    <div className="meridian-map">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full" aria-hidden="true">
        <ellipse cx="50" cy="52" rx="32" ry="42" className="meridian-aura" />
        <ellipse cx="50" cy="52" rx="43" ry="45" className="meridian-aura" />
        {MERIDIAN_NODES.flatMap((node) => node.parents.map((id, index) => {
          const parent = MERIDIAN_NODES.find((candidate) => candidate.id === id)!;
          const lit = unlocked.has(node.id) && unlocked.has(id);
          const d = `M${parent.x} ${parent.y} Q${node.x} ${parent.y - 9} ${node.x} ${node.y}`;
          return (
            <g key={`${id}-${node.id}`} className={lit ? 'meridian-channel lit' : 'meridian-channel'}>
              <path d={d} />
              {lit && (
                <circle r="0.77" className="meridian-flow">
                  <animateMotion path={d} dur={`${1.8 + index * 0.22}s`} repeatCount="indefinite" />
                </circle>
              )}
            </g>
          );
        }))}
      </svg>

      {MERIDIAN_NODES.map((node) => {
        const open = unlocked.has(node.id);
        const ready = canUnlockMeridian(state, node);
        return (
          <button
            key={node.id}
            onClick={() => {
              state.unlockMeridian(node.id);
              if (node.id === 'small_cycle' && ready) {
                setHovered(null);
                meditate.current?.focus();
              }
            }}
            onPointerEnter={() => setHovered(node.id)}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setFocused(node.id)}
            onBlur={() => setFocused(null)}
            aria-disabled={open || !ready}
            aria-describedby={inspected?.id === node.id ? 'meridian-detail' : undefined}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
            data-guide={`meridian-${node.id}`}
            className={`meridian-node ${open ? 'open' : ready ? 'ready glow-jade-action' : ''}`}
          >
            {node.name}
            {!open && <span className="num-tabular">{formatNumber(node.qiCost)} 灵气</span>}
          </button>
        );
      })}
      {inspected && (
        <div id="meridian-detail" role="tooltip" className={`meridian-detail ${inspected.y < 50 ? 'at-bottom' : ''}`}>
          <strong>{inspected.name}</strong>
          <p>{inspected.modifiers.map(describeModifier).join('、')}</p>
          <p className="text-[#b5ad9d]">
            {unlocked.has(inspected.id) ? '已贯通' : `需 ${inspected.qiCost} 灵气`}
            {inspected.parents.length > 0 && ` · 前置 ${inspected.parents.map((id) => {
              const parent = MERIDIAN_NODES.find((node) => node.id === id)!;
              return `${parent.name}${unlocked.has(id) ? ' ✓' : ''}`;
            }).join('、')}`}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="cultivation-layout">
      <section className="ink-panel cultivation-hero">
        <div className="cultivation-hero-copy">
          <h2>气海丹田</h2>
          <p>点丹田，引天地灵气入体。</p>
          <div className="ink-tags">
            <span className="ink-tag"><Droplets size={14} aria-hidden="true" /> +{formatNumber(stats.qiPerSec)}/秒</span>
            {canBreakthrough && <span className="ink-tag ink-tag-gold"><Zap size={14} aria-hidden="true" /> 可破境</span>}
          </div>
        </div>
        <DantianVessel fill={state.qi / realm.qiCap} gain={Math.max(6, stats.qiPerSec * 1.4)}
          ready={canBreakthrough} buttonRef={meditate} onMeditate={state.manualMeditate} />
        <div className="cultivation-flow" role="group" aria-label="周天导流">
            {([
              { id: 'qi', label: '灵气', bonus: '+35%', icon: Wind },
              { id: 'sword', label: '剑伤', bonus: '+40%', icon: Swords },
              { id: 'spirit', label: '神识', bonus: '+50%', icon: Sparkles },
            ] as const).map((opt) => {
              const Icon = opt.icon;
              const active = state.meridianFlowFocus === opt.id;
              return (
                <button key={opt.id} data-guide={`meridian-${opt.id}`} className="flow-button"
                  onClick={() => state.setMeridianFlowFocus(opt.id)} aria-pressed={active}>
                  <Icon size={15} aria-hidden="true" /> {opt.label} <b>{opt.bonus}</b>
                </button>
              );
            })}
        </div>
      </section>

      <div className="cultivation-path space-y-4">
        <section className="ink-panel rounded-xl p-4 flex flex-col gap-3">
          <header className="panel-heading">
            <div>
              <h2>{cycleOpen ? '小周天已贯通' : '经脉周天图'}</h2>
              {!cycleOpen && <p className="ink-intent">打通三路支脉，再冲百会。</p>}
            </div>
            <span className="ink-tag"><Wind size={14} aria-hidden="true" /> 小周天吐纳 ×1.6</span>
          </header>
          {cycleOpen ? (
            <details className="folded-detail">
              <summary>回顾经脉图 <ChevronDown size={15} aria-hidden="true" /></summary>
              {map}
            </details>
          ) : map}
        </section>
        <CombatLedger stats={stats} />
      </div>

      <section className={`ink-panel rounded-xl p-4 cultivation-realm ${readyFlash}`}>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="ink-caption text-[#d6c3a1]">{realm.stageLabel}</span>
              <h2 className="text-xl font-bold text-[#e5b95c] realm-name mt-1">{realm.name}</h2>
            </div>
            {state.goldenCoreGrade > 0 && (
              <div className="px-2.5 py-1 rounded border border-[#e5b95c]/60 bg-[#e5b95c]/15 text-[#f7dc8e] text-xs">
                {state.goldenCoreGrade}品金丹
              </div>
            )}
          </div>
          {nextRealm && (
            <details className="folded-detail">
              <summary><Flame size={15} aria-hidden="true" /> 破境条件 · {nextRealm.name}</summary>
              <ul className="space-y-1 text-[#c7c0b0] num-tabular">
                {gates.map((gate) => {
                  const met = gate.current >= gate.required;
                  return (
                    <li key={gate.id} className={met ? 'text-[#4ade80]' : ''}>
                      <span aria-label={met ? '已达标' : '未达标'}>{met ? '✓' : '•'}</span> <GateProgress gate={gate} />
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
        </div>

        {nextRealm && (
          <button
            onClick={() => state.attemptBreakthrough()}
            disabled={!canBreakthrough}
            data-guide="breakthrough"
            className={`ink-primary w-full ${canBreakthrough ? 'glow-gold-ready' : ''}`}
          >
            {canBreakthrough ? `${nextRealm.tribulation ? '引雷破境' : '凝气破境'} · 晋升 ${nextRealm.name}` : '底蕴未足，继续修行'}
          </button>
        )}
      </section>
    </div>
  );
}
