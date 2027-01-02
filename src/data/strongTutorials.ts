import { RELIC_MAP } from './relicsAndTechniques';
import type { GameState } from '../types/game';
import type { DisclosureNodeId, MountainBuildingId } from './fiveDomainsContract';
import { isWeaponPick } from '../engine/curatedPickEngine';
import { body23, readLifetime } from '../engine/natalCraft/lifetime/core';
import { enhanceCapFor } from '../engine/natalCraft/growth/training';
import { evaluateGameCave } from '../engine/caveGrid';
import { inspectPocketSeal } from '../engine/pocketCosmosEngine';
import { sectFoundingUnlocked } from '../engine/progressionUnlocks';
import { skyLegacy } from '../engine/prestige/skyBeat';

export function mainWeapon(s: GameState) {
  const book = readLifetime(s);
  return book.items.find(o => o.id === book.slots.weapon && body23(o) && o.form === o.species);
}

export function hasWeaponOffer(s: GameState) {
  return !!s.pendingCuratedPick && isWeaponPick(s.pendingCuratedPick.optionIds);
}

export const pair = ['relic_silk_sword', 'relic_iron_cleaver'] as const;
export const pickedWeapon = (s: GameState) => pair.find(id => s.storyJournal?.seenBeats?.includes('tut_pick:' + id));

export function springSite(s: GameState) {
  const cells = s.caveGrid.flat();
  const field = cells.find(c => c.buildingId === 'herb_plot');
  if (!field) return;
  return cells.find(c => !c.buildingId && Math.abs(c.row - field.row) + Math.abs(c.col - field.col) === 1);
}

export function hasSpringLink(s: GameState) {
  return evaluateGameCave(s).relations.some(r => r.kind === 'generate' &&
    s.caveGrid[r.from.row][r.from.col].buildingId === 'spirit_spring' &&
    s.caveGrid[r.to.row][r.to.col].buildingId === 'herb_plot');
}

export function forgeTarget(s: GameState) {
  const o = mainWeapon(s);
  return o && { kind: 'train-to', objectId: o.id, axis: 'enhance', to: enhanceCapFor(o, s),
    goal: 'own', credits: 'preserve' } as const;
}

// 'free' means the native action has no material cost. No duplicate tickets, loot boxes or seals.
type Starter = 'breath' | 'enhance' | 'ten' | 'offer' | 'spring' | 'forge' | 'raid' | 'pill'
  | 'free' | 'clone' | 'sect' | 'thunder' | 'seal' | 'law';
export type TutorialStep = { tip: string; selector: string };
type Script = {
  id: DisclosureNodeId;
  title: string;
  gift: string;
  starter: Starter;
  building?: MountainBuildingId;
  steps: [TutorialStep, TutorialStep, TutorialStep];
  ready?: (s: GameState) => boolean;
  mastered: (s: GameState) => boolean;
  payoff: string;
};
const step = (tip: string, selector: string) => ({ tip, selector });
const landmark = (id: MountainBuildingId, tip: string) =>
  step(tip, '[data-mountain-building="' + id + '"][data-disclosure-state="unlocked"]');
const forgeReady = (s: GameState) => !!mainWeapon(s) && !s.pendingRelicRoll;
export const breathTaken = (s: GameState) => !!s.mainQuest.meditate;
export const hasStarWeapon = (s: GameState) => readLifetime(s).items.some(o =>
  RELIC_MAP[o.species]?.slot === 'weapon' && o.stars > 1 && body23(o));

