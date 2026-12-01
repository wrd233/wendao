import { useRef, useState } from 'react';
import { Activity, Droplets, Flame, Hexagon, Sparkles, Swords, Wind, Zap } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import { REALM_VERSES } from '../../data/lore';
import { MERIDIAN_NODES } from '../../data/meridians';
import { getRealmByIndex, GOLDEN_CORE_REALM_INDEX, IMMORTAL_REALM_INDEX, REALMS } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryEngine';
import { canUnlockMeridian, meridianOverclockAttributes, meridianOverclockCost } from '../../engine/meridianEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { temperBody as previewTemper } from '../../engine/progressionEngine';
import { breakthroughGates, meetsBreakthroughRequirements } from '../../engine/tribulationEngine';
import { useGameStore } from '../../store/useGameStore';
import type { StatId, StatModifier } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { CombatLedger } from '../layout/CombatLedger';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { DantianVessel } from '../visuals/DantianVessel';

const STAT_LABELS: Partial<Record<StatId, string>> = {
  qiPerSec: '吐纳灵气',
  swordDamage: '飞剑伤害',
  swordCount: '飞剑数量',
  swordAttackSpeed: '飞剑攻速',
  critChance: '暴击率',
  spiritPerSec: '神识恢复',
  spiritMax: '神识底蕴',
  alchemyQualityBonus: '成丹率',
};

function describeModifier({ stat, bucket, value }: StatModifier): string {
  const percentage = bucket === 'additive' || stat === 'critChance' || stat === 'alchemyQualityBonus';
  const perSecond = bucket === 'flat' && (stat === 'spiritPerSec' || stat === 'qiPerSec');
  const amount = percentage ? `+${Math.round(value * 100)}%` : bucket === 'more' ? `×${value}` : `+${value}`;
  return `${STAT_LABELS[stat] ?? stat} ${amount}${perSecond ? '/秒' : ''}`;
}

