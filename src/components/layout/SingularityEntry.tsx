import { Check, Sparkles } from 'lucide-react';
import { DAO_CLUES, DAO_LADDER, DAO_ORDINALS } from '../../data/daoLadder';
import { getRealmByIndex } from '../../data/realms';
import { SINGULARITIES, SINGULARITY_SEAT_LABELS, SINGULARITY_WEIGHTS } from '../../data/singularities';
import { daoDots, daoPity, daoTier, daoTierStatus } from '../../engine/daoLadderEngine';
import { singularitySeats } from '../../engine/singularityEngine';
import { useGameStore } from '../../store/useGameStore';
import type { DaoClue, SingularityId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { InkSheet } from '../modals/InkSheet';
import { DaoClueRow } from '../modals/DaoClueRow';
import { useSceneUi } from './SceneUi';

export const daoSheetId = (id: SingularityId) => `shell:dao:${id}` as const;

export function SingularityEntry({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const { openSheet } = useSceneUi();
  const { tier, ready } = daoTierStatus(state, id);
  const seat = state.activeSingularities.indexOf(id);
  return (
    <button
      type="button"
      className={`singularity-stamp ${ready ? 'is-ready glow-gold-ready' : seat >= 0 ? 'is-active is-primary' : tier === 4 ? 'is-awakened' : ''}`}
      aria-label={`${DAO_LADDER[id].name}，${DAO_ORDINALS[tier]}${ready ? '，可破壁' : ''}`}
      onClick={() => openSheet(daoSheetId(id))}
    >
      <span className="singularity-stamp-text">{DAO_LADDER[id].name} · {DAO_ORDINALS[tier]}</span>
      <span aria-hidden="true">{daoDots(tier)}</span>
    </button>
  );
}

export function DaoGate({ id, tier }: { id: SingularityId; tier: number }) {
  const { openSheet } = useSceneUi();
  const passed = useGameStore((state) => daoTier(state, id) >= tier);
  const [, realm] = DAO_LADDER[id].tiers[tier - 1];
  return <button type="button" className="ink-action" onClick={() => openSheet(daoSheetId(id))}>
    {passed ? `${getRealmByIndex(Math.max(id === 'gear_soul' ? 4 : realm, realm)).name}后开启`
      : `破${DAO_LADDER[id].name}${DAO_ORDINALS[tier]}·${DAO_LADDER[id].tiers[tier - 1][0]}启`}
  </button>;
}

export function DaoLadderSheet({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const definition = DAO_LADDER[id];
  const { tier, system, ready, familiar, extreme } = daoTierStatus(state, id);
  const seats = singularitySeats(state);
  const clues = state.daoClues.filter((clue): clue is DaoClue => clue.dao === id && !clue.purchased);
  return (
    <InkSheet id={daoSheetId(id)} title={`${definition.name} · 四重道阶`} eyebrow={system === 'clones' ? '元婴分身' : SINGULARITIES[id].systemName}>
      <ol className="sheet-list dao-ladder">
        {definition.tiers.map(([name, realm, task, reward], index) => (
          <li key={name} className={index < tier ? 'is-done' : index === tier ? 'is-current' : ''}>
            <div className="dao-ladder-title">
              {index < tier && <Check size={14} aria-label="已亲证" />}
              <strong>{DAO_ORDINALS[index + 1]} · {name}</strong>
              <small>{getRealmByIndex(realm).name}</small>
            </div>
            {index >= tier && <p>{task}</p>}
            {reward && <small>权能 · {reward}</small>}
            {index === tier && (
              <>
                {familiar && <p className="ink-tag ink-tag-jade">前世熟稔 · 可直接破壁</p>}
                {extreme && (
                  <ul className="talent-req-list num-tabular">
                    {extreme.requirements.map(({ label, current, required }) => (
                      <li key={label} className={current >= required ? 'is-met' : 'is-short'}>
                        <span>{label}</span><strong>{formatNumber(current)} / {formatNumber(required)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
                {id in DAO_CLUES && <p>气机感应 {daoPity(state, id)}/3</p>}
                <button type="button" className={`ink-primary ${ready ? 'glow-gold-ready' : ''}`} disabled={!ready}
                  onClick={() => state.advanceDaoTier(id)}>
                  <Sparkles size={14} aria-hidden="true" />破壁晋阶
                </button>
              </>
            )}
          </li>
        ))}
      </ol>
      {clues.length > 0 && <ul className="sheet-list">{clues.map((clue) => <DaoClueRow key={clue.source} clue={clue} />)}</ul>}
      {tier === 4 && (
        <section className="singularity-seats-panel" aria-label="活跃极境印切换">
          <strong>活跃极境印 · {state.activeSingularities.length}/{seats} 席</strong>
          <p>{SINGULARITIES[id].effect}</p>
          <div className="singularity-seal-grid">
            {state.awakenedSingularities.map((seal) => {
              const seat = state.activeSingularities.indexOf(seal);
              return (
                <button key={seal} type="button" className="ink-action" aria-pressed={seat >= 0}
                  disabled={seat < 0 && state.activeSingularities.length >= seats}
                  onClick={() => state.toggleActiveSingularity(seal)}>
                  {SINGULARITIES[seal].systemName} · {seat >= 0 ? `卸${SINGULARITY_SEAT_LABELS[seat]}（${Math.round(SINGULARITY_WEIGHTS[seat] * 100)}%）` : '装印'}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </InkSheet>
  );
}
