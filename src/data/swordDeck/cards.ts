import type { CombatFormId } from '../../engine/combat/combatForm';
import type { CardDef } from '../../engine/swordDeck/types';
import { SEAL_NAMES } from './signatures';

// The base numbers are printed on the slip and also feed cardInfo. Only the
// rider is prose. A path describes a useful pairing, never a restriction.
type Traits = Pick<CardDef, 'retain' | 'draw' | 'exhaust'>;
function pool(form: CardDef['form'], path?: string) {
  return (
    id: string, name: string, tier: CardDef['tier'], kind: CardDef['kind'], cost: number,
    damage: number, poise: number, block: number, description: string,
    effect?: CardDef['effect'], traits: Traits = {},
  ): CardDef => ({ id, name, form, path, tier, kind, cost, damage, poise, block, description, effect, ...traits });
}

const plain = pool('common');
const wind = pool('flying_sword', '散意飞剑');
const snow = pool('flying_sword', '破定连环');
const peak = pool('heavy_melee', '蓄势一刀');
const iron = pool('heavy_melee', '铁壁反震');
const storm = pool('thunder_cast', '九霄感电');
const fire = pool('thunder_cast', '劫烬自炼');
const ink = pool('venom_aura', '蛊毒蔓延');
const silk = pool('venom_aura', '蜕壳血祭');
const star = pool('orbit_array', '悬枢留牌');
const moon = pool('orbit_array', '照影反制');

const common = [
  plain('strike', '探溪', '凡', 'attack', 1, 9, 5, 0, '轻剑试探'),
  plain('guard', '横舟', '凡', 'guard', 1, 0, 0, 9, '挡下这合来剑'),
  plain('sunder', '叩石', '凡', 'attack', 1, 4, 11, 0, '削定，截断蓄力'),
  plain('finish', '隔溪一剑', '灵', 'core', 2, 17, 5, 0, '空门再添六伤', 'finisher'),
  plain('breath', '松间息', '灵', 'skill', 0, 0, 0, 0, '回一气，抽一简，散意', 'energy', { draw: 1, exhaust: true }),
  plain('ford', '踏苇渡', '凡', 'guard', 1, 0, 0, 6, '抽一简', undefined, { draw: 1 }),
  plain('ember', '劫雷余烬', '凡', 'wound', 1, 0, 0, 0, '温养一次，化伤成剑', 'warm'),
  plain('tempered', '百炼破劫斩', '秘', 'core', 0, 28, 14, 0, '雷烬尽落，此剑不费气', 'tempered'),
  plain('sealBreath', '留白', '凡', 'skill', 1, 0, 0, 0, '抽二简，可留待下合', undefined, { draw: 2, retain: true }),
  plain('backstep', '回身望', '凡', 'guard', 0, 0, 0, 5, '留至下合，出手散意', undefined, { retain: true, exhaust: true }),
  plain('trimWick', '剪灯花', '灵', 'skill', 1, 0, 0, 2, '点两盏心灯，抽一简', 'lantern', { draw: 1 }),
  plain('riverLock', '一篙停水', '凡', 'attack', 1, 3, 8, 5, '可留，候敌蓄力再点篙', undefined, { retain: true }),
  plain('reedWhistle', '芦笛横吹', '灵', 'skill', 0, 0, 0, 0, '散意前唤一柄飞剑，抽一简', 'wind', { exhaust: true, draw: 1 }),
  plain('parting', '送客', '秘', 'core', 1, 7, 5, 0, '本合每简多削二，至多十二，抽一', 'pursuit', { draw: 1 }),
  plain('waxMoon', '守夜人', '秘', 'guard', 2, 0, 0, 10, '来攻映至多十力，否则蓄三星', 'riposte', { retain: true }),
];

