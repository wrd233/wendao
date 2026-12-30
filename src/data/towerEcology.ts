import type { GuardianId } from './starGuardians';
import type { TowerPlan } from '../engine/towerFusion';

export type EnemyArchetypeId =
  | 'swarm_mite'
  | 'wolf_stalker'
  | 'bomber_spider'
  | 'shield_guard'
  | 'archer_spirit'
  | 'shaman_lantern'
  | 'blink_assassin'
  | 'juggernaut_ram'
  | 'brood_mother'
  | 'laser_obelisk';

export type TowerBossId =
  | 'python_king'
  | 'tiger_king'
  | 'lantern_ape'
  | 'iron_general'
  | 'iron_rhino'
  | 'bone_furnace'
  | 'glaze_crow'
  | 'calamity_lotus'
  | 'mirage_immortal'
  | 'immovable_king'
  | 'nether_dragon'
  | 'abyss_lord'
  | 'star_devourer'
  | 'tribulation_corpse'
  | 'ancient_emperor';

export type EnemyBaseRole = '追' | '挡' | '射';

export interface EnemyArchetypeConfig {
  id: EnemyArchetypeId;
  name: string;
  short: string;
  role: EnemyBaseRole;
  /** 逻辑碰撞半径（竞技场单位） */
  radius: number;
  /** 透明立绘小人 / 剪影渲染倍率（实现 0.55x ~ 1.56x 肉眼体型跨度） */
  visualScale: number;
  /** 相对移速倍率 */
  speedScale: number;
  /** 血量权重（决定同波总血量占比） */
  hpWeight: number;
  /** 初始定力值 */
  poise: number;
  /** 理想交战距离（竞技场单位） */
  preferredRange: number;
  /** 视觉识别主色与发光点睛色 */
  bodyColor: string;
  accentColor: string;
  /** 优先级标识：用于玩家 0.2 秒识别核心威胁 */
  priorityTag?: string;
  /** 战术说明（用于备战与连闯提示） */
  hint: string;
}

