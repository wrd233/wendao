import type { MonsterKind, MonsterSpec, TalentKind, TowerKind, TowerSpec } from '../../engine/caveDao/defenseTypes.ts'

/**
 * Cost is the price of this step, not the total. The final two entries in a line
 * are peers. Ranges/speeds are in valley units, periods in simulation seconds.
 */
export const TOWERS: Record<TowerKind, TowerSpec[]> = {
  camp: [
    { name: '傀儡剑营', desc: '三傀下山拦路，可移旗。', cost: 85, range: 185, damage: 9, interval: .9, hp: 105 },
    { name: '傀儡剑营', desc: '披上藤甲，撑得更久。', cost: 105, range: 200, damage: 14, interval: .8, hp: 165 },
    { name: '傀儡剑营', desc: '三剑齐出，险道可守。', cost: 140, range: 215, damage: 20, interval: .75, hp: 240 },
    { name: '玄甲不动营', desc: '引敌近身，反震回血。', cost: 180, range: 230, damage: 25, interval: .75, hp: 395 },
    { name: '斩妖剑奴营', desc: '闪身双斩，追杀残敌与骨师。', cost: 190, range: 235, damage: 30, interval: .5, hp: 275 },
  ],
  sword: [
    { name: '庚金飞剑台', desc: '快剑点杀，能斩飞妖。', cost: 70, range: 210, damage: 23, interval: .7 },
    { name: '庚金飞剑台', desc: '剑锋更利，出手更快。', cost: 100, range: 225, damage: 35, interval: .6 },
    { name: '庚金飞剑台', desc: '剑随影至，专收漏网。', cost: 135, range: 240, damage: 49, interval: .5 },
    { name: '万剑青藤阁', desc: '一发数剑，缚足淬毒。', cost: 185, range: 250, damage: 49, interval: .55 },
    { name: '贯月狙妖亭', desc: '远引一剑，常能重创妖将。', cost: 205, range: 365, damage: 158, interval: 1.15 },
  ],
  cannon: [
    { name: '离火雷丹炮', desc: '砸散地上群妖，打不到空中。', cost: 110, range: 190, damage: 50, interval: 2.1 },
    { name: '离火雷丹炮', desc: '重丹开山，群妖同伤。', cost: 130, range: 205, damage: 78, interval: 1.95 },
    { name: '离火雷丹炮', desc: '炉火正盛，密阵难行。', cost: 165, range: 225, damage: 112, interval: 1.8 },
    { name: '九霄引雷塔', desc: '青雷连跳四次，追击散妖。', cost: 225, range: 245, damage: 131, interval: 1.6 },
    { name: '焚林炼狱炉', desc: '落地留火四秒，烧尽来敌。', cost: 210, range: 240, damage: 138, interval: 1.8 },
  ],
  rune: [
    { name: '太阴玄符塔', desc: '穿甲缓行，能缚飞妖。', cost: 95, range: 200, damage: 38, interval: 1.15 },
    { name: '太阴玄符塔', desc: '水符入骨，不惧厚甲。', cost: 115, range: 215, damage: 59, interval: 1.05 },
    { name: '太阴玄符塔', desc: '连落玄符，紧锁山道。', cost: 150, range: 230, damage: 83, interval: .95 },
    { name: '缩地传送阵', desc: '逆转前路，送强敌回山脚。', cost: 195, range: 245, damage: 119, interval: .85 },
    { name: '化妖咒印塔', desc: '削灵抗，偶将强敌化作石兔。', cost: 180, range: 250, damage: 122, interval: .8 },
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
}

export const TALENTS: Record<TalentKind, { name: string; desc: string }[]> = {
  camp: [
    { name: '铁衣', desc: '剑傀气血多四分之一。' },
    { name: '续命', desc: '剑傀早两秒重返阵前。' },
    { name: '砺刃', desc: '剑傀每击多伤四分之一。' },
  ],
  sword: [
    { name: '天目', desc: '剑台可再远及一成半。' },
    { name: '争先', desc: '出剑间隔缩短一成半。' },
    { name: '凿甲', desc: '每剑看穿三成物甲。' },
  ],
  cannon: [
    { name: '惊蛰', desc: '雷丹炸开，向外多及两成。' },
    { name: '烘炉', desc: '炮火威力多一成半。' },
    { name: '回炉', desc: '拆除任意仙塔，收回九成灵气。' },
  ],
  rune: [
    { name: '长河', desc: '玄符可再远及一成半。' },
    { name: '玄冰', desc: '符咒威力多一成半。' },
    { name: '凝霜', desc: '中符的妖兽脚程减半。' },
  ],
  seal: [
    { name: '纳气', desc: '每次入阵多带三十五灵气。' },
    { name: '三生', desc: '召来三名分身，远放剑气。' },
    { name: '星烬', desc: '陨火落地，余焰留在山道。' },
  ],
}
