import { describe, expect, it } from 'vitest';
import { REALMS } from '../../data/realms';
import { REGULAR_RTS_MAPS } from '../../data/sectRts';
import { createInitialState } from '../../engine/saveEngine';
import { assignDisciple, foundSect, recruitDisciple, startExpedition } from '../../engine/sectEngine';
import { fitCamera } from '../../engine/sectRtsCamera';
import { createSectRts } from '../../engine/sectRtsEngine';
import { buildSectRtsContext } from '../../engine/sectRtsBridge';
import { boardPoint, tacticalFocusCamera } from './sectRtsCanvas';
import type { GameState } from '../../types/game';
import { radialPositions } from './SectRtsStage';
import { sectWatch } from './sectWatch';

function court(): GameState {
  const state = { ...createInitialState(), realmIndex: 6, daoTiers: { sect_court: 3 },
    unlockedSystems: REALMS[6].unlocksSystems, spiritStones: 280_000 };
  return { ...state, ...foundSect(state, '听松宗')! };
}

describe('山门飞笺', () => {
  it('开山先收徒，再指玉壶。托门人取下的灵脉仍能补亲征，亲胜后再指下一处', () => {
    const start = court();
    expect(sectWatch(start).sheet).toBe('sect:disciples');
    const ready = { ...start, ...recruitDisciple(start, () => 0)!.nextState };
    expect(sectWatch(ready).sheet).toBe('sect:vein:jade_spring');
    ready.sect.controlledVeins = ['jade_spring'];
    expect(sectWatch(ready).sheet).toBe('sect:vein:jade_spring');
    ready.sectRts.firstClearedVeins = ['jade_spring'];
    expect(sectWatch(ready).sheet).toBe('sect:vein:ember_valley');
  });

  it('同有敌情时优先解救弟子，随后回守山门；行军、拦路各归原战况页', () => {
    const start = court();
    const ready = { ...start, ...recruitDisciple(start, () => 0)!.nextState };
    ready.sect = assignDisciple(ready, 1, 'guard')!;
    ready.sect.controlledVeins = ['jade_spring'];
    ready.sect = startExpedition(ready, 'bamboo_glen', 1)!;
    expect(sectWatch(ready)).toMatchObject({ sheet: 'sect:expedition', veinId: 'bamboo_glen', urgent: false });
    ready.sect.expedition!.contested = true;
    expect(sectWatch(ready)).toMatchObject({ sheet: 'sect:expedition', urgent: true });
    ready.sectInvasion = { serial: 1, veinId: 'jade_spring' };
    expect(sectWatch(ready)).toMatchObject({ sheet: 'sect:defense', veinId: 'jade_spring' });
    ready.rescueEvent = { source: 'sect', discipleId: 1, veinId: 'bamboo_glen' };
    const original = structuredClone(ready);
    expect(sectWatch(ready)).toMatchObject({ sheet: 'sect:expedition', veinId: 'bamboo_glen', urgent: true });
    expect(ready).toEqual(original);
  });

  it('守山前塔偏远时，开场祖庭仍完整露在军令栏右侧，可直接拖兵', () => {
    const start = court();
    const ready = { ...start, ...recruitDisciple(start, () => 0)!.nextState };
    for (const id of Object.keys(REGULAR_RTS_MAPS) as (keyof typeof REGULAR_RTS_MAPS)[]) {
      ready.sect.controlledVeins = [id];
      ready.sectInvasion = { serial: 1, veinId: id };
      const launch = buildSectRtsContext(ready, 1, id, 'defense')!;
      const battle = createSectRts(id, launch.root, launch.ai, launch.attackBonus, launch.trait, launch);
      const board = { width: 390, height: 844, scale: .72 };
      const camera = tacticalFocusCamera(battle, board, 1.4);
      const home = boardPoint({ ...board, camera }, battle.nodes.home);
      expect(home.x - 22, id).toBeGreaterThanOrEqual(49);
    }
  });

  it('十六脉小屏操作轮盘按 44px 热区避开左侧军令，四键不相叠', () => {
    for (const id of Object.keys(REGULAR_RTS_MAPS) as (keyof typeof REGULAR_RTS_MAPS)[]) {
      const nodes = Object.values(createSectRts(id, 'wood').nodes);
      const origin = nodes.find(({ id }) => id === 'home')!;
      const buttons = radialPositions({ width: 390, height: 844, scale: .72, camera: fitCamera() }, origin, nodes, 4);
      for (const [i, point] of buttons.entries()) {
        if (Math.abs(point.y - 422) < 116 + 22) expect(point.x - 22, id).toBeGreaterThanOrEqual(49);
        for (const other of buttons.slice(i + 1)) {
          expect(Math.hypot(point.x - other.x, point.y - other.y), id).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });
});
