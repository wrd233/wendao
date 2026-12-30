import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DAO_UPGRADES } from '../../../data/destinies';
import { createInitialState } from '../../../engine/saveEngine';
import { canReincarnate, prestigeBreakdown } from '../../../engine/prestigeEngine';
import { ferryTier } from '../../../engine/prestige/ferry';
import type { GameState } from '../../../types/game';
import { SceneUiContext } from '../../layout/SceneUi';
import { FerryStage } from './FerryStage';
import { Orchard, FerryMirror, UnripeGate } from './FerryPapers';

const noop = () => {};
function ink(children: ReactNode, sheet: 'prestige:ascension:start' | null = null) {
  return renderToStaticMarkup(<SceneUiContext.Provider value={{
    back: null, memory: { current: new Map() }, tracking: 'main', track: noop,
    sheet, guide: null, openSheet: noop, closeSheet: noop, returnToHub: noop,
    navigateTo: noop, followGuide: noop, dismissGuide: noop,
  }}>{children}</SceneUiContext.Provider>);
}
function stage(state: GameState) {
  return ink(<FerryStage state={state} tier={ferryTier(state)}
    available={canReincarnate(state)} fruits={prestigeBreakdown(state).fruits}
    onSail={noop} onSky={noop} />);
}

describe('渡口画面 · 真正可见的首焦', () => {
  it('第一世不暗示已开秘境、劫数或仙门，只有回望是主操作；保留聚光落点', () => {
    const s = { ...createInitialState(1), realmIndex: 5, lifeManualTowerWave: 20 };
    const html = stage(s);
    expect(html.match(/class="ferry-board"/g)).toHaveLength(1);
    expect(html).toContain('data-guide="prestige-rebirth"');
    expect(html).toContain('data-guide="rebirth-preview"');
    expect(html).not.toMatch(/道果树|秘境殿|仙门|熟路直渡|历世劫数/);
    const snapshot = structuredClone(s);
    const mirror = ink(<FerryMirror state={s} available onSail={noop} />);
    expect(mirror).toContain('+36');
    expect(mirror).toContain('自动冲穴');
    expect(mirror).not.toMatch(/三成半|1\.35|十倍/);
    expect(s).toEqual(snapshot);
  });

  it('选签后的炼气不把不可点的兵解放在首位，尚未圆满的大乘也不虚报境界', () => {
    const start = { ...createInitialState(1), realmIndex: 0, reincarnationCount: 1, daoFruits: 42 };
    const html = stage(start);
    expect(html).toContain('参悟道果树');
    expect(html).toContain('因果秘境殿');
    expect(html).not.toMatch(/启程兵解|熟路直渡|九霄仙门/);
    const late = stage({ ...start, realmIndex: 10, realmSubStage: 1 });
    expect(late).not.toMatch(/大乘圆满|九霄仙门/);
    expect(late).toContain('熟路直渡');
    expect(stage({ ...start, realmIndex: 10, realmSubStage: 2 })).toContain('九霄仙门');
  });

  it('旧主线在境内冲关时误发飞升，仍能定位、离开并回丹田，不预开仙门', () => {
    expect(ink(<UnripeGate />)).toBe('');
    const html = ink(<UnripeGate />, 'prestige:ascension:start');
    expect(html).toContain('data-sheet="prestige:ascension:start"');
    expect(html).toContain('data-guide="ascend-start"');
    expect(html).toContain('回丹田冲关');
    expect(html).toContain('关闭弹窗');
    expect(html).not.toContain('引九霄仙劫');
  });

  it('道果树无遗漏、无重复：十门按实际可用余额分别计算', () => {
    const html = ink(<Orchard state={{ ...createInitialState(1), daoFruits: 36 }} />);
    expect([...html.matchAll(/data-ferry-fruit="([^"]+)"/g)].map(m => m[1]).sort())
      .toEqual(DAO_UPGRADES.map(row => row.id).sort());
    expect(html).toContain('data-ferry-fruit="dao_auto_meridian" data-ripe="true"');
    expect(html).toContain('data-ferry-fruit="dao_cave_blueprint" data-ripe="false"');
  });
});
