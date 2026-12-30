import type { MonsterKind, MonsterSpec, TalentKind, TowerKind, TowerSpec } from '../../engine/caveDao/defenseTypes.ts'

/**
 * Cost is the price of this step, not the total. The final two entries in a line
 * are peers. Ranges/speeds are in valley units, periods in simulation seconds.
 */
export const TOWERS: Record<TowerKind, TowerSpec[]> = {
  camp: [
    { name: '傀儡剑营', desc: '派出3名剑傀拦地面怪，移动旗子能换防。', cost: 85, range: 185, damage: 9, interval: .9, hp: 105 },
    { name: '傀儡剑营', desc: '每名剑傀有165血，单次攻击造成14伤害。', cost: 105, range: 200, damage: 14, interval: .8, hp: 165 },
    { name: '傀儡剑营', desc: '每名剑傀有240血，适合挡住高伤害妖将。', cost: 140, range: 215, damage: 20, interval: .75, hp: 240 },
    { name: '玄甲不动营', desc: '剑傀减伤52%，每秒回12血，挨打会反伤。', cost: 180, range: 230, damage: 25, interval: .75, hp: 395 },
    { name: '斩妖剑奴营', desc: '有46%概率闪避，打骨师或血量低于40%的怪伤害翻倍。', cost: 190, range: 235, damage: 30, interval: .5, hp: 275 },
  ],
  sword: [
    { name: '庚金飞剑台', desc: '每0.7秒射出1剑，优先打快到出口的怪，能打空中。', cost: 70, range: 210, damage: 23, interval: .7 },
    { name: '庚金飞剑台', desc: '每0.6秒打35物伤，适合追杀低甲快怪。', cost: 100, range: 225, damage: 35, interval: .6 },
    { name: '庚金飞剑台', desc: '每0.5秒打49物伤，适合拦截高法抗飞怪。', cost: 135, range: 240, damage: 49, interval: .5 },
    { name: '万剑青藤阁', desc: '每次最多打3只怪，减速1.6秒并挂毒3秒。', cost: 185, range: 250, damage: 49, interval: .55 },
    { name: '贯月狙妖亭', desc: '射程365，单发158物伤，有45%概率打出双倍。', cost: 205, range: 365, damage: 158, interval: 1.15 },
  ],
  cannon: [
    { name: '离火雷丹炮', desc: '只炸地面怪，爆炸半径85，适合清密集小怪。', cost: 110, range: 190, damage: 50, interval: 2.1 },
    { name: '离火雷丹炮', desc: '每1.95秒炸一次，范围内全吃78物伤。', cost: 130, range: 205, damage: 78, interval: 1.95 },
    { name: '离火雷丹炮', desc: '每1.8秒炸一次，范围内全吃112物伤。', cost: 165, range: 225, damage: 112, interval: 1.8 },
    { name: '九霄引雷塔', desc: '爆炸后雷电最多跳4次，每跳打70%法伤。', cost: 225, range: 245, damage: 131, interval: 1.6 },
    { name: '焚林炼狱炉', desc: '炸出持续4秒的火圈，每半秒再烧一次地面怪。', cost: 210, range: 240, damage: 138, interval: 1.8 },
  ],
  rune: [
    { name: '太阴玄符塔', desc: '每发38法伤，无视物甲，减速1.45秒，能打飞怪。', cost: 95, range: 200, damage: 38, interval: 1.15 },
    { name: '太阴玄符塔', desc: '每发59法伤，优先打快到出口的怪，能打飞怪。', cost: 115, range: 215, damage: 59, interval: 1.05 },
    { name: '太阴玄符塔', desc: '每0.95秒打83法伤，减速适合拖住厚甲怪。', cost: 150, range: 230, damage: 83, interval: .95 },
    { name: '缩地传送阵', desc: '每7秒把1只怪送回260距离，妖尊只退130。', cost: 195, range: 245, damage: 119, interval: .85 },
    { name: '化妖咒印塔', desc: '降低35点法抗4秒，有32%概率让敌人变兔1.5秒。', cost: 180, range: 250, damage: 122, interval: .8 },
  ],
  array: [
    { name: '聚灵阵枢塔', desc: '脉冲打出42法伤，连线塔攻速加12%，最多叠2座。', cost: 90, range: 190, damage: 42, interval: 2 },
    { name: '聚灵阵枢塔', desc: '脉冲打出68法伤，连线塔攻速加18%，最多叠2座。', cost: 120, range: 205, damage: 68, interval: 1.9 },
    { name: '聚灵阵枢塔', desc: '脉冲打出96法伤，连线塔攻速加24%，最多叠2座。', cost: 160, range: 220, damage: 96, interval: 1.8 },
    { name: '五行共鸣台', desc: '每6秒沿线放电，距线35内打220法伤并减速30%。', cost: 200, range: 235, damage: 130, interval: 1.6 },
    { name: '聚宝灵泉塔', desc: '范围内击杀多掉30%灵气，连线塔暴击率加20%。', cost: 190, range: 255, damage: 112, interval: 1.7 },
  ],
}

