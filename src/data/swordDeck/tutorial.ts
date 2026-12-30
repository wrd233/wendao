import type { Intent } from '../../engine/swordDeck/types';

// Only the mentor's two intentions are scripted. No overrides to the card pool.
export const MENTOR_INTENTS = [
  { kind: 'attack', name: '劈斩', damage: 10, block: 0, description: '收剑后我才出招。先叠够护盾，这一剑便伤不了你。' },
  { kind: 'charge', name: '蓄力重斩', damage: 18, block: 0, description: '趁我蓄力，打空我的定力，重斩就落不下来。' },
] as const satisfies readonly Intent[];

export const FIRST_DUEL = [
  { id: 'guard', hint: '我这一剑要打 10 点，点「横舟」看看能挡多少。', selectedHint: '护盾能挡 12 点，再点「横舟」出招。' },
  { id: 'strike', hint: '花 1 剑气，用「探溪」试试我的定力。', selectedHint: '再点「探溪」，我的定力就只剩 8。' },
  { id: 'end', hint: '护盾够了，点「收剑」，轮我出招。', selectedHint: '' },
  { id: 'sunder', hint: '我正蓄力要打 18 点，点「叩石」看看能否打断。', selectedHint: '再点「叩石」，削掉 8 点定力，截住重斩。' },
  { id: 'finish', hint: '蓄力断了！趁我破防，用「隔溪一剑」。', selectedHint: '好时机，再点「隔溪一剑」定胜负！' },
] as const;

// Four first glances at the real, unplayed hand. Never duplicate a card value here.
export const READ_TABLE = [
  { id: 'enemy', title: '一 · 看来势', hint: '看右上来势，打空黄条「定力」就能打断蓄力，破防后追击更痛。' },
  { id: 'player', title: '二 · 护住自己', hint: '左边看气血，护盾先替你挡伤，挡剩的通常会在下一合清空。' },
  { id: 'energy', title: '三 · 算剑气', hint: '左下青珠是这一合能用的剑气，每张牌左上角写着出招要花多少。' },
  { id: 'piles', title: '四 · 认牌库', hint: '用过的牌进弃牌，牌库抽空就洗回来，实战中点开便能看。' },
] as const;
