import type { Device, Element, Foe, Offer, Pulse } from '../../engine/caveDao/types.ts'

/** The first five are also the loan set. Periods are simulation ticks;
 * mirrors count neighbouring shots, not seconds. */
function engine(key: string, name: string, element: Pulse, period: number, power: number,
  description: string, home: string, boost = false): Device {
  return { key, name, element, role: boost ? 'boost' : 'attack', size: 1, period, power, description, home }
}
function lens(key: string, name: string, period: number, power: number, description: string,
  blueprint?: string): Device {
  return { key, name, element: 'none', role: 'wonder', size: 2, period, power, description,
    home: blueprint ?? 'taiji_pool', blueprint }
}
export const DEVICES: Device[] = [
  engine('spring', '灵泉', 'water', 17, 11, '紧邻青藤，泉水催出三叉毒藤。', 'spirit_spring'),
  engine('vine', '青藤箭楼', 'wood', 22, 13, '借水射出三叉缚藤，为火埋下引线。', 'herb_plot'),
  engine('furnace', '赤焰丹台', 'fire', 26, 22, '正邻草木，遇毒藤便引燃一片山林。', 'pill_furnace_node'),
  engine('stele', '玄岩镇碑', 'earth', 33, 26, '火来石裂，震退并眩晕山道群妖。', 'meditation_mat'),
  engine('sword', '庚金剑台', 'metal', 15, 16, '土来破甲，三座金阵齐剑斩将。', 'sword_pool'),

  engine('pond', '寒潭', 'water', 23, 16, '潭水凝霜，受击者步履愈缓。', 'taiyin_pool'),
  engine('mist', '雨霁亭', 'water', 12, 8, '细雨频落，贴近奇观便能疾速引灵。', 'jade_temper_pool'),
  engine('surge', '归潮渡', 'water', 28, 23, '回潮多开一支水箭，追击先至者。', 'spirit_spring'),
  engine('brook', '流觞台', 'water', 23, 9, '温泉绕石，四邻出手更快。', 'jade_temper_pool', true),

  engine('thorns', '荆棘篱', 'wood', 29, 17, '荆棘挂身，毒伤长留山道。', 'herb_plot'),
  engine('pine', '万松楼', 'wood', 16, 10, '松针轻疾，接水后分射敌群。', 'herb_plot'),
  engine('ivy', '千丝萝', 'wood', 25, 13, '额外分出一蔓，牵住后阵。', 'herb_plot'),
  engine('cedar', '青帝幢', 'wood', 26, 9, '青气引生，四邻阵器蓄势增威。', 'herb_plot', true),

  engine('flag', '离火幡', 'fire', 23, 17, '烈焰随幡扬起，焚林更广。', 'bane_banner'),
  engine('ash', '余烬炉', 'fire', 32, 27, '赤炭深埋，火伤久久不灭。', 'bagua_furnace'),
  engine('torch', '流萤盏', 'fire', 14, 12, '轻焰引爆青藤，短促而急。', 'pill_furnace_node'),
  engine('sun', '赤明坛', 'fire', 29, 17, '赤日照耀，邻器破去一层妖甲。', 'thunder_pavilion', true),

  engine('bell', '戊土钟', 'earth', 38, 30, '钟鸣山震，晕眩更久。', 'soul_stele'),
  engine('fault', '裂岳台', 'earth', 27, 21, '山岩翻涌，将妖兽推回山脚。', 'meditation_mat'),
  engine('fort', '重峦壁', 'earth', 44, 41, '巨石缓落，一击镇住厚甲。', 'meditation_mat'),
  engine('clay', '黄庭座', 'earth', 30, 16, '拱护四邻，令旁侧法器更快举势。', 'aura_monolith', true),

  engine('spire', '斩妖亭', 'metal', 24, 27, '专拣强敌落剑，击中妖将威力倍增。', 'sword_tomb'),
  engine('edge', '飞霜剑阵', 'metal', 11, 12, '剑出如风，密斩同一只妖兽。', 'wind_bell_pavilion'),
  engine('saber', '贯月刃', 'metal', 21, 21, '刃光更宽，一线敌人皆受其锋。', 'sword_pool'),
  engine('forge', '白虎铸台', 'metal', 22, 14, '金气淬锋，令相邻飞剑威势更盛。', 'sword_pool', true),

  lens('mirror', '太初八卦镜', 7, 73, '占四格。邻器纳光，穿透妖潮最密之处。'),
  lens('cauldron', '镇妖青铜鼎', 8, 91, '占四格。收纳四周灵光，坍缩震散群妖。'),
  lens('hall', '九霄引雷殿', 6, 83, '洞府所传。四格引雷，贯穿妖群并震慑。', 'thunder_hall'),
  lens('gallery', '剑魄长廊', 5, 60, '洞府所传。四格剑阵，破尽沿途甲胄。', 'sword_corridor'),
  lens('taiji', '太极造化池', 7, 104, '洞府所传。四格化界，远近妖兽一同坍缩。', 'taiji_pool'),
  { key: 'core', name: '掌中洞天核', role: 'core', element: 'none', size: 1, period: 10, power: 76,
    home: 'pocket_core', description: '借来一方洞天，收四邻灵光，化八卦光柱。' },
]

