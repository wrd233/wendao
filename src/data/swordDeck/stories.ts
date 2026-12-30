import type {
  TiandaoBeat, TiandaoExpression, TiandaoMood, TiandaoPortrait,
} from '../../engine/chronicle/tiandaoSchema';
import { PORTRAIT_NAMES } from '../../engine/chronicle/tiandaoBeats';
import { EXAMINERS, EXAMINER_PORTRAITS } from './examiners';

export interface SwordScene {
  title: string;
  subtitle: string;
  mood: TiandaoMood;
  beats: TiandaoBeat[];
  choiceLabel?: string;
}

function say(portrait: TiandaoPortrait, text: string, mood: TiandaoExpression = 'still'): TiandaoBeat {
  const you = portrait === 'traveler';
  return { text, portrait, mood, side: you ? 'right' : 'left', speaker: you ? '你' : PORTRAIT_NAMES[portrait] };
}
const you = (text: string, mood?: TiandaoExpression) => say('traveler', text, mood);
const still = (text: string, pause = 420): TiandaoBeat => ({ text, pause });

// Each pool reflects a witness, not a new outfit or identity for that person.
// Voices from below the water have names but no borrowed portrait plaque.
function at(rank: number) {
  return (text: string, mood?: TiandaoExpression) => say(EXAMINER_PORTRAITS[rank - 1], text, mood);
}
const guest = at(1), porter = at(2), lantern = at(3), healer = at(4);
const seer = at(5), pine = at(6), keeper = at(7);

interface Crossing {
  title: string;
  mood: TiandaoMood;
  challenge: string;
  before: TiandaoBeat[];
  after: TiandaoBeat[];
}

const crossings: Crossing[] = [
  {
    title: '第四片竹叶', mood: 'mist',
    before: [
      guest('寒潭这七位，没一个肯露脸。你瞧，头一位还借了我的影子。', 'lowered'),
      still('斗笠底下，三片竹叶齐齐裂开。隔溪还有一片，贴着水漂。'),
      you('沈迟当年，是没瞧见那一片么？'),
      guest('瞧见了。慢了一瞬。从此日日来，连摆渡钱都欠下了。', 'smile'),
    ],
    challenge: '我一抬腕，水便过桥。你拦得住么？',
    after: [
      guest('别急着走。你看，叶子漂回来了。'),
      guest('他来得早，我的船还拴着。后来啊，我索性早开一趟。', 'smile'),
      you('为等他一剑？'),
      guest('为看他把叶子捡回来。一日也没少过。'),
      still('你也把剑收好，沿着水边走了一程。'),
    ],
  },
  {
    title: '山往哪边倒', mood: 'rain',
    before: [
      porter('你开山之前，能不能等我走一趟山背？'),
      you('山洪就要到了。'),
      porter('我娘住在那边。她看不见，听得见我的扁担响。', 'lowered'),
      still('影里的僧人把山扛上肩，山背后果然有一点灯火。'),
      you('我把山口往西挪。你照常走。', 'sword'),
    ],
    challenge: '担子一偏，石头就下来了。教我看看你留的那条路。',
    after: [
      porter('听！', 'smile'),
      still('水向西奔。东坡一声吱呀，隔了好久，那边也吱呀一声。', 720),
      you('山那边，还有个挑担的？'),
      porter('我娘在开院门。她说门轴留着，莫上油。'),
    ],
  },
  {
    title: '第一声不算', mood: 'lantern',
    before: [
      lantern('一、二……不成，再来。', 'lowered'),
      you('你在数雷？'),
      lantern('师父说，雷响一声，就把纸灯收一盏。手快便淋不着。'),
      still('偏有一盏使细线挂在了檐外。潭中，雷童举起了鼓槌。'),
      you('那我试试，能不能叫他晚敲一下。', 'sword'),
    ],
    challenge: '听见鼓声才举剑，可就迟了。看我袖口！',
    after: [
      lantern('一……咦？这一下算谁的？'),
      still('水中一线白，天上的鼓却没响。'),
      you('算我的。最外头那盏，你够得着么？'),
      lantern('够得着。你再低一点头。', 'smile'),
      still('一盏灯从你头顶掠过，照见灯底写着两个字：平安。'),
    ],
  },
  {
    title: '药针与剑尖', mood: 'incense',
    before: [
      healer('你方才要斩的那条青线，是我缝的。'),
      still('芷药挑开一角旧布。毒茧薄薄的，底下有一截会跳的青筋。'),
      you('剑下去一分便够了。'),
      healer('这一分，是从你的手算起，还是从他疼的地方算起？', 'lowered'),
      you('……借我一根针。'),
    ],
    challenge: '我若将手往回缩一寸呢？',
    after: [
      healer('他缩手了。你也跟着退了一寸。', 'smile'),
      still('一层旧蜕簌簌落在案上。针尖的青丝，连个毛头都没起。'),
      you('他还能拿剑？'),
      healer('他缝衣裳的。明日我来找他补袖子。'),
    ],
  },
  {
    title: '船工的名字', mood: 'mist',
    before: [
      seer('星图上，这一段江不过一指长。', 'lowered'),
      you('沈迟却从近岸练到远岸，练了半生。'),
      seer('他练成咫尺天涯那一晚，渡船叫急流卷走。缆绳缠住了船工的脚。'),
      still('云岫用簪子一点，满江星子齐向一处坠。'),
      you('我看见绳结了。', 'sword'),
    ],
    challenge: '不许叫那个船工再落一回水。只向影里出剑。',
    after: [
      seer('旧录写得明白，剑锋落在绳结上。绳断，人未伤。'),
      you('那位船工，如何称呼？'),
      still('云岫翻过纸背。一行小字压在装订的麻线底下。'),
      seer('他自己按的手印。说是不识字，也想给沈迟做个证。', 'smile'),
      still('指腹一道旧茧，正把银河从中分开。'),
    ],
  },
  {
    title: '多走的半寸', mood: 'blade',
    before: [
      pine('我循着拓本练，昨日也斩断了绳结。快得很。', 'sword'),
      you('那为何把剑折了？'),
      pine('绳结底下是我的木屐。', 'lowered'),
      still('鞋面裂了个小口，恰好透进一线日光。'),
      pine('沈迟说，起手省下一瞬，就得拿许多年练收手。我竟没往下读。'),
    ],
    challenge: '剑断了。手中的半截，可还认得归路？',
    after: [
      pine('我本想请你再快些。现在想请你再慢些。'),
      you('想看哪一处？'),
      pine('剑回头的地方。方才我只看着剑尖，没瞧见你的手。', 'lowered'),
      still('你把手摊开。陆青松伸出一根手指，沿着你的掌纹走了一遍。'),
      pine('明朝我带双新木屐来。', 'smile'),
    ],
  },
  {
    title: '叶前三寸', mood: 'snow',
    before: [
      keeper('卷四十二，前人已写完了。你不必再替谁斩一回绳结。', 'lamp'),
      still('纸页翻到尽头。拓本后头夹着一片青叶，隔年还带水气。'),
      you('他后来还去过溪边么？'),
      keeper('日日去。最后几页上，一个「快」字也找不见了。', 'lowered'),
      still('潭中万剑浮起。你手里的竹叶，轻轻偏了一偏。', 600),
    ],
    challenge: '你的剑能斩妖。它可肯停在该停的地方？',
    after: [
      keeper('先莫看我。看那一片叶子。', 'lowered'),
      still('万剑退去。隔溪那片叶子，仍在慢慢地往下落。', 800),
      keeper('还差三寸。', 'lowered'),
      you('够了。'),
      still('叶子稳稳落进你摊开的掌心。守卷人合上书，第一次没去蘸墨。'),
      keeper('明日呢？', 'smile'),
      you('明日仍练这一式。'),
    ],
  },
];

