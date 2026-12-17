import type { TiandaoBeat, TiandaoExpression, TiandaoMood } from '../../engine/chronicle/tiandaoSchema'

export type LessonStep = 1 | 2 | 3 | 4
export interface LessonPage {
  title: string
  lead: string
  answer: string
  from: number
  to: number
  cells: readonly number[]
}

// Entries name the anchors in createDrill, not screen coordinates. The lamp,
// finger target, keyboard alternative and renderer use the same projection.
export const LESSONS: Record<LessonStep, LessonPage> = {
  1: {
    title: '一泉醒青藤', from: 2, to: 7, cells: [2, 7, 12],
    lead: '把灵泉拖进青藤上方的金框。也可先点灵泉，再点空位。',
    answer: '青玉脉亮了。水生木，一箭分三枝，缠住上山的妖狼。',
  },
  2: {
    title: '借一枝火', from: 22, to: 17, cells: [7, 12, 22, 17, 18, 13],
    lead: '将火台往上移一格，接在青藤与岩碑之间。',
    answer: '藤引火，火裂岩，岩生金。剑锋能穿破石傀的重甲了。',
  },
  3: {
    title: '放手看山潮', from: -1, to: -1, cells: [7, 12, 17, 18, 13],
    lead: '轻点「启阵迎潮」，看十秒。先看青藤缠住狼群，再看火海追上来。',
    answer: '阵器会自行迎敌。每一潮过后，你都能重新挪动整座阵盘。',
  },
  4: {
    title: '方寸藏山河', from: 7, to: 13, cells: [7, 13, 11, 12],
    lead: '把灵泉拖到金剑上，免费换位。留意青藤旁的洞天核。',
    answer: '四邻开火，洞天核就会吸纳灵光。蓄满一轮，八卦光柱直穿妖潮。',
  },
}

type Act = { id: number; title: string; unlock: string; mood: TiandaoMood; beats: TiandaoBeat[] }
const scene = (text: string, pause = 450): TiandaoBeat => ({ text, pause })
const you = (text: string, mood: TiandaoExpression = 'still'): TiandaoBeat =>
  ({ text, speaker: '你', portrait: 'traveler', side: 'right', mood, pause: 360 })
const sheng = (text: string, mood: TiandaoExpression = 'still'): TiandaoBeat =>
  ({ text, speaker: '阿生', portrait: 'asheng', side: 'left', mood, pause: 320 })

// The three encounters are consequences of a battle already settled. Reading,
// skipping, or revisiting a line can never mint a mark or touch a cave cell.
export const FORMATION_ACTS: readonly Act[] = [
  {
    id: 1, title: '孤峰布初阵', unlock: '守过第三潮', mood: 'blade',
    beats: [
      sheng('仙长，这一块石头，能不能往里挪一挪？', 'lowered'),
      scene('山口的妖潮刚退。阿生担着两个空桶，肩上那根扁担抵住了阵碑。'),
      you('挪了，碑下的火就接不上。你来挑水？'),
      sheng('我娘的铺子在坡下。从前这眼泉，拿半截竹管就能接去。'),
      scene('你俯身一看。泉水绕过新筑的碑脚，一滴一滴，尽落在深涧里。'),
      you('把你那半截竹管借我。'),
      scene('你把灵泉挪近青藤。第一缕青光沿藤爬上箭楼。山脚也响了一声。', 650),
      sheng('这下好了。听，水打在我家的锅盖上。', 'smile'),
    ],
  },
  {
    id: 2, title: '大周天引天雷', unlock: '引青雷，平定六潮', mood: 'rain',
    beats: [
      sheng('方才那道雷劈下来，我家的灯灭了。'),
      scene('青雷沿阵纹兜了一圈。心魔已散，十方阵石还在细细作响。'),
      you('我去看看伤着谁没有。', 'lowered'),
      sheng('都好好的。我娘说，灯芯叫你震进油里了。'),
      scene('阿生蹲下来，正把一个豁了口的粗碗扣在阵石上。'),
      you('这是做什么？'),
      sheng('上回你在山顶守了一整夜。我在山下，连个平安都报不上来。'),
      scene('山下有人用筷子敲了敲竹管。粗碗也跟着轻轻响了两声。', 800),
      you('听见了。', 'smile'),
    ],
  },
  {
    id: 3, title: '掌中封界化乾坤', unlock: '点亮第二折，借洞天核破六潮', mood: 'mist',
    beats: [
      sheng('你这一掌合起来，整座山都收得进去？'),
      scene('八卦的余光敛在掌中。峰头、云脚、半截竹管，清清楚楚。'),
      you('想带哪一样回去？'),
      sheng('山下的铺子搬了。走了百来里，我娘还说新井的水煮不开茶。', 'lowered'),
      scene('你剪下一粒洞天。阿生接了，放在耳边听了许久，又递回来。'),
      sheng('这水一声不响。竹管另一头，也得留着才行。'),
      scene('你在掌纹间拨开一线山雾，给细泉留了个出口。'),
      scene('那年入冬，你闭关正静。空山里忽然传来两声轻响。', 900),
      you('知道了。茶开了。', 'smile'),
    ],
  },
]
