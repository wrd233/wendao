import { describe, expect, it } from 'vitest';
import { sealLines } from './seal';

const measure = (text: string) => Array.from(text).length;

describe('长生印排字', () => {
  it('不让开引号落在行末，也不把句点、收引号留在行首', () => {
    const copy = '归时见「青禾」二字。';
    const lines = sealLines(copy, measure, 4);
    expect(lines).toEqual(['归时见', '「青禾」', '二字。']);
    expect(lines.join('')).toBe(copy);
  });
  it('不拆生僻字、合字或家族符号，按本机字宽回行', () => {
    const text = '𠮷月e\u0301下👩‍👧‍👦。';
    const lines = sealLines(text, measure, 2);
    expect(lines.join('')).toBe(text);
    expect(lines).toContain('e\u0301');
    expect(lines).toContain('👩‍👧‍👦');
    expect(sealLines('月下_W', s => s.includes('W') ? s.length + 2 : s.length, 4)).toEqual(['月下_', 'W']);
  });
  it('极窄可进，空字无行', () => {
    expect(sealLines('一石。', measure, 0)).toEqual(['一', '石', '。']);
    expect(sealLines('', measure, 10)).toEqual([]);
  });
  it('能整名换行时不拆题名，段尾不只余一字加句号', () => {
    const copy = '丹房有一卷旧方《听雨消寒》，后来传给清玄。';
    const names = sealLines(copy, measure, 11);
    expect(names.join('')).toBe(copy);
    expect(names.some(s => s.includes('《听雨消寒》'))).toBe(true);
    const ending = '初入山，以剑问道，修至化神尊者。';
    const rows = sealLines(ending, measure, 14);
    expect(rows.join('')).toBe(ending);
    expect(rows.at(-1)).toBe('修至化神尊者。');
    expect(rows.every(s => measure(s) <= 14)).toBe(true);
  });
});
