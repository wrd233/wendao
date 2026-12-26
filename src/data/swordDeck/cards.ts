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
  plain('strike', '探溪', '凡', 'attack', 1, 9, 5, 0, '试一剑，伤敌又削定'),
  plain('guard', '横舟', '凡', 'guard', 1, 0, 0, 9, '加护盾，替你挡下伤害'),
  plain('sunder', '叩石', '凡', 'attack', 1, 4, 11, 0, '打空定力才能打断蓄力'),
  plain('finish', '隔溪一剑', '灵', 'core', 2, 17, 5, 0, '已破定时，剑招额外加6伤', 'finisher'),
  plain('breath', '松间息', '灵', 'skill', 0, 0, 0, 0, '回1剑气，抽1张，再散意', 'energy', { draw: 1, exhaust: true }),
  plain('ford', '踏苇渡', '凡', 'guard', 1, 0, 0, 6, '再抽1张牌', undefined, { draw: 1 }),
  plain('ember', '劫雷余烬', '凡', 'wound', 1, 0, 0, 0, '温养能化剑，收剑时在手扣2血', 'warm'),
  plain('tempered', '百炼破劫斩', '秘', 'core', 0, 28, 14, 0, '余烬炼成的剑招，不花剑气', 'tempered'),
  plain('sealBreath', '留白', '凡', 'skill', 1, 0, 0, 0, '抽2张牌；没打出可留牌', undefined, { draw: 2, retain: true }),
  plain('backstep', '回身望', '凡', 'guard', 0, 0, 0, 5, '留牌，打出后散意', undefined, { retain: true, exhaust: true }),
  plain('trimWick', '剪灯花', '灵', 'skill', 1, 0, 0, 2, '点亮2盏心灯，再抽1张牌', 'lantern', { draw: 1 }),
  plain('riverLock', '一篙停水', '凡', 'attack', 1, 3, 8, 5, '留牌，等对手蓄力再削定', undefined, { retain: true }),
  plain('reedWhistle', '芦笛横吹', '灵', 'skill', 0, 0, 0, 0, '唤1柄飞剑，抽1张，再散意', 'wind', { exhaust: true, draw: 1 }),
  plain('parting', '送客', '秘', 'core', 1, 7, 5, 0, '前牌每张多削2，至多12，抽1张', 'pursuit', { draw: 1 }),
  plain('waxMoon', '守夜人', '秘', 'guard', 2, 0, 0, 10, '留牌，弹反至多10，无来袭蓄3星', 'riposte', { retain: true }),
];

const dragon = [
  wind('flying', '游龙飞剑', '凡', 'attack', 0, 4, 2, 0, '不花剑气，打出后散意', undefined, { exhaust: true }),
  wind('wind', '剪风', '凡', 'attack', 1, 6, 4, 0, '唤1柄飞剑到手中', 'wind'),
  wind('volley', '双燕还', '凡', 'skill', 1, 0, 0, 3, '唤2柄飞剑到手中', 'volley'),
  wind('cloud', '拨云鳞', '凡', 'guard', 1, 0, 0, 7, '唤1柄飞剑到手中', 'wind'),
  wind('torrent', '万壑归龙', '秘', 'core', 2, 15, 8, 0, '唤2柄飞剑到手中', 'volley'),
  wind('current', '万叶随流', '灵', 'core', 2, 10, 6, 0, '每散意1张加2伤，最多加16', 'scatter'),
  wind('backwash', '潮生袖底', '灵', 'skill', 0, 0, 0, 0, '唤2柄飞剑，再散意', 'volley', { exhaust: true }),
  wind('windPact', '散意归风', '秘', 'power', 1, 0, 0, 0, '散意加2盾，每合前2次各抽1张'),

  snow('fish', '逐鱼', '凡', 'attack', 1, 6, 6, 0, '再抽1张牌', undefined, { draw: 1 }),
  snow('swallow', '燕穿帘', '灵', 'attack', 0, 3, 3, 0, '抽1张牌，再散意', undefined, { draw: 1, exhaust: true }),
  snow('needle', '挑灯针', '凡', 'attack', 0, 1, 5, 0, '可留牌，等下合再削定', undefined, { retain: true }),
  snow('chase', '衔尾', '灵', 'attack', 1, 6, 4, 0, '本合每出过1张多削定2，最多12', 'pursuit'),
  snow('dip', '蜻蜓点水', '凡', 'attack', 0, 2, 1, 0, '已破定时加6伤，打出后散意', 'finisher', { exhaust: true }),
  snow('rainWing', '翅上雨', '灵', 'guard', 1, 0, 0, 6, '点亮2盏心灯，可留牌', 'lantern', { retain: true }),
  snow('whorl', '绕指回锋', '秘', 'core', 2, 12, 14, 0, '点亮2盏心灯，再抽1张牌', 'lantern', { draw: 1 }),
  snow('snowPact', '流风回雪', '灵', 'power', 1, 0, 0, 0, '破定后，零剑气招式的伤害翻倍'),
];