const dragon = [
  wind('flying', '游龙飞剑', '凡', 'attack', 0, 4, 2, 0, '出手即散意', undefined, { exhaust: true }),
  wind('wind', '剪风', '凡', 'attack', 1, 6, 4, 0, '唤一柄飞剑', 'wind'),
  wind('volley', '双燕还', '凡', 'skill', 1, 0, 0, 3, '唤两柄飞剑', 'volley'),
  wind('cloud', '拨云鳞', '凡', 'guard', 1, 0, 0, 7, '唤一柄飞剑', 'wind'),
  wind('torrent', '万壑归龙', '秘', 'core', 2, 15, 8, 0, '唤两柄飞剑', 'volley'),
  wind('current', '万叶随流', '灵', 'core', 2, 10, 6, 0, '每散一简添二伤，至多十六', 'scatter'),
  wind('backwash', '潮生袖底', '灵', 'skill', 0, 0, 0, 0, '唤两柄飞剑，散意', 'volley', { exhaust: true }),
  wind('windPact', '散意归风', '秘', 'power', 1, 0, 0, 0, '出招散意得二护身，每合前两次抽一'),

  snow('fish', '逐鱼', '凡', 'attack', 1, 6, 6, 0, '抽一简', undefined, { draw: 1 }),
  snow('swallow', '燕穿帘', '灵', 'attack', 0, 3, 3, 0, '抽一简，散意', undefined, { draw: 1, exhaust: true }),
  snow('needle', '挑灯针', '凡', 'attack', 0, 1, 5, 0, '缝隙未开，留针候之', undefined, { retain: true }),
  snow('chase', '衔尾', '灵', 'attack', 1, 6, 4, 0, '本合每出过一简多削二，至多十二', 'pursuit'),
  snow('dip', '蜻蜓点水', '凡', 'attack', 0, 2, 1, 0, '空门添六伤，散意', 'finisher', { exhaust: true }),
  snow('rainWing', '翅上雨', '灵', 'guard', 1, 0, 0, 6, '点两盏心灯，可留', 'lantern', { retain: true }),
  snow('whorl', '绕指回锋', '秘', 'core', 2, 12, 14, 0, '点两盏心灯，再抽一简', 'lantern', { draw: 1 }),
  snow('snowPact', '流风回雪', '灵', 'power', 1, 0, 0, 0, '空门里，不费气的剑伤翻倍'),
];

const mountain = [
  peak('focus', '抱山', '凡', 'guard', 1, 0, 0, 7, '蓄势，下剑伤增五成', 'focus'),
  peak('cleave', '断岳', '灵', 'core', 2, 19, 14, 0, '蓄势时削定多五成', 'cleave'),
  peak('fall', '坠石', '凡', 'attack', 2, 12, 18, 0, '重剑强开空门'),
  peak('chasm', '山河两断', '秘', 'core', 3, 31, 17, 0, '空门再添六伤', 'finisher'),
  peak('abyss', '一石沉渊', '秘', 'core', 1, 9, 7, 0, '耗尽余气，每气添九伤削四定', 'allIn'),
  peak('oath', '敛锋', '灵', 'skill', 0, 0, 0, 0, '蓄势，抽一简，散意', 'focus', { draw: 1, exhaust: true }),
  peak('hammerPeak', '起锤', '凡', 'attack', 1, 5, 5, 0, '先试一锤，再蓄势', 'focus'),
  peak('peakPact', '长风砺刃', '灵', 'power', 1, 0, 0, 0, '每逢蓄势，下剑多削七定'),

  iron('ledge', '负崖行', '凡', 'attack', 1, 7, 6, 3, '进退有据'),
  iron('pass', '一夫当关', '凡', 'guard', 2, 0, 0, 16, '蓄势，下剑伤增五成', 'focus'),
  iron('toll', '鸣山', '灵', 'core', 1, 5, 4, 0, '取出剑前护身的一半，添伤亦削定', 'bulwark'),
  iron('crag', '崖背生松', '凡', 'guard', 0, 0, 0, 6, '散意，借松枝挡剑', undefined, { exhaust: true }),
  iron('mountainPress', '推峰入海', '秘', 'core', 2, 14, 8, 0, '可留，借原护身一半添伤削定', 'bulwark', { retain: true }),
  iron('strut', '横梁', '灵', 'guard', 1, 0, 0, 6, '回一气，散意', 'energy', { exhaust: true }),
  iron('ironPact', '以守代攻', '灵', 'power', 1, 0, 0, 0, '每出守简，削定为此简护身的一半'),
  iron('rockPact', '山岳不动', '秘', 'power', 2, 0, 0, 0, '每合留下半数护身'),
];

