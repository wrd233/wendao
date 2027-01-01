import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { createInitialState } from '../../engine/saveEngine';
import { createStarGuardiansState } from '../../engine/starGuardians/engine';
import { realmForState } from '../../data/realms';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { projectLifetime, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { SceneUiContext } from '../layout/SceneUi';
import { DomainTopHud } from './DomainTopHud';
import { accounts } from './ResourceBook';
import { currentGap, growingWeapon, stoneBudget } from './wallet';

const start = () => ({ ...createInitialState(), grandTowerScale: 600 as const, spiritStones: 0 });
const stage = () => ({ ...start(), realmIndex: 2, bestTowerWave: 65 });
function render(state: ReturnType<typeof start>) {
  const noop = () => {};
  return renderToStaticMarkup(<SceneUiContext.Provider value={{ memory: {current: new Map()}, tracking: 'main',
    back: null, sheet: null, guide: null, track: noop, openSheet: noop, closeSheet: noop, returnToHub: noop,
    navigateTo: noop, followGuide: noop, dismissGuide: noop }}>
    <DomainTopHud state={state} stats={computeDerivedStats(state)} ready onToggleSound={noop} />
  </SceneUiContext.Provider>);
}

it('新档两项，零石仍可查，不显示凝露与匣数。中期仅多一件可养兵与一个缺口', () => {
  const html = render({ ...start(), timeDew: 7, longevityChests: { 1: 12 } });
  expect(html.match(/wallet-core-item/g)).toHaveLength(2);
  expect(html).toContain('灵石 0');
  expect(html).not.toMatch(/凝露|岁华|wallet-gap/);
  const mid = render({ ...stage(), tracking: 'gear', relicEssence: 0 });
  expect(mid.match(/data-v15-persistent-resource=/g)).toHaveLength(3);
  expect(mid.match(/wallet-gap/g)).toHaveLength(1);
});

it('大境留款与本袋余数不重计，已无大境时无报价', () => {
  const s = stage();
  const price = realmForState(s).breakthroughReq.spiritStones!;
  expect(price).toBeGreaterThan(0);
  expect(stoneBudget({ ...s, spiritStones: price - 1 })).toEqual({ price, held: price - 1, spare: 0, missing: 1 });
  expect(stoneBudget({ ...s, spiritStones: price + 1 })).toEqual({ price, held: price, spare: 1, missing: 0 });
  expect(stoneBudget({ ...s, realmIndex: 11 })).toBeNull();
});

it('不凭器魄余额、投影、借出或满级满星挂真器。亲选缺口随余额消失', () => {
  const s = stage();
  const weapon = growingWeapon(s)!;
  const target = { kind: 'weapon' as const, id: weapon.id };
  expect(currentGap(s, weapon, target)?.need).toBe(weapon.cost.stones);
  expect(currentGap({ ...s, spiritStones: weapon.cost.stones }, weapon, target)).toBeUndefined();
  const b = readLifetime(s);
  expect(growingWeapon({ ...s, sectTeaching: { 1: { relicId: b.items[0].species } } })).toBeUndefined();
  for (const change of [{ phase: 'projection' as const }, { form: 'relic_silk_sword' }, { stars: 5, enhance: 200 }]) {
    const relicLifetime = { ...b, items: b.items.map(o => ({ ...o, ...change })) };
    expect(growingWeapon({ ...s, ...projectLifetime(s, relicLifetime), relicEssence: 999 })).toBeUndefined();
  }
});

it('31 项按需原量与四项熟务可追溯，道痕分派、天机分账、匣分境，查看无写入', () => {
  const s = stage();
  s.starGuardians = createStarGuardiansState();
  s.starGuardians.materials.traces = { court: 2, shadow: 0, domains: 9, rogue: 1 };
  s.gacha.heavenShards = 7;
  s.starGuardians.materials.starShards = 13;
  s.longevityChests = { 1: 2, 2: 0 };
  const before = structuredClone(s);
  const all = Object.values(accounts(s)).flat();
  expect(new Set(all.map(([id]) => id.split('.')[0])).size).toBe(35);
  expect(Object.fromEntries(all.map(([id,, n]) => [id, n]))).toMatchObject({
    'traces.shadow': 0, 'traces.domains': 9, heavenShards: 7, starShards: 13, 'longevity.2': 0, 'longevity.1': 2,
  });
  for (const [, , n] of all) expect(Number.isFinite(n)).toBe(true);
  expect(s).toEqual(before);
});
