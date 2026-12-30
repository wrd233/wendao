import { describe, expect, it } from 'vitest';
import { checkTiandaoBeats } from '../../engine/chronicle/tiandaoSchema';
import { departingScene, type FerryCast } from './farewell';

const alone: FerryCast = { sect: '', students: [], swordTier: 0 };
const pupils = [
  { name: '清玄', persona: 'qingxuan', id: '1:qingxuan' },
  { name: '芷药', persona: 'zhiyao', id: '1:zhiyao' },
] as const;

describe('轮回渡口 · 临行一折', () => {
  it('无师门的旅人只见掌灯人；须本世剑道入五阶才由陆青松持剑相送', () => {
    expect(departingScene(alone).portrait).toBe('keeper');
    expect(departingScene({ ...alone, swordTier: 4 }).portrait).toBe('keeper');
    const sword = departingScene({ ...alone, swordTier: 5 });
    expect(sword.portrait).toBe('lu-qingsong');
    expect(sword.beats.some(b => b.speaker === '陆青松' && b.mood === 'sword')).toBe(true);
  });

  it('建宗未收亲传，由阿生相送，不冒认师徒', () => {
    const scene = departingScene({ ...alone, sect: '照溪门', swordTier: 7 });
    expect(scene.portrait).toBe('asheng');
    expect(scene.beats.map(b => b.text).join('')).toContain('照溪门');
    expect(scene.beats.map(b => b.text).join('')).not.toContain('师父');
  });

  it('首徒亲来，不把留给另一人的东西说成自己的，也不提前说已赠', () => {
    const state = { sect: '照溪门', students: pupils, swordTier: 7, gift: { id: '1:zhiyao', name: '候潮' } };
    const before = structuredClone(state);
    const scene = departingScene(state);
    expect(scene.portrait).toBe('qingxuan');
    expect(scene.beats.some(b => b.speaker === '清玄' && b.text.includes('芷药') && b.text.includes('候潮'))).toBe(true);
    expect(scene.beats.map(b => b.text).join('')).not.toMatch(/已赠|收下了|交到了/);
    expect(state).toEqual(before);
    expect(departingScene(state)).toEqual(scene);
  });

  it('亲传无山门亦可送行；失效物主不借他人之口编出托付', () => {
    const scene = departingScene({ ...alone, students: [pupils[1]], gift: { id: 'ghost', name: '候潮' } });
    expect(scene.portrait).toBe('zhiyao');
    expect(scene.beats.map(b => b.text).join('')).not.toMatch(/候潮|清玄|照溪门/);
  });

  it('各本都是真实剧场可读的六至八拍，字短、留白、末句不替玩家做决定', () => {
    for (const cast of [alone, { ...alone, swordTier: 7 }, { ...alone, sect: '归鹤山' },
      { ...alone, students: pupils }, { ...alone, students: pupils, gift: { id: pupils[0].id, name: '青云剑' } }]) {
      const { beats, portrait } = departingScene(cast);
      expect(() => checkTiandaoBeats(beats)).not.toThrow();
      expect(beats.length).toBeGreaterThanOrEqual(6);
      expect(beats.length).toBeLessThanOrEqual(8);
      expect(beats.every(b => b.text.length <= 40 && (!b.portrait || b.portrait === portrait))).toBe(true);
      expect(beats.filter(b => b.portrait).every(b => b.side === 'left')).toBe(true);
      expect(beats.at(-1)?.speaker).toBeUndefined();
      expect(JSON.stringify(beats)).not.toMatch(/undefined|已兵解|结算|重置|回执|指针|封存/);
    }
  });
});
