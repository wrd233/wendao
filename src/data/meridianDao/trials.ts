import type { Gate, TrialId, Verb } from './titles.ts'
export { TRIALS } from './titles.ts'

export const NODE_NAMES = {
  source: '丹田', main: '任督', left: '左脉', right: '右脉',
  lung: '寒关', body: '四肢', mind: '识海', student: '徒脉',
}
export type NodeId = keyof typeof NODE_NAMES
export const PATHS: Record<Gate, NodeId[]> = {
  main: ['source', 'main', 'mind'],
  mind: ['source', 'left', 'mind'],
  body: ['source', 'right', 'body'],
  break: ['source', 'right', 'lung', 'main'],
  student: ['source', 'right', 'student'],
}

interface Seal<T> { id: T; title: string; text: string }
export const GATES: readonly Seal<Gate>[] = [
  { id: 'main', title: '惯路', text: '循任督入眉心。' },
  { id: 'mind', title: '守神', text: '左脉上行，两股养识。' },
  { id: 'body', title: '炼体', text: '右脉下行，回养四肢。' },
  { id: 'break', title: '破封', text: '循右脉过寒关，逆走任督。' },
  { id: 'student', title: '渡徒', text: '分三股过掌，一股相抵。' },
]
export const VERBS: readonly Seal<Verb>[] = [
  { id: 'rest', title: '蛰伏', text: '只引三股，形寂神明。' },
  { id: 'borrow', title: '借势', text: '以两分气血化来势，脉竭难承。' },
  { id: 'seal', title: '舍枝保干', text: '绕开伤脉，封住它的缺口。' },
  { id: 'rush', title: '贯冲一息', text: '燃三分气血，逆冲死关。' },
]

export interface Pressure {
  title: string
  text: string
  hint: string
  blocked: NodeId[]
  qi: number
  chill: number
  wound?: 'left' | 'right'
  force?: 'cold' | 'spring' | 'river' | 'bolt'
  noise?: number
  spring?: number
  scar?: number
}
interface Scene { mind: number; body: number; turns: readonly Pressure[] }

function pulse(title: string, text: string, hint: string, change: Partial<Pressure> = {}): Pressure {
  return { title, text, hint, qi: 6, chill: 0, blocked: [], ...change }
}

