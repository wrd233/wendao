// Test input bundled only by verify.mjs. Compare both production export views,
// not a second implementation of game rules. No Store or player save involved.
import assert from 'node:assert/strict';
import * as form from '/src/engine/combat/combatForm';
import * as fight from '/src/engine/combat/combatForm.ts?scene';
import * as run from '/src/engine/combat/runRules';
import * as dream from '/src/engine/combat/runRules.ts?scene';
import * as beasts from '/src/data/towerBestiary';
import * as paint from '/src/data/towerBestiary.ts?scene';
import * as sect from '/src/engine/sectRtsBridge';
import * as field from '/src/engine/sectRtsBridge.ts?scene';
import * as rts from '/src/data/sectRts';
import * as map from '/src/data/sectRts.ts?scene';
import { SPIRIT_VEINS } from '/src/data/sect';
import { ROGUELIKE_BOONS, BOON_MAP } from '/src/data/roguelike';
import { createInitialState } from '/src/engine/saveEngine';
import { createSectRts, RTS_STEP, stepSectRts } from '/src/engine/sectRtsEngine';

let checks = 0;
function same(a, b, label) {
  assert.deepStrictEqual(a, b, label);
  checks++;
}
const views = [[form, fight], [run, dream], [beasts, paint], [sect, field], [rts, map]];
for (const [a, b] of views) {
  same(Object.keys(a), Object.keys(b), 'export names');
  for (const key of Object.keys(a)) {
    if (typeof a[key] !== 'function') same(a[key], b[key], key);
  }
}

for (const id of rts.RTS_MAP_IDS) {
  same(rts.rtsMap(id) === map.rtsMap(id), true, 'map identity: ' + id);
  same(rts.rtsMapName(id), map.rtsMapName(id), 'map name: ' + id);
}
for (let i = 0; i <= 8; i++) {
  same(rts.daoAuthorities(i), map.daoAuthorities(i), 'authority ' + i);
  for (let j = 0; j <= 8; j++) same(rts.rtsDaoPressure(i,j), map.rtsDaoPressure(i,j), 'pressure ' + [i,j]);
}

const fresh = createInitialState(1000);
const elder = {
  ...fresh, realmIndex: 6, daoTiers: { sect_court: 2 },
  sect: {
    ...fresh.sect, name: '青川宗', faith: 500, serial: 2,
    disciples: [{ id: 1, name: '江月', rank: 7, root: 'earth', trait: 'thunder_child', job: 'garden', progressSec: 0 }],
  },
};
const victory = { won: true, clearSec: 68.4, flankTriggered: true, recaptureTriggered: true };
const start = s => createSectRts(s.mapId, s.root, s.ai, s.attackBonus, s.trait, s);
// Each commander creates two fresh closures. Compare their outputs, not
// function identity; keep the rest strict (including Infinity, Sets, etc.).
function snapshot(battle) {
  const sides = Object.entries(battle.sides).map(([id, side]) => {
    const { hasSoul, traitValue, ...data } = side.modifiers;
    const souls = [data.soul ?? 'relic_cloud_sword', 'relic_heaven_drum'].map(key => hasSoul(key));
    const traits = Object.entries(rts.RTS_TRAITS).flatMap(([trait, values]) =>
      Object.keys(values).filter(key => key !== 'tip').map(key => traitValue(trait, key, 0)));
    return [id, { ...side, modifiers: { ...data, souls, traits } }];
  });
  return { ...battle, sides: Object.fromEntries(sides) };
}

for (const {id, prerequisite} of SPIRIT_VEINS) {
  const state = { ...elder, sect: { ...elder.sect, controlledVeins: prerequisite } };
  const a = sect.buildSectRtsContext(state, 1, id, 'conquest');
  const b = field.buildSectRtsContext(state, 1, id, 'conquest');
  same(Boolean(a && b), true, 'launch ' + id);
  same(a, b, 'initial conditions ' + id);
  const first = start(a), second = start(b);
  for (let i = 0; i < 60; i++) {
    stepSectRts(first, RTS_STEP);
    stepSectRts(second, RTS_STEP);
  }
  same(snapshot(first), snapshot(second), 'simulation ' + id);
  // Pass each producer's output to the opposite consumer.
  same(sect.settleSectRts(state, b, victory), field.settleSectRts(state, a, victory), 'settle ' + id);
}

for (let w = 1; w <= 1000; w++) {
  same(paint.towerKingAt(w), beasts.towerKingAt(w), 'king ' + w);
  for (const zone of Object.keys(beasts.TOWER_BIOMES)) {
    same(paint.towerBeastAt(w, 5, zone), beasts.towerBeastAt(w, 5, zone), 'beast ' + [w, zone]);
  }
  same(run.towerWorldLimit(w > 100, w % 6), dream.towerWorldLimit(w > 100, w % 6), 'limit ' + w);
  same(run.latestTowerCheckpoint(w), dream.latestTowerCheckpoint(w), 'checkpoint ' + w);
  same(run.towerDamage(w, 1234, 23456, 'sword'), dream.towerDamage(w, 1234, 23456, 'sword'), 'hit ' + w);
}

const weapons = {
  flying_sword: 'relic_cloud_sword', heavy_melee: 'relic_iron_cleaver', thunder_cast: 'relic_jiuxiao_spear',
  venom_aura: 'relic_jiuyou_blade', orbit_array: 'relic_zhoutian_ruler',
};
for (const [id, {archetype}] of Object.entries(form.COMBAT_FORMS)) {
  const profile = { combatForm: id, archetypes: [archetype], wishArchetype: archetype };
  const state = { ...fresh, equippedBySlot: { ...fresh.equippedBySlot, weapon: weapons[id] } };
  const a = form.resolveCombatForm(state), b = fight.resolveCombatForm(state);
  same([id, a], [b.id, b], 'form ' + id);
  for (const boon of ROGUELIKE_BOONS) {
    same(fight.applyFormBoons(b, [boon]), form.applyFormBoons(a, [boon]), id + ': ' + boon.id);
  }
  for (let i = 0; i < 20; i++) {
    const fixed = () => i / 20;
    const left = run.rollBoonChoices(45, profile, [], fixed);
    const right = dream.rollBoonChoices(45, profile, [], fixed);
    same(left, right, 'draw ' + [id, i]);
    // hasRerollChoice uses Array.includes by reference, not by boon ID.
    left.forEach((x, n) => same(x === right[n] && x === BOON_MAP[x.id], true, 'boon identity ' + x.id));
    same(run.hasRerollChoice(45, profile, [], right), dream.hasRerollChoice(45, profile, [], left), 'reroll ' + id);
  }
}
export default {checks, views: views.length, maps: rts.RTS_MAP_IDS.length,
  veins: SPIRIT_VEINS.length, boons: ROGUELIKE_BOONS.length, forms: Object.keys(form.COMBAT_FORMS).length};
