// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../audio/inkSynth';
import { ActionForgeButton } from './ActionForgeButton';
import { AnimatedNumber } from './AnimatedNumber';
import { GameJuiceLayer } from './GameJuice';
import { onTactile, triggerTactile } from './tactileFeedback';

let host: HTMLElement, root: Root;
const motion = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
const vibrate = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  motion.matches = false;
  vi.stubGlobal('matchMedia', () => motion);
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  host = document.body.appendChild(document.createElement('main'));
  root = createRoot(host);
  vi.spyOn(inkSynth, 'playMaterial').mockImplementation(() => {});
  vi.spyOn(inkSynth, 'playChime').mockImplementation(() => {});
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const draw = (node: ReactNode) =>
  act(() => {
    root.render(node);
  });
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const button = () => host.querySelector('button')!;
function pointer(type: string, id = 1) {
  button().setPointerCapture = vi.fn();
  act(() => {
    button().dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerId: id,
        isPrimary: true,
        clientX: 37,
        clientY: 62,
      }),
    );
  });
}

describe('tactileFeedback', () => {
  it.each([
    ['wood', 'tap-wood', 8],
    ['jade', 'tap-jade', 8],
    ['paper', 'sheet-open', 8],
    ['seal', 'seal', [12, 24, 16]],
    ['deny', 'deny', [14, 28, 14]],
  ] as const)('同帧分发 %s 的材质声、振动和落点', (kind, sound, pattern) => {
    const hit = vi.fn();
    const off = onTactile(hit);
    const point = { x: 20, y: 14 };
    triggerTactile(kind, point);
    expect(inkSynth.playMaterial).toHaveBeenCalledWith(sound);
    expect(vibrate).toHaveBeenCalledWith(pattern);
    expect(hit).toHaveBeenCalledWith(kind, point);
    off();
    triggerTactile(kind, point);
    expect(hit).toHaveBeenCalledTimes(1);
  });
  it('振动权限被拒绝或 API 不存在仍可用，减少动态效果保留音效但不振动和绘制', () => {
    vibrate.mockImplementationOnce(() => {
      throw Error('denied');
    });
    draw(<GameJuiceLayer />);
    act(() => triggerTactile('jade', { x: 17, y: 8 }));
    expect(document.querySelectorAll('.tap-sparks i')).toHaveLength(5);
    advance(350);
    expect(document.querySelector('.tap-sparks')).toBeNull();
    Object.defineProperty(navigator, 'vibrate', { value: undefined });
    triggerTactile('wood');
    motion.matches = true;
    act(() => triggerTactile('seal', { x: 6, y: 5 }));
    expect(inkSynth.playMaterial).toHaveBeenLastCalledWith('seal');
    expect(document.querySelector('.tap-sparks')).toBeNull();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
  it('缺资保留原生禁用与费用，仅闷叩与抖动 300ms', () => {
    const pay = vi.fn();
    draw(
      <ActionForgeButton affordable={false} cost="缺 80" onClick={pay}>
        强化
      </ActionForgeButton>,
    );
    pointer('pointerdown');
    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain('缺 80');
    expect(inkSynth.playMaterial).toHaveBeenCalledWith('deny');
    advance(299);
    expect(button().classList.contains('is-shake')).toBe(true);
    advance(1);
    expect(button().classList.contains('is-shake')).toBe(false);
    button().click();
    expect(pay).not.toHaveBeenCalled();
  });
});

describe('useHoldRepeat', () => {
  it('320ms 起手，180ms 渐快至 75ms，六音循环，不重复消费松手 click', () => {
    const click = vi.fn(),
      times: number[] = [];
    draw(<ActionForgeButton onClick={click} onRepeat={() => times.push(Date.now())} />);
    pointer('pointerdown');
    advance(319);
    expect(times).toHaveLength(0);
    advance(1);
    expect(times).toHaveLength(1);
    advance(2400);
    const gaps = times.slice(1).map((v, i) => v - times[i]);
    expect(gaps[0]).toBe(180);
    expect(gaps.at(-1)).toBe(75);
    expect(gaps.every((n, i) => n >= 75 && (!i || n <= gaps[i - 1]))).toBe(true);
    times.forEach((_, i) => expect(inkSynth.playChime).toHaveBeenNthCalledWith(i + 1, i % 6));
    pointer('pointerup');
    button().dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(click).not.toHaveBeenCalled();
    button().click();
    expect(click).toHaveBeenCalledTimes(1);
  });
  it.each([
    'pointerup',
    'pointercancel',
    'lostpointercapture',
    'blur',
    'disabled',
    'unmount',
    'visibilitychange',
  ])('遇到 %s 清理定时器', (reason) => {
    const repeat = vi.fn();
    draw(<ActionForgeButton onRepeat={repeat} />);
    pointer('pointerdown');
    pointer('pointerup', 2);
    advance(320);
    if (reason === 'disabled') draw(<ActionForgeButton disabled onRepeat={repeat} />);
    else if (reason === 'unmount') draw(null);
    else if (reason === 'blur') window.dispatchEvent(new Event('blur'));
    else if (reason === 'visibilitychange') document.dispatchEvent(new Event(reason));
    else pointer(reason);
    advance(2000);
    expect(repeat).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('短按一次，连发总是读取最新回调', () => {
    const click = vi.fn(),
      old = vi.fn(),
      next = vi.fn();
    draw(<ActionForgeButton onClick={click} onRepeat={old} />);
    pointer('pointerdown');
    advance(100);
    pointer('pointerup');
    button().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(click).toHaveBeenCalledOnce();
    pointer('pointerdown');
    draw(<ActionForgeButton onClick={click} onRepeat={next} />);
    advance(320);
    expect(next).toHaveBeenCalledOnce();
    expect(old).not.toHaveBeenCalled();
  });
});

describe('AnimatedNumber', () => {
  it('首帧与 SSR 保留精确格式，减少动态效果不启动帧循环', () => {
    const text = renderToStaticMarkup(<AnimatedNumber value={12345} format={String} />);
    expect(text).toContain('>12345<');
    motion.matches = true;
    draw(<AnimatedNumber value={500} />);
    draw(<AnimatedNumber value={2000} />);
    expect(host.textContent).toBe('2,000');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('指数缓出，可中途转向，结束精确且卸载时取消帧', () => {
    const number = (value: number) => draw(<AnimatedNumber value={value} format={String} duration={240} />);
    number(0);
    number(100);
    advance(80);
    expect(+host.textContent!).toBeGreaterThan(80);
    expect(+host.textContent!).toBeLessThan(100);
    expect(host.querySelector('.is-rising')).toBeTruthy();
    number(5);
    expect(host.querySelector('.is-spending')).toBeTruthy();
    advance(250);
    expect(host.textContent).toBe('5');
    expect(host.querySelector('.is-spending')).toBeNull();
    number(99);
    draw(null);
    expect(vi.getTimerCount()).toBe(0);
  });
});
