import type { RtsPoint } from './sectRts';

// Small enough to see the whole march without panning, even on a phone.
// This engraving is local to the lesson; it isn't in the campaign map registry.
export const LESSON_PEAKS = {
  home:   { name: '青玉主峰', x: 43, y: 93, troops: 32 },
  center: { name: '中路灵脉', x: 88, y: 24, troops: 0 },
  enemy:  { name: '朱砂主峰', x: 159, y: 91, troops: 24 },
} as const satisfies Record<string, RtsPoint & { name: string; troops: number }>;
export type LessonPeak = keyof typeof LESSON_PEAKS;
export const LESSON_ROADS = [
  ['home', 'center'], ['center', 'enemy'], ['home', 'enemy'],
] as const satisfies readonly (readonly [LessonPeak, LessonPeak])[];

export const LESSON_PAGES = {
  home:     ['识山势 · 一', '青玉是我方', '主峰每秒聚兵。峰上的数，便是能派出的弟子人数。'],
  center:   ['识山势 · 二', '灰白处，尚无主', '先拿下中路灵脉，两座山便能一道聚兵。'],
  enemy:    ['识山势 · 三', '朱砂是敌方', '上方长条比势头。夺尽敌峰就赢了，危急时可借阵势与法相翻盘。'],
  dispatch: ['第一令', '抢占中脉', '从青玉主峰拖到中脉，派半数弟子出发。也可先点主峰，再点中脉。'],
  capture:  ['第一令', '沿溪入山', '看青光行至峰顶。等孤峰转青，它便是我们的了。'],
  counter:  ['第二令', '山那头，旗动了', '中脉已在聚兵。敌军出山，等他们走到半途。'],
  skill:    ['第二令', '半渡而击', '战局已暂歇。点「法相降临」，唤水击退来敌，守住中脉。'],
  repel:    ['第二令', '沧澜倒卷', '来敌折兵，脚步也慢了一半。援兵有了喘息之机。'],
  surround: ['第三令', '两路合围', '从两座青峰各拖一次到敌峰。两路齐发，让守军首尾难顾。'],
  siege:    ['第三令', '双剑出鞘', '两路相继抵达，守军首尾难顾。这便是合围破防。'],
  victory:  ['山河初捷', '一脉点起万家灯', '实战夺脉可得香火与灵石，精进宗道。此番练手，不计得失。'],
  retry:    ['整队', '山色未定', '弟子已回山。再来一回，先守中脉，再合围。'],
} as const;
export type LessonPage = keyof typeof LESSON_PAGES;
