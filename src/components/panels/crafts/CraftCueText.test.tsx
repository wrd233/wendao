import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CraftCueText } from './CraftCueText';

it('交易短句只给数、益、险、动作着色，保留原文阅读顺序且不增加交互节点', () => {
  const html = render(<>
    交出<CraftCueText kind="number">{24}</CraftCueText>青灵草，
    <CraftCueText kind="benefit">增交情</CraftCueText>，
    <CraftCueText kind="risk">耗一份</CraftCueText>。
    <CraftCueText kind="action">换宝</CraftCueText>
  </>);
  expect(html.replace(/<[^>]+>/g, '')).toBe('交出24青灵草，增交情，耗一份。换宝');
  expect(html.match(/data-craft-cue=/g)).toHaveLength(4);
  expect(html).toMatch(/data-craft-cue="number"[^>]*--craft-gold[^>]*tabular-nums/);
  expect(html).toMatch(/data-craft-cue="benefit"[^>]*--craft-jade/);
  expect(html).toMatch(/data-craft-cue="risk"[^>]*--craft-red/);
  expect(html).toMatch(/data-craft-cue="action"[^>]*border-radius/);
  expect(html).not.toMatch(/animation|<button|tabindex/i);
});

it('零数量照实显示，玩家命名不作标签解释', () => {
  expect(render(<CraftCueText kind="number">{0}</CraftCueText>)).toContain('>0</span>');
  expect(render(<CraftCueText kind="action">{'<旧炉>'}</CraftCueText>)).toContain('&lt;旧炉&gt;');
});