export function MeridianPanel({ onBreakthrough }: { onBreakthrough: () => void }) {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const realm = getRealmByIndex(state.realmIndex);
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const gates = breakthroughGates(state, stats.caveQiPerSec);
  const canBreakthrough = meetsBreakthroughRequirements(state, gates);
  const overflowQi = overflowQiAmount(state);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [temperNote, setTemperNote] = useState<string | null>(null);
  const meditate = useRef<HTMLButtonElement>(null);
  const inspected = MERIDIAN_NODES.find((node) => node.id === (hovered ?? focused));
  const unlocked = new Set(state.unlockedMeridians);
  const cycleOpen = unlocked.has('small_cycle');
  const overclockUnlocked = state.realmIndex >= GOLDEN_CORE_REALM_INDEX;
  const overclockLevel = state.meridianOverclockLevel;
  const overclockCost = meridianOverclockCost(overclockLevel);
  const currOverclock = meridianOverclockAttributes(state);
  const nextOverclock = meridianOverclockAttributes({ ...state, meridianOverclockLevel: overclockLevel + 1 });
  const canOverclock = overclockUnlocked && cycleOpen && state.qi >= overclockCost.qi && state.spirit >= overclockCost.spirit;
  const focusAttrKey = state.meridianFlowFocus === 'qi' ? 'qiPower' : state.meridianFlowFocus === 'sword' ? 'swordDao' : 'spiritSense';
  const focusAttrLabel = ATTRIBUTE_LABELS[focusAttrKey];
  const focusDelta = nextOverclock[focusAttrKey] - currOverclock[focusAttrKey];

  function handleOverclock() {
    if (state.overclockMeridian()) inkSynth.playChime(4);
  }

  function handleDirectTemper() {
    const next = previewTemper(state, 1);
    if (!next) return;
    const before = computeSixAttributes(state, cave);
    const after = computeSixAttributes({ ...state, ...next }, cave);
    if (!state.temperBody(1)) return;
    inkSynth.playChime(4);
    const dq = Math.max(0.1, after.qiPower.value - before.qiPower.value);
    const dp = Math.max(0.1, after.physique.value - before.physique.value);
    setTemperNote(`灵力 +${dq < 10 ? dq.toFixed(1) : formatNumber(dq)} · 根骨 +${dp < 10 ? dp.toFixed(1) : formatNumber(dp)}`);
    window.setTimeout(() => setTemperNote(null), 1600);
  }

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
              if (ready && (node.id === 'small_cycle' || state.unlockedMeridians.length === 1 || guide?.anchor === `meridian-${node.id}`)) {
                setHovered(null);
                setFocused(null);
                closeSheet();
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
    </div>
  );

  return (
    <SceneFrame variant="meridian" title="经脉气海" status={<>
      <span className="ink-tag num-tabular"><Droplets size={13} aria-hidden="true" />{formatNumber(state.qi)}</span>
      <span className="ink-tag num-tabular">+{formatNumber(stats.qiPerSec)}/秒</span>
    </>} tools={
      <div className="flow-controls" role="group" aria-label="周天导流">
        {([
          { id: 'qi', label: '灵气', bonus: '+35%', icon: Wind },
          { id: 'sword', label: '剑伤', bonus: '+40%', icon: Swords },
          { id: 'spirit', label: '神识', bonus: '+50%', icon: Sparkles },
        ] as const).map(({ id, label, bonus, icon: Icon }) => (
          <button key={id} data-guide={`meridian-${id}`} className="flow-button"
            onClick={() => state.setMeridianFlowFocus(id)} aria-pressed={state.meridianFlowFocus === id}>
            <Icon size={15} aria-hidden="true" />{label}<b>{bonus}</b>
          </button>
        ))}
      </div>
    }>
      <div className="meditation-space">
        <p className="realm-verse">{temperNote ?? REALM_VERSES[state.realmIndex]}</p>
        <DantianVessel fill={state.qi / realm.qiCap} gain={Math.max(6, stats.qiPerSec * 1.4)}
          ready={canBreakthrough} buttonRef={meditate} onMeditate={state.manualMeditate} />
        <div className="meditation-seals" role="group" aria-label="修行法门">
          <button className="scene-seal" onClick={() => openSheet('shell:daobody')} aria-label="道体玉简">
            <span><Hexagon size={20} aria-hidden="true" /></span>道体
          </button>
          <button className="scene-seal" onClick={() => openSheet('meridian:map')} aria-label="经脉周天图">
            <span><Activity size={20} aria-hidden="true" /></span>经脉
          </button>
          {overflowQi > 0 && (
            <button className="scene-seal" data-ready="true" onClick={handleDirectTemper}
              aria-label={`灵力淬体，吸入 ${formatNumber(overflowQi)} 溢灵`}>
              <span><Flame size={20} aria-hidden="true" /></span>淬体
            </button>
          )}
          {nextRealm && <button className="scene-seal" data-guide="breakthrough" data-ready={canBreakthrough}
            aria-label={canBreakthrough ? `${nextRealm.index === IMMORTAL_REALM_INDEX ? '飞升上界' : nextRealm.tribulation ? '引雷破境' : '凝气破境'} · 晋升 ${nextRealm.name}` : '查看破境条件'}
            onClick={() => canBreakthrough ? onBreakthrough() : openSheet('shell:gates')}>
            <span><Zap size={20} aria-hidden="true" /></span>破境
          </button>}
        </div>
        {overclockUnlocked && (
          <div className={`meridian-overclock-bar ${canOverclock ? 'is-ready' : ''}`}>
            <button type="button" className="meridian-overclock-info" onClick={() => openSheet('meridian:overclock')}>
              <strong>
                <Sparkles size={13} aria-hidden="true" />
                经脉灵纹 <em>Lv.{overclockLevel}</em>
              </strong>
              <span>
                {focusAttrLabel} <b>+{Math.round(currOverclock[focusAttrKey])}</b>
                <i className="overclock-delta"> (+{Math.round(focusDelta)})</i>
              </span>
            </button>
            {cycleOpen ? (
              <button
                type="button"
                className={`ink-action meridian-overclock-btn ${canOverclock ? 'is-ready' : ''}`}
                disabled={!canOverclock}
                onClick={handleOverclock}
              >
                注能 · {formatNumber(overclockCost.qi)}气 / {overclockCost.spirit}神
              </button>
            ) : (
              <button type="button" className="ink-action meridian-overclock-btn" onClick={() => openSheet('meridian:map')}>
                先贯小周天
              </button>
            )}
          </div>
        )}
      </div>

      {sheet === 'meridian:map' && (
        <InkSheet id="meridian:map" title="经脉周天图" eyebrow={cycleOpen ? '小周天已通' : '三脉汇百会'}>
          {map}
          <div id="meridian-detail" className="meridian-reading">
            {inspected ? <>
              <strong>{inspected.name}</strong>
              <span>{inspected.modifiers.map(describeModifier).join('、')}</span>
              <span>{unlocked.has(inspected.id) ? '已贯通' : `需 ${inspected.qiCost} 灵气`}
                {inspected.parents.length > 0 && ` · 前置 ${inspected.parents.map((id) => {
                  const parent = MERIDIAN_NODES.find((node) => node.id === id)!;
                  return `${parent.name}${unlocked.has(id) ? ' ✓' : ''}`;
                }).join('、')}`}</span>
            </> : <span>点亮穴位；小周天吐纳 ×1.6。</span>}
          </div>
        </InkSheet>
      )}

      {sheet === 'meridian:overclock' && overclockUnlocked && (
        <InkSheet id="meridian:overclock" title="经脉灵纹" eyebrow={`Lv.${overclockLevel} · 主脉【${focusAttrLabel}】`}>
          <p>注能灵气与神识入纹，主脉满额增益、两辅脉共振。</p>
          <div className="overclock-attr-grid">
            {([
              { key: 'qiPower', focus: 'qi', label: ATTRIBUTE_LABELS.qiPower },
              { key: 'swordDao', focus: 'sword', label: ATTRIBUTE_LABELS.swordDao },
              { key: 'spiritSense', focus: 'spirit', label: ATTRIBUTE_LABELS.spiritSense },
            ] as const).map(({ key, focus, label }) => {
              const activeFocus = state.meridianFlowFocus === focus;
              const curr = currOverclock[key];
              const delta = nextOverclock[key] - curr;
              return (
                <div key={key} className={`overclock-attr-card ${activeFocus ? 'is-focus' : ''}`}>
                  <header>
                    <strong>{label}</strong>
                    <span>{activeFocus ? '主脉' : '辅脉'}</span>
                  </header>
                  <div className="overclock-attr-val">
                    <b>+{Math.round(curr)}</b>
                    <em>+{Math.round(delta)}</em>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="sheet-actions">
            {cycleOpen ? (
              <button type="button" className="ink-primary" disabled={!canOverclock} onClick={handleOverclock}>
                注能至 Lv.{overclockLevel + 1}（{formatNumber(overclockCost.qi)}气 / {overclockCost.spirit}神）
              </button>
            ) : (
              <button type="button" className="ink-primary" onClick={() => openSheet('meridian:map')}>
                先贯小周天
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'meridian:ledger' && <InkSheet id="meridian:ledger" title="战力明细"><CombatLedger stats={stats} /></InkSheet>}
    </SceneFrame>
  );
}
