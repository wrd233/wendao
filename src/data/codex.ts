import { SIDE_QUESTS } from './sideQuests';
import { CURIOS, CURIO_SOURCES } from './curios';
import { STAR_CORES, starCoreCodexId } from './starCores';
import { CONSTELLATIONS, constellationCodexId } from './constellations';
import type { CodexEntryConfig, CodexSynergyConfig } from '../types/game';
import type { StatId } from '../types/modifiers';
import { ABYSS_CODEX_MILESTONES } from './abyss';
import { ASCENSION_CODEX_ID } from './ascension';
import { HIDDEN_PILLS } from './pills';
import { PRACTICE_TRIALS } from './trials';
import { JOURNEY_EVENTS } from './clones';
import { HERBS } from './herbs';
import { LAWS, LAW_SCHOOLS, lawCodexId } from './laws';
import { CAVE_OVERLOAD, LIFE_LEECH, RELICS, TECHNIQUES, THUNDERSTORM, VOID_SWORD } from './relicsAndTechniques';
import { ENCOUNTERS, TOWER_CODEX_MILESTONES } from './roguelike';

const ORIGINAL_ENTRIES: CodexEntryConfig[] = [
  // 灵草类
  {
    id: 'codex_herb_green',
    category: 'herb',
    name: '青灵草',
    rarity: 'common',
    description: '初入仙途的第一株基础灵草。',
    passiveModifier: { id: 'cx_hg', source: '图鉴·青灵草', stat: 'qiPerSec', bucket: 'additive', value: 0.05 },
  },
  {
    id: 'codex_herb_vine',
    category: 'herb',
    name: '剧毒青藤',
    rarity: 'rare',
    description: '带着浓烈毒气的藤蔓。',
    passiveModifier: { id: 'cx_hv', source: '图鉴·剧毒青藤', stat: 'poisonDamageMultiplier', bucket: 'additive', value: 0.15 },
  },
  {
    id: 'codex_herb_ginseng',
    category: 'herb',
    name: '赤血参',
    rarity: 'rare',
    description: '阳气十足的赤红灵参。',
    passiveModifier: { id: 'cx_hgi', source: '图鉴·赤血参', stat: 'spiritMax', bucket: 'flat', value: 20 },
  },
  {
    id: 'codex_herb_ancient_lotus',
    category: 'herb',
    name: '星辰灵莲',
    rarity: 'epic',
    description: '吸收星光 8 小时成熟的过夜灵莲。',
    passiveModifier: { id: 'cx_hal', source: '图鉴·星辰灵莲', stat: 'qiPerSec', bucket: 'additive', value: 0.18 },
  },
  {
    id: 'codex_herb_jade_orchid',
    category: 'herb',
    name: '凝露玉兰',
    rarity: 'epic',
    description: '挨着灵泉变异长出的珍稀玉兰。',
    passiveModifier: { id: 'cx_hjo', source: '图鉴·凝露玉兰', stat: 'herbGrowthSpeed', bucket: 'additive', value: 0.2 },
  },
  {
    id: 'codex_herb_nether_lotus',
    category: 'herb',
    name: '幽冥毒莲',
    rarity: 'mythic',
    description: '剧毒青藤变异出的顶级毒莲。',
    passiveModifier: { id: 'cx_hnl', source: '图鉴·幽冥毒莲', stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.35 },
  },
  {
    id: 'codex_herb_star_lingzhi',
    category: 'herb',
    name: '紫星仙芝',
    rarity: 'mythic',
    description: '长周期变异出的珍贵仙芝。',
    passiveModifier: { id: 'cx_hsl', source: '图鉴·紫星仙芝', stat: 'qiPerSec', bucket: 'more', value: 1.25 },
  },
  // 法宝与功法类
  {
    id: 'codex_relic_bamboo',
    category: 'relic',
    name: '青竹本命剑',
    rarity: 'rare',
    description: '陪你一路成长的初始本命飞剑。',
    passiveModifier: { id: 'cx_rb', source: '图鉴·青竹本命剑', stat: 'swordDamage', bucket: 'additive', value: 0.1 },
  },
  {
    id: 'codex_relic_gourd',
    category: 'relic',
    name: '万毒葫芦',
    rarity: 'epic',
    description: '专门放大丹毒伤害并引爆毒潮的法宝。',
    passiveModifier: { id: 'cx_rg', source: '图鉴·万毒葫芦', stat: 'poisonDamageMultiplier', bucket: 'additive', value: 0.25 },
  },
  {
    id: 'codex_relic_star_cannon',
    category: 'relic',
    name: '聚灵星阵盘',
    rarity: 'mythic',
    description: '把洞府灵气转为星轨激光的强力阵盘。',
    passiveModifier: { id: 'cx_rsc', source: '图鉴·聚灵星阵盘', stat: 'caveLaserDps', bucket: 'additive', value: 0.35 },
  },
  {
    id: 'codex_tech_qingyun',
    category: 'technique',
    name: '青云御剑诀',
    rarity: 'rare',
    description: '入门引雷剑诀，暴击就能落天雷。',
    passiveModifier: { id: 'cx_tq', source: '图鉴·青云御剑诀', stat: 'critChance', bucket: 'flat', value: 0.03 },
  },
  {
    id: 'codex_tech_poison',
    category: 'technique',
    name: '化毒真经',
    rarity: 'epic',
    description: '把丹毒直接转化为高额毒伤的核心功法。',
    passiveModifier: { id: 'cx_tp', source: '图鉴·化毒真经', stat: 'alchemyQualityBonus', bucket: 'flat', value: 0.1 },
  },
  {
    id: 'codex_tech_formation',
    category: 'technique',
    name: '灵脉星炮诀',
    rarity: 'epic',
    description: '把洞府灵气产出变成自动锁敌激光的核心功法。',
    passiveModifier: { id: 'cx_tf', source: '图鉴·灵脉星炮诀', stat: 'qiPerSec', bucket: 'additive', value: 0.12 },
  },
  {
    id: 'codex_tech_sword_rain',
    category: 'technique',
    name: '万剑归宗诀',
    rarity: 'mythic',
    description: '攒满 8 层剑意自动放全屏剑雨的高阶剑诀。',
    passiveModifier: { id: 'cx_tsr', source: '图鉴·万剑归宗诀', stat: 'swordAttackSpeed', bucket: 'additive', value: 0.15 },
  },
];

