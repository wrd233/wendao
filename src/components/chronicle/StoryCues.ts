import { lifeLabel, numeral, yearLabel } from '../../engine/chronicle/chronology';
import type { Echo, Persona, Student } from '../../engine/chronicle/livesTypes';
import { splitTiandaoBeats } from '../../engine/chronicle/tiandaoBeats';
import type { TiandaoLetter, TiandaoBeat, TiandaoExpression, TiandaoMood } from '../../engine/chronicle/tiandaoProtocol';

/** These scenes dress a live encounter. Only the original lives/letter actions
 * have authority to admit, advise, transfer a gift or learn a variant. */
export interface Direction {
  title: string;
  subtitle: string;
  mood: TiandaoMood;
  beats: TiandaoBeat[];
  setting?: 'mountain';
  memory?: 'absent' | 'aged';
}

type Actor = Pick<Student, 'persona' | 'name'>;
const skies: Record<Persona, TiandaoMood> = { qingxuan: 'rain', asheng: 'mist', zhiyao: 'incense' };
const voice = (p: Actor, text: string, mood: TiandaoExpression, pause = 350): TiandaoBeat =>
  ({ speaker: p.name, portrait: p.persona, side: 'center', mood, text, pause });
const you = (text: string): TiandaoBeat => ({ speaker: '你', text, pause: 260 });

export function audience(p: Student): Direction {
  const lines: Record<Persona, TiandaoBeat[]> = {
    qingxuan: [
      you('来学剑，倒不怕剑生锈？'),
      voice(p, '锈了，我会磨。', 'smile'),
      voice(p, '方子上要是洇掉一个字，我就不敢抓药了。', 'lowered', 640),
    ],
    asheng: [
      you('等你挑得动一座山，又怎样？'),
      voice(p, '不挑山。', 'still'),
      voice(p, '来时是爹背我。下回，换我背他上来看日出。', 'smile', 650),
    ],
    zhiyao: [
      you('一颗丹，值得么？'),
      voice(p, '我在药铺门口坐过一天。', 'lowered'),
      voice(p, '有个人把钱数了三遍。数到关门，也没进去。', 'still'),
      voice(p, '要是能少用一味贵药呢？', 'lamp', 660),
    ],
  };
  return {
    setting: 'mountain', title: p.name, subtitle: '山门来客 · ' + numeral(p.age) + '岁',
    mood: p.persona === 'qingxuan' ? 'blade' : skies[p.persona],
    beats: [{ text: p.opening, pause: 420 }, ...lines[p.persona]],
  };
}

export function counsel(paper: TiandaoLetter): Direction {
  // Keep the engine's precise current letter, including a lesson, a gift,
  // a named formula or the difference between one morning and thirty years.
  const who = paper.beats[0]?.portrait;
  const mood = who === 'zhiyao' ? 'incense' : who === 'asheng' ? 'mist' : 'lantern';
  return {
    title: paper.title, subtitle: paper.from + '来信', mood, ...(who === 'asheng' && { setting: 'mountain' as const }),
    beats: paper.beats.map((beat, index) => index === paper.beats.length - 1
      ? { ...beat, mood: 'lowered', pause: 780 }
      : beat),
  };
}

// The paper keeps its wording; a four-character clause, e.g. 不添药。,
// needs a breath, not a swipe. Called only for a single speaker/paragraph.
function phrasing(line: string, speaker?: string, portrait?: Persona) {
  const turns: TiandaoBeat[] = [];
  for (const beat of splitTiandaoBeats(line, speaker, portrait)) {
    const prev = turns.at(-1);
    if (prev && Math.min(prev.text.length, beat.text.length) <= 8 && prev.text.length + beat.text.length <= 27) {
      prev.text += beat.text;
    } else turns.push(beat);
  }
  return turns;
}

export function answerSheet(p: Student): Direction {
  const beats = phrasing(p.reply ?? '', p.name, p.persona);
  if (p.form) beats.push({ text: '翻到纸背，寥寥几笔。旁边题着「' + p.form + '」。', pause: 620 });
  return { setting: 'mountain', title: p.name + '的回书', subtitle: '飞鸿归山', mood: skies[p.persona], beats };
}

const recognition: Record<Persona, string> = {
  qingxuan: '他一低头，白发垂下来。你又看见当年那柄淋湿的剑。',
  asheng: '白发落在肩头。他一偏肩，你又听见桶里那块石头响。',
  zhiyao: '她抬手拢了拢白发。你记得那只手腕，缠过一圈湿布。',
};

export function reunion(e: Echo): Direction {
  const p = e.student;
  const when = yearLabel(e.met ?? e.occurred) + (e.dead ? '展信' : '重逢');
  // An absent person never speaks as if standing there. A living one no
  // longer calls the player “师父” unless the original text actually says so.
  const heard = phrasing(e.voice, p.name + (e.dead ? '的遗札' : ''), p.persona);
  const beats = phrasing(e.opening);
  // The living pupil is old. Let the present play on an empty stage first;
  // only the voice brings back a glimpse of the day of admission.
  beats.push({ text: e.dead ? '折痕处，纸已起毛。这封信拆了又折，折了又拆。' : recognition[p.persona], pause: 860 });
  return {
    title: e.dead ? p.name + '的未寄遗札' : p.name + ' · 入门旧影',
    subtitle: e.dead ? lifeLabel(p.life) + '门下 · ' + when : when + ' · 已是' + numeral(e.age) + '岁',
    mood: e.dead ? 'snow' : e.form === '分灯' ? 'lantern' : skies[p.persona],
    memory: e.dead ? 'absent' : 'aged', setting: 'mountain',
    beats: [...beats, ...heard.map((beat, i): TiandaoBeat => i === heard.length - 1
      ? { ...beat, mood: e.dead ? 'lowered' : 'smile', pause: 670 }
      : beat)],
  };
}

export function parting(p: Actor, bequest: string | undefined, interval: string): Direction {
  const lines: Record<Persona, TiandaoBeat[]> = {
    qingxuan: [
      voice(p, '伞还在门后，您带上。', 'lowered'),
      you('留着罢。'),
      voice(p, '是。还会有人冒雨上山。', 'still', 670),
    ],
    asheng: [
      voice(p, '师父，我送您到哪儿？', 'still'),
      you('就到这一级。'),
      voice(p, '那我在这儿站一会儿。好记住是哪一级。', 'lowered', 650),
    ],
    zhiyao: [
      voice(p, '这回，您肯等到开炉么？', 'lamp'),
      { text: '炉中一响。她没去看。', pause: 650 },
      voice(p, '那我把火再收小些。', 'lowered', 630),
    ],
  };
  return {
    setting: 'mountain', title: '辞山', subtitle: '临行 · ' + p.name, mood: skies[p.persona],
    beats: [
      { text: bequest ? '临行那日，你把' + bequest + '留给了' + p.name + '。' : '临行那日，石阶下有人向你一揖。' },
      ...lines[p.persona],
      { text: '再睁眼，人间已过' + interval + '。', pause: 800 },
    ],
  };
}
