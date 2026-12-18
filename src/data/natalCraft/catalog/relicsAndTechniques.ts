// Editable master: schema and traditional displayed values.
import { GEAR_SET_PIECES, LEGENDARY_EFFECTS } from './gearSets';
import type { RelicConfig, TechniqueConfig } from '../../../types/game';
import type { ModifierBucket, StatId, StatModifier, TriggerRule } from '../../../types/modifiers';

type StatSpec = [StatId, ModifierBucket, number];

function itemModifiers(id: string, source: string, specs: StatSpec[]): StatModifier[] {
  return specs.map(([stat, bucket, value], index) => ({ id: `${id}_${index}`, source, stat, bucket, value }));
}

function technique(
  id: string, name: string, archetype: TechniqueConfig['archetype'], wave: number, cost: number,
  description: string, specs: StatSpec[], triggers?: TriggerRule[],
): TechniqueConfig {
  return {
    id: `tech_${id}`, name, archetype, description, codexId: `codex_tech_${id}`, unlockWave: wave,
    unlockCostStones: cost, modifiers: itemModifiers(id, name, specs), triggers,
  };
}

function relic(
  id: string, name: string, rarity: RelicConfig['rarity'], archetype: RelicConfig['archetype'], wave: number,
  description: string, specs: StatSpec[], triggers?: TriggerRule[],
): Omit<RelicConfig, 'slot'> {
  return {
    id: `relic_${id}`, name, rarity, archetype, dropWave: wave, codexId: `codex_relic_${id}`,
    description, modifiers: itemModifiers(id, name, specs), triggers,
  };
}

export const THUNDERSTORM: TriggerRule = {
  id: 'trig_ultimate_thunder', name: '雷火劫', event: 'onUltimateCast',
  effectKey: 'ultimate_thunderstorm', description: '释放神通时在妖兽群中唤落天雷。',
};
export const CAVE_OVERLOAD: TriggerRule = {
  id: 'trig_cave_overload', name: '灵脉过载', event: 'onSwordHit',
  effectKey: 'cave_overload', description: '每第三束星轨光束化为一次范围真伤星陨。',
};
export const LIFE_LEECH: TriggerRule = {
  id: 'trig_leech', name: '血魄归元', event: 'onKill',
  effectKey: 'combat_leech', description: '击杀妖兽回补少量护体气血。',
};
export const VOID_SWORD: TriggerRule = {
  id: 'trig_void_sword', name: '虚空剑影', event: 'onCrit',
  effectKey: 'crit_void_sword', description: '每五次飞剑暴击坠落一道真伤剑影。',
};


