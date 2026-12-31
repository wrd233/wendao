// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { createGrandInitialState } from '../../engine/saveEngine';
import { withHandProof } from '../../engine/progressionEconomy/authorizationFixture';
import { buildCaveCell, captureCaveBlueprint } from '../../engine/caveBlueprint';
import { grantGuardianCopy, readStarGuardians } from '../../engine/starGuardians/engine';
import { useWorldStore as store } from '../../store/worldStore';
import { saveSession } from '../../store/saveSession';
import { FirstBond } from '../panels/star/FirstBond';
import { DutyButton, WarmOrder } from './Delegation';
import { WorldJourneys } from './WorldJourneys';
import { StudyReading } from './StudyLedger';
import { openStudy } from '../../engine/progressionEconomy/daoStudy';

const initial = store.getState();
const time = 1767571200000;
let root: Root;
let host: HTMLElement;
const mount = (node: ReactNode) => act(() => root.render(node));
const button = (key: string) => document.querySelector<HTMLButtonElement>('[data-testid="' + key + '"]')!;
const click = async (key: string) => act(async () => button(key).click());

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', { locks: { request: (_: string, _o: unknown, f: (lock: object) => boolean) => f({}) } });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  vi.spyOn(Date, 'now').mockReturnValue(time);
  vi.spyOn(saveSession, 'write').mockReturnValue('ready');
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  store.setState({ ...createGrandInitialState(time), realmIndex: 4, bestTowerWave: 200, towerPeakWave: 200,
    unlockedSystems: [...REALMS[4].unlocksSystems], saveStatus: 'ready', saveEpoch: 2,
    spiritStones: 10000, herbs: { green_spirit_grass: 26 }, delegationReceipt: undefined });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  store.setState({ ...initial, delegationReceipt: undefined, starGuardians: initial.starGuardians });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('文火无手证禁用，预览与取消零写，托付不投药，可收回', async () => {
  mount(<WarmOrder />);
  await click('duty-alchemy');
  expect(button('duty-alchemy-confirm').disabled).toBe(true);
  await click('duty-alchemy-cancel');
  act(() => store.setState(withHandProof(store.getState())));
  await click('duty-alchemy');
  expect(button('duty-alchemy-cost').textContent).toContain('每味留 20');
  expect(saveSession.write).not.toHaveBeenCalled();
  await click('duty-alchemy-confirm');
  expect(button('duty-alchemy-result').textContent).toContain('已托付');
  act(() => document.querySelector<HTMLButtonElement>('.duty-paper .ink-primary')!.click());
  expect(store.getState().alchemy.order).toMatchObject({ remaining: 1, reserve: 20, offline: false });
  expect(store.getState().herbs.green_spirit_grass).toBe(26);
  act(() => host.querySelector<HTMLButtonElement>('[data-kiln="revoke"]')!.click());
  expect(store.getState().alchemy.stopped).toBe('revoked');
});

it('只补已报价的空位，变价拒绝，不代开轮收', async () => {
  const s = store.getState();
  s.daoUpgrades.dao_cave_blueprint = 1;
  const cells = structuredClone(s.caveGrid);
  cells[0][0] = buildCaveCell(0, 0, 'meditation_mat', time);
  store.setState({ caveBlueprint: captureCaveBlueprint({ ...s, caveGrid: cells }) });
  mount(<DutyButton duty={{ kind: 'cave' }} />);
  await click('duty-cave');
  expect(button('duty-cave-confirm').disabled).toBe(false);
  act(() => store.setState({ spiritStones: 0 }));
  await click('duty-cave-confirm');
  expect(saveSession.write).not.toHaveBeenCalled();
  await click('duty-cave-cancel');
  act(() => store.setState({ spiritStones: 10000 }));
  await click('duty-cave');
  await click('duty-cave-confirm');
  expect(store.getState().caveGrid[0][0].buildingId).toBe('meditation_mat');
  expect(store.getState().caveCare?.autoGather).toBe(false);
  expect(saveSession.write).toHaveBeenCalledTimes(1);
});

it('首领默认一令，主动选全部后才用二令，旧八管按七管逐令算，连按只写一次', async () => {
  const id = 'red_furnace_lord';
  store.setState({ worldBoss: { tickets: 2, lastTicketAt: time, crystals: 0, lifeRebirthSeals: 0, records: {
    [id]: { bestBarsBroken: 8, claimedBarMilestones: [1, 3, 5, 8], totalRaids: 1, lifeSlain: false, everSlain: false },
  } } });
  mount(<DutyButton duty={{ kind: 'boss', bossId: id }} />);
  await click('duty-boss');
  expect(button('duty-boss-cost').textContent).toContain('用 1 令');
  act(() => document.querySelector<HTMLButtonElement>('fieldset button')!.click());
  expect(button('duty-boss-cost').textContent).toMatch(/每令扫 7 管.*用 2 令.*4 魂晶、6 器魄、12 凡阶/);
  expect(saveSession.write).not.toHaveBeenCalled();
  await act(async () => { button('duty-boss-confirm').click(); button('duty-boss-confirm').click(); });
  expect(store.getState().worldBoss).toMatchObject({ tickets: 0, crystals: 4, records: { [id]: { bestBarsBroken: 8, lifeSlain: false } } });
  expect(saveSession.write).toHaveBeenCalledTimes(1);
});

it('初缘由本人选两席，获一人即锁，双齐回心愿单', async () => {
  mount(<FirstBond />);
  const slots = host.querySelectorAll<HTMLButtonElement>('.bond-roster button');
  act(() => slots[0].click());
  expect(button('first-bond-confirm').disabled).toBe(true);
  act(() => slots[1].click());
  expect(saveSession.write).not.toHaveBeenCalled();
  await click('first-bond-confirm');
  const sg = readStarGuardians(store.getState());
  const [first, second] = sg.firstBond!;
  const one = grantGuardianCopy(sg, first).sg;
  act(() => store.setState({ starGuardians: one }));
  expect(host.textContent).toContain('已锁');
  expect(host.querySelector('.bond-roster')).toBeNull();
  act(() => store.setState({ starGuardians: grantGuardianCopy(one, second).sg }));
  expect(host.textContent).toContain('回归心愿单');
});

it('游历不投射日课或满令提醒，七道分开显示已付与待分配', () => {
  const noop = () => {};
  mount(<WorldJourneys state={store.getState()} onEnterScene={noop} onOpenWorldScroll={noop} onOpenSheet={noop} />);
  expect(host.textContent).toContain('问剑牌局');
  expect(host.textContent).not.toMatch(/每日|打卡|四拍/);
  expect(host.querySelector('.ui-red-dot')).toBeNull();
  const study = { ...openStudy(), demand: { gear_soul: 300 }, paid: { gear_soul: 200 }, first: { gear_soul: ['1'] } };
  mount(<StudyReading state={{ daoMastery: { exp: { gear_soul: 400 }, naturalTier: {}, study } }} id="gear_soul" />);
  expect(host.textContent).toMatch(/已付经验 400.*尚待分配 100.*首证 · 1\/5/);
});
