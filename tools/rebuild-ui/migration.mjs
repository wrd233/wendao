import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inspect, sameFrame, sha } from './ledger.mjs';

// Only temporary synthetic files supplied by the app/UI. A file chooser path
// uses in-memory buffers; no browser profile, local player save or old key.
export async function migrationWalk(p, { opening, fork, go, settings, closeIfOpen, committed, gearWalk }) {
  async function preview(kind, before, label = kind + '-preview') {
    await p.hit('import');
    await p.expect({ scene: 'import', busy: false });
    await p.hit('import-' + kind);
    await p.button('import-confirm').waitFor();
    const state = await p.expect({ busy: false }, kind === 'v20' ? 'V20' : 'V21');
    assert.match(state.preview, /^[0-9a-f]{64}$/);
    if (kind !== 'v20') {
      for (const [id, expect] of [['fruit', '7→91'], ['source', '5→35']]) {
        const field = await p.page.locator('[data-value="' + id + '"]').innerText();
        assert.equal(field.replace(/\s/g, ''), expect);
      }
    }
    sameFrame(before, await p.check(label, true));
    return state.preview;
  }

  async function open(kind, previous) {
    const hash = await preview(kind, previous);
    await p.hit('import-confirm');
    const saved = await fork(p, previous, 'legacy');
    assert.equal(saved.frames, previous.frames + 1, '试迁不是一笔原子切换');
    assert.equal(saved.original.sha256, hash);
    assert.equal(saved.original.at, saved.pointer);
    assert.equal(saved.original.version, kind === 'v20' ? 20 : 21);
    if (kind !== 'v20') {
      assert.equal(Number(saved.reading.fruit), 91);
      assert.equal(Number(saved.reading.source), 35);
    }
    await settings(p);
    const [download] = await Promise.all([p.page.waitForEvent('download'), p.hit('original')]);
    const original = await readFile(await download.path());
    assert.equal(sha(original), hash);
    assert.equal(original.length, saved.original.bytes);
    assert.equal(JSON.parse(original.toString()).schemaVersion, saved.original.version);
    sameFrame(saved, await p.frame(kind + '-original'));
    p.log.migrations.push({ kind, ...saved.original, downloadVerified: true });
    await closeIfOpen(p);
    return saved;
  }

  const old = await opening(p);
  const v21Writes = await p.writes();
  await preview('v21', old, 'v21-cancel-preview');
  await p.hit('import-cancel');
  await p.expect({ scene: 'opening', busy: false });
  const cancelled = await p.frame('cancelled');
  sameFrame(old, cancelled);
  assert.equal(cancelled.frames, old.frames);
  assert.equal(cancelled.archives, old.archives);
  assert.equal(await p.writes(), v21Writes, 'V21 试迁取消发生写入');
  // A malformed upload must not offer "confirm". It must also leave the
  // opening UI usable for the next genuine attempt.
  await p.hit('import');
  await p.page.locator('input[data-action=file]').setInputFiles({
    name: 'synthetic-truncated.json', mimeType: 'application/json', buffer: Buffer.from('{"schemaVersion":21,'),
  });
  await p.button('export-copy').waitFor();
  assert.equal(await p.button('import-confirm').count(), 0);
  sameFrame(old, await p.check('malformed'));
  await p.hit('import-cancel');
  const entered = await open('v21', old);
  await p.recover(entered, 'v21-restored');
  await settings(p);
  await p.hit('rollback');
  await p.button('confirm-rollback').waitFor();
  sameFrame(entered, await p.check('rollback-preview'));
  await p.hit('confirm-rollback');
  const back = await fork(p, entered, old.start);
  assert.equal(back.domainHash, old.domainHash);
  assert.equal(back.assetsHash, old.assetsHash);
  assert.equal(back.historyHash, old.historyHash);
  assert.notEqual(back.branch, old.branch, '回退没有另开分支');
  const archived = await inspect(p.page, entered.pointer);
  sameFrame(entered, archived);
  assert.deepEqual(archived.original, entered.original, '回退后旧卷原件不可读');
  p.log.rollback = { previous: old.branch, migrated: entered.branch, restored: back.branch,
    cancelledWithoutWriting: true, byteMatch: true, originalRetained: true };
  const prior = await opening(p);
  const writes = await p.writes();
  await preview('v20', prior, 'v20-cancel-preview');
  await p.hit('import-cancel');
  await p.expect({ scene: 'opening', busy: false });
  sameFrame(prior, await p.frame('v20-cancelled'));
  assert.equal(await p.writes(), writes, 'V20 试迁取消发生写入');
  p.log.rollback.v20CancelledWithoutWriting = true;
  const v20 = await open('v20', prior);
  await p.recover(v20, 'v20-restored');
  await gearWalk(p, { go, committed, v20 });
  const summit = await open('summit', await opening(p));
  await go(p, 'heaven');
  if (await p.button('p-heaven-witness').isVisible()) await committed(p, 'p-heaven-witness');
  const ready = await committed(p, 'p-heaven-start');
  const first = await committed(p, 'p-heaven-引');
  assert.equal(ready.trial.steps, 0);
  assert.equal(ready.trial.spent, 0);
  assert.equal(first.trial.steps, 1);
  assert.equal(first.trial.status, 'active');
  assert.equal(first.trial.spent, 3600);
  assert.equal(Number(ready.reading.mind) - Number(first.reading.mind), first.trial.spent);
  const suspended = await committed(p, 'p-heaven-pause');
  assert.deepEqual(suspended.trial, { ...first.trial, status: 'paused' });
  assert.equal(suspended.reading.epoch, summit.reading.epoch);
  assert.equal(suspended.reading.life, summit.reading.life);
  await p.check('paused-heaven', true);
  await p.recover(suspended, 'heaven-reload');
  await go(p, 'heaven');
  await p.button('p-heaven-resume').waitFor();
  await p.expect({ mode: 'writer' }, '已挂起', '第2击', '已耗神识', '3600');
  sameFrame(suspended, await p.check('paused-restored', true));
  const resumed = await committed(p, 'p-heaven-resume');
  assert.deepEqual(resumed.trial, first.trial);
  assert.equal(resumed.reading.epoch, summit.reading.epoch);
  assert.equal(resumed.reading.life, summit.reading.life);
  assert.equal(resumed.reading.source, summit.reading.source);
  assert.equal(resumed.reading.mind, suspended.reading.mind);
  assert.equal(resumed.assetsHash, suspended.assetsHash);
  p.log.heaven = { started: ready.version, afterFirst: first.version,
    paused: suspended.version, resumed: resumed.version, recoveryDigest: suspended.checksum,
    pending: suspended.trial, sameAssets: true, noDuplicateSpend: true };
  await p.check('resumed', true);

  // This route is a second, eligible synthetic V21, not a shortcut through the
  // normal imported biography. Every strike is signed by a real button press.
  let lightning = resumed;
  for (const choice of ['承', '承', '引', '消', '引', '引', '引', '引']) {
    const following = await committed(p, 'p-heaven-' + choice);
    assert.equal(following.trial.steps, lightning.trial.steps + 1);
    assert.equal(Number(lightning.reading.mind) - Number(following.reading.mind),
      following.trial.spent - lightning.trial.spent);
    lightning = following;
  }
  assert.equal(lightning.trial.status, 'ready');
  assert.equal(lightning.trial.steps, 9);
  await p.hit('p-heaven-pick-空核');
  sameFrame(lightning, await p.check('heritage-preview'));
  const sky = await committed(p, 'p-heaven-ascend', { realm: 11 }, '上界 · 混沌深渊', '登临纸');
  assert.equal(sky.reading.life, summit.reading.life);
  assert.equal(sky.reading.epoch, summit.reading.epoch + 1);
  assert.deepEqual([sky.reading.qi, sky.reading.mind, sky.reading.stones], ['42000000', '9500', '30000']);
  assert.equal(sky.irreversible, lightning.pointer);
  await committed(p, 'p-heaven-read');
  const abyss = await committed(p, 'p-heaven-abyss', {}, '第15层');
  assert.equal(abyss.floor, 15);
  await p.check('above', true);
  const rank = await committed(p, 'p-heaven-duel-留步', {}, '磐石');
  assert.equal(rank.rank, 1);
  await p.hit('p-heaven-preview-return');
  sameFrame(rank, await p.check('return-preview'));
  const mortal = await committed(p, 'p-heaven-return', { realm: 0, stones: 75 });
  assert.equal(mortal.irreversible, rank.pointer);
  assert.equal(mortal.reading.life, rank.reading.life + 1);
  assert.equal(mortal.reading.epoch, rank.reading.epoch);
  assert.equal(mortal.reading.source, rank.reading.source);
  await p.recover(mortal, 'mortal-reload');
  p.log.heaven.crossing = { steps: lightning.trial.steps, spent: lightning.trial.spent,
    floor: abyss.floor, rank: rank.rank, before: [summit.reading.life, summit.reading.epoch],
    above: [sky.reading.life, sky.reading.epoch], after: [mortal.reading.life, mortal.reading.epoch],
    source: [summit, sky, rank, mortal].map(step => step.reading.source) };
}