export const DEVICE = Object.fromEntries(DEVICES.map(d => [d.key, d])) as Record<string, Device>

function seal(key: string, name: string, element: Element, description: string): Offer {
  return { key, name, element, description, kind: 'seal' }
}
export const SEALS: Offer[] = [
  seal('hail', '凝露印', 'water', '水箭凝寒，留敌更久。'),
  seal('flood', '沧浪印', 'water', '回潮催动四邻，额外再引一息。'),
  seal('root', '缠根印', 'wood', '毒藤再分一枝，毒伤入骨。'),
  seal('forest', '碧野印', 'wood', '木系无须灵泉也能双射缚藤。'),
  seal('embers', '燎原印', 'fire', '火海向山道两侧扩散，烧灼更烈。'),
  seal('spark', '流火印', 'fire', '焚林引爆毒藤后，余烬再附新毒。'),
  seal('quarry', '崩山印', 'earth', '地裂的震退与眩晕更强。'),
  seal('bastion', '磐石印', 'earth', '阵眼回复三十，往后每次受创少一。'),
  seal('rain', '剑雨印', 'metal', '金剑穿甲更宽，命中首领加重一击。'),
  seal('edgeBond', '合刃印', 'metal', '三座金器共鸣，合力追击强敌。'),
  seal('storm', '青霆印', 'none', '周天落雷后，余威扫荡周围。'),
  seal('prism', '折光印', 'none', '每次邻器开火，奇观与洞天核双倍纳光。'),
  seal('blend', '合和印', 'none', '相克化作共鸣，不再拖慢出手。'),
  seal('rest', '长生印', 'none', '每守住一潮，阵眼复原十二。'),
]

export const REACTIONS: Record<Pulse, { title: string; detail: string }> = {
  wood: { title: '水生木', detail: '三叉毒藤缠妖' },
  fire: { title: '木生火', detail: '引藤成焚林火海' },
  earth: { title: '火生土', detail: '熔岩地裂震退群妖' },
  metal: { title: '土生金', detail: '剑雨穿甲破敌' },
  water: { title: '金生水', detail: '回潮催动四邻' },
}

export interface Wave {
  name: string
  description: string
  count: number
  hp: number
  /** Percentile boundaries for wolves and stone guardians. */
  mix: [number, number]
  boss?: 'general' | 'demon'
  bossHp?: number
  foe: Foe
}
export const WAVES: Wave[] = [
  { name: '狼烟初起', description: '疾行妖狼从四门奔来。', hp: 84, count: 42, mix: [100, 100], foe: 'wolf' },
  { name: '石门夜动', description: '厚甲石傀当前，土生金能破其甲。', hp: 99, count: 50, mix: [55, 100], foe: 'stone' },
  { name: '妖将叩关', description: '镇关妖将踏碎山岩，聚火剑锋以对。', hp: 111, count: 55, mix: [45, 75], foe: 'general', boss: 'general', bossHp: 415 },
  { name: '迷雾行军', description: '遁雾鬼修疾行，毒藤能令其现身。', hp: 132, count: 62, mix: [30, 54], foe: 'shade' },
  { name: '百鬼奔山', description: '兽潮密集，焚林与折光尤宜。', hp: 154, count: 72, mix: [38, 71], foe: 'stone' },
  { name: '蚀阵心魔', description: '蚀阵心魔大尊亲至，万勿令其破门。', hp: 184, count: 80, mix: [32, 65], foe: 'demon', boss: 'demon', bossHp: 805 },
]
