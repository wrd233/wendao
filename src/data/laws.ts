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
    effect: '丹毒过 2400 才渐缓，原为 600。毒爆积 35%，满则回 12 点神通；幻境按此几率。',
    rules: { toxinThreshold: 2400, novaCharge: { chance: .35, amount: 12 } },
  },
  {
    id: 'inverted_elements', name: '五行倒悬', school: 'formation', cost: 36,
    effect: '五行相克转为 +45% 混元共鸣，受克丹台仍能淬炼废丹。',
    rules: { counterResonance: .45 },
  },
  {
    id: 'double_pupil', name: '重瞳剑意', school: 'sword', cost: 48,
    effect: '飞剑暴击积 30%，满则等伤追剑；幻境按此几率。虚空剑影引雷，雷伤为剑伤的 1.1 倍。',
    rules: { redCrit: { chance: .3, damage: 1, shadowThunder: 1.1 } },
  },
  {
    id: 'sumeru_wheel', name: '须弥岁轮', school: 'time', cost: 50,
    effect: '闭关满效再延 12 小时，凝露 ×1.6。每满 4 小时添高阶灵材 1 份，五成机会改得 4 份。',
    rules: { offlineHours: 12, dewYield: 1.6, offlineBounty: {
      intervalHour: 4, chance: .5, criticalYield: 4, herbs: ['ancient_star_lotus', 'nether_lotus', 'star_purple_lingzhi'],
    } },
  },
  {
    id: 'incense_mandate', name: '香火天威', school: 'sect', cost: 57,
    effect: '护宗合击积 32%，满则威力 ×2.2，雷与星轨同落；幻境按此几率，余光随星轨增强。',
    rules: { incenseCrit: { chance: .32, damage: 2.2, laser: .7, thunder: .9 } },
  },
  {
    id: 'wall_word', name: '破壁真言', school: 'chaos', cost: 58,
    effect: '锁妖塔与深渊内，护甲、净毒与不动明王的余力再削 65%。',
    rules: { towerWardBreak: .65 },
  },
  {
    id: 'emerald_rebirth', name: '甲木返生', school: 'formation', cost: 38,
    effect: '灵田每熟多收原药 1 株，异变机会添 10 个百分点。',
    rules: { cropCopies: 2, mutationChance: .1 },
  },
  {
    id: 'return_journey', name: '万象归途', school: 'sect', cost: 40,
    effect: '分身每游历 3 趟多带一株太古星辰莲，信满照收。',
    rules: { travelGiftEvery: 3 },
  },
  {
    id: 'astral_echo', name: '星轨回响', school: 'formation', cost: 45,
    effect: '星轨再照一敌，真伤为原束的 72%。',
    rules: { laserEcho: .72 },
  },
  {
    id: 'thunder_reprise', name: '雷池返照', school: 'sword', cost: 46,
    effect: '老祖神通每中一敌回 5 点，一式至多回 25 点。',
    rules: { ultimateRefund: { perTarget: 5, max: 25 } },
  },
  {
    id: 'mirror_imprint', name: '时印双账', school: 'time', cost: 43,
    effect: '本体闭关循拓印每扫 5 趟添 1 趟，同得灵石、道韵与沿途所获。',
    rules: { sweepEchoEvery: 5 },
  },
  {
    id: 'life_guard', name: '玄都护命', school: 'chaos', cost: 52,
    effect: '每层可耗 50 点神通挡一次致命伤，留下 1 点气血。',
    rules: { lifeGuardCharge: 50 },
  },
];

export const LAW_WITNESSES: Record<string, string> = {
  reverse_venom: '锁妖塔中以毒爆返还神通充能',
  inverted_elements: '洞府中让一组相克转成共鸣',
  double_pupil: '锁妖塔中打出一次天道红暴',
  sumeru_wheel: '闭关时催生凝露或收取额外灵材',
  incense_mandate: '锁妖塔中让护宗合击激起香火暴击',
  wall_word: '锁妖塔中击穿一道域界减伤',
  emerald_rebirth: '从灵田收取额外原药',
  return_journey: '分身游历时带回一份额外灵莲',
  astral_echo: '锁妖塔或论道擂台打出星轨折射',
  thunder_reprise: '在锁妖塔用神通命中敌人并返还充能',
  mirror_imprint: '闭关时从拓印取得一次额外扫荡结算',
  life_guard: '在锁妖塔以神通充能抵挡致命伤',
};

export const LAW_MAP: Readonly<Record<string, LawConfig>> = Object.fromEntries(LAWS.map((law) => [law.id, law]));
