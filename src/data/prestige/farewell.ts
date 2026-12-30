import type { Pupil } from '../../engine/chronicle/livesTypes';
import type { TiandaoBeat, TiandaoExpression, TiandaoMood, TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';

/** The walk to the water ends before the boat casts off. Nothing in the
 * dialogue can award a keepsake or imply that a promise has been carried out. */
export interface FerryCast {
  sect: string;
  students: readonly Pick<Pupil, 'name' | 'id' | 'persona'>[];
  swordTier: number;
  gift?: { id: string; name: string };
}

interface FarewellScene {
  title: string;
  portrait: TiandaoPortrait;
  mood: TiandaoMood;
  beats: TiandaoBeat[];
}

function voice(speaker: string, portrait: TiandaoPortrait) {
  return (text: string, mood: TiandaoExpression, pause = 450): TiandaoBeat =>
    ({ speaker, portrait, side: 'left', mood, text, pause });
}

export function departingScene({ sect, students, swordTier, gift }: FerryCast): FarewellScene {
  const first = students[0];
  if (first) {
    const pupil = voice(first.name, first.persona);
    const recipient = gift && students.find(p => p.id === gift.id);
    const promise = gift && recipient
      ? recipient === first ? gift.name + '，我会好好用的。不供着。'
        : gift.name + '，我会替您捎给' + recipient.name + '。'
      : '往后下雨，我会记得把廊下的鞋往里挪一挪。';
    return {
      title: '半袖秋', portrait: first.persona, mood: 'mist',
      beats: [
        { text: '水漫过第二级石阶。你和' + first.name + '并肩站着，谁也没往上退。' },
        pupil('师父，船来了。', 'still'),
        { speaker: '你', text: '今日这船，倒来得早。' },
        { text: '船家又敲了一回舷。行囊上的结，已经打了两遍。', pause: 800 },
        pupil(promise, 'lowered'),
        { speaker: '你', text: '好。回吧，别送了。' },
        pupil('那……您倒松一松手。', 'smile', 950),
        { text: '你这才低下头。手心里还攥着徒弟的半幅衣袖。', pause: 1200 },
      ],
    };
  }
  if (sect) {
    const visitor = voice('阿生', 'asheng');
    return {
      title: '一担江水', portrait: 'asheng', mood: 'mist',
      beats: [
        { text: '阿生挑着一担空桶，在渡头等你。' },
        visitor('去' + sect + '，是走东边那条小路么？', 'still'),
        { speaker: '你', text: '是。山上有泉，何苦从江边挑水？' },
        visitor('有人说，今夜山里要煮一壶送行茶。', 'smile'),
        { text: '他舀了半桶江水，想了想，又舀去了半瓢。' },
        visitor('留一半，添山上的泉。', 'lowered'),
        { text: '你望见他肩头那一轮月，晃晃悠悠，往山门去了。', pause: 1100 },
      ],
    };
  }
  // The sword school calls the fifth step mastery. Old peaks do not speak
  // for this life: use the attained tier, not the across-life high-water mark.
  if (swordTier >= 5) {
    const swordsman = voice('陆青松', 'lu-qingsong');
    return {
      title: '隔舷', portrait: 'lu-qingsong', mood: 'blade',
      beats: [
        { text: '送行的人散了。陆青松还立在埠头，剑没出鞘。' },
        swordsman('临别，能不能再听一声？', 'sword'),
        { speaker: '你', text: '船里有人睡着了。' },
        { text: '陆青松蹲下身，用鞘尾极轻地碰了一下船舷。' },
        { text: '笃。你屈起指节，从里头回了一声。', pause: 950 },
        swordsman('成了。下回认人，便用这个。', 'smile'),
        { text: '隔着一层薄薄的船板，两只手都还搁在原处。', pause: 1100 },
      ],
    };
  }

  const keeper = voice('守卷人', 'keeper');
  return {
    title: '灯分两岸', portrait: 'keeper', mood: 'lantern',
    beats: [
      { text: '江雾合拢。守卷人摘下檐前的灯，递给你。' },
      keeper('提低些。照得见下一步就好。', 'lamp'),
      { speaker: '你', text: '我提走了，后来的人怎么认得渡口？' },
      { text: '他挑起纸罩，就着你的灯火，点亮了另一盏。', pause: 700 },
      keeper('这一盏，留给后来的人。', 'still'),
      { speaker: '你', text: '要是我也认不得了呢？' },
      keeper('那就再来借一回火。', 'smile', 900),
      { text: '风过苇梢。两盏灯在水里，轻轻碰了一碰。', pause: 1100 },
    ],
  };
}
