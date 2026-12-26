const groups = [
  ['stock', '扩柜', '商铺每次额外摆1件秘器', '商铺每次额外摆2件秘器'],
  ['refresh', '熟客', '商铺刷新费减少1两', '商铺刷新费减少2两'],
  ['interest', '钱庄', '每市利息上限翻倍', '每市利息上限变成4倍'],
  ['hammer', '加锤', '每市多出1次牌', '每市多出2次牌'],
  ['swap', '换手', '每市多弃1次牌', '每市多弃2次牌'],
  ['hand', '袖袋', '手牌上限增加1张', '手牌上限增加2张'],
  ['spell', '法匣', '增加1个法宝位', '增加2个法宝位'],
  ['craft', '巧匠', '改牌工艺半价，向上取整', '改牌工艺只收原价的四分之一，向上取整'],
  ['rare', '寻珍', '每个货格有25%机会优先摆3阶秘器', '每个货格有50%机会优先摆3阶秘器'],
  ['skip', '过路', '每次跳市额外获得3两', '每次跳市额外获得6两'],
  ['ward', '破规', '遇到暗规时目标分降低20%', '每市去掉首条暗规，剩余暗规让目标分降低20%'],
  ['seat', '虚空', '增加1个秘器位', '增加2个秘器位'],
] as const
export type VoucherId = typeof groups[number][0]
export const vouchers = groups.flatMap(([id, name, first, second]) =>
  ([1, 2] as const).map(tier => ({ id, tier, price: 10, name: name + (tier === 1 ? '·一阶' : '·二阶'),
    text: '买下后本局持续生效，' + (tier === 1 ? first : second) + '。' })))
export type Voucher = typeof vouchers[number]
