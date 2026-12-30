import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../../data/glossary';
import { GlossaryProvider } from './GlossaryContext';
import { parseRichRuleText, RichRuleText } from './RichRuleText';
import { TermText } from './TermText';

describe('重点只添颜色，不改原话', () => {
  it('数值与门槛鎏金，得失异色，按钮名只作指路', () => {
    const source = '消耗1,200灵气，达到3阶解锁「剑格」，伤害×1.5，攻速+12.5%。';
    const parts = parseRichRuleText(source);
    expect(parts.filter(p => p.tone !== 'plain')).toEqual([
      { text: '消耗', tone: 'cost' }, { text: '1,200', tone: 'number' },
      { text: '3', tone: 'number' }, { text: '解锁', tone: 'gain' },
      { text: '「剑格」', tone: 'action' }, { text: '×1.5', tone: 'number' },
      { text: '+12.5%', tone: 'number' },
    ]);
    expect(parts.map(p => p.text).join('')).toBe(source);
  });

  it('不把免费、减耗标成代价，也不把尚未解锁说成增益', () => {
    const parts = parseRichRuleText('不消耗，降低消耗，尚未解锁，有风险。需 10，还差 3。');
    expect(parts.filter(p => p.tone === 'cost').map(p => p.text)).toEqual(['未解锁', '风险', '需', '还差']);
    expect(parts.filter(p => p.tone === 'gain').map(p => p.text)).toEqual(['不消耗', '降低消耗']);
  });

  it('所有解释都点明重点，正文仍是可读可复制的原句', () => {
    for (const { summary, howToGain } of Object.values(GLOSSARY)) {
      expect(parseRichRuleText(summary).some(part => part.tone !== 'plain'), summary).toBe(true);
      const line = summary + ' ' + howToGain;
      const html = renderToStaticMarkup(<RichRuleText text={line} />);
      expect(html.replace(/<[^>]+>/g, '')).toBe(line);
      expect(html).not.toMatch(/aria-hidden|aria-label|<button|tabindex/);
    }
  });

  it('保留零值、负号和标点；显式指定得失时不再叠第二种颜色', () => {
    expect(renderToStaticMarkup(<RichRuleText text={0} />)).toContain('data-rule="number">0');
    const html = renderToStaticMarkup(<RichRuleText tone="cost">−18%</RichRuleText>);
    expect(html).toContain('data-rule="cost">−18%');
    expect(html).not.toContain('data-rule="number"');
    expect(renderToStaticMarkup(<RichRuleText tone="plain">1,2</RichRuleText>)).toBe('1,2');
    expect(parseRichRuleText('1,2').map(part => part.text)).toEqual(['1', ',', '2']);
  });

  it('不解释任意标记，也不把纯文本或换行吞掉', () => {
    const line = ' 🪷 雨停了。\n';
    expect(renderToStaticMarkup(<RichRuleText>{line}</RichRuleText>)).toBe(line);
    expect(renderToStaticMarkup(<RichRuleText text="<b>3</b>" />)).not.toContain('<b>');
    expect(parseRichRuleText('')).toEqual([]);
  });

  it('保留原词条入口，交互卡内不嵌套按钮', () => {
    const line = '灵力淬体提高根骨3点。';
    const html = renderToStaticMarkup(<GlossaryProvider onNavigate={() => {}} onOpenSheet={() => {}}>
      <TermText text={line} interactiveParent />
    </GlossaryProvider>);
    expect(html).not.toContain('<button');
    expect(html).toContain('data-glossary-term="temperBody"');
    expect(html).toContain('data-glossary-term="physique"');
    expect(html).toContain('data-rule="gain"');
    expect(html).toContain('data-rule="number"');
    expect(html.replace(/<[^>]+>/g, '')).toBe(line);
  });
});
