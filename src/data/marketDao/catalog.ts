import type { Era, Finish, Good, Kind, Pattern, Relic, School } from '../../engine/marketDao/types.ts'

/** Two pieces per provenance and kind. The price is genuine, undecorated:
 * washing a fake recovers that particular object's worth. */
function tray(kind: Kind, prefix: string, wares: [string, Era, Finish, number][]): Good[] {
  return wares.map(([name, era, finish, value], i) => ({ id: prefix + '-' + (i + 1), kind, name, era, finish, value }))
}

export const goods: Good[] = [
  ...tray('玉器', 'jade', [
    ['并蒂璧', '前朝', '素坯', 60], ['双鱼佩', '前朝', '素坯', 72],
    ['鸣凤玦', '上古', '包浆古韵', 68], ['吞月琮', '上古', '血契异珍', 56],
    ['枕云笏', '宗门', '裂纹赝品', 84], ['停雪簪', '宗门', '点翠贴金', 46],
    ['望舒环', '蛮荒', '素坯', 78], ['辟邪琥', '蛮荒', '裂纹赝品', 80],
  ]),
  ...tray('青铜', 'bronze', [
    ['照胆镜', '前朝', '包浆古韵', 58], ['醉侯爵', '前朝', '裂纹赝品', 84],
    ['夔纹鼎', '上古', '素坯', 80], ['雷泽钟', '上古', '素坯', 74],
    ['问心磬', '宗门', '血契异珍', 48], ['归鹤炉', '宗门', '包浆古韵', 56],
    ['螭首钩', '蛮荒', '点翠贴金', 52], ['虎牙钺', '蛮荒', '素坯', 64],
  ]),
  ...tray('古瓷', 'porcelain', [
    ['雨青盏', '前朝', '点翠贴金', 50], ['卧鹿尊', '前朝', '素坯', 82],
    ['冰裂壶', '上古', '裂纹赝品', 76], ['玄鸟罐', '上古', '包浆古韵', 62],
    ['栖霞瓶', '宗门', '素坯', 68], ['莲心洗', '宗门', '包浆古韵', 52],
    ['烛龙瓮', '蛮荒', '血契异珍', 54], ['鹿蜀枕', '蛮荒', '裂纹赝品', 78],
  ]),
  ...tray('丹符', 'charm', [
    ['赦魂诏', '前朝', '血契异珍', 54], ['龙虎敕', '前朝', '包浆古韵', 64],
    ['封海符', '上古', '裂纹赝品', 82], ['还阳丹', '上古', '素坯', 72],
    ['请雨帖', '宗门', '素坯', 64], ['护山箓', '宗门', '点翠贴金', 44],
    ['避瘴散', '蛮荒', '素坯', 76], ['招风幡', '蛮荒', '包浆古韵', 54],
  ]),
  ...tray('异宝', 'odd', [
    ['鲛人泪', '前朝', '裂纹赝品', 80], ['不夜珠', '前朝', '素坯', 84],
    ['息壤种', '上古', '点翠贴金', 48], ['帝江羽', '上古', '素坯', 76],
    ['白猿毫', '宗门', '包浆古韵', 60], ['藏星骰', '宗门', '裂纹赝品', 74],
    ['照骨萤', '蛮荒', '血契异珍', 58], ['龙涎香', '蛮荒', '素坯', 66],
  ]),
]

/** Initial [货底, 眼力], before market slips and the individual antiques. */
export const baseValues: Record<Pattern, [number, number]> = {
  孤品单鉴: [0, 1],
  成双成对: [20, 2],
  两两相映: [40, 3],
  同窑三绝: [60, 4],
  三才清供: [45, 4],
  四象同朝: [80, 5],
  五德镇堂: [100, 6],
  浑水摸鱼: [100, 5],
}
export const patterns = Object.keys(baseValues) as Pattern[]
export const schools: School[] = ['玉瓷清供', '浑水摸鱼', '聚宝生息', '孤品独绝', '连环复判', '血契豪赌']
export const starter: [string, string] = ['bell', 'ink']

function tool(school: School, id: string, name: string, text: string, rarity: Relic['rarity'] = 1, legendary = false): Relic {
  // Saving silver and concentrating on one object pay off late. Keep these
  // accessible at the first stall; immediate fake/contract spikes cost extra.
  const discounted = ['bank', 'abacus', 'vault', 'cash', 'lamp', 'pearl', 'stamp', 'solitary'].includes(id)
  const premium = ['oath', 'pact', 'scar', 'blade', 'bone', 'black', 'mask', 'crowd'].includes(id)
  const ask = rarity === 1 ? 3 : rarity === 2 ? 5 : 7
  const price = discounted ? Math.max(2, ask - 2) : ask + Number(premium)
  return { school, id, name, text, price, rarity, ...(legendary ? { legendary } : {}) }
}

