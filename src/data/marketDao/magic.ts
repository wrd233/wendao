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
  spell('revive', 'charm-4', '本市出过牌后，返1次出牌机会，复制上手底分最高的牌放回牌库。', 4, 0),
  spell('recolor', 'charm-1', '选1到3张牌，把它们改成你指定的同一种花色。', 2, 1, 3, undefined, 'suit'),
  spell('destroy', 'bone', '永久移除选中的2张牌，牌库至少保留12张。', 2, 2, 2, '化骨散'),
  spell('gild', 'ink', '选1张牌，给它镀鎏金或盖上血契红印。', 3, 1, 1, '点金指', 'gold'),
  spell('raise', 'seal', '选中的2张牌各升1点，13点升为太初。', 2, 2, 2, '升阶符'),
  spell('iron', 'charm-6', '把1张牌改成玄铁，留在手里时倍率×1.5。', 3, 1),
  spell('jade', 'charm-5', '给1张牌点翠，这张牌每次计分加8倍率。', 2, 1),
  spell('stone', 'charm-7', '把1张牌改成灵石，过关时留在手里得3两。', 2, 1),
  spell('wild', 'charm-8', '把1张牌改成万象，凑同花时可当任意花色。', 3, 1),
  spell('purple', 'charm-3', '给1张牌盖紫印，弃掉时若有空位就得1件法宝。', 2, 1),
  spell('patina', 'charm-2', '给1张牌加包浆，这张牌计分时加50底分。', 2, 1),
  spell('clone', 'twin', '复制1张牌放回牌库，保留原牌的镀层和印记。', 4, 1),
  spell('lower', 'blade', '选中的2张牌各降1点，太初降为13点。', 2, 2),
  spell('flip', 'mask', '把1张牌的点数改成14减原点数，1变13，2变12。', 2, 1),
  spell('silver', 'cash', '存银翻倍，最多加10两。存银为0时不能用。', 3, 0),
  spell('swap', 'first', '出牌阶段使用，本市额外获得2次弃牌机会。', 2, 0),
]
