import type { TiandaoBeat, TiandaoExpression, TiandaoMood, TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema'
import type { MarketAct, MarketChoice } from '../../engine/marketDao/archive'

interface Reply {
  key: MarketChoice
  label: string
  note: string
  after: string
}

interface Scene {
  mood: TiandaoMood
  beats: TiandaoBeat[]
  question: string
  replies: [Reply, Reply]
}

const river = (text: string, pause = 430): TiandaoBeat => ({ text, pause })
function cast(portrait: TiandaoPortrait, speaker: string, side: 'left' | 'right' = 'left') {
  return (text: string, mood: TiandaoExpression = 'still', pause = 300): TiandaoBeat =>
    ({ speaker, portrait, side, text, mood, pause })
}
const you = cast('traveler', '你', 'right')
const man = cast('xiaoman', '小满')
const shop = cast('lantern-keeper', '灯铺掌柜')
const liu = cast('liu-tingchao', '柳听潮')

// A reader may have passed the first night without opening its story. Each
// meeting stands on its own; the little hole in the bowl joins all three.
export const marketScenes: Record<MarketAct, Scene> = {
  1: {
    mood: 'mist',
    beats: [
      river('子初。渡口当铺里，小满拉你到柜边，指着一只刚从架上请下的青瓷碗。'),
      man('街坊说这是前朝宫里的，得拿一吊钱来赎。真值那么多？'),
      you('不值。足底的年款是新刻的，刀口里还有白粉。'),
      man('……我就知道。', 'lowered', 620),
      river('她拿灯一照，碗沿透出一点星光。那儿有个细小的孔。'),
      you('窑里烧坏了？'),
      man('我爹钻的。小时候我老把碗掉进河里，他就拿根红绳，系在我手上。', 'smile'),
      you('既是你家的碗，怎么在这儿？', 'lowered'),
      man('爹出船前当的。他没回来，当票也没回来。', 'lowered', 800),
      river('说话间，柜里伸出一只手。小满抬起两根指头，把碗往回推了半寸。'),
      man('掌眼的，你肯替我写个实价么？', 'lamp'),
    ],
    question: '这碗值多少',
    replies: [
      { key: 'sign', label: '写「新窑，三文」', note: '该按什么价赎，就明明白白写出来。',
        after: '掌柜翻出当铺的存根，背面竟也是三文。小满怔了半晌，跑出去把装满一吊钱的重竹筒还给了师父。' },
      { key: 'turn', label: '将碗口朝下', note: '请掌柜细看，那孔边还有个小小的「满」字。',
        after: '掌柜摸着那个字，从匣里抽出一张发黄的字条。原来早有人替她赎了，留了一句：「问她小时候，丢过几只。」' },
    ],
  },
  2: {
    mood: 'lantern',
    beats: [
      river('丑初。灯铺掌柜今夜坐了鬼市上席。他卷起袖子，往槌头缠了三匝糊灯的棉纸。'),
      shop('这一场有条暗规。槌落无声，谁也不许往帘后看。', 'lamp'),
      you('卖的什么？'),
      shop('一条船。水底捞上来的，少一截桅杆。板子还好。'),
      river('席间有人出了三十两，要拆去做寿材。帘后沙沙作响，像有人在数钱。'),
      shop('船主的孩子，要把船买回去。凑了一个冬天，二十九两。', 'lowered'),
      you('差的那一两，我来添。'),
      shop('你若喊破了，旁人便知道她非买不可。三十两，立时就成三百。'),
      river('棉纸槌轻轻碰了一下案面。帘底，一只穿了红绳的青瓷碗慢慢推了出来。', 740),
      shop('还有一槌。', 'lowered', 650),
    ],
    question: '帘后的人还在等',
    replies: [
      { key: 'say', label: '替她叫个别的价', note: '三十一两，买这船来年春汛的头一程。',
        after: '拆船的人笑着让了座。帘后一声也没有，直到散场，你才发现袖里多了一张船票，字写得歪歪扭扭。' },
      { key: 'wait', label: '让那一槌再等等', note: '请点灯验一验，船板上可有蛀眼？',
        after: '灯一照，板缝里的蛀眼连成了线。买寿材的人摇头走了。三天后，河边多了两个补船的人，其中一个是你。' },
    ],
  },
  3: {
    mood: 'rain',
    beats: [
      river('寅初散场。雨小了。你挟着一夜所得，去找柳听潮渡河。'),
      liu('今儿我不掌舵。认得那条补过桅杆的小船么？', 'smile'),
      river('小满在船头拴了一只青瓷碗。人上船，叮一声；人下船，竟也叮一声。'),
      you('两头都收钱？'),
      liu('你再看。'),
      river('卖炭翁上船，悄悄从碗里取了一文，交给小满。下船前，有位绸商往碗里添了两文。'),
      liu('有人赶着过河，不便开口求人。小满便拿这只碗，替他先问一声。', 'lowered'),
      you('要是有一天，人人都来取呢？'),
      liu('上回真空过一回。她就剪了系碗的红绳，挨家去问，有谁家里也揭不开锅。', 'lowered', 690),
      river('船到了。东天漏下一线白，正从碗沿的小孔穿过来。'),
      liu('人说你财能通天。今早这一船，你打算怎么付？', 'smile', 560),
    ],
    question: '天光落在掌心',
    replies: [
      { key: 'coin', label: '留一文在碗里', note: '不必刻名，让下一位客人摸得到。',
        after: '你走出好远才听见那一声轻响。回头望，雾里空空的，已经有人渡过去了。' },
      { key: 'ferry', label: '挽袖接过一程篙', note: '叫掌船的人也有一回，坐着去看天亮。',
        after: '小满在船尾睡着了。你撑了两岸三个来回，才想起这一船里，只有她从未问过自己要去哪里。' },
    ],
  },
}
