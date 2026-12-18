// Build through make-fixtures.mjs, with the imports resolved from the checkout under test.
import assert from 'node:assert/strict';
import { createInitialState, parseSave, serializeSave } from './src/engine/saveEngine';
import { createStarterCaveGrid } from './src/engine/caveGrid';
import { REALMS } from './src/data/realms';
import { MAIN_QUEST, STORY_CHAPTERS } from './src/data/mainQuest';
import { storyChaptersView } from './src/engine/questEngine';
import { cultivationGoal } from './src/engine/attentionEngine';
import type { GameState } from './src/types/game';
export const now = Date.UTC(2026, 4, 29, 12);
const serial = (s: GameState, lag = 0) => {
  const raw = serializeSave(s, now - lag);
  const read = parseSave(raw, now);
  assert.equal(read?.schemaVersion, 21);
  for (const field of ['realmIndex', 'unlockedSystems', 'unlockedMeridians', 'mainQuest', 'timeDew', 'reincarnationCount', 'storyChoices', 'bestTowerWave', 'imprintedSweepWave']) {
    assert.deepEqual(read?.[field], s[field], field);
  }
  return raw;
};
function at(realm: number) {
  const s = createInitialState(now);
  Object.assign(s, {
    realmIndex: realm,
    unlockedSystems: [...REALMS[realm].unlocksSystems],
    sceneIntrosSeen: [...REALMS[realm].unlocksSystems],
    soundEnabled: false,
    logs: []
  });
  if (realm >= 2) s.caveGrid = createStarterCaveGrid(5, now);
  s.towerAuto.enabled = false;
  return s;
}
const meridians = ['dantian', 'qi_1', 'qi_2', 'sword_1', 'sword_2', 'spirit_1', 'spirit_2', 'small_cycle'];
function foundation() {
  return Object.assign(at(2), {
    unlockedMeridians: [...meridians],
    bestTowerWave: 5,
    towerPeakWave: 5,
    imprintedSweepWave: 5
  });
}
const claimed = (n: number) => Object.fromEntries(MAIN_QUEST.slice(0, n).map(({
  id
}) => [id, 'claimed' as const]));
export function generate() {
  const noBreath = foundation();
  assert.equal(storyChaptersView(noBreath)[0].steps.filter(x => x.completed).length, 4);
  assert.equal(noBreath.mainQuest.meditate, undefined);
  const records: Record<string, string> = {
    noBreath: serial(noBreath)
  };
  const gate = Object.assign(at(1), {
    realmSubStage: 2,
    qi: 9000,
    spirit: 120,
    spiritStones: 270,
    unlockedMeridians: [...meridians],
    bestTowerWave: 5,
    towerPeakWave: 5,
    imprintedSweepWave: 5
  });
  assert(cultivationGoal(gate).ready, 'actual Foundation gate');
  assert.equal(gate.mainQuest.meditate, undefined);
  records.crossFoundation = serial(gate);
  const tower = (best: number, imprinted: number) => serial(Object.assign(foundation(), {
    bestTowerWave: best,
    towerPeakWave: best,
    imprintedSweepWave: imprinted,
    mainQuest: claimed(8)
  }));
  records.tower5 = tower(5, 5);
  records.tower10 = tower(10, 5);
  records.towerDone = tower(10, 10);
  const sword = Object.assign(at(3), {
    unlockedMeridians: [...meridians],
    realmSubStage: 2,
    qi: 20_000_000,
    spirit: 1000,
    spiritStones: 4000,
    bestTowerWave: 25,
    towerPeakWave: 25,
    lifeManualTowerWave: 25,
    towerManualFirstClears: [25],
    relicSpiritExp: {
      relic_wooden_sword: 100
    },
    mainQuest: claimed(10)
  });
  assert(cultivationGoal(sword).ready, 'sword proof must actually satisfy the live rite');
  records.sword = serial(sword);
  records.sect0 = serial(Object.assign(at(6), {
    unlockedMeridians: [...meridians],
    mainQuest: claimed(19),
    spiritStones: 20000
  }));
  for (const n of [117, 119, 120]) {
    const s = Object.assign(foundation(), {
      timeDew: n,
      mainQuest: claimed(6)
    });
    assert(storyChaptersView(s)[0].ready);
    records['dew' + n] = serial(s);
  }
  records.return8h = serial(Object.assign(foundation(), {
    mainQuest: claimed(6)
  }), 8 * 3600_000);
  records.secondLife = serial(Object.assign(at(0), {
    reincarnationCount: 1,
    everDaoTiers: {
      gear_soul: 3,
      cave_world: 3
    },
    mainQuest: {
      meditate: 'claimed',
      first_meridian: 'archived'
    },
    storyChoices: {
      awakening: 'resolve'
    },
    storyBossVictories: ['awakening'],
    sceneIntrosSeen: ['gear', 'cave']
  }));
  const gear = at(1);
  gear.qi = 1200;
  gear.spirit = 120;
  gear.spiritStones = 300;
  gear.mainQuest = {
    meditate: 'claimed'
  };
  gear.ownedRelics.push('relic_iron_cleaver');
  gear.historicalRelics.push('relic_iron_cleaver');
  gear.relicStars.relic_iron_cleaver = 1;
  gear.relicSpiritExp.relic_iron_cleaver = 0;
  const late = Object.assign(foundation(), {
    timeDew: 117,
    mainQuest: claimed(3)
  });
  return {
    now,
    records,
    extras: {
      openingChoices: serial(gear),
      fixedCompetition: serial(late)
    },
    chapters: STORY_CHAPTERS.map(c => ({
      id: c.id,
      goals: c.goals
    })),
    tasks: MAIN_QUEST.map(s => s.id)
  };
}
