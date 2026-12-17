// Production route, isolated V21 import. Reuse V8-13A's CDP input, screenshot
// and local-only page lifecycle; no app imports or privileged game access.
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { connect, hash, mainKey, now } from '../V8-13A/browser-profile.mjs';

export const lessonKey = 'wendao:cave-lesson:v1';
export const cell = n => '[data-formation] [data-cell="' + n + '"]';
export const action = name => '[data-formation] [data-action="' + name + '"]';
export const choice = n => '[data-formation] [data-choice="' + n + '"]';

function fixture(blank, veteran) {
  assert.deepEqual([blank.schemaVersion, blank.realmIndex, blank.caveGrid.length], [21, 0, 5]);
  const s = structuredClone(blank);
  const open = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  s.towerAuto.enabled = false;
  s.alchemy.autoCraft = false;
  Object.assign(s, {
    soundEnabled: false, lastSavedAt: now, caveLeylines: [], qi: 1000,
    sceneIntrosSeen: open, unlockedSystems: veteran ? open : open.slice(0, 4),
    realmIndex: veteran ? 8 : 2, spirit: veteran ? 12000 : 100, spiritStones: veteran ? 1000000 : 500,
    daoTiers: veteran ? { cave_world: 3 } : {}, everDaoTiers: veteran ? { cave_world: 3 } : {},
  });
  if (veteran) {
    s.caveGrid = Array.from({ length: 6 }, (_, row) =>
      Array.from({ length: 6 }, (_, col) => ({ row, col, buildingId: null })));
    Object.assign(s.caveGrid[1][1], { buildingId: 'spirit_spring', level: 1 });
    Object.assign(s.caveGrid[1][2], { buildingId: 'herb_plot', level: 1 });
    Object.assign(s.caveGrid[3][3], { buildingId: 'pocket_core', level: 1, pocketCoreId: 2 });
    s.pocketCores = [1, 2].map(id => ({
      id, generation: id, qiPerSec: id * 45, spiritPerSec: id, relicExpPerSec: id,
    }));
    Object.assign(s.bazaar.blueprints, { sword_corridor: 1, taiji_pool: 1, thunder_hall: 1 });
  }
  return s;
}

export async function openCave(options, lane, veteran, mode) {
  const io = await connect(options);
  const { page, at, use, info, hub, main, phone, step } = io;
  info.lane = lane;
  page.setDefaultTimeout(18000);
  const cdp = await page.context().newCDPSession(page);
  const profile = async () => {
    await page.goto(options.origin);
    await hub();
    await page.waitForFunction(k => !!localStorage.getItem(k), mainKey);
    const guest = fixture(await main(), veteran);
    const raw = JSON.stringify(guest);
    await use('[aria-label="存档与设置"]');
    await use('[data-save-tab=power]');
    await use('[data-power=' + mode + ']');
    await at('html[data-ink-power=' + mode + ']').waitFor({ state: 'attached' });
    await use('[data-save-tab=local]');
    await at('#save-import').fill(raw);
    await use(page.getByRole('button', { name: '导入并替换当前进度', exact: true }));
    await at('dialog[data-sheet="shell:save"]').waitFor({ state: 'detached' });
    await hub();
    const saved = await main();
    assert.equal(saved.schemaVersion, 21);
    assert.equal(saved.realmIndex, guest.realmIndex);
    assert.deepEqual(saved.pocketCores, guest.pocketCores);
    assert.deepEqual(saved.caveGrid, guest.caveGrid);
    assert.deepEqual(saved.bazaar.blueprints, guest.bazaar.blueprints);
    assert.equal(await io.raw(lessonKey), null);
    step('import', {
      schema: saved.schemaVersion, realm: saved.realmIndex, size: saved.caveGrid.length,
      coreGenerations: saved.pocketCores.map(c => c.generation), tier: saved.daoTiers.cave_world ?? 0,
      mode, sha256: hash(raw), caveSha256: hash(JSON.stringify(saved.caveGrid)),
    });
    await use(at('[data-hub-entry=cave], [data-hub-entry=dock-cave]').filter({ visible: true }).first());
    await at('[data-guide=cave-grid]').waitFor();
    await wait(320);
    assert.equal(await at('[data-formation]').count(), 0);
  };
  const position = async target => {
    const el = typeof target === 'string' ? at(target) : target;
    await el.waitFor();
    return el.evaluate(node => {
      const r = node.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (!(r.width && r.height && node.contains(document.elementFromPoint(x, y))))
        throw new Error('Target covered: ' + node.outerHTML.slice(0, 200));
      return { x, y };
    });
  };
  const drag = async (a, b, preview, cancel = false) => {
    const [from, to] = await Promise.all([position(a), position(b)]);
    const emit = (type, point) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: point ? [{ ...point, id: 1, radiusX: 5, radiusY: 5 }] : [],
    });
    if (phone) await emit('touchStart', from);
    else { await page.mouse.move(from.x, from.y); await page.mouse.down(); }
    const segments = 4;
    for (let i = 1; i <= segments; i++) {
      const x = from.x + (to.x - from.x) * i / segments, y = from.y + (to.y - from.y) * i / segments;
      if (phone) await emit('touchMove', { x, y });
      else await page.mouse.move(x, y);
    }
    if (preview) await preview();
    if (phone) {
      await emit(cancel ? 'touchCancel' : 'touchEnd');
      // Let Chromium finish routing the previous touch sequence before
      // starting a fresh tap on a control mounted by that very release.
      if (b === cell(7) || b === cell(17)) await wait(420);
    } else { if (cancel) await page.keyboard.press('Escape'); await page.mouse.up(); }
    info.gestures++;
  };
  const lifecycle = async event => {
    await page.evaluate(name => window.dispatchEvent(new PageTransitionEvent(name)), event);
    await wait(100);
  };
  return Object.assign(io, { profile, drag, position, lifecycle, cdp });
}
