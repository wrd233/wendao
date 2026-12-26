import { DAO_LADDER, DAO_ORDINALS } from '../../data/daoLadder';
import { resolveAttachedDao } from '../../data/daoAttachment';
import { daoTier, daoTierStatus } from '../../engine/daoLadderEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SingularityId } from '../../types/game';
import { useSceneUi } from './SceneUi';

export const daoSheetId = (id: SingularityId) => `shell:dao:${id}` as const;
export const daoExamSheetId = (id: SingularityId | 'tomb') => `shell:closed-dao:${id}` as const;

export function SingularityEntry({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const { openSheet, sheet } = useSceneUi();
  const { tier, ready } = daoTierStatus(state, id);
  const seat = state.activeSingularities.indexOf(id);
  const attached = resolveAttachedDao(state) === id;
  return (
    <button
      type="button"
      className={`singularity-stamp ${ready ? !sheet && state.tracking === 'dao' && state.trackedDaoId === id ? 'is-ready glow-gold-ready' : 'is-ready' : attached || seat >= 0 ? 'is-active is-primary' : tier >= 4 ? 'is-awakened' : ''}`}
      style={{ border: 0, minHeight: 44, background: 'none', boxShadow: 'none', color: ready || attached || seat >= 0 ? '#fae0a0' : '#d8d0c0' }}
      aria-label={`${DAO_LADDER[id].name}阶碑，${DAO_ORDINALS[tier]}${attached ? '，当前爬塔附身' : ''}${ready ? '，可升阶' : ''}`}
      onClick={() => openSheet(daoSheetId(id))}
    >
      <span>{DAO_LADDER[id].name} · {ready ? '可升阶' : attached ? `${tier}重·附身` : tier ? `${tier}重` : '未入门'}</span>
    </button>
  );
}

export function DaoGate({ id, tier }: { id: SingularityId; tier: number }) {
  const { openSheet } = useSceneUi();
  const passed = useGameStore((state) => daoTier(state, id) >= tier);
  return <button type="button" className="ink-action" style={{ border: 0, minHeight: 44 }} onClick={() => openSheet(daoSheetId(id))}>
    {passed ? `查看${DAO_LADDER[id].name}阶碑`
      : `${DAO_LADDER[id].name} ${tier} 阶开启 · 看条件`}
  </button>;
}