function expandEntry(
  id: string, category: CodexEntryConfig['category'], name: string, rarity: CodexEntryConfig['rarity'],
  description: string, acquisition: string, stat: StatId, value: number,
): CodexEntryConfig {
  const original = ORIGINAL_ENTRIES.find((entry) => entry.id === id);
  return original ? { ...original, acquisition } : {
    id, category, name, rarity, description, acquisition,
    passiveModifier: { id, source: name, stat, bucket: 'additive', value },
  };
}

export const CODEX_ENTRIES: CodexEntryConfig[] = [
  ...SIDE_QUESTS.map((quest) => expandEntry(quest.codexId, 'event', quest.name, 'epic',
    '江湖奇闻的因果已结。', '完成同名支线三步并领赏', 'qiPerSec', .025)),
  ...CURIOS.map((curio) => expandEntry(curio.codexId, 'event', curio.name, 'epic',
    '陈列于洞天博古架，激活奇珍效力。', CURIO_SOURCES[curio.source], 'dropRateMultiplier', .015)),
  ...STAR_CORES.map((core) => expandEntry(starCoreCodexId(core.id), 'relic', core.name, 'mythic',
    core.description, '锁妖塔、天骄、黑市或奇珍合炼', 'spiritPerSec', .02)),
  ...CONSTELLATIONS.map((star) => expandEntry(constellationCodexId(star.id), 'event', star.name, 'epic',
    star.description, '积累星宫亲和后点亮', 'spiritMax', .02)),
  ...HERBS.map((herb) => {
    const parent = HERBS.find((candidate) => candidate.mutatesIntoId === herb.id);
    const acquisition = herb.seedCostStones > 0
      ? `${herb.seedUnlockCodexId ? '游历解锁种子后可种植' : '灵田种植'}${herb.dropWave ? `，或锁妖塔第 ${herb.dropWave} 层起掉落` : ''}`
      : `${parent?.name ?? '灵药'}变异`;
    return expandEntry(herb.codexId, herb.upperRealm ? 'upper' : 'herb', herb.name, herb.rarity, herb.description,
      herb.acquisition ?? acquisition,
      herb.isToxic ? 'poisonDamageMultiplier' : 'herbGrowthSpeed', .06);
  }),
  ...RELICS.map((relic) => {
    const place = relic.upperRealm ? '飞升后在深渊' : '锁妖塔';
    return expandEntry(relic.codexId, relic.upperRealm ? 'upper' : 'relic', relic.name, relic.rarity, relic.description,
      relic.acquisition ?? (relic.dropWave ? `攻破${place}第 ${relic.dropWave} 层` :
        relic.sweepMinWave ? `${place}第 ${relic.sweepMinWave} 层起，可由${relic.upperRealm ? '首领掉落或' : ''}拓印扫荡取得。` : '入门本命法宝'),
      'swordDamage', .05);
  }),
  ...TECHNIQUES.map((technique) => expandEntry(technique.codexId, 'technique', technique.name, 'epic', technique.description,
    technique.treasureOnly ? '问剑寻宝' : technique.unlockCostStones ? `藏剑阁 · ${technique.unlockCostStones} 灵石参悟${technique.unlockWave ? `，须破第 ${technique.unlockWave} 层` : ''}` : '入门功法',
    'spiritPerSec', .06)),
  ...HIDDEN_PILLS.map((pill) => expandEntry(pill.hidden!.codexId, 'recipe', pill.name, 'epic',
    pill.description, '丹房自由投药并成功出炉', 'alchemyQualityBonus', .015)),
  ...ENCOUNTERS.map((event) => expandEntry(event.codexId, 'event', event.name, 'rare', event.description,
    `锁妖塔第 ${event.minWave} 层起遇见，选择一项行动`, 'dropRateMultiplier', .06)),
  ...JOURNEY_EVENTS.map((event) => expandEntry(event.codexId, 'event', event.name, event.kind === 'auction' ? 'epic' : 'rare',
    event.description, '元婴分身游历，结算游记或竞得拍品', 'spiritPerSec', .03)),
  ...PRACTICE_TRIALS.map((trial) => expandEntry(trial.codexId, 'trial', trial.name, 'mythic',
    trial.rewardText, `挑战轮回 · ${trial.goalText}`, 'spiritPerSec', .02)),
  ...TOWER_CODEX_MILESTONES.map((event) => expandEntry(event.id, 'event', event.name, 'epic', event.description,
    `首次攻破锁妖塔第 ${event.wave} 层`, 'spiritPerSec', .10)),
  ...LAWS.map((law) => expandEntry(lawCodexId(law.id), 'law', law.name, 'mythic', law.effect,
    `合体初期 · ${LAW_SCHOOLS[law.school]} · 星盘以 ${law.cost} 道韵领悟`, 'spiritMax', .025)),
  expandEntry(ASCENSION_CODEX_ID, 'upper', '九霄飞升', 'mythic', '九道仙雷尽过，踏入第一重仙门。',
    '通过九霄飞升仙劫', 'qiPerSec', .14),
  ...ABYSS_CODEX_MILESTONES.map((event) => expandEntry(event.id, 'upper', event.name, 'mythic', event.description,
    `飞升后攻破无尽混沌深渊第 ${event.wave} 层`, 'swordDamage', .08)),
];

