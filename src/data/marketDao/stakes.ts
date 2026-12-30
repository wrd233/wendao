export const stakes = [
  { id: 1, name: '白注', rate: 100, text: '标准规则，散市、珍市、鬼王分别给3、4、5两底银。' },
  { id: 2, name: '墨注', rate: 100, text: '散市过关不再给底银，剩余出牌奖励和利息照发。' },
  { id: 3, name: '朱砂注', rate: 115, text: '秘器和法宝都涨价1两，目标分提高到白注的1.15倍。' },
  { id: 4, name: '青玉注', rate: 115, text: '30%商铺秘器易碎，买价减半，生效5市后失效。' },
  { id: 5, name: '鎏金注', rate: 130, text: '每市少弃1次，至少能弃1次。目标分升到白注的1.3倍。' },
  { id: 6, name: '血契注', rate: 130, text: '30%商铺秘器绑死，买下后不能出售、替换或销毁。' },
  { id: 7, name: '幽冥注', rate: 130, text: '25%商铺秘器改为租赁，买价1两，每市结束扣3两。' },
  { id: 8, name: '天道注', rate: 155, text: '第4和第8坊鬼王各带2条暗规，目标分升到白注的1.55倍。' },
] as const
export type Stake = typeof stakes[number]['id']
