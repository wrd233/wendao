import { practiceStatus } from '../../engine/practice';
import { useViewSelection } from './SceneUi';
import { Sparkles } from 'lucide-react';
import { DAO_LADDER, DAO_ORDINALS, type DaoTargetTier } from '../../data/daoLadder';
import { swordThunderExamOffer } from '../../engine/refiningEngine';
import { crossRealmDaoFruits } from '../../engine/daoLadderEngine';
import { SINGULARITIES, SINGULARITY_SEAT_LABELS, SINGULARITY_WEIGHTS } from '../../data/singularities';
import { daoDots, daoPity, daoTier, daoTierDetail, daoTierStatus } from '../../engine/daoLadderEngine';
import { singularitySeats } from '../../engine/singularityEngine';
import { useGameStore } from '../../store/useGameStore';
import type { SingularityId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { InkSheet } from '../modals/InkSheet';
import { DaoClueRow } from '../modals/DaoClueRow';
import { CueText } from '../visuals/CueText';
import { daoProofRoute } from './sceneRouting';
import { useSceneUi } from './SceneUi';

export const daoSheetId = (id: SingularityId) => `shell:dao:${id}` as const;
const DAO_SHORT_ORDINALS = ['初', '一', '二', '三', '四', '五', '六', '七'] as const;
export const daoExamSheetId = (id: SingularityId | 'tomb') => `shell:closed-dao:${id}` as const;

export function SingularityEntry({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const { openSheet } = useSceneUi();
  const { tier, ready } = daoTierStatus(state, id);
  const seat = state.activeSingularities.indexOf(id);
  return (
    <button
      type="button"
      className={`singularity-stamp ${ready ? state.tracking === 'dao' && state.trackedDaoId === id ? 'is-ready glow-gold-ready' : 'is-ready' : seat >= 0 ? 'is-active is-primary' : tier >= 4 ? 'is-awakened' : ''}`}
      aria-label={`${DAO_LADDER[id].name}，${DAO_ORDINALS[tier]}${ready ? '，可破壁' : ''}`}
      onClick={() => openSheet(daoSheetId(id))}
    >
      <span className="singularity-stamp-text">{DAO_LADDER[id].name} · {DAO_ORDINALS[tier]}</span>
      <span className="singularity-stamp-dots" aria-hidden="true">{daoDots(tier, DAO_LADDER[id].maxTier)}</span>
      <span className="singularity-stamp-short" aria-hidden="true">{DAO_LADDER[id].name}·{DAO_SHORT_ORDINALS[tier]}</span>
    </button>
  );
}

export function DaoGate({ id, tier }: { id: SingularityId; tier: number }) {
  const { openSheet } = useSceneUi();
  const passed = useGameStore((state) => daoTier(state, id) >= tier);
  return <button type="button" className="ink-action" onClick={() => openSheet(daoSheetId(id))}>
    {passed ? `查看${DAO_LADDER[id].name}阶碑`
      : `破${DAO_LADDER[id].name}${DAO_ORDINALS[tier]}·${DAO_LADDER[id].tiers[tier - 1][0]}启`}
  </button>;
}

export function DaoLadderSheet({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const tracked = state.tracking === 'dao' && state.trackedDaoId === id;
  const definition = DAO_LADDER[id];
  const { followGuide, openSheet } = useSceneUi();
  const { tier, system, ready, familiar, canExam } = daoTierStatus(state, id);
  const next = Math.min(definition.maxTier, tier + 1) as DaoTargetTier;
  const [preview, setPreview] = useViewSelection<DaoTargetTier | null>(daoSheetId(id), null);
  const selected = preview ?? next;
  const detail = daoTierDetail(state, id, selected);
  const isNext = selected === tier + 1;
  const systemMet = state.unlockedSystems.includes(system);
  const missing = Number(!detail.realmMet) + Number(!systemMet) + detail.checklist.filter(({ met }) => !met).length;
  const seats = singularitySeats(state);
  const cross = detail.history?.gap ?? detail.terms?.gap;
  const offer = id === 'gear_soul' && selected === 4 && isNext ? swordThunderExamOffer(state) : null;
  const clues = state.daoClues.filter((clue) => clue.dao === id && !clue.purchased);
  const pity = daoPity(state, id);
  return (
    <InkSheet id={daoSheetId(id)} title={`${definition.name} · 破境阶碑`} eyebrow={system === 'clones' ? '元婴分身' : SINGULARITIES[id].systemName}>
      {systemMet && <div className="stele-practice">
        <span>{practiceStatus(state,id)}</span>
        <button className="ink-action" aria-pressed={tracked} onClick={()=>state.trackDao(tracked ? null : id)}>
          {tracked ? '取消追踪' : '仙山追踪'}
        </button>
      </div>}
      <div className="dao-stele" role="group" aria-label="大道阶位">
        {definition.tiers.map((_, index) => (index + 1) as DaoTargetTier).map((level) => (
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
          <span className={detail.realmMet ? 'is-met' : ''}>{detail.realmMet ? `荐境 ${detail.realmName}` : `${detail.minRealmName}准入`}</span>
        </header>
        {!!cross && <p className={`ink-tag ${cross === 2 ? 'ink-tag-danger' : 'ink-tag-gold'}`}>
          {cross === 2 ? '逆天证道' : '逆境证道'}{detail.history ? ' · 已证' : ''}
        </p>}
        {!!detail.terms?.gap && isNext && <dl className="sheet-metrics">
          <div><dt>积累门槛</dt><dd>×{Number(detail.terms.mReq.toFixed(4))}</dd></div>
          <div><dt>当前释能</dt><dd>{Math.round(detail.terms.release * 100)}%</dd></div>
          <div><dt>兵解嘉奖</dt><dd>本世已记 {crossRealmDaoFruits(state)} / 4</dd></div>
        </dl>}
        {detail.needsExam && isNext && <p>{detail.examPassed ? '封闭考官 · 已验' : `封闭考官 · ${detail.terms?.gap ?? 0} 重天压`}</p>}
        {isNext && familiar && <p className="ink-tag ink-tag-jade">前世熟稔 · 可直接破壁</p>}
        <ul className="dao-proof-list num-tabular">
          {detail.checklist.map(({ action, label, current, required, met, jumpSystem, progressLabel }) => (
            <li key={label} className={met ? 'is-met' : ''}>
              <span>{met ? '✓' : '○'} <CueText text={label} />{progressLabel && <small><CueText text={progressLabel} /></small>}</span>
              <strong>{formatNumber(current)} / {formatNumber(required)}</strong>
              {!met && jumpSystem && state.unlockedSystems.includes(jumpSystem) &&
                <button type="button" className="ink-action" onClick={() => followGuide(daoProofRoute(state, id, { action, label, jumpSystem }))}>前往</button>}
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
          <div><dt>新启权能</dt><dd>{detail.unlockBenefit ? <CueText text={detail.unlockBenefit} /> : null}</dd></div>
          <div><dt>挂机 / 战力</dt><dd><CueText text={detail.powerBenefit} /></dd></div>
        </dl>
      </section>
      {offer && <p>限定承雷 · {formatNumber(offer.stones)} 灵石，需神识 {formatNumber(offer.minSpirit)}。</p>}
      {offer ? <button type="button" className="ink-primary dao-advance"
        disabled={state.spiritStones < offer.stones || state.spirit < offer.minSpirit}
        onClick={() => state.beginSwordThunderExam()}>入限定承雷考场</button>
      : isNext && canExam ? <button type="button" className="ink-primary dao-advance"
        onClick={() => openSheet(daoExamSheetId(id))}>挑战封闭考官</button>
      : <button type="button" className="ink-primary dao-advance" disabled={!isNext || !ready}
        onClick={() => { state.advanceDaoTier(id); setPreview(null); }}>
        <Sparkles size={14} aria-hidden="true" />
        {selected <= tier ? '此阶已证' : !isNext ? `先证${DAO_ORDINALS[next]}`
          : ready ? `破壁晋阶 · ${DAO_ORDINALS[selected]} ${detail.title}` : `破壁晋阶 · 尚差 ${missing} 项`}
      </button>}
      {tier >= 4 && (
        <section className="singularity-seats-panel" aria-label="活跃极境印切换">
          <strong>活跃极境印 · {state.activeSingularities.length}/{seats} 席</strong>
          {seats === 6 && <span className="ink-tag ink-tag-violet">尊印 · 20% 权重</span>}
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
