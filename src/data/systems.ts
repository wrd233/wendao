import type { SceneIntroId, SystemId } from '../types/game';

export const SYSTEM_LABELS: Record<SystemId, string> = {
  talents: '问道天赋星盘',
  school: '五大名门',
  meridian: '气海丹田',
  combat: '锁妖塔',
  arena: '天骄论道榜',
  cave: '五方洞府',
  alchemy: '控火丹房',
  market: '万宝仙坊',
  gear: '藏剑阁',
  forge: '铸剑炉',
  annals: '器传阁',
  clones: '元婴分身',
  sect: '宗门灵脉',
  refining: '铭纹殿',
  codex: '万象仙录',
  prestige: '轮回台',
  laws: '天道星盘',
};

export function isSceneIntroId(id: unknown): id is SceneIntroId {
  return typeof id === 'string' && Object.hasOwn(SYSTEM_LABELS, id);
}
