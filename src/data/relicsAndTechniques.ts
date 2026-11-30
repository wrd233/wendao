import type { RelicConfig, TechniqueConfig } from '../types/game';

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
      '【五行灵脉炮台流核心】把洞府每秒灵气产出的 35% 直接引流进秘境，化作自动锁敌的星轨真伤光束！种田即核武！',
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
];

export const RELICS: RelicConfig[] = [
  {
    id: 'relic_wooden_sword',
    name: '青竹本命剑',
    rarity: 'rare',
    archetype: 'sword',
    codexId: 'codex_relic_bamboo',
    description: '初始本命飞剑，置于庚金剑池温养可不断成长，每级灵性增加基础剑伤。',
    modifiers: [
      { id: 'r_bm_dmg', source: '青竹本命剑', stat: 'swordDamage', bucket: 'flat', value: 12 },
      { id: 'r_bm_crit', source: '青竹本命剑', stat: 'critChance', bucket: 'flat', value: 0.08 },
    ],
  },
  {
    id: 'relic_venom_gourd',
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
];

export const TECHNIQUE_MAP = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t]));
export const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));