const lightning = [
  storm('shock', '扣雷', '凡', 'attack', 1, 6, 5, 0, '添两重感电', 'shock'),
  storm('drum', '云鼓', '凡', 'guard', 1, 0, 0, 7, '添两重感电', 'shock'),
  storm('thunder', '九霄引', '秘', 'core', 2, 13, 10, 0, '引爆积下的感电', 'thunder'),
  storm('spark', '惊弦', '灵', 'attack', 0, 2, 2, 0, '添两重感电，散意', 'shock', { exhaust: true }),
  storm('rain', '走雨', '凡', 'attack', 1, 5, 6, 0, '抽一简', undefined, { draw: 1 }),
  storm('clap', '春雷动', '凡', 'attack', 1, 7, 5, 0, '引爆积下的感电', 'thunder'),
  storm('stormfront', '城头云', '灵', 'skill', 1, 0, 0, 0, '添两重感电，抽二简', 'shock', { draw: 2 }),
  storm('cloudPact', '云渊蓄电', '秘', 'power', 1, 0, 0, 0, '五重雷落抽一简，引爆时留一半感电'),

  fire('kindling', '拨火', '凡', 'attack', 0, 5, 4, 0, '招一枚余烬入手', 'seedEmber'),
  fire('burn', '一炉双焰', '灵', 'skill', 0, 0, 0, 9, '招两枚余烬入手，散意', 'forkEmber', { exhaust: true }),
  fire('wildfire', '野火照青山', '秘', 'core', 2, 12, 9, 0, '掌中每枚余烬添六伤，各温一次', 'wildfire'),
  fire('cinder', '灰中取栗', '凡', 'guard', 1, 0, 0, 9, '招一枚余烬，再抽一简', 'seedEmber', { draw: 1 }),
  fire('frostCoal', '雪覆红炉', '灵', 'attack', 1, 2, 2, 4, '可留，每枚在手余烬添六伤并温一次', 'wildfire', { retain: true }),
  fire('stormKiln', '听火候', '凡', 'skill', 0, 0, 0, 0, '回一气，可留，出手散意', 'energy', { retain: true, exhaust: true }),
  fire('sparkBird', '火中雀', '灵', 'attack', 1, 6, 6, 0, '每散一简添二伤，至多十六', 'scatter', { exhaust: true }),
  fire('emberPact', '雷骨淬身', '秘', 'power', 1, 0, 0, 0, '每出一枚余烬，回一气添两重感电'),
];