export const MONSTERS: Record<MonsterKind, MonsterSpec> = {
  imp:      { name: '山魈',     hp: 95,   speed: 58,  damage: 15, armor: .06, resist: 0,   leak: 1, bounty: 9 },
  wolf:     { name: '疾风妖狼', hp: 124,  speed: 108, damage: 18, armor: .03, resist: .12, leak: 1, bounty: 10 },
  mist:     { name: '遁雾鬼修', hp: 185,  speed: 72,  damage: 22, armor: .08, resist: .48, leak: 2, bounty: 14 },
  golem:    { name: '厚甲石傀', hp: 390,  speed: 37,  damage: 50, armor: .83, resist: .03, leak: 3, bounty: 20 },
  crow:     { name: '飞天赤鸦', hp: 136,  speed: 88,  damage: 0,  armor: .05, resist: .19, leak: 2, bounty: 11 },
  bone:     { name: '白骨卒',   hp: 85,   speed: 64,  damage: 16, armor: .14, resist: .08, leak: 1, bounty: 7 },
  summoner: { name: '招魂骨师', hp: 440,  speed: 44,  damage: 29, armor: .12, resist: .44, leak: 3, bounty: 22 },
  bomber:   { name: '破阵自爆魔', hp: 182, speed: 81,  damage: 75, armor: .21, resist: .03, leak: 3, bounty: 15 },
  guard:    { name: '黑鬃妖卫', hp: 258,  speed: 52,  damage: 35, armor: .27, resist: .17, leak: 2, bounty: 14 },
  chief:    { name: '镇关妖将', hp: 1280, speed: 40,  damage: 65, armor: .38, resist: .22, leak: 6, bounty: 48 },
  lord:     { name: '蚀心妖尊', hp: 9400, speed: 32,  damage: 95, armor: .39, resist: .32, leak: 20, bounty: 100 },
  burrower: { name: '钻地穿山妖', hp: 345, speed: 61, damage: 34, armor: .28, resist: .1, leak: 2, bounty: 18 },
  splitter: { name: '噬灵泥蛭', hp: 320, speed: 56, damage: 32, armor: .2, resist: .1, leak: 2, bounty: 23 },
  mite: { name: '幼蛭', hp: 64, speed: 134, damage: 10, armor: 0, resist: 0, leak: 1, bounty: 6 },
  shaman: { name: '妖巫祭司', hp: 510, speed: 41, damage: 24, armor: .12, resist: .4, leak: 3, bounty: 32 },
  thief: { name: '盗灵鼠', hp: 128, speed: 118, damage: 14, armor: 0, resist: .1, leak: 1, bounty: 8 },
  thunder_hawk: { name: '雷翼枭', hp: 220, speed: 93, damage: 0, armor: .06, resist: .81, leak: 2, bounty: 17 },
  frost_wraith: { name: '寒渊冰灵', hp: 212, speed: 60, damage: 28, armor: .08, resist: .42, leak: 2, bounty: 17 },
  armored_rhino: { name: '玄铁犀妖', hp: 590, speed: 38, damage: 66, armor: .88, resist: .1, leak: 4, bounty: 32 },
  venom_toad: { name: '毒沼巨蟾', hp: 470, speed: 52, damage: 39, armor: .34, resist: .15, leak: 3, bounty: 28 },
  banner_demon: { name: '妖旗督军', hp: 780, speed: 49, damage: 45, armor: .37, resist: .23, leak: 4, bounty: 39 },
  mirror_fiend: { name: '镜面魔将', hp: 970, speed: 46, damage: 55, armor: .26, resist: .29, leak: 5, bounty: 43 },
  bulwark: { name: '持盾妖卫', hp: 265, speed: 52, damage: 32, armor: .21, resist: .16, leak: 2, bounty: 18 },
  boss_wolf: { name: '青岚狼母', hp: 4100, speed: 49, damage: 65, armor: .19, resist: .14, leak: 20, bounty: 90 },
  boss_ember: { name: '烬衣侯', hp: 6200, speed: 38, damage: 76, armor: .3, resist: .23, leak: 20, bounty: 95 },
  boss_frost: { name: '玄冥骨尊', hp: 7400, speed: 34, damage: 82, armor: .33, resist: .26, leak: 20, bounty: 100 },
  boss_venom: { name: '宿螟毒祖', hp: 8200, speed: 33, damage: 83, armor: .34, resist: .25, leak: 20, bounty: 100 },
}

