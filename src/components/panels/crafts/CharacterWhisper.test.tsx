import { renderToStaticMarkup as render } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gatheringView } from '../../../engine/gatheringEngine';
import { createInitialState } from '../../../engine/saveEngine';
import type { GameState } from '../../../types/game';
import Gathering from '../market/Gathering';
import { CharacterWhisper } from './CharacterWhisper';
import { bindWhisper, whisperPosition } from './whisper';

const stand = vi.hoisted(() => ({ state: null as GameState | null }));
vi.mock('../../../store/worldStore', () => ({
  useWorldStore: (select?: (state: GameState) => unknown) => select ? select(stand.state!) : stand.state,
}));

afterEach(() => { vi.restoreAllMocks(); });

describe('人物轻语 · 交易不夹台词', () => {
  it('未点时只渲染可聚焦的立绘，不把台词藏进标题或读屏标签', () => {
    const line = '船工起得早，赶不上开城门。匀些青灵草给我？';
    const html = render(<CharacterWhisper name="陆青禾" text={line}><i>茶</i></CharacterWhisper>);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="听陆青禾闲话"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain(line);
    expect(html).not.toContain('data-character-whisper');
  });

  it('雅集实页初访、再逢与换后只见交易，不预渲染对话与谢词', () => {
    const now = 1_790_000_000_000;
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const state = createInitialState(now);
    stand.state = state;
    state.unlockedSystems = ['market'];
    state.herbs.green_spirit_grass = 48;
    const { session } = gatheringView(state, now);
    for (const visit of ['初逢', '旧识', '已换']) {
      if (visit !== '初逢') state.bazaar.gathering = {
        session, embers: 0, favor: { herbalist: 1 }, invitations: {},
        exchanged: visit === '已换' ? { herbalist: '听风剑阁图纸' } : {},
      };
      const merchant = gatheringView(state, now).merchants[0];
      const html = render(<Gathering />);
      expect(html).toContain(merchant.name);
      expect(html).toContain('data-whisper-trigger');
      expect(html).not.toContain(merchant.line);
      expect(html).not.toContain('北岸早船缺药');
      expect(html).not.toContain('天没亮也有药吃了');
      expect(html).not.toContain('data-character-whisper');
      if (visit === '已换') expect(html).toContain('data-gathering="receipt"');
      else {
        expect(html).toContain('青灵草');
        expect(html).toContain('data-gathering="trade"');
      }
    }
  });

  it('同一按钮轻点展开、再点关闭，Esc 只收闲话而不让整座仙坊退场', () => {
    const root = new EventTarget(), portrait = new EventTarget();
    const history: boolean[] = [];
    const dispose = bindWhisper(portrait, root, () => null, value => history.push(value));
    const click = () => portrait.dispatchEvent(new Event('click'));
    const key = (value: string) => root.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: value }));
    expect(key('Escape')).toBe(true);
    click();
    expect(history).toEqual([true]);
    click();
    expect(history).toEqual([true, false]);
    click();
    expect(key('Enter')).toBe(true);
    expect(key('Escape')).toBe(false);
    expect(history).toEqual([true, false, true, false]);
    expect(key('Escape')).toBe(true);
    dispose();
    click();
    expect(history).toHaveLength(4);
  });

  it('纸内轻点和卷动不关闭，点空白或移焦关闭，换人后清理旧监听', () => {
    const root = new EventTarget(), tea = new EventTarget(), paper = new EventTarget();
    const history: boolean[] = [];
    const dispose = bindWhisper(tea, root, () => paper, value => history.push(value));
    const click = () => tea.dispatchEvent(new Event('click'));
    const inside = (type: string, target: EventTarget) => root.dispatchEvent(Object.assign(new Event(type), {
      composedPath: () => [target, root],
    }));
    click();
    inside('pointerdown', tea);
    inside('pointerdown', paper);
    inside('scroll', paper);
    expect(history).toEqual([true]);
    root.dispatchEvent(new Event('pointerdown'));
    click();
    root.dispatchEvent(new Event('focusin'));
    click();
    dispose();
    root.dispatchEvent(new Event('resize'));
    expect(history).toEqual([true, false, true, false, true]);
  });

  it('桌面高过姓名，手机避开脸和中心点击区；矮屏仍留出再点空间', () => {
    const note = { width: 250, height: 112 };
    const actor = { left: 56, right: 476, top: 160, bottom: 535, width: 420, height: 375 };
    const desktop = whisperPosition(actor, note, { width: 1280, height: 800 }, 'portrait');
    expect(desktop.left).toBeGreaterThan(actor.right);
    expect(desktop.top + note.height).toBeLessThan(actor.top + actor.height / 4);
    for (const height of [140, 240, 283]) {
      const phone = { left: 65, right: 325, top: 140, bottom: 140 + height, width: 260, height };
      const position = whisperPosition(phone, note, { width: 390, height: 568 }, 'portrait');
      expect(position.top).toBeGreaterThan(phone.top + height / 2);
      expect(position.left + note.width).toBeLessThanOrEqual(phone.right - 44);
      if (height >= 240) expect(position.top + note.height).toBeLessThan(phone.bottom);
      expect(position.top + note.height).toBeLessThan(568);
    }
  });

  it('细看器物时给本行价格留空，边角听闻不裁边', () => {
    const note = { width: 250, height: 112 };
    const mobile = { width: 390, height: 844 };
    const item = { left: 15, right: 67, top: 286, bottom: 338, width: 52, height: 52 };
    const price = whisperPosition(item, note, mobile, 'item');
    expect(price.top + note.height).toBeLessThan(item.top);
    const shelf = whisperPosition(item, note, { width: 1280, height: 800 }, 'item');
    expect(shelf.top + note.height).toBeLessThan(item.top - 36);
    for (const left of [0, 174, 346]) for (const top of [0, 400, 800]) {
      const box = { left, top, width: 44, height: 44, right: left + 44, bottom: top + 44 };
      const result = whisperPosition(box, note, mobile, 'detail');
      expect(result.left).toBeGreaterThanOrEqual(10);
      expect(result.left + note.width).toBeLessThanOrEqual(380);
      expect(result.top).toBeGreaterThanOrEqual(10);
      expect(result.top + note.height).toBeLessThanOrEqual(834);
    }
  });
});
