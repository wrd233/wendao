// 仅接收当前核的临时运行目录，不寻找、接收或打开玩家档。
import { deepStrictEqual as eq, ok } from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { START as now } from './engine.mjs';
import { auditKeys } from './save-keys.mjs';

const id = 'relic_cloud_sword';
const digest = raw => createHash('sha256').update(raw).digest('hex');

// v21DaoPhase1.test.ts「V20 旧键首载」与 saveEngine.ts 读端。显式旧键投影，
// 不展开 V21 初态，不声称这就是历史写端的完整结构。
function legacyRecord(base, realms, equipmentPatch) {
  const natal = 'relic_wooden_sword';
  return {
    schemaVersion: 20, lastSavedAt: now, realmIndex: 7, realmSubStage: 0,
    qi: 730, spirit: 8000, spiritStones: 200000, bestTowerWave: 29,
    unlockedMeridians: base.unlockedMeridians, unlockedSystems: realms[7].unlocksSystems,
    mainQuest: {}, caveGrid: base.caveGrid, alchemy: base.alchemy,
    daoTiers: { gear_soul: 3, sect_court: 3 }, everDaoTiers: {},
    awakenedSingularities: ['sect_court', 'gear_soul'], activeSingularities: ['gear_soul', 'sect_court'],
    everAwakenedSingularities: ['market_tycoon'], natalWeaponId: natal,
    ownedRelics: [natal], weaponForgeTier: { [natal]: 3 }, relicStars: { [natal]: 5 },
    ...equipmentPatch({ weapon: null, armor: null, artifact: null, ornament: null, natal }),
    retreatBonusQi: 71.25, towerManualFirstClears: [5, 25, 80],
    sectRts: { firstClearedVeins: ['jade_spring'] },
  };
}

function testMigration(old, codec) {
  const raw = JSON.stringify(old);
  const state = codec.parseSave(raw, now);
  ok(state);
  eq(state.schemaVersion, 21);
  eq(state.legacyV20Privileges, { natalSlot: true, fullSeals: old.awakenedSingularities, sectInfusion: true });
  eq(state.daoTiers, { gear_soul: 4, sect_court: 4 });
  eq(state.everDaoTiers.market_tycoon, 4);
  for (const key of ['equippedBySlot', 'weaponForgeTier', 'activeSingularities', 'retreatBonusQi', 'towerManualFirstClears']) {
    eq(state[key], old[key], key);
  }
  eq(state.sectRts.firstClearedVeins, old.sectRts.firstClearedVeins);
  eq(codec.decodeSave(codec.encodeSave(raw)), state);
  const rewritten = codec.serializeSave(state, now);
  eq(codec.parseSave(rewritten, now), state);
  return {
    raw, rewritten, summary: {
      synthetic: true, source: 'v21DaoPhase1.test.ts + migrateV20ToV21', keys: Object.keys(old).length,
      inputTiers: old.daoTiers, outputTiers: state.daoTiers, ever: state.everDaoTiers,
      privileges: state.legacyV20Privileges, natal: state.equippedBySlot.natal, readAfterRewrite: true,
    },
  };
}

// 原串封存后，只触碰独立可写副本。返回恢复串供独立进程和真实浏览器再读。
function rollback(dir, original, codec, inspect) {
  const sealed = join(dir, 'original.json');
  const working = join(dir, 'copy.json');
  const hashBefore = digest(original);
  writeFileSync(sealed, original, { flag: 'wx', mode: 0o400 });
  const read = path => readFileSync(path, 'utf8');
  writeFileSync(working, read(sealed), { flag: 'wx', mode: 0o600 });
  const state = codec.parseSave(read(working), now);
  ok(state);
  const rights = inspect(state);
  const later = codec.serializeSave(state, now + 1000);
  writeFileSync(working, later);
  const saved = codec.parseSave(read(working), now + 1000);
  eq(saved.lastSavedAt, now + 1000);
  eq(inspect(saved), rights);
  const corrupt = later.slice(0, Math.floor(later.length / 2));
  writeFileSync(working, corrupt);
  eq(codec.parseSave(read(working), now), null);
  const hashAfter = digest(read(sealed));
  eq(hashAfter, hashBefore);
  writeFileSync(working, read(sealed));
  const raw = read(working);
  const restored = codec.parseSave(raw, now);
  eq(restored, state);
  eq(inspect(restored), rights);
  eq(codec.decodeSave(codec.encodeSave(raw)), state);
  eq(digest(raw), hashBefore);
  return {
    raw, corrupt,
    summary: {
      hashBefore, savedCopy: digest(later), savedAt: saved.lastSavedAt, corruptRejected: true,
      hashAfter, restored: digest(raw), restoredAt: restored.lastSavedAt,
      rightsMatch: true, exportRoundTrip: true,
    },
  };
}

