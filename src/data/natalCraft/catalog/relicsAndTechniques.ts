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
    description: '【万剑流】飞剑 +1，每次暴击落一道天雷造成 150% 飞剑伤害。',
    modifiers: [{ id: 't_qy_cnt', source: '青云御剑诀', stat: 'swordCount', bucket: 'flat', value: 1 }],
    triggers: [
      {
        id: 'trig_crit_thunder',
        name: '暴击落雷',
        event: 'onCrit',
        effectKey: 'crit_spawn_thunder',
        description: '飞剑暴击时落下一道天雷。',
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
      '【毒爆流核心】把身上的丹毒转为高额毒伤（丹毒越多倍率越高），配废丹和万毒丹战力飙升。',
    modifiers: [{ id: 't_ps_base', source: '化毒真经', stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.4 }],
    bridgeEffect: 'toxicity_to_damage',
  },
  {
    id: 'tech_five_elements_cannon',
    name: '灵脉星炮诀',
    archetype: 'formation',
    codexId: 'codex_tech_formation',
    unlockCostStones: 380,
    description:
      '【灵脉炮台流核心】把洞府每秒灵气产出的 85% 转为自动锁敌的星轨真伤光束。',
    modifiers: [{ id: 't_fe_qi', source: '灵脉星炮诀', stat: 'qiPerSec', bucket: 'additive', value: 0.25 }],
    bridgeEffect: 'cave_qi_to_laser',
    triggers: [
      {
        id: 'trig_cave_beam',
        name: '灵脉星轨炮',
        event: 'onSwordHit',
        effectKey: 'cave_qi_orbital_beam',
        description: '抽取洞府灵气持续发射光束轰击敌人。',
      },
    ],
  },
  {
    id: 'tech_sword_rain_intent',
    name: '万剑归宗诀',
    archetype: 'sword',
    codexId: 'codex_tech_sword_rain',
    unlockCostStones: 620,
    description: '【万剑流大招】每次落雷叠 1 层剑意，叠满 8 层自动释放全屏剑雨！',
    modifiers: [{ id: 't_sr_spd', source: '万剑归宗诀', stat: 'swordAttackSpeed', bucket: 'additive', value: 0.35 }],
    triggers: [
      {
        id: 'trig_th_intent',
        name: '雷叠剑意',
        event: 'onThunderStrike',
        effectKey: 'thunder_gain_sword_intent',
        description: '落雷命中叠加剑意。',
      },
      {
        id: 'trig_intent_rain',
        name: '全屏剑雨',
        event: 'onSwordHit',
        effectKey: 'intent_release_sword_rain',
        description: '剑意满 8 层自动释放全屏剑雨。',
        params: { threshold: 8, damageScale: 2.8 },
      },
    ],
  },
  {
    ...technique('cloud_step', '踏云回血诀', 'universal', 5, 130, '灵气 +16%、神识恢复 +22%，击杀妖兽回血。',
      [['qiPerSec', 'additive', .16], ['spiritPerSec', 'additive', .22]], [LIFE_LEECH]),
    minRealmIndex: 2,
  },
  {
    ...technique('wind_edge', '疾风快剑诀', 'sword', 4, 95, '飞剑攻速 +18%，暴击率 +4%。',
      [['swordAttackSpeed', 'additive', .18], ['critChance', 'flat', .04]]),
    minRealmIndex: 2,
  },
  technique('ember_script', '烈火天雷诀', 'thunder', 8, 310, '暴击倍率 +0.42，放大招时落天雷。',
    [['critMultiplier', 'flat', .42]], [THUNDERSTORM]),
  technique('jade_dragon', '青龙破甲剑诀', 'sword', 10, 420, '剑伤 ×1.25，每 5 次暴击补一道真伤剑影。',
    [['swordDamage', 'more', 1.25]], [VOID_SWORD]),
  technique('earth_manual', '大地星阵诀', 'formation', 12, 510, '星轨光束伤害 ×1.32，每 3 束触发范围星陨。',
    [['caveLaserDps', 'more', 1.32]], [CAVE_OVERLOAD]),
  technique('toad_codex', '毒蟾噬血诀', 'poison', 14, 520, '毒伤 ×1.35，击杀敌人回血。',
    [['poisonDamageMultiplier', 'more', 1.35]], [LIFE_LEECH]),
  technique('quiet_light', '静心养神诀', 'universal', 16, 650, '神识恢复 +38%，神识上限 +90。',
    [['spiritPerSec', 'additive', .38], ['spiritMax', 'flat', 90]]),
  technique('thunder_gate', '九天落雷诀', 'thunder', 21, 1100, '暴击率 +11%、暴击倍率 +0.53，放大招时落天雷。',
    [['critChance', 'flat', .11], ['critMultiplier', 'flat', .53]], [THUNDERSTORM]),
  {
    ...technique('taixu_heart', '聚神神通诀', 'universal', 0, 0, '神识恢复 +30%，大招伤害 ×1.24。',
      [['spiritPerSec', 'additive', .30], ['ultimateDamageMultiplier', 'more', 1.24]]),
    unlockWave: undefined, treasureOnly: true,
  },
  technique('moon_guard', '明月破甲诀', 'universal', 24, 1750, '飞剑额外附带 8% 无视护甲真伤。',
    [['swordTrueFraction', 'flat', .08]]),
  technique('viper_heart', '剧毒凝心诀', 'poison', 30, 2900, '毒伤独立 +40%（×1.40）。',
    [['poisonDamageMultiplier', 'more', 1.4]]),
  technique('storm_return', '万雷连击诀', 'thunder', 36, 4800, '落雷伤害 ×1.36，放大招时落天雷。',
    [['thunderDamageMultiplier', 'more', 1.36]], [THUNDERSTORM]),
  technique('sacred_pivot', '星海神念诀', 'formation', 52, 8500, '星轨伤害 ×1.48，神识恢复 ×1.20。',
    [['caveLaserDps', 'more', 1.48], ['spiritPerSec', 'more', 1.20]]),
  technique('immortal_blade', '太初破防剑诀', 'sword', 67, 12500, '剑伤 ×1.30、真伤 +10%，每 5 次暴击补真伤剑影。',
    [['swordDamage', 'more', 1.30], ['swordTrueFraction', 'flat', .10]], [VOID_SWORD]),
];

