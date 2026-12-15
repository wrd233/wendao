// Independent, synthetic old-shape characters. Enter through Settings, never
// an application API. The regular fresh climbs never use these fixtures.
import assert from 'node:assert/strict';

async function imported(client, version) {
  await client.fresh();
  const { p, use, check, inspect, read } = client;
  const original = await read();
  const role = {
    ...original, lastSavedAt: Date.now(), schemaVersion: version, soundEnabled: false,
    towerAuto: { ...original.towerAuto, enabled: false },
  };
  delete role.towerInk;
  if (version === 20) {
    Object.assign(role, { spiritStones: 2048, bestTowerWave: 5, towerPeakWave: 5 });
    for (const key of ['crossRealmRecords', 'swordGrimoire', 'equippedGrimoire', 'tamedSwordSpirits',
      'boundSwordSpirits', 'swordBreakerStance', 'swordTrials', 'legacyV20Privileges']) delete role[key];
  } else {
    Object.assign(role, {
      realmIndex: 4, spiritStones: 2100, bestTowerWave: 0, towerPeakWave: 0, towerRewardWave: 0,
      unlockedSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena'],
      daoTiers: { alchemy_sage: 2 }, everDaoTiers: { alchemy_sage: 2 },
      pills: { battle_focus: 2, battle_fury: 2 }, battlePillSlots: ['battle_focus', 'battle_fury'],
      alchemy: { ...original.alchemy, autoCraft: false },
    });
  }
  await use('button[aria-label="存档与设置"]');
  const box = p.locator('#save-import');
  await box.fill(JSON.stringify(role));
  await use(p.getByRole('button', { name: '导入并替换当前进度', exact: true }));
  await box.waitFor({ state: 'hidden' });
  const migrated = await inspect('合成 V' + version);
  check(migrated.schemaVersion === 21 && migrated.towerInk.stance === 'A' && !migrated.towerInk.bouts,
    'V' + version + ' 无 towerInk 也能初始化塔前');
  for (const k of ['spiritStones', 'bestTowerWave', 'towerPeakWave', 'towerRewardWave', 'pills', 'battlePillSlots']) {
    assert.deepEqual(migrated[k], role[k], 'V' + version + ' 导入不动原有 ' + k);
  }
}

// Simulate a full disk only at the exact primary save write after floor 1.
// Backup, launch and pre-combat writes are real. A reload discards the stub.
async function watchSave(p, key, fault) {
  return p.evaluateHandle(({ saveKey, fault }) => {
    const writes = [];
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (this === localStorage && key === saveKey) {
        const { bestTowerWave: best, spiritStones: stones, towerInk, pills } = JSON.parse(value);
        if (fault && best > 0) {
          writes.push({ best, stones, bouts: towerInk.bouts, pills, rejected: true });
          throw new DOMException('No space in isolated test context', 'QuotaExceededError');
        }
        write.call(this, key, value);
        if (towerInk.bouts > 0) writes.push({ best, stones, bouts: towerInk.bouts, pills, rejected: false });
        return;
      }
      return write.call(this, key, value);
    };
    return writes;
  }, { saveKey: key, fault });
}

async function playMedicated(client, fault) {
  await imported(client, 21);
  const { p, check, use, key, inspect, snap, action } = client;
  await use('button.peak-combat');
  const auto = p.locator('[data-tower=auto]');
  if (await auto.getAttribute('aria-pressed') !== 'true') await use(auto);
  const trace = await watchSave(p, key, fault);
  await use('[data-guide=tower-enter]');
  // A high-level role may one-shot the first room. Record the write itself,
  // not a guessed minimum combat duration.
  await p.waitForFunction(events => events.length > 0, trace);
  const [first] = await trace.jsonValue();
  const oneEach = { battle_focus: 1, battle_fury: 1 };
  assert.deepEqual(first.pills, oneEach);
  check(first.bouts === 1 && !first.rejected && first.best === 0, '首层确实开打，双丹各用一枚');
  if (!fault) {
    await p.waitForFunction(events => events.some(e => e.bouts === 2), trace, { timeout: 24000 });
    const writes = await trace.jsonValue();
    await trace.dispose();
    action('合成 · 照常连战', { writes });
    const next = writes.find(e => e.bouts === 2);
    assert.deepEqual(next.pills, oneEach);
    check(!next.rejected && next.best === 1, '自然续层不再扣丹');
    return;
  }
  await p.locator('[data-tower-flow=blocked][data-tower-floor="1"]').waitFor({ timeout: 24000 });
  await p.waitForTimeout(1400);
  const attempts = (await trace.jsonValue()).filter(e => e.rejected);
  await trace.dispose();
  const issue = await p.locator('.tf-message [role=alert]').innerText();
  action('满盘 · 拒绝写入', { issue, first, attempts });
  await snap('quota');
  check(attempts.length && attempts.every(a => a.best === 1 && a.bouts === 1) && issue.includes('未存妥'),
    '只拒绝真实一层战果写入，明确告知未存妥');
  check(!await p.locator('[data-outcome],.tf-crossing,[data-tower-floor="2"]').count(),
    '满盘等待超过一个捷报时窗，不报喜、不擅闯下一层');
  const original = await inspect('合成 · 满盘');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.locator('.hub-mountain').waitFor();
  const reloaded = await inspect('合成 · 满盘后刷新');
  for (const record of [original, reloaded]) {
    assert.deepEqual([record.spiritStones, record.bestTowerWave, record.towerRewardWave, record.pills,
      record.towerInk.bouts, record.towerInk.conquered], [2100, 0, 0, oneEach, 1, []],
    '满盘时只保留开战，不重复扣费或领奖');
  }
  assert.deepEqual(reloaded.herbs, original.herbs);
}

export async function exerciseImports(client) {
  await imported(client, 20);
  await playMedicated(client, false);
  await playMedicated(client, true);
}
