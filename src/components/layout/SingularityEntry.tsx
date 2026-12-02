import { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import {
  LIFE_DOCTRINES,
  SINGULARITIES,
  SINGULARITY_SEAT_LABELS,
  SINGULARITY_WEIGHTS,
  singularityActive,
} from '../../data/singularities';
import { singularityMultiplier, singularitySeats, singularityStatus } from '../../engine/singularityEngine';
import { useGameStore } from '../../store/useGameStore';
import type { SingularityId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { InkSheet } from '../modals/InkSheet';
import { useSceneUi } from './SceneUi';

const ALL_SINGULARITY_IDS = Object.keys(SINGULARITIES) as SingularityId[];

export function SingularityEntry({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const { sheet, openSheet } = useSceneUi();
  const [justAwakened, setJustAwakened] = useState(false);

  const definition = SINGULARITIES[id];
  const sheetId = `${definition.system}:singularity` as const;
  const { awakened, ready, progress, requirements } = singularityStatus(state, id);
  const percent = awakened || ready ? 100 : Math.min(99, Math.floor(progress * 100));
  const active = singularityActive(state, id);
  const seatIndex = state.activeSingularities.indexOf(id);
  const seats = singularitySeats(state);
  const matchedDoctrine = state.lifeDoctrine === definition.doctrine;
  const fullMultiplier = definition.multiplier * (matchedDoctrine ? 1.35 : 1);
  const totalSealMultiplier = singularityMultiplier(state);
  const polymathResonance = state.lifeDoctrine === 'polymath' && state.activeSingularities.length >= 2;

  useEffect(() => {
    if (!justAwakened) return;
    const timer = window.setTimeout(() => setJustAwakened(false), 1200);
    return () => window.clearTimeout(timer);
  }, [justAwakened]);

  const stampTone = active
    ? seatIndex === 0 ? 'is-active is-primary' : 'is-active is-secondary'
    : ready && !awakened
      ? 'is-ready glow-gold-ready'
      : awakened
        ? 'is-awakened'
        : 'is-dormant';

  const stampValue = active
    ? SINGULARITY_SEAT_LABELS[seatIndex] ?? '生效'
    : awakened
      ? '未装'
      : `${percent}%`;

  const stampAria = active
    ? `${definition.name}，已装配为${SINGULARITY_SEAT_LABELS[seatIndex] ?? '活跃印'}，点击管理极境印`
    : ready && !awakened
      ? `${definition.name}，极境进度 100%，可亲手觉醒`
      : awakened
        ? `${definition.name}，本世已觉醒但未装配，点击装印`
        : `${definition.name}，极境进度 ${percent}%`;

  function handleAwaken() {
    if (state.awakenSingularity(id)) {
      setJustAwakened(true);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`singularity-stamp num-tabular ${stampTone}`}
        aria-label={stampAria}
        onClick={() => openSheet(sheetId)}
      >
        <span className="singularity-stamp-glyph" aria-hidden="true">
          {active ? '极' : ready && !awakened ? '启' : '印'}
        </span>
        <span className="singularity-stamp-text">极境印 · {stampValue}</span>
      </button>

      {sheet === sheetId && (
        <InkSheet
          id={sheetId}
          title={definition.name}
          eyebrow={`大道极境 · 觉醒与装印 · ${state.activeSingularities.length}/${seats} 席`}
        >
          <div className={`singularity-hero ${active ? 'is-active' : ready ? 'is-ready' : ''} ${justAwakened ? 'is-ritual-flash' : ''}`}>
            <div className={`singularity-hero-seal ${active ? (seatIndex === 0 ? 'is-primary' : 'is-secondary') : ready ? 'is-ready' : ''}`}>
              <span>{active ? '极' : awakened ? '印' : `${percent}%`}</span>
            </div>
            <div className="singularity-hero-copy">
              <div className="ink-tags">
                <span className="ink-tag ink-tag-gold num-tabular">
                  独立乘区 ×{fullMultiplier.toFixed(2)}
                </span>
                {matchedDoctrine && (
                  <span className="ink-tag ink-tag-jade">
                    {LIFE_DOCTRINES[state.lifeDoctrine]}契合 · 门槛−25%
                  </span>
                )}
                {active && (
                  <span className={`ink-tag ${seatIndex === 0 ? 'ink-tag-gold' : 'ink-tag-jade'}`}>
                    {SINGULARITY_SEAT_LABELS[seatIndex]} · {Math.round(SINGULARITY_WEIGHTS[seatIndex] * 100)}% 乘区
                  </span>
                )}
                {!awakened && state.everAwakenedSingularities.includes(id) && (
                  <span className="ink-tag">历世曾觉醒</span>
                )}
              </div>
              <p className="singularity-effect">{definition.effect}</p>
            </div>
          </div>

          {justAwakened && (
            <div className="singularity-ritual-banner" role="status">
              <Sparkles size={14} aria-hidden="true" />
              <span>大道破壁 · 【{definition.name}】印记已落成</span>
            </div>
          )}

          <div className="singularity-progress-bar" aria-label={`本系极境进度 ${percent}%`}>
            <div className="singularity-progress-head num-tabular">
              <span>{definition.systemName}达标进度</span>
              <strong>{percent}%</strong>
            </div>
            <div className="ink-meter">
              <div className={active || ready ? 'is-gold' : ''} style={{ width: `${percent}%` }} />
            </div>
          </div>

          <ul className="talent-req-list num-tabular">
            {requirements.map(({ label, current, required }) => {
              const met = current >= required;
              return (
                <li key={label} className={met ? 'is-met' : 'is-short'}>
                  <span className="singularity-req-label">
                    {met && <Check size={12} aria-hidden="true" />}
                    {label}
                  </span>
                  <strong>{formatNumber(current)} / {formatNumber(required)}</strong>
                </li>
              );
            })}
          </ul>

          <div className="sheet-actions">
            {awakened ? (
              <button
                type="button"
                className={active ? 'ink-action' : 'ink-primary'}
                aria-pressed={active}
                disabled={!active && state.activeSingularities.length >= seats}
                onClick={() => state.toggleActiveSingularity(id)}
              >
                {active ? '卸下本系极境印' : state.activeSingularities.length >= seats ? `活跃印已满 (${seats}/${seats})` : '装配本系极境印'}
              </button>
            ) : (
              <button
                type="button"
                className={`ink-primary ${ready ? 'glow-gold-ready' : ''}`}
                disabled={!ready}
                onClick={handleAwaken}
              >
                <Sparkles size={14} aria-hidden="true" />
                {ready ? '亲手觉醒极境印' : `达标后可觉醒 (${percent}%)`}
              </button>
            )}
          </div>

          <section className="singularity-seats-panel" aria-label="活跃极境印切换">
            <div className="singularity-seats-head num-tabular">
              <strong>活跃极境印 · {state.activeSingularities.length} / {seats} 席</strong>
              {totalSealMultiplier > 1 && (
                <span className="ink-tag ink-tag-gold">
                  总乘区 ×{totalSealMultiplier.toFixed(2)}{polymathResonance ? ' · 含通才共鸣' : ''}
                </span>
              )}
            </div>
            <p className="singularity-seats-rule">
              主印享 100% 乘区，次印起依次按 65% / 45% / 30% / 30% 叠乘；所有已装印规则相变 100% 全开。
            </p>
            {state.awakenedSingularities.length === 0 ? (
              <p className="singularity-seats-empty">本世尚未觉醒极境印。全力深挖任一系统达 100% 即可亲手点爆觉醒。</p>
            ) : (
              <div className="singularity-seal-grid">
                {ALL_SINGULARITY_IDS.filter((item) => state.awakenedSingularities.includes(item)).map((item) => {
                  const meta = SINGULARITIES[item];
                  const idx = state.activeSingularities.indexOf(item);
                  const equipped = idx >= 0;
                  const weightPct = equipped ? Math.round(SINGULARITY_WEIGHTS[idx] * 100) : null;
                  const full = !equipped && state.activeSingularities.length >= seats;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={equipped}
                      disabled={full}
                      className={`singularity-seal-chip ${equipped ? (idx === 0 ? 'is-primary' : 'is-secondary') : 'is-stowed'} ${item === id ? 'is-current' : ''}`}
                      onClick={() => state.toggleActiveSingularity(item)}
                    >
                      <span className="singularity-seal-chip-head">
                        <strong>{meta.systemName}</strong>
                        <small className="num-tabular">
                          {equipped ? `${SINGULARITY_SEAT_LABELS[idx]} ${weightPct}%` : '未装'}
                        </small>
                      </span>
                      <span className="singularity-seal-chip-name">{meta.name.split(' · ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </InkSheet>
      )}
    </>
  );
}
