import { daoMasteryDetail, daoNaturalTierCapForRealm } from '../../engine/daoMasteryEngine';
import type { GameState, SingularityId } from '../../types/game';

export type DaoMasteryView = ReturnType<typeof daoMasteryDetail>;

/** 境界自然破限上限（标准 + 高肝度允许跨 1 阶） */
export function realmNaturalDaoCap(realmIndex: number): number {
  return daoNaturalTierCapForRealm(realmIndex);
}

/** 读取指定大道的日常自然修行视图（与 daoMasteryEngine 共享唯一真相源） */
export function readDaoMasteryView(
  state: Pick<GameState, 'realmIndex' | 'daoTiers' | 'daoMastery'>,
  dao: SingularityId,
): DaoMasteryView {
  return daoMasteryDetail(state, dao);
}
