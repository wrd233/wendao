export const LAW_SCHOOLS = {
  sword: '剑道', poison: '毒道', formation: '阵道', time: '岁月', sect: '宗门', chaos: '混沌',
} as const;

type LawSchool = keyof typeof LAW_SCHOOLS;

export const lawCodexId = (id: string) => `codex_law_${id}`;

export interface LawRules {
  toxinThreshold?: number;
  novaCharge?: { chance: number; amount: number };
  counterResonance?: number;
  redCrit?: { chance: number; damage: number; shadowThunder: number };
  offlineHours?: number;
  dewYield?: number;
  offlineBounty?: { intervalHour: number; chance: number; criticalYield: number; herbs: readonly string[] };
  incenseCrit?: { chance: number; damage: number; laser: number; thunder: number };
  towerWardBreak?: number;
  cropCopies?: number;
  mutationChance?: number;
  travelGiftEvery?: number;
  laserEcho?: number;
  ultimateRefund?: { perTarget: number; max: number };
  sweepEchoEvery?: number;
  lifeGuardCharge?: number;
}

export interface LawConfig {
  id: string;
  name: string;
  school: LawSchool;
  cost: number;
  effect: string;
  rules: LawRules;
}

export const LAWS: readonly LawConfig[] = [
  {
    id: 'reverse_venom', name: '逆毒化道', school: 'poison', cost: 44,
    effect: '丹毒收益衰减线从 600 提到 2400。毒爆每次攒 35% 进度，攒满回 12 点大招怒气（幻境按 35% 概率直接触发）。',
    rules: { toxinThreshold: 2400, novaCharge: { chance: .35, amount: 12 } },
  },
  {
    id: 'inverted_elements', name: '五行倒悬', school: 'formation', cost: 36,
    effect: '洞府五行相克反转为 +45% 加成，被克制的炼丹火台依然照常产废丹。',
    rules: { counterResonance: .45 },
  },
  {
    id: 'double_pupil', name: '重瞳剑意', school: 'sword', cost: 48,
    effect: '飞剑暴击攒 30% 进度，攒满补一发同伤害飞剑（幻境按 30% 概率触发）。虚空剑影额外引雷，雷伤为剑伤 1.1 倍。',
    rules: { redCrit: { chance: .3, damage: 1, shadowThunder: 1.1 } },
  },
  {
    id: 'sumeru_wheel', name: '须弥岁轮', school: 'time', cost: 50,
    effect: '离线满收益时长 +12 小时，凝露产出 ×1.6。每满 4 小时送 1 份高阶灵草（50% 概率暴击给 4 份）。',
    rules: { offlineHours: 12, dewYield: 1.6, offlineBounty: {
      intervalHour: 4, chance: .5, criticalYield: 4, herbs: ['ancient_star_lotus', 'nether_lotus', 'star_purple_lingzhi'],
    } },
  },
  {
    id: 'incense_mandate', name: '香火天威', school: 'sect', cost: 57,
    effect: '护宗合击攒 32% 进度，攒满伤害 ×2.2 并同时落雷与射星轨（幻境按 32% 概率触发）。',
    rules: { incenseCrit: { chance: .32, damage: 2.2, laser: .7, thunder: .9 } },
  },
  {
    id: 'wall_word', name: '破壁真言', school: 'chaos', cost: 58,
    effect: '在锁妖塔与深渊里，敌方护甲、毒抗和减伤效果再削弱 65%。',
    rules: { towerWardBreak: .65 },
  },
  {
    id: 'emerald_rebirth', name: '甲木返生', school: 'formation', cost: 38,
    effect: '灵田每次成熟多收 1 株原灵草，变异率 +10%。',
    rules: { cropCopies: 2, mutationChance: .1 },
  },
  {
    id: 'return_journey', name: '万象归途', school: 'sect', cost: 40,
    effect: '分身每游历 3 次多带回 1 株星辰灵莲（信箱满了也照收）。',
    rules: { travelGiftEvery: 3 },
  },
  {
    id: 'astral_echo', name: '星轨回响', school: 'formation', cost: 45,
    effect: '星轨光束自动折射攻击另一名敌人，造成 72% 真实伤害。',
    rules: { laserEcho: .72 },
  },
  {
    id: 'thunder_reprise', name: '雷池返照', school: 'sword', cost: 46,
    effect: '放大招每命中 1 名敌人返还 5 点怒气，单次最多返还 25 点。',
    rules: { ultimateRefund: { perTarget: 5, max: 25 } },
  },
  {
    id: 'mirror_imprint', name: '时印双账', school: 'time', cost: 43,
    effect: '离线扫荡每结算 5 次额外送 1 次，照常拿灵石、道韵和掉落。',
    rules: { sweepEchoEvery: 5 },
  },
  {
    id: 'life_guard', name: '玄都护命', school: 'chaos', cost: 52,
    effect: '每层可消耗 50 点大招怒气抵挡 1 次致命伤，并保留 1 点血量。',
    rules: { lifeGuardCharge: 50 },
  },
];

export const LAW_WITNESSES: Record<string, string> = {
  reverse_venom: '在锁妖塔触发一次毒爆回怒',
  inverted_elements: '在洞府让一组五行相克转为加成',
  double_pupil: '在锁妖塔打出一次天道红暴',
  sumeru_wheel: '离线结算时拿到凝露或额外灵草',
  incense_mandate: '在锁妖塔触发一次护宗合击暴击',
  wall_word: '在锁妖塔打穿一次塔层减伤',
  emerald_rebirth: '从灵田收获额外原灵草',
  return_journey: '分身游历带回额外星辰灵莲',
  astral_echo: '在锁妖塔或擂台打出一次星轨折射',
  thunder_reprise: '在锁妖塔放大招命中敌人并返怒',
  mirror_imprint: '离线结算时触发一次额外扫荡',
  life_guard: '在锁妖塔消耗怒气挡下一次致命伤',
};

export const LAW_MAP: Readonly<Record<string, LawConfig>> = Object.fromEntries(LAWS.map((law) => [law.id, law]));
