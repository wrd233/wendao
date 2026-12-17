// The old inventory is still the authoritative atlas key and provenance.
// This is presentation history only: neither old valuations nor grades are
// allowed to bleed into the price, scoring or construction of the new deck.
import { goods, relics } from './catalog.ts'

const treasures = new Map([...goods, ...relics].map(item => [item.id, item]))

export function treasureName(art: string): string {
  const found = treasures.get(art)
  if (!found) throw new Error('旧图录中没有此物：' + art)
  return found.name
}

// A short inscription for inspection, not another rule the player has to learn.
const inscriptions: Record<string, string> = {
  'jade-1': '一璧两半，合起来才暖。',
  'jade-2': '双鱼相衔，拆卖不游。',
  'jade-3': '第一声凤鸣，惊起两山。',
  'jade-4': '月缺一口，年年吞圆。',
  'jade-5': '笏上四道，皆是云痕。',
  'jade-6': '雪落发间，过夏不消。',
  'jade-7': '环中一月，照遍同枝。',
  'jade-8': '虎向两岸，各留双爪。',
  'bronze-1': '背有旧铭「照胆镜」。',
  'bronze-2': '爵底酒浅，越换越深。',
  'bronze-3': '千金一鼎，只煮小鱼。',
  'bronze-4': '每补一处，添一声雷。',
  'bronze-5': '问过两回，才肯作答。',
  'bronze-6': '香灰里有初生鹤迹。',
  'bronze-7': '钩住煞气，也钩住财。',
  'bronze-8': '十三道痕，最深见金。',
  'porcelain-1': '盏底积雨，滴滴成银。',
  'porcelain-2': '腹中越空，鹿鸣越远。',
  'porcelain-3': '两色窑火，一道冰纹。',
  'porcelain-4': '封口三年，罐中仍啼。',
  'porcelain-5': '瓶口朝西，晚霞不尽。',
  'porcelain-6': '莲开五瓣，一色天青。',
  'porcelain-7': '三客到齐，龙才睁眼。',
  'porcelain-8': '枕上双影，从未分离。',
  'charm-1': '一纸过江，三魂易色。',
  'charm-2': '新墨一滴，旧色百年。',
  'charm-3': '符沉江底，岸上灯明。',
  'charm-4': '船已离岸，槌声又来。',
  'charm-5': '一场好雨，洗出翠色。',
  'charm-6': '山藏掌心，重逾玄铁。',
  'charm-7': '雾中剩下三粒银砂。',
  'charm-8': '幡随风转，不认一色。',
  'odd-1': '泪中四海，各有潮色。',
  'odd-2': '掌心未空，珠光不灭。',
  'odd-3': '埋一寸灰，生一寸土。',
  'odd-4': '风过空阶，不留足印。',
  'odd-5': '毫尖一点，朱砂未干。',
  'odd-6': '星宿之间，暗藏一步。',
  'odd-7': '骨灯愈瘦，萤火愈明。',
  'odd-8': '三缕同香，方见真龙。',
  bank: '盆中有潮，银落生息。',
  black: '灭灯之后，谁都发光。',
  ring: '盘无刻度，四角自明。',
  last: '听遍江潮，仍是头声。',
  scroll: '画中四季，同来一夜。',
  host: '满座之后，才添末杯。',
  lantern: '灯下新金，照得分明。',
  tide: '末槌落时，潮头最高。',
  bone: '一撮白灰，双影俱消。',
  ink: '指尖落处，非金即朱。',
  seal: '双符同举，各上一阶。',
  twin: '鉴里鉴外，分毫无差。',
  blade: '刀背轻叩，两阶齐落。',
  mask: '七分照旧，余皆倒转。',
  cash: '钱孔相望，叮当有声。',
  first: '回头两次，才肯南飞。',
}

export function treasureOrigin(art: string): string {
  const found = treasures.get(art)
  if (!found) return ''
  const source = 'era' in found ? found.era + found.kind : '鬼市旧藏'
  return source + ' · ' + (inscriptions[art] ?? found.name)
}