// 只有已临身的压力及其征兆；没有预置玩家动作、指定解或结局。
export const SCENES: Record<TrialId, Scene> = {
  1: {
    mind: 7, body: 5, turns: [
      pulse('一缕逆寒', '任督凝冰，左脉却通向眉心。', '拨向守神，蛰伏试一息。', { blocked: ['main', 'lung'], chill: 2, force: 'cold' }),
      pulse('左肩失温', '左脉裂开，神气正往外泄。', '走右脉炼体，舍枝保干。', { blocked: ['main', 'left'], wound: 'left', chill: 2 }),
      pulse('冰下有月', '四肢渐静，那一缕又回来了。', '回到眉心，试着再蛰伏。', { blocked: ['main', 'right'], chill: 2 }),
      pulse('照水无声', '潭底很静，听得见自己的名字。', '气血可寂，识海不可灭。', { blocked: ['main'], chill: 2, force: 'cold' }),
    ],
  },
  2: {
    mind: 10, body: 7, turns: [
      pulse('旧法失灵', '同样一息，回暖后有一股折返。', '先看气到眉心还剩几股。', { blocked: ['right'], chill: 1 }),
      pulse('胸中暗结', '温痕止在寒关，逆行尚有余地。', '破封时贯冲，须留三分气血。'),
      pulse('照见归处', '寒意退尽，还能独养识海么？', '清醒蛰伏，验一回新路。'),
      pulse('灯花未落', '灯芯轻爆，窗外有脚步声。', '再验一息，莫让心神散去。'),
    ],
  },
  3: {
    mind: 8, body: 9, turns: [
      pulse('石梁塌落', '惯路已断。石门薄处可承六股。', '蛰伏留温，或燃血贯冲。', { blocked: ['main'], qi: 4, chill: 1 }),
      pulse('石下渗血', '右脉被压，血沿指尖滴落。', '左引守神，封住伤枝。', { blocked: ['main', 'right'], wound: 'right', qi: 4, chill: 1 }),
      pulse('隔壁回声', '寒风穿石。再两日，地气将薄。', '可借寒守神，也可趁此破封。', { blocked: ['main'], qi: 4, chill: 1, force: 'cold' }),
      pulse('寒从左入', '左脉又断。明日起只余两股气。', '转往右脉止漏，留温到明日。', { blocked: ['main', 'left'], wound: 'left', qi: 4, chill: 1 }),
      pulse('霜结衣襟', '石壁结霜，衣上余温尚可摸到。', '蛰伏可续旧温，或借寒走偏脉。', { blocked: ['main'], qi: 2, chill: 2, force: 'cold' }),
      pulse('山腹静默', '一整日，不闻落石。', '留一念给门外的人。', { blocked: ['main', 'right'], qi: 2, chill: 2, force: 'cold' }),
      pulse('谁在唤我', '回声杂着心魔，要认出同门的声音。', '四肢冷透也无妨，守住眉心。', { blocked: ['main'], qi: 2, chill: 2, noise: 2 }),
    ],
  },
  4: {
    mind: 8, body: 8, turns: [
      pulse('请师父搭手', '他伸来手，掌心正抵去一股。', '分三股渡徒，两股便够他醒。', { blocked: ['main'] }),
      pulse('掌心发颤', '右脉见血，暂时渡不过去。', '先封右脉，守住自己。', { blocked: ['main', 'right'], wound: 'right' }),
      pulse('他要自己来', '“再领我走一遍。下一遍，我来。”', '再渡足两股，教他认路。', { blocked: ['main'] }),
      pulse('一掌之隔', '“这回，您能稍微松开些吗？”', '换回自己的气路，听他的呼吸。'),
      pulse('脚步渐远', '旧路仍断，院中却响起扫雪声。', '再不相助一息，方知能否自持。', { blocked: ['main'], noise: 1 }),
    ],
  },
  5: {
    mind: 8, body: 8, turns: [
      pulse('春水暗涨', '暗河叩响左脉，低低一声。', '循守神一路，借暗河的势。', { force: 'river', spring: 4 }),
      pulse('夏泉溢岸', '暖泉冲到右脉，野草伏向岸边。', '循炼体一路，借暖泉的势。', { force: 'spring', spring: 4 }),
      pulse('秋风回水', '最后一道回流将从左侧入潭。', '暗河若已接通，便可收息。', { force: 'river', spring: 4 }),
      pulse('冬石坠落', '你已离山。枯枝断两处，泉少一股。', '潭先自养，再存一股余水。', { spring: 3, scar: 2, chill: 1 }),
      pulse('残雪未消', '山外来信，积雪下又多一滴水。', '先前余水与今日相合，可续一枝。', { spring: 3 }),
      pulse('又见春山', '隔岸看去，泉水又漫过旧石。', '潭水自转，不必伸手。', { spring: 4 }),
    ],
  },
  6: {
    mind: 9, body: 8, turns: [
      pulse('云压左肩', '左脉先裂，第一道雷还在云里。', '炼体护住气血，先止左伤。', { blocked: ['main', 'left'], wound: 'left' }),
      pulse('雷前一静', '劫云最暗的地方，正对着断脉。', '上行守神，留得清醒承雷。', { blocked: ['main'], chill: 1 }),
      pulse('第一道白', '雷劈任督，断脉两端同时发亮。', '拨向破封，借雷把断处接起。', { blocked: ['main'], force: 'bolt' }),
      pulse('血分两行', '余雷泄向右脉，眉心尚有清光。', '转往左脉，舍枝保干。', { blocked: ['right'], wound: 'right' }),
      pulse('第二道白', '这一道落在寒关。', '沿破封一路再借一次雷。', { blocked: ['lung'], force: 'bolt' }),
      pulse('少年时的潭', '血肉轰鸣，识海里却听见了水声。', '还记得初下寒潭的那一息么？', { blocked: ['right'], chill: 2 }),
    ],
  },
}
