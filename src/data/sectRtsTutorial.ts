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
  home:     ['识山势 · 一', '青玉是我方', '檐下是守山人数。主峰会不断添兵。'],
  center:   ['识山势 · 二', '灰白处，尚无主', '先拿下中路灵脉，两座山便能一道聚兵。'],
  enemy:    ['识山势 · 三', '朱砂是敌方', '上方青红两色比势头。夺尽敌峰，这一脉便归我们。'],
  dispatch: ['第一令', '抢占中脉', '按住青玉主峰，拖到中脉松手。也可依次点两峰。'],
  capture:  ['第一令', '沿溪入山', '看弟子沿石阶上山。待旗转青，中脉就归我们。'],
  counter:  ['第二令', '山那头，旗动了', '敌军下山了。看青玉主峰如何送来援兵。'],
  skill:    ['第四令', '半渡而击', '趁敌半渡，唤水护住中脉。点「法相降临」。'],
  repel:    ['第四令', '沧澜倒卷', '来敌折兵，脚步也慢了一半。援兵有了喘息之机。'],
  surround: ['第五令', '一笔合围', '从青玉主峰划过中脉。别松手，一直拖到朱砂主峰。'],
  siege:    ['第五令', '双剑出鞘', '两路相继抵达，守军首尾难顾。这便是合围破防。'],
  victory:  ['山河初捷', '一脉点起万家灯', '实战夺脉可得香火与灵石。此番练手，不计得失。'],
  retry:    ['整队', '山色未定', '弟子已回山。再来一回，先守中脉，再合围。'],
} as const;
export type LessonPage = keyof typeof LESSON_PAGES;

// These are pauses *within* the march, not new simulation states.
export const LESSON_GATES = {
  openRally:   ['第二令', '接上后援', '中脉已定。轻点青玉主峰，唤出莲花令。'],
  rally:       ['第二令', '留七分，援前山', '点「集结」，兵过七成便送出余兵。实战需宗道三阶。'],
  rallyTarget: ['第二令', '援兵往哪走？', '轻点中路灵脉。此后不必分心，后山自会派兵。'],
  openUpgrade: ['第三令', '援兵已出山', '再点青玉主峰。趁援兵在路上，扩一扩后方的营。'],
  upgrade:     ['第三令', '小亭起重檐', '点「升阶」，拨人筑殿。眼下守军少些，往后聚兵更快。'],
} as const;
export type LessonGate = keyof typeof LESSON_GATES;