export const TECHNIQUES: TechniqueConfig[] = [
  {
    id: 'tech_qingyun_sword',
    name: '青云御剑诀',
    archetype: 'sword',
    codexId: 'codex_tech_qingyun',
    unlockCostStones: 0,
    description: '【万剑高频流】飞剑 +1，每次暴击引落一道青霄天雷造成 150% 飞剑伤害。',
    modifiers: [{ id: 't_qy_cnt', source: '青云御剑诀', stat: 'swordCount', bucket: 'flat', value: 1 }],
    triggers: [
      {
        id: 'trig_crit_thunder',
        name: '剑鸣引雷',
        event: 'onCrit',
        effectKey: 'crit_spawn_thunder',
        description: '飞剑暴击时落下一道青霄天雷。',
        params: { damageScale: 1.5 },
      },
    ],
  },
  {
    id: 'tech_poison_sutra',
    name: '化毒真经',
    archetype: 'poison',
    codexId: 'codex_tech_poison',
    unlockCostStones: 260,
    description:
      '【废丹毒爆流核心】将全身【丹毒】反转为恐怖增伤（每层丹毒呈幂次放大毒伤倍率）！配合废丹/万毒丹可令战力瞬间暴涨！',
    modifiers: [{ id: 't_ps_base', source: '化毒真经', stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.4 }],
    bridgeEffect: 'toxicity_to_damage',
  },
  {
    id: 'tech_five_elements_cannon',
    name: '周天引脉诀',
    archetype: 'formation',
    codexId: 'codex_tech_formation',
    unlockCostStones: 380,
    description:
      '【五行灵脉炮台流核心】引流洞府每秒灵气产出的 85%，化作自动锁敌的星轨真伤光束。',
    modifiers: [{ id: 't_fe_qi', source: '周天引脉诀', stat: 'qiPerSec', bucket: 'additive', value: 0.25 }],
    bridgeEffect: 'cave_qi_to_laser',
    triggers: [
      {
        id: 'trig_cave_beam',
        name: '灵脉星轨炮',
        event: 'onSwordHit',
        effectKey: 'cave_qi_orbital_beam',
        description: '持续抽取洞府灵气流速轰击敌人。',
      },
    ],
  },
  {
    id: 'tech_sword_rain_intent',
    name: '万剑归宗篇',
    archetype: 'sword',
    codexId: 'codex_tech_sword_rain',
    unlockCostStones: 620,
    description: '【万剑连携终章】每次雷击叠加 1 层剑意；叠满 8 层自动释放全屏万剑归宗剑雨！',
    modifiers: [{ id: 't_sr_spd', source: '万剑归宗篇', stat: 'swordAttackSpeed', bucket: 'additive', value: 0.35 }],
    triggers: [
      {
        id: 'trig_th_intent',
        name: '雷引剑意',
        event: 'onThunderStrike',
        effectKey: 'thunder_gain_sword_intent',
        description: '天雷命中叠加剑意。',
      },
      {
        id: 'trig_intent_rain',
        name: '万剑归宗',
        event: 'onSwordHit',
        effectKey: 'intent_release_sword_rain',
        description: '剑意满 8 层触发全屏剑雨。',
        params: { threshold: 8, damageScale: 2.8 },
      },
    ],
  },
  {
    ...technique('cloud_step', '踏云经', 'universal', 5, 130, '吐纳和神识恢复提高，斩妖回补气血。',
      [['qiPerSec', 'additive', .16], ['spiritPerSec', 'additive', .22]], [LIFE_LEECH]),
    minRealmIndex: 2,
  },
  {
    ...technique('wind_edge', '听松剑诀', 'sword', 4, 95, '剑速 +18%，暴击率 +4 个百分点。',
      [['swordAttackSpeed', 'additive', .18], ['critChance', 'flat', .04]]),
    minRealmIndex: 2,
  },
  technique('ember_script', '赤帝焚文', 'thunder', 8, 310, '提升暴击倍率，老祖神通引动雷火。',
    [['critMultiplier', 'flat', .42]], [THUNDERSTORM]),
  technique('jade_dragon', '照胆青龙篇', 'sword', 10, 420, '剑伤 ×1.25，每五次暴击坠虚空剑影。',
    [['swordDamage', 'more', 1.25]], [VOID_SWORD]),
  technique('earth_manual', '坤元镇脉经', 'formation', 12, 510, '地脉炮伤 ×1.32，每三束化星陨。',
    [['caveLaserDps', 'more', 1.32]], [CAVE_OVERLOAD]),
  technique('toad_codex', '三足蟾衣卷', 'poison', 14, 520, '丹毒伤害 ×1.35，斩妖汲取护体气血。',
    [['poisonDamageMultiplier', 'more', 1.35]], [LIFE_LEECH]),
  technique('quiet_light', '元灯内观法', 'universal', 16, 650, '神识恢复 +38%，上限 +90。',
    [['spiritPerSec', 'additive', .38], ['spiritMax', 'flat', 90]]),
  technique('thunder_gate', '天门劫书', 'thunder', 21, 1100, '暴击率与倍率提高，神通引雷。',
    [['critChance', 'flat', .11], ['critMultiplier', 'flat', .53]], [THUNDERSTORM]),
  {
    ...technique('taixu_heart', '太虚观心录', 'universal', 0, 0, '凝练神识并增益神通。',
      [['spiritPerSec', 'additive', .30], ['ultimateDamageMultiplier', 'more', 1.24]]),
    unlockWave: undefined, treasureOnly: true,
  },
  technique('moon_guard', '月阙护身篇', 'universal', 24, 1750, '身法圆转，飞剑额外附带真伤。',
    [['swordTrueFraction', 'flat', .08]]),
  technique('viper_heart', '碧磷毒心法', 'poison', 30, 2900, '以心为毒源，毒伤独立提高四成。',
    [['poisonDamageMultiplier', 'more', 1.4]]),
  technique('storm_return', '万雷回元诀', 'thunder', 36, 4800, '雷法追击蓄势。',
    [['thunderDamageMultiplier', 'more', 1.36]], [THUNDERSTORM]),
  technique('sacred_pivot', '太虚神枢典', 'formation', 52, 8500, '以神念引动星轨，兼增神识。',
    [['caveLaserDps', 'more', 1.48], ['spiritPerSec', 'more', 1.20]]),
  technique('immortal_blade', '太初太乙剑录', 'sword', 67, 12500, '剑意贯破上界防护。',
    [['swordDamage', 'more', 1.30], ['swordTrueFraction', 'flat', .10]], [VOID_SWORD]),
];

