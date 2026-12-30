// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGrandInitialState } from '../../engine/saveEngine';
import { useWorldStore as store } from '../../store/worldStore';
import { TARGET_TIMEOUT, finished, nextTutorial } from '../../engine/tutorialDirector';
import { StrongTutorialOverlay, TutorialSpotlight } from './StrongTutorialOverlay';
import { UnlockCeremonyBanner } from './UnlockCeremonyBanner';

let root: Root;
let other: HTMLButtonElement;
let tip: HTMLButtonElement;
let left: number;
const hit = vi.fn(), skip = vi.fn(), miss = vi.fn(), unrelated = vi.fn(), shown = vi.fn();
const props = { selector: '#learn', tip: '点一下', index: 1, onHit: hit, onSkip: skip, onMissing: miss, onShown: shown };
const frame = () => document.querySelector<HTMLElement>('.tut-frame');
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const press = (el: HTMLElement, key: string) =>
  act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => window.setTimeout(() => fn(0), 16));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id));
  const host = document.createElement('div');
  other = document.createElement('button');
  other.onclick = unrelated;
  tip = document.createElement('button');
  tip.id = 'learn';
  left = 40;
  tip.getBoundingClientRect = () => new DOMRect(left, 110, 80, 52);
  document.body.append(host, other);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('聚光层与逃生', () => {
  it('真实按钮穿透，背景被拦，Tab 可达跳过，Esc 与跳过不触发原操作', () => {
    document.body.append(tip);
    const real = vi.fn();
    tip.onclick = real;
    act(() => root.render(<TutorialSpotlight {...props} />));
    expect(document.querySelector('.tut-mask')).toBeTruthy();
    expect(document.activeElement).toBe(tip);
    act(() => { other.click(); tip.click(); });
    expect(hit).toHaveBeenCalledWith(tip);
    expect(real).toHaveBeenCalledOnce();
    expect(unrelated).not.toHaveBeenCalled();
    press(tip, 'Tab');
    const escape = document.querySelector<HTMLButtonElement>('[data-tutorial-skip]')!;
    expect(document.activeElement).toBe(escape);
    press(escape, 'Escape');
    act(() => escape.click());
    expect(skip).toHaveBeenCalledTimes(2);
    expect(real).toHaveBeenCalledOnce();
    act(() => root.render(null));
    other.click();
    expect(unrelated).toHaveBeenCalledOnce();
    tick(3000);
    expect(miss).not.toHaveBeenCalled();
  });

  it('缺失时没有遮罩，2500ms 后仅降级一次，晚到目标不再抢输入', () => {
    act(() => root.render(<TutorialSpotlight {...props} />));
    expect(document.querySelector('.tut-mask')).toBeNull();
    expect(document.querySelector('[data-tutorial-skip]')).toBeTruthy();
    other.click();
    expect(unrelated).toHaveBeenCalledOnce();
    tick(TARGET_TIMEOUT - 1);
    expect(miss).not.toHaveBeenCalled();
    tick(1);
    expect(miss).toHaveBeenCalledOnce();
    document.body.append(tip);
    tick(3000);
    expect(miss).toHaveBeenCalledOnce();
    expect(frame()).toBeNull();
    other.click();
    expect(unrelated).toHaveBeenCalledTimes(2);
  });

  it('懒加载恢复后跟随位置，目标禁用即撤罩，恢复后重计时', () => {
    act(() => root.render(<TutorialSpotlight {...props} />));
    tick(1900);
    document.body.append(tip);
    tick(32);
    expect(frame()?.style.left).toBe('36px');
    left = 110;
    tick(680);
    expect(frame()?.style.left).toBe('106px');
    expect(miss).not.toHaveBeenCalled();
    tip.disabled = true;
    tick(32);
    expect(frame()).toBeNull();
    other.click();
    expect(unrelated).toHaveBeenCalledOnce();
    tip.disabled = false;
    tick(32);
    expect(frame()).toBeTruthy();
    expect(shown).toHaveBeenCalledOnce();
    tip.remove();
    tick(2600);
    expect(miss).toHaveBeenCalledOnce();
    expect(frame()).toBeNull();
  });

  it('同一控件被异步内容挤出局部滚动区时，当帧重新定位且不重复通知', () => {
    const scroll = document.createElement('div');
    scroll.style.overflowY = 'auto';
    scroll.getBoundingClientRect = () => new DOMRect(0, 80, 300, 210);
    let offset = 110;
    tip.getBoundingClientRect = () => new DOMRect(left, offset - scroll.scrollTop, 80, 52);
    scroll.append(tip);
    document.body.append(scroll);
    act(() => root.render(<TutorialSpotlight {...props} />));
    expect(frame()).toBeTruthy();
    offset = 460;
    tick(16);
    expect(scroll.scrollTop).toBeGreaterThan(0);
    expect(frame()?.style.top).toBe('155px');
    tick(TARGET_TIMEOUT);
    expect(shown).toHaveBeenCalledOnce();
    expect(miss).not.toHaveBeenCalled();
  });

  it('原生对话框中挖孔和跳过同层，遮挡时不产生黑幕', () => {
    const dialog = document.createElement('dialog');
    dialog.open = true;
    dialog.getBoundingClientRect = () => new DOMRect(0, 0, 390, 844);
    dialog.append(tip);
    document.body.append(dialog);
    const point = vi.fn(() => other);
    Object.defineProperty(document, 'elementFromPoint', { value: point, configurable: true });
    try {
      act(() => root.render(<TutorialSpotlight {...props} />));
      expect(frame()).toBeNull();
      point.mockReturnValue(tip);
      tick(32);
      expect(dialog.querySelector('.tut-mask')).toBeTruthy();
      expect(dialog.querySelector('[data-tutorial-skip]')).toBeTruthy();
    } finally {
      Reflect.deleteProperty(document, 'elementFromPoint');
    }
  });

  it.each(['skip', 'missing'])('%s 实际卸载并记本节跳过，重进不再领料', mode => {
    const before = store.getState();
    const id = 'core_tower_cultivation';
    try {
      const fresh = createGrandInitialState();
      store.setState({ ...fresh, saveStatus: 'ready', storyJournal: { seenActs: [], sageChoices: {}, seenBeats: ['tut_ready'] } });
      function App() {
        const lesson = store(s => nextTutorial(s));
        return <StrongTutorialOverlay id={lesson} battle={false} blocked={false} view="combat" defeat={0}
          navigate={vi.fn()} open={vi.fn()} announce={vi.fn()} />;
      }
      act(() => root.render(<App />));
      const stones = store.getState().spiritStones;
      expect(stones).toBeGreaterThan(fresh.spiritStones);
      if (mode === 'skip') act(() => document.querySelector<HTMLButtonElement>('[data-tutorial-skip]')!.click());
      else tick(TARGET_TIMEOUT);
      expect(finished(store.getState(), id)).toBe(true);
      expect(store.getState().storyJournal?.seenBeats).toContain('tut_skip:' + id);
      expect(document.querySelector('[data-tutorial-skip]')).toBeNull();
      expect(store.getState().claimTutorialStarterGrant(id)).toBe(false);
      expect(store.getState().spiritStones).toBe(stones);
      other.click();
      expect(unrelated).toHaveBeenCalledOnce();
    } finally {
      act(() => root.render(null));
      store.setState(before);
    }
  });

  it('轻提示与战果均不锁输入，战果自动离场', () => {
    document.body.append(tip);
    act(() => root.render(<>
      <TutorialSpotlight {...props} index={undefined} />
      <UnlockCeremonyBanner announcement={{ result: true, title: '锋芒初显', detail: '战力 55 → 62' }} />
    </>));
    expect(frame()).toBeTruthy();
    expect(document.querySelector('.tut-mask')).toBeNull();
    expect(document.querySelector('[data-tutorial-skip]')).toBeNull();
    expect(document.querySelector('.tut-banner')?.textContent).toContain('55 → 62');
    act(() => { other.click(); tip.click(); });
    expect(unrelated).toHaveBeenCalledOnce();
    expect(hit).toHaveBeenCalledOnce();
    tick(2500);
    expect(document.querySelector('.tut-banner')).toBeNull();
  });
});