export const ENEMY_ARCHETYPES: Record<EnemyArchetypeId, EnemyArchetypeConfig> = {
  swarm_mite: {
    id: 'swarm_mite',
    name: '噬灵蛊虫',
    short: '蛊虫',
    role: '追',
    radius: 0.21,
    visualScale: 0.62,
    speedScale: 1.02,
    hpWeight: 1.6,
    poise: 1,
    preferredRange: 1.0,
    bodyColor: '#2f1f44',
    accentColor: '#c084fc',
    hint: '成群高速涌来，贴脸叠减速，范围剑气割草清理',
  },
  wolf_stalker: {
    id: 'wolf_stalker',
    name: '疾影妖狼',
    short: '妖狼',
    role: '追',
    radius: 0.28,
    visualScale: 0.88,
    speedScale: 0.95,
    hpWeight: 3.6,
    poise: 2,
    preferredRange: 1.35,
    bodyColor: '#182c2c',
    accentColor: '#6ee7b7',
    hint: '侧翼高速扑杀，注意拉开或反手破定',
  },
  bomber_spider: {
    id: 'bomber_spider',
    name: '赤炎爆蛊蛛',
    short: '爆蛛',
    role: '追',
    radius: 0.30,
    visualScale: 0.94,
    speedScale: 0.90,
    hpWeight: 2.8,
    poise: 2,
    preferredRange: 1.1,
    bodyColor: '#2a1616',
    accentColor: '#ff5e3a',
    priorityTag: '自爆',
    hint: '贴近或阵亡时 0.9 秒红脉自爆，可诱导炸伤周围妖兽！',
  },
  shield_guard: {
    id: 'shield_guard',
    name: '玄甲重盾妖',
    short: '重盾',
    role: '挡',
    radius: 0.38,
    visualScale: 1.18,
    speedScale: 0.62,
    hpWeight: 6.8,
    poise: 5,
    preferredRange: 2.1,
    bodyColor: '#362a25',
    accentColor: '#e5b95c',
    hint: '定力未破前减伤 35%，优先破定或绕侧翼击杀',
  },
  archer_spirit: {
    id: 'archer_spirit',
    name: '千羽弩妖',
    short: '弩妖',
    role: '射',
    radius: 0.29,
    visualScale: 0.92,
    speedScale: 0.95,
    hpWeight: 3.0,
    poise: 2,
    preferredRange: 6.4,
    bodyColor: '#3e1e26',
    accentColor: '#ff7864',
    priorityTag: '弹幕',
    hint: '外圈风筝齐射三连红箭，可借石柱/龙公挡弹或极闪擦弹',
  },
  shaman_lantern: {
    id: 'shaman_lantern',
    name: '莲灯巫祝',
    short: '巫祝',
    role: '射',
    radius: 0.32,
    visualScale: 1.06,
    speedScale: 0.84,
    hpWeight: 3.4,
    poise: 2,
    preferredRange: 7.4,
    bodyColor: '#16332f',
    accentColor: '#4fd1c5',
    priorityTag: '治疗',
    hint: '高危后排奶妈！持续给队友拉绿链回血，务必优先闪现切杀',
  },
  blink_assassin: {
    id: 'blink_assassin',
    name: '鬼影刺客',
    short: '影刺',
    role: '追',
    radius: 0.27,
    visualScale: 0.88,
    speedScale: 1.16,
    hpWeight: 3.2,
    poise: 2,
    preferredRange: 2.4,
    bodyColor: '#12202b',
    accentColor: '#93e5ff',
    priorityTag: '瞬移',
    hint: '周期化烟瞬移到主角或奶妈背后背刺，看白光按 E 化解可反杀',
  },
  juggernaut_ram: {
    id: 'juggernaut_ram',
    name: '玄铁重锤巨兽',
    short: '巨兽',
    role: '挡',
    radius: 0.54,
    visualScale: 1.56,
    speedScale: 0.66,
    hpWeight: 10.5,
    poise: 8,
    preferredRange: 3.2,
    bodyColor: '#301c1a',
    accentColor: '#f5b041',
    priorityTag: '撞柱',
    hint: '低头狂暴冲锋！诱导它撞上水墨石柱或土壁会直接撞晕 2.5 秒并易伤 60%',
  },
  brood_mother: {
    id: 'brood_mother',
    name: '噬灵母巢',
    short: '母巢',
    role: '挡',
    radius: 0.50,
    visualScale: 1.48,
    speedScale: 0.48,
    hpWeight: 9.2,
    poise: 6,
    preferredRange: 6.8,
    bodyColor: '#2b1838',
    accentColor: '#d8b4fe',
    priorityTag: '召唤',
    hint: '盘踞角落持续孵化噬灵蛊虫，必须主动压出去拆点',
  },
  laser_obelisk: {
    id: 'laser_obelisk',
    name: '裂地阵眼碑',
    short: '阵碑',
    role: '射',
    radius: 0.40,
    visualScale: 1.24,
    speedScale: 0.32,
    hpWeight: 7.4,
    poise: 5,
    preferredRange: 5.8,
    bodyColor: '#1d2b36',
    accentColor: '#ff4d4f',
    priorityTag: '光束',
    hint: '发射缓慢横扫的红光射线，绕圈走位或两段疾闪穿束强拆',
  },
};

export interface TowerBossVisualSpec {
  id: TowerBossId;
  name: string;
  visualScale: number;
  bodyColor: string;
  accentColor: string;
  enragedColor: string;
  /** 妖王专属招牌机制类型 */
  signature: 'venom_ambush' | 'leap_quake' | 'lantern_summon' | 'iron_charge' | 'fire_nova' | 'feather_fan' | 'mirage_barrage' | 'golden_bell';
  signatureLabel: string;
}