const LEGACY_RELICS: Omit<RelicConfig, 'slot'>[] = [
  {
    id: 'relic_wooden_sword',
    name: '青竹本命剑',
    rarity: 'rare',
    archetype: 'sword',
    codexId: 'codex_relic_bamboo',
    description: '初始本命飞剑，置于庚金剑池温养可不断成长，每级器灵增加剑伤。',
    modifiers: [
      { id: 'r_bm_dmg', source: '青竹本命剑', stat: 'swordDamage', bucket: 'flat', value: 12 },
      { id: 'r_bm_crit', source: '青竹本命剑', stat: 'critChance', bucket: 'flat', value: 0.08 },
    ],
  },
  {
    id: 'relic_venom_gourd',
    dropWave: 6,
    name: '幽冥万毒葫芦',
    rarity: 'epic',
    archetype: 'poison',
    codexId: 'codex_relic_gourd',
    description: '【毒修古宝】丹毒伤害独立 ×1.8，且击杀敌人引爆丹毒波及周围妖兽。',
    modifiers: [{ id: 'r_vg_m', source: '幽冥万毒葫芦', stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.8 }],
    bridgeEffect: 'toxicity_to_damage',
    triggers: [
      {
        id: 'trig_poison_spread',
        name: '毒爆瘟疫',
        event: 'onKill',
        effectKey: 'poison_explode_spread',
        description: '击杀目标时引爆当前丹毒造成范围真伤。',
      },
    ],
  },
  {
    id: 'relic_star_cannon',
    dropWave: 12,
    name: '聚灵星轨阵盘',
    rarity: 'mythic',
    archetype: 'formation',
    codexId: 'codex_relic_star_cannon',
    description: '【阵法古宝】灵脉星轨光束伤害独立 ×2.2，洞府总灵气流速 +40%。',
    modifiers: [
      { id: 'r_sc_l', source: '聚灵星轨阵盘', stat: 'caveLaserDps', bucket: 'more', value: 2.2 },
      { id: 'r_sc_q', source: '聚灵星轨阵盘', stat: 'qiPerSec', bucket: 'additive', value: 0.4 },
    ],
    bridgeEffect: 'cave_qi_to_laser',
  },
  {
    ...relic('iron_cleaver', '玄铁重刀', 'rare', 'sword', 5, '筑基重兵。装入武器位化作斩岳近战，横扫破定并汲取气血。',
      [['swordDamage', 'flat', 22], ['swordAttackSpeed', 'additive', .12]]),
    acquisition: '斩杀锁妖塔第 5 层妖王，或在仙坊问剑寻宝取得',
  },
  relic('silk_sword', '流莹丝剑', 'rare', 'sword', 4, '飞剑伤害和攻速提高。',
    [['swordDamage', 'flat', 16], ['swordAttackSpeed', 'additive', .18]]),
  relic('earth_seal', '坤元玉印', 'rare', 'formation', 7, '温养神识，增益灵脉光束。',
    [['spiritPerSec', 'flat', .55], ['caveLaserDps', 'additive', .28]]),
  relic('wood_token', '春生木符', 'rare', 'formation', 8, '灵田加快成熟，提升洞府吐纳。',
    [['herbGrowthSpeed', 'additive', .22], ['qiPerSec', 'additive', .20]]),
  relic('water_mirror', '玄水鉴', 'epic', 'formation', 9, '星轨光束伤害 ×1.35。',
    [['caveLaserDps', 'more', 1.35]]),
  relic('sun_furnace', '赤阳宝鼎', 'epic', 'thunder', 10, '提高成丹率和暴伤，神通引劫。',
    [['alchemyQualityBonus', 'flat', .12], ['critMultiplier', 'flat', .45]], [THUNDERSTORM]),
  relic('cloud_sword', '折云霜锋', 'epic', 'sword', 11, '飞剑 +1、攻速 +24%。',
    [['swordCount', 'flat', 1], ['swordAttackSpeed', 'additive', .24]]),
  relic('spider_ring', '千丝蝎环', 'epic', 'poison', 14, '毒伤 ×1.45，斩妖回复气血。',
    [['poisonDamageMultiplier', 'more', 1.45]], [LIFE_LEECH]),
  relic('ink_lantern', '照夜玄灯', 'epic', 'universal', 15, '战利品 ×1.25，神识回复 +25%。',
    [['dropRateMultiplier', 'more', 1.25], ['spiritPerSec', 'additive', .25]]),
  relic('roaring_sword', '断岳金阙剑', 'mythic', 'sword', 18, '飞剑 +2、剑伤 ×1.28。',
    [['swordDamage', 'more', 1.28], ['swordCount', 'flat', 2]], [VOID_SWORD]),
  relic('thunder_box', '噬雷剑匣', 'mythic', 'thunder', 24, '大幅提高暴击伤害，老祖神通呼来雷暴。',
    [['critChance', 'flat', .12], ['critMultiplier', 'flat', .75]], [THUNDERSTORM]),
  {
    ...relic('moon_bell', '霜月铃', 'epic', 'universal', 0, '拓印扫荡独有。回补神识与斩妖气血。',
      [['spiritPerSec', 'additive', .24]], [LIFE_LEECH]),
    dropWave: undefined, sweepMinWave: 4,
  },
  {
    ...relic('star_sail', '太虚引星幡', 'mythic', 'formation', 0, '拓印扫荡独有。星轨光束更强，并能化为星陨。',
      [['caveLaserDps', 'more', 1.42]], [CAVE_OVERLOAD]),
    dropWave: undefined, sweepMinWave: 10, bridgeEffect: 'cave_qi_to_laser',
  },
  {
    ...relic('wandering_seal', '巡天道印', 'epic', 'universal', 0, '凝拓印碎片为巡天印，提升掉落收益与神识。',
      [['dropRateMultiplier', 'more', 1.18], ['spiritMax', 'flat', 140]]),
    dropWave: undefined, acquisition: '元婴出窍 · 十二枚古宝碎片合成',
  },
  {
    ...relic('hidden_jade', '敛息玉佩', 'mythic', 'poison', 0, '隐匿毒修气机，放大毒伤并缓慢回补气血。',
      [['poisonDamageMultiplier', 'more', 1.25], ['spiritPerSec', 'additive', .22]], [LIFE_LEECH]),
    dropWave: undefined, acquisition: '分身游历 · 黑市拍卖',
  },
  {
    ...relic('taichu_edge', '开天太初剑', 'mythic', 'sword', 65, '飞剑 +2，剑伤 ×1.38。暴击可召来虚空剑影。',
      [['swordCount', 'flat', 2], ['swordDamage', 'more', 1.38]], [VOID_SWORD]),
    upperRealm: true,
  },
  {
    ...relic('star_palace', '周天星宿盘', 'mythic', 'formation', 75, '星轨伤害 ×1.65，地脉灵气能供养星轨。',
      [['caveLaserDps', 'more', 1.65]], [CAVE_OVERLOAD]),
    upperRealm: true, bridgeEffect: 'cave_qi_to_laser',
  },
  {
    ...relic('heaven_drum', '开霄雷鼓', 'mythic', 'thunder', 90, '暴伤倍率 +1.1，神通引动护体雷暴。',
      [['critChance', 'flat', .09], ['critMultiplier', 'flat', 1.1]], [THUNDERSTORM, LIFE_LEECH]),
    upperRealm: true,
  },
  {
    ...relic('lucent_vessel', '无垢净瓶', 'epic', 'universal', 0, '灵田生长加快，护体气血随斩妖回补。',
      [['herbGrowthSpeed', 'additive', .5], ['spiritPerSec', 'additive', .36]], [LIFE_LEECH]),
    upperRealm: true, dropWave: undefined, sweepMinWave: 105,
  },
  {
    ...relic('primordial_gourd', '太虚万化壶', 'mythic', 'poison', 0, '毒伤 ×1.55，丹毒引动的飞剑伤害随之增强。',
      [['poisonDamageMultiplier', 'more', 1.55], ['critMultiplier', 'flat', .64]]),
    upperRealm: true, dropWave: undefined, sweepMinWave: 116, bridgeEffect: 'toxicity_to_damage',
  },
  {
    ...relic('dusk_brocade', '归墟霞绫', 'mythic', 'universal', 0, '战利品 ×1.35，神识底蕴增加 1200。',
      [['dropRateMultiplier', 'more', 1.35], ['spiritMax', 'flat', 1200]]),
    upperRealm: true, dropWave: undefined, sweepMinWave: 131,
  },
  {
    ...relic('jade_thunder_chime', '青霄引雷磬', 'epic', 'thunder', 0, '提高落雷伤害，神通引起雷火劫。',
      [['thunderDamageMultiplier', 'more', 1.22], ['critMultiplier', 'flat', .30]], [THUNDERSTORM]),
    dropWave: undefined, acquisition: '问剑寻宝',
  },
];