const LEGACY_RELICS: Omit<RelicConfig, 'slot'>[] = [
  {
    id: 'relic_wooden_sword',
    name: '青竹本命剑',
    rarity: 'rare',
    archetype: 'sword',
    codexId: 'codex_relic_bamboo',
    description: '初始本命飞剑，在养剑金池温养可一直成长，每级器灵都加剑伤。',
    modifiers: [
      { id: 'r_bm_dmg', source: '青竹本命剑', stat: 'swordDamage', bucket: 'flat', value: 12 },
      { id: 'r_bm_crit', source: '青竹本命剑', stat: 'critChance', bucket: 'flat', value: 0.08 },
    ],
  },
  {
    id: 'relic_venom_gourd',
    dropWave: 6,
    name: '万毒葫芦',
    rarity: 'epic',
    archetype: 'poison',
    codexId: 'codex_relic_gourd',
    description: '【毒修法宝】毒伤独立 ×1.8，击杀敌人时引爆丹毒炸伤周围妖兽。',
    modifiers: [{ id: 'r_vg_m', source: '万毒葫芦', stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.8 }],
    bridgeEffect: 'toxicity_to_damage',
    triggers: [
      {
        id: 'trig_poison_spread',
        name: '击杀毒爆',
        event: 'onKill',
        effectKey: 'poison_explode_spread',
        description: '击杀目标时引爆当前丹毒，造成范围真伤。',
      },
    ],
  },
  {
    id: 'relic_star_cannon',
    dropWave: 12,
    name: '聚灵星阵盘',
    rarity: 'mythic',
    archetype: 'formation',
    codexId: 'codex_relic_star_cannon',
    description: '【阵法法宝】星轨光束伤害 ×2.2，洞府灵气总产出 +40%。',
    modifiers: [
      { id: 'r_sc_l', source: '聚灵星阵盘', stat: 'caveLaserDps', bucket: 'more', value: 2.2 },
      { id: 'r_sc_q', source: '聚灵星阵盘', stat: 'qiPerSec', bucket: 'additive', value: 0.4 },
    ],
    bridgeEffect: 'cave_qi_to_laser',
  },
  {
    ...relic('iron_cleaver', '玄铁重刀', 'rare', 'sword', 5, '近战重刀。装到主兵位后改为大刀横劈，破防快还能吸血。',
      [['swordDamage', 'flat', 22], ['swordAttackSpeed', 'additive', .12]]),
    acquisition: '击败锁妖塔第 5 层妖王，或在万宝仙坊抽宝获得',
  },
  relic('silk_sword', '流光细剑', 'rare', 'sword', 4, '基础剑伤 +16，攻速 +18%。',
    [['swordDamage', 'flat', 16], ['swordAttackSpeed', 'additive', .18]]),
  relic('earth_seal', '厚土灵印', 'rare', 'formation', 7, '神识恢复 +0.55/秒，星轨伤害 +28%。',
    [['spiritPerSec', 'flat', .55], ['caveLaserDps', 'additive', .28]]),
  relic('wood_token', '灵木催生符', 'rare', 'formation', 8, '灵草生长 +22%，灵气产出 +20%。',
    [['herbGrowthSpeed', 'additive', .22], ['qiPerSec', 'additive', .20]]),
  relic('water_mirror', '寒水灵镜', 'epic', 'formation', 9, '星轨光束伤害 ×1.35。',
    [['caveLaserDps', 'more', 1.35]]),
  relic('sun_furnace', '赤阳丹鼎', 'epic', 'thunder', 10, '炼丹品质 +12%、暴击倍率 +0.45，放大招落天雷。',
    [['alchemyQualityBonus', 'flat', .12], ['critMultiplier', 'flat', .45]], [THUNDERSTORM]),
  relic('cloud_sword', '冰霜流云剑', 'epic', 'sword', 11, '飞剑 +1，攻速 +24%。',
    [['swordCount', 'flat', 1], ['swordAttackSpeed', 'additive', .24]]),
  relic('spider_ring', '毒蝎指环', 'epic', 'poison', 14, '毒伤 ×1.45，击杀敌人回血。',
    [['poisonDamageMultiplier', 'more', 1.45]], [LIFE_LEECH]),
  relic('ink_lantern', '招财夜明灯', 'epic', 'universal', 15, '掉率 ×1.25，神识恢复 +25%。',
    [['dropRateMultiplier', 'more', 1.25], ['spiritPerSec', 'additive', .25]]),
  relic('roaring_sword', '断山金剑', 'mythic', 'sword', 18, '飞剑 +2、剑伤 ×1.28，每 5 次暴击补真伤剑影。',
    [['swordDamage', 'more', 1.28], ['swordCount', 'flat', 2]], [VOID_SWORD]),
  relic('thunder_box', '蓄雷剑匣', 'mythic', 'thunder', 24, '暴击率 +12%、暴击倍率 +0.75，放大招唤雷暴。',
    [['critChance', 'flat', .12], ['critMultiplier', 'flat', .75]], [THUNDERSTORM]),
  {
    ...relic('moon_bell', '霜月灵铃', 'epic', 'universal', 0, '扫荡专属掉落。神识恢复 +24%，击杀敌人回血。',
      [['spiritPerSec', 'additive', .24]], [LIFE_LEECH]),
    dropWave: undefined, sweepMinWave: 4,
  },
  {
    ...relic('star_sail', '引星阵幡', 'mythic', 'formation', 0, '扫荡专属掉落。星轨伤害 ×1.42，每 3 束触发范围星陨。',
      [['caveLaserDps', 'more', 1.42]], [CAVE_OVERLOAD]),
    dropWave: undefined, sweepMinWave: 10, bridgeEffect: 'cave_qi_to_laser',
  },
  {
    ...relic('wandering_seal', '寻宝仙印', 'epic', 'universal', 0, '12 块古宝碎片合成。掉率 ×1.18，神识上限 +140。',
      [['dropRateMultiplier', 'more', 1.18], ['spiritMax', 'flat', 140]]),
    dropWave: undefined, acquisition: '元婴期 · 攒齐 12 块古宝碎片合成',
  },
  {
    ...relic('hidden_jade', '藏毒玉佩', 'mythic', 'poison', 0, '毒伤 ×1.25、神识恢复 +22%，击杀敌人回血。',
      [['poisonDamageMultiplier', 'more', 1.25], ['spiritPerSec', 'additive', .22]], [LIFE_LEECH]),
    dropWave: undefined, acquisition: '分身游历 · 黑市拍卖',
  },
  {
    ...relic('taichu_edge', '开天仙剑', 'mythic', 'sword', 65, '飞剑 +2、剑伤 ×1.38，每 5 次暴击补真伤剑影。',
      [['swordCount', 'flat', 2], ['swordDamage', 'more', 1.38]], [VOID_SWORD]),
    upperRealm: true,
  },
  {
    ...relic('star_palace', '星海大阵盘', 'mythic', 'formation', 75, '星轨伤害 ×1.65，洞府灵气直接供能，每 3 束星陨。',
      [['caveLaserDps', 'more', 1.65]], [CAVE_OVERLOAD]),
    upperRealm: true, bridgeEffect: 'cave_qi_to_laser',
  },
  {
    ...relic('heaven_drum', '九天雷鼓', 'mythic', 'thunder', 90, '暴击率 +9%、暴伤倍率 +1.1，放大招唤雷暴且击杀回血。',
      [['critChance', 'flat', .09], ['critMultiplier', 'flat', 1.1]], [THUNDERSTORM, LIFE_LEECH]),
    upperRealm: true,
  },
  {
    ...relic('lucent_vessel', '灵泉玉净瓶', 'epic', 'universal', 0, '灵田生长 +50%、神识恢复 +36%，击杀敌人回血。',
      [['herbGrowthSpeed', 'additive', .5], ['spiritPerSec', 'additive', .36]], [LIFE_LEECH]),
    upperRealm: true, dropWave: undefined, sweepMinWave: 105,
  },
  {
    ...relic('primordial_gourd', '化毒仙壶', 'mythic', 'poison', 0, '毒伤 ×1.55、暴伤 +0.64，丹毒直接增幅伤害。',
      [['poisonDamageMultiplier', 'more', 1.55], ['critMultiplier', 'flat', .64]]),
    upperRealm: true, dropWave: undefined, sweepMinWave: 116, bridgeEffect: 'toxicity_to_damage',
  },
  {
    ...relic('dusk_brocade', '仙霞法带', 'mythic', 'universal', 0, '掉率 ×1.35，神识上限 +1200。',
      [['dropRateMultiplier', 'more', 1.35], ['spiritMax', 'flat', 1200]]),
    upperRealm: true, dropWave: undefined, sweepMinWave: 131,
  },
  {
    ...relic('jade_thunder_chime', '青雷玉佩', 'epic', 'thunder', 0, '落雷伤害 ×1.22、暴伤 +0.30，放大招落天雷。',
      [['thunderDamageMultiplier', 'more', 1.22], ['critMultiplier', 'flat', .30]], [THUNDERSTORM]),
    dropWave: undefined, acquisition: '万宝仙坊抽宝',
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
