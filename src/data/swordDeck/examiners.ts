import type { TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';
import type { Examiner, Intent } from '../../engine/swordDeck/types';

// The pond borrows the silhouette of a witness. Never turn a familiar face into
// a new identity in the chronicle, or award a meeting with that person.
export const EXAMINER_PORTRAITS: TiandaoPortrait[] = [
  'ferryman-guest', 'asheng', 'xiaoman', 'zhiyao', 'yunxiu', 'lu-qingsong', 'keeper',
];

function intent(kind: Intent['kind'], name: string, damage: number, block: number, description: string): Intent {
  return { kind, name, damage, block, description };
}

export const EXAMINERS: Examiner[] = [
  {
    rank: 1, name: '寒潭剑客', form: 'flying_sword', hp: 86, poise: 18,
    intents: [
      intent('attack', '拂水', 12, 0, '浅探一剑，先看他腕下。'),
      intent('charge', '隔溪', 31, 0, '蓄力直取对岸，破定可截下。'),
      intent('defend', '听水', 0, 8, '退回潭畔护身。'),
      intent('attack', '柳下回锋', 16, 0, '剑随柳枝折回。'),
    ],
  },
  {
    rank: 2, name: '断岳苦行僧', form: 'heavy_melee', hp: 108, poise: 23,
    intents: [
      intent('defend', '立石', 0, 11, '沉肩守势，下一剑极重。'),
      intent('charge', '山倾', 40, 0, '一击如山，趁蓄力断其势。'),
      intent('attack', '担柴', 17, 0, '卸力后横扫。'),
      intent('charge', '落磬', 33, 0, '重剑将至，破定可止。'),
    ],
  },
  {
    rank: 3, name: '紫霄雷童', form: 'thunder_cast', hp: 124, poise: 21,
    intents: [
      intent('charge', '鸣瓦', 31, 0, '头雷已近，先截雷引。'),
      intent('disrupt', '分电', 13, 0, '电光穿隙，莫只顾护身。'),
      intent('attack', '追鼓', 18, 0, '短雷追身。'),
      intent('charge', '破云', 43, 0, '云缝转白，趁此刻破定。'),
      intent('defend', '藏电', 0, 8, '雷息尽藏，正可整剑。'),
    ],
  },
  {
    rank: 4, name: '丹蜕剑奴', form: 'venom_aura', hp: 140, poise: 25,
    intents: [
      intent('disrupt', '针孔', 14, 0, '剑细如针，专寻护身缺处。'),
      intent('attack', '春蚕', 18, 4, '在茧中出剑，余丝仍能护体。'),
      intent('charge', '蝶破茧', 42, 0, '双翅未展，破定截剑。'),
      intent('defend', '解衣', 0, 13, '旧蜕护身。'),
    ],
  },
  {
    rank: 5, name: '无铭星客', form: 'orbit_array', hp: 144, poise: 28,
    intents: [
      intent('attack', '移星', 16, 7, '移剑换位，攻守兼备。'),
      intent('defend', '执斗', 0, 15, '斗柄悬空，次合星坠。'),
      intent('charge', '天倾西北', 45, 0, '趁星未坠，截其蓄力。'),
      intent('disrupt', '断纬', 18, 0, '星线割开护身。'),
      intent('attack', '归藏', 21, 0, '众星收束，锋芒归一。'),
    ],
  },
  {
    rank: 6, name: '折锋剑魔', form: 'heavy_melee', hp: 172, poise: 31,
    intents: [
      intent('disrupt', '裂帛', 18, 0, '截衣破守，不能只退。'),
      intent('charge', '折锋', 46, 0, '剑折仍有刃，破定截住。'),
      intent('attack', '换手', 23, 0, '断锋换到左手。'),
      intent('charge', '焚鞘', 43, 0, '鞘已燃，蓄力后便出剑。'),
      intent('defend', '拾刃', 0, 10, '俯身拾刃，尚有余力自护。'),
    ],
  },
  {
    rank: 7, name: '太初古剑尊', form: 'flying_sword', hp: 164, poise: 33,
    intents: [
      intent('attack', '近岸三叶', 19, 3, '一剑掠过，三叶齐断。'),
      intent('charge', '隔岸一叶', 44, 0, '剑意将渡江，先破其定。'),
      intent('disrupt', '解缆', 18, 0, '剑穿绳结，难以尽挡。'),
      intent('defend', '收剑三寸', 0, 16, '停锋守静，暂得喘息。'),
      intent('charge', '万兵归宗', 49, 0, '万剑悬江，破定可止。'),
      intent('attack', '明日仍练', 23, 0, '复从头起，再试一剑。'),
    ],
  },
];