const mountain = [
  peak('focus', '抱山', '凡', 'guard', 1, 0, 0, 7, '蓄势，下一剑伤害多五成', 'focus'),
  peak('cleave', '断岳', '灵', 'core', 2, 19, 14, 0, '蓄势时，这一剑多削五成定力', 'cleave'),
  peak('fall', '坠石', '凡', 'attack', 2, 12, 18, 0, '重剑削定，撬开对手防线'),
  peak('chasm', '山河两断', '秘', 'core', 3, 31, 17, 0, '已破定时，剑招额外加6伤', 'finisher'),
  peak('abyss', '一石沉渊', '秘', 'core', 1, 9, 7, 0, '用尽余气，每点加9伤、削定4', 'allIn'),
  peak('oath', '敛锋', '灵', 'skill', 0, 0, 0, 0, '蓄势，抽1张牌，再散意', 'focus', { draw: 1, exhaust: true }),
  peak('hammerPeak', '起锤', '凡', 'attack', 1, 5, 5, 0, '出剑后蓄势，下一剑伤害多五成', 'focus'),
  peak('peakPact', '长风砺刃', '灵', 'power', 1, 0, 0, 0, '蓄势时，下一剑多削7点定力'),

  iron('ledge', '负崖行', '凡', 'attack', 1, 7, 6, 3, '出剑的同时给自己加盾'),
  iron('pass', '一夫当关', '凡', 'guard', 2, 0, 0, 16, '蓄势，下一剑伤害多五成', 'focus'),
  iron('toll', '鸣山', '灵', 'core', 1, 5, 4, 0, '护盾的一半加到伤害与削定，不耗盾', 'bulwark'),
  iron('crag', '崖背生松', '凡', 'guard', 0, 0, 0, 6, '不花剑气加盾，打出后散意', undefined, { exhaust: true }),
  iron('mountainPress', '推峰入海', '秘', 'core', 2, 14, 8, 0, '留牌，护盾一半加到伤害与削定', 'bulwark', { retain: true }),
  iron('strut', '横梁', '灵', 'guard', 1, 0, 0, 6, '回1剑气，再散意', 'energy', { exhaust: true }),
  iron('ironPact', '以守代攻', '灵', 'power', 1, 0, 0, 0, '防守牌也能削定，削去所加盾的一半'),
  iron('rockPact', '山岳不动', '秘', 'power', 2, 0, 0, 0, '每合把剩的一半护盾留到下合'),
];

const lightning = [
  storm('shock', '扣雷', '凡', 'attack', 1, 6, 5, 0, '给对手叠2层感电', 'shock'),
  storm('drum', '云鼓', '凡', 'guard', 1, 0, 0, 7, '给对手叠2层感电', 'shock'),
  storm('thunder', '九霄引', '秘', 'core', 2, 13, 10, 0, '引爆感电，每层加4伤、削定2', 'thunder'),
  storm('spark', '惊弦', '灵', 'attack', 0, 2, 2, 0, '叠2层感电，再散意', 'shock', { exhaust: true }),
  storm('rain', '走雨', '凡', 'attack', 1, 5, 6, 0, '再抽1张牌', undefined, { draw: 1 }),
  storm('clap', '春雷动', '凡', 'attack', 1, 7, 5, 0, '引爆感电，每层加4伤、削定2', 'thunder'),
  storm('stormfront', '城头云', '灵', 'skill', 1, 0, 0, 0, '叠2层感电，抽2张牌', 'shock', { draw: 2 }),
  storm('cloudPact', '云渊蓄电', '秘', 'power', 1, 0, 0, 0, '5层落雷抽1张，引爆留一半感电'),

  fire('kindling', '拨火', '凡', 'attack', 0, 5, 4, 0, '拿1张余烬', 'seedEmber'),
  fire('burn', '一炉双焰', '灵', 'skill', 0, 0, 0, 9, '拿2张余烬，再散意', 'forkEmber', { exhaust: true }),
  fire('wildfire', '野火照青山', '秘', 'core', 2, 12, 9, 0, '手里每张余烬加6伤，各温养1次', 'wildfire'),
  fire('cinder', '灰中取栗', '凡', 'guard', 1, 0, 0, 9, '拿1张余烬，再抽1张牌', 'seedEmber', { draw: 1 }),
  fire('frostCoal', '雪覆红炉', '灵', 'attack', 1, 2, 2, 4, '留牌，手里每张余烬加6伤并温养', 'wildfire', { retain: true }),
  fire('stormKiln', '听火候', '凡', 'skill', 0, 0, 0, 0, '可留牌，回1剑气后散意', 'energy', { retain: true, exhaust: true }),
  fire('sparkBird', '火中雀', '灵', 'attack', 1, 6, 6, 0, '每次散意加2伤，最多16，再散意', 'scatter', { exhaust: true }),
  fire('emberPact', '雷骨淬身', '秘', 'power', 1, 0, 0, 0, '打出余烬，回1剑气、叠2层感电'),
];