const LEGACY_SLOTS: Record<string, RelicConfig['slot']> = {
  wooden_sword: 'weapon', iron_cleaver: 'weapon', venom_gourd: 'artifact', star_cannon: 'artifact', silk_sword: 'weapon',
  earth_seal: 'artifact', wood_token: 'ornament', water_mirror: 'armor', sun_furnace: 'artifact',
  cloud_sword: 'weapon', spider_ring: 'ornament', ink_lantern: 'artifact', roaring_sword: 'weapon',
  thunder_box: 'artifact', moon_bell: 'ornament', star_sail: 'armor', wandering_seal: 'artifact',
  hidden_jade: 'ornament', taichu_edge: 'weapon', star_palace: 'artifact', heaven_drum: 'artifact',
  lucent_vessel: 'artifact', primordial_gourd: 'artifact', dusk_brocade: 'armor', jade_thunder_chime: 'ornament',
};

export const RELICS: RelicConfig[] = [
  ...LEGACY_RELICS.map((item) => ({
    ...item, slot: LEGACY_SLOTS[item.id.slice(6)],
    gearSet: GEAR_SET_PIECES.find(({ id }) => 'relic_' + id === item.id)?.setId,
    legendaryEffect: GEAR_SET_PIECES.find(({ id }) => 'relic_' + id === item.id)?.effect ?? undefined,
  })),
  ...GEAR_SET_PIECES.filter(({ existing }) => !existing).map(({ id, name, effect, slot, setId, stat, value, wave, archetype }): RelicConfig => {
    const upperRealm = wave >= 61;
    const specs: StatSpec[] = [[stat, 'more', value]];
    if (slot === 'weapon') {
      specs.push(['swordDamage', 'flat', upperRealm ? 54 : wave < 25 ? 18 : wave < 40 ? 26 : 36]);
      if (archetype === 'sword' || archetype === 'thunder') specs.push(['critChance', 'flat', .06]);
    }
    return {
      ...relic(id, name, wave >= 32 ? 'mythic' : 'epic', archetype, wave, effect ? LEGENDARY_EFFECTS[effect] : '', specs),
      slot, gearSet: setId, legendaryEffect: effect ?? undefined, ...(upperRealm ? { upperRealm: true } : {}),
    };
  }),
];

export const TECHNIQUE_MAP = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t]));
export const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));
