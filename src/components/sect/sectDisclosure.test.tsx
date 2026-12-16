import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, parseSave, resumeCultivation, SAVE_KEY, serializeSave } from '../../engine/saveEngine';
import { RTS_DRILLS } from '../../data/sectRtsDrills';
import { buildSectRtsContext, settleSectRts } from '../../engine/sectRtsBridge';
import type { GameState } from '../../types/game';
import { firstVeinLetter, sectDisclosure, sectFocus } from './sectRtsPresentation';
import { FirstVeinReport, SectDock, SectMissive } from './sectDisclosureView';
import { sectWatch } from './sectWatch';

function mountain(): GameState {
  const initial = createInitialState(1790000000000);
  return {
    ...initial, realmIndex: 6, daoTiers: { sect_court: 1 }, everDaoTiers: { sect_court: 7 },
    sect: { ...initial.sect, name: '青崖剑宗', serial: 1,
      disciples: [{ id: 1, name: '江月', rank: 2, root: 'earth', trait: 'lucky', job: 'guard', progressSec: 0 }] },
  };
}

function front(state: GameState, offer = true) {
  const { tier } = sectDisclosure(state);
  const open = () => {};
  return renderToStaticMarkup(<>
    <SectMissive tier={tier} watch={sectWatch(state)} offer={offer} open={open} practice={open} />
    <SectDock tier={tier} disciples={state.sect.disciples.length} veins={state.sect.controlledVeins.length} open={open} />
  </>);
}

afterEach(() => vi.unstubAllGlobals());

describe('三层山门 · 只以本世实据开卷', () => {
  it('初开山门不借前世、阅印或弟子人数提前展卷，演练不挡初征', () => {
    const s = mountain();
    s.sectRts.everVictories = 12;
    s.sectRts.clearedDrills = [RTS_DRILLS[0].mapId];
    expect(sectDisclosure(s).tier).toBe(1);
    expect(front(s)).toContain('data-sect-main="rehearse"');
    const battle = front(s, false);
    expect(battle).toContain('data-sect-main="march"');
    expect(battle).toContain('sect:vein:jade_spring');
    expect(battle).not.toMatch(/演武|大比|灌顶|传承|洗髓|外门|转职/);
    s.sect.disciples = [];
    expect(front(s, false)).toContain('data-sect-main="recruit"');
    s.sect.name = null;
    s.daoTiers.sect_court = 7;
    expect(sectDisclosure(s)).toMatchObject({ tier: 1, founded: false });
  });

  it('真实首胜与同脉占领只算一次；不把演练、失败或第一封捷报当作第二脉', () => {
    const s = mountain();
    const config = buildSectRtsContext(s, 1, 'jade_spring', 'conquest')!;
    const fail = { won: false, clearSec: 36, flankTriggered: true, recaptureTriggered: false };
    expect(sectDisclosure({ ...s, ...settleSectRts(s, config, fail) }).tier).toBe(1);
    const next = { ...s, ...settleSectRts(s, config, { ...fail, won: true }) };
    expect(sectDisclosure(next)).toMatchObject({ tier: 2, firstVein: 'jade_spring' });
    expect(front(next)).toContain('data-sect-dock="halls"');
    expect(front(next)).not.toMatch(/重温|演武|大比|传承/);
    const report = renderToStaticMarkup(<FirstVeinReport captain="江月" place="玉壶浅脉" finish={() => {}} />);
    expect(report).toMatch(/江月.*玉壶浅脉/);
    next.sect.controlledVeins = [];
    expect(sectDisclosure(next)).toEqual({ tier: 2, founded: true, firstVein: undefined });
    next.sect.controlledVeins = ['bamboo_glen'];
    expect(sectDisclosure(next).tier).toBe(3);
  });

  it('遣徒据脉也能开弟子堂；高阶六人不铺名册、对手或传承，只留一份军书', () => {
    const s = mountain();
    s.sect.controlledVeins = ['jade_spring'];
    expect(sectDisclosure(s).tier).toBe(2);
    s.sect.disciples = Array.from({ length: 6 }, (_, i) => ({ ...s.sect.disciples[0], id: i + 1 }));
    for (const rank of [1, 3, 7]) {
      s.daoTiers.sect_court = rank;
      s.sect.controlledVeins = rank === 1 ? ['jade_spring', 'ember_valley'] : ['jade_spring'];
      const before = structuredClone(s);
      expect(sectDisclosure(s).tier).toBe(3);
      const html = front(s);
      expect(html.match(/data-sect-main=/g)).toHaveLength(1);
      expect(html).toContain('data-sect-dock="contest"');
      expect(html).not.toMatch(/江月|九州宗门大比|飞升留碑|演武五试|换阵|洗髓/);
      expect(s).toEqual(before);
    }
  });

  it('救场与进行中的战斗优先，不被演练替换', () => {
    const s = mountain();
    s.rescueEvent = { source: 'sect', veinId: 'jade_spring', discipleId: 1 };
    expect(front(s)).toContain('data-sect-watch="sect:expedition"');
    expect(sectFocus(1, { seal: '会', title: '约战', action: '续战', sheet: 'sect:tournament' }, true)).toBe('watch');
    expect(sectFocus(1, { seal: '行', title: '行军', action: '续战', sheet: 'sect:expedition' }, true)).toBe('watch');
  });

  it('无时钟的旧卷进入首个有效时段，存取、续读与多次自动保存仍认同一封捷报', () => {
    const s = mountain();
    s.sect.controlledVeins = ['jade_spring'];
    expect(s.idleClock).toBeUndefined();
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key), setItem: (key: string, value: string) => data.set(key, value),
    });
    firstVeinLetter(s).dismiss();
    const after = resumeCultivation(s, s.lastSavedAt + 1000);
    expect(after.idleClock?.seed).toBe(s.lastSavedAt >>> 0);
    expect(firstVeinLetter(after).hasRead()).toBe(true);
    const raw = serializeSave(after, s.lastSavedAt + 60000);
    const restored = parseSave(raw, s.lastSavedAt + 120000)!;
    expect(firstVeinLetter(restored).hasRead()).toBe(true);
    expect(firstVeinLetter({ ...s, lastSavedAt: s.lastSavedAt + 10 }).hasRead()).toBe(false);
  });

  it('已读仅落本机；换世换卷不串，拒写不阻断交互，主档字节不变', () => {
    const s = mountain();
    const bytes = serializeSave(s, s.lastSavedAt);
    const data = new Map([[SAVE_KEY, bytes]]);
    const setItem = vi.fn((key: string, value: string) => data.set(key, value));
    vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key), setItem });
    const book = firstVeinLetter(s);
    expect(book.hasRead()).toBe(false);
    book.dismiss();
    book.dismiss();
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(firstVeinLetter(s).hasRead()).toBe(true);
    expect(firstVeinLetter({ ...s, reincarnationCount: s.reincarnationCount + 1 }).hasRead()).toBe(false);
    expect(firstVeinLetter({ ...s, ascensionCount: s.ascensionCount + 1 }).hasRead()).toBe(false);
    expect(data.get(SAVE_KEY)).toBe(bytes);
    expect(serializeSave(s, s.lastSavedAt)).toBe(bytes);
    vi.stubGlobal('localStorage', { getItem() { throw Error('拒读'); }, setItem() { throw Error('拒写'); } });
    const blocked = firstVeinLetter(s);
    blocked.dismiss();
    expect(blocked.hasRead()).toBe(true);
  });
});
