import type { DuelOpponent, SchoolExamRule } from '../engine/combat/duelPatterns';
import type { DuelArenaMechanic } from '../engine/combat/duelArena';
import type { CaveEvalSummary } from '../engine/caveGrid';
import { realmForce } from './heartDemon';
import { PILL_MAP } from './pills';
import { RELIC_MAP, TECHNIQUE_MAP } from './relicsAndTechniques';
import type { AttributeId } from '../types/attributes';
import type { ArchetypeTag, GameState } from '../types/game';

export interface SchoolTrial {
  id: string;
  label: string;
  target: number;
  read: (state: GameState, cave: CaveEvalSummary) => number;
}

interface School {
  name: string;
  archetype: ArchetypeTag;
  minRealm?: number;
  requirements: Partial<Record<AttributeId, number>>;
  caveRequirement?: { formations: number; buildings: number };
  privileges: string;
  seal: string;
  grandmasterMark: string;
  stock: readonly string[];
  trials: readonly SchoolTrial[];
}

const schools = {
  qingyun: {
    name: '青云剑宗', archetype: 'sword', requirements: { swordDao: 165 },
    privileges: '剑类寻宝权重 ×1.45，入塔自带一层剑意，升阶解锁弹反三道青霄剑影。',
    seal: '剑道 ×1.05。',
    grandmasterMark: '青云镇派剑印：飞剑破定效率 +30%，弹反三剑追踪。',
    stock: ['blueprint:jade_temper_pool', 'blueprint:sword_tomb', 'technique:tech_sword_rain_intent', 'curated:sword'],
    trials: [
      { id: 'qingyun_tower', label: '攻破锁妖塔第 10 层', target: 10, read: (state) => state.bestTowerWave },
      { id: 'qingyun_warmth', label: '将一件法宝温养至器灵五阶', target: 625, read: (state) => Math.max(0, ...Object.values(state.relicSpiritExp)) },
      { id: 'qingyun_sword', label: '装配一件至少三星的剑系法宝或功法', target: 3, read: (state) => swordStar(state) },
    ],
  },
  baicao: {
    name: '百草丹谷', archetype: 'poison', requirements: { qiPower: 170, spiritSense: 155 },
    privileges: '试药保留主药，成丹返还神识，灵田变异率 +16%，升阶解锁九转续命丹免死。',
    seal: '灵田变异率 +3 个百分点。',
    grandmasterMark: '百草镇派丹印：每战首次濒死触发九转续命回血 35%，战技回元。',
    stock: ['seed:nether_lotus', 'pill:hidden_reverie_pill', 'pill:star_breakthrough_pill', 'curated:medicine'],
    trials: [
      { id: 'baicao_plots', label: '同时种植三种灵草', target: 3, read: (state) => new Set(state.caveGrid.flatMap((row) => row.flatMap((cell) => cell.farm ? [cell.farm.herbId] : []))).size },
      { id: 'baicao_recipe', label: '参透两张隐藏丹方', target: 2, read: (state) => state.learnedRecipes.length },
      { id: 'baicao_pills', label: '持有三枚非废丹', target: 3, read: (state) => Object.entries(state.pills).reduce((total, [id, count]) => total + (PILL_MAP[id].isWaste ? 0 : count), 0) },
    ],
  },
  xuantian: {
    name: '玄天阵阁', archetype: 'formation', requirements: { qiPower: 180 }, caveRequirement: { formations: 1, buildings: 5 },
    privileges: '洞府建造及升阶灵石 ×0.80，多阵法同开增幅，升阶强化 Q 落阵破定与回怒。',
    seal: '洞府新增一枚先天地眼。',
    grandmasterMark: '玄天镇派阵印：Q 落阵持久强化并破定翻倍，碎阵眼返还怒气。',
    stock: ['blueprint:celestial_observatory', 'blueprint:taiyin_pool', 'blueprint:bagua_furnace', 'curated:formation'],
    trials: [
      { id: 'xuantian_layout', label: '同时激活两种洞府阵法', target: 2, read: (_, cave) => cave.formations.length },
      { id: 'xuantian_level', label: '将一座建筑升至六阶', target: 6, read: (state) => Math.max(0, ...state.caveGrid.flat().map((cell) => cell.level ?? 0)) },
      { id: 'xuantian_cycle', label: '激活五行大周天', target: 1, read: (_, cave) => Number(cave.hasFiveElementCycle) },
    ],
  },
  wanbao: {
    name: '万宝天机楼', archetype: 'universal', requirements: { fortune: 165 },
    privileges: '仙坊 85 折、多锁一格，升阶解锁开场护体宝盾与暴击落宝真伤。',
    seal: '每世开局获得两次额外免费刷新。',
    grandmasterMark: '万宝镇派宝印：开战护体宝盾 +20%，弹反回血并暴击落宝。',
    stock: ['token:large', 'blueprint:celestial_observatory', 'technique:tech_quiet_light', 'curated:fortune'],
    trials: [
      { id: 'wanbao_blueprint', label: '收藏两种洞府图纸', target: 2, read: (state) => Object.values(state.bazaar.blueprints).filter((count) => count > 0).length },
      { id: 'wanbao_draw', label: '本世寻宝十次', target: 10, read: (state) => state.gacha.totalDraws - state.lifeStartTreasureDraws },
      { id: 'wanbao_catalogue', label: '本世新增十条仙录，或完成两桩鉴真与合炼', target: 10, read: (state) => state.discoveredCodex.length - state.lifeStartCodexCount },
    ],
  },
  jiuyou: {
    name: '九幽魔殿', archetype: 'poison', requirements: { karmaBane: 148 },
    privileges: '免除丹毒与心魔惩罚并转化为剑道灵力，升阶解锁煞气吸血与绝境增伤。',
    seal: '丹毒与心魔的转化软上限各 ×1.30。',
    grandmasterMark: '九幽镇派魔印：气血低于四成时伤害 +35%，煞气吸血续战。',
    stock: ['blueprint:bane_banner', 'pill:hidden_venom_pill', 'scroll:tech_toad_codex', 'curated:bane'],
    trials: [
      { id: 'jiuyou_toxin', label: '积至 90 丹毒', target: 90, read: (state) => state.pillToxicity },
      { id: 'jiuyou_demon', label: '积至 35 心魔', target: 35, read: (state) => state.heartDemon },
      { id: 'jiuyou_inscription', label: '持有一件已淬铭法宝', target: 1, read: (state) => Number(Object.keys(state.relicInscriptions).length > 0) },
    ],
  },
  jingang: {
    name: '不动金刚寺', archetype: 'universal', minRealm: 4, requirements: { physique: 370 },
    privileges: '护体气血与减伤增强，升阶解锁完美闪避直削敌人 25% 定力。',
    seal: '根骨 +95。',
    grandmasterMark: '金刚镇派佛印：完美闪避直削 25% 定力，金刚震波破防。',
    stock: ['blueprint:jade_temper_pool', 'blueprint:soul_stele', 'curated:vajra'],
    trials: [
      { id: 'jingang_tower', label: '攻破锁妖塔第 20 层', target: 20, read: (s) => s.bestTowerWave },
      { id: 'jingang_guard', label: '累积十二点渡劫底蕴', target: 12, read: (s) => s.tribulationFoundation },
      { id: 'jingang_elder', label: '通过首席弟子大比', target: 4, read: (s) => s.schoolRank },
    ],
  },
  taixu: {
    name: '太虚雷宫', archetype: 'thunder', minRealm: 4, requirements: { swordDao: 320, spiritSense: 345 },
    privileges: '神通蓄能加快、引雷台六折，升阶解锁 Q 战技必带连锁落雷与弹反天雷。',
    seal: '神识 +95。',
    grandmasterMark: '太虚镇派雷印：Q 战技必附连锁双雷，弹反反击紫霄惊雷。',
    stock: ['blueprint:thunder_pavilion', 'scroll:tech_thunder_gate', 'curated:storm'],
    trials: [
      { id: 'taixu_tower', label: '攻破锁妖塔第 25 层', target: 25, read: (s) => s.bestTowerWave },
      { id: 'taixu_inscribe', label: '持有两件淬铭法宝', target: 2, read: (s) => Object.keys(s.relicInscriptions).length },
      { id: 'taixu_elder', label: '通过首席弟子大比', target: 4, read: (s) => s.schoolRank },
    ],
  },
  xingqiong: {
    name: '星穹古阁', archetype: 'formation', minRealm: 5, requirements: { qiPower: 420, fortune: 340 },
    privileges: '多阵共鸣更盛、闭关多得道韵寻仙令，升阶解锁弹反回怒与神通冻弹。',
    seal: '气运 +95。',
    grandmasterMark: '星穹镇派星印：释放神通冻结弹幕 1.5 秒，弹反闪避大幅回怒。',
    stock: ['blueprint:celestial_observatory', 'token:large', 'curated:astral'],
    trials: [
      { id: 'xingqiong_form', label: '同时开启三种洞府阵法', target: 3, read: (_, cave) => cave.formations.length },
      { id: 'xingqiong_dao', label: '积攒一百点道韵', target: 100, read: (s) => s.daoEssence },
      { id: 'xingqiong_elder', label: '通过首席弟子大比', target: 4, read: (s) => s.schoolRank },
    ],
  },
} satisfies Record<string, School>;