export const COUNTERS: Record<MonsterKind, string> = {
  imp: '每只漏掉扣1血，用剑营堵路，雷炮打成群小怪。',
  guard: '物甲27%，让剑傀拦住，再用玄符塔打。',
  chief: '漏掉扣6血，先用分身挡住，再用陨火砸。',
  wolf: '跑得快，每秒走108，用剑营和分身分批拦。',
  mist: '每6秒隐身穿过拦截，现身后用飞剑补刀。',
  golem: '物甲83%，用玄符塔或阵枢塔的法伤打穿。',
  crow: '飞行避开剑营和炮击，用飞剑或玄符塔拦截。',
  bone: '只有85血，但经常成群出现，用雷炮一起炸。',
  summoner: '每4.8秒召唤白骨卒，斩妖剑奴营打它伤害翻倍。',
  bomber: '被拦就自爆，封附近的塔2秒，派分身提前引爆。',
  burrower: '剩60%血时钻地加速，无敌2.5秒，在后方留塔。',
  splitter: '死后分成2只幼蛭，提前在后方准备范围攻击。',
  mite: '每秒跑134，漏掉扣1血，在出口放分身。',
  shaman: '每4秒给周围120内同伴回12%血并加盾，先杀它。',
  thief: '潜行靠近塔偷8灵气，现身后击杀能追回双倍。',
  thunder_hawk: '空中法抗81%，用飞剑台或狙妖亭点杀。',
  frost_wraith: '死亡时冻住最近的塔2.5秒，连线雷炮能防冻。',
  armored_rhino: '物甲88%，无法传送，用玄符塔减速并打穿物甲。',
  venom_toad: '每5秒朝最近剑营吐毒，剑傀受伤增加40%。',
  banner_demon: '附近同伴加速25%且免减速，优先用陨火打掉。',
  mirror_fiend: '开镜时反弹30%单体伤害，塔被反弹会延迟开火。用炮击或持续伤害。',
  bulwark: '进场带160点护盾，用范围攻击先破盾。',
  boss_wolf: '每7秒召2只妖狼，附近狼群加速40%，用炮清狼。',
  boss_ember: '每7秒喷火清掉附近剑傀，脚下留火，及时移旗。',
  boss_frost: '每8秒冻住最近2座塔5秒，移阵主靠近解冻。',
  boss_venom: '每掉25%血放出3只幼蛭，毒云会回血，用陨火追击。',
  lord: '每9秒封1座塔6秒，两路同时召卫，留80灵气劈雷。',
}