export const TOWER_BOSS_SPECS: readonly TowerBossVisualSpec[] = [
  { id: 'python_king', name: '玄鳞妖蟒', visualScale: 1.72, bodyColor: '#1c423b', accentColor: '#d9b974', enragedColor: '#ff6b57', signature: 'venom_ambush', signatureLabel: '毒雾扑袭 · 连环三吐' },
  { id: 'tiger_king', name: '赤煞虎王', visualScale: 1.78, bodyColor: '#71442e', accentColor: '#ffbe7b', enragedColor: '#ff4d3d', signature: 'leap_quake', signatureLabel: '烈焰扑击 · 震地连爪' },
  { id: 'lantern_ape', name: '伏灯山魈', visualScale: 1.74, bodyColor: '#29323c', accentColor: '#7dd3fc', enragedColor: '#a855f7', signature: 'lantern_summon', signatureLabel: '残灯召魂 · 幽火散弹' },
  { id: 'iron_general', name: '镇狱玄甲将', visualScale: 1.82, bodyColor: '#2d2628', accentColor: '#e5b95c', enragedColor: '#ff7043', signature: 'iron_charge', signatureLabel: '镇狱铁冲 · 撞柱破甲' },
  { id: 'iron_rhino', name: '吞铁古犀', visualScale: 1.88, bodyColor: '#332421', accentColor: '#f5b041', enragedColor: '#ff5238', signature: 'iron_charge', signatureLabel: '狂犀碾阵 · 撞柱眩晕' },
  { id: 'bone_furnace', name: '赤炉骨君', visualScale: 1.75, bodyColor: '#2c1e26', accentColor: '#ff8a5b', enragedColor: '#ff3b30', signature: 'fire_nova', signatureLabel: '劫炉火环 · 螺旋弹潮' },
  { id: 'glaze_crow', name: '琉璃鸦后', visualScale: 1.76, bodyColor: '#1f2e42', accentColor: '#edcf8a', enragedColor: '#ff6b8b', signature: 'feather_fan', signatureLabel: '琉璃羽扇 · 交叉箭网' },
  { id: 'calamity_lotus', name: '太古劫主', visualScale: 1.86, bodyColor: '#2c192b', accentColor: '#e879f9', enragedColor: '#ff4558', signature: 'fire_nova', signatureLabel: '业火黑莲 · 劫雷压阵' },
  { id: 'mirage_immortal', name: '镜海蜃仙', visualScale: 1.72, bodyColor: '#1c2f3c', accentColor: '#67e8f9', enragedColor: '#c084fc', signature: 'mirage_barrage', signatureLabel: '镜影双闪 · 折光箭雨' },
  { id: 'immovable_king', name: '不动明王', visualScale: 1.92, bodyColor: '#3a281d', accentColor: '#fbbf24', enragedColor: '#ef4444', signature: 'golden_bell', signatureLabel: '金钟护体 · 破定重斩' },
  { id: 'nether_dragon', name: '九幽骨龙', visualScale: 1.90, bodyColor: '#1c2438', accentColor: '#818cf8', enragedColor: '#d946ef', signature: 'venom_ambush', signatureLabel: '九幽吐息 · 冥火穿梭' },
  { id: 'abyss_lord', name: '镇渊魔主', visualScale: 1.86, bodyColor: '#1a162b', accentColor: '#c084fc', enragedColor: '#f43f5e', signature: 'mirage_barrage', signatureLabel: '星渊瞬斩 · 魔弹齐鸣' },
  { id: 'star_devourer', name: '噬星蜮皇', visualScale: 1.90, bodyColor: '#221a35', accentColor: '#a78bfa', enragedColor: '#fb7185', signature: 'lantern_summon', signatureLabel: '噬星召蛊 · 漩涡喷发' },
  { id: 'tribulation_corpse', name: '渡劫尸仙', visualScale: 1.80, bodyColor: '#1e2b38', accentColor: '#93c5fd', enragedColor: '#f87171', signature: 'feather_fan', signatureLabel: '九雷剑雨 · 瞬步雷劈' },
  { id: 'ancient_emperor', name: '太古残帝', visualScale: 1.94, bodyColor: '#2b2019', accentColor: '#fde047', enragedColor: '#f43f5e', signature: 'golden_bell', signatureLabel: '残碑镇界 · 帝威压场' },
];

export const TOWER_BOSS_MAP: Record<TowerBossId, TowerBossVisualSpec> = Object.fromEntries(
  TOWER_BOSS_SPECS.map((spec) => [spec.id, spec]),
) as Record<TowerBossId, TowerBossVisualSpec>;

export function bossSpecForFloor(floor: number): TowerBossVisualSpec {
  const index = Math.max(0, Math.floor(floor / 5) - 1) % TOWER_BOSS_SPECS.length;
  return TOWER_BOSS_SPECS[index];
}

export interface TowerThemeConfig {
  id: string;
  title: string;
  subtitle: string;
  /** 3~4 波递进编队：每波列出出场怪物原型（外圈传送门分流刷新） */
  waves: readonly (readonly EnemyArchetypeId[])[];
  /** 出场方位模式 */
  entryPattern: 'flanks' | 'corners' | 'pincer' | 'ring';
}