export const CODEX_MAP = Object.fromEntries(CODEX_ENTRIES.map((entry) => [entry.id, entry]));

const CURIO_SYNERGIES: CodexSynergyConfig[] = [
  ['tomb_ink', '锋藏于墨', ['codex_curio_sword_rubbing', 'codex_core_sword_core', 'codex_constellation_pojun'], 'swordDamage', 1.14],
  ['red_fire', '南明焚丹', ['codex_curio_red_elixir', 'codex_core_alchemy_core', 'codex_constellation_zhuque'], 'poisonDamageMultiplier', 1.14],
  ['old_vault', '财随星转', ['codex_curio_old_vault_key', 'codex_core_fortune_core', 'codex_constellation_tianji'], 'dropRateMultiplier', 1.18],
  ['shield_keeper', '玄武镇妖', ['codex_curio_ward_plate', 'codex_core_body_core', 'codex_constellation_xuanwu'], 'swordTrueFraction', 1.2],
  ['living_wood', '青龙引木', ['codex_curio_living_root', 'codex_core_dawn_core', 'codex_constellation_qinglong'], 'herbGrowthSpeed', 1.2],
  ['astral_atlas', '群星入图', ['codex_curio_astral_chart', 'codex_core_constellation_core', 'codex_constellation_ziwei'], 'caveLaserDps', 1.2],
  ['silver_moon', '丹心映月', ['codex_curio_moon_leaf', 'codex_core_dual_core', 'codex_constellation_taiyin'], 'spiritPerSec', 1.2],
  ['sealed_abyss', '勾陈镇渊', ['codex_curio_celestial_anchor', 'codex_core_eclipse_core', 'codex_constellation_gouchen'], 'ultimateDamageMultiplier', 1.22],
].map(([id, name, requiredCodexIds, stat, value]) => ({
  id, name, requiredCodexIds, description: '集齐三条仙录后，永久增强对应道法。',
  modifiers: [{ id, source: name, stat, value, bucket: 'more' }],
})) as CodexSynergyConfig[];

