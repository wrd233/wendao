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
    effect: '丹毒增益衰减线从 600 拉高到 2400；每 3 次毒爆自动回 12 点大招怒气（幻境 35% 概率触发）。',
    rules: { toxinThreshold: 2400, novaCharge: { chance: .35, amount: 12 } },
  },
  {
    id: 'inverted_elements', name: '五行倒悬', school: 'formation', cost: 36,
    effect: '洞府五行相克不再扣产，反而变成 +45% 增产（被克火台照常多产废丹）。',
    rules: { counterResonance: .45 },
  },
  {
    id: 'double_pupil', name: '重瞳剑意', school: 'sword', cost: 48,
    effect: '飞剑每约 3 次暴击就自动补 1 发同伤害飞剑；触发虚空剑影时附带 1.1 倍剑伤的落雷。',
    rules: { redCrit: { chance: .3, damage: 1, shadowThunder: 1.1 } },
  },
  {
    id: 'sumeru_wheel', name: '须弥岁轮', school: 'time', cost: 50,
    effect: '离线满效时长 +12 小时，凝露产量 ×1.6；每离线满 4 小时送高阶灵草（50% 暴击给 4 份）。',
    rules: { offlineHours: 12, dewYield: 1.6, offlineBounty: {
      intervalHour: 4, chance: .5, criticalYield: 4, herbs: ['ancient_star_lotus', 'nether_lotus', 'star_purple_lingzhi'],
    } },
  },
  {
    id: 'incense_mandate', name: '香火天威', school: 'sect', cost: 57,
    effect: '每约 3 次护宗合击触发 1 次爆发：伤害 ×2.2 并同步砸落雷与星轨光束。',
    rules: { incenseCrit: { chance: .32, damage: 2.2, laser: .7, thunder: .9 } },
  },
  {
    id: 'wall_word', name: '破壁真言', school: 'chaos', cost: 58,
    effect: '锁妖塔与深渊里直接打穿敌方 65% 的护甲、毒抗和层数减伤。',
    rules: { towerWardBreak: .65 },
  },
  {
    id: 'emerald_rebirth', name: '甲木返生', school: 'formation', cost: 38,
    effect: '洞府灵田每次成熟多收 1 株原灵草，且灵草变异率 +10%。',
    rules: { cropCopies: 2, mutationChance: .1 },
  },
  {
    id: 'return_journey', name: '万象归途', school: 'sect', cost: 40,
    effect: '元婴分身每游历 3 次必多带回 1 株星辰灵莲（信箱满了照样入库）。',
    rules: { travelGiftEvery: 3 },
  },
  {
    id: 'astral_echo', name: '星轨回响', school: 'formation', cost: 45,
    effect: '星轨光束命中后自动折射到另一名敌人身上，造成 72% 无视护甲真伤。',
    rules: { laserEcho: .72 },
  },
  {
    id: 'thunder_reprise', name: '雷池返照', school: 'sword', cost: 46,
    effect: '放大招每打中 1 个敌人返还 5 点怒气，单次大招最多返还 25 点。',
    rules: { ultimateRefund: { perTarget: 5, max: 25 } },
  },
  {
    id: 'mirror_imprint', name: '时印双账', school: 'time', cost: 43,
    effect: '离线扫荡每结算 5 次额外白送 1 次全额扫荡（灵石、道韵、掉落照拿）。',
    rules: { sweepEchoEvery: 5 },
  },
  {
    id: 'life_guard', name: '玄都护命', school: 'chaos', cost: 52,
    effect: '每层战斗可自动扣 50 点怒气挡下 1 次致命伤，强制保住 1 点血量不死。',
    rules: { lifeGuardCharge: 50 },
  },
];

export const LAW_WITNESSES: Record<string, string> = {
  reverse_venom: '装上后在锁妖塔触发 1 次毒爆回怒',
  inverted_elements: '装上后在洞府摆出 1 组五行相克反增产',
  double_pupil: '装上后在锁妖塔打出 1 次暴击补剑',
  sumeru_wheel: '装上后离线结算拿到 1 次凝露或额外高阶灵草',
  incense_mandate: '装上后在锁妖塔触发 1 次护宗合击爆发',
  wall_word: '装上后在锁妖塔打穿 1 次塔层减伤',
  emerald_rebirth: '装上后在洞府灵田多收 1 次额外灵草',
  return_journey: '装上后分身游历多带回 1 株星辰灵莲',
  astral_echo: '装上后在锁妖塔或擂台打出 1 次星轨折射',
  thunder_reprise: '装上后在锁妖塔放大招命中敌人返怒',
  mirror_imprint: '装上后离线结算触发 1 次额外扫荡',
  life_guard: '装上后在锁妖塔用怒气挡下 1 次致命伤',
};

export const LAW_MAP: Readonly<Record<string, LawConfig>> = Object.fromEntries(LAWS.map((law) => [law.id, law]));
