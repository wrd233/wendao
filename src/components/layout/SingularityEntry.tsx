import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { DAO_LADDER, DAO_ORDINALS, type DaoTargetTier } from '../../data/daoLadder';
import { getRealmByIndex } from '../../data/realms';
import { SINGULARITIES, SINGULARITY_SEAT_LABELS, SINGULARITY_WEIGHTS } from '../../data/singularities';
import { daoDots, daoPity, daoTier, daoTierDetail, daoTierStatus } from '../../engine/daoLadderEngine';
import { singularitySeats } from '../../engine/singularityEngine';
import { useGameStore } from '../../store/useGameStore';
import type { SingularityId } from '../../types/game';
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
  const { navigateTo } = useSceneUi();
  const { tier, system, ready, familiar } = daoTierStatus(state, id);
  const next = Math.min(4, tier + 1) as DaoTargetTier;
  const [preview, setPreview] = useState<DaoTargetTier | null>(null);
  const selected = preview ?? next;
  const detail = daoTierDetail(state, id, selected);
  const isNext = selected === tier + 1;
  const systemMet = state.unlockedSystems.includes(system);
  const missing = Number(!detail.realmMet) + Number(!systemMet) + detail.checklist.filter(({ met }) => !met).length;
  const seats = singularitySeats(state);
  const clues = state.daoClues.filter((clue) => clue.dao === id && !clue.purchased);
  const pity = daoPity(state, id);
  return (
    <InkSheet id={daoSheetId(id)} title={`${definition.name} · 破境阶碑`} eyebrow={system === 'clones' ? '元婴分身' : SINGULARITIES[id].systemName}>
      <div className="dao-stele" role="group" aria-label="四重道阶">
        {([1, 2, 3, 4] as const).map((level) => (
          <button key={level} type="button" className={`dao-stele-node ${level <= tier ? 'is-proven' : level === next ? 'is-current' : 'is-future'}`}
            aria-pressed={level === selected} onClick={() => setPreview(level)}>
            <span aria-hidden="true">{level <= tier ? '◆' : '◇'}</span>
            <strong>{DAO_ORDINALS[level]}</strong>
            <small>{definition.tiers[level - 1][0]}</small>
          </button>
        ))}
      </div>
      <section className="dao-scroll-section" aria-labelledby="dao-proof-heading">
        <header>
          <div><small>{DAO_ORDINALS[selected]} · {detail.title}</small><h3 id="dao-proof-heading">破壁之证</h3></div>
          <span className={detail.realmMet ? 'is-met' : ''}>{detail.realmName}{detail.realmMet ? ' ✓' : ' · 未达'}</span>
        </header>
        {isNext && familiar && <p className="ink-tag ink-tag-jade">前世熟稔 · 可直接破壁</p>}
        <ul className="dao-proof-list num-tabular">
          {detail.checklist.map(({ label, current, required, met, jumpSystem, progressLabel }) => (
            <li key={label} className={met ? 'is-met' : ''}>
              <span>{met ? '✓' : '○'} {label}{progressLabel && <small>{progressLabel}</small>}</span>
              <strong>{formatNumber(current)} / {formatNumber(required)}</strong>
              {!met && jumpSystem && state.unlockedSystems.includes(jumpSystem) &&
                <button type="button" className="ink-action" onClick={() => navigateTo(jumpSystem)}>前往</button>}
            </li>
          ))}
        </ul>
        {detail.usesClues && isNext && (
          <div className="dao-clue-meter">
            <p>机缘气机感应 <span aria-hidden="true">{[0, 1, 2].map((index) => index < pity ? '●' : '○').join(' ')}</span> {pity}/3</p>
            {clues.length > 0 && <ul className="sheet-list">{clues.map((clue) => <DaoClueRow key={clue.source} clue={clue} showPity={false} />)}</ul>}
          </div>
        )}
      </section>
      <section className="dao-scroll-section" aria-labelledby="dao-benefit-heading">
        <h3 id="dao-benefit-heading">破壁所获</h3>
        <dl className="dao-benefits">
          <div><dt>新启权能</dt><dd>{detail.unlockBenefit}</dd></div>
          <div><dt>挂机 / 战力</dt><dd>{detail.powerBenefit}</dd></div>
        </dl>
      </section>
      <button type="button" className="ink-primary dao-advance" disabled={!isNext || !ready}
        onClick={() => { state.advanceDaoTier(id); setPreview(null); }}>
        <Sparkles size={14} aria-hidden="true" />
        {selected <= tier ? '此重已证' : !isNext ? `先证${DAO_ORDINALS[next]}`
          : ready ? `破壁晋阶 · 踏入${DAO_ORDINALS[selected]} ${detail.title}` : `破壁晋阶 · 尚差 ${missing} 项`}
      </button>
      {tier === 4 && (
        <section className="singularity-seats-panel" aria-label="活跃极境印切换">
          <strong>活跃极境印 · {state.activeSingularities.length}/{seats} 席</strong>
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
