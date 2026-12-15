// A generated, disposable first-life save, not an export from a player.
// Starting at 化神 avoids grinding through six realms; no V8-04 facts, choices,
// letters, gifts, permissions or reunions are injected. All of those come from UI.
import assert from 'node:assert/strict';

export const SAVE = 'wendao_changsheng_save_v1';
export const SWORD = 'relic_cloud_sword';
export const CARRY = 'relic_thunder_box';
export const TEACH = 'tech_qingyun_sword';
export const RECIPE = 'qi_gathering_pill';
export const NAME = '听雨消寒';
export const SECT = '照溪门';
export const SEAL = { id: 'storm_etch', tierId: 'silver' };

export function seed(raw) {
  const s = structuredClone(raw);
  assert.equal(s.schemaVersion, 21);
  assert.equal(s.realmIndex, 0);
  assert.equal(s.reincarnationCount, 0);
  const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  const held = [...s.ownedRelics, SWORD, CARRY, 'relic_silk_sword'];
  const recipe = { name: NAME, note: 'clear' };
  const field = s.caveGrid[2][1];
  const now = Date.now();
  Object.assign(s, {
    realmIndex: 6, realmSubStage: 1, qi: 14_000_000, spirit: 600, spiritStones: 41850,
    lastSavedAt: now, soundEnabled: true, lifeDoctrine: 'sword', unlockedSystems: systems,
    sceneIntrosSeen: [...systems], bestTowerWave: 25, lifeManualTowerWave: 25, towerPeakWave: 25,
    towerManualFirstClears: [5, 10, 15, 20, 25], towerRewardWave: 25,
    ownedRelics: held, historicalRelics: [...held], inheritedRelicIds: [CARRY],
    equippedBySlot: { ...s.equippedBySlot, weapon: SWORD }, equippedRelics: [SWORD],
    relicStars: Object.fromEntries(held.map(x => [x, x === SWORD ? 3 : 1])),
    relicRefineLevels: { [SWORD]: 2 }, relicSpiritExp: { ...s.relicSpiritExp, [SWORD]: 72, [CARRY]: 120 },
    relicInscriptions: { [SWORD]: { ...SEAL } },
    daoTiers: { gear_soul: 2 }, everDaoTiers: { gear_soul: 2 },
    alchemy: { ...s.alchemy, selectedRecipeId: RECIPE, batch: null, autoCraft: false,
      mastered: { [RECIPE]: 'gentle' }, signatures: { [RECIPE]: recipe } },
    sect: { ...s.sect, name: SECT },
    caveLeylines: [], caveCare: { decor: ['pine', 'tea'], autoGather: true, gentleSealUsed: false },
  });
  Object.assign(field, { buildingId: 'herb_plot', level: 1,
    farm: { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: now - 3600000, keptSec: 3600 } });
  s.towerAuto.enabled = false;
  return s;
}
