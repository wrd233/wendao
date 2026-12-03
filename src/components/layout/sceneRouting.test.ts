import { describe, expect, it } from 'vitest';
import type { SystemId } from '../../types/game';
import { sheetBelongsToScene, sheetForGuide, type SceneSheet } from './sceneRouting';

describe('一屏场景与聚光灯', () => {
  it.each<[SystemId, string, SceneSheet | null]>([
    ['meridian', 'meridian-qi_1', 'meridian:map'],
    ['meridian', 'meridian-small_cycle', 'meridian:map'],
    ['meridian', 'meridian-spirit', null],
    ['meridian', 'dantian', null],
    ['meridian', 'breakthrough', null],
    ['cave', 'cave-cell-0-1', null],
    ['cave', 'cave-building-herb_plot', 'cave:building:herb_plot'],
    ['cave', 'cave-seed-corrosive_vine', 'cave:seed:corrosive_vine'],
    ['cave', 'pocket-prepare', 'cave:pocket'],
    ['cave', 'pocket-seal', 'cave:pocket'],
    ['cave', 'pocket-place-2', 'cave:pocket-core:2'],
    ['gear', 'gear-inspect', null],
    ['gear', 'gear-technique-tech_poison_sutra', 'gear:technique:tech_poison_sutra'],
    ['alchemy', 'furnace-start', null],
    ['alchemy', 'furnace-fierce', 'alchemy:settings'],
    ['alchemy', 'furnace-suppress', null],
    ['alchemy', 'furnace-ingredients', 'alchemy:recipes'],
    ['alchemy', 'alchemy-experiment', 'alchemy:experiment'],
    ['clones', 'clone-job-0', 'clones:job:0'],
    ['clones', 'journey-letter', 'clones:letters'],
    ['sect', 'sect-first-job', 'sect:first-disciple'],
    ['sect', 'sect-manifest', 'sect:expedition'],
    ['refining', 'refine-start', 'refining:payment'],
    ['laws', 'law-weave-double_pupil', 'laws:seal:double_pupil'],
    ['laws', 'law-essence', 'laws:income'],
    ['prestige', 'ascend-start', 'prestige:ascension:start'],
    ['prestige', 'immortal-talent-primordial_memory', 'prestige:ascension:talent:primordial_memory'],
    ['combat', 'abyss-enter', null],
    ['combat', 'tower-imprint', null],
  ])('把 %s 的 %s 定位到正确的舞台或浮层', (system, anchor, expected) => {
    expect(sheetForGuide({ system, anchor, hint: '' })).toBe(expected);
  });

  it('更换场景会关闭前一场景的详情，顶栏入口全局可用', () => {
    expect(sheetBelongsToScene('alchemy:recipes', 'alchemy')).toBe(true);
    expect(sheetBelongsToScene('alchemy:recipes', 'combat')).toBe(false);
    expect(sheetBelongsToScene('prestige:ascension:start', 'prestige')).toBe(true);
    expect(sheetBelongsToScene('prestige:ascension:talent:primordial_memory', 'laws')).toBe(false);
    expect(sheetBelongsToScene('shell:gates', 'combat')).toBe(true);
    expect(sheetBelongsToScene('shell:daobody', 'meridian')).toBe(true);
    expect(sheetBelongsToScene('shell:temper', 'cave')).toBe(true);
    expect(sheetBelongsToScene('shell:chests', 'combat')).toBe(true);
  });
});
