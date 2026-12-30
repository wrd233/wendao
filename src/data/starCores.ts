import type { StarPalace } from './talents';

export const STAR_CORE_REALMS = [2, 4, 5, 6, 8, 11] as const;
export const STAR_CORES = [
  { id: 'sword_core', name: '剑道星核', palace: 'sword', description: '剑宫所有天赋效果 +25%。' },
  { id: 'alchemy_core', name: '丹火星核', palace: 'alchemy', description: '丹宫所有天赋效果 +25%。' },
  { id: 'cave_core', name: '阵法星核', palace: 'cave', description: '阵宫所有天赋效果 +25%。' },
  { id: 'body_core', name: '体魄星核', palace: 'body', description: '体宫所有天赋效果 +25%。' },
  { id: 'thunder_core', name: '雷法星核', palace: 'thunder', description: '雷宫所有天赋效果 +25%。' },
  { id: 'fortune_core', name: '气运星核', palace: 'fortune', description: '运宫所有天赋效果 +25%。' },
  { id: 'spirit_core', name: '神识星核', palace: 'spirit', description: '神宫所有天赋效果 +25%。' },
  { id: 'boundary_core', name: '破界星核', description: '允许 1 个非终极天赋直接跳过连线前置点亮。' },
  { id: 'constellation_core', name: '星宿加速核', description: '十二星宿的周期触发频率 +45%。' },
  { id: 'set_core', name: '套装增伤核', description: '每激活 1 条装备套装效果，独立增伤 +15%。' },
  { id: 'curio_core', name: '奇珍共鸣核', description: '每激活 1 组奇珍共鸣，额外提高神通伤害与六维属性。' },
  { id: 'dual_core', name: '灵神双修核', description: '神识上限按比例加到飞剑伤害，灵气加到护体血量。' },
  { id: 'eclipse_core', name: '神通追伤核', description: '放完神通后，余势转为飞剑真实伤害。' },
  { id: 'dawn_core', name: '灵田滋养核', description: '结算时按神识上限加速灵田生长。' },
] as const satisfies readonly { id: string; name: string; description: string; palace?: StarPalace }[];

export const starCoreCodexId = (id: string) => 'codex_core_' + id;

export type StarCoreId = typeof STAR_CORES[number]['id'];
export const STAR_CORE_MAP = Object.fromEntries(STAR_CORES.map((core) => [core.id, core])) as Record<StarCoreId, typeof STAR_CORES[number]>;
export const TOWER_STAR_CORES: Record<number, StarCoreId> = {
  20: 'sword_core', 30: 'body_core', 40: 'thunder_core', 50: 'boundary_core', 60: 'eclipse_core', 65: 'constellation_core',
};
