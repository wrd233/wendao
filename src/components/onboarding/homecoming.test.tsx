// @vitest-environment jsdom
import { act, type ReactNode, type ContextType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { REALMS, realmForState } from '../../data/realms';
import { INVITATIONS, INVITATION_FLOORS } from '../../data/progressionEconomy/invitations';
import { createGrandInitialState, resumeCultivation } from '../../engine/saveEngine';
import { readLifetime, projectLifetime } from '../../engine/natalCraft/lifetime/core';
import { useWorldStore as store } from '../../store/worldStore';
import { saveSession } from '../../store/saveSession';
import { SceneUiContext } from '../layout/SceneUi';
import { OfflineBriefingModal } from '../modals/OfflineBriefingModal';
import { InvestmentReading } from '../relic/InvestmentReading';
import { useTutorialDirector } from './StrongTutorialOverlay';
import { ActiveInvitation } from './ActiveInvitation';

const time = 1767571200000;
const initial = store.getState();
let root: Root;
let host: HTMLElement;
const mount = (node: ReactNode) => act(() => root.render(node));
const get = (key: string) => document.querySelector<HTMLButtonElement>('[data-testid="' + key + '"]')!;
const click = (key: string) => act(() => get(key).click());
const sample = (r: number, w: number) => ({
  ...createGrandInitialState(time), realmIndex: r, bestTowerWave: w, towerPeakWave: w,
  unlockedSystems: [...REALMS[r].unlocksSystems],
});
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', { locks: { request: (_: string, _o: unknown, f: (lock: object) => boolean) => f({}) } });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(Date, 'now').mockReturnValue(time);
  vi.spyOn(saveSession, 'write').mockReturnValue('ready');
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  store.setState({ ...sample(0, 0), saveStatus: 'ready', saveEpoch: 2, invitations: undefined });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  store.setState({ ...initial, invitations: undefined, pendingCuratedPick: initial.pendingCuratedPick, daoTiers: initial.daoTiers });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Director() {
  useTutorialDirector(true, 2);
  return null;
}

it('未写教学史的 F15 读档不把未决选兵标成学会', () => {
  store.setState({ ...sample(1,15), storyJournal: undefined,
    pendingCuratedPick: { optionIds: ['tower:relic_silk_sword','tower:relic_iron_cleaver'] } });
  mount(<Director />);
  expect(store.getState().storyJournal?.seenBeats ?? []).not.toContain('tut_done:gear_form_compare');
  expect(store.getState().observeInvitation(true, false)?.id).toBe('gear_form_compare');
  expect(saveSession.write).not.toHaveBeenCalled();
});

it.each(INVITATIONS)('邀约 %s 只占一席，弹窗优先，接受只导航', async id => {
  const floor = INVITATION_FLOORS[id];
  const s = sample(floor === 600 ? 10 : floor === 250 ? 5 : floor === 100 ? 2 : floor ? 1 : 0, floor);
  if (floor === 15) s.pendingCuratedPick = { optionIds: ['tower:relic_silk_sword', 'tower:relic_iron_cleaver'] };
  if (floor === 600) {
    s.realmSubStage = 2; s.minorSubStage = 3;
    const realm = realmForState(s);
    Object.assign(s, { qi: realm.qiCap, spirit: realm.breakthroughReq.spiritMin, spiritStones: realm.breakthroughReq.spiritStones });
  }
  store.setState(s);
  const go = vi.fn();
  const ui = { navigateTo: go, followGuide: go, openSheet: go } as unknown as ContextType<typeof SceneUiContext>;
  const view = (blocked: boolean) => <SceneUiContext.Provider value={ui}><ActiveInvitation blocked={blocked} /></SceneUiContext.Provider>;
  mount(view(true));
  const ticket = store.getState().observeInvitation(true, false)!;
  expect(ticket.id).toBe(id);
  await act(async () => { expect(await store.getState().presentInvitation(ticket, () => true)).toBe(true); });
  expect(get('active-invite')).toBeNull();
  mount(view(false));
  expect(get('active-invite').dataset.nodeId).toEqual(id);
  expect(store.getState().observeInvitation(true, false)).toBeNull();
  click('invite-accept');
  expect(go).toHaveBeenCalledTimes(1);
  expect(go.mock.calls[0][0]).toEqual(({0: 'combat', 10: expect.objectContaining({anchor:'read-first-ten'}),
    15: 'shell:curated', 100: 'shell:world-boss', 250: expect.objectContaining({anchor:'clone-job-0'}),
    600: expect.objectContaining({anchor:'ascend-start'})})[floor]);
  expect(get('active-invite')).toBeNull();
  expect(store.getState()).toMatchObject({spiritStones:s.spiritStones, qi:s.qi, towerInk:s.towerInk, clones:s.clones});
  expect(store.getState().starterGuardianPicked).toEqual(s.starterGuardianPicked);
});

it('主动略过不领教学礼，刷新和换世不再占席', async () => {
  const ui = {} as ContextType<typeof SceneUiContext>;
  const view = <SceneUiContext.Provider value={ui}><ActiveInvitation blocked={false} /></SceneUiContext.Provider>;
  mount(view);
  const s = store.getState();
  await act(async () => { await s.presentInvitation(s.observeInvitation(true, false)!, () => true); });
  click('invite-dismiss');
  expect(store.getState().invitations?.shown[0].skipped).toBe(true);
  expect(store.getState().storyJournal).toEqual(s.storyJournal);
  expect(store.getState().spiritStones).toBe(s.spiritStones);
  mount(null);
  store.setState({saveEpoch:3, reincarnationCount:1});
  mount(view);
  expect(store.getState().observeInvitation(true, false)).toBeNull();
  expect(get('active-invite')).toBeNull();
});

it('八小时回单只给一条路，翻账零写、归焦，导航不破境，旧单不推荐', () => {
  const s = resumeCultivation(sample(2,64), time + 28800000);
  store.setState(s);
  const go = vi.fn(), dismiss = vi.fn();
  mount(<OfflineBriefingModal summary={s.pendingOfflineSummary!} onNavigate={go} dismiss={dismiss}/>);
  expect(get('return-card').textContent).toContain('今日可亲手兑现的一件事');
  expect(get('return-wait-reason')).toBeNull();
  expect(get('return-card').textContent).not.toContain('开炉备料');
  click('return-ledger-open');
  expect(get('return-ledger').textContent).toContain('灵石');
  click('return-ledger-close');
  expect(document.activeElement).toBe(get('return-ledger-open'));
  expect(store.getState().pendingOfflineSummary).toBe(s.pendingOfflineSummary);
  expect(saveSession.write).not.toHaveBeenCalled();
  click('return-go');
  expect(go).toHaveBeenCalledWith('meridian','breakthrough');
  expect(dismiss).toHaveBeenCalledTimes(1);
  expect(store.getState()).toMatchObject({qi:s.qi, spiritStones:s.spiritStones, minorSubStage:s.minorSubStage});
  expect(get('return-go')).toBeNull();
  expect(get('return-replay')).toBeTruthy();
});

it('F65 点击前条件有变只更新理由，仍可看初备且不代领', () => {
  const s = resumeCultivation(sample(2,65), time + 28800000);
  store.setState(s);
  const go = vi.fn();
  mount(<OfflineBriefingModal summary={s.pendingOfflineSummary!} onNavigate={go} dismiss={vi.fn()}/>);
  store.setState({pendingCuratedPick:{optionIds:['tower:relic_silk_sword','tower:relic_iron_cleaver']}});
  click('return-go');
  expect(go).not.toHaveBeenCalled();
  expect(get('return-wait-reason').textContent).toContain('选择');
  expect(get('return-card').textContent).toContain('开炉备料');
  expect(store.getState().pendingOfflineSummary).toBe(s.pendingOfflineSummary);
  expect(saveSession.write).not.toHaveBeenCalled();
});

it.each([true, false])('F165 选中真实 78 级不付款，自动出招 %s 分别解释', auto => {
  const s = {...sample(3,164), daoTiers:{gear_soul:3}, spiritStones:265873};
  const book = readLifetime(s);
  Object.assign(book.items.find(o => o.id === book.slots.weapon)!, {stars:3, enhance:60});
  store.setState({...s, ...projectLifetime(s,book), towerInk:{...s.towerInk,auto}});
  mount(<InvestmentReading />);
  expect(get('investment-open').dataset.guide).toBe('read-weapon-quote');
  click('investment-open');
  click('investment-level-78');
  expect(get('investment-level-78').getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelector('[data-investment]')?.textContent).toContain(auto ? '本关估计每秒伤害' : '当前为手动出招');
  expect(store.getState().spiritStones).toBe(s.spiritStones);
  expect(saveSession.write).not.toHaveBeenCalled();
});