export const relics: Relic[] = [
  tool('连环复判', 'bell', '定音钟', '眼力翻倍。'),
  tool('连环复判', 'ink', '点睛笔', '眼力加四。'),

  tool('玉瓷清供', 'dew', '凝露盘', '每件玉器或古瓷，眼力加三。'),
  tool('玉瓷清供', 'bowl', '素心钵', '每件玉器或古瓷，货底添八十。'),
  tool('玉瓷清供', 'pure', '无尘拂', '架上只摆玉瓷，满两件，眼力乘二点五。', 3),
  tool('玉瓷清供', 'glaze', '雨过青', '每件古瓷，都让眼力乘一点四。', 2),
  tool('玉瓷清供', 'bridge', '鹊桥扣', '玉器与古瓷同架，眼力翻倍。', 2),

  tool('浑水摸鱼', 'mirror', '照妖镜', '每件赝品，眼力加七。'),
  tool('浑水摸鱼', 'black', '黑灯', '有赝品，眼力乘二点五。辨伪诛心也不再折价。', 3),
  tool('浑水摸鱼', 'seal', '翻案印', '每件赝品，货底添一百六十。'),
  tool('浑水摸鱼', 'crowd', '鱼目珠', '赝品满两件，眼力乘三。', 2),
  tool('浑水摸鱼', 'mask', '换面皮', '真货与赝品混搭，眼力翻倍。', 2),

  tool('聚宝生息', 'bank', '聚宝盆', '每留三两，眼力加一，最多加十二。'),
  tool('聚宝生息', 'abacus', '银算盘', '每留一两，货底添八，最多添二百四十。'),
  tool('聚宝生息', 'vault', '守财貔', '留足十二两，眼力翻倍。', 2),
  tool('聚宝生息', 'debt', '破釜钱', '手头只剩四两或更少，眼力乘二点二。', 2),
  tool('聚宝生息', 'cash', '钱生钱', '每留八两，眼力乘一点二，最多连乘四次。', 3),

  tool('孤品独绝', 'lamp', '独照台', '只摆一件，货底添三百。'),
  tool('孤品独绝', 'pearl', '夜明珠', '只摆一件，眼力加十六。'),
  tool('孤品独绝', 'solitary', '孤山砚', '只摆一件，眼力乘三。', 2),
  tool('孤品独绝', 'stamp', '金错刀', '只摆一件且已贴金，眼力乘四。', 3),
  tool('孤品独绝', 'trim', '减字炉', '这一夜熔去过两件杂货，眼力翻倍。', 2),

  tool('连环复判', 'first', '回头雁', '让首席再响一次，不接复判。'),
  tool('连环复判', 'last', '归潮螺', '让末席再响一次，不接复判。'),
  tool('连环复判', 'left', '并蒂铃', '让紧邻左席再响一次，不接复判。', 2),
  tool('连环复判', 'twin', '双生鉴', '让头两席各再响一次，不接复判。', 3),
  tool('连环复判', 'ring', '五韵环', '每坐一席秘器，眼力加二。', 2),

  tool('血契豪赌', 'oath', '朱砂契', '这一夜每开过一只暗匣，眼力加四。'),
  tool('血契豪赌', 'scar', '煞骨签', '煞印缠身时，眼力乘三。', 3),
  tool('血契豪赌', 'blade', '歃血刃', '摆出血契异珍，眼力翻倍。', 2),
  tool('血契豪赌', 'bone', '白骨筹', '每件血契异珍，货底添一百三十。'),
  tool('血契豪赌', 'pact', '两生书', '这一夜开过两只暗匣，眼力翻倍。', 2),

  tool('玉瓷清供', 'scroll', '万象图', '每摆一种器类，眼力加三。', 3, true),
  tool('聚宝生息', 'host', '青眼杯', '每坐一席秘器，货底添四十。', 3, true),
  tool('浑水摸鱼', 'lantern', '辨真灯', '有贴金或包浆的货，眼力乘二点五。', 3, true),
  tool('血契豪赌', 'tide', '潮生符', '三种脉络齐聚，眼力乘三。', 3, true),
]