export function examinerScene(rank: number, phase: 'before' | 'after', comment?: string): SwordScene {
  const chapter = crossings[rank - 1];
  if (!chapter) throw new RangeError('寒山只立七剑。');
  const speaker = EXAMINERS[rank - 1].name;
  const text = phase === 'before' ? chapter.challenge : comment || '剑已入鞘。且听一听余音。';
  const voice = { speaker, text, pause: 480 };
  return {
    title: chapter.title,
    subtitle: '寒山七剑 · ' + speaker,
    mood: chapter.mood,
    beats: phase === 'before' ? [...chapter.before, voice] : [chapter.after[0], voice, ...chapter.after.slice(1)],
  };
}

const camps: SwordScene[] = [
  {
    title: '松针落在剑背', subtitle: '断桥 · 磨剑', mood: 'blade', choiceLabel: '今夜，先顾哪一道伤？',
    beats: [
      pine('当心坐。那块石头磨了半夜，朝里陷着呢。'),
      you('刃上也有缺？'),
      pine('剑上有一道。你手上有两道。', 'lowered'),
      still('你低头一看，掌心的血正顺着磨石那道浅沟往下走。'),
    ],
  },
  {
    title: '瓦下有雷', subtitle: '剑冢 · 拾雷', mood: 'rain', choiceLabel: '火还在，要带它入山么？',
    beats: [
      lantern('这片瓦底下，一到落雨就响。我拿它试过，点不着灯。'),
      still('瓦下压着一截断刃。旧佩轻碰剑脊，掌心立刻烫出一线红。'),
      you('不是灯火。有人把没渡完的雷，藏在这里了。'),
      lantern('那它等你捡它，想必等得很久了。', 'lowered'),
    ],
  },
  {
    title: '碑阴一字', subtitle: '碑亭 · 择铭', mood: 'snow', choiceLabel: '替无名人留一样东西。',
    beats: [
      keeper('这碑上刻了一百场胜负，没刻一场败。', 'lamp'),
      you('是谁立的？'),
      keeper('一个总输给他的人。给他空了半寸，等他来补自己的名字。'),
      still('你拂开碑后的新雪。那里有幅旧物小像，角上刚好刻着署名。'),
    ],
  },
  {
    title: '灶边半碗', subtitle: '旧渡 · 夜饭', mood: 'incense', choiceLabel: '船家把灶边让给你。',
    beats: [
      say('liu-tingchao', '一灶火，只够热一样。要是剑冷了，就把我的汤端下来。'),
      you('这一锅，是熬给谁的？'),
      say('liu-tingchao', '谁误了今晚的渡，就熬给谁。', 'smile'),
      still('门外最后一把橹归了架。船家已把碗筷放在你手边。'),
    ],
  },
  {
    title: '死结', subtitle: '江岸 · 补绳', mood: 'mist', choiceLabel: '清玄把绳头递过来。',
    beats: [
      say('qingxuan', '昨日救人，割掉了一段。今日两边的人，都得等这根绳子。'),
      you('要是早来一刻……'),
      say('qingxuan', '早一刻有早一刻的事。眼下，帮我拉直些。', 'smile'),
      still('旧绳里有个死结，手边还有一捆晒软的新麻。'),
    ],
  },
  {
    title: '纸上留白', subtitle: '旧亭 · 拓字', mood: 'lantern', choiceLabel: '留给后来的人。',
    beats: [
      keeper('有人把沈迟的拓本拓走了七回，七回都只拓到「念至剑至」。', 'lamp'),
      you('后头还有字？'),
      keeper('留白。若是你，可肯往上头添一笔？'),
      still('灯影把你的手投在纸上。笔在一边，另一边用旧纸包着一件遗物。'),
    ],
  },
  {
    title: '还剩一片', subtitle: '竹涧 · 悬枝', mood: 'mist', choiceLabel: '枝上最后一片叶子，交给谁？',
    beats: [
      guest('方才见你连出七剑。你数的是剑，我数的是叶子。'),
      you('斩落了几片？'),
      guest('一片也没斩着。你收手时，风倒是卷走了满树。', 'smile'),
      still('最后一片悬在枯枝上，叶尖轻轻触着斗笠。'),
      you('那我这一式，是跟你学，还是跟树学？'),
    ],
  },
  {
    title: '受得住，才抬得起', subtitle: '风口 · 负梁', mood: 'blade', choiceLabel: '阿生把担子挪了挪。',
    beats: [
      porter('过岭收两文。替我抬一下这根木头，就免了。'),
      you('这么粗，山崩压下来的？'),
      porter('撑桥的。你脚下三十丈的人，都压在这一头。', 'lowered'),
      still('你刚把肩膀送过去，桥心那块歪斜的青石，竟慢慢正了。'),
      porter('歇一口气？还是先喝点水？', 'smile'),
    ],
  },
  {
    title: '灯纸上还剩一道褶', subtitle: '潮头 · 熨雷', mood: 'rain', choiceLabel: '趁火未凉。',
    beats: [
      lantern('别把这火挑亮。今夜来取灯的是个孩子，听见雷要哭的。', 'lamp'),
      still('一缕青烟自纸缝里直往下沉。灯穗一颤，响得像一颗豆子落地。'),
      you('能把雷声也熨平么？'),
      lantern('能。要有个人替他把那一声听了。', 'lowered'),
      still('她把炉中一枚红石翻了个面。你听见河那边有人在喊娘。'),
    ],
  },
  {
    title: '留一道门', subtitle: '溪源 · 护蝉', mood: 'incense', choiceLabel: '不替它剪破那层壳。',
    beats: [
      healer('把剑收一收，别替它忙。'),
      you('它在这条缝里卡了一夜。'),
      healer('我替上一只剪过。翅膀没挤开，到秋天也没能飞。', 'lowered'),
      still('漆罐轻轻一响。一只湿透的蝉从自己背上，先探出半个身子。'),
      you('原来要从这里，才能出去。'),
    ],
  },
  {
    title: '赊月', subtitle: '灯下 · 还影', mood: 'lantern', choiceLabel: '这一弯月，今夜就还么？',
    beats: [
      seer('借你半个月亮。明日下山，替我还给溪里。', 'smile'),
      you('到时若是阴天呢？'),
      seer('那就等。沈迟当年等了十七夜。'),
      still('云岫递来一枚玉简。你伸手一挡，水中也有个人，恰好接住了它。'),
      you('要是今晚就还，他接得住么？', 'sword'),
    ],
  },
];

export function campScene(id: number): SwordScene {
  const scene = camps[id];
  if (!scene) throw new RangeError('这条路上并无此火。');
  return scene;
}

export const FIRST_MEETING = [
  '寒潭无风，一片竹叶却在水心断作两截。',
  '沈迟收起钓竿，问你可看清了那一剑。',
  '「锁妖塔里，你有满身灵气，一柄利剑。可若剑还在鞘中呢？」',
  '「看水纹。对手起手之前，肩头先动，正是你破定、断他蓄势的时机。」',
  '他将半片竹叶推到你面前。水面浮出一手剑牌。',
  '「来。趁另一半还没漂远。」',
] as const;
