import assert from 'node:assert/strict';
import { coldRecorder } from './cold-resources.mjs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const key = 'wendao_changsheng_save_v1';
const capture = () => ({
  view: document.querySelector('.app-shell')?.dataset.view,
  dialogs: [...document.querySelectorAll('dialog[open]')].map(e => e.dataset.sheet ?? e.className),
  headers: [...document.querySelectorAll('.story-chapter-head h3,.return-verdict h3,dialog[open] h2')].map(e => e.textContent),
  activeChapter: document.querySelector('.story-ch-pill[aria-pressed=true]')?.getAttribute('aria-label'),
  goals: [...document.querySelectorAll('.story-goal-list li')].map(li => ({
    label: li.querySelector('.story-goal-title')?.textContent,
    done: li.classList.contains('is-done'),
    jump: !!li.querySelector('button:enabled')
  })),
  spotlight: [...document.querySelectorAll('.guide-spotlight')].map(e => ({
    anchor: e.dataset.guide,
    tag: e.tagName,
    clickable: e.matches('button:enabled,input:not(:disabled)') || !!e.querySelector('button:enabled,input:not(:disabled)'),
    hint: e.dataset.guideHint
  })),
  anchors: [...document.querySelectorAll('[data-guide]')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.dataset.guide),
  bossEntry: !!document.querySelector('.story-boss-box button:enabled'),
  choices: [...document.querySelectorAll('.story-choice-btn')].map(e => ({
    label: e.innerText,
    enabled: !e.disabled,
    chosen: e.classList.contains('is-picked')
  })),
  returnVerdict: document.querySelector('.return-verdict')?.innerText,
  received: document.querySelector('.quest-receipt')?.textContent,
  viewport: [innerWidth, innerHeight],
  touch: navigator.maxTouchPoints
});
export async function walk({
  page,
  id,
  phone,
  info,
  phase,
  manifest,
  dir,
  origin,
  sha
}) {
  const $ = s => page.locator(s);
  const settle = () => page.waitForTimeout(170);
  const save = async () => page.evaluate(k => {
    const r = localStorage.getItem(k);
    if (!r) return null;
    const s = JSON.parse(r);
    return {
      schema: s.schemaVersion,
      realm: s.realmIndex,
      quest: s.mainQuest,
      choices: s.storyChoices,
      victories: s.storyBossVictories,
      dew: s.timeDew,
      stones: s.spiritStones,
      essence: s.relicEssence,
      imprint: s.imprintedSweepWave,
      best: s.bestTowerWave,
      life: s.reincarnationCount,
      won: s.storyBossVictories,
      weapon: s.equippedBySlot.weapon,
      nodes: s.unlockedMeridians
    };
  }, key);
  const step = (event, x) => info.facts.push({
    event,
    ...x
  });
  const use = async (loc, label) => {
    if (typeof loc === 'string') loc = $(loc);
    await loc.waitFor({
      state: 'visible'
    });
    await loc.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.__qaGestures.length);
    if (phone) await loc.tap();else await loc.click();
    const ev = await page.evaluate(n => window.__qaGestures.slice(n), before);
    assert(ev.some(e => e.type === 'pointerdown' && e.trusted && e.pointer === (phone ? 'touch' : 'mouse')), label + ' did not receive native trusted input');
    info.actions.push({
      label,
      gesture: ev.find(e => e.type === 'pointerdown'),
      clickTrusted: ev.some(e => e.type === 'click' && e.trusted)
    });
    await settle();
  };
  const snap = async label => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(120);
    const dom = await page.evaluate(capture);
    assert.deepEqual(dom.viewport, phone ? [390, 844] : [1280, 800]);
    assert.equal(dom.touch > 0, phone);
    const data = await page.screenshot({
      type: 'jpeg',
      quality: 75,
      animations: 'allow',
      timeout: 15000
    });
    const file = label + '.jpg';
    await writeFile(join(dir, file), data);
    info.shots.push({
      label,
      file,
      sha256: sha(data),
      ...dom,
      save: await save()
    });
    return dom;
  };
  const reopen = async () => {
    await page.reload({
      waitUntil: 'domcontentloaded'
    });
    await $('.hub-fixed-dock').waitFor();
    await settle();
  };
  const chapter = async (index = 0) => {
    await use('.hub-fixed-dock button:last-child', 'open chapter list');
    await $('.story-goal-list').waitFor();
    const pill = $('.story-ch-pill').nth(index);
    if ((await pill.getAttribute('aria-pressed')) !== 'true') await use(pill, 'select chapter ' + (index + 1));
    await $('.story-chapter-head').waitFor();
  };
  const jump = async (ch, target) => {
    const ix = manifest.chapters[ch].goals.indexOf(target);
    assert(ix >= 0);
    await use($('.story-goal-list li').nth(ix).locator('button'), 'follow ' + target);
    await $('.story-goal-list').waitFor({
      state: 'hidden'
    });
    await page.waitForTimeout(220);
    if (await $('.scene-intro-enter:visible').count()) await use('.scene-intro-enter:visible', 'enter actual scene');
  };
  const doneCount = () => $('.story-goal-list .is-done').count();
  const waitChoice = async expected => page.waitForFunction(([k, v]) => JSON.parse(localStorage.getItem(k) || '{}').storyChoices?.awakening === v, [key, expected]);
  const actChoice = async which => use($('.story-choice-btn').nth(which === 'mercy' ? 1 : 0), 'try ' + which);
  const cold = id === 'fresh' ? await coldRecorder(page, origin) : null;
  await page.goto(origin, {
    waitUntil: 'domcontentloaded'
  });
  await $('.hub-fixed-dock').waitFor();
  if (cold) {
    const first = await cold.sample('first visible mountain dock, no input');
    const settled = await page.waitForLoadState('networkidle', {
      timeout: 4500
    }).then(() => true, () => false);
    const quiet = await cold.sample('pre-input after network idle or bounded observation');
    info.coldNavigation = {
      settled,
      first,
      quiet
    };
    assert(quiet.cdp.some(x => x.kind === 'Document' && x.bodyChunkBytes > 0));
    assert(quiet.cdp.some(x => x.path.endsWith('.js') && x.bodyChunkBytes > 0));
    assert(quiet.cdp.every(x => !x.fromServiceWorker && !x.fromDiskCache && x.contentEncoding === 'identity'));
    await cold.close();
  }
  await settle();
  if (await $('[data-avg=skip]:visible').count()) await use('[data-avg=skip]:visible', 'skip allowed prologue');
  if (id === 'fresh' || id === 'noBreath') {
    await snap('01-mountain');
    await chapter();
    assert.equal(await doneCount(), id === 'fresh' ? 0 : 4);
    await snap('02-chapter-before');
    await jump(0, 'meditate');
    await $('[data-guide=dantian]:visible').waitFor();
    await snap('03-guided-seat');
    await use('[data-guide=dantian]:visible', 'actually meditate');
    await page.waitForFunction(k => ['complete', 'claimed'].includes(JSON.parse(localStorage.getItem(k) || '{}').mainQuest?.meditate), key);
    const first = await save();
    assert.equal(first.realm, id === 'fresh' ? 0 : 2);
    step('player-meditated', {
      first
    });
    await chapter();
    assert.equal(await doneCount(), id === 'fresh' ? 1 : 5);
    await snap('04-after-deliberate-action');
    await reopen();
    const again = await save();
    assert.equal(again.quest.meditate, 'claimed');
    step('reload-no-repeat', {
      meditate: again.quest.meditate
    });
    await chapter();
    await snap('05-reload');
    return;
  }
  if (id === 'fixedCompetition') {
    await page.waitForFunction(k => {
      const s = JSON.parse(localStorage.getItem(k));
      return s.timeDew === 118 && s.mainQuest.small_cycle === 'claimed' && s.mainQuest.foundation === 'claimed';
    }, key);
    await chapter();
    const before = await save();
    assert.equal(before.dew, 118);
    assert.equal(before.choices.awakening, undefined);
    assert.equal(await doneCount(), 5);
    await snap('01-fixed-dew-takes-room-first');
    await actChoice('mercy');
    if (phase === 'baseline') {
      await waitChoice('mercy');
      const got = await save();
      assert.equal(got.dew, 120);
      assert.equal(got.stones - before.stones, 120);
      step('legacy-truncation-after-fixed', {
        beforeClick: 118,
        received: 2
      });
    } else {
      const got = await save();
      assert.equal(got.dew, 118);
      assert.equal(got.stones, before.stones);
      assert.equal(got.choices.awakening, undefined);
      assert.equal(await $('.story-boss-box button:enabled').count(), 0);
      step('chapter-rechecked-after-fixed', {
        importDew: 117,
        liveDewAtClick: 118,
        headroom: 2,
        locked: false,
        deltas: {
          stones: 0,
          dew: 0
        }
      });
    }
    await snap('02-chapter-rechecked');
    return;
  }
  if (id === 'openingChoices') {
    const initial = await save();
    assert.equal(initial.weapon, 'relic_wooden_sword');
    assert.deepEqual(initial.nodes, ['dantian']);
    await use('[data-hub-entry=meridian]:visible', 'enter real meridian scene');
    const point = $('[data-guide=meridian-qi_1]');
    await point.waitFor();
    if ((await point.getAttribute('aria-pressed')) !== 'true') await use(point, 'inspect qi_1');
    await use('[data-inner-act=unseal]', 'unlock first meridian with real resources');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).unlockedMeridians.includes('qi_1'), key);
    await snap('01-first-meridian');
    await reopen();
    await use('[data-hub-entry=dock-gear]:visible', 'open actual equipment hall');
    const other = 'relic_iron_cleaver',
      old = 'relic_wooden_sword';
    const select = async which => {
      await use('[data-weapon=' + which + ']', 'compare ' + which);
      assert.equal(await $('[data-weapon=' + which + ']').getAttribute('aria-pressed'), 'true');
    };
    const equip = async which => {
      const loc = $('[data-gear=return]').locator('..').locator('button.ink-primary');
      await use(loc, 'equip ' + which);
      await page.waitForFunction(([k, w]) => JSON.parse(localStorage.getItem(k)).equippedBySlot.weapon === w, [key, which]);
    };
    await select(other);
    await snap('02-compare-no-auto-equip');
    assert.equal((await save()).weapon, old);
    await use('[data-gear=return]', 'choose to keep old sword');
    assert.equal((await save()).weapon, old);
    await snap('03-keep');
    await select(other);
    await equip(other);
    await snap('04-explicit-switch');
    await select(old);
    await equip(old);
    await reopen();
    assert.equal((await save()).weapon, old);
    assert((await save()).nodes.includes('qi_1'));
    await snap('05-restored-after-refresh');
    step('no-fabricated-intent', {
      comparisonDidNotEquip: true,
      explicitlyKept: true,
      changedThenReversed: true,
      finalWeapon: old
    });
    return;
  }
  if (id === 'crossFoundation') {
    const before = await save();
    assert.equal(before.realm, 1);
    assert.equal(before.quest.meditate, undefined);
    await snap('01-ready-with-no-breath');
    await use('[data-guide=breakthrough]:visible', 'start actual realm transition without meditating');
    await $('.tribulation-scene').first().waitFor();
    await snap('02-real-lightning');
    const guard = $('dialog[open] .ink-dialog-body .ink-action').first();
    for (let i = 0; i < 195; i++) {
      const now = await save();
      if (now.realm >= 2) break;
      if ((await guard.isVisible()) && (await guard.isEnabled())) {
        try {
          await use(guard, 'guard against actual bolt');
        } catch (e) {
          // The last bolt can advance the realm between isEnabled() and a
          // pointer action. Accept only the observed persisted successful state.
          const settled = await page.waitForFunction(k => {
            const state = JSON.parse(localStorage.getItem(k) || '{}');
            return state.realmIndex === 2 && !state.mainQuest?.meditate &&
              !document.querySelector('.tribulation-scene[data-window]');
          }, key, {timeout: 650}).then(() => true, () => false);
          if (settled) {
            step('last-bolt-already-advanced', {extraGuardNotClaimed: true, persistedRealm: 2});
            break;
          }
          if (!String(e).includes('Timeout')) throw e;
        }
      }
      await page.waitForTimeout(100);
    }
    const after = await save();
    assert.equal(after.realm, 2);
    assert.equal(after.quest.meditate, undefined);
    await snap('03-foundation-save');
    await reopen();
    await chapter();
    assert.equal(await doneCount(), 4);
    await snap('04-four-of-five-after-refresh');
    step('observed-crossing-without-manual-breath', {
      beforeRealm: before.realm,
      afterRealm: after.realm,
      beforeMeditate: before.quest.meditate ?? null,
      afterMeditate: after.quest.meditate ?? null
    });
    return;
  }
  if (id.startsWith('tower')) {
    await chapter(1);
    const slot = manifest.chapters[1].goals.indexOf('imprint_ten'),
      li = $('.story-goal-list li').nth(slot);
    const already = id === 'towerDone';
    assert.equal(await li.locator('button').count(), already ? 0 : 1);
    await snap('01-chapter');
    if (already) {
      assert(await li.evaluate(e => e.classList.contains('is-done')));
      step('completed-chapter-step-no-jump', {
        save: await save()
      });
      return;
    }
    await jump(1, 'imprint_ten');
    await $('[data-guide=tower-enter]:visible').waitFor();
    const before = await snap('02-route');
    const mounted = !!(await $('[data-guide=tower-imprint]:visible').count()),
      spot = before.spotlight.map(s => s.anchor);
    assert.equal(mounted, id === 'tower10');
    if (id === 'tower5') {
      if (phase === 'baseline') assert(!spot.includes('tower-enter'));else if (phase !== 'probe') assert(spot.includes('tower-enter'), 'below target: actual entrance should be lit');
      await use('[data-guide=tower-enter]:visible', 'enter next reachable tower fight');
      await snap('03-next-fight');
    } else {
      assert(spot.includes('tower-imprint'));
      await use('[data-guide=tower-imprint]:visible', 'imprint through rendered button');
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).imprintedSweepWave === 10, key);
      await reopen();
      await chapter(1);
      assert(await li.evaluate(e => e.classList.contains('is-done')));
      await snap('03-imprinted-after-refresh');
    }
    step('tower-branch', {
      mounted,
      spot
    });
    return;
  }
  if (id === 'sword' || id === 'sect0') {
    const ch = id === 'sword' ? 1 : 4,
      goal = id === 'sword' ? 'golden_core' : 'found_sect';
    await chapter(ch);
    await snap('01-chapter');
    await jump(ch, goal);
    await page.waitForTimeout(350);
    const dom = await snap('02-guided-destination');
    if (id === 'sword') {
      if (phase === 'baseline') assert(dom.view !== 'hub' || !dom.spotlight.some(e => e.anchor === 'breakthrough'));else if (phase !== 'probe') assert(dom.view === 'hub' && dom.spotlight.some(e => e.anchor === 'breakthrough'), 'sword proof should point at live breakthrough gate');
      if (!dom.spotlight.some(e => e.anchor === 'breakthrough')) {
        await reopen();
        step('separate-hub-route', {
          why: 'incorrect chapter led to another scene; test actual live gate independently'
        });
      }
      await use('[data-guide=breakthrough]:visible', 'inspect actual breakthrough gate');
      await $('[data-dao-rite]').waitFor();
      await snap('03-open-ready-gate');
      await use('[data-dao-rite]', 'take the existing gate without buying cave buildings');
      await $('dialog[data-sheet="arena:cultivation"]').waitFor();
      await snap('04-actual-heart-demon-offer');
    } else {
      assert(!(await $('[data-guide=sect-found] input:visible').count()), 'rank zero has no name input');
      if (phase !== 'baseline' && phase !== 'probe') assert(!dom.spotlight.some(e => e.hint === '给山门取名'), 'must not ask to name before rank');
      step('rank-zero-no-name', {
        spot: dom.spotlight,
        view: dom.view,
        dialogs: dom.dialogs
      });
      if (await $('[data-guide=sect-found] button:enabled:visible').count()) {
        await use('[data-guide=sect-found] button:enabled:visible', 'read existing founding gate, not name input');
        await $('dialog[open]').waitFor();
        await snap('03-rank-inspection');
      }
    }
    return;
  }
  if (id.startsWith('dew')) {
    const n = Number(id.slice(3));
    await chapter();
    assert.equal(await doneCount(), 5);
    const pre = await save();
    assert.equal(pre.dew, n);
    assert.equal(await $('.story-boss-box button:enabled').count(), 0);
    await snap('01-ready-both-paths');
    await actChoice('mercy');
    let got = await save();
    const baseline = phase === 'baseline' || phase === 'probe' && got.choices.awakening === 'mercy';
    if (n === 117 || baseline) {
      await waitChoice('mercy');
      got = await save();
      assert.equal(got.dew, 120);
      assert.equal(got.stones - pre.stones, 120);
      step('observed-settlement', {
        nominalDew: 3,
        receivedDew: got.dew - pre.dew,
        stones: got.stones - pre.stones,
        choice: got.choices.awakening
      });
      await snap('02-settled');
    } else {
      assert.equal(got.choices.awakening, undefined);
      assert.equal(got.dew, n);
      assert.equal(got.stones, pre.stones);
      assert.equal(await $('.story-boss-box button:enabled').count(), 0);
      step('all-or-nothing', {
        nominalDew: 3,
        capacity: 120 - n,
        dewDelta: 0,
        stonesDelta: 0
      });
      await snap('02-rejected-no-lock');
      if (n === 119) {
        await use('dialog[open] .ink-close', 'leave chapter');
        for (let i = 0; i < 2; i++) await use('.hub-dew-chip', 'spend one dew to make room');
        assert.match(await $('.hub-dew-chip').getAttribute('aria-label'), /\b117\b/);
        const persistedImmediately = (await save()).dew;
        await snap('02b-room-made-in-live-ui');
        await reopen();
        assert.equal((await save()).dew, 117);
        step('spending-persistence', {
          liveDew: 117,
          persistedImmediately,
          afterRealReload: 117
        });
        await chapter();
        await actChoice('mercy');
        await waitChoice('mercy');
        got = await save();
        assert.equal(got.dew, 120);
      } else {
        await actChoice('resolve');
        await waitChoice('resolve');
        got = await save();
        assert.equal(got.dew, n);
        assert.equal(got.essence - pre.essence, 60);
      }
      assert.equal(got.stones - pre.stones, 120);
      step('explicit-recovery-choice', {
        choice: got.choices.awakening,
        dew: got.dew,
        stonesDelta: got.stones - pre.stones
      });
      await snap('03-recovered');
    }
    await reopen();
    await chapter();
    const after = await save();
    assert.equal(after.choices.awakening, got.choices.awakening);
    assert.equal(after.dew, got.dew);
    assert.equal(after.essence, got.essence);
    assert.equal(after.stones, got.stones);
    assert.equal(await $('.story-choice-btn:enabled').count(), 0);
    await snap('04-reloaded-no-repeat');
    assert.equal(await $('.story-boss-box button:enabled').count(), 1);
    if (n === 117) {
      await use('.story-boss-box button:enabled', 'enter the unlocked chapter boss offer');
      await $('dialog[data-sheet="arena:story-duel"]').waitFor();
      assert(!(await save()).victories.includes('awakening'));
      await snap('05-boss-available-not-won');
    }
    return;
  }
  if (id === 'return8h') {
    await $('.return-verdict').waitFor();
    const before = await snap('01-genuine-offline-receipt');
    assert(before.returnVerdict);
    await use('.return-ledger-toggle', 'inspect real offline ledger');
    await snap('02-ledger');
    await use('.return-main', 'follow current return action');
    await $('.return-verdict').waitFor({
      state: 'hidden'
    });
    await snap('03-result');
    return;
  }
  if (id === 'secondLife') {
    await chapter(0);
    const state = await save();
    assert.equal(state.life, 1);
    assert.equal(state.choices.awakening, 'resolve');
    assert(state.victories.includes('awakening'));
    await snap('01-historical-chapter');
    await use('.story-chapter-card summary', 'review already won, cannot collect again');
    assert.equal(await $('.story-choice-btn:enabled').count(), 0);
    await snap('02-no-repeat');
    return;
  }
  throw new Error('unknown profile ' + id);
}
