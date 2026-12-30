import { describe, expect, it } from 'vitest';
import { ODDITY_SLOT_INDEX } from '../../data/bazaar';
import { DAO_CLUES } from '../../data/daoLadder';
import { SCENE_LORE } from '../../data/lore';
import { SIDE_QUESTS } from '../../data/sideQuests';
import { createInitialState } from '../../engine/saveEngine';
import type { SystemId } from '../../types/game';
import { parseCueTokens } from '../visuals/CueText';
import {
  daoClueRoute, daoProofRoute, sheetBelongsToScene, sheetForGuide, sideQuestRoute, storyGoalRoute,
  type SceneSheet,
} from './sceneRouting';

describe('一屏场景与聚光灯', () => {
  it.each<[SystemId, string, SceneSheet | null]>([
    ['meridian', 'meridian-qi_1', null],
    ['meridian', 'meridian-small_cycle', null],
    ['meridian', 'meridian-spirit', null],
    ['meridian', 'meridian-routes', 'meridian:map'],
    ['meridian', 'dantian', null],
    ['meridian', 'breakthrough', null],
    ['cave', 'cave-cell-0-1', null],
    ['cave', 'cave-building-herb_plot', 'cave:building:herb_plot'],
    ['cave', 'cave-seed-corrosive_vine', 'cave:seed:corrosive_vine'],
    ['cave', 'pocket-prepare', 'cave:pocket'],
    ['cave', 'pocket-seal', 'cave:pocket'],
    ['cave', 'pocket-place-2', 'cave:pocket-core:2'],
    ['combat', 'kit-compare-relic_silk_sword', 'combat:prepare'],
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

  it('V21.5 新增抽屉与子面板锚点全部映射到精准浮层或舞台', () => {
    const cases: [SystemId, string, SceneSheet | null][] = [
      ['gear', 'sword-arts', 'gear:sword-arts'],
      ['gear', 'sword-spirits', 'gear:sword-spirits'],
      ['gear', 'sword-scrolls', 'gear:sword-scrolls'],
      ['gear', 'sword-tomb', 'gear:sword-tomb'],
      ['sect', 'sect-tournament', 'sect:tournament'],
      ['sect', 'sect-legacy', 'sect:legacy'],
      ['sect', 'sect-disciple-1', 'sect:disciple:1'],
      ['alchemy', 'alchemy-fires', 'alchemy:fires'],
      ['alchemy', 'alchemy-clues', 'alchemy:clues'],
      ['talents', 'talents-cores', 'talents:cores'],
      ['talents', 'talents-constellations', null],
      ['codex', 'codex-curios', null],
      ['codex', 'codex-synergies', 'codex:synergies'],
      ['market', 'market-oddity', `market:slot:${ODDITY_SLOT_INDEX}`],
      ['cave', 'cave-layout', 'cave:layout'],
      ['meridian', 'meridian-overclock', 'meridian:overclock'],
      ['meridian', 'meridian-temper', null],
      ['prestige', 'ascend-ranks', 'prestige:ascension:ranks'],
    ];
    for (const [system, anchor, expected] of cases) {
      expect(sheetForGuide({ system, anchor, hint: '' })).toBe(expected);
    }
  });

  it('大道实证、十二支线与道途线索均直达精准锚点并附操作步骤提示', () => {
    const state = {
      ...createInitialState(1000),
      realmIndex: 8,
      daoTiers: { alchemy_sage: 2, gear_soul: 4, sect_court: 4 },
      sect: { ...createInitialState(1000).sect, name: '问鼎宗' },
    };
    expect(sheetForGuide(daoProofRoute(state, 'alchemy_sage', { action: 'experiment', label: '亲手试出古方' }))).toBe('alchemy:experiment');
    expect(sheetForGuide(daoProofRoute(state, 'gear_soul', { action: 'tomb', label: '亲通古剑冢六关' }))).toBe('gear:sword-tomb');
    expect(sheetForGuide(daoProofRoute(state, 'gear_soul', { action: 'scrolls', label: '收藏剑意残卷' }))).toBe('gear:sword-scrolls');
    expect(sheetForGuide(daoProofRoute(state, 'sect_court', { action: 'tournament', label: '亲率弟子赢得九州宗门大比' }))).toBe('sect:tournament');
    expect(sheetForGuide(daoProofRoute(state, 'sect_court', { action: 'stele', label: '弟子留碑' }))).toBe('sect:legacy');
    expect(sheetForGuide(daoProofRoute(state, 'talent_sovereign', { action: 'core', label: '嵌入星核' }))).toBe('talents:cores');
    expect(sheetForGuide(storyGoalRoute(state, 'socket_core'))).toBe('talents:cores');
    expect(sheetForGuide(daoClueRoute(state, { dao: 'market_tycoon', source: 'combat', verified: true }))).toBe(`market:slot:${ODDITY_SLOT_INDEX}`);

    for (const quest of SIDE_QUESTS) {
      const route = sideQuestRoute(state, quest.metric);
      expect(route.anchor.length).toBeGreaterThan(0);
      expect(route.stepHint).toBeTruthy();
    }
  });

  it('全 15 场景速查结构与道途线索白话解签均完整', () => {
    const allSystems: SystemId[] = [
      'meridian', 'combat', 'arena', 'cave', 'alchemy', 'market', 'gear', 'forge', 'annals',
      'clones', 'sect', 'refining', 'codex', 'prestige', 'laws', 'talents', 'school',
    ];
    expect(Object.keys(SCENE_LORE).sort()).toEqual([...allSystems].sort());
    for (const id of allSystems) {
      const entry = SCENE_LORE[id];
      expect(entry.role.length).toBeGreaterThan(8);
      expect(entry.steps).toHaveLength(3);
      expect(entry.tips.length).toBeGreaterThanOrEqual(1);
      expect(entry.steps.some(([, text]) => text.includes('【'))).toBe(true);
    }
    for (const bySource of Object.values(DAO_CLUES)) {
      for (const tuple of Object.values(bySource)) {
        expect(tuple).toHaveLength(3);
        expect(tuple[2].length).toBeGreaterThan(8);
      }
    }
  });

  it('CueText 词法解析准确切分行动、词条、数值与未闭合容错', () => {
    expect(parseCueTokens('在「控火丹房」点【神识压炉】吃 +1.5% 本境')).toEqual([
      { kind: 'plain', text: '在' },
      { kind: 'term', text: '「控火丹房」' },
      { kind: 'plain', text: '点' },
      { kind: 'action', text: '【神识压炉】' },
      { kind: 'plain', text: '吃 ' },
      { kind: 'num', text: '+1.5%' },
      { kind: 'plain', text: ' 本境' },
    ]);
    expect(parseCueTokens('保留 {20 枚} 与未闭合【测试')).toEqual([
      { kind: 'plain', text: '保留 ' },
      { kind: 'num', text: '20 枚' },
      { kind: 'plain', text: ' 与未闭合【测试' },
    ]);
  });
});

it('宗道实证先派闲置分身，再按回信和求援状态引路', () => {
  const state = { ...createInitialState(), realmIndex: 6 };
  const target = () => daoProofRoute(state, 'sect_court', { action: 'letter', jumpSystem: 'clones', label: '实证' });
  state.clones.slots[0].job = 'tower';
  expect(sheetForGuide(target())).toBe('clones:job:1');
  state.clones.slots[1].job = 'travel';
  expect(target().anchor).toBe('journey-wait');
  state.clones.notices.push({ serial: 1, eventId: 'robber_pass' });
  expect(target().anchor).toBe('journey-letter');
  state.rescueEvent = { source: 'clones', serial: 1 };
  expect(target().anchor).toBe('clone-rescue');
});
