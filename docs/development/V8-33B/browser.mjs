import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { engine } from '../V8-32A/probe.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright');
const api = await engine();
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined,
);
const errors = [];

async function capture(phone, name) {
  const id = (phone ? 'phone' : 'desktop') + '-' + name;
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: phone,
    isMobile: phone,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(9000);
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push([id, m.text()]);
  });
  p.on('pageerror', (e) => errors.push([id, e.message]));
  const at = (sel) => p.locator(sel).first();
  const click = (sel) => at(sel)[phone ? 'tap' : 'click']();
  const wait = (ms) => p.waitForTimeout(ms);

  const start = Date.now();
  const s = api.createInitialState(1798471800000, api.seededRandom(8));

  s.realmIndex = 4;
  s.unlockedSystems = ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena'];
  s.sceneIntrosSeen = s.unlockedSystems;
  s.mainQuest = { meditate: 'claimed', first_meridian: 'claimed' };
  s.unlockedMeridians = ['dantian', 'qi_1'];
  s.spiritStones = 360;
  if (name === 'quest') s.sideQuestBest.four_swords = 1;
  s.bestTowerWave = s.towerPeakWave = s.towerRewardWave = 4;
  s.towerInk.started = s.towerInk.auto = true;
  for (const weapon of [
    'relic_silk_sword',
    'relic_iron_cleaver',
    'relic_jiuxiao_armor',
    'relic_shennian_mask',
    'relic_danhuo_robe',
  ]) {
    s.ownedRelics.push(weapon);
    s.historicalRelics.push(weapon);
    s.relicStars[weapon] = 1;
    s.relicSpiritExp[weapon] = 0;
  }
  await p.clock.setFixedTime(s.lastSavedAt);
  await p.addInitScript((s) => (localStorage.wendao_changsheng_save_v1 ??= JSON.stringify(s)), s);
  const snap = async (tag) => {
    await wait(380);
    await p.screenshot({
      path: import.meta.dirname + '/' + id + tag + '.jpg',
      quality: 92,
    });
  };
  try {
    await p.goto(process.env.URL || 'http://localhost:4332');
    await at('.hub-mountain').waitFor();
    await wait(500);
    if (name === 'quest') {
      await p.getByRole('button', { name: /仙途录/ }).first().click();
      await at('.quest-leaf').waitFor();
    } else {
      const direct = '[data-hub-entry=' + name + ']:visible,[data-hub-entry=dock-' + name + ']:visible';
      if (await at(direct).count()) await click(direct);
      else {
        await click('[data-hub-entry=gates]');
        await click('[data-route=' + name + ']');
      }
      if (name === 'combat') {
        await click('[data-tower=options]');
        await click('[data-tower=prepare]');
        await at('.gf-kit').waitFor();
      } else await at('.zz').waitFor();
    }
    await wait(1100);
    await snap('');

    // Zero horizontal overflow & >= 44px touch targets on slots
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ' horizontal overflow');
    assert(
      await p
        .locator('.ui-slot')
        .evaluateAll((slots) => slots.length > 0 && slots.every((x) => x.offsetHeight >= 44 && x.offsetWidth >= 44)),
      id + ' slot >= 44px',
    );

    if (name === 'gear') {
      assert.equal(await p.locator('.zz nav button').count(), 4);
      assert.equal(await p.locator('.zz>.ui-bar button').count(), 2);
      // Reduced-motion static selected outline check
      assert(
        await at('.ui-slot[aria-pressed=true]').evaluate(
          (el) => getComputedStyle(el).outlineStyle === 'solid' && !el.getAnimations().length,
        ),
      );
      // Bottom action bar stays fixed while section scrolls
      const bar = at('.zz>.ui-bar');
      const y = (await bar.boundingBox()).y;
      await at('.zz section').evaluate((el) => (el.scrollTop = el.scrollHeight));
      assert.equal((await bar.boundingBox()).y, y);
      await at('.zz section').evaluate((el) => (el.scrollTop = 0));

      // JadePopover keyboard, Esc, focus return, and backdrop click
      const info = at('.portrait-wrap .ui-info');
      await info.focus();
      await p.keyboard.press('Enter');
      await at('.ui-jade').waitFor();
      await snap('-jade');
      await p.keyboard.press('Escape');
      await at('.ui-jade').waitFor({ state: 'hidden' });
      assert(await info.evaluate((x) => document.activeElement === x));
      await info.click();
      await p.mouse.click(3, 3);
      await at('.ui-jade').waitFor({ state: 'hidden' });

      // V8-33B: 1-click instant enhance (no full-screen quote interruption!)
      await click('[data-relic-grow]');
      assert.equal(await p.locator('[data-relic-confirm]').count(), 0, 'regular enhance must not open confirm quote');
      assert.match(await at('.zz').innerText(), /强化 1 重/);
      await snap('-enhanced');

      // Rapid second click to verify streak enhance works cleanly
      await click('[data-relic-grow]');
      assert.match(await at('.zz').innerText(), /强化 2 重/);

      // Switch to silk sword -> 形态 (evolution card visible without clipped slots)
      await click('[data-weapon=relic_silk_sword]');
      await at('[aria-label=兵形进化]').waitFor();
      const badge = await at('.portrait-wrap .stamp').boundingBox();
      const trigger = await info.boundingBox();
      assert(badge.y >= trigger.y + trigger.height);
      await snap('-evolution');

      // Heavy action (equip swap) still uses JadeCard confirmation
      await click('[data-try-equip]');
      await at('dialog [data-relic-confirm]').waitFor();
      await p.keyboard.press('Escape');
      await at('[data-try-equip]').waitFor();

      // Check 器传 / 铭纹 / 自由炼器 tabs still work cleanly
      await click('[data-relic-tab=器传]');
      await click('.zz [aria-label=保管]');
      await at('[data-bridge28=B][open]').waitFor();
      await p.keyboard.press('Escape');
      await click('[data-relic-tab=立契]');
      await at('.oath').waitFor();
      await click('[data-relic-tab=归鞘]');
      await click('[data-relic-tab=自由炼器]');
      await at('[data-guide=forge-trial]').waitFor();
    }

    if (name === 'quest') {
      await click('.quest-card .ui-slot');
      await at('.ui-jade').waitFor();
      await p.keyboard.press('Escape');
      await click('.quest-tabs button:nth-child(2)');
      await snap('-side');
      await click('.story-side-list .ui-ready');
      await at('.story-side-list .ui-ready').waitFor({ state: 'hidden' });
      await click('.quest-tabs button:nth-child(3)');
      await click('.quest-tabs button:nth-child(4)');
      await at('.ui-tiles').waitFor();
    }

    if (name === 'combat') {
      assert.equal(await p.locator('.gf-kit .vt-forms button').count(), 5);
      // Verify bottom shortcuts and Enter button are visible inside viewport!
      const enterBtn = at('[data-tower=ready]');
      const enterBox = await enterBtn.boundingBox();
      const vh = phone ? 844 : 800;
      assert(enterBox && enterBox.y + enterBox.height <= vh, id + ' enter button clipped');

      await click('.gf-kit .ui-threat .ui-info');
      await at('.ui-jade').waitFor();
      await p.keyboard.press('Escape');
      await click('.gf-kit [data-stance=B]');
      await at('.gf-kit [data-stance=B][aria-pressed=true]').waitFor();
      await click('.gf-kit [data-stance=A]');
      await click('.gf-kit .ui-tabs button:nth-child(3)');
      await click('.gf-kit .ui-tabs button:first-child');
      await click('.gf-kit [data-kit-relic=relic_silk_sword]');
      await at('.gf-kit [data-kit=change]').waitFor();
      await click('.gf-kit .ui-tabs button:nth-child(2)');
      await click('.gf-kit .ui-tabs button:first-child');
      await wait(300);
      await click('[data-tower=ready]');
      await at('.tf-result').waitFor({ timeout: 60000 });
      await snap('-result');
      assert.equal(await p.locator('.tf-result details').count(), 0);
      await click('.ui-loot .ui-slot');
      await at('.ui-jade').waitFor();
      await p.keyboard.press('Escape');
      await click('.ui-loot .ui-info');
      await at('[data-bridge28=A][open]').waitFor();
      await p.keyboard.press('Escape');
      if (phone) {
        await click('.ui-loot [data-tower=next]');
        await at('[data-ink-duel][data-floor="6"]').waitFor();
      } else {
        await click('.ui-loot .ui-bar button');
        await at('.hub-mountain').waitFor();
      }
    }
    console.log('OK', id, Date.now() - start + 'ms');
  } catch (e) {
    console.log('FAIL', id, e.message, (await at('body').innerText()).slice(-400));
    errors.push([id, e.message]);
  } finally {
    await ctx.close();
  }
}

try {
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : ['gear', 'quest', 'combat'])
    for (const phone of [false, true]) await capture(phone, name);
} finally {
  await browser.close();
  assert.deepEqual(errors, []);
}
