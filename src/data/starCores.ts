import type { StarPalace } from './talents';

export const STAR_CORE_REALMS = [2, 4, 5, 6, 8, 11] as const;
export const STAR_CORES = [
  { id: 'sword_core', name: '剑魄星核', palace: 'sword', description: '剑宫星重收益提高 25%。' },
  { id: 'alchemy_core', name: '丹火星核', palace: 'alchemy', description: '丹宫星重收益提高 25%。' },
  { id: 'cave_core', name: '阵枢星核', palace: 'cave', description: '阵宫星重收益提高 25%。' },
  { id: 'body_core', name: '体魄星核', palace: 'body', description: '体宫星重收益提高 25%。' },
  { id: 'thunder_core', name: '紫霄星核', palace: 'thunder', description: '雷宫星重收益提高 25%。' },
  { id: 'fortune_core', name: '天钱星核', palace: 'fortune', description: '运宫星重收益提高 25%。' },
  { id: 'spirit_core', name: '神照星核', palace: 'spirit', description: '神宫星重收益提高 25%。' },
  { id: 'boundary_core', name: '破界星核', description: '允许一枚非终极星印跳过连线前置。' },
  { id: 'constellation_core', name: '星宿共鸣核', description: '星宿周期触发频率提高 45%。' },
  { id: 'set_core', name: '套装映星核', description: '每激活一项套装效果，独立增伤 15%。' },
  { id: 'curio_core', name: '博古映星核', description: '每组古董共鸣额外提高神通与六维。' },
  { id: 'dual_core', name: '双轨星核', description: '神识上限化入剑击，灵气化入护体。' },
  { id: 'eclipse_core', name: '日蚀星核', description: '神通余势贯入飞剑真伤。' },
  { id: 'dawn_core', name: '曙光星核', description: '结算时以神识上限滋养灵田。' },
] as const satisfies readonly { id: string; name: string; description: string; palace?: StarPalace }[];

export const relicStarCoreCodexId = (id: string) => 'codex_core_' + id;

export type StarCoreId = typeof STAR_CORES[number]['id'];
export const STAR_CORE_MAP = Object.fromEntries(STAR_CORES.map((core) => [core.id, core])) as Record<StarCoreId, typeof STAR_CORES[number]>;
export const TOWER_STAR_CORES: Record<number, StarCoreId> = {
  20: 'sword_core', 30: 'body_core', 40: 'thunder_core', 50: 'boundary_core', 60: 'eclipse_core', 65: 'constellation_core',
};
