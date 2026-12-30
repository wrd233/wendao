import { describe, expect, it } from 'vitest';
import { PORTRAITS, type TiandaoBeat, type TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';
import { castAt, mirrorInk, portraitFile } from './InkAvgBlocking';
import { beatTiming, sceneDuration } from './InkAvgTiming';

describe('纸上停连', () => {
  it('逗号短歇、句号长歇，不在末字之后重复加时', () => {
    const score = beatTiming({ text: '雨，歇。灯', pause: 300 });
    expect(score.offsets).toEqual([0, 74, 313, 387, 751]);
    expect(score.reveal).toBe(965);
    expect(score.hold).toBe(1600);
    expect(score.settle).toBe(620);
  });

  it('组合字与扩展汉字各只点亮一次，句末的引号不另作停拍', () => {
    expect(beatTiming({ text: '𠮷e\u0301。』' }).glyphs).toEqual(['𠮷', 'e\u0301', '。', '』']);
    expect(beatTiming({ text: '雪……」' }).offsets).toEqual([0, 74, 148, 222]);
  });

  it('自动阅读只在中间停留，末句待抉择，不算玩家作答时间', () => {
    const score = [{ text: '雨', pause: 100 }, { text: '歇。', pause: 200 }];
    expect(sceneDuration(score)).toBe(2222);
    expect(sceneDuration(score)).toBe(2222);
    expect(sceneDuration([])).toBe(0);
    expect(beatTiming({ text: '字'.repeat(72), pause: 3000 }).hold).toBe(6900);
  });
});

describe('山门候场', () => {
  const beats: readonly TiandaoBeat[] = [
    { text: '夜色里，山门还开着。' },
    { speaker: '守卷人', text: '你来晚了。', portrait: 'keeper', side: 'left', mood: 'lowered' },
    { speaker: '你', text: '还有人？', portrait: 'traveler', side: 'right' },
    { speaker: '檐下', text: '还有我。' },
    { speaker: '小满', text: '等你一冬了。', portrait: 'xiaoman', side: 'left', mood: 'lamp' },
    { speaker: '守卷人', text: '笔在这儿。', portrait: 'keeper' },
  ];
  const seen = (index: number) => castAt(beats, index).filter(x => x.visible);

  it('没有出场则不画人，两人轮流开口，画外声让双方安静等候', () => {
    expect(seen(0)).toEqual([]);
    expect(seen(1)).toEqual([{ id: 'keeper', mark: 'left', face: 'lowered', visible: true, speaking: true }]);
    expect(seen(2).map(x => [x.id, x.speaking])).toEqual([['keeper', false], ['traveler', true]]);
    expect(seen(3).map(x => [x.id, x.speaking])).toEqual([['keeper', false], ['traveler', false]]);
  });

  it('同侧换人不影响另一侧，特写收走双人；回看仍是原来的席位', () => {
    const before = structuredClone(beats);
    expect(seen(4).map(x => [x.id, x.mark])).toEqual([['traveler', 'right'], ['xiaoman', 'left']]);
    expect(seen(5)).toEqual([{ id: 'keeper', mark: 'center', face: 'still', visible: true, speaking: true }]);
    expect(seen(2).map(x => x.id)).toEqual(['keeper', 'traveler']);
    expect(beats).toEqual(before);
  });

  it('双人同向而坐时转向对方，单人特写尊重原画方向', () => {
    expect(mirrorInk('keeper', 'left')).toBe(true);
    expect(mirrorInk('traveler', 'left')).toBe(false);
    for (const id of PORTRAITS) {
      expect(mirrorInk(id, 'center')).toBe(false);
      expect(mirrorInk(id, 'left')).not.toBe(mirrorInk(id, 'right'));
    }
  });

  it('只解析画谱内的本地印本，非法名字连候场也不能进入', () => {
    for (const id of PORTRAITS) expect(portraitFile(id)).toBe('art/portraits/' + id + '.webp');
    for (const raw of ['toString', '__proto__', '../art', 'https://example.invalid/a']) {
      const portrait = raw as TiandaoPortrait;
      expect(portraitFile(portrait)).toBeUndefined();
      expect(castAt([{ text: '……', speaker: '来客', portrait }], 0)).toEqual([]);
    }
  });
});