const swarm = [
  ink('venom', '点墨', '凡', 'attack', 1, 5, 5, 0, '添三重墨毒', 'venom'),
  ink('distill', '结茧', '凡', 'guard', 1, 0, 0, 6, '借对手墨毒护身', 'distill'),
  ink('burst', '百蛊裂', '秘', 'core', 2, 13, 10, 0, '引爆积下的墨毒', 'burst'),
  ink('moth', '扑灯蛾', '凡', 'skill', 1, 0, 0, 3, '添三重墨毒，抽一简', 'venom', { draw: 1 }),
  ink('thorn', '蛇衔草', '凡', 'attack', 1, 5, 8, 0, '添三重墨毒', 'venom'),
  ink('swarm', '潮生万蛊', '灵', 'skill', 1, 0, 0, 0, '墨毒翻倍，至多十八重，抽一简', 'multiply', { draw: 1 }),
  ink('silkJar', '瓷中雨', '灵', 'attack', 1, 4, 4, 0, '可留，触手即引爆墨毒', 'burst', { retain: true }),
  ink('poisonPact', '万蛊同心', '秘', 'power', 1, 0, 0, 0, '爆留半毒，破定每毒回一血至多六'),

  silk('husk', '蜕衣', '凡', 'guard', 0, 0, 0, 2, '借毒护身，散意', 'distill', { exhaust: true }),
  silk('ritual', '割茧', '灵', 'skill', 0, 0, 0, 0, '舍三血回二气，抽二简，散意', 'blood', { draw: 2, exhaust: true }),
  silk('dew', '饮露', '凡', 'attack', 1, 7, 5, 0, '每重墨毒回一血，至多六', 'leech'),
  silk('molt', '折去一翅', '凡', 'guard', 1, 0, 0, 7, '舍三血回二气', 'blood'),
  silk('spring', '春不死', '灵', 'guard', 1, 0, 0, 5, '每毒回一血，至多六，抽一简', 'leech', { draw: 1 }),
  silk('aphid', '噬心蚁', '秘', 'core', 2, 14, 11, 0, '此剑落后，舍三血回二气', 'blood'),
  silk('needleSip', '悬丝诊脉', '灵', 'skill', 0, 0, 0, 0, '添三重墨毒，可留，出手散意', 'venom', { retain: true, exhaust: true }),
  silk('shellPact', '金蝉脱壳', '秘', 'power', 1, 0, 0, 0, '每自损一回，本合下一剑添六伤'),
];

const sky = [
  star('orbit', '悬枢', '凡', 'skill', 1, 0, 0, 4, '蓄两星，可留至下合', 'orbit', { retain: true }),
  star('meridian', '循斗', '凡', 'attack', 1, 7, 6, 0, '蓄两星', 'orbit'),
  star('frost', '星霜', '凡', 'guard', 1, 0, 0, 8, '保留，抽一简', undefined, { retain: true, draw: 1 }),
  star('comet', '流火', '凡', 'attack', 1, 8, 7, 0, '可留至下合', undefined, { retain: true }),
  star('zenith', '万星下九天', '秘', 'core', 2, 11, 6, 0, '可留，尽落诸星，每星添四伤削三定', 'constellation', { retain: true }),
  star('lowStar', '北斗低垂', '灵', 'skill', 0, 0, 0, 0, '蓄两星，抽一简，散意', 'orbit', { draw: 1, exhaust: true }),
  star('moonPact', '周天映月', '秘', 'power', 1, 0, 0, 0, '每留一合省一气，出剑添三伤'),
  star('poolPact', '星池留气', '灵', 'power', 1, 0, 0, 0, '每合未尽剑气留到下合'),

  moon('reflect', '照影', '灵', 'core', 1, 5, 6, 6, '借星弹反来剑', 'reflect'),
  moon('pole', '北辰不移', '秘', 'core', 2, 15, 10, 5, '保留，借星弹反', 'reflect', { retain: true }),
  moon('moonlake', '水月回光', '灵', 'guard', 1, 0, 0, 8, '来攻映至多十力，否则蓄三星', 'riposte'),
  moon('shade', '背灯立', '凡', 'skill', 0, 0, 0, 0, '借星弹反，散意', 'reflect', { exhaust: true }),
  moon('glacier', '断冰声', '灵', 'attack', 1, 6, 6, 0, '来攻映至多十力，否则蓄三星', 'riposte'),
  moon('reedBoat', '星河泊舟', '凡', 'guard', 1, 0, 0, 6, '蓄两星，散意', 'orbit', { exhaust: true }),
  moon('eastMoon', '月出东山', '灵', 'guard', 2, 0, 0, 13, '借星弹反，抽一简', 'reflect', { draw: 1 }),
  moon('lakePact', '镜湖分月', '秘', 'power', 1, 0, 0, 0, '映回来剑时，再削等量定力'),
];