export const HEROES = {
  sword_master: { name: '本尊剑修', chapter: 0, desc: '近战拦怪，每打5次挥出剑气，周围地面怪受74伤害。' },
  array_elder: { name: '阵法长老', chapter: 1, desc: '射程170，能打飞怪、解封身边塔。每12秒让最近塔攻速加40%，持续6秒。' },
  iron_warden: { name: '玄甲护法', chapter: 2, desc: '864血，减伤55%，同时拦3只怪，每6秒震晕周围小怪。' },
}

export const TALENTS: Record<TalentKind, { name: string; desc: string }[]> = {
  camp: [
    { name: '铁衣', desc: '所有剑营的剑傀多25%血，能多扛几次攻击。' },
    { name: '续命', desc: '剑傀倒下后等6秒就能复活，比原来快2秒。' },
    { name: '砺刃', desc: '剑傀每次近战多打25%伤害，适合守路口。' },
    { name: '快剑', desc: '剑傀攻击间隔缩短15%，更快清掉堵在路上的怪。' },
    { name: '重甲', desc: '剑傀受到的普通攻击伤害减少20%，更能扛。' },
  ],
  sword: [
    { name: '天目', desc: '飞剑台射程增加15%，能同时照顾更远的岔路。' },
    { name: '争先', desc: '飞剑攻击间隔缩短15%，更容易追上快怪。' },
    { name: '凿甲', desc: '每剑无视30个百分点物甲，专打重甲怪。' },
    { name: '射空', desc: '飞剑命中飞行怪时伤害增加35%，克制雷翼枭。' },
    { name: '追击', desc: '目标剩血不足一半时，飞剑伤害再加25%。' },
  ],
  cannon: [
    { name: '扩散', desc: '雷炮爆炸半径增加20%，一次能炸到更多怪。' },
    { name: '烘炉', desc: '雷炮爆炸伤害增加15%，连锁雷电也会变强。' },
    { name: '回收', desc: '拆除任意塔返还90%灵气，方便换塔补防。' },
    { name: '装填', desc: '雷炮攻击间隔缩短15%，适合清连续的怪群。' },
    { name: '破甲', desc: '炮弹爆炸无视25个百分点物甲，能打重甲怪。' },
  ],
  rune: [
    { name: '长河', desc: '玄符塔射程增加15%，能更早打到厚甲怪。' },
    { name: '玄冰', desc: '玄符攻击伤害增加15%，对付高物甲更快。' },
    { name: '凝霜', desc: '中符的怪移速降低50%，方便其他塔补刀。' },
    { name: '速写', desc: '玄符攻击间隔缩短15%，让更多敌人减速。' },
    { name: '破法', desc: '玄符攻击无视20个百分点法抗，能打高法抗怪。' },
  ],
  array: [
    { name: '扩阵', desc: '阵枢塔射程增加15%，脉冲能打到更远的怪。' },
    { name: '强震', desc: '阵枢塔每次脉冲伤害加25%，能更快破盾。' },
    { name: '聚能', desc: '每座阵枢的攻速光环额外增加4个百分点。' },
    { name: '连发', desc: '阵枢塔脉冲间隔缩短20%，能更快清群怪。' },
    { name: '震荡', desc: '阵枢塔脉冲波及半径从55扩大到85。' },
  ],
  seal: [
    { name: '纳气', desc: '每局开场多带35灵气，可以提前补一座塔。' },
    { name: '分身', desc: '每次召3个分身，空闲时能远程攻击地面怪。' },
    { name: '留火', desc: '陨火落地后留下4秒火圈，持续烧伤地面怪。' },
    { name: '快召', desc: '召唤分身冷却从16秒降到13秒，更快补防。' },
    { name: '天火', desc: '陨火冷却从45秒降到36秒，能更频繁清场。' },
  ],
}
