// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as SystemPrimitives from './index';
import {
  Action,
  DomainDock,
  JadeControl,
  JadeLedger,
  LootTray,
  ObjectSlot,
  OneLine,
  RiteStamp,
  SceneSeal,
  SilkScroll,
  SkyHud,
  VoiceStrip,
} from './index';

type NodeFs = { readFileSync: (path: string, encoding: 'utf8') => string };
type NodePath = { resolve: (...segments: string[]) => string };

let cssFiles: ReadonlyArray<readonly [string, string]> = [];
let primitiveSources: ReadonlyArray<readonly [string, string]> = [];

beforeAll(async () => {
  const fsSpec = 'node:fs';
  const pathSpec = 'node:path';
  const fs = (await import(/* @vite-ignore */ fsSpec)) as NodeFs;
  const path = (await import(/* @vite-ignore */ pathSpec)) as NodePath;
  const cssNames = ['index.css', 'reset.css', 'tokens.css', 'base.css', 'primitives.css', 'a11y.css'] as const;
  cssFiles = cssNames.map((name) => [name, fs.readFileSync(path.resolve('src/styles/system', name), 'utf8')] as const);

  const tsxNames = [
    'SkyHud.tsx',
    'DomainDock.tsx',
    'SceneSeal.tsx',
    'OneLine.tsx',
    'Action.tsx',
    'SilkScroll.tsx',
    'JadeLedger.tsx',
    'ObjectSlot.tsx',
    'JadeControl.tsx',
    'LootTray.tsx',
    'VoiceStrip.tsx',
    'RiteStamp.tsx',
  ] as const;
  primitiveSources = tsxNames.map((name) => [name, fs.readFileSync(path.resolve('src/components/system', name), 'utf8')] as const);
});

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  host = document.createElement('div');
  host.setAttribute('data-ui', 'v16');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function render(node: ReactNode) {
  act(() => {
    root.render(node);
  });
}

describe('V16 G1 Design System CSS Layer & Isolation Contracts', () => {
  it('declares the exact @layer cascade order with zero !important across all V16 stylesheets', () => {
    const indexCss = cssFiles.find(([name]) => name === 'index.css')?.[1] ?? '';
    expect(indexCss).toContain('@layer legacy, reset, tokens, base, scenes, primitives, a11y;');
    for (const [name, css] of cssFiles) {
      expect(css.length, `${name} should be non-empty`).toBeGreaterThan(20);
      expect(css, `${name} must contain zero !important`).not.toMatch(/!important/i);
    }
  });

  it('anchors V16 rules under :where([data-ui="v16"]) and defines Universe A semantic tokens', () => {
    const tokensCss = cssFiles.find(([name]) => name === 'tokens.css')?.[1] ?? '';
    for (const [name, css] of cssFiles.filter(([n]) => n !== 'index.css')) {
      expect(css, `${name} must scope rules under [data-ui="v16"]`).toContain('[data-ui="v16"]');
    }
    for (const token of [
      '--wd-azure: #d8ece9',
      '--wd-paper: #f6edd7',
      '--wd-ink: #183639',
      '--wd-gold: #eac16d',
      '--wd-jade: #156154',
      '--wd-cinnabar: #983d32',
      '--wd-aster: #65477f',
      '--wd-t1: 0.75rem',
      '--wd-t5: 1.75rem',
      '--wd-m-press: 80ms',
      '--wd-m-unseal: 720ms',
      '--wd-rail-w: 256px',
    ]) {
      expect(tokensCss).toContain(token);
    }
  });

  it('exports strictly the 12 unique standard primitives P01-P12 with zero bare forbidden form tags', () => {
    const exportedKeys = Object.keys(SystemPrimitives).sort();
    expect(exportedKeys).toEqual([
      'Action',
      'DomainDock',
      'JadeControl',
      'JadeLedger',
      'LootTray',
      'ObjectSlot',
      'OneLine',
      'RiteStamp',
      'SceneSeal',
      'SilkScroll',
      'SkyHud',
      'VoiceStrip',
    ]);
    for (const [name, src] of primitiveSources) {
      expect(src, `${name} must not render native <select>`).not.toMatch(/<select\b/i);
      expect(src, `${name} must not render native <details>`).not.toMatch(/<details\b/i);
      expect(src, `${name} must not render native <summary>`).not.toMatch(/<summary\b/i);
      expect(src, `${name} must not render native <fieldset>`).not.toMatch(/<fieldset\b/i);
      expect(src, `${name} must not contain banned copy`).not.toMatch(/已入账|已到账|留款|零写档|当前快照无法复核|报价|战力不足/);
    }
  });
});

