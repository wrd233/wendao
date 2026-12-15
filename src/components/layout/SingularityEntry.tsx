import { DAO_LADDER, DAO_ORDINALS } from '../../data/daoLadder';
import { daoDots, daoTier, daoTierStatus } from '../../engine/daoLadderEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SingularityId } from '../../types/game';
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
