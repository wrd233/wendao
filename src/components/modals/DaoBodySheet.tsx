import { useState } from 'react';
import { ArrowUpRight, Flame, ScrollText, Sparkles } from 'lucide-react';
import { DESTINY_MAP } from '../../data/destinies';
import { GLOSSARY } from '../../data/glossary';
import { getRealmByIndex } from '../../data/realms';
import { evaluateGameCave } from '../../engine/caveGrid';
import { SYSTEM_LABELS } from '../../engine/glossaryEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { activePracticeTrial } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import type { AttributeId } from '../../types/attributes';
import type { SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { CombatLedger } from '../layout/CombatLedger';
import { useSceneUi } from '../layout/SceneUi';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER, SixAttrRadar } from '../visuals/SixAttrRadar';
import { InkSheet } from './InkSheet';

const ATTRIBUTE_TARGET_SYSTEM: Record<AttributeId, SystemId> = {
  qiPower: 'meridian',
  physique: 'meridian',
  swordDao: 'gear',
  spiritSense: 'meridian',
  fortune: 'codex',
  karmaBane: 'alchemy',
};

const TEMPERABLE_ATTRIBUTES = new Set<AttributeId>(['qiPower', 'physique', 'spiritSense', 'fortune']);

export function DaoBodySheet({ onNavigate }: { onNavigate: (system: SystemId) => void }) {
  const state = useGameStore();
  const { openSheet, closeSheet } = useSceneUi();
  const [view, setView] = useState<'attributes' | 'ledger'>('attributes');
  const [selected, setSelected] = useState<AttributeId>('qiPower');

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const realm = getRealmByIndex(state.realmIndex);
  const destiny = state.activeDestinyId ? DESTINY_MAP[state.activeDestinyId] : null;
  const trial = activePracticeTrial(state);

  const totalDaoPower = Math.round(
    ATTRIBUTE_ORDER.reduce((sum, key) => sum + stats.attributes[key].value, 0),
  );
  const reading = stats.attributes[selected];
  const meta = ATTRIBUTE_META[selected];
  const positiveSources = reading.sources.filter((source) => source.value > 0.05);
  const positiveSum = positiveSources.reduce((sum, source) => sum + source.value, 0) || 1;
  const targetSystem = ATTRIBUTE_TARGET_SYSTEM[selected];
  const canJumpSystem = state.unlockedSystems.includes(targetSystem);

  return (
    <InkSheet id="shell:daobody" title="道体总览玉简" eyebrow={`${realm.name} · 第 ${state.reincarnationCount + 1} 世`} wide>
      <div className="daobody-tabs" role="tablist" aria-label="玉简视图">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'attributes'}
          className="ink-action"
          onClick={() => setView('attributes')}
        >
          <Sparkles size={14} aria-hidden="true" />道体六维
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'ledger'}
          className="ink-action"
          onClick={() => setView('ledger')}
        >
          <ScrollText size={14} aria-hidden="true" />流派乘区
        </button>
      </div>

      {view === 'ledger' ? (
        <CombatLedger stats={stats} />
      ) : (
        <div className="daobody-layout">
          <div className="daobody-overview">
            <SixAttrRadar attributes={stats.attributes} selected={selected} onSelect={setSelected} />
            <div className="daobody-summary">
              <div className="daobody-rating">
                <span className="daobody-rating-label">综合道行</span>
                <strong className="num-tabular">{formatNumber(totalDaoPower)}</strong>
              </div>
              <div className="ink-tags">
                <span className="ink-tag ink-tag-gold">{realm.name}</span>
                {state.goldenCoreGrade > 0 && <span className="ink-tag ink-tag-gold">{state.goldenCoreGrade}品金丹</span>}
                {state.ascensionCount > 0 && <span className="ink-tag ink-tag-violet">第 {state.ascensionCount} 纪元</span>}
                {destiny && <span className="ink-tag">{destiny.name}</span>}
                {trial && <span className="ink-tag ink-tag-violet">试炼 · {trial.name}</span>}
              </div>

              <div className="daobody-grid" role="group" aria-label="选择道体属性查看溯源">
                {ATTRIBUTE_ORDER.map((id) => {
                  const item = stats.attributes[id];
                  const isSelected = id === selected;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`daobody-attr-pill ${isSelected ? 'is-selected' : ''}`}
                      aria-pressed={isSelected}
                      style={{ '--attr-color': ATTRIBUTE_META[id].color } as React.CSSProperties}
                      onClick={() => setSelected(id)}
                    >
                      <span className="daobody-attr-name">{item.label}</span>
                      <strong className="num-tabular">{Math.round(item.value)}</strong>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <section className="daobody-detail" aria-live="polite" aria-label={`${reading.label}溯源与效用`}>
            <header className="daobody-detail-head">
              <div>
                <h3 style={{ color: meta.color }}>
                  {reading.label}
                  <span>{meta.subtitle}</span>
                </h3>
              </div>
              <strong className="daobody-detail-score num-tabular">{formatNumber(Math.round(reading.value))}</strong>
            </header>

            <div className="daobody-effect-box">
              <span className="daobody-box-label">有何实效</span>
              <p><TermText text={reading.summary} /></p>
            </div>

            <div className="daobody-sources-box">
              <div className="daobody-sources-head">
                <span className="daobody-box-label">从何而来</span>
                <span className="ink-caption">按各系统贡献占比排列</span>
              </div>
              <ul className="daobody-source-list num-tabular">
                {positiveSources.slice(0, 8).map((source) => {
                  const share = Math.max(1, Math.round((source.value / positiveSum) * 100));
                  return (
                    <li key={source.label} className="daobody-source-row">
                      <div className="daobody-source-meta">
                        <span className="daobody-source-name"><TermText text={source.label} /></span>
                        <span className="daobody-source-val">+{formatNumber(source.value)} <b>{share}%</b></span>
                      </div>
                      <div className="daobody-source-track" aria-hidden="true">
                        <span style={{ width: `${Math.min(100, share)}%`, backgroundColor: meta.color }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="ink-caption daobody-hint">
                提升指引：<TermText text={GLOSSARY[selected].howToGain} />
              </p>
            </div>

            <div className="sheet-actions">
              {TEMPERABLE_ATTRIBUTES.has(selected) && (
                <button type="button" className="ink-primary" onClick={() => openSheet('shell:temper')}>
                  <Flame size={14} aria-hidden="true" />前往淬体与推演
                </button>
              )}
              {canJumpSystem && (
                <button
                  type="button"
                  className="ink-action"
                  onClick={() => {
                    closeSheet();
                    onNavigate(targetSystem);
                  }}
                >
                  前往{SYSTEM_LABELS[targetSystem]} <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </InkSheet>
  );
}