export type SchoolId = keyof typeof schools;
export const SCHOOLS: Record<SchoolId, School> = schools;
export const schoolMinRealm = (school: School) => school.minRealm ?? 2;
export const SCHOOL_LIST = Object.entries(SCHOOLS) as [SchoolId, School][];

function swordStar(state: GameState) {
  return Math.max(0,
    ...state.equippedRelics.filter((id) => RELIC_MAP[id].archetype === 'sword').map((id) => state.relicStars[id] ?? 1),
    ...state.equippedTechniques.filter((id) => TECHNIQUE_MAP[id].archetype === 'sword').map((id) => state.techniqueStars[id] ?? 1));
}

export const SCHOOL_RANK_TITLES = ['外门', '内门', '真传', '首席', '护法长老', '镇派圣子'] as const;
export type SchoolRank = 1 | 2 | 3 | 4 | 5 | 6;
export const MAX_SCHOOL_RANK = 6;
export const schoolRankScale = (rank: SchoolRank | 0) => 1 + .25 * Math.max(0, rank - 1);

export const SCHOOL_EXAM_RULES: Record<SchoolId, {
  rule: SchoolExamRule;
  title: string;
  desc: string;
  arenaMechanic?: DuelArenaMechanic;
}> = {
  qingyun: { rule: 'sword_aura', title: '剑心考校', desc: '考官自带护身剑罡，平砍减伤 60%；须借 E 弹反、极限闪避破绽或破定窗口打穿剑罡（期间受 ×1.55 剑意伤）。' },
  jingang: { rule: 'vajra_bell', title: '不动明王考校', desc: '考官金身定力 ×1.5 并周期启反震金钟；硬莽会受反伤，须靠 Q 战技与弹反迅速削空定力打进倒地爆发。' },
  taixu: { rule: 'thunder_pillar', title: '引雷渡劫考校', desc: '擂台立有引雷石柱并周期降天雷柱，走位将落雷引向石柱可触发高额反噬麻痹。', arenaMechanic: 'lightning_rods' },
  baicao: { rule: 'venom_tide', title: '药毒潮汐考校', desc: '场中周期涌现毒雾与生机灵泉，须踩泉清毒回血或凭高毒修底蕴以毒攻毒。', arenaMechanic: 'venom_pools' },
  jiuyou: { rule: 'venom_tide', title: '魔煞毒潮考校', desc: '九幽毒潮漫卷擂台，须借清毒灵莲破煞或以深厚丹毒煞气反蚀考官。', arenaMechanic: 'venom_pools' },
  xuantian: { rule: 'array_nodes', title: '阵眼星枢考校', desc: '考官受周天护盾庇佑减伤 60%，须先击碎擂台显化的阵眼再转火本体！' },
  xingqiong: { rule: 'array_nodes', title: '周天星枢考校', desc: '星枢不灭则考官减伤 60%，击碎星枢即可破盾并重创考官定力！' },
  wanbao: { rule: 'array_nodes', title: '宝傀阵眼考校', desc: '镇楼宝傀开启周天护盾，先斩碎边角宝傀破除护盾再决胜负！' },
};

