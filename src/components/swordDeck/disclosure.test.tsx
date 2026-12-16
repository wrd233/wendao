import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, SAVE_KEY, serializeSave } from '../../engine/saveEngine';
import { legalActions } from '../../engine/swordDeck';
import { decide } from '../../engine/swordDeck/audit';
import type { GameState } from '../../types/game';
import { owner, packPage, readPage } from './checkpoint';
import { artsLesson, chapterBook, recommendation, revealArts, swordPhase } from './disclosure';
import { advance, currentBattle, emptyProfile, settlement, startJourney, type Plan } from './journey';
import { Loadout } from './Loadout';
import { ReplayMenu, SwordGate } from './SwordGate';
import { openTomb, proofPatch } from './world';

const sword = 'relic_wooden_sword';
const profile = emptyProfile();
const plan: Plan = { mode: 'tomb', index: 6, form: 'flying_sword', secondary: 'heavy_melee', from: 0, seed: 4206 };
function world(rank: 4 | 5 | 7, cleared: number): GameState {
  const s = createInitialState(1790000000000);
  return { ...s, realmIndex: 6, daoTiers: { gear_soul: rank }, everDaoTiers: { gear_soul: 7 },
    equippedBySlot: { ...s.equippedBySlot, weapon: sword }, equippedRelics: [sword], natalWeaponId: sword,
    ownedRelics: [sword], tamedSwordSpirits: ['blood'], boundSwordSpirits: { [sword]: 'blood' },
    swordTrials: { ...s.swordTrials, tombCleared: cleared,
      tombBoons: cleared >= 5 ? ['quick_skill', 'low_hp_poise', 'dodge_phantom', 'parry_heal', 'crit_storm'] : [] } };
}
const noop = () => {};
function markup(s: GameState, offer = true, preferShallow = false) {
  const phase = swordPhase(s);
  const cleared = s.swordTrials.tombCleared;
  const main = recommendation(phase, cleared, offer, preferShallow);
  return renderToStaticMarkup(<SwordGate phase={phase} cleared={cleared} main={main}
    book={chapterBook(owner(s, null))} eligible={openTomb(s)} form={plan.form}
    start={noop} skip={noop} change={noop} loadout={noop} more={noop} study={noop} />);
}
function kit(s: GameState) {
  return renderToStaticMarkup(<Loadout world={s} phase={swordPhase(s)} tomb form={plan.form}
    secondary={plan.secondary} scrolls={[]} onForm={noop} onSecond={noop} />);
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('问剑 · 三阶披露与旧剑笺', () => {
  it('七阶也不能凭阶位、演练或旧记提前跳关；未练先聚光，跳过或已过一关只荐浅潭', () => {
    const s = world(7, 0);
    const fresh = markup(s);
    expect(fresh).toContain('data-sword-main="rehearse"');
    expect(fresh).not.toMatch(/data-sword="(?:shallow|deep|loadout|more)"/);
    for (const html of [markup(s, false), markup(world(7, 1)), markup(world(5, 5))]) {
      expect(html).toContain('data-sword-main="shallow"');
      expect(html).not.toMatch(/深冢|易兵|副兵形|器魂|data-sword-form/);
    }
    expect(kit(s)).not.toMatch(/data-sword-form|副兵形|器魂出击/);
  });

  it('四阶初捷不代授五阶易兵，五阶深门只挂一张主卡，兵形与旧卷不堆在正面', () => {
    const first = world(4, 6);
    expect(swordPhase(first)).toBe(2);
    expect(markup(first)).toContain('data-sword-story="shallow"');
    expect(markup(first)).not.toContain('深冢');
    expect(kit(first)).not.toContain('data-sword-form');
    const later = world(5, 6);
    const html = markup(later);
    expect(html).toContain('data-sword-story="deep"');
    expect(html).toContain('data-sword-main="deep"');
    expect(html).not.toMatch(/data-sword-form|sd-set|归雁笺/);
    for (const page of [html, markup(later, false, true)]) expect(page.match(/data-sword-main=/g)).toHaveLength(1);
    expect(markup(later, false, true)).toContain('data-sword-main="shallow"');
    expect(kit(later).match(/data-sword-form=/g)).toHaveLength(5);
    expect(kit(later)).toContain('aria-label="副兵形"');
    const locked = markup({ ...later, boundSwordSpirits: {} });
    expect(locked).toContain('disabled=""');
    expect(locked).toContain('data-sword="study"');
  });

  it('补完第六关才揭幕，未落进主卷前不把战果或器魂提示当作通关', () => {
    const s = world(4, 5);
    const untouched = serializeSave(s, s.lastSavedAt);
    let j = startJourney(s, profile, { ...plan, from: 5 })!;
    j = advance(j, { type: 'lane', index: 0 }, s)!;
    expect(revealArts(swordPhase(s), j)).toBe(false);
    for (let n = 0; n < 200; n++) {
      const b = currentBattle(j)!;
      // Limit the strategy to visible buttons; resolve against the real state.
      const action = decide({ ...b, soulReady: false }, 'read');
      const next = advance(j, action, s)!;
      const ticket = settlement(j, next);
      if (ticket) {
        expect(swordPhase(s)).toBe(1);
        expect(serializeSave(s, s.lastSavedAt)).toBe(untouched);
        const patch = proofPatch(s, ticket, currentBattle(next)!);
        expect(patch?.swordTrials?.tombCleared).toBe(6);
        expect(swordPhase({ ...s, ...patch })).toBe(2);
        return;
      }
      j = next;
    }
    throw Error('第六关未能取证');
  });

  it('深门规则只管新开，合法旧深冢原样续局；已学招式仍由真实战斗决定', () => {
    const s = world(7, 0);
    const j = startJourney(s, profile, { ...plan, index: 15 })!;
    const active = advance(j, { type: 'lane', index: 1 }, s)!;
    const who = owner(s, null);
    const resumed = readPage(s, who, packPage(who, profile, active)).active!;
    expect(resumed).toEqual(active);
    expect(revealArts(swordPhase(s), resumed)).toBe(true);
    expect(swordPhase(s)).toBe(1);
    const b = currentBattle(resumed)!;
    const actions = legalActions(b).map(a => a.type);
    expect(actions).toEqual(expect.arrayContaining(['switch', 'soul', 'domain']));
    expect(artsLesson(b)).toMatch(/易兵.*器魂.*剑势/);
    expect(artsLesson({ ...b, secondary: undefined, domainReady: false })).toBe('唤器魂助攻。');
    expect(artsLesson({ ...b, secondary: undefined, domainReady: false, soulReady: false })).toBeUndefined();
  });

  it('重温可直达任意小节，章节只记本机，主卷、续局与导入边界独立', () => {
    const menu = renderToStaticMarkup(<ReplayMenu close={noop} start={noop} />);
    for (const segment of ['read', 'duel', 'draft']) expect(menu).toContain('data-sword="' + segment + '"');
    const s = world(5, 6);
    const who = owner(s, null);
    const desk = 'wendao:sword-deck:v1';
    const main = serializeSave(s, s.lastSavedAt);
    const live = packPage(who, profile, startJourney(s, profile, plan));
    const data = new Map([[SAVE_KEY, main], [desk, live]]);
    const setItem = vi.fn((key: string, value: string) => data.set(key, value));
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k), setItem });
    const book = chapterBook(who);
    expect(book.has('arts')).toBe(false);
    book.remember('shallow', 'deep');
    book.remember('arts');
    chapterBook(who).remember('arts');
    expect(setItem).toHaveBeenCalledTimes(2);
    expect(chapterBook(who).has('arts')).toBe(true);
    expect(markup(s)).not.toContain('data-sword-story');
    expect(markup(s)).toContain('data-sword-main="deep"');
    expect(chapterBook(owner(s, '换卷')).has('arts')).toBe(false);
    expect(data.get(SAVE_KEY)).toBe(main);
    expect(data.get(desk)).toBe(live);
  });

  it('本机偏好受损或拒写，至多重讲一次，不影响主卡和真实门槛', () => {
    const s = world(5, 6);
    vi.stubGlobal('localStorage', {
      getItem: () => '{',
      setItem: () => { throw Error('无余地'); },
    });
    const book = chapterBook(owner(s, null));
    book.remember('shallow', 'arts');
    expect(book.has('arts')).toBe(true);
    expect(markup(s)).toContain('data-sword-main="deep"');
    expect(markup(world(5, 5))).not.toContain('深冢');
  });
});
