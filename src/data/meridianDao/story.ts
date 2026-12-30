import type { TiandaoBeat, TiandaoExpression, TiandaoMood, TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';
import { availableActs, validChoices } from '../../engine/meridianDao/archive';
import type { MeridianAct, MeridianBook, MeridianChoice } from '../../engine/meridianDao/records';
import type { TrialProof } from './titles';
import { meridianShelf } from './storyShelf';

interface Slip {
  key: MeridianChoice;
  label: string;
  note: string;
  coda: string;
}

interface Score {
  beats: TiandaoBeat[];
  mood: TiandaoMood;
  question: string;
  slips: Slip[];
}

interface Play extends Omit<Score, 'slips'> {
  act: MeridianAct;
  title: string;
  subtitle: string;
  options: Slip[];
  memory?: Slip;
}

const still = (text: string, pause = 400): TiandaoBeat => ({ text, pause });
function cast(portrait: TiandaoPortrait, speaker: string, side: 'left' | 'right') {
  return (text: string, mood: TiandaoExpression = 'still', pause = 320): TiandaoBeat =>
    ({ portrait, speaker, side, mood, text, pause });
}

const you = cast('traveler', '你', 'right');
const lu = cast('lu-qingsong', '陆青松', 'left');
const sheng = cast('asheng', '阿生', 'left');
const yao = cast('zhiyao', '芷药', 'left');
const keeper = cast('keeper', '守卷人', 'left');
const days = '〇一二三四五六七';

// The second tap is a reflection here, an answer under the rubble, and
// finally something the water does on its own. Nothing presumes an earlier
// conversation was read, nor what the reader chose on another page.
function pool(name: string): Score {
  return {
    mood: 'snow', question: '松风起，纸将飞去',
    beats: [
      still('笃。隔了好一会儿，又是一声。潭边的雪落满了你的膝头。', 650),
      lu('醒了？我在岸上站了半宿，瞧你连一口白气也不吐。', 'lowered'),
      you('一直醒着。你拿剑鞘敲了两下冰。'),
      lu('只敲了一下。后头那声，是冰底下的水。', 'smile', 650),
      still('你抬手去拂雪。手还不听使唤，眉间却有一缕温热。'),
      lu('我闭关的时候，熬到四肢百骸都静了，连剑意也跟着睡了。'),
      you('方才我让这一身都歇了。只留一缕气，往眉心去。'),
      still('日头升起。你蘸了点雪水研墨，画下那一缕气的去处。'),
      lu('《' + name + '》……我明日就要闭关，能借一页么？', 'lowered'),
      you('一共就这一页。', 'smile'),
      still('他立刻松了手。风一来，又忙拾了两块石子，替你压好纸角。', 760),
    ],
    slips: [
      {
        key: 'lend', label: '将全法借他闭关参悟', note: '纸薄，夹在剑谱里带走罢。',
        coda: '后来，陆青松依此悟剑，名满天下。寄回的纸背多了一问：「你还在听什么？」你仍在山里，守着一株断了根、还在抽芽的老松。',
      },
      {
        key: 'half', label: '只授半句收息诀', note: '余下半句，留我在山中亲证。',
        coda: '「身可歇。」他等了片刻，笑问下半句呢。你俯身把耳朵贴在冰上。他收起剑鞘，也跟着伏了下来。',
      },
    ],
  };
}

function rescue(proof: TrialProof): Score {
  const day = '第' + days[proof.rerouteDay] + '日';
  if (proof.route === 'guard') return {
    mood: 'incense', question: '把这七日，写在救援之前',
    beats: [
      still('第八日破晓。石缝里探进一只手，在你手背上，轻轻叩了两下。', 640),
      sheng('听得见么？听得见就应我一声。', 'lowered'),
      still('你应了。阿生又喊了一遍。'),
      still('又过了好一会儿，你的小指才在他掌心动了一下。', 840),
      sheng('……在呢。来，把绳子给我！人在呢！', 'smile', 600),
      still('入夜，炭火哔剥。芷药铺开手记，头一行写着「第八日，同门来救」。'),
      you('劳你把这一行往下挪一挪。', 'lowered'),
      yao('挪几行？'),
      you('七行。', 'still', 820),
      you('第一日，惯走的气路就断了。' + (proof.rerouteDay === 1 ? '当天' : day) + '，我改了道。眉间这一点，一直没灭。'),
      yao('这么些天，一个人醒着……你都在想什么？', 'lowered'),
      you('怕你们只敲一下。等不及我应，就走了。', 'lowered', 1000),
    ],
    slips: [{
      key: 'guard', label: '题下守神亲证', note: proof.rerouteDay === 1 ? '第一日惯用气路已断，改道守神七日。第八日，同门来救。'
        : '第一日惯用气路已断，' + day + '改道。七日神明，第八日同门来救。',
      coda: '你写得慢。阿生在旁边托着你的腕子，一行一行，等你写完。末了，他隔着纸背，轻轻应了两下。',
    }],
  };
  return {
    mood: 'incense', question: '石门内外，都在这一页上',
    beats: [
      still('第八日，同门赶来。阿生背着一大捆绳子，险些从你身边跑过去。'),
      sheng('你……怎么坐在外头？', 'lowered'),
      you('门是我自己开的。', 'smile'),
      still('阿生解绳子的手停了停。你伸手去够他。'),
      you('可我站不起来了。', 'lowered', 820),
      still('入夜，炭火哔剥。芷药把手记搁在你膝上，头一行是「破关自出」。'),
      yao('断骨处也续上了气。你从哪儿改的道？'),
      you('旧路第一日就断了。' + (proof.rerouteDay === 1 ? '当天' : day) + '改了道，第' + days[proof.days] + '日，才燃血冲开石门。'),
      still('你画下断处，又把那条细线接了起来。到石门外，笔还没停。'),
      yao('出了门，还有一段？', 'lowered'),
      you('嗯。从门口到火边，是阿生背我走的。', 'smile', 900),
    ],
    slips: [{
      key: 'force', label: '题下断骨续脉之证', note: '燃血强冲，断骨续脉。出门凭己，归山有人。',
      coda: '阿生连说不必写他。你合上手记，他又悄悄挪过来：「我那个生字，你是不是少写了一横？」',
    }],
  };
}

function returnToPool(name: string): Score {
  return {
    mood: 'mist', question: '这一缕气，留在哪里',
    beats: [
      still('远游归来。寒潭边那段旧渠塌了。一片松针浮在水上，仍旧慢慢转着圈。', 650),
      keeper('你走后的头一场雪，就把泉眼压坏了。'),
      you('谁替我接上的？'),
      keeper('没人。你看柳根底下。', 'smile'),
      still('细水穿过石隙，绕了半圈，接回暗河。你伸出去的手，停在水面三寸。'),
      keeper('若你不等飞升，便入轮回，眼下这一身气血，可都要留在这儿了。', 'lowered'),
      keeper('换个天生偏寒的孩子，头一回闭眼，还能认得《' + name + '》么？'),
      you('他得先长到能养住那一缕气。', 'lowered'),
      you('说不定……他比我听得还早。', 'smile', 550),
      keeper('听见什么？'),
      still('你在岸边的石头上，轻轻叩了一下。', 950),
    ],
    slips: [
      {
        key: 'stone', label: '刻《' + name + '》于寒潭石壁', note: '留一条路，给后来的人。',
        coda: '刻到末尾，你后退几步，忽又蹲下身。头一句，你在很低的地方又刻了一遍。这样，小孩子伸手也摸得到。',
      },
      {
        key: 'breath', label: '只留在一念呼吸里', note: '待来世新身，自认这一息。',
        coda: '你把掌心覆在石上，等掌下那点暖意散尽，才起身离去。走出很远，山里轻轻应了一声。',
      },
    ],
  };
}

/** A projection, never a second decision engine. An already signed act
 * exposes its original outcome and title but no selectable alternatives. */
export function meridianStory(book: MeridianBook, act: MeridianAct): Play | null {
  if (!availableActs(book).includes(act)) return null;
  const allowed = validChoices(book, act);
  const signed = book.choices[act];
  const name = book.actNames[act] ?? book.name;
  const proof = book.proofs[2];
  if (act === 2 && (proof?.id !== 3 || (proof.route !== 'force' && proof.route !== 'guard'))) return null;
  const { slips, ...score } = act === 1 ? pool(name) : act === 2 ? rescue(proof) : returnToPool(name);
  const options = slips.filter(slip => allowed.includes(slip.key));
  const memory = options.find(slip => slip.key === signed);
  if (!options.length || (signed && !memory)) return null;
  const { title, place } = meridianShelf[act - 1];
  return {
    ...score, act, title, subtitle: '脉修手记 · ' + place + (memory ? ' · 重温' : ''),
    options: memory ? [] : options, memory,
  };
}
