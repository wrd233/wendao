import type { SystemId } from '../types/game';
import { CONCORD_REALM_INDEX, VOID_REALM_INDEX } from './realms';

type QuestReward = { kind: 'stones' | 'dew' | 'grass' | 'spirit'; amount: number };

interface QuestStep {
  id: string;
  title: string;
  system: SystemId;
  reward: QuestReward;
}

export const QUEST_VOLUMES = [
  { name: '卷一 · 初入仙途', realm: 0, steps: [
    { id: 'meditate', title: '吐纳一口天地灵气', system: 'meridian', reward: { kind: 'stones', amount: 8 } },
    { id: 'first_meridian', title: '冲开第一处穴位', system: 'meridian', reward: { kind: 'stones', amount: 10 } },
    { id: 'tower_two', title: '闯过锁妖塔第 2 层', system: 'combat', reward: { kind: 'stones', amount: 16 } },
    { id: 'small_cycle', title: '冲开百会，贯通小周天', system: 'meridian', reward: { kind: 'dew', amount: 1 } },
    { id: 'foundation', title: '渡雷劫，踏入筑基', system: 'meridian', reward: { kind: 'stones', amount: 25 } },
  ] },
  { name: '卷二 · 洞府道基', realm: 2, steps: [
    { id: 'first_generation', title: '摆出一对五行相生建筑', system: 'cave', reward: { kind: 'stones', amount: 20 } },
    { id: 'plant_herb', title: '亲手播下一株灵草', system: 'cave', reward: { kind: 'grass', amount: 3 } },
    { id: 'inspect_sword', title: '检视一件本命法宝', system: 'gear', reward: { kind: 'stones', amount: 30 } },
    { id: 'tower_ten', title: '闯过锁妖塔第 10 层', system: 'combat', reward: { kind: 'stones', amount: 40 } },
    { id: 'imprint_ten', title: '拓印第 10 层战绩', system: 'combat', reward: { kind: 'dew', amount: 1 } },
    { id: 'golden_core', title: '渡雷劫，凝结金丹', system: 'meridian', reward: { kind: 'grass', amount: 4 } },
  ] },
  { name: '卷三 · 丹道流派', realm: 4, steps: [
    { id: 'first_pill', title: '炼成第一炉丹药', system: 'alchemy', reward: { kind: 'grass', amount: 2 } },
    { id: 'hidden_recipe', title: '试药得一张隐藏丹方', system: 'alchemy', reward: { kind: 'stones', amount: 90 } },
    { id: 'new_technique', title: '运转一门新功法', system: 'gear', reward: { kind: 'stones', amount: 75 } },
    { id: 'tower_twenty', title: '闯过玄铁重甲域第 20 层', system: 'combat', reward: { kind: 'dew', amount: 1 } },
    { id: 'nascent_soul', title: '碎丹成婴', system: 'meridian', reward: { kind: 'stones', amount: 150 } },
  ] },
  { name: '卷四 · 元婴轮回', realm: 5, steps: [
    { id: 'dispatch_clone', title: '给第一具分身派个差事', system: 'clones', reward: { kind: 'stones', amount: 100 } },
    { id: 'journey_letter', title: '处理一封游历或拍卖信札', system: 'clones', reward: { kind: 'dew', amount: 1 } },
    { id: 'deity_or_rebirth', title: '踏入化神，或兵解重修', system: 'meridian', reward: { kind: 'stones', amount: 180 } },
  ] },
  { name: '卷五 · 宗门问道', realm: 6, steps: [
    { id: 'found_sect', title: '为山门立一个名号', system: 'sect', reward: { kind: 'stones', amount: 260 } },
    { id: 'recruit_disciple', title: '招纳第一位弟子', system: 'sect', reward: { kind: 'stones', amount: 220 } },
    { id: 'first_vein', title: '夺下首条灵脉', system: 'sect', reward: { kind: 'dew', amount: 1 } },
    { id: 'first_inscription', title: '淬出第一道天劫铭文', system: 'refining', reward: { kind: 'spirit', amount: 120 } },
    { id: 'void_refiner', title: '问鼎炼虚', system: 'meridian', reward: { kind: 'dew', amount: 2 } },
  ] },
  { name: '卷六 · 洞天法则', realm: VOID_REALM_INDEX, steps: [
    { id: 'seal_pocket', title: '封装第一枚掌中洞天核', system: 'cave', reward: { kind: 'stones', amount: 2400 } },
    { id: 'place_pocket', title: '在新阵盘嵌入洞天核', system: 'cave', reward: { kind: 'stones', amount: 1600 } },
    { id: 'concord_realm', title: '渡九雷，踏入合体', system: 'meridian', reward: { kind: 'dew', amount: 2 } },
    { id: 'weave_law', title: '织入第一道天道法则', system: 'laws', reward: { kind: 'dew', amount: 2 } },
    { id: 'nest_pocket', title: '将旧核炼成二代洞天', system: 'cave', reward: { kind: 'stones', amount: 4500 } },
  ] },
  { name: '卷七 · 飞升无尽', realm: CONCORD_REALM_INDEX, steps: [
    { id: 'mahayana_realm', title: '渡九雷，证得大乘圆满', system: 'meridian', reward: { kind: 'dew', amount: 3 } },
    { id: 'ascend_immortal', title: '渡过九霄仙劫，飞升上界', system: 'prestige', reward: { kind: 'dew', amount: 3 } },
    { id: 'immortal_talent', title: '将一道仙源天赋铭入纪元', system: 'prestige', reward: { kind: 'stones', amount: 6000 } },
    { id: 'abyss_first', title: '破开无尽深渊第 61 层', system: 'combat', reward: { kind: 'dew', amount: 4 } },
    { id: 'abyss_imprint', title: '将深渊战绩拓入闭关玉简', system: 'combat', reward: { kind: 'stones', amount: 16_000 } },
  ] },
] as const satisfies readonly { name: string; realm: number; steps: readonly QuestStep[] }[];

export const MAIN_QUEST = QUEST_VOLUMES.flatMap(({ name, realm, steps }) =>
  steps.map((step) => ({ ...step, volume: name, realm })));

export type MainQuestId = (typeof MAIN_QUEST)[number]['id'];
export type MainQuestStep = (typeof MAIN_QUEST)[number];
export type MainQuestProgress = Partial<Record<MainQuestId, 'complete' | 'claimed' | 'archived'>>;

export function questRewardLabel({ kind, amount }: QuestReward) {
  switch (kind) {
    case 'stones': return `灵石 ×${amount}`;
    case 'dew': return `凝露 ×${amount}`;
    case 'grass': return `青灵草 ×${amount}`;
    case 'spirit': return `神识 +${amount}`;
  }
}
