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

export interface TombRelic extends SwordKeepsake {
  tier: '普通' | '精英' | '镇冢';
}

function relic(id: string, tier: TombRelic['tier'], name: string, description: string): TombRelic {
  return { id, tier, name, description };
}

// The first ten keys can already occur in the travelling sword case. Preserve
// them as well as their original boons. Neither spirits nor scrolls roll here.
export const RELICS: Record<string, TombRelic> = {
  reed: relic('reed', '普通', '过江苇', '起手多抽一简，首次收剑留下最左一简。'),
  mirror: relic('mirror', '普通', '缺月鉴', '起手得六护身，弹反再削五定。'),
  flint: relic('flint', '普通', '炉心石', '起手多一剑气，本战首次温养多暖一分。'),
  bell: relic('bell', '普通', '断舌铃', '每逢破定，铃响另伤三点。'),
  salve: relic('salve', '普通', '青瓷散', '入阵回四血；敷药前血不逾三成，另得八护身。'),
  bronze: relic('bronze', '普通', '溪灯盏', '已悟剑势，起手亮一灯，残影回锋时抽一简。'),
  river: relic('river', '普通', '分水佩', '每张能护身的剑简多护两点。'),
  bone: relic('bone', '普通', '孤雁骨', '气血不逾三成，每剑多伤两点。'),
  knot: relic('knot', '普通', '活绳结', '起手削去三定，截断蓄力时多回一气。'),
  quill: relic('quill', '普通', '旧竹笔', '每合首剑多削一点定力。'),
  rattle: relic('rattle', '普通', '两头拨浪鼓', '易兵时，随新兵形再抽一简。'),
  kite: relic('kite', '普通', '引雷纸鸢', '每逢五重感电落雷，得二护身。'),
  silk: relic('silk', '精英', '织星梭', '每留下过合的一简，下合起手多得二护身。'),
  pearl: relic('pearl', '精英', '落英珠', '每打散一简，另削二定。'),
  jar: relic('jar', '精英', '漆心罐', '破定后，在伤处种下三重墨毒。'),
  candle: relic('candle', '精英', '续芯烛', '五灯唤回残影后，再亮两灯。'),
  stillCloud: relic('stillCloud', '精英', '停云玉简', '收剑不弃掌中简，但每合少抽一简。'),
  cistern: relic('cistern', '精英', '蓄水铜壶', '每合未尽的剑气，全留给下合。'),
  twig: relic('twig', '精英', '枯木生枝', '每打散一简，即兴悟出同兵形一招，只用此战。'),
  bamboo: relic('bamboo', '精英', '空手竹环', '掌中打空，便抽一简，每合至多两次。'),
  twins: relic('twins', '精英', '双鱼玉佩', '破定时，掌中最耗气的一张攻简此合不费气。'),
  sheath: relic('sheath', '精英', '无刃剑鞘', '每打满六简，鞘鸣削去七定。'),
  inkstone: relic('inkstone', '精英', '墨砚', '每战首张心法耗气减半，零头不计，再抽一简。'),

  wedge: relic('wedge', '镇冢', '雷楔', '每合多一剑气，每战入阵却多两枚劫雷余烬。'),
  inversion: relic('inversion', '镇冢', '倒悬古镜', '敌蓄力重三成半；截断便回十血，亮三灯。'),
  willow: relic('willow', '镇冢', '折柳令', '每合多抽二简，掌中少容一简，出满八简即收剑。'),
  cloak: relic('cloak', '镇冢', '孤舟蓑衣', '战后不再回血；起手十四护身，简上护身多三成。'),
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
