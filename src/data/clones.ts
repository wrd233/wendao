import type { CloneJob } from '../types/longLife';

export const CLONE_JOBS: Record<CloneJob, { name: string; description: string; seconds: number }> = {
  idle: { name: '静修待命', description: '调息待命，可随时重新派遣。', seconds: 0 },
  furnace: { name: '坐镇丹房', description: '在黄金窗口内耗用本体神识，自动压炉。', seconds: 0 },
  tower: { name: '常驻锁妖塔', description: '按拓印扫荡，获得灵石、灵草与古宝碎片。', seconds: 150 },
  travel: { name: '下山游历', description: '带回灵材和游记，每三趟逢一场黑市拍卖。', seconds: 720 },
};

export const MAX_JOURNEY_NOTICES = 8;
export const FRAGMENTS_PER_RELIC = 12;
export const FRAGMENT_RELIC = 'relic_wandering_seal';

export interface JourneyReward {
  stones?: number;
  herbs?: Record<string, number>;
  relicId?: string;
  heartDemon?: number;
}

export interface AuthorityRequirement {
  realm: number;
  spirit: number;
  pressure: number;
}

interface JourneyConfig {
  id: string;
  name: string;
  description: string;
  codexId: string;
}

export interface JourneyEvent extends JourneyConfig {
  kind: 'journey';
  choices: readonly {
    id: string;
    name: string;
    description: string;
    cost?: number;
    authority?: AuthorityRequirement;
    reward: JourneyReward;
  }[];
}

export interface AuctionEvent extends JourneyConfig {
  kind: 'auction';
  reserve: number;
  increment: number;
  authority: AuthorityRequirement;
  reward: JourneyReward;
}

export const JOURNEY_EVENTS: readonly (JourneyEvent | AuctionEvent)[] = [
  {
    id: 'robber_pass', kind: 'journey', name: '劫修封渡', codexId: 'codex_world_robber_pass',
    description: '渡口铁索横江，劫修扣下几艘运药的篷船。',
    choices: [
      { id: 'escort', name: '护船闯关', description: '获 380 灵石，平复 12 心魔。', reward: { stones: 380, heartDemon: -12 } },
      { id: 'bargain', name: '赎回货箱', description: '付 260 灵石，获雷纹赤芝和霜铃花。', cost: 260,
        reward: { herbs: { thunder_fungus: 2, snowbell: 3 } } },
      { id: 'dominate', name: '威压反夺', description: '夺得 1,180 灵石，心魔 +24。',
        authority: { realm: 5, spirit: 850, pressure: 760 }, reward: { stones: 1180, heartDemon: 24 } },
    ],
  },
  {
    id: 'moon_ferry', kind: 'journey', name: '月渡寻种', codexId: 'codex_world_moon_ferry',
    description: '荒渡浮来一只无灯扁舟，客人愿以月华稻种换一夜庇护。',
    choices: [
      { id: 'host', name: '借舟留客', description: '获月华灵稻和种植许可，心魔 −10。', reward: { herbs: { moon_spirit_rice: 2 }, heartDemon: -10 } },
      { id: 'lade', name: '另买一袋', description: '付 420 灵石，获六株月华灵稻。', cost: 420, reward: { herbs: { moon_spirit_rice: 6 } } },
      { id: 'pressure', name: '以灵压索赠', description: '得八株月华灵稻，心魔 +20。',
        authority: { realm: 5, spirit: 1050, pressure: 845 }, reward: { herbs: { moon_spirit_rice: 8 }, heartDemon: 20 } },
    ],
  },
  {
    id: 'ink_library', kind: 'journey', name: '雾中藏经船', codexId: 'codex_world_ink_library',
    description: '潮雾藏着一方散修旧藏。船主只与见过雷光的人做生意。',
    choices: [
      { id: 'read', name: '临摹残卷', description: '收录游记，获 440 灵石。', reward: { stones: 440 } },
      { id: 'donate', name: '供灯续经', description: '付 340 灵石，获九幽冥毒莲并平复 28 心魔。', cost: 340, reward: { herbs: { nether_lotus: 1 }, heartDemon: -28 } },
      { id: 'reveal', name: '以神识逼显暗仓', description: '获紫微太虚芝和 650 灵石，心魔 +30。',
        authority: { realm: 5, spirit: 1200, pressure: 900 }, reward: { herbs: { star_purple_lingzhi: 1 }, stones: 650, heartDemon: 30 } },
    ],
  },
  {
    id: 'lot_jade', kind: 'auction', name: '黑市拍卖 · 敛息玉佩', codexId: 'codex_world_auction_jade',
    description: '一枚旧玉能藏元婴气机。戴斗笠的道友已经递上竞价。',
    reserve: 2600, increment: 200, authority: { realm: 5, spirit: 1000, pressure: 850 },
    reward: { relicId: 'relic_hidden_jade' },
  },
  {
    id: 'lot_moon', kind: 'auction', name: '黑市拍卖 · 太古莲匣', codexId: 'codex_world_auction_moon',
    description: '玉匣存着过夜灵种和珍稀变异灵药。',
    reserve: 1800, increment: 150, authority: { realm: 5, spirit: 900, pressure: 810 },
    reward: { herbs: { ancient_star_lotus: 3, jade_dew_orchid: 2, star_purple_lingzhi: 1 } },
  },
];

export const JOURNEY_MAP: Readonly<Record<string, JourneyEvent | AuctionEvent>> =
  Object.fromEntries(JOURNEY_EVENTS.map((event) => [event.id, event]));