export const SCHOOL_RANK_PERKS: Record<SchoolId, ReadonlyArray<{ rank: SchoolRank; label: string }>> = {
  qingyun: [
    { rank: 2, label: '内门：极限闪避追射青云剑影' },
    { rank: 3, label: '真传：E 弹反额外反射 3 道追踪青霄剑影' },
    { rank: 4, label: '首席：剑意破绽窗口伤害再增 25%' },
    { rank: 5, label: '护法：飞剑无视 30% 反伤护盾' },
    { rank: 6, label: '圣子：掌门剑印永久留世，破定 +30%' },
  ],
  baicao: [
    { rank: 2, label: '内门：Q 战技额外回复 8% 护体气血' },
    { rank: 3, label: '真传：受毒伤大幅减免并转化回怒' },
    { rank: 4, label: '首席：弹反成功回复 12% 气血' },
    { rank: 5, label: '护法：每战首次濒死触发「九转续命丹」回血 35% 免死' },
    { rank: 6, label: '圣子：掌门丹印永久留世，九转续命跨世生效' },
  ],
  xuantian: [
    { rank: 2, label: '内门：Q 落阵持续延长 1.5 秒' },
    { rank: 3, label: '真传：击碎敌方召唤物/阵眼返还 25 怒气' },
    { rank: 4, label: '首席：Q 落阵脉冲破定 +50%' },
    { rank: 5, label: '护法：开战自动展开 15% 气血护阵灵盾' },
    { rank: 6, label: '圣子：掌门阵印永久留世，阵法破定翻倍' },
  ],
  wanbao: [
    { rank: 2, label: '内门：弹反与极限闪避回复 8% 气血' },
    { rank: 3, label: '真传：开战自带 18% 护体宝盾' },
    { rank: 4, label: '首席：Q 战技附带落宝真伤追击' },
    { rank: 5, label: '护法：暴击 20% 概率触发天机落宝真伤' },
    { rank: 6, label: '圣子：掌门宝印永久留世，宝盾与落宝常驻' },
  ],
  jiuyou: [
    { rank: 2, label: '内门：飞剑命中附带 2% 煞气吸血' },
    { rank: 3, label: '真传：敌方破防期间每秒受剧毒蚀骨伤' },
    { rank: 4, label: '首席：弹反溅射九幽煞毒并叠满毒层' },
    { rank: 5, label: '护法：气血低于 40% 进入魔煞狂态，伤害 +35%' },
    { rank: 6, label: '圣子：掌门魔印永久留世，绝境增伤常驻' },
  ],
  jingang: [
    { rank: 2, label: '内门：受击减伤 +8% 且近身反震' },
    { rank: 3, label: '真传：Q 金刚镇岳释放瞬间震荡削定 20%' },
    { rank: 4, label: '首席：弹反成功赐予 15% 护体金身盾' },
    { rank: 5, label: '护法：破盾时爆发金刚伏魔震重创定力' },
    { rank: 6, label: '圣子：完美闪避直削敌人 25% 定力（跨世常驻）' },
  ],
  taixu: [
    { rank: 2, label: '内门：弹反成功唤落一道紫霄惊雷' },
    { rank: 3, label: '真传：神通蓄能额外 +20%' },
    { rank: 4, label: '首席：Q 战技必带 2 道连锁落雷追击' },
    { rank: 5, label: '护法：落雷削定效率 +45%' },
    { rank: 6, label: '圣子：掌门雷印永久留世，Q 战技连锁落雷常驻' },
  ],
  xingqiong: [
    { rank: 2, label: '内门：极限闪避额外回复 15 怒气' },
    { rank: 3, label: '真传：弹反成功额外回复 20 怒气' },
    { rank: 4, label: '首席：Q 战技与星束附带 35% 破定' },
    { rank: 5, label: '护法：释放神通冻结敌方弹幕 1.5 秒' },
    { rank: 6, label: '圣子：掌门星印永久留世，神通冻弹跨世常驻' },
  ],
};

