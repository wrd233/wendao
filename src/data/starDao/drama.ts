import type { TiandaoBeat, TiandaoExpression, TiandaoMood, TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';
import type { StarAct, StarChoice } from '../../engine/starDao';

interface StarPlay {
  mood: TiandaoMood;
  beats: TiandaoBeat[];
  prompt: string;
  endings: [string, string];
}

const line = (text: string, pause = 440): TiandaoBeat => ({ text, pause });
const you = (text: string): TiandaoBeat => ({ speaker: '你', text, pause: 370 });
const cloud = (text: string, pause = 540): TiandaoBeat => ({ speaker: '云台', text, pause });

function role(portrait: TiandaoPortrait, speaker: string, side: 'left' | 'right') {
  return (text: string, mood: TiandaoExpression = 'still', pause = 330): TiandaoBeat =>
    ({ text, speaker, portrait, side, mood, pause });
}
const sheng = role('asheng', '阿生', 'left');
const liu = role('liu-tingchao', '柳听潮', 'left');
const guest = role('ferryman-guest', '斗笠客', 'right');
const keeper = role('keeper', '守卷人', 'left');
const lu = role('lu-qinghe', '陆青禾', 'right');

function well(): StarPlay {
  return {
    mood: 'snow',
    beats: [
      line('雪落在井棚的瓦上。你把浑天仪往里挪了挪。'),
      line('阿生放下水桶，把井绳也收了上来。'),
      line('旧历上写着：「十五，子初，水动。」旁添四个小字：「必有月华。」'),
      line('月食。最后一线清光从井里退尽。', 730),
      line('远村敲了头一梆。', 940),
      line('井水仍动。细纹沿着青苔，轻轻合成了一个圈。', 790),
      sheng('绳子在我手上。雪也没落进去。', 'lowered'),
      sheng('那……明年的历，还刻么？'),
      you('刻。下月十五，咱们还照这个时辰来。'),
      line('阿生伸手替你按住纸角。四个小字，恰在笔尖底下。', 670),
    ],
    prompt: '划去「必有月华」',
    endings: [
      '那一行里，只留着阿生的一枚湿指印。',
      '「地脉」旁添了个「疑」。阿生说，明儿他去东岭那口井挑水。',
    ],
  };
}

function ferry(early?: StarChoice): StarPlay {
  return {
    mood: 'rain',
    beats: [
      line(early === 1 ? '东岭捎来一根湿井绳。跟你手里的一样，湿过了第二个结。' :
        '旧历上，今夜原是空白。井水却连涨两回，湿过了第二个绳结。'),
      you('柳师傅，今夜有山洪。请你停一班船。'),
      liu('江面还平着呢。这一船人，谁不赶着回家？', 'lamp'),
      guest('我闺女明早出门子。她娘做的鞋，还在我包袱里。'),
      liu('她娘不是前年就……', 'lowered', 570),
      guest('嗯。鞋做得早。', 'lowered', 980),
      you('前两回，井绳湿到第二个结，半夜水就漫过了渡口。'),
      line('柳听潮俯下身。船舷边，漂来一截带着青叶的松枝。', 560),
      liu('上游那片松林……都上岸！明早头一班，我送你去。', 'still', 580),
      line('半夜，山洪卷走了跳板。一船人挤在岸上的茶棚里。', 710),
      line('唯一的干凳子上，端端正正坐着一双红鞋。', 960),
      liu('那第二个结，打在哪儿？', 'lowered', 670),
    ],
    prompt: '茶棚外，雨还没停',
    endings: [
      '你画下井口和旧水痕，把短笺压在茶碗下。临走又添一行：「头一班，也先看水。」',
      '你陪他等到潮落。柳听潮学着认井纹，结打完了，又递过来一根绳：「这根给对岸。」',
    ],
  };
}

function river(early?: StarChoice, crossing?: StarChoice): StarPlay {
  return {
    mood: 'mist',
    beats: [
      cloud('残星将尽。一滴井水悬在指尖，颤了两下。第三下，迟迟没来。'),
      keeper('翻到夹着松针的那几页。哪一年，也少了这一下？', 'lamp'),
      you('北汊改道的前一日。三回，都是。'),
      cloud('你写下「千里外，北汊明日断流」。守卷人在星笺上封了蜡。', 710),
      keeper('别告诉陆青禾。他得先写他那一张。', 'smile', 590),
      cloud('次日。你循星图望去，北汊露出了河床。千里外，也有一张纸展开。', 740),
      lu('今日过河采药，不必脱鞋。', 'smile', 830),
      cloud('拆了封，两张纸并排搁着。守卷人却往前翻了许多页。'),
      keeper(early === 1 ? '月食那夜，你写了个「疑」。后来呢？' :
        '月食那夜，空着的这一行，后来填了么？', 'lowered'),
      you(early === 1 ? '后来，多看了一口井。东岭那一口，比这边早涨一炷香。' :
        '没有。水早干了。你看，阿生的指印还在。'),
      lu(crossing === 1 ? '对岸的渡工托我问你。两边井纹早晚有别，还能用同一根绳么？' :
        '柳家借我看了张短笺。末一行，渡口至今还念：「头一班，也先看水。」', 'lamp', 720),
      cloud('从一滴水往回翻，翻到那双红鞋。再往前，便是雪落在瓦上的声音。', 880),
    ],
    prompt: '手记留给谁？',
    endings: [
      '你把手记裹进油纸，塞进井栏背阴的石缝。最后添了一张白纸，给下一个来挑水的人。',
      '你把星匣和药匣放在一起。若来世改修丹道，翻到这一页，先看一看花是几时开的。',
    ],
  };
}

// Only prior decisions can change a line. Opening a later act must never
// rewrite a memory. The current cut and its two labels are deliberately separate.
export function starPlay(act: StarAct, past: Readonly<Partial<Record<StarAct, StarChoice>>>): StarPlay {
  switch (act) {
    case 'well': return well();
    case 'ferry': return ferry(past.well);
    case 'river': return river(past.well, past.ferry);
  }
}