/** The order here breaks ties, not gates. A real threshold crossing always comes from disclosureEngine. */
export const STRONG_TUTORIALS = [
  {
    id: 'core_tower_cultivation', title: '一息入道', starter: 'breath', gift: '首战行囊 · 灵石已备',
    steps: [step('点修行，先聚一口气', '[data-domain-tab="cultivation"]'),
      step('轻点丹田，吐纳一回。', '[data-guide="dantian"]'), step('点连闯，飞剑出鞘', '[data-tutorial="challenge"]')],
    mastered: s => s.towerInk.bouts > 0 || s.bestTowerWave > 0, payoff: '飞剑出鞘 · 首战开阵',
  },
  {
    id: 'gear_enhance_main', title: '器阵 · 藏剑阁', starter: 'enhance', gift: '首强灵石已备',
    steps: [step('进器阵，给剑加力', '[data-domain-tab="armory"]'),
      step('点主兵，准备强化', '[data-tutorial="weapon-rack"] .wd-sword-slot-pills > button:first-child, [data-tutorial="weapon-rack"] .gb-slots > button:first-child'),
      step('点强化，看战力变化', '[data-guide="gear-enhance"]')],
    ready: forgeReady, mastered: s => readLifetime(s).items.some(o => RELIC_MAP[o.species]?.slot === 'weapon' &&
      (o.stars > 1 || (o.enhance ?? 0) > 0)), payoff: '锋芒初显',
  },
  {
    id: 'star_call_altar', title: '星宫 · 请星台', starter: 'ten', gift: '首十连 · 请星令已备',
    steps: [step('点星宫，找个帮手', '[data-tutorial="stars"]'),
      step('点请星，看看十连', '[data-star-tab="call"]'),
      step('十连请出护道人', '[data-pool="standard"] [data-star-call="draw-10"]')],
    mastered: s => !!Object.keys(s.starGuardians?.owned ?? {}).length || (s.starGuardians?.pity.totalCalls ?? 0) >= 10,
    payoff: '星河应召 · 护道人现身',
  },
  {
    id: 'gear_form_compare', title: '剑冢 · 两式择一', starter: 'offer', gift: '首通神兵已入匣',
    steps: [step('打开神兵匣，先比较', '[aria-label^="自选珍宝"], [data-tutorial="compare"]'),
      step('选飞剑追击或重刀破甲', '[data-pair="true"] .curated-choose-btn'),
      step('看清差别，换上试试', '[data-curated-equip-now]')],
    ready: s => hasWeaponOffer(s) || !!pickedWeapon(s),
    mastered: s => !hasWeaponOffer(s) && (pickedWeapon(s) ? pickedWeapon(s) === s.equippedBySlot.weapon :
      pair.every(id => s.ownedRelics.includes(id)) || !!s.towerInk.gearPractice),
    payoff: '新兵上阵',
  },
  {
    id: 'cave_formation', title: '筑基 · 五方洞府', building: 'cave', starter: 'spring', gift: '泉田营造灵石已备',
    steps: [landmark('cave', '点洞府，看看灵田'), step('点灵田旁的空格', '[data-tutorial="spring-site"]'),
      step('落下水泉，点亮相生', '[data-tutorial="place-spring"]')],
    ready: s => s.unlockedSystems.includes('cave') && (!!springSite(s) || s.caveGrid.flat().every(c => !c.buildingId)),
    mastered: s => s.caveGrid.flat().filter(c => c.buildingId).length > 2 &&
      hasSpringLink(s), payoff: '水生木 · 泉田相连',
  },
  {
    id: 'gear_forge_star', title: '铸剑台 · 炼魄升星', building: 'forge_terrace', starter: 'forge', gift: '器魄与淬锋灵石已备',
    steps: [landmark('forge_terrace', '进铸剑台，看器魄'), step('淬满主兵，回锋芒页', '[data-tutorial="temper-sword"]'),
      step('消耗器魄，升到二星', '[data-star-breakthrough]')],
    ready: forgeReady, mastered: hasStarWeapon, payoff: '主兵升至 2★ · 强化上限已开',
  },
  {
    id: 'world_boss_1', title: '山河 · 镇世碑', starter: 'raid', gift: '首战讨伐令已备',
    steps: [step('点山河，去会大妖', '[data-domain-tab="world"]'),
      step('点镇世碑', '[data-world-card="world_boss"]'), step('用一令，亲手讨伐', '[data-wb-action="raid"]')],
    mastered: s => Object.values(s.worldBoss?.records ?? {}).some(r => r.totalRaids > 0 || r.everSlain),
    payoff: '镇世碑应战 · 攻破血条夺魂晶',
  },
  {
    id: 'alchemy_furnace', title: '结丹 · 控火丹房', building: 'alchemy', starter: 'pill', gift: '首炉药材与神识已备',
    steps: [landmark('alchemy', '点丹房，亲自开炉'), step('点炉心，接火手炼', '[data-tutorial="light-kiln"]'),
      step('金窗已开，点炉压丹', '[data-kiln-step="press"]')],
    ready: s => s.unlockedSystems.includes('alchemy') && !s.alchemy.batch?.experiment,
    mastered: s => !!s.daoEvidence.manualBrews, payoff: '金窗压炉 · 丹成入囊',
  },
  {
    id: 'rebirth_gate_first', title: '轮回天门 · 四印齐明', building: 'rebirth_gate', starter: 'free', gift: '四印已齐 · 看神器不转生',
    steps: [landmark('rebirth_gate', '进天门，先看传承'), step('打开太古神器殿', '[data-rebirth-view-codex]'),
      step('点一件，看跨世加成', '[data-artifact-item][aria-selected="false"]')],
    mastered: s => !!Object.keys(s.reincarnationArtifacts?.owned ?? {}).length, payoff: '九器现世 · 转生后可择一',
  },
  {
    id: 'nascent_clones', title: '元婴 · 化身崖', building: 'clone_cliff', starter: 'clone', gift: '守炉神识已备',
    steps: [landmark('clone_cliff', '进化身崖，派个帮手'), step('点第一位分身', '[data-clone-seat="0"]'),
      step('让分身替你压炉', '[data-clone-job="furnace"]')],
    mastered: s => s.clones.trips > 0 || s.clones.slots.some(c => c.job !== 'idle' || c.cycles > 0),
    payoff: '分身守炉 · 金窗自动耗神识压丹',
  },
  {
    id: 'sect_founding', title: '化神 · 宗门大殿', building: 'sect_hall', starter: 'sect', gift: '开宗灵石已备',
    steps: [landmark('sect_hall', '进大殿，开山立派'), step('点宗名，可改名', '[data-guide="sect-found"] input'),
      step('定好宗名，开山立宗', '[data-sect-main="found"] button[type="submit"]')],
    ready: s => sectFoundingUnlocked(s), mastered: s => !!s.sect.name, payoff: '山门已立 · 可招首徒',
  },
  {
    id: 'gear_thunder_inscribe', title: '九霄引雷台', building: 'thunder_altar', starter: 'thunder', gift: '首炼灵石与神识已备',
    steps: [landmark('thunder_altar', '登引雷台'), step('点引雷淬宝，看代价', '.sb-refining-actions .ui-action'),
      step('花灵石引雷，准备护宝', '[data-guide="refine-start"] button:first-child')],
    ready: s => !!s.equippedRelics.length, mastered: s => !!s.refiningTrial || !!Object.keys(s.relicInscriptions).length,
    payoff: '天雷已引 · 护宝开阵',
  },
  {
    id: 'pocket_cosmos_seal', title: '炼虚 · 掌中洞天', building: 'cave', starter: 'seal', gift: '保阵封核费用已备',
    steps: [landmark('cave', '进洞府，收起大周天'), step('预览封核后的产量', '[data-guide="pocket-seal"]'),
      step('保留原阵，封成洞天核', '[data-v8-cave="gentle"]')],
    ready: s => !inspectPocketSeal(s).reason, mastered: s => !!s.pocketCores.length, payoff: '洞天核入匣 · 原阵仍在',
  },
  {
    id: 'concord_laws', title: '合体 · 天道星盘', building: 'law_observatory', starter: 'law', gift: '首道法则所需道韵已备',
    steps: [landmark('law_observatory', '点星盘，试改天规'), step('点开法则，看它改什么', '[data-law-open]'),
      step('点领悟，织入第一道', '[data-sheet^="laws:seal:"] .ink-primary[data-guide]')],
    mastered: s => !!s.learnedLaws.length, payoff: '真法入盘 · 天规已改',
  },
  {
    id: 'mahayana_ascension', title: '大乘 · 九霄仙门', building: 'rebirth_gate', starter: 'free', gift: '预览传承 · 暂不渡劫',
    steps: [landmark('rebirth_gate', '再入天门，望上界'), step('叩问仙门，看渡劫条件', '[data-sky-enter]'),
      step('点开传承，看能带走什么', '[data-sheet="prestige:ascension:start"] .sheet-actions .ink-action')],
    ready: s => skyLegacy(s).mayAscend,
    mastered: s => s.ascensionMirrorCleared || !!s.ascensionTrial || s.realmIndex > 10,
    payoff: '仙门已现 · 可预览纪元传承',
  },
] as const satisfies readonly Script[];

