import { describe, expect, it } from 'vitest';
import { sceneDuration } from '../../components/chronicle/InkAvgTiming';
import { sceneBeats } from '../../engine/chronicle/tiandaoBeats';
import { answerTiandao, installOriginal, parseTiandao, pendingTiandao } from '../../engine/chronicle/tiandaoProtocol';
import { createInitialState, parseSave, serializeSave } from '../../engine/saveEngine';
import { BUILTIN_ARCS } from './index';

describe('山中三卷 · 分镜校样', () => {
  it.each(BUILTIN_ARCS)('《$title》手排短句，独白居中，对戏不越轴，自动停在抉择前', async cover => {
    const { scenes } = parseTiandao(await cover.load());
    for (const scene of scenes) {
      const beats = sceneBeats(scene);
      expect(beats, scene.title).toEqual(scene.beats);
      expect(sceneDuration(beats), scene.title).toBeGreaterThanOrEqual(20_000);
      expect(sceneDuration(beats), scene.title).toBeLessThanOrEqual(40_000);
      // Editorial constraints for these three plays, not restrictions on visiting authors.
      expect(beats.slice(0, 2).some(b => b.portrait), scene.title).toBe(true);
      expect(beats.some(b => !b.speaker), scene.title).toBe(true);
      expect(beats.filter(b => b.speaker).length, scene.title).toBeGreaterThanOrEqual(4);
      const cast = new Map<string, string>();
      for (const beat of beats) {
        expect(beat.text.length, scene.title).toBeLessThanOrEqual(36);
        if (!beat.portrait) continue;
        if (beat.portrait === 'traveler') expect(beat.speaker, scene.title).toBe('你');
        const side = beat.side ?? 'center';
        expect(side, scene.title).toBe(cast.get(beat.portrait) ?? side);
        cast.set(beat.portrait, side);
      }
      expect([...cast.values()].sort(), scene.title).toEqual(cast.size === 1 ? ['center'] : ['left', 'right']);
    }
  });

  it('同一卷已装入旧稿时不换书；隔世的声音仍署作旧笺，不冒充当面相见', async () => {
    const now = 1_790_000_000_000;
    const raw = await BUILTIN_ARCS[2].load();
    const pack = parseTiandao(raw);
    const scene = (id: string) => pack.scenes.find(s => s.id === id)!;
    for (const id of ['door', 'tail']) {
      const echoes = sceneBeats(scene(id)).filter(b => b.portrait === 'xiaoman');
      expect(echoes.length).toBeGreaterThan(0);
      expect(echoes.every(b => b.speaker === '小满·旧笺')).toBe(true);
    }

    // A pre-theatre volume keeps its own pages, path and seal across save/reload.
    for (const leaf of pack.scenes) delete leaf.beats;
    const start = createInitialState(now, () => .5);
    const old = { ...start, ...installOriginal(start, JSON.stringify(pack)).patch };
    const answer = answerTiandao(old, pendingTiandao(old)!.token, 'light');
    expect(answer.ok).toBe(true);
    const restored = parseSave(serializeSave({ ...old, ...answer.patch }, now), now)!;
    expect(installOriginal(restored, raw).patch).toBeNull();
    const letter = pendingTiandao(restored)!;
    expect(letter.ordinal).toBe(2);
    expect(letter.beats.map(b => b.text).join('')).toBe(scene('vein').body.replaceAll('\n', ''));
    expect(restored.tiandao!.volumes[0].pack).toEqual(pack);
  });
});