// Impressions are not a sixth pool. Acquisition is checked by swordSeals;
// putting a particular weapon away must also put its golden slip away.
function signature(
  form: CombatFormId, id: string, source: string, cost: number, damage: number, poise: number, block: number,
  description: string, effect: CardDef['effect'], traits: Traits = {},
): CardDef {
  return { ...pool(form)(id, SEAL_NAMES[id], '秘', 'core', cost, damage, poise, block, description, effect, traits), signature: source };
}

const signatures = [
  signature('flying_sword', 'cloudSplit', '折云霜锋', 0, 3, 3, 0, '唤两柄飞剑，分影后散意', 'volley', { exhaust: true }),
  signature('heavy_melee', 'ironCut', '玄铁重刀', 1, 7, 4, 6, '借原护身一半添伤削定，再护身', 'bulwark'),
  signature('thunder_cast', 'stormBait', '噬雷剑匣', 0, 3, 2, 0, '添两重感电，抽一简，散意', 'shock', { draw: 1, exhaust: true }),
  signature('venom_aura', 'venomVessel', '幽冥万毒葫芦', 1, 4, 6, 2, '墨毒翻倍，至多十八重，可留', 'multiply', { retain: true }),
  signature('heavy_melee', 'moonBell', '霜月铃', 1, 0, 0, 10, '可留，来攻映至多十力，否则蓄三星', 'riposte', { retain: true }),
  signature('orbit_array', 'starWheel', '聚灵星轨阵盘', 0, 4, 4, 0, '蓄两星，抽一简，散意', 'orbit', { draw: 1, exhaust: true }),
  signature('heavy_melee', 'peakGate', '断岳金阙剑', 2, 18, 15, 0, '可留，尽耗余气，每气添九伤削四定', 'allIn', { retain: true }),
  signature('thunder_cast', 'stormSpear', '镇雷枪', 1, 8, 8, 4, '持枪以待，引爆感电，可留', 'thunder', { retain: true }),
  signature('venom_aura', 'venomRing', '千丝蝎环', 1, 6, 6, 0, '每毒回一血，至多六，抽一简', 'leech', { draw: 1 }),
  signature('orbit_array', 'starSail', '太虚引星幡', 1, 7, 5, 0, '可留，尽落诸星，每星添四伤削三定', 'constellation', { retain: true }),
];

function seal(form: CombatFormId, id: string, source: string, description: string): CardDef {
  return { ...pool(form)(id, SEAL_NAMES[id], '秘', 'power', 0, 0, 0, 0, description), seal: source };
}

const seals = [
  seal('flying_sword', 'qingmingSeal', '青冥剑君', '每合首剑唤一柄飞剑'),
  seal('venom_aura', 'jiuyouSeal', '九幽万蛊', '每合首张守简添三重墨毒'),
  seal('orbit_array', 'zhoutianSeal', '太初周天', '每合起手蓄两星'),
  seal('thunder_cast', 'jiuxiaoSeal', '九霄镇雷', '每合首张金简添两重感电'),
  seal('heavy_melee', 'mingwangSeal', '不动明王', '每合首张金简得六护身'),
];

const slips = [...common, ...dragon, ...mountain, ...lightning, ...swarm, ...sky, ...signatures, ...seals];
export const CARDS: Record<string, CardDef> = Object.fromEntries(slips.map(card => [card.id, card]));

// An equal spine keeps the first lesson transferable. Five native cuts per
// form remain in the bag even before scrolls, camp edits or a second form.
const basics = ['strike', 'guard', 'guard', 'sunder', 'sunder', 'finish'];
export const STARTERS: Record<CombatFormId, string[]> = {
  flying_sword: [...basics, 'wind', 'volley', 'cloud', 'fish', 'torrent'],
  heavy_melee: [...basics, 'focus', 'cleave', 'focus', 'fall', 'ledge'],
  thunder_cast: [...basics, 'shock', 'drum', 'shock', 'rain', 'thunder'],
  venom_aura: [...basics, 'venom', 'distill', 'venom', 'moth', 'burst'],
  orbit_array: [...basics, 'orbit', 'reflect', 'reflect', 'meridian', 'comet'],
};
