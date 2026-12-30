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
  reed: relic('reed', '普通', '过江苇', '开战多抽1张牌，第一次收剑时，最左边那张留到下回合。'),
  mirror: relic('mirror', '普通', '缺月鉴', '开战加6护盾，弹反时多削5点定力。'),
  flint: relic('flint', '普通', '炉心石', '开战多1剑气，本场第一次温养余烬时多算一次。'),
  bell: relic('bell', '普通', '断舌铃', '每次破定时，再打对手3点伤害。'),
  salve: relic('salve', '普通', '青瓷散', '开战先回4血；回血前气血不超过三成，再加8护盾。'),
  bronze: relic('bronze', '普通', '溪灯盏', '剑道三阶起，开战点亮1盏心灯，五灯打出残影时抽1张牌。'),
  river: relic('river', '普通', '分水佩', '每张能加盾的牌都多加2护盾。'),
  bone: relic('bone', '普通', '孤雁骨', '气血只剩三成或更少时，每一剑加2伤害。'),
  knot: relic('knot', '普通', '活绳结', '开战先削3点定力，打断蓄力多回1剑气。'),
  quill: relic('quill', '普通', '旧竹笔', '每回合打出的第一剑多削1点定力。'),
  rattle: relic('rattle', '普通', '两头拨浪鼓', '切换兵器时额外抽1张牌。'),
  kite: relic('kite', '普通', '引雷纸鸢', '每次攒满5层感电落雷时，加2护盾。'),
  silk: relic('silk', '精英', '织星梭', '收剑时每留1张牌，下回合开始时多2护盾。'),
  pearl: relic('pearl', '精英', '落英珠', '每打出1张散意牌，额外削2点定力。'),
  jar: relic('jar', '精英', '漆心罐', '每次破定后，给对手叠3层墨毒。'),
  candle: relic('candle', '精英', '续芯烛', '五灯亮满，打出绝招的残影后，立刻再点亮2盏心灯。'),
  stillCloud: relic('stillCloud', '精英', '停云玉简', '收剑时保留所有手牌，代价是每回合少抽1张。'),
  cistern: relic('cistern', '精英', '蓄水铜壶', '本回合没用完的剑气，全留到下一回合。'),
  twig: relic('twig', '精英', '枯木生枝', '每打出1张散意牌，临时学会当前兵器的一招，只在本场有效。'),
  bamboo: relic('bamboo', '精英', '空手竹环', '出牌后手里空了，就补抽1张；每合最多补2次。'),
  twins: relic('twins', '精英', '双鱼玉佩', '破定时，手中最费剑气的攻击牌本合免费；并列就选最左边。'),
  sheath: relic('sheath', '精英', '无刃剑鞘', '本场每打满6张牌，额外削7点定力。'),
  inkstone: relic('inkstone', '精英', '墨砚', '每战第一张心法只花一半剑气，不满1点的零头免去，再抽1张。'),

  wedge: relic('wedge', '镇冢', '雷楔', '每回合多1剑气，代价是每场开局牌库都多2张余烬。'),
  inversion: relic('inversion', '镇冢', '倒悬古镜', '对手的蓄力伤害多三成半；打断它就回10血、点亮3盏心灯。'),
  willow: relic('willow', '镇冢', '折柳令', '每回合多抽2张，手牌上限少1张，打满8张立即收剑。'),
  cloak: relic('cloak', '镇冢', '孤舟蓑衣', '开战加14护盾，每张牌加的盾多三成，代价是战后不再回血。'),
};

// Existing spirit IDs and the three earned V21 books are the only bridge into
// the main save. The five annotations live entirely alongside the deck run.
export const SPIRITS: Record<string, SwordKeepsake> = {
  lone: keepsake('lone', SWORD_SPIRITS.lone.name, '手牌上限少1张；破定后，每剑加5伤害。'),
  blood: keepsake('blood', SWORD_SPIRITS.blood.name, '亲自出剑破定时，回4血。'),
  thunder: keepsake('thunder', SWORD_SPIRITS.thunder.name, '有雷铭时，本场第一张绝招少花1剑气，再叠2层感电。'),
  breaker: keepsake('breaker', SWORD_SPIRITS.breaker.name, '剑伤只剩原来的六成四；出剑每花1剑气，多削4点定力。'),
} satisfies Record<SwordSpiritId, SwordKeepsake>;

type Scroll = SwordKeepsake & { card: string };
function scroll(id: string, name: string, card: string, description: string): Scroll {
  return { id, name, description, card };
}

export const SCROLLS: Record<string, Scroll> = {
  lake: scroll('lake', SWORD_GRIMOIRE.lake.name, 'ford', '踏苇渡 · 加护盾，再抽1张牌'),
  echo: scroll('echo', SWORD_GRIMOIRE.echo.name, 'wind', '剪风 · 出剑后再唤1柄飞剑'),
  heart: scroll('heart', SWORD_GRIMOIRE.heart.name, 'focus', '抱山 · 加护盾，蓄势强化下一剑'),
  flying_sword: scroll('flying_sword', '归雁笺', 'swallow', '燕穿帘 · 抽1张牌后散意'),
  heavy_melee: scroll('heavy_melee', '崖壁拓', 'chasm', '山河两断 · 破定后出剑更重'),
  thunder_cast: scroll('thunder_cast', '瓦上雷纹', 'spark', '惊弦 · 叠2层感电后散意'),
  venom_aura: scroll('venom_aura', '蝉衣书', 'husk', '蜕衣 · 靠墨毒加盾后散意'),
  orbit_array: scroll('orbit_array', '不动星图', 'pole', '北辰不移 · 可留牌，用悬星弹反'),
} satisfies Record<SwordGrimoireId | CombatFormId, Scroll>;
