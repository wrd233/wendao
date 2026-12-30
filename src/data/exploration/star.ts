import type { Witness } from '../../engine/exploration';
import { cast, rest, scene, you, type Play } from './score';

const keeper = cast('keeper', 'left', '守卷人');

const reading: Record<Witness['dao'], string> = {
  sword: '剑走到这儿得收。再进一分，门后那只手就保不住了。',
  alchemy: '炉盖不可合死。这一道缝，是给里头的人透气的。',
  formation: '这阵眼朝外。设阵的人，原是要叫人出得去。',
  body: '门是拿肩膀顶开的。你看，两边一高一低，换过人。',
  star: '众星都走齐了，偏等山下一扇窗。那家人今夜还没睡。',
  sect: '世上山门，等人来拜。这一扇，倒像是等人回来。',
  merchant: '两头都有磨痕。有人带东西上去，也有人捎东西下来。',
  free: '我在门外站过。里面的人一松手，外面才知道有多重。',
  polymath: '看着像阵，听着像炉。手放上去，门后竟有脉搏。',
};

// An earlier choice is an echo, never proof that two witnesses are one person.
function trace({ earlier }: Witness) {
  if (earlier.pool !== undefined && earlier.tomb !== undefined &&
      earlier.kiln !== undefined && earlier.ferry !== undefined) {
    const call = earlier.tomb === 0 ? '阿荻' : '姐';
    const trail = earlier.pool === 0 ? '循着鞋印走' : '认水里的梅';
    const shift = earlier.kiln === 0 ? '爹已睡了' : '今夜有人替';
    const lamp = earlier.ferry === 0 ? '灯在岸上' : '灯在船头';
    return '石卷浮出一行家书：「' + call + '，' + trail + '。' + shift + '。' + lamp + '。」';
  }
  if (earlier.ferry !== undefined) return earlier.ferry === 0 ?
    '你留在岸边的那盏灯，落进了浑仪外的一颗星里。' : '浑仪外一颗星来回轻晃，正合那盏船灯的步子。';
  if (earlier.kiln !== undefined) return earlier.kiln === 0 ?
    '石案下传来细小的鼾声。你在一座熄了火的炉前听过。' : '风过断柱，像你守过一更的那柄蒲扇，一来一回。';
  if (earlier.tomb !== undefined) return earlier.tomb === 0 ?
    '一道星光落在石上。若有一笔草字头，便像极了你刻过的「荻」字。' : '你在山里喊过的那个乳名，到了殿上，才回了最后一声。';
  if (earlier.pool !== undefined) return earlier.pool === 0 ?
    '一双小鞋印踩过石案。你曾在雪上，替它们留过一条路。' : '石卷上落了一瓣梅，遮住最后一行，像你当年扫平的雪。';
  return '山下一户人家吹了灯。殿上一颗星却亮了。';
}

const play: Play = (act, w) => {
  if (act === 'core') return scene('star', act, '天上一更', 'lantern', [
    rest(trace(w), 630),
    keeper('你看这座塔，像什么？', 'lamp'),
    you('像一根竖起来的门闩。'),
    keeper('巧了。我小时候，也这么答。', 'smile'),
    rest('守卷人将石卷推近。最末一行里，躺着块磨薄的更牌。'),
    keeper('牌上这个人，守了门。说好日落有人来替，天上偏没有日落。'),
    you('把名拓在这里，山下的人便知道该来替谁。'),
    keeper('若拿牌垫开门缝，回家的人自己就推得动。', 'lowered'),
    rest('朽木薄如一张纸。拓过便碎，垫在门下，字又要磨尽。', 740),
  ], '天上一更，人间多久？',
  ['留下名字，等山下有人读到。', '你照着拓印，把名字刻进石卷。天上没有日落。过了不知多久，有人提着一只食盒，来接下一更。'],
  ['垫开门缝，让归人不必再等。', '牌上的字磨掉了。门开了一线，远处的狗叫声传上来。门后有人笑道：「还养着呢。」']);

  const threshold = w.ascended ? '你走过天门。今儿个，把那双鞋转向山下试试。' :
    w.past ? '你门下的孩子，后来可曾替你开过门？' :
    w.array ? '你通阵法，倒替我瞧瞧。这旧约里，少了哪一道门？' :
    w.realm >= 6 ? '你如今也能开一座山门了。门上一道横，该怎么写？' :
    '元婴可以离身。留在门槛上的这双鞋，算是谁的？';
  return scene('star', act, '砚边雪', 'snow', [
    rest(w.earlier.star === 0 ? '碎木上铺着一层雪。接更的人在门外跺脚。' :
      '雪沿着垫开的门缝吹进来。门里门外，连成了一片白。'),
    keeper(threshold, 'lamp'),
    you(reading[w.dao], 'lowered', 510),
    rest('守卷人把砚台转过来。三道水痕，末一道缺了小小一角。', 610),
    keeper('当年有人把这卷书从门缝里递给我。嘱咐我，带到山下去。'),
    you('交给谁？'),
    keeper('说是，下雪天，有个人要来借一点墨。', 'smile', 660),
    rest(w.past ? '你想起前世收徒的那天。眼前这双手，也在等你点头。' :
      '一滴雪水落到砚心。他磨了许多年的墨，捏着笔却不知往哪儿落。', 710),
    keeper('这回磨墨的人有了。你说，我先做什么好？', 'lowered', 710),
  ], '殿外，雪正下得好。',
  ['把书留在山下，也把他的名字留下。', '他写下第一笔，忽然抬手擦了擦眼睛。「莫看。」你转过身。背后，笔尖在纸上走得又慢又郑重。'],
  ['把砚交给你。他也可以有一日空闲。', '他下了两级石阶，又跑回来问：「远不远？」你说不远。雪里两行脚印，一行朝山上来，一行朝山下去。']);
};

export default play;
