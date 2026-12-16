import type { CombatFormId } from '../../engine/combat/combatForm';
import type { CardDef } from '../../engine/swordDeck/types';

// Single source for numbers on the slips and in simulation. Only the rider is
// prose; the stage shows cost, hit, posture and guard separately, after upgrades.
function pool(form: CardDef['form']) {
  return (
    id: string, name: string, kind: CardDef['kind'], cost: number,
    damage: number, poise: number, block: number, description: string,
    effect?: CardDef['effect'], traits: Pick<CardDef, 'retain' | 'draw' | 'exhaust'> = {},
  ): CardDef => ({ id, name, form, kind, cost, damage, poise, block, description, effect, ...traits });
}

const plain = pool('common');
const dragon = pool('flying_sword');
const peak = pool('heavy_melee');
const storm = pool('thunder_cast');
const ink = pool('venom_aura');
const star = pool('orbit_array');

const slips: CardDef[] = [
  plain('strike', '探溪', 'attack', 1, 9, 5, 0, '轻剑试探'),
  plain('guard', '横舟', 'guard', 1, 0, 0, 9, '挡下这合来剑'),
  plain('sunder', '叩石', 'attack', 1, 4, 11, 0, '削定，截断蓄力'),
  plain('finish', '隔溪一剑', 'core', 2, 17, 5, 0, '空门再添剑伤', 'finisher'),
  plain('breath', '松间息', 'skill', 0, 0, 0, 0, '回一气，抽一张，散意', 'energy', { draw: 1, exhaust: true }),
  plain('ford', '踏苇渡', 'guard', 1, 0, 0, 6, '抽一张', undefined, { draw: 1 }),
  plain('ember', '劫雷余烬', 'wound', 1, 0, 0, 0, '温养一次，化伤成剑', 'warm'),
  plain('tempered', '百炼破劫斩', 'core', 0, 28, 14, 0, '雷烬尽落，此剑不费气', 'tempered'),

  dragon('flying', '游龙飞剑', 'attack', 0, 4, 2, 0, '出手即散意', undefined, { exhaust: true }),
  dragon('wind', '剪风', 'attack', 1, 6, 4, 0, '唤一柄飞剑', 'wind'),
  dragon('volley', '双燕还', 'skill', 1, 0, 0, 3, '唤两柄飞剑', 'volley'),
  dragon('fish', '逐鱼', 'attack', 1, 6, 6, 0, '抽一张', undefined, { draw: 1 }),
  dragon('cloud', '拨云鳞', 'guard', 1, 0, 0, 7, '唤一柄飞剑', 'wind'),
  dragon('torrent', '万壑归龙', 'core', 2, 15, 8, 0, '唤两柄飞剑', 'volley'),
  dragon('swallow', '燕穿帘', 'attack', 0, 3, 3, 0, '抽一张，散意', undefined, { draw: 1, exhaust: true }),

  peak('focus', '抱山', 'guard', 1, 0, 0, 7, '蓄势，下剑伤增五成', 'focus'),
  peak('cleave', '断岳', 'core', 2, 19, 14, 0, '蓄势时削定多五成', 'cleave'),
  peak('ledge', '负崖行', 'attack', 1, 7, 6, 3, '进退有据'),
  peak('fall', '坠石', 'attack', 2, 12, 18, 0, '重剑强开空门'),
  peak('pass', '一夫当关', 'guard', 2, 0, 0, 16, '蓄势，下剑伤增五成', 'focus'),
  peak('chasm', '山河两断', 'core', 3, 31, 17, 0, '空门再添剑伤', 'finisher'),

  storm('shock', '扣雷', 'attack', 1, 6, 5, 0, '添两重感电', 'shock'),
  storm('drum', '云鼓', 'guard', 1, 0, 0, 7, '添两重感电', 'shock'),
  storm('thunder', '九霄引', 'core', 2, 13, 10, 0, '引爆积下的感电', 'thunder'),
  storm('spark', '惊弦', 'attack', 0, 2, 2, 0, '添两重感电，散意', 'shock', { exhaust: true }),
  storm('rain', '走雨', 'attack', 1, 5, 6, 0, '抽一张', undefined, { draw: 1 }),
  storm('clap', '春雷动', 'attack', 1, 7, 5, 0, '引爆积下的感电', 'thunder'),

  ink('venom', '点墨', 'attack', 1, 5, 5, 0, '添三重墨毒', 'venom'),
  ink('distill', '结茧', 'guard', 1, 0, 0, 6, '借对手墨毒护身', 'distill'),
  ink('burst', '百蛊裂', 'core', 2, 13, 10, 0, '引爆积下的墨毒', 'burst'),
  ink('moth', '扑灯蛾', 'skill', 1, 0, 0, 3, '添三重墨毒，抽一张', 'venom', { draw: 1 }),
  ink('thorn', '蛇衔草', 'attack', 1, 5, 8, 0, '添三重墨毒', 'venom'),
  ink('husk', '蜕衣', 'guard', 0, 0, 0, 2, '借毒护身，散意', 'distill', { exhaust: true }),

  star('orbit', '悬枢', 'skill', 1, 0, 0, 4, '蓄两星，可留至下合', 'orbit', { retain: true }),
  star('reflect', '照影', 'core', 1, 5, 6, 6, '借星弹反来剑', 'reflect'),
  star('meridian', '循斗', 'attack', 1, 7, 6, 0, '蓄两星', 'orbit'),
  star('frost', '星霜', 'guard', 1, 0, 0, 8, '保留，抽一张', undefined, { retain: true, draw: 1 }),
  star('pole', '北辰不移', 'core', 2, 15, 10, 5, '保留，借星弹反', 'reflect', { retain: true }),
  star('comet', '流火', 'attack', 1, 8, 7, 0, '可留至下合', undefined, { retain: true }),
];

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