export async function archive(get, tempDir) {
  const codec = await get('engine/saveEngine');
  const { createInitialState, parseSave, serializeSave } = codec;
  const { useGameStore: game } = await get('store/useGameStore');
  const { REALMS } = await get('data/realms');
  const { RELIC_MAP } = await get('data/relicsAndTechniques');
  const { ASCENSION_RITE } = await get('data/ascension');
  const { equipmentPatch, equipRelicSlot } = await get('engine/gearSetEngine');
  const { grantTreasure } = await get('engine/gachaEngine');
  const { holdsTrueRelic } = await get('engine/equipmentCollection');
  const { phantomStage } = await get('engine/phantomEngine');
  const { canInheritRelic } = await get('engine/prestigeEngine');
  const { validEpochInheritance, completeAscension } = await get('engine/ascensionEngine');
  const { sectGiftCandidates } = await get('engine/sectTeachingEngine');
  const { slot, codexId, rarity } = RELIC_MAP[id];
  const relic = { kind: 'relic', id };
  const fresh = () => createInitialState(now);
  const wire = s => serializeSave(s, now);
  const read = raw => {
    const loaded = parseSave(raw, now);
    ok(loaded, '合成样本未通过 parseSave');
    return loaded;
  };
  const atRealm = index => {
    const base = fresh();
    return { ...base, realmIndex: index, unlockedSystems: [...REALMS[index].unlocksSystems],
      soundEnabled: false, towerAuto: { ...base.towerAuto, enabled: false } };
  };
  function rights(s) {
    return {
      codex: s.discoveredCodex.includes(codexId), history: s.historicalRelics.includes(id),
      copies: s.ownedRelics.filter(x => x === id).length, worn: s.equippedRelics.includes(id),
      holder: Object.keys(s.sectTeaching).find(k => s.sectTeaching[k].relicId === id) ?? null,
      packed: s.inheritedRelicIds.includes(id), chosen: s.epochInheritance?.id === id,
      canWear: !!equipRelicSlot(s, slot, id), canPack: canInheritRelic(s, id),
      canAscend: !!validEpochInheritance(s, relic), canEntrust: sectGiftCandidates(s).includes(id),
      trueRelic: holdsTrueRelic(s, id), stage: s.ownedRelics.includes(id) ? phantomStage(s, id) : null,
      star: s.relicStars[id] ?? null, inscription: s.relicInscriptions[id]?.id ?? null,
      stones: s.spiritStones, era: s.ascensionCount, life: s.reincarnationCount + 1,
    };
  }

  const prior = game.getState();
  const current = () => game.getState();
  // 新建完整状态分支，保留真实动作；Node 环境无 window，不写用户存储。
  const enter = s => game.setState({ ...game.getInitialState(), ...read(wire(s)) }, true);
  const dir = mkdtempSync(join(tempDir, 'archive-'));
  try {
    eq(typeof window, 'undefined');
    eq(Date.now(), now);
    const initial = fresh();
    const fixtures = { 'fresh-v21.json': wire(initial) };
    eq(read(fixtures['fresh-v21.json']), initial);

    // 给定境界，建档药材由旧操作实际扣料、点火并经过一秒。
    enter(atRealm(4));
    const before = current().herbs.green_spirit_grass;
    current().craftPillNow();
    current().tick(1);
    const brewRaw = fixtures['brewing-v21.json'] = wire(current());
    const brew = read(brewRaw);
    const batch = brew.alchemy.batch;
    ok(batch && batch.elapsedSec > 0 && batch.elapsedSec < batch.durationSec);
    ok(brew.herbs.green_spirit_grass < before);
    eq(wire(brew), brewRaw);

    // AA8 条件：境界、弟子、宗阶、铭、满阶虚影和护宗资格为合成；
    // 入库、佩戴、进预选、授业、收回、再抽都调用冻结入口。
    const seed = atRealm(10);
    const disciple = { id: 1, name: '问叶', rank: 6, root: 'wood', trait: 'steady_hand',
      job: 'guard', tier: 'inner', progressSec: 0 };
    const heard = {
      ...seed, realmSubStage: 2, spiritStones: 97531, daoTiers: { sect_court: 2 }, everDaoTiers: { sect_court: 2 },
      sect: { ...seed.sect, name: '问泉', serial: 1, disciples: [disciple] },
      daoEvidence: { sectTournamentWon: true }, pills: { battle_fury: 1 },
      discoveredCodex: [...seed.discoveredCodex, codexId], historicalRelics: [...seed.historicalRelics, id],
    };
    const acquisition = { kind: 'relic', itemId: id, rarity };
    const bag = {
      ...heard, ...grantTreasure(heard, acquisition).nextState, phantomRelicIds: [id],
      relicInscriptions: { [id]: { id: 'reflux_etch', tierId: 'silver' } },
    };
    const states = { codexOnly: rights(read(wire(heard))), bag: rights(read(wire(bag))) };
    enter(bag);
    ok(current().equipRelicSlot(slot, id));
    current().toggleInheritedRelic(id);
    current().chooseEpochInheritance(relic);
    const worn = fixtures['equipped-v21.json'] = wire(current());
    states.worn = rights(read(worn));
    ok(states.worn.worn && states.worn.packed && states.worn.chosen);
    ok(current().setSectLesson(1, relic));
    const backup = rollback(dir, wire(current()), codec, rights);
    const entrusted = read(backup.raw);
    fixtures['entrusted-v21.json'] = backup.raw;
    fixtures['truncated.txt'] = backup.corrupt;
    states.entrusted = rights(entrusted);
    eq(states.entrusted.holder, '1');
    eq(states.entrusted.copies, 1);
    eq(states.entrusted.stones, 97531);
    ok(!states.entrusted.worn && !states.entrusted.packed && !states.entrusted.chosen);
    enter(entrusted);
    eq(current().equipRelicSlot(slot, id), false);
    ok(current().setSectLesson(1, { kind: 'relic', id: null }));
    states.recalled = rights(read(wire(current())));
    ok(!states.recalled.worn && current().equipRelicSlot(slot, id));

    const duplicate = grantTreasure(entrusted, acquisition);
    const again = read(wire({ ...entrusted, ...duplicate.nextState }));
    states.duplicate = rights(again);
    eq(states.duplicate.copies, 1);
    ok(states.duplicate.trueRelic && !states.duplicate.canWear);

    // 给定过完最后一雷的输入，不宣称实际打完雷劫。
    const trial = { strike: ASCENSION_RITE.lightning.length, hp: 1, insight: 0, inheritance: null };
    const ascended = completeAscension({ ...again, ascensionTrial: trial }, trial, fresh());
    ok(ascended);
    const upperRaw = fixtures['ascended-v21.json'] = wire(ascended);
    const upper = read(upperRaw);
    eq(upper.ascensionCount, 1);
    eq(upper.sect.disciples[0].name, disciple.name);
    states.ascended = rights(upper);
    enter(upper);
    ok(current().beginMortalEpoch());
    const returnedRaw = fixtures['returned-v21.json'] = wire(current());
    const returned = read(returnedRaw);
    states.returned = rights(returned);
    eq(returned.reincarnationCount, 1);
    eq(returned.ascensionCount, upper.ascensionCount);

    const migration = testMigration(legacyRecord(initial, REALMS, equipmentPatch), codec);
    fixtures['legacy-v20.json'] = migration.raw;
    fixtures['rewritten-v21.json'] = migration.rewritten;
    fixtures['unsupported-v22.json'] = JSON.stringify({ ...initial, schemaVersion: 22 });
    fixtures['conflicting-v21.json'] = wire({ ...entrusted, inheritedRelicIds: [id] });
    eq(parseSave(fixtures['unsupported-v22.json'], now), null);
    eq(parseSave(fixtures['conflicting-v21.json'], now), null);

    const missing = JSON.parse(backup.raw);
    delete missing.sectTeaching;
    states.omittedTeaching = rights(read(JSON.stringify(missing)));
    ok(states.omittedTeaching.canWear && !states.entrusted.canWear);
    const keys = auditKeys(codec, now, {
      entrusted: JSON.parse(backup.raw), brewing: JSON.parse(brewRaw), worn: JSON.parse(worn),
      ascended: JSON.parse(upperRaw), returned: JSON.parse(returnedRaw), migrated: JSON.parse(migration.rewritten),
    });
    const summary = {
      clock: now, random: 0.5, schema: codec.SCHEMA_VERSION,
      brewing: { grassBefore: before, grassAfter: brew.herbs.green_spirit_grass, batch },
      id, states, migration: migration.summary, rollback: backup.summary, inventory: keys.summary,
      samples: Object.fromEntries(Object.entries(fixtures).map(([key, value]) =>
        [key, { bytes: Buffer.byteLength(value), sha256: digest(value), accepted: !!parseSave(value, now) }])),
    };
    return { summary, inventory: keys.inventory, raw: backup.raw, fixtures };
  } finally {
    game.setState(prior, true);
    rmSync(dir, { recursive: true, force: true });
  }
}