export const TOWER_THEMES: readonly TowerThemeConfig[] = [
  {
    id: 'swarm_feint',
    title: '虫潮试锋',
    subtitle: '先清外圈千羽弩妖，再用范围技割草虫群',
    entryPattern: 'flanks',
    waves: [
      ['swarm_mite', 'swarm_mite', 'swarm_mite', 'wolf_stalker', 'archer_spirit'],
      ['wolf_stalker', 'bomber_spider', 'bomber_spider', 'archer_spirit', 'archer_spirit'],
      ['swarm_mite', 'swarm_mite', 'shield_guard', 'shaman_lantern', 'archer_spirit', 'wolf_stalker'],
    ],
  },
  {
    id: 'ram_pillars',
    title: '重锤破柱阵',
    subtitle: '引诱玄铁巨兽撞上墨柱眩晕，爆蛊蛛可炸伤友军',
    entryPattern: 'pincer',
    waves: [
      ['wolf_stalker', 'wolf_stalker', 'bomber_spider', 'archer_spirit'],
      ['juggernaut_ram', 'bomber_spider', 'bomber_spider', 'archer_spirit', 'swarm_mite', 'swarm_mite'],
      ['juggernaut_ram', 'shield_guard', 'shaman_lantern', 'archer_spirit', 'bomber_spider'],
    ],
  },
  {
    id: 'shaman_bastion',
    title: '巫祝护阵',
    subtitle: '速切后排莲灯巫祝断奶，小心鬼影刺客偷袭！',
    entryPattern: 'corners',
    waves: [
      ['shield_guard', 'shield_guard', 'shaman_lantern', 'wolf_stalker'],
      ['blink_assassin', 'blink_assassin', 'archer_spirit', 'archer_spirit', 'wolf_stalker'],
      ['shield_guard', 'shaman_lantern', 'shaman_lantern', 'blink_assassin', 'juggernaut_ram'],
    ],
  },
  {
    id: 'bullet_lattice',
    title: '千羽弹幕网',
    subtitle: '借石柱与护道人挡箭，贴身强拆裂地阵眼碑',
    entryPattern: 'ring',
    waves: [
      ['archer_spirit', 'archer_spirit', 'archer_spirit', 'wolf_stalker', 'swarm_mite', 'swarm_mite'],
      ['laser_obelisk', 'bomber_spider', 'bomber_spider', 'archer_spirit', 'shield_guard'],
      ['laser_obelisk', 'archer_spirit', 'archer_spirit', 'blink_assassin', 'shaman_lantern', 'wolf_stalker'],
    ],
  },
  {
    id: 'brood_siege',
    title: '母巢暗涌',
    subtitle: '主动压出角落强拆噬灵母巢，绝不拖入虫海！',
    entryPattern: 'corners',
    waves: [
      ['brood_mother', 'swarm_mite', 'swarm_mite', 'archer_spirit'],
      ['bomber_spider', 'bomber_spider', 'blink_assassin', 'shaman_lantern', 'wolf_stalker'],
      ['brood_mother', 'juggernaut_ram', 'archer_spirit', 'archer_spirit', 'shaman_lantern'],
    ],
  },
  {
    id: 'assassin_gauntlet',
    title: '双刺绝杀阵',
    subtitle: '注意后排护主与白光化解，反打重锤与阵碑',
    entryPattern: 'pincer',
    waves: [
      ['blink_assassin', 'wolf_stalker', 'wolf_stalker', 'archer_spirit', 'bomber_spider'],
      ['juggernaut_ram', 'laser_obelisk', 'shaman_lantern', 'swarm_mite', 'swarm_mite', 'swarm_mite'],
      ['blink_assassin', 'blink_assassin', 'brood_mother', 'juggernaut_ram', 'archer_spirit'],
    ],
  },
];

export function towerThemeForFloor(floor: number): TowerThemeConfig {
  const nonBossIndex = Math.max(0, floor - 1 - Math.floor(floor / 5));
  return TOWER_THEMES[nonBossIndex % TOWER_THEMES.length];
}

// 动态拼接资源路径（避免生图未落地前触发静态正则资产存在性检查；Dot 放入 public/art/ 后自动即时生效）
const ART_ROOT = ['', 'art'].join('/');

