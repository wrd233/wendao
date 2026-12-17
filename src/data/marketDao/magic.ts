import type { Spell } from '../../engine/marketDao/pokerTypes.ts'
import { treasureName } from './legacyTreasures.ts'

function spell(
  id: string, art: string, text: string, price: number, min: number,
  max = min, name = treasureName(art), choice?: Spell['choice'],
): Spell {
  return { id, name, art, text, price, min, max, ...(choice ? { choice } : {}) }
}

// Targets and choices are shared between the casting tray and the rules.
// Seals and finishes occupy different layers: applying one preserves the other.
export const spells: Spell[] = [
  spell('revive', 'charm-4', '本更落过槌后，返一槌。把上槌货底最贵的牌复刻一张放回牌库。', 4, 0),
  spell('recolor', 'charm-1', '选一至三张，改成同一种花色。', 2, 1, 3, undefined, 'suit'),
  spell('destroy', 'bone', '焚毁两张牌，永久移出牌库。牌库至少留十二张。', 2, 2, 2, '化骨散'),
  spell('gild', 'ink', '选一张，镀上鎏金或盖血契红印。', 3, 1, 1, '点金指', 'gold'),
  spell('raise', 'seal', '两张牌各升一点，十三升为太初。', 2, 2, 2, '升阶符'),
  spell('iron', 'charm-6', '一张牌铸成玄铁，留在手里眼力×1.5。', 3, 1),
  spell('jade', 'charm-5', '一张牌点翠，计分时眼力添八。', 2, 1),
  spell('stone', 'charm-7', '一张牌化作灵石，留在手里过关得三两。', 2, 1),
  spell('wild', 'charm-8', '一张牌化为万象，可作任意花色。', 3, 1),
  spell('purple', 'charm-3', '一张牌盖青灯紫印，弃掉时若有空席便得一件法宝。', 2, 1),
  spell('patina', 'charm-2', '一张牌生包浆，计分时货底添五十。', 2, 1),
  spell('clone', 'twin', '复刻一张牌放回牌库，连同镀层与印记。', 4, 1),
  spell('lower', 'blade', '两张牌各降一点，太初降为十三。', 2, 2),
  spell('flip', 'mask', '以七为界，倒转一张牌的点数。一换十三，二换十二。', 2, 1),
  spell('silver', 'cash', '鬼市银翻倍，至多添十两。身无分文时不可用。', 3, 0),
  spell('swap', 'first', '本更额外换货两次，须在落槌过关前使用。', 2, 0),
]
