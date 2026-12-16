import type { Intent } from '../../engine/swordDeck/types';

// Only the mentor's two intentions are scripted. No overrides to the card pool.
export const MENTOR_INTENTS = [
  { kind: 'attack', name: '劈斩', damage: 10, block: 0, description: '收剑后我才出招。先叠够护盾，这一剑便伤不了你。' },
  { kind: 'charge', name: '蓄力重斩', damage: 18, block: 0, description: '趁我蓄力，打空我的定力，重斩就落不下来。' },
] as const satisfies readonly Intent[];

export const FIRST_DUEL = [
  { id: 'guard', hint: '看右上，点「横舟」挡我这一剑。', selectedHint: '横舟已淬炼，能挡 12 伤。再点出招。' },
  { id: 'strike', hint: '花 1 剑气，用「探溪」试试我的定力。', selectedHint: '再点「探溪」，我的定力就只剩 8。' },
  { id: 'end', hint: '护盾够了，点「收剑」，轮我出招。', selectedHint: '' },
  { id: 'sunder', hint: '毫发无伤！趁我蓄力，点「叩石」。', selectedHint: '再点「叩石」，打空定力就能打断我。' },
  { id: 'finish', hint: '蓄力断了！趁我破防，用「隔溪一剑」。', selectedHint: '好时机，再点「隔溪一剑」定胜负！' },
] as const;