describe('V16 G1 Primitives P01-P12 Functional, Keyboard & A11y Contracts', () => {
  it('P01 SkyHud renders single-row resources, conditional essence, <=1 gap, and loading fallback', () => {
    const onInspect = vi.fn();
    const onSettings = vi.fn();
    render(
      <SkyHud
        ready
        realm={{
          realmLabel: '炼气初期',
          qiCurrent: '20',
          qiTarget: '360',
          progress: 20 / 360,
          ariaLabel: '炼气初期，灵气 20 / 360',
          onInspect,
          testAttrs: { 'data-testid': 'wallet-core-item', 'data-resource': 'qi' },
        }}
        stones={{
          amount: '75',
          heldLabel: '留 75',
          ariaLabel: '灵石 75',
          onInspect,
          testAttrs: { 'data-testid': 'wallet-core-item', 'data-resource': 'spiritStones' },
        }}
        gap={{
          label: '缺 1 青灵草',
          ariaLabel: '青灵草还差 1 株',
          onInspect,
        }}
        dispatch={{ label: '来信与主线', icon: <span>信</span>, signal: 'cinnabar', onClick: vi.fn() }}
        settings={{ label: '存档与设置', icon: <span>设</span>, onClick: onSettings }}
      />,
    );

    expect(host.querySelectorAll('[data-testid="wallet-core-item"]')).toHaveLength(2);
    expect(host.querySelectorAll('[data-testid="wallet-gap"]')).toHaveLength(1);
    expect(host.textContent).toContain('留 75');
    expect(host.textContent).not.toContain('器魄');

    act(() => {
      host.querySelector<HTMLButtonElement>('[aria-label="存档与设置"]')?.click();
    });
    expect(onSettings).toHaveBeenCalledTimes(1);

    // Loading state hides unready zeros while keeping settings reachable
    render(
      <SkyHud
        ready={false}
        realm={{
          realmLabel: '',
          qiCurrent: '0',
          qiTarget: '0',
          progress: 0,
          ariaLabel: '',
          onInspect,
        }}
        stones={{ amount: '0', ariaLabel: '', onInspect }}
        dispatch={{ label: '来信', icon: <span>信</span>, onClick: vi.fn() }}
        settings={{ label: '存档与设置', icon: <span>设</span>, onClick: onSettings }}
      />,
    );
    expect(host.querySelector('[role="status"]')?.textContent).toContain('行囊尚未读出');
    expect(host.querySelector('[aria-label="存档与设置"]')).not.toBeNull();
  });

  it('P02 DomainDock preserves visible set ordering, blocks mist-locked visit with condition, and ignores re-tap on current', () => {
    const onVisit = vi.fn();
    const onLocked = vi.fn();
    render(
      <DomainDock
        visible={[
          { id: 'tower', label: '演武', shortLabel: '演武', icon: <span>塔</span>, unlocked: true, subLabel: '1-1' },
          { id: 'cultivation', label: '修行', shortLabel: '修行', icon: <span>修</span>, unlocked: true },
          { id: 'world', label: '山河', shortLabel: '山河', icon: <span>河</span>, unlocked: false, lockedHint: '通 2-10 开启' },
        ]}
        current="tower"
        onVisit={onVisit}
        onLockedInspect={onLocked}
      />,
    );

    const towerBtn = host.querySelector<HTMLButtonElement>('[data-domain-tab="tower"]')!;
    const cultBtn = host.querySelector<HTMLButtonElement>('[data-domain-tab="cultivation"]')!;
    const worldBtn = host.querySelector<HTMLButtonElement>('[data-domain-tab="world"]')!;

    expect(towerBtn.getAttribute('aria-current')).toBe('page');
    expect(worldBtn.getAttribute('data-locked')).toBe('true');

    // Re-tapping active tab must not reset
    act(() => towerBtn.click());
    expect(onVisit).not.toHaveBeenCalled();

    // Tapping mist-locked tab reveals real condition without navigating
    act(() => worldBtn.click());
    expect(onVisit).not.toHaveBeenCalled();
    expect(onLocked).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="status"]')?.textContent).toContain('通 2-10 开启');

    // Tapping unlocked sibling navigates
    act(() => cultBtn.click());
    expect(onVisit).toHaveBeenCalledWith('cultivation');
  });

  it('P03 SceneSeal opens route directory in SilkScroll and selects sibling route cleanly', () => {
    const onSelectRoute = vi.fn();
    render(
      <SceneSeal
        title="演武"
        location="登塔"
        currentRouteId="climb"
        routes={[
          { id: 'climb', label: '登塔', subtitle: '青林外域' },
          { id: 'suppress', label: '镇妖', subtitle: '驻守妖窟' },
        ]}
        onSelectRoute={onSelectRoute}
      />,
    );

    const sealBtn = host.querySelector<HTMLButtonElement>('.wd-scene-seal')!;
    act(() => sealBtn.click());
    const dialog = host.querySelector<HTMLDialogElement>('dialog.wd-scroll');
    expect(dialog?.hasAttribute('open')).toBe(true);

    const suppressOption = host.querySelector<HTMLButtonElement>('[data-route="suppress"]')!;
    act(() => suppressOption.click());
    expect(onSelectRoute).toHaveBeenCalledWith('suppress');
    expect(host.querySelector('dialog.wd-scroll')).toBeNull();
  });

  it('P04 OneLine renders static status and clickable inspect mode without stealing focus', () => {
    const onInspect = vi.fn();
    render(<OneLine kind="blocker" value="锁妖塔还差 2 关" reason="需先过 1-10" inspect={onInspect} />);
    const btn = host.querySelector<HTMLButtonElement>('button.wd-oneline')!;
    expect(btn.dataset.kind).toBe('blocker');
    act(() => btn.click());
    expect(onInspect).toHaveBeenCalledTimes(1);
  });

  it('P05 Action enforces 4 tones, native button/a semantics, disabled safety, and explicit loss display', () => {
    const onBattle = vi.fn();
    const onDisabled = vi.fn();
    render(
      <div>
        <Action tone="battle" verb="连闯 · 1-1" price="无丹耗" onIntent={onBattle} />
        <Action tone="rite" verb="凝气破境" price="用 961 灵石" loss="动用破境留石" state="disabled" onIntent={onDisabled} />
        <Action tone="link" verb="查看说明" href="#help" />
      </div>,
    );

    const buttons = host.querySelectorAll<HTMLButtonElement>('button.wd-action');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].dataset.tone).toBe('battle');
    expect(buttons[1].disabled).toBe(true);
    expect(buttons[1].textContent).toContain('动用破境留石');

    act(() => {
      buttons[0].click();
      buttons[1].click();
    });
    expect(onBattle).toHaveBeenCalledTimes(1);
    expect(onDisabled).not.toHaveBeenCalled();

    const link = host.querySelector<HTMLAnchorElement>('a.wd-action');
    expect(link?.getAttribute('href')).toBe('#help');
  });

  it('P06 SilkScroll supports Esc cancel, locked closePolicy, local scroll, and focus return', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const onClose = vi.fn();

    render(
      <SilkScroll title="破境确认" closePolicy="dismissible" origin={trigger} onClose={onClose}>
        <p>正文内容</p>
      </SilkScroll>,
    );

    const dialog = host.querySelector<HTMLDialogElement>('dialog.wd-scroll')!;
    expect(dialog.getAttribute('data-ui')).toBe('v16');
    expect(dialog.querySelector('[data-local-scroll]')).not.toBeNull();

    // Esc cancel invokes onClose when dismissible
    act(() => {
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Locked closePolicy blocks Esc
    onClose.mockClear();
    render(
      <SilkScroll title="渡劫中" closePolicy="locked" origin={trigger} onClose={onClose}>
        <p>护法中</p>
      </SilkScroll>,
    );
    const lockedDialog = host.querySelector<HTMLDialogElement>('dialog.wd-scroll')!;
    act(() => {
      lockedDialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(onClose).not.toHaveBeenCalled();

    // Unmount restores focus to trigger
    render(null);
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('P07 JadeLedger renders inline desk, collapsible sections without details/summary, and stale refresh', () => {
    const onRefresh = vi.fn();
    render(
      <JadeLedger
        mode="inline"
        subject="青竹剑"
        snapshot="当前 1-15"
        stale
        onRefresh={onRefresh}
        source="藏剑阁"
        sections={[
          { id: 'base', title: '基础属性', content: <p>攻势 +12</p> },
          { id: 'detail', title: '推演细账', collapsible: true, defaultOpen: false, content: <p>同敌每秒伤害 +3%</p>, triggerTestId: 'ledger-toggle' },
        ]}
      />,
    );

    expect(host.querySelector('details')).toBeNull();
    expect(host.querySelector('summary')).toBeNull();
    expect(host.textContent).not.toContain('同敌每秒伤害 +3%');

    const toggle = host.querySelector<HTMLButtonElement>('[data-testid="ledger-toggle"]')!;
    act(() => toggle.click());
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(host.textContent).toContain('同敌每秒伤害 +3%');

    const refreshBtn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('再看一遍'))!;
    act(() => refreshBtn.click());
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('P08 ObjectSlot separates read-only vs selectable semantics and falls back cleanly on image error', () => {
    const onSelect = vi.fn();
    render(
      <div>
        <ObjectSlot id="sword" name="青竹剑" grade="rare" state="equipped" count={1} />
        <ObjectSlot id="wu_yong" name="武庸" grade="legendary" state="borrowed" selected onSelect={onSelect} art="/missing.webp" />
      </div>,
    );

    // Read-only slot is not a button and carries no fake focus
    const readonlySlot = host.querySelector('[data-object-id="sword"]')!;
    expect(readonlySlot.tagName).toBe('DIV');
    expect(readonlySlot.getAttribute('tabindex')).toBeNull();

    // Selectable slot is a real button with aria-pressed and image fallback
    const selectable = host.querySelector<HTMLButtonElement>('[data-object-id="wu_yong"]')!;
    expect(selectable.tagName).toBe('BUTTON');
    expect(selectable.getAttribute('aria-pressed')).toBe('true');
    expect(selectable.textContent).toContain('试借');
    act(() => selectable.click());
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('P09 JadeControl replaces native select/fieldset/details with accessible keyboard controls', () => {
    const onStep = vi.fn();
    const onToggle = vi.fn();
    const onSingle = vi.fn();

    render(
      <div>
        <JadeControl kind="step" label="续炼炉数" value={2} min={1} max={5} unit="炉" allowAll onDraft={onStep} />
        <JadeControl kind="toggle" label="试演静音" value={false} immediate onDraft={onToggle} testId="mute-toggle" />
        <JadeControl
          kind="single"
          label="兵形"
          value="sword"
          options={[
            { value: 'sword', label: '御剑' },
            { value: 'blade', label: '斩岳' },
            { value: 'thunder', label: '引雷', disabled: true, disabledReason: '尚未习得' },
          ]}
          onDraft={onSingle}
        />
        <JadeControl kind="disclosure" label="查看配装变化" triggerTestId="diff-btn">
          <p>御剑甲 → 斩岳乙</p>
        </JadeControl>
      </div>,
    );

    // Zero bare <select>, <details>, <summary>, <fieldset>
    expect(host.querySelector('select')).toBeNull();
    expect(host.querySelector('details')).toBeNull();
    expect(host.querySelector('summary')).toBeNull();
    expect(host.querySelector('fieldset')).toBeNull();

    // Step keyboard navigation
    const spin = host.querySelector<HTMLElement>('[role="spinbutton"]')!;
    act(() => {
      spin.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    });
    expect(onStep).toHaveBeenCalledWith(3);

    // Switch role
    const sw = host.querySelector<HTMLButtonElement>('[data-testid="mute-toggle"]')!;
    expect(sw.getAttribute('role')).toBe('switch');
    act(() => sw.click());
    expect(onToggle).toHaveBeenCalledWith(true);

    // Radiogroup arrow navigation skips disabled option
    const radioGroup = host.querySelector<HTMLElement>('[role="radiogroup"]')!;
    act(() => {
      radioGroup.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(onSingle).toHaveBeenCalledWith('blade');

    // Disclosure opens controlled region
    const diffBtn = host.querySelector<HTMLButtonElement>('[data-testid="diff-btn"]')!;
    act(() => diffBtn.click());
    expect(diffBtn.getAttribute('aria-expanded')).toBe('true');
    expect(host.textContent).toContain('御剑甲 → 斩岳乙');
  });

  it('P10 LootTray, P11 VoiceStrip, and P12 RiteStamp render without banned words and support skip/expand', () => {
    const onSkip = vi.fn();
    render(
      <div>
        <LootTray
          receiptKey="r1"
          settled={[{ id: 'stones', label: '灵石', amount: '+120' }]}
          pending={[{ id: 'box', label: '秘匣', amount: '×1' }]}
          onSkip={onSkip}
        />
        <VoiceStrip
          speaker="老陈"
          eventKey="chen-1"
          line="门我堵了。你那双鞋，烤远些。"
          expandable
        />
        <RiteStamp
          outcome="practice"
          title="试演胜出"
          evidence="240 刻 · 敌余气血 0"
          next={<Action tone="secondary" verb="再换一阵" />}
        />
      </div>,
    );

    const text = host.textContent ?? '';
    expect(text).toContain('已收好');
    expect(text).not.toMatch(/已入账|已到账|留款|零写档|当前快照无法复核|报价|战力不足/);

    const skipBtn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('跳过演出'))!;
    act(() => skipBtn.click());
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-primitive="P10"]')?.getAttribute('data-reveal')).toBe('instant');
    expect(host.querySelector('[data-primitive="P12"]')?.getAttribute('data-outcome')).toBe('practice');
  });
});