type RankGate = readonly [name: string, openingLine: string, awakeningLine: string, patterns: DuelOpponent['patterns']];

const SCHOOL_GATES = {
  qingyun: [
    ['门内执事·宋闻松', '护身剑罡已起，平砍难破，试试弹反与闪避破绽！', '你的剑心够稳，再接我三剑！', ['blink_slash', 'spiral_barrage', 'cross_grid']],
    ['真传大师兄·裴照水', '真传试剑，剑罡更凝三分。', '听水剑阵，起！', ['cross_grid', 'blink_slash', 'golden_reflect']],
    ['执法长老·葛青垣', '万剑辨真锋，破我剑罡方为首席！', '这一剑，我留了三十年。', ['spiral_barrage', 'blink_slash', 'cross_grid', 'orbit_blades']],
    ['镇山长老·谢停云', '护法之位，须以剑意破尽剑罡！', '开剑冢，取我本命剑！', ['blink_slash', 'cross_grid', 'sword_rain', 'spiral_barrage']],
    ['青云掌门法相', '能见本座法相，足证剑道已成。接青云太初一剑！', '人剑合一，青霄裂天！', ['orbit_blades', 'sword_rain', 'blink_slash', 'cross_grid']],
  ],
  baicao: [
    ['门内执事·柳青艾', '毒潮涌起，记得借清毒灵泉护身！', '认得药，还得躲得过毒。', ['hazard_zones', 'spiral_barrage', 'blink_slash']],
    ['真传大师兄·许丹岑', '炉火毒烟皆是考校，留心脚下灵泉。', '这炉改用猛火！', ['hazard_zones', 'toxic_tide', 'cross_grid']],
    ['执法长老·姜紫苓', '三片毒圃，唯生机灵泉可破。', '我再添几株见血藤！', ['toxic_tide', 'hazard_zones', 'spiral_barrage', 'golden_reflect']],
    ['镇山长老·白苍术', '能于万毒潮汐中游刃有余，方可护炉。', '百草同燃，毒火走八方！', ['hazard_zones', 'toxic_tide', 'cross_grid', 'blink_slash']],
    ['百草谷主法相', '丹毒生灭一念间，接本座万药归元局！', '枯荣逆转，百毒朝宗！', ['toxic_tide', 'hazard_zones', 'vortex_pull', 'spiral_barrage']],
  ],
  xuantian: [
    ['门内执事·程守方', '阵眼未碎，护盾难破！先斩边角阵眼！', '换阵眼，看你跟不跟得上。', ['turret_summon', 'cross_grid', 'spiral_barrage']],
    ['真传大师兄·祝九宫', '九宫阵眼护我周身，先破阵脚！', '阵眼易位，再来！', ['turret_summon', 'cross_grid', 'hazard_zones']],
    ['执法长老·周移斗', '打碎阵眼之前，休想伤我本体分毫。', '四象阵眼，再起！', ['turret_summon', 'golden_reflect', 'cross_grid', 'blink_slash']],
    ['镇山长老·梁定枢', '护法须能在乱阵之中先斩阵眼。', '周天阵枢齐动！', ['turret_summon', 'cross_grid', 'spiral_barrage', 'hazard_zones']],
    ['玄天阁主法相', '周天星阵起！破尽阵眼，方见本座真身。', '万阵归一，天地为盘！', ['turret_summon', 'safe_eye', 'star_beams', 'cross_grid']],
  ],
  wanbao: [
    ['门内执事·钱袖珠', '宝傀护盾已开，先拆宝傀再分高下！', '再起宝傀压阵！', ['turret_summon', 'golden_reflect', 'spiral_barrage']],
    ['真传掌柜·穆青筹', '按楼规考校：先破我两架镇楼宝傀。', '宝傀齐鸣，接招！', ['turret_summon', 'golden_reflect', 'cross_grid']],
    ['执法长老·阮藏锋', '阵眼宝傀不破，休想撼动护楼金盾。', '镇楼秘宝，开封！', ['turret_summon', 'golden_reflect', 'hazard_zones', 'blink_slash']],
    ['镇山长老·金停秤', '替万宝楼护货，须先碎尽护阵宝傀！', '满匣法宝，一并出鞘！', ['turret_summon', 'golden_reflect', 'spiral_barrage', 'cross_grid']],
    ['万宝楼主法相', '天机算尽，宝傀成阵。破之即授镇楼圣印！', '乾坤万宝，镇压八荒！', ['turret_summon', 'golden_reflect', 'safe_eye', 'star_beams']],
  ],
  jiuyou: [
    ['门内执事·屠夜舟', '九幽毒潮已起，清泉或煞气皆可破局！', '还站着？把剩的煞气也接住！', ['hazard_zones', 'toxic_tide', 'spiral_barrage']],
    ['真传大师兄·虞骨灯', '魔潮漫台，且看你如何以煞破煞。', '灭灯之后，毒潮再涨！', ['toxic_tide', 'hazard_zones', 'golden_reflect']],
    ['执法长老·宁沉鸦', '毒潮之下步步杀机，莫失清莲。', '九幽真身，现！', ['blink_slash', 'toxic_tide', 'hazard_zones', 'cross_grid']],
    ['镇山长老·殷无烛', '过了此阵，九幽殿门由你亲守。', '殿中积煞，尽听号令！', ['toxic_tide', 'golden_reflect', 'cross_grid', 'blink_slash']],
    ['九幽魔主法相', '以煞证道，非死即生！接本座九幽冥潮！', '万魔俯首，冥河倒悬！', ['toxic_tide', 'vortex_pull', 'mirror_clones', 'hazard_zones']],
  ],
  jingang: [
    ['引路僧·石山', '叩门先试金身：莫硬莽反震，以 Q 战技与弹反破定！', '来试第二重金钟！', ['golden_reflect', 'quake_slam', 'blink_slash']],
    ['门内执事·明岩', '金身定力如岳，破定方能伤我！', '金刚法身起！', ['golden_reflect', 'quake_slam', 'cross_grid']],
    ['真传首座·明渡', '此钟护过三百卷经，先碎我定力！', '一响未尽，再闻一响！', ['golden_reflect', 'expanding_rings', 'quake_slam']],
    ['执法长老·慧岳', '山摇而我不动，唯有破防可撼！', '护塔诸相，起！', ['golden_reflect', 'cross_grid', 'quake_slam', 'expanding_rings']],
    ['镇山长老·无垢', '试问何处可破不动金身！', '金刚伏魔！', ['golden_reflect', 'quake_slam', 'blink_slash', 'hazard_zones']],
    ['金刚古佛法相', '万劫不磨不动身，破此定力即证金刚圣子！', '大日明王，镇岳降魔！', ['golden_reflect', 'quake_slam', 'expanding_rings', 'safe_eye']],
  ],
  taixu: [
    ['迎雷使·顾云', '叩门引雷：将天雷柱引向石柱反噬麻痹！', '两声雷间可有生路？', ['thunder_pillars', 'cross_grid', 'spiral_barrage']],
    ['门内执事·周霆', '雷从脚下起，善用引雷石柱！', '紫电过境！', ['thunder_pillars', 'hazard_zones', 'cross_grid']],
    ['真传师兄·闻霄', '认得雷纹引雷反震，方可入真传！', '雷阵再落！', ['thunder_pillars', 'cross_grid', 'blink_slash']],
    ['执法长老·闻惊蛰', '以剑牵雷，引柱破我防线！', '雷过还要听剑！', ['thunder_pillars', 'blink_slash', 'cross_grid', 'golden_reflect']],
    ['镇山长老·萧裂云', '太虚一雷动九霄，接住连环雷柱！', '第九劫至！', ['thunder_pillars', 'cross_grid', 'hazard_zones', 'spiral_barrage']],
    ['太虚雷尊法相', '九霄神雷听吾号令！借雷反噬方证圣子！', '紫霄天劫，万雷归宗！', ['thunder_pillars', 'star_beams', 'cross_grid', 'safe_eye']],
  ],
  xingqiong: [
    ['司星童·秋分', '叩门先破星枢！星枢存则护盾不绝。', '再添星枢回环！', ['turret_summon', 'spiral_barrage', 'cross_grid']],
    ['门内执事·曲微', '隐灯星枢处有破绽，速斩星枢！', '星色倒转！', ['turret_summon', 'hazard_zones', 'spiral_barrage']],
    ['真传史官·简青曜', '北斗星枢护体，先碎星枢再近身！', '斗柄西指！', ['turret_summon', 'cross_grid', 'star_beams']],
    ['执法长老·江摇光', '斗转星移，破尽星枢方见生门。', '星落随我行剑！', ['turret_summon', 'star_beams', 'blink_slash', 'golden_reflect']],
    ['镇山长老·崔太微', '既入星穹，先碎诸天星枢！', '诸天星落！', ['turret_summon', 'star_beams', 'cross_grid', 'hazard_zones']],
    ['星穹阁主法相', '周天星斗皆吾护盾，破阵证道！', '帝星降世，诸天垂象！', ['turret_summon', 'star_beams', 'safe_eye', 'spiral_barrage']],
  ],
} satisfies Record<SchoolId, readonly RankGate[]>;