const swarm = [
  ink('venom', '点墨', '凡', 'attack', 1, 5, 5, 0, '给对手叠3层墨毒', 'venom'),
  ink('distill', '结茧', '凡', 'guard', 1, 0, 0, 6, '对手每层墨毒多加1盾，最多加9', 'distill'),
  ink('burst', '百蛊裂', '秘', 'core', 2, 13, 10, 0, '引爆墨毒，每层加2伤、削定1', 'burst'),
  ink('moth', '扑灯蛾', '凡', 'skill', 1, 0, 0, 3, '叠3层墨毒，再抽1张牌', 'venom', { draw: 1 }),
  ink('thorn', '蛇衔草', '凡', 'attack', 1, 5, 8, 0, '给对手叠3层墨毒', 'venom'),
  ink('swarm', '潮生万蛊', '灵', 'skill', 1, 0, 0, 0, '墨毒翻倍，最多18层，再抽1张', 'multiply', { draw: 1 }),
  ink('silkJar', '瓷中雨', '灵', 'attack', 1, 4, 4, 0, '可留牌，引爆墨毒添伤害与削定', 'burst', { retain: true }),
  ink('poisonPact', '万蛊同心', '秘', 'power', 1, 0, 0, 0, '引爆留半毒，破定每层回1血至多6'),

  silk('husk', '蜕衣', '凡', 'guard', 0, 0, 0, 2, '每层墨毒加1盾至多9，再散意', 'distill', { exhaust: true }),
  silk('ritual', '割茧', '灵', 'skill', 0, 0, 0, 0, '舍三血回二气，抽2张，再散意', 'blood', { draw: 2, exhaust: true }),
  silk('dew', '饮露', '凡', 'attack', 1, 7, 5, 0, '每层墨毒回1血，最多回6血', 'leech'),
  silk('molt', '折去一翅', '凡', 'guard', 1, 0, 0, 7, '舍三血回二气', 'blood'),
  silk('spring', '春不死', '灵', 'guard', 1, 0, 0, 5, '每层墨毒回1血至多6，再抽1张', 'leech', { draw: 1 }),
  silk('aphid', '噬心蚁', '秘', 'core', 2, 14, 11, 0, '出剑后，舍三血回二气', 'blood'),
  silk('needleSip', '悬丝诊脉', '灵', 'skill', 0, 0, 0, 0, '留牌，叠3层墨毒后散意', 'venom', { retain: true, exhaust: true }),
  silk('shellPact', '金蝉脱壳', '秘', 'power', 1, 0, 0, 0, '每次扣血换气，本合下一剑加6伤'),
];

