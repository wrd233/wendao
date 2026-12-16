import type { TiandaoBeat, TiandaoExpression, TiandaoMood, TiandaoPortrait, TiandaoScene } from './tiandaoSchema';

// Names and visual roles only: casting a portrait confers no student identity,
// meeting, friendship or knowledge. Keep these out of the synchronous save reader.
export const PORTRAIT_NAMES: Record<TiandaoPortrait, string> = {
  keeper: '守卷人', 'liu-tingchao': '柳听潮', 'lu-qinghe': '陆青禾', 'lu-qingsong': '陆青松',
  'lantern-keeper': '灯铺掌柜', 'ferryman-guest': '斗笠客', qingxuan: '清玄', asheng: '阿生',
  zhiyao: '芷药', traveler: '山中过客', xiaoman: '小满', yunxiu: '云岫',
};
export const PORTRAIT_TITLES: Record<TiandaoPortrait, string> = {
  keeper: '山门引路人', 'liu-tingchao': '夜渡船家', 'lu-qinghe': '北岸采药翁', 'lu-qingsong': '听松小剑客',
  'lantern-keeper': '糊灯铺', 'ferryman-guest': '夜渡旧客', qingxuan: '伞下护药', asheng: '负水过岭',
  zhiyao: '炉边问药', traveler: '山道行人', xiaoman: '糊灯铺学徒', yunxiu: '游方道姑',
};

export const SCENE_NAMES = {
  mist: '江雾', lantern: '孤灯', rain: '夜雨', snow: '落雪', blade: '孤锋', incense: '炉香',
} satisfies Record<TiandaoMood, string>;
export const EXPRESSION_NAMES = {
  still: '静默', lowered: '低眉', smile: '一笑', sword: '持剑', lamp: '执灯',
} satisfies Record<TiandaoExpression, string>;

const actors = new Map<string, TiandaoPortrait>([
  ...Object.entries(PORTRAIT_NAMES).map(([id, name]) => [name, id as TiandaoPortrait] as const),
  ['糊灯铺的小满', 'xiaoman'], ['夜渡旧客', 'ferryman-guest'], ['包船客', 'ferryman-guest'],
  ['糊灯铺掌柜', 'lantern-keeper'],
]);
const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
const stop = /[。？！!?；;…]/u;
const closing = /[。？！!?；;…．.」』”’）】》〉"')]/u;
const breath = /[，、：,:\s]/u;

/** In old letters a line break already marks an intentional rest. Keep the
 * closing quote with its sentence. Long prose looks for a comma, then breaks
 * between graphemes, keeping a few words for the next screen. Never truncate. */
function* phrases(line: string) {
  const chars = graphemes ? Array.from(graphemes.segment(line), x => x.segment) : Array.from(line);
  let start = 0;
  while (start < chars.length) {
    let end = start;
    let soft = start;
    while (end < chars.length && end - start < 42) {
      const character = chars[end++];
      if (breath.test(character)) soft = end;
      if (stop.test(character) || (character === '.' && !/\d/u.test(chars[end] ?? ''))) {
        while (end < chars.length && end - start < 42 && closing.test(chars[end])) end++;
        break;
      }
    }
    if (end - start === 42 && end < chars.length && !closing.test(chars[end - 1])) {
      if (soft - start >= 14) end = soft;
      else if (chars.length - end < 6) end = chars.length - 6;
      while (end > start + 1 && (closing.test(chars[end]) || breath.test(chars[end]) ||
        /[「『“‘（【《〈]/u.test(chars[end - 1]))) end--;
    }
    const text = chars.slice(start, end).join('').trim();
    if (text) yield text;
    start = end;
  }
}

/** A legacy body is the correspondent's letter, not a dialogue parser.
 * Do not guess the identity of a stranger quoted inside it. */
export function splitTiandaoBeats(body: string, speaker?: string, portrait?: TiandaoPortrait): TiandaoBeat[] {
  const beats: TiandaoBeat[] = [];
  for (const line of body.split('\n')) {
    for (const text of phrases(line)) {
      const beat: TiandaoBeat = { text };
      if (speaker) {
        beat.speaker = speaker;
        if (portrait) {
          beat.portrait = portrait;
          beat.side = 'center';
          beat.mood = /[？?…]/u.test(text) ? 'lowered' : 'still';
        }
      }
      beats.push(beat);
    }
  }
  return beats;
}

/** Projection only. Neither generated beats nor stage progress go into a save.
 * Give callers detached values even when the source came from a frozen shelf. */
export function sceneBeats(scene: Pick<TiandaoScene, 'body' | 'from' | 'beats'>): TiandaoBeat[] {
  return scene.beats?.map(beat => ({ ...beat })) ??
    splitTiandaoBeats(scene.body, scene.from, actors.get(scene.from));
}
