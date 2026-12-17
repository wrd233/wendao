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
    id: 1, title: '孤峰布初阵', unlock: '守住青竹山门', mood: 'blade',
    beats: [
      sheng('仙长，你家护山的这位，能不能往边上站站？', 'lowered'),
      scene('青竹山门外，妖将的断刃还扎在石缝里。一个挑空桶的孩子，正同剑傀大眼瞪小眼。'),
      you('他让了道，山口可就没人守了。你要过去？'),
      sheng('我不过去。水得过去。'),
      scene('剑傀脚边踩着半截竹管。山泉绕了弯，一滴一滴，尽落在深涧里。'),
      sheng('山下有间茶铺。娘让我来看看，这两天，怎么都得走五里路去挑水了。'),
      you('怪我。只顾着看哪儿会漏进来，没看哪儿该放出去。', 'lowered'),
      scene('你把小旗往岸边移了两步。剑傀让开竹管，又端端正正地堵在弯道上。'),
      scene('竹节里隆隆一阵，像一小队兵马下了山。阿生忽然举手。', 650),
      sheng('嘘。那一声，是水打在我家的锅盖上。', 'smile'),
    ],
  },
  {
    id: 2, title: '大周天引天雷', unlock: '守住赤焰峡谷', mood: 'rain',
    beats: [
      scene('赤鸦散去，峡谷里的火还没熄。青雷在两座阵塔之间游走。'),
      sheng('方才雷落下来的时候，我家的灯灭了。'),
      you('伤着人了？', 'lowered'),
      sheng('没有。娘说，灯芯叫你震进油里了。', 'smile'),
      scene('他取出一只豁了口的粗碗，倒扣在阵基旁，又把竹管的一头拢在碗里。'),
      you('来问我要灯油？'),
      sheng('上回你在山里守了一整夜。娘守着那盏灯，也坐了一整夜。'),
      sheng('她怕你惦记山下。我教过她，平安就敲两声。'),
      scene('你们一齐伏下身去。地底先是闷雷滚过。静了好一阵，粗碗轻轻响了两声。', 850),
      you('借双筷子。'),
      scene('这一次，等在山下的人，也听见了回音。', 650),
    ],
  },
  {
    id: 3, title: '掌中封界化乾坤', unlock: '守住九霄锁龙关', mood: 'mist',
    beats: [
      scene('锁龙关上，两扇山门次第落闩。你收起阵图，掌心里现出一座小小的青山。'),
      sheng('你这一掌合起来，整座山都收得进去？'),
      you('两道山门，七十二峰。想带哪一样回去？'),
      sheng('山下的铺子搬了。走了百来里，娘还说新井的水煮不出从前的茶。', 'lowered'),
      scene('你捻下一粒洞天。阿生接了，放在耳边听了许久，又递回来。'),
      sheng('水是一样的水。可这儿没有你。'),
      scene('山风翻过你的指缝。那半截竹管，断口还在。'),
      you('是了。两头都得有人。', 'smile'),
      scene('你在掌纹间拨开一线雾，把一头留给他，另一头接回山上那只豁口的碗。'),
      scene('那年入冬，你闭关正静。空山里忽然传来两声轻响。', 950),
      you('知道了。茶开了。', 'smile'),
      scene('你没有睁眼。伸手摸到那双筷子，也敲了两声。', 850),
    ],
  },
]
