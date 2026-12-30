import { describe, expect, it } from 'vitest';
import type { GameState } from '../../types/game';
import { resetMortalLife } from '../prestigeEngine';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { openBook } from './biography';
import { numeral, yearLabel } from './chronology';
import { actLives, readLives, type LivesAction } from './lives';
import { livesOf } from './livesClock';
import { installTiandao, pendingTiandao, answerTiandao } from './tiandaoProtocol';
import atFerry from '../../../docs/development/V8-04/samples/reed-letter.json';

const fresh = () => createInitialState(4);
const id = '1:qingxuan';
const sword = 'relic_cloud_sword';
const recipe = 'qi_gathering_pill';

function doIt(s: GameState, ...actions: LivesAction[]): GameState {
  return actions.reduce((prev, action) => {
    const change = actLives(prev, action);
    expect(change, action.type).not.toBeNull();
    return { ...prev, ...change };
  }, s);
}

function firstLife() {
  const s = fresh();
  return doIt({
    ...s, realmIndex: 6, lifeDoctrine: 'sword', sect: { ...s.sect, name: '青石门' },
    lifeManualTowerWave: 20, ownedRelics: [...s.ownedRelics, sword],
    relicInscriptions: { [sword]: { id: 'storm_etch', tierId: 'silver' } },
    alchemy: { ...s.alchemy, mastered: { [recipe]: 'gentle' },
      signatures: { [recipe]: { name: '松下雪', note: 'clear' } } },
  },
  { type: 'admit', id },
  { type: 'teach', id, item: 'tech_qingyun_sword' },
  { type: 'gift', id, item: sword },
  { type: 'recipe', id, item: recipe },
  { type: 'choose', id, choice: 'free' },
  { type: 'reply', id },
  { type: 'plan', plan: { sect: true, recipe } });
}
const reborn = (s: GameState): GameState =>
  ({ ...resetMortalLife(s, fresh(), null, 1), pendingDestinyChoices: [] });

