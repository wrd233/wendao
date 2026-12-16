import { describe, expect, it } from 'vitest';
import { sceneDuration } from '../../components/chronicle/InkAvgTiming';
import { PORTRAIT_NAMES } from '../../engine/chronicle/tiandaoBeats';
import { checkTiandaoBeats } from '../../engine/chronicle/tiandaoSchema';
import { applyExploration, SCROLLS, explorationView, type ScrollId, type Witness } from '../../engine/exploration';
import { createInitialState, parseSave, serializeSave } from '../../engine/saveEngine';
import { towerRegion } from '../../engine/towerFusion';
import { LIFE_DOCTRINES } from '../singularities';
import { towerKingAt } from '../towerBestiary';
import { inscription, loadScene, scrolls } from './index';

const plain = explorationView(createInitialState(1_700_000_000_000), 'pool').witness;

async function words(id: ScrollId, facts: Partial<Witness>) {
  const play = await loadScene(id, 'deep', { ...plain, ...facts });
  checkTiandaoBeats(play.beats);
  return play.beats.map(beat => beat.text).join('');
}

describe('探幽五卷 · 题壁不冒充战绩，分镜只听当时所见', () => {
  it('题壁诗句逐字对照本相，门槛逐层对照实际登塔', () => {
    const echoes = [5, 25, 30, 45, 50];
    expect(SCROLLS.map(id => scrolls[id].floor)).toEqual([5, 15, 25, 35, 50]);
    SCROLLS.forEach((id, index) => {
      const { floor, king, echoKing, verse, spots } = scrolls[id];
      expect(king).toBe(towerRegion(floor).enemy);
      expect({ name: echoKing, verse }).toEqual(towerKingAt(echoes[index]));
      expect(new Set(spots.map(x => x.name)).size).toBe(3);
    });
  });

  it.each(SCROLLS)('《%s》两幕：对戏不换边，重温不改词，按所选落下同一行题记', async id => {
    const tokens = new Set<string>();
    for (const act of ['core', 'deep'] as const) {
      const facts = { ...plain, realm: 6, life: 2, root: true, duel: true, recipe: true, earlier: { [id]: 0 } };
      const before = structuredClone(facts);
      const scene = await loadScene(id, act, facts);
      expect(facts).toEqual(before);
      expect(await loadScene(id, act, before)).toEqual(scene);
      checkTiandaoBeats(scene.beats);
      // Leave enough room for a complete question even in a 320px portrait frame.
      expect(scene.prompt.length, scene.prompt).toBeLessThanOrEqual(10);
      const positions = new Map<string, string | undefined>();
      for (const b of scene.beats) {
        expect(b.text.length, b.text).toBeLessThanOrEqual(36);
        if (!b.portrait) continue;
        expect(b.speaker).toBe(b.portrait === 'traveler' ? '你' : PORTRAIT_NAMES[b.portrait]);
        expect(b.side).toBe(positions.get(b.portrait) ?? b.side);
        positions.set(b.portrait, b.side);
      }
      expect(scene.beats.slice(0, 2).some(b => b.portrait)).toBe(true);
      expect([...positions.values()].sort()).toEqual(['left', 'right']);
      expect(sceneDuration(scene.beats)).toBeGreaterThan(20_000);
      expect(sceneDuration(scene.beats)).toBeLessThan(45_000);
      for (const c of [0, 1] as const) {
        const option = scene.choices[c];
        expect(option).toMatchObject(inscription(id, act, c));
        expect(option.text).toContain(scrolls[id].name);
        expect(option.consequence).not.toBe(option.text);
        expect(option.hint).not.toContain(option.token);
        tokens.add(option.token);
      }
    }
    expect(tokens.size).toBe(4);
    expect(await words(id, { earlier: { [id]: 1 } })).not.toBe(await words(id, { earlier: { [id]: 0 } }));
  });

  it('先到废殿再去古冢，跨读档重温仍是当夜空窗，不倒填尚未看过的乳名', async () => {
    const now = 1_700_000_000_000;
    let s = { ...createInitialState(now), bestTowerWave: 50, towerPeakWave: 50 };
    for (const id of ['star', 'tomb'] as const) {
      for (const spot of [2, 0, 1] as const) {
        const patch = applyExploration(s, { type: 'see', id, spot });
        expect(patch).not.toBeNull();
        s = { ...s, ...patch };
      }
      const play = explorationView(s, id);
      expect(play.ready).toBe('core');
      const patch = applyExploration(s, { type: 'choose', id, act: 'core', choice: 0, witness: play.witness });
      expect(patch).not.toBeNull();
      s = { ...s, ...patch };
    }
    const restored = parseSave(serializeSave(s, now), now)!;
    expect(restored).not.toBeNull();
    const view = explorationView(restored, 'star');
    const remembered = await loadScene('star', 'core', view.core!.witness);
    expect(remembered.beats[0].text).toContain('山下一户人家吹了灯');
    expect((await loadScene('star', 'core', view.witness)).beats[0].text).toContain('荻');
  });

  it('七道各说各话，通才、散修不冒充已择一道', async () => {
    const lines = new Set<string>();
    for (const dao of Object.keys(LIFE_DOCTRINES) as Witness['dao'][]) {
      lines.add(await words('star', { dao, realm: 6 }));
    }
    expect(lines.size).toBe(9);
    expect(await words('star', { past: true })).toContain('你门下的孩子');
    expect(await words('star', { ascended: true })).toContain('走过天门');
  });

  it('多条来路在对白中也有差别，没发生过的事不可借来', async () => {
    const cases: [ScrollId, Partial<Witness>, string][] = [
      ['pool', { frost: true }, '月霜'], ['pool', { return: true }, '梅枝'], ['pool', { root: true }, '筑基'],
      ['tomb', { duel: true }, '论道台'], ['tomb', { blade: true }, '真家伙'], ['tomb', { sword: 2 }, '剑道'],
      ['kiln', { fire: true }, '异火'], ['kiln', { recipe: true }, '题过方'],
      ['kiln', { favor: true }, '雅集'], ['kiln', { plant: true }, '千年'],
      ['ferry', { market: true }, '辨过真伪'], ['ferry', { snub: true }, '压得人住口'],
      ['ferry', { gift: true }, '赠剑'], ['ferry', { taught: true }, '丹方'], ['ferry', { life: 2 }, '上一世'],
    ];
    for (const [id, facts, expected] of cases) {
      expect(await words(id, {}), expected).not.toContain(expected);
      expect(await words(id, facts)).toContain(expected);
    }
    const mix = await words('ferry', { market: true, snub: true, gift: true, taught: true, life: 2 });
    expect(mix).toContain('回声');
    expect(mix).toContain('一手递剑，一手传方');
    expect(mix).toContain('前世');
  });

  it('四地的选择各能在问星殿回响；未见的景不可写成旧游', async () => {
    const empty = await loadScene('star', 'core', plain);
    const voices = new Set([empty.beats[0].text]);
    for (const id of ['pool', 'tomb', 'kiln', 'ferry'] as const) {
      for (const choice of [0, 1] as const) {
        const result = await loadScene('star', 'core', { ...plain, earlier: { [id]: choice } });
        voices.add(result.beats[0].text);
      }
    }
    expect(voices.size).toBe(9);
    const choices = [0, 1] as const;
    const letters = new Set<string>();
    for (const pool of choices) for (const tomb of choices) for (const kiln of choices) for (const ferry of choices) {
      const result = await loadScene('star', 'core', { ...plain, earlier: { pool, tomb, kiln, ferry } });
      checkTiandaoBeats(result.beats);
      const letter = result.beats[0].text;
      expect(letter.length).toBeLessThanOrEqual(36);
      expect(letter).toContain(tomb === 0 ? '阿荻' : '姐');
      expect(letter).toContain(pool === 0 ? '鞋印' : '梅');
      expect(letter).toContain(kiln === 0 ? '爹已睡了' : '今夜有人替');
      expect(letter).toContain(ferry === 0 ? '岸上' : '船头');
      letters.add(letter);
    }
    expect(letters.size).toBe(16);
  });
});