export const CODEX_SYNERGIES: CodexSynergyConfig[] = [
  {
    id: 'syn_toxic_mastery',
    name: '羁绊·毒道初成',
    requiredCodexIds: ['codex_herb_vine', 'codex_tech_poison'],
    description: '同时收录【剧毒青藤】和【化毒真经】：丹毒转伤害额外 ×1.6，带丹毒击杀敌人会触发毒爆。',
    modifiers: [{ id: 'syn_tm_m', source: '羁绊·毒道初成', stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.6 }],
    triggers: [
      {
        id: 'trig_syn_poison',
        name: '毒道传染',
        event: 'onKill',
        effectKey: 'poison_explode_spread',
        description: '图鉴羁绊激活：击杀妖兽引爆周围毒煞。',
      },
    ],
  },
  {
    id: 'syn_botanist',
    name: '羁绊·百草圣手',
    requiredCodexIds: ['codex_herb_green', 'codex_herb_ginseng', 'codex_herb_jade_orchid'],
    description: '收录 3 株正统与变异灵草：全洞府灵田生长速度 +60%，所有灵气产出 ×1.3！',
    modifiers: [
      { id: 'syn_bot_g', source: '羁绊·百草圣手', stat: 'herbGrowthSpeed', bucket: 'additive', value: 0.6 },
      { id: 'syn_bot_q', source: '羁绊·百草圣手', stat: 'qiPerSec', bucket: 'more', value: 1.3 },
    ],
  },
  {
    id: 'syn_sword_formation',
    name: '羁绊·剑阵双绝',
    requiredCodexIds: ['codex_relic_bamboo', 'codex_tech_qingyun', 'codex_tech_formation'],
    description: '飞剑暴击伤害 +0.8，且洞府星轨炮伤害独立 ×1.5！',
    modifiers: [
      { id: 'syn_sf_c', source: '羁绊·剑阵双绝', stat: 'critMultiplier', bucket: 'flat', value: 0.8 },
      { id: 'syn_sf_l', source: '羁绊·剑阵双绝', stat: 'caveLaserDps', bucket: 'more', value: 1.5 },
    ],
  },
  {
    id: 'syn_five_venoms', name: '五毒俱全',
    requiredCodexIds: ['codex_herb_vine', 'codex_herb_nether_lotus', 'codex_herb_scorpion', 'codex_herb_black_jade', 'codex_herb_thunder'],
    description: '毒爆从 2 个目标扩张至 4 个，半径 96 → 132。毒爆击杀可继续传染。',
    modifiers: [],
    triggers: [
      { id: 'trig_five_venoms', name: '五毒扩散', event: 'onPoisonExplode', effectKey: 'poison_chain_mastery', description: '提高毒爆半径与目标数。' },
      { id: 'trig_five_venoms_nova', name: '五毒同爆', event: 'onKill', effectKey: 'poison_explode_spread', description: '击杀触发毒爆。' },
    ],
  },
  {
    id: 'syn_sword_heart', name: '剑道通明',
    requiredCodexIds: ['codex_relic_bamboo', 'codex_relic_silk_sword', 'codex_relic_cloud_sword', 'codex_relic_roaring_sword'],
    description: '每五次飞剑暴击，追加一道无视护甲的虚空剑影。',
    modifiers: [],
    triggers: [VOID_SWORD],
  },
  {
    id: 'syn_five_elements', name: '五行圆满',
    requiredCodexIds: ['codex_relic_earth_seal', 'codex_relic_wood_token', 'codex_relic_water_mirror', 'codex_relic_sun_furnace', 'codex_relic_bamboo'],
    description: '洞府每次相生增益从 +60% 提升至 +85%。',
    modifiers: [],
    elementBoost: true,
  },
  {
    id: 'syn_ember_thunder', name: '焰雷同炉',
    requiredCodexIds: ['codex_herb_thunder', 'codex_relic_sun_furnace', 'codex_tech_ember_script'],
    description: '释放老祖神通时降下数道天雷，可接入剑意链。',
    modifiers: [],
    triggers: [THUNDERSTORM],
  },
  {
    id: 'syn_world_encounters', name: '四海奇缘',
    requiredCodexIds: ENCOUNTERS.map((event) => event.codexId),
    description: '斩妖时恢复少量护体气血，适合长线冲塔。',
    modifiers: [],
    triggers: [LIFE_LEECH],
  },
  {
    id: 'syn_night_gardener', name: '岁华灵根',
    requiredCodexIds: ['codex_herb_ancient_lotus', 'codex_herb_star_lingzhi', 'codex_herb_frost'],
    description: '灵田变异率 +8 个百分点，受 45% 的总上限约束。',
    modifiers: [],
    mutationChanceBonus: .08,
  },
  {
    id: 'syn_celestial_array', name: '万象归元',
    requiredCodexIds: ['codex_relic_star_cannon', 'codex_tech_earth_manual', 'codex_event_first_tower'],
    description: '每三束星轨光束化作一次范围真伤星陨。',
    modifiers: [],
    triggers: [CAVE_OVERLOAD],
  },
  {
    id: 'syn_immortal_garden', name: '仙圃长春',
    requiredCodexIds: ['codex_herb_pearl_fern', 'codex_herb_immortal_peach', lawCodexId('emerald_rebirth')],
    description: '灵田生长 +45%，灵草异变率 +12 个百分点。',
    modifiers: [{ id: 'syn_ig_g', source: '仙圃长春', stat: 'herbGrowthSpeed', bucket: 'additive', value: .45 }],
    mutationChanceBonus: .12,
  },
  {
    id: 'syn_primordial_sword', name: '开天一剑',
    minRealm: 5,
    requiredCodexIds: ['codex_relic_taichu_edge', lawCodexId('double_pupil'), 'codex_event_abyss_61'],
    description: '剑伤独立 ×1.25。即使不装开天仙剑，每 5 次暴击依然会补一道真伤剑影。',
    modifiers: [{ id: 'syn_ps_d', source: '开天一剑', stat: 'swordDamage', bucket: 'more', value: 1.25 }],
    triggers: [VOID_SWORD],
  },
  {
    id: 'syn_constellation', name: '星河游仙',
    minRealm: 5,
    requiredCodexIds: ['codex_relic_star_palace', 'codex_herb_cloud_lotus', lawCodexId('astral_echo')],
    description: '星轨伤害独立 ×1.48，五行相生一律提高至 +85%。',
    modifiers: [{ id: 'syn_st_l', source: '星河游仙', stat: 'caveLaserDps', bucket: 'more', value: 1.48 }],
    elementBoost: true,
  },
  {
    id: 'syn_eternal_thunder', name: '九霄不灭',
    minRealm: 5,
    requiredCodexIds: ['codex_relic_heaven_drum', ASCENSION_CODEX_ID, lawCodexId('thunder_reprise')],
    description: '老祖神通伤害独立 ×1.3，释放时降下天雷。',
    modifiers: [{ id: 'syn_et_t', source: '九霄不灭', stat: 'ultimateDamageMultiplier', bucket: 'more', value: 1.3 }],
    triggers: [THUNDERSTORM],
  },
  ...CURIO_SYNERGIES,
];

export function getActiveSynergies(discovered: readonly string[], realmIndex = Infinity) {
  const ids = new Set(discovered);
  return CODEX_SYNERGIES.filter((synergy) =>
    realmIndex >= (synergy.minRealm ?? 0) && synergy.requiredCodexIds.every((id) => ids.has(id)));
}
