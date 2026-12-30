import { afterEach, describe, expect, it, vi } from 'vitest';
import { openingBeats } from '../../data/tiandaoArcs/opening-prologue';
import { openBook } from '../../engine/chronicle/biography';
import { canOpenPrologue, livesOf } from '../../engine/chronicle/livesClock';
import { firstLine, inscribeOpening } from '../../engine/chronicle/livesPrologue';
import type { OpeningMark } from '../../engine/chronicle/livesTypes';
import { checkTiandaoBeats } from '../../engine/chronicle/tiandaoSchema';
import { advanceIdleProduction, calculateOfflineProgress } from '../../engine/offlineEngine';
import { resetMortalLife } from '../../engine/prestigeEngine';
import { createInitialState, parseSave, serializeSave } from '../../engine/saveEngine';
import { createSaveSession, saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import { resetOpening } from '../opening';
import { sceneDuration } from './InkAvgTiming';

const seed = () => createInitialState(Date.now(), () => .5);
const fresh = () => ({ ...seed(), saveStatus: 'ready', saveEpoch: 0 });
const optIn = '?prologue=1';
afterEach(() => { vi.unstubAllGlobals() });

describe('初入山门', () => {
  it('山门雪景：只揭一行，守卷人与入山人两边对话，三十至五十秒才落笔', () => {
    checkTiandaoBeats(openingBeats);
    expect(openingBeats[0].portrait).toBeUndefined();
    expect(openingBeats.length).toBeGreaterThanOrEqual(6);
    expect(openingBeats.length).toBeLessThanOrEqual(8);
    const script = openingBeats.map(b => b.text).join('');
    for (const hook of ['执律司', '封山', '清查旧历遗物', '《长生录》', '冲开经脉', '锁妖塔前两层'])
      expect(script).toContain(hook);
    expect(new Set(openingBeats.map(b => b.portrait).filter(Boolean))).toEqual(new Set(['keeper', 'traveler']));
    expect(sceneDuration(openingBeats)).toBeGreaterThanOrEqual(30000);
    expect(sceneDuration(openingBeats)).toBeLessThanOrEqual(50000);
  });

  it('首帧赠有二十灵气；直接入山、演武及旧版无人值守的路由均保留', () => {
    const s = fresh();
    expect(s.qi).toBe(20);
    expect(canOpenPrologue(s, null, '', false)).toBe(true);
    expect(canOpenPrologue(s, null, '', true)).toBe(false);
    expect(canOpenPrologue(s, null, optIn, true)).toBe(true);
    for (const search of ['?skipPrologue=1', '?sandbox=sect-rts', '?prologue=1&skipPrologue=1']) {
      for (const automated of [false, true]) expect(canOpenPrologue(s, null, search, automated)).toBe(false);
    }
  });

  it('自动保存和重置不会把未读变成已读，灵气和历时可增长', () => {
    const s = fresh();
    const idle = { ...s, ...advanceIdleProduction(s, 4) };
    expect(idle.qi).toBeGreaterThan(s.qi);
    expect(canOpenPrologue(idle, serializeSave(idle), '', false)).toBe(true);
    expect(canOpenPrologue({ ...s, saveEpoch: 3 }, serializeSave(s), optIn, true)).toBe(true);
  });

  it('无人值守的旧档快照不因显式演出而启动剧情', () => {
    for (const schemaVersion of [20, 21]) {
      const raw = JSON.stringify({ ...seed(), schemaVersion });
      const loaded = parseSave(raw)!;
      expect(loaded).not.toBeNull();
      expect(canOpenPrologue({ ...fresh(), ...loaded }, raw, optIn, true)).toBe(false);
    }
    for (const original of ['', '{}', 'bad']) expect(canOpenPrologue(fresh(), original, optIn, true)).toBe(false);
  });

  it('坏卷、只读、已开始修行和其他浮层不插播', () => {
    const s = fresh();
    const pending = calculateOfflineProgress(s, 180).summary;
    for (const change of [
      { saveStatus: 'invalid' }, { saveStatus: 'unavailable' }, { saveStatus: 'stale' }, { bestTowerWave: 1 },
      { realmIndex: 1 }, { reincarnationCount: 1 }, { ascensionCount: 1 },
      { mainQuest: { meditate: 'complete' as const } }, { unlockedMeridians: ['dantian', 'qi_1'] },
      { lives: { ...livesOf(s), prologue: 'blank' as const } }, { pendingOfflineSummary: pending },
    ]) expect(canOpenPrologue({ ...s, ...change }, null, optIn, true)).toBe(false);
  });

  it('开场中途刷新可续看，跳过落档再刷新不复播', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem: (id: string) => storage.get(id) ?? null,
      setItem: (id: string, data: string) => { storage.set(id, data) },
    });
    const session = createSaveSession();
    const { state, saveStatus } = session.load();
    const arrival = canOpenPrologue({ ...state, saveStatus, saveEpoch: 0 }, session.original(), '', false);
    expect(session.write(serializeSave(state, state.lastSavedAt - 1000))).toBe('ready');
    expect(arrival).toBe(true);
    const reload = createSaveSession();
    const again = reload.load();
    expect(canOpenPrologue({ ...again.state, saveStatus: again.saveStatus, saveEpoch: 0 },
      reload.original(), optIn, true)).toBe(true);
    expect(reload.write(serializeSave({ ...again.state, ...inscribeOpening(again.state, 'blank') }))).toBe('ready');
    const skipped = createSaveSession();
    const saved = skipped.load();
    expect(saved.state.lives?.prologue).toBe('blank');
    expect(canOpenPrologue({ ...saved.state, saveStatus: saved.saveStatus }, skipped.original(), '', false)).toBe(false);
  });

  it('读过第二幕后重置，旧已阅不串档；新档自身有记录时原样保留', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem: (id: string) => storage.get(id) ?? null,
      setItem: (id: string, data: string) => storage.set(id, data),
    });
    const original = useWorldStore.getState();
    saveSession.load();
    try {
      useWorldStore.setState({ storyJournal: { seenActs: ['awakening:climax'], sageChoices: {} } });
      original.hardReset();
      const bytes = saveSession.original();
      resetOpening();
      const reset = useWorldStore.getState();
      expect(reset.storyJournal).toBeUndefined();
      expect(saveSession.original()).toBe(bytes);
      expect(canOpenPrologue(reset, bytes, optIn, true)).toBe(true);
      reset.markStoryActSeen('awakening', 'intro');
      resetOpening();
      expect(useWorldStore.getState().storyJournal?.seenActs).toEqual(['awakening:intro']);
    } finally {
      useWorldStore.setState({ ...original, storyJournal: original.storyJournal });
      storage.clear();
      saveSession.load();
    }
  });

  it.each(['sword', 'alchemy', 'travel', 'blank'] as const)('%s：只记一笔；不倒退年月、不定道途，下一世仍在卷首', mark => {
    const start = seed();
    const s = { ...start, ...advanceIdleProduction(start, 37.25) };
    const before = serializeSave(s, 1000);
    const patch = inscribeOpening(s, mark);
    expect(patch).toEqual({ lives: { ...livesOf(s), prologue: mark } });
    expect(serializeSave(s, 1000)).toBe(before);
    const next = parseSave(serializeSave({ ...s, ...patch }, 1000), 1000)!;
    expect(next.lives?.prologue).toBe(mark);
    expect(canOpenPrologue({ ...next, saveStatus: 'ready', saveEpoch: 2 }, serializeSave(next), '', false)).toBe(false);
    expect(next.lives?.elapsed).toBe(s.lives?.elapsed);
    expect(next.lifeDoctrine).toBe('free');
    expect(inscribeOpening(next, 'sword')).toBeNull();
    const reborn = resetMortalLife(next, seed(), null, 0);
    expect(inscribeOpening(reborn, 'sword')).toBeNull();
    const loaded = parseSave(serializeSave(reborn, 1000), 1000)!;
    expect(loaded.lives?.prologue).toBe(mark);
    const [one, two] = openBook(loaded).pages;
    expect(two.hasMotive).toBeUndefined();
    if (mark === 'blank') {
      expect(one.hasMotive).toBeUndefined();
      expect(firstLine(mark)).toBeUndefined();
      expect(openBook(next)).toEqual(openBook(s));
    } else {
      expect(one.hasMotive).toBe(true);
      expect(one.paragraphs[0]).toBe(firstLine(mark));
      expect(openBook(next).pages[0].paragraphs[0]).toBe(firstLine(mark));
    }
  });

  it('题记止于约定的三愿与留白；不能把任意字串、对象伪作旧题', () => {
    const s = seed();
    for (const mark of ['__proto__', 'constructor', 'free', '随意改字', ['sword'], [], null, {}, 1]) {
      expect(inscribeOpening(s, mark as OpeningMark)).toBeNull();
      const raw = JSON.stringify({ ...s, lives: { ...livesOf(s), prologue: mark } });
      expect(parseSave(raw)).toBeNull();
    }
    expect(inscribeOpening({ ...s, mainQuest: { meditate: 'complete' } }, 'sword')).toBeNull();
  });
});