const SCHOOL_RANGES = { qingyun: 145, baicao: 270, xuantian: 285, wanbao: 220, jiuyou: 180, jingang: 130, taixu: 190, xingqiong: 275 };

export interface SchoolRankRequirement {
  minRealm: number;
  trialIndex: number | null;
}

export function schoolRankRequirement(schoolId: SchoolId, nextRank: SchoolRank): SchoolRankRequirement {
  const minBase = schoolMinRealm(SCHOOLS[schoolId]);
  if (nextRank === 1) return { minRealm: minBase, trialIndex: null };
  if (nextRank === 2) return { minRealm: Math.max(minBase, 2), trialIndex: null };
  if (nextRank === 3) return { minRealm: Math.max(minBase, 4), trialIndex: 0 };
  if (nextRank === 4) return { minRealm: Math.max(minBase, 5), trialIndex: 1 };
  if (nextRank === 5) return { minRealm: Math.max(minBase, 6), trialIndex: 2 };
  return { minRealm: Math.max(minBase, 7), trialIndex: 2 };
}

export interface SchoolRankDuel extends DuelOpponent {
  nextRank: SchoolRank;
  talentPoints: number;
  tokens: number;
  requirement: SchoolRankRequirement;
  examRule: (typeof SCHOOL_EXAM_RULES)[SchoolId];
  isGrandmaster: boolean;
}

