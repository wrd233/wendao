import type { CombatFormId } from '../../engine/combat/combatForm';
import { SWORD_GRIMOIRE, SWORD_SPIRITS, type SwordGrimoireId, type SwordSpiritId } from '../swordDao';

export interface SwordKeepsake {
  id: string;
  name: string;
  description: string;
}

function keepsake(id: string, name: string, description: string): SwordKeepsake {
  return { id, name, description };
}

export const RELICS: Record<string, SwordKeepsake> = {
  reed: keepsake('reed', '过江苇', '起手多抽一张。'),
  mirror: keepsake('mirror', '缺月鉴', '开局得六点护身。'),
  flint: keepsake('flint', '炉心石', '开局多一剑气。'),
  bell: keepsake('bell', '断舌铃', '破定时另伤三点。'),
  salve: keepsake('salve', '青瓷散', '每战开局回四点气血。'),
  bronze: keepsake('bronze', '溪灯盏', '已悟剑势，开局多亮一灯。'),
  river: keepsake('river', '分水佩', '每张护身剑招多护两点。'),
  bone: keepsake('bone', '孤雁骨', '气血不逾三成，剑伤多两点。'),
  knot: keepsake('knot', '活绳结', '开局削去对手三点定力。'),
  quill: keepsake('quill', '旧竹笔', '每合首剑多削一点定力。'),
};

// Existing spirit IDs and the three earned V21 books are the only bridge into
// the main save. The five annotations live entirely alongside the deck run.
export const SPIRITS: Record<string, SwordKeepsake> = {
  lone: keepsake('lone', SWORD_SPIRITS.lone.name, '掌中少留一张，空门处剑更重。'),
  blood: keepsake('blood', SWORD_SPIRITS.blood.name, '亲手破定方能回血。'),
  thunder: keepsake('thunder', SWORD_SPIRITS.thunder.name, '耗雷铭，金简省气兼引电。'),
  breaker: keepsake('breaker', SWORD_SPIRITS.breaker.name, '折去三成六剑伤，按所费剑气添削定。'),
} satisfies Record<SwordSpiritId, SwordKeepsake>;

type Scroll = SwordKeepsake & { card: string };
function scroll(id: string, name: string, card: string, description: string): Scroll {
  return { id, name, description, card };
}

export const SCROLLS: Record<string, Scroll> = {
  lake: scroll('lake', SWORD_GRIMOIRE.lake.name, 'ford', '踏苇渡 · 护身续招'),
  echo: scroll('echo', SWORD_GRIMOIRE.echo.name, 'wind', '剪风 · 一剑带一剑'),
  heart: scroll('heart', SWORD_GRIMOIRE.heart.name, 'focus', '抱山 · 藏锋蓄势'),
  flying_sword: scroll('flying_sword', '归雁笺', 'swallow', '燕穿帘 · 轻掠换招'),
  heavy_melee: scroll('heavy_melee', '崖壁拓', 'chasm', '山河两断 · 尽力一斩'),
  thunder_cast: scroll('thunder_cast', '瓦上雷纹', 'spark', '惊弦 · 引电入剑'),
  venom_aura: scroll('venom_aura', '蝉衣书', 'husk', '蜕衣 · 借毒护身'),
  orbit_array: scroll('orbit_array', '不动星图', 'pole', '北辰不移 · 存剑照影'),
} satisfies Record<SwordGrimoireId | CombatFormId, Scroll>;
