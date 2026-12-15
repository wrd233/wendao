import assert from 'node:assert/strict';

// 由 browser.mjs 的双视口路径调用。另开空白上下文，绝不沿用上一幕的档。
// 仅起阵与两株年龄为合成条件，收成、护阵、镶核和升代均通过生产页面点击。
export async function verifyCaveCare({ profile, read, use, by, step, close, shot, page }) {
  await profile();
  const seed = await read();
  assert.equal(seed.schemaVersion, 21);
  Object.assign(seed, {
    realmIndex: 8, realmSubStage: 0, qi: 500_000_000, spiritStones: 1_000_000, spirit: 12_000,
    sceneIntrosSeen: ['meridian', 'combat', 'cave', 'alchemy', 'gear'], soundEnabled: false,
    unlockedSystems: 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' '),
    caveLeylines: [], daoTiers: { cave_world: 3 }, everDaoTiers: { cave_world: 3 }, lastSavedAt: Date.now(),
    caveCare: { autoGather: true, decor: ['pine', 'tea'], gentleSealUsed: false },
  });
  seed.towerAuto.enabled = false;
  seed.alchemy.autoCraft = false;
  const loop = [
    [0, 0, 'spirit_spring'], [0, 1, 'herb_plot'], [0, 2, 'pill_furnace_node'], [0, 3, 'meditation_mat'],
    [1, 3, 'sword_pool'], [2, 3, 'spirit_spring'], [2, 2, 'herb_plot'], [2, 1, 'pill_furnace_node'],
    [2, 0, 'meditation_mat'], [1, 0, 'sword_pool'],
  ];
  for (const [row, col, id] of loop) {
    const slot = seed.caveGrid[row][col];
    slot.buildingId = id;
    slot.level = 3;
    if (id === 'herb_plot') {
      const keptSec = row ? 60_000 : 600_000;
      slot.farm = { herbId: 'green_spirit_grass', plantedAt: seed.lastSavedAt - keptSec * 1000, progressSec: 300, keptSec };
    }
  }
  const sameLayout = s => {
    assert.equal(s.caveGrid.flat().filter(c => c.buildingId).length, 10);
    for (const [r, c, id] of loop) {
      assert.equal(s.caveGrid[r][c].buildingId, id);
      assert.equal(s.caveGrid[r][c].level, 3);
    }
  };
  const portal = async () => {
    await use('[data-hub-entry=dock-cave]');
    await by('[data-guide=cave-grid]').waitFor();
  };
  const tool = id => '[data-v8-cave=' + id + ']';
  const button = text => 'dialog[open] button:has-text("' + text + '")';
  const seal = async () => {
    await use('button[aria-label="掌中洞天"]');
    await use('[data-guide=pocket-seal]');
    assert(await by(button('封装并清空阵盘')).isDisabled());
    assert(await by(tool('gentle')).isEnabled());
  };
  await profile(seed);
  await portal();
  await shot('full-ring');
  assert.equal(await by('.cave-kept').count(), 2);
  await use('[data-guide=cave-cell-0-1]');
  assert(await by('[data-guide=cave-remove]').isDisabled());
  assert(await by(tool('pluck')).isEnabled());
  await shot('cave-age');
  await use(tool('pluck'));
  const before = await read();
  assert.match(await by('dialog[open]').innerText(), /碧玉凝露兰 ×2/);
  await use(button('确认采珍'));
  const after = await read();
  assert.equal((after.herbs.jade_dew_orchid ?? 0) - (before.herbs.jade_dew_orchid ?? 0), 2);
  assert.equal(after.herbs.green_spirit_grass - before.herbs.green_spirit_grass, 1);
  assert((after.caveGrid[0][1].farm.keptSec ?? Infinity) < 10);
  await use('[data-guide=cave-cell-0-1]');
  assert.equal(await by(tool('pluck')).count(), 0);
  await close();
  step('合成千年珍株 · 采珍留根', { orchid: 2, grass: 1, protected: true, immediateRepeat: false });
  await use('[data-guide=cave-cell-0-2]');
  await use('[data-guide=cave-remove]');
  await by('dialog[data-sheet="cave:reclaim"]').waitFor();
  await use(button('留在原处'));
  sameLayout(await read());
  step('取消拆除，原阵保留');

  await seal();
  await shot('cave-seal');
  await use(tool('gentle'));
  const gentle = await read();
  sameLayout(gentle);
  assert.equal(gentle.pocketCores[0].generation, 1);
  assert.equal(gentle.caveCare.gentleSealUsed, true);
  assert.equal(gentle.spiritStones, before.spiritStones);
  step('一代免费升华，十格原阵全留');

  await by('dialog[data-sheet="cave:pocket"]').waitFor();
  await use('dialog[open] .tile-grid button');
  await use('[data-guide=pocket-place-1]');
  await use('[data-guide=cave-cell-1-1]');
  const installed = await read();
  assert.equal(installed.caveGrid[1][1].pocketCoreId, 1);
  await seal();
  await shot('cave-nested');
  await use(tool('gentle'));
  const nested = await read();
  sameLayout(nested);
  assert.equal(nested.pocketCores[0].generation, 2);
  assert.equal(nested.caveGrid[1][1].buildingId, null);
  assert.equal(nested.pocketCores.length, 1);
  const cost = installed.spiritStones - nested.spiritStones;
  assert.equal(cost, 6190);
  step('二代扣护阵石，旧核不再占格', { cost });
  await page().reload();
  await by('.hub-mountain').waitFor();
  const reloaded = await read();
  sameLayout(reloaded);
  assert.deepEqual(reloaded.pocketCores, nested.pocketCores);
  await profile(reloaded);
  await portal();
  const restored = await read();
  sameLayout(restored);
  assert.deepEqual(restored.pocketCores, nested.pocketCores);
  assert.equal(restored.caveGrid[1][1].buildingId, null);
  assert(restored.caveGrid[2][2].farm.keptSec >= 60_000);
  assert.deepEqual(restored.caveCare.decor, ['pine', 'tea']);
  assert.equal(await by('[data-ornament]').count(), 2);
  assert.equal(await by('.cave-kept').count(), 2);
  step('整页刷新与冷启重读，旧阵、留养药龄、二代核、陈设一致');
}
