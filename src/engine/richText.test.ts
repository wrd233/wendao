import { expect, it } from 'vitest';
import { parseStoryRichText as parse, stripRichText, validateRichText } from './richText';

it('显式标记优先，连写和换行不丢字', () => {
  const s = '灵石 **剑**++HP +20%++--3枚--[[金丹]]。\n';
  expect(parse(s).map(p => p.tone)).toEqual(['plain','gold','gain','cost','trigger','plain']);
  expect(stripRichText(s)).toBe('灵石 剑HP +20%3枚金丹。\n');
  expect(validateRichText(s)).toEqual([]);
});
it.each(['不消耗','免耗','不会消耗','无需额外消耗','不需要花费','免消耗','不再扣除'])('%s 不标红', word => {
  expect(parse(word+' 100 灵石').some(p => p.tone === 'cost')).toBe(false);
});
it.each(['**未闭合','++','[[x','空-- --','[[]]','****',']]','**a++b++c**','[[a\nb]]'])('保留异常原文 %s', s => {
  expect(validateRichText(s).length).toBeGreaterThan(0);
  expect(stripRichText(s)).toBe(s);
});
it('逐段检查长文', () => {
  expect(validateRichText('**要点**\n'+'甲'.repeat(121))).toEqual([{code:'long-paragraph',index:7}]);
});
it('有符号大数、中英文和标点', () => {
  const s = 'HP −3.25％，消耗 1,234,567.8万灵石；剑伤+12.5%！-20';
  const p = parse(s);
  expect(p.map(x=>x.text).join('')).toBe(s);
  expect(p.filter(x=>x.tone==='cost').map(x=>x.text)).toEqual(['−3.25％','消耗','1,234,567.8万','-20']);
  expect(p).toContainEqual({text:'+12.5%',tone:'gain'});
  expect(parse(s,{autoHighlight:false})).toEqual([{text:s,tone:'plain'}]);
  expect(parse('')).toEqual([]);
});