describe('长生录 · 只记亲历与已知', () => {
  it('年款不漏十位，万年以上逐位写，起首作元年', () => {
    expect([10, 11, 101, 110, 1001, 1010, 1019, 1110, 12048].map(numeral))
      .toEqual(['十','十一','一百零一','一百一十','一千零一','一千零一十','一千零一十九','一千一百一十','一二〇四八']);
    expect(yearLabel(1)).toBe('元年');
  });
  it('空卷无徒无旧物；旧存档未载天地年月，不用现实日期杜撰', () => {
    const seed = fresh();
    const ink = openBook(seed);
    expect(ink.people).toEqual([]);
    expect(ink.objects).toEqual([]);
    expect(ink.pages).toHaveLength(1);
    const legacy = { ...reborn(firstLife()), lives: undefined };
    const earlier = openBook(legacy);
    expect(earlier.pages.map(p => p.label)).toEqual(['第一世','第二世']);
    expect(earlier.pages[0].period).toBe('旧卷 · 纪年佚');
    expect(JSON.stringify(earlier.pages[0])).not.toMatch(/清玄|赠剑|重逢|松下雪|1970/);
  });
  it('只据该世亲登与已证之王，不把历世最高偷换成本世战果', () => {
    const s = firstLife();
    s.towerPeakWave = s.bestTowerWave = 1000;
    const prose = openBook(s).pages[0].paragraphs.join('');
    expect(prose).toMatch(/二十层/);
    expect(prose).not.toMatch(/山外人|青岚狼母|千层/);
    s.lives = { ...livesOf(s), kingFloor: 20 };
    expect(openBook(s).pages[0].paragraphs.join('')).toContain('青岚狼母');
  });
  it('已传的方不改名，见旧剑不算取回；见、知、学分开，翻卷不改存档', () => {
    const s = firstLife();
    const before = serializeSave(s, 4);
    const first = openBook(s);
    expect(first.pages[0].paragraphs.join('')).toMatch(/清玄.*青云御剑诀.*冰霜流云剑.*松下雪/);
    expect(serializeSave(s, 4)).toBe(before);
    const next = reborn(s);
    expect(openBook(next).pages[1].paragraphs.join('')).not.toMatch(/自拟|清玄/);
    const es = readLives(next).echoes[0];
    expect(JSON.stringify(openBook(next))).not.toContain(es.form);
    const met = doIt(next, { type: 'visit', id: es.id });
    const seen = openBook(met);
    expect(seen.pages[0].postscript).toMatch(/后记.*清玄/);
    expect(seen.pages[1].paragraphs.join('')).not.toContain('学来');
    expect(seen.objects.find(p => p.title === '冰霜流云剑')).toMatchObject({
      life: 1, year: 1, laterLife: 2, later: expect.stringContaining('暴击落雷'),
    });
    expect(seen.lands.find(p => p.title === es.place)?.later).toMatch(/三十八年.*六十二年/);
    const learned = doIt(met, { type: 'learn', id: es.id });
    expect(openBook(learned).pages[1].paragraphs.join('')).toContain(es.form);
    expect(learned.ownedRelics).not.toContain(sword);
    expect(openBook(parseSave(serializeSave(learned, 4), 4)!)).toEqual(openBook(learned));
  });
  it('先见白发故人，再读遗札，不能把同一招写成学了两遍', () => {
    const s = reborn(firstLife());
    const learned = doIt(s, { type:'visit', id }, { type:'learn', id });
    const late = reborn(learned);
    const note = readLives(late).echoes.find(e => e.dead)!;
    expect(note).toBeDefined();
    const after = doIt(late, { type:'visit', id:note.id });
    const book = openBook(after);
    expect(book.pages[2].paragraphs.join('')).toContain('未曾寄出');
    expect(book.pages[2].paragraphs.join('')).not.toContain('学来');
    expect(book.people[0].later?.split('我所学').length).toBe(2);
  });
  it('从客卷读到的文字另署出处，未选分支与草稿不入小传', () => {
    const s = fresh();
    const installed = { ...s, ...installTiandao(s, JSON.stringify(atFerry)).patch };
    expect(openBook(installed)).toEqual(openBook(s));
    const chosen = { ...installed, ...answerTiandao(installed, pendingTiandao(installed)!.token, 'dark').patch };
    const result = openBook(chosen);
    expect(result.lands.some(l => l.title.startsWith('客卷·') && l.text.includes('移灯下游'))).toBe(true);
    expect(result.pages).toEqual(openBook(s).pages);
    expect(result.people).toEqual([]);
  });
  it('同世重逢与另一封遗札均入小传，旧剑先于山门，未访时不泄露信文', () => {
    const atGate = firstLife();
    const other = '1:asheng';
    const item = 'relic_silk_sword';
    const parting = doIt({ ...atGate, ownedRelics: [...atGate.ownedRelics, item] },
      { type: 'admit', id: other },
      { type: 'plan', plan: { sect: true, recipe, gift: { id: other, item } } });
    const arrived = doIt(reborn(parting), { type: 'visit', id }, { type: 'learn', id });
    const note = readLives(arrived).echoes.find(e => e.dead && e.student.id === other)!;
    expect(note.occurred).toBe(49);
    expect(JSON.stringify(openBook(arrived))).not.toContain(note.voice);
    const read = openBook(doIt(arrived, { type: 'visit', id: note.id }));
    const lines = read.pages[1].paragraphs.join('');
    expect(lines).toMatch(/清玄.*分灯.*阿生/);
    expect(lines).toContain(note.voice);
    expect(lines).toContain(note.place);
    expect(lines).not.toContain('青石下');
    expect(read.objects.slice(0,2).map(g => g.title)).toEqual(['冰霜流云剑','流光细剑']);
    expect(read.objects[0].text).toMatch(/来处未记.*清玄/);
    expect(read.objects[1].later).toContain('北崖故居');
    expect(read.pages[1].period).toBe('六十二年');
    expect(lines).not.toContain('六十二年');
  });
  it('客卷同一幕写山河、结茶友只成一笔；客札不冒充旧日师徒', () => {
    const s = fresh();
    const installed = { ...s, ...installTiandao(s, JSON.stringify(atFerry)).patch };
    const keep = { ...installed, ...answerTiandao(installed, pendingTiandao(installed)!.token, 'keep').patch };
    const tea = { ...keep, ...answerTiandao(keep, pendingTiandao(keep)!.token, 'tea').patch };
    const book = openBook(tea);
    const note = book.lands.filter(e => e.title === '客卷·竹篙上的水痕');
    expect(note).toHaveLength(1);
    expect(note[0].text).toContain('半瓮江心的水');
    expect(note[0].text).toContain('茶友');
    expect(book.people[0]).toMatchObject({ title:'客札·渡娘', subtitle:'茶友' });
    expect(book.pages).toEqual(openBook(s).pages);
  });
});