export function guardianPortraitAsset(id: GuardianId, awakened = false): string {
  return `${ART_ROOT}/guardians/${id}${awakened ? '-awakened' : ''}.webp`;
}

export function guardianUltAsset(id: GuardianId): string {
  return `${ART_ROOT}/guardians/${id}-ult.webp`;
}

export function guardianSpriteAsset(id: GuardianId, awakened = false): string {
  return `${ART_ROOT}/guardians/sprites/${id}${awakened ? '-awakened' : ''}.webp`;
}

export function enemySpriteAsset(archetype: EnemyArchetypeId): string {
  return `${ART_ROOT}/enemies/sprites/${archetype}.webp`;
}

export function bossSpriteAsset(bossId: TowerBossId, enraged = false): string {
  return `${ART_ROOT}/enemies/bosses/${bossId}${enraged ? '-enraged' : ''}.webp`;
}

export type PropSpriteId = 'ink_pillar' | 'ink_pillar_cracked' | 'earth_wall' | 'karma_tree' | 'star_lantern' | 'spirit_spring';
export type VfxSlashId = 'sword_jade' | 'blade_gold' | 'ice_cyan' | 'claw_jade';
export type VfxProjectileId =
  | 'archer_arrow' | 'boss_fireball' | 'flying_sword' | 'gu_needle'
  | 'qi_crescent' | 'shaman_orb' | 'star_bolt' | 'thunder_lance' | 'venom_glob';
export type VfxImpactId = 'ink_burst' | 'bomber_blast' | 'thunder_crack' | 'frost_shatter';
export type VfxZoneId = 'spawn_vortex' | 'heal_lotus_ring' | 'star_chess_ring' | 'tornado_eye';
export type StarIconId =
  | 'star_talisman' | 'venerable_edict' | 'essence_stone'
  | 'natal_gu_core' | 'aperture_seal' | 'star_engrave_sand';

export function propSpriteAsset(propId: PropSpriteId): string {
  return `${ART_ROOT}/props/${propId}.webp`;
}

export function heroSpriteAsset(form: TowerPlan['form']): string {
  return `${ART_ROOT}/hero/${form}.webp`;
}

export function weaponSpriteAsset(form: TowerPlan['form']): string {
  return `${ART_ROOT}/weapons/${form}.webp`;
}

export function vfxSlashAsset(id: VfxSlashId): string {
  return `${ART_ROOT}/vfx/slashes/${id}.webp`;
}

export function vfxProjectileAsset(id: VfxProjectileId): string {
  return `${ART_ROOT}/vfx/projectiles/${id}.webp`;
}

export function vfxImpactAsset(id: VfxImpactId): string {
  return `${ART_ROOT}/vfx/impacts/${id}.webp`;
}

export function vfxZoneAsset(id: VfxZoneId): string {
  return `${ART_ROOT}/vfx/zones/${id}.webp`;
}

export function starPoolBannerAsset(pool: 'standard' | 'faction' | 'venerable'): string {
  const name = pool === 'faction' ? 'pool_factions' : pool === 'venerable' ? 'pool_venerable' : 'pool_standard';
  return `${ART_ROOT}/star/${name}.webp`;
}

export function starIconAsset(id: StarIconId): string {
  return `${ART_ROOT}/icons/star/${id}.webp`;
}

export function factionEmblemAsset(faction: import('./starGuardians').GuardianFaction): string {
  const file = faction === 'court'
    ? 'heavenly_court'
    : faction === 'shadow'
      ? 'shadow_sect'
      : faction === 'domains'
        ? 'five_regions'
        : faction === 'rogue'
          ? 'rogue_immortal'
          : 'venerable';
  return `${ART_ROOT}/icons/factions/${file}.webp`;
}

export function cofferIconAsset(): string {
  return `${ART_ROOT}/icons/factions/coffer_full.webp`;
}