const sky = [
  star('orbit', '悬枢', '凡', 'skill', 1, 0, 0, 4, '攒2颗悬星，可留牌', 'orbit', { retain: true }),
  star('meridian', '循斗', '凡', 'attack', 1, 7, 6, 0, '攒2颗悬星', 'orbit'),
  star('frost', '星霜', '凡', 'guard', 1, 0, 0, 8, '留牌，打出时抽1张牌', undefined, { retain: true, draw: 1 }),
  star('comet', '流火', '凡', 'attack', 1, 8, 7, 0, '这合不打可留牌', undefined, { retain: true }),
  star('zenith', '万星下九天', '秘', 'core', 2, 11, 6, 0, '留牌，用尽悬星每颗加4伤削定3', 'constellation', { retain: true }),
  star('lowStar', '北斗低垂', '灵', 'skill', 0, 0, 0, 0, '攒2颗悬星，抽1张，再散意', 'orbit', { draw: 1, exhaust: true }),
  star('moonPact', '周天映月', '秘', 'power', 1, 0, 0, 0, '每留1合省1气，攻击牌再加3伤'),
  star('poolPact', '星池留气', '灵', 'power', 1, 0, 0, 0, '本合没用完的剑气留到下合'),

  moon('reflect', '照影', '灵', 'core', 1, 5, 6, 6, '消耗悬星弹反来袭', 'reflect'),
  moon('pole', '北辰不移', '秘', 'core', 2, 15, 10, 5, '可留牌，消耗悬星弹反来袭', 'reflect', { retain: true }),
  moon('moonlake', '水月回光', '灵', 'guard', 1, 0, 0, 8, '来袭时弹反至多10，否则攒3星', 'riposte'),
  moon('shade', '背灯立', '凡', 'skill', 0, 0, 0, 0, '消耗悬星弹反，打出后散意', 'reflect', { exhaust: true }),
  moon('glacier', '断冰声', '灵', 'attack', 1, 6, 6, 0, '来袭时弹反至多10，否则攒3星', 'riposte'),
  moon('reedBoat', '星河泊舟', '凡', 'guard', 1, 0, 0, 6, '攒2颗悬星，再散意', 'orbit', { exhaust: true }),
  moon('eastMoon', '月出东山', '灵', 'guard', 2, 0, 0, 13, '消耗悬星弹反来袭，再抽1张牌', 'reflect', { draw: 1 }),
  moon('lakePact', '镜湖分月', '秘', 'power', 1, 0, 0, 0, '弹反时，借了多少力就削多少定力'),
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
  signature('flying_sword', 'cloudSplit', '冰霜流云剑', 0, 3, 3, 0, '唤2柄飞剑，再散意', 'volley', { exhaust: true }),
  signature('heavy_melee', 'ironCut', '玄铁重刀', 1, 7, 4, 6, '原护盾一半加到伤害与削定，再加盾', 'bulwark'),
  signature('thunder_cast', 'stormBait', '蓄雷剑匣', 0, 3, 2, 0, '叠2层感电，抽1张，再散意', 'shock', { draw: 1, exhaust: true }),
  signature('venom_aura', 'venomVessel', '万毒葫芦', 1, 4, 6, 2, '可留牌，墨毒翻倍，最多18层', 'multiply', { retain: true }),
  signature('heavy_melee', 'moonBell', '霜月灵铃', 1, 0, 0, 10, '留牌，弹反至多10，无来袭蓄3星', 'riposte', { retain: true }),
  signature('orbit_array', 'starWheel', '聚灵星阵盘', 0, 4, 4, 0, '攒2颗悬星，抽1张，再散意', 'orbit', { draw: 1, exhaust: true }),
  signature('heavy_melee', 'peakGate', '断山金剑', 2, 18, 15, 0, '留牌，用尽余气每点加9伤削定4', 'allIn', { retain: true }),
  signature('thunder_cast', 'stormSpear', '镇雷长枪', 1, 8, 8, 4, '可留牌，引爆感电添伤害与削定', 'thunder', { retain: true }),
  signature('venom_aura', 'venomRing', '毒蝎指环', 1, 6, 6, 0, '每层墨毒回1血至多6，再抽1张', 'leech', { draw: 1 }),
  signature('orbit_array', 'starSail', '引星阵幡', 1, 7, 5, 0, '留牌，用尽悬星每颗加4伤削定3', 'constellation', { retain: true }),
];

function seal(form: CombatFormId, id: string, source: string, description: string): CardDef {
  return { ...pool(form)(id, SEAL_NAMES[id], '秘', 'power', 0, 0, 0, 0, description), seal: source };
}

const seals = [
  seal('flying_sword', 'qingmingSeal', '青冥剑套', '每合第一剑唤1柄飞剑'),
  seal('venom_aura', 'jiuyouSeal', '九幽万毒套', '每合第一张防守牌叠3层墨毒'),
  seal('orbit_array', 'zhoutianSeal', '周天星阵套', '每回合开始时攒2颗悬星'),
  seal('thunder_cast', 'jiuxiaoSeal', '九霄天雷套', '每合第一张绝招叠2层感电'),
  seal('heavy_melee', 'mingwangSeal', '金刚护体套', '每合第一张绝招加6护盾'),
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