const RANK_REWARDS: Record<SchoolRank, { talentPoints: number; tokens: number; speed: number }> = {
  1: { talentPoints: 1, tokens: 2, speed: 105 },
  2: { talentPoints: 1, tokens: 2, speed: 102 },
  3: { talentPoints: 2, tokens: 4, speed: 114 },
  4: { talentPoints: 3, tokens: 6, speed: 126 },
  5: { talentPoints: 4, tokens: 9, speed: 138 },
  6: { talentPoints: 6, tokens: 15, speed: 148 },
};

function rankDuels(school: SchoolId): SchoolRankDuel[] {
  const examRule = SCHOOL_EXAM_RULES[school];
  const hidden = !!SCHOOLS[school].minRealm;
  return SCHOOL_GATES[school].map(([name, openingLine, awakeningLine, patterns], index) => {
    const nextRank = (index + (hidden ? 1 : 2)) as SchoolRank;
    const req = schoolRankRequirement(school, nextRank);
    const benchRealm = req.minRealm;
    const reward = RANK_REWARDS[nextRank];
    const isGrandmaster = nextRank === 6;
    const force = realmForce(benchRealm);
    const maxHp = Math.round(2850 * force ** .42 * (isGrandmaster ? 1.65 : 1) * (1 + (nextRank - 1) * .12));
    const damage = Math.round(14.5 * force ** .13 * (isGrandmaster ? 1.24 : 1) * (1 + (nextRank - 1) * .08));
    return {
      id: `${school}:rank:${nextRank}`,
      name, openingLine, awakeningLine, patterns,
      maxHp, damage, speed: reward.speed,
      preferredRange: SCHOOL_RANGES[school],
      nextRank,
      talentPoints: reward.talentPoints,
      tokens: reward.tokens,
      requirement: req,
      examRule,
      isGrandmaster,
      forceAwakening: isGrandmaster,
      ...(isGrandmaster && { grandmasterSeal: true as const }),
      schoolRule: examRule.rule,
      arenaMechanic: examRule.arenaMechanic,
      arenaTheme: school === 'qingyun' ? 'sword' : school === 'taixu' ? 'thunder'
        : school === 'baicao' || school === 'jiuyou' ? 'venom' : school === 'jingang' ? 'stone' : 'five_elements',
    };
  });
}

export const SCHOOL_RANK_DUELS: Record<SchoolId, readonly SchoolRankDuel[]> = {
  qingyun: rankDuels('qingyun'),
  baicao: rankDuels('baicao'),
  xuantian: rankDuels('xuantian'),
  wanbao: rankDuels('wanbao'),
  jiuyou: rankDuels('jiuyou'),
  jingang: rankDuels('jingang'),
  taixu: rankDuels('taixu'),
  xingqiong: rankDuels('xingqiong'),
};
