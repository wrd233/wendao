import type { RoguelikeBoon } from '../types/combat';

export interface TowerEventReward {
  essence?: number;
  mastery?: number;
  herb?: [id: string, count: number];
  deduction?: number;
  stones?: number;
  heal?: number;
  boon?: RoguelikeBoon;
}

interface TowerEventChoice {
  label: string;
  result: string;
  reward: TowerEventReward;
  risk?: { chance: number; hurt: number };
}

interface TowerEvent {
  id: string;
  name: string;
  scene: string;
  choices: readonly [TowerEventChoice, TowerEventChoice];
}

export interface TowerEventOffer {
  event: TowerEvent;
  wave: number;
}

export const TOWER_EVENTS: readonly TowerEvent[] = [
  {
    id: 'sword_grave', name: '古剑冢残剑', scene: '百剑皆锈，唯独一截断锋在雨里鸣响。',
    choices: [
      { label: '借锋炼魄', result: '器魄 +22', reward: { essence: 22 }, risk: { chance: .65, hurt: .2 } },
      { label: '收取铁屑', result: '器魄 +8', reward: { essence: 8 } },
    ],
  },
  {
    id: 'abandoned_furnace', name: '无主丹炉', scene: '炉盖仍温，青烟中两朵莲花各自舒展。',
    choices: [
      { label: '揭盖取莲', result: '九幽冥毒莲 ×2', reward: { herb: ['nether_lotus', 2] }, risk: { chance: .6, hurt: .22 } },
      { label: '采炉边花', result: '碧玉凝露兰 ×1', reward: { herb: ['jade_dew_orchid', 1] } },
    ],
  },
  {
    id: 'star_stele', name: '残破星碑', scene: '断碑上星轨逆行，最亮的一线没入裂隙。',
    choices: [
      { label: '逆推星象', result: '推演点 +8', reward: { deduction: 8 }, risk: { chance: .55, hurt: .17 } },
      { label: '描下残纹', result: '推演点 +3', reward: { deduction: 3 } },
    ],
  },
  {
    id: 'demon_mirror', name: '心魔古镜', scene: '镜中是你迟了一息才斩出的那一剑。',
    choices: [
      { label: '入镜问心', result: '临战道悟 +40', reward: { mastery: 40 }, risk: { chance: .6, hurt: .25 } },
      { label: '记下影中剑', result: '临战道悟 +14', reward: { mastery: 14 } },
    ],
  },
  {
    id: 'wandering_swordsman', name: '游方剑客', scene: '蓑衣客拔剑拦路，笑问可否借你一式。',
    choices: [
      { label: '接他半招', result: '本趟飞剑伤害 ×1.4', reward: {
        boon: { id: 'event_traveling_blade', name: '蓑客借锋', rarity: 'epic', archetype: 'sword',
          description: '本趟飞剑伤害 ×1.4。', effect: { swordDamageMore: 1.4 } },
      }, risk: { chance: .65, hurt: .24 } },
      { label: '请教一式', result: '临战道悟 +16', reward: { mastery: 16 } },
    ],
  },
  {
    id: 'hidden_spring', name: '灵脉秘泉', scene: '石壁渗出的清泉逆流而上，冲得墨痕发亮。',
    choices: [
      { label: '循水引脉', result: '本趟每层额外回复 18% 气血', reward: {
        boon: { id: 'event_spring_mercy', name: '灵泉归身', rarity: 'epic', archetype: 'formation',
          description: '本趟每层额外回复 18% 气血。', effect: { waveHeal: .18 } },
      }, risk: { chance: .7, hurt: .18 } },
      { label: '掬水回息', result: '立刻回复 28% 气血', reward: { heal: .28 } },
    ],
  },
  {
    id: 'war_drum', name: '太古战鼓', scene: '鼓面无槌自振，与上一层妖气隔墙呼应。',
    choices: [
      { label: '击鼓续威', result: '本趟神通伤害 ×1.6', reward: {
        boon: { id: 'event_drum_echo', name: '战鼓余威', rarity: 'epic', archetype: 'thunder',
          description: '本趟神通伤害 ×1.6。', effect: { ultimateMore: 1.6 } },
      }, risk: { chance: .6, hurt: .22 } },
      { label: '拓下鼓纹', result: '推演点 +4', reward: { deduction: 4 } },
    ],
  },
  {
    id: 'iron_coffin', name: '玄铁商棺', scene: '棺里传来算盘声，一张契纸从锁孔滑出。',
    choices: [
      { label: '破锁开匣', result: '灵石 +360', reward: { stones: 360 }, risk: { chance: .55, hurt: .25 } },
      { label: '只取定金', result: '灵石 +120', reward: { stones: 120 } },
    ],
  },
];

export function rollTowerEvent(wave: number, lastId: string | null, boons: readonly RoguelikeBoon[], random = Math.random): TowerEventOffer {
  const pool = TOWER_EVENTS.filter((event) => event.id !== lastId &&
    !event.choices.some(({ reward }) => boons.some(({ id }) => id === reward.boon?.id)));
  return { event: pool[Math.floor(random() * pool.length)], wave };
}


export const TOWER_EVENT_BOON_LABELS: Readonly<Partial<Record<string, string>>> = {
  event_traveling_blade: '剑伤×1.4', event_spring_mercy: '每层气血+18%', event_drum_echo: '神通×1.6',
};