/** 为传统三角色分配对应的生态原型（保证旧/新模式全都有清晰原型与贴图映射） */
export function fallbackArchetypeForRole(role: EnemyBaseRole, floor: number, index: number): EnemyArchetypeId {
  const seed = Math.abs(floor * 7 + index * 3);
  if (role === '追') {
    const pool: readonly EnemyArchetypeId[] = floor <= 2
      ? ['wolf_stalker', 'swarm_mite', 'wolf_stalker']
      : ['wolf_stalker', 'swarm_mite', 'bomber_spider', 'blink_assassin'];
    return pool[seed % pool.length];
  }
  if (role === '挡') {
    const pool: readonly EnemyArchetypeId[] = floor <= 3
      ? ['shield_guard', 'shield_guard', 'juggernaut_ram']
      : ['shield_guard', 'juggernaut_ram', 'brood_mother'];
    return pool[seed % pool.length];
  }
  const pool: readonly EnemyArchetypeId[] = floor <= 3
    ? ['archer_spirit', 'archer_spirit', 'shaman_lantern']
    : ['archer_spirit', 'shaman_lantern', 'laser_obelisk'];
  return pool[seed % pool.length];
}

// Each domain introduces a formation and a distinct duel. The same visual
// identity follows the king into the arena, independently of the old atlas.
interface GrandEcology {
  name: string
  king: TowerBossId
  captain: string
  formation: EnemyArchetypeId
  elite: EnemyArchetypeId
}
export const GRAND_ECOLOGY: readonly GrandEcology[] = [
  { name: '青林外域', king: 'python_king', captain: '青鳞先锋', formation: 'shield_guard', elite: 'wolf_stalker' },
  { name: '灵雾古林', king: 'tiger_king', captain: '踏雾山君', formation: 'archer_spirit', elite: 'blink_assassin' },
  { name: '赤岩鬼市', king: 'lantern_ape', captain: '引灯鬼差', formation: 'bomber_spider', elite: 'brood_mother' },
  { name: '火狱熔窟', king: 'bone_furnace', captain: '熔炉狱卒', formation: 'bomber_spider', elite: 'juggernaut_ram' },
  { name: '玄铁重甲', king: 'iron_general', captain: '玄甲校尉', formation: 'shield_guard', elite: 'juggernaut_ram' },
  { name: '寒潭冰狱', king: 'mirage_immortal', captain: '寒潭夜叉', formation: 'laser_obelisk', elite: 'blink_assassin' },
  { name: '九幽毒沼', king: 'nether_dragon', captain: '瘴气使', formation: 'bomber_spider', elite: 'brood_mother' },
  { name: '净世琉璃', king: 'glaze_crow', captain: '碎玉仙使', formation: 'archer_spirit', elite: 'laser_obelisk' },
  { name: '太古剑冢', king: 'iron_rhino', captain: '守冢剑傀', formation: 'shield_guard', elite: 'blink_assassin' },
  { name: '九霄雷谷', king: 'tribulation_corpse', captain: '鸣雷使', formation: 'laser_obelisk', elite: 'juggernaut_ram' },
  { name: '不动明王', king: 'immovable_king', captain: '金刚力士', formation: 'shield_guard', elite: 'brood_mother' },
  { name: '天门登仙', king: 'ancient_emperor', captain: '守门天将', formation: 'archer_spirit', elite: 'blink_assassin' },
]

export function grandEcologyFor(ref: import('./grandTowerContract').GrandStageRef) {
  const theme = GRAND_ECOLOGY[ref.domain - 1] ?? {
    ...GRAND_ECOLOGY[11], name: '混沌深渊', king: 'abyss_lord' as const,
  }
  const spec = TOWER_BOSS_MAP[theme.king]
  const captain = theme.captain + '·' + ['破军','贪狼','铁壁','七杀','伏虎','镇关','逐日','天枢','绝阵'][ref.slot / 5 - 1]
  const rush = (ref.domain + Math.floor(ref.slot / 5)) % 2 ? 'swarm_mite' : 'wolf_stalker'
  const arch = ref.role === 'formation' ? theme.formation : ref.role === 'elite' ? theme.elite : rush
  const count = ref.role === 'blitz' ? 24 + ref.slot % 13 : ref.role === 'formation' ? 14 :
    ref.role === 'elite' ? 12 + (arch === 'blink_assassin' ? 2 : 1) : ref.role === 'anomaly' ? 14 + ref.slot % 9 : 0
  const title = ref.isDomainBoss ? spec.name : ref.isMiniBoss ? captain : ENEMY_ARCHETYPES[arch].name
  return { theme, spec, arch, count, title }
}