export type TutorialId = typeof STRONG_TUTORIALS[number]['id'];
export function scriptFor(id: TutorialId): Script {
  return STRONG_TUTORIALS.find(t => t.id === id)!;
}

export const LIGHT_TUTORIALS = {
  tower_auto_push: step('点聚宝盆看挂机收入', '[data-v12="tower-coffer"]'),
  heart_demon_ignite: step('引煞会加快积煞', '.gt-demon-btn.is-violet'),
  meridian_small_cycle: step('点经脉，找小周天', '[data-cultivation-tab="meridian"]'),
  gear_form_tier2: step('看看兵形的新招式', '[data-gear="seals"]'),
  sword_deck_practice: step('点问剑牌局练拆招', '[data-world-card="sword_deck"]'),
  market_bazaar: step('点货物看价格与用途', '[data-sold="false"] [data-market-slot]'),
  market_night_poker: step('点夜渡鬼市看牌', '[data-market-tab="night"]'),
  cave_td_and_wonders: step('点营造，看看奇观', '[data-cave-tool="build"]'),
  arena_ladder: step('挑一位对手看招式', '[data-arena-id]'),
  school_sects: step('选一家，先看入门条件', '[data-school-id]'),
  combat_counter_spell_and_gu: step('点配置，查看战前克制', '[data-tower="options"]'),
  gear_form_tier3: step('看看三阶兵形', '[data-gear="seals"]'),
  star_constellation_deep: step('打开星盘看星宫', '[data-star-tab="chart"]'),
  world_boss_2: step('点万骨皇，看看新招', '[data-boss-tab="nether_bone_emperor"]'),
  sect_vein_rts: step('开山河图，查看灵脉', '.fd-world-header button:last-child'),
  abyss_endless: step('点连闯，试闯深渊', '[data-tutorial="challenge"]'),
} satisfies Partial<Record<DisclosureNodeId, TutorialStep>>;
