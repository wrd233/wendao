export const decks = [
  { id: 'lantern', name: '青灯常匣', hint: '初始可用', text: '标准52张牌，5个秘器位，每市出4次、弃3次。' },
  { id: 'crimson_gold', name: '赤鎏双色匣', hint: '打通白注', text: '只留赤丹和鎏剑，各有两套，更容易凑同花。' },
  { id: 'vault', name: '万宝金匣', hint: '累计2胜或商道1重', text: '6个秘器位，利息上限10两，每市只能出3次。' },
  { id: 'iron', name: '玄铁重匣', hint: '累计4胜或打通墨注', text: '6张玄铁牌，每张留手倍率×1.5。多摸1张，少弃1次。' },
  { id: 'blood', name: '血契鬼匣', hint: '打通朱砂注或过3关特试', text: '每市首张计分牌带红印，多响1次。开局多6两，手牌少1张。' },
  { id: 'furnace', name: '熔炉精匣', hint: '打通青玉注或过6关特试', text: '去掉2到5点的牌，只剩36张，更容易凑四条。' },
  { id: 'mirage', name: '万象幻匣', hint: '打通鎏金注或过10关特试', text: '每过1坊送2件随机法宝，法宝位增至3个，秘器位减至4个。' },
  { id: 'allin', name: '孤注天匣', hint: '打通血契注或过14关特试', text: '每市只能出2次，基础倍率×2.2。每跳1市额外得5两。' },
] as const
export type DeckId = typeof decks[number]['id']

export function openDecks(wins: number, tier: number, cleared: number[], trials: number) {
  return decks.filter((_, i) => [
    true, cleared.includes(1), wins >= 2 || tier >= 1, wins >= 4 || cleared.includes(2),
    cleared.includes(3) || trials >= 3, cleared.includes(4) || trials >= 6,
    cleared.includes(5) || trials >= 10, cleared.includes(6) || trials >= 14,
  ][i]).map(d => d.id)
}
