import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash, mainKey, markKey, runKey } from '../V8-13A/browser-profile.mjs';

export const battle = '[data-sword-battle]';
export const values = b => [b.hp, b.block, b.energy, b.enemy.hp, b.enemy.poise];
export const view = el => el.evaluate(e =>
  ['playerHp', 'guard', 'energy', 'foeHp', 'posture'].map(key => Number(e.dataset[key])));

// Only isolated, artificial V21 saves. The V8-13A boot helper already imported
// the high-level kit. Re-open settings to supply five existing boons, or set
// 极静护眼. Never write app keys from the test.
export async function importVariant(io, cleared, power) {
  const { at, use, page } = io;
  const main = await io.main();
  if (cleared) {
    main.swordTrials.tombCleared = cleared;
    main.swordTrials.tombBoons = ['quick_skill', 'low_hp_poise', 'dodge_phantom', 'parry_heal', 'crit_storm'];
  }
  await page.reload();
  await io.hub();
  await use('[aria-label="存档与设置"]');
  if (power) {
    await use('[data-save-tab=power]');
    await use('[data-power=' + power + ']');
    await at('html[data-ink-power=' + power + ']').waitFor({ state: 'attached' });
  }
  await use('[data-save-tab=local]');
  const fixture = JSON.stringify(main);
  await at('#save-import').fill(fixture);
  await use(page.getByRole('button', { name: '导入并替换当前进度', exact: true }));
  await at('dialog[data-sheet="shell:save"]').waitFor({ state: 'detached' });
  const after = await io.main();
  assert.equal(after.swordTrials.tombCleared, cleared);
  assert.deepEqual(after.swordTrials.tombBoons, main.swordTrials.tombBoons);
  assert.equal(await io.side(), null);
  io.step('synthetic-variant', { sha256: hash(fixture), rank: after.daoTiers.gear_soul,
    cleared, boons: after.swordTrials.tombBoons, power });
  await io.enter();
}

function measure() {
  const round = n => Math.round(n * 100) / 100;
  const rect = node => node.getBoundingClientRect();
  const box = b => [b.x, b.y, b.width, b.height].map(round);
  const within = r => r.left >= -.5 && r.top >= -.5 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5;
  const label = e => (e.getAttribute('aria-label') || e.innerText || e.className || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 20);
  const doc = document.documentElement;
  const surface = [...document.querySelectorAll('dialog[open]')].reverse().find(d => {
    const b = rect(d);
    return d.contains(document.elementFromPoint(b.x+b.width/2, b.y+b.height/2));
  }) || document.querySelector('.sd-desk');
  const coach = surface.querySelector('[data-coach]');
  const targets = coach?.dataset.selector && [...surface.querySelectorAll(coach.dataset.selector)];
  const bad = {};
  const issue = (tag, data) => (bad[tag] ??= []).push(data);
  const over = [doc.scrollWidth - doc.clientWidth, doc.scrollHeight - doc.clientHeight];
  if (over.some(Boolean)) bad.overflow = over;
  const positions = {};
  const keyBoxes = [];
  for (const e of surface.querySelectorAll('[data-sword-side], [data-sword-action=end], [data-sword-intent], [data-meter], [role=tooltip]')) {
    if (!e.checkVisibility({visibilityProperty:true})) continue;
    const b = rect(e);
    const id = e.dataset.swordSide || e.dataset.swordAction || (e.dataset.meter ? 'meter-' + e.dataset.meter :
      e.getAttribute('role') || 'intent');
    positions[id] = box(b);
    if (!within(b)) issue('cut', [id, box(b)]);
    if (e.dataset.meter) keyBoxes.push([id, b]);
  }
  const overlaps = (a,b) => Math.min(a.right,b.right) > Math.max(a.left,b.left)+1 &&
    Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top)+1;
  if (positions.player && positions.enemy && positions.player[0]+positions.player[2] > positions.enemy[0]+1)
    issue('overlap', 'player-enemy');
  const tip = surface.querySelector('[role=tooltip]');
  if (tip) for (const [id,b] of keyBoxes) if (overlaps(b,rect(tip))) issue('tip-overlap',id);
  let spot;
  if (coach) {
    const frame = rect(coach.querySelector('.sd-spot-frame'));
    const bubble = rect(coach.querySelector('.sd-spot-tip'));
    const divs = targets.flatMap(t => [t, ...t.querySelectorAll('.wj-slip-face')]).map(rect);
    const shade = coach.querySelector('.sd-spot-shade');
    if (!coach.dataset.passive) {
      if (!shade || rect(shade).width < innerWidth - 1 || rect(shade).height < innerHeight - 1)
        issue('shade-coverage', coach.dataset.coach);
      const aperture = shade?.querySelector('mask rect[fill="black"]');
      if (!aperture || Math.abs(aperture.width.baseVal.value - frame.width) > 1 ||
        Math.abs(aperture.height.baseVal.value - frame.height) > 1) issue('shade-aim', coach.dataset.coach);
    }
    const left = Math.min(...divs.map(r=>r.left)), top = Math.min(...divs.map(r=>r.top));
    const right = Math.max(...divs.map(r=>r.right)), bottom = Math.max(...divs.map(r=>r.bottom));
    const gaps = [left-frame.left, top-frame.top, frame.right-right, frame.bottom-bottom].map(round);
    const targetBox = new DOMRect(left, top, right-left, bottom-top);
    spot = { step: coach.dataset.coach, target: box(targetBox), frame: box(frame), gaps, bubble: box(bubble) };
    if (!within(frame) || !within(bubble)) issue('coach-edge', spot.step);
    if (Math.min(...gaps) < -1 || Math.max(...gaps) > 12) issue('frame-aim', gaps);
    if (overlaps(targetBox,bubble)) issue('bubble-on-target', spot.step);
    for (const [id,b] of keyBoxes) if (overlaps(b,bubble)) issue('bubble-on-meter',id);
    for (const el of surface.querySelectorAll('[data-sword=tutorial-exit], [data-sword=tutorial-skip]')) {
      if (overlaps(rect(el),bubble)) issue('exit-blocked',label(el));
    }
  }
  let checked = 0, hits = 0, min = Infinity, shielded = 0, offScroll = 0;
  for (const e of surface.querySelectorAll('button:enabled,summary,select:enabled,[role=button][tabindex]')) {
    if (e.closest('[inert]') || !e.checkVisibility({ visibilityProperty: true })) continue;
    const b = rect(e);
    if (!b.width || !b.height) continue;
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    let scrolled = false;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const r = rect(a), style = getComputedStyle(a);
      if ((/auto|scroll/.test(style.overflowX) && (x<r.left || x>=r.right)) ||
          (/auto|scroll/.test(style.overflowY) && (y<r.top || y>=r.bottom))) scrolled = true;
    }
    if (scrolled) { offScroll++; continue; }
    const hit = document.elementFromPoint(x,y);
    const behind = coach && !e.contains(hit) && !coach.contains(e) && !e.hasAttribute('data-sword-guide') &&
      !/tutorial-(skip|exit|next|chapters)/.test(e.dataset.sword || '') && !e.hasAttribute('data-testid') &&
      (coach.contains(hit) || getComputedStyle(e).pointerEvents === 'none');
    if (behind) { shielded++; continue; }
    const size = Math.min(b.width,b.height);
    min = Math.min(min,size);
    if (size < 43.99) issue('small', [label(e), ...box(b)]);
    checked++;
    if (e.contains(hit)) hits++;
    else issue('covered', [label(e), hit?.className ?? 'outside']);
    if (!within(b)) issue('edge', [label(e), ...box(b)]);
  }
  if (surface.querySelector('.wj-stage') && !surface.querySelector('[data-sword=tutorial]')) {
    const dust = surface.innerText.match(/打空即破防|后续增伤|本合费用|轻点预演|浅潭初闯|先亲自出招|初相须亲手命中|看右侧来势/);
    if (dust) issue('static-help', dust[0]);
  }
  const jargon = surface.innerText.match(/\b(?:DECK|HP|AP|BUFF|STANCE|HUD|UI|POWER|COMBO|TUTORIAL|JSON|API|DPS|FPS)\b|账本|尘剑/ig);
  if (jargon) bad.jargon = jargon;
  const loops = surface.getAnimations({subtree:true}).filter(a=>a.playState==='running' &&
    a.effect?.getTiming().iterations === Infinity).length;
  return { size:[innerWidth,innerHeight],power:doc.dataset.inkPower,loops,checked,hits,min:Number.isFinite(min)?round(min):null,
    ...(offScroll && {offScroll}), ...(shielded && {shielded}), ...(spot && {spot}),
    ...(positions.player && {sides:[positions.player,positions.enemy]}), ...(Object.keys(bad).length && {bad}) };
}

export async function install(io, kind) {
  const { page, info } = io;
  info.kind = kind;
  // Independent CDP clock for natural 15 s autosaves and the tutorial marker.
  // Retain key names and relative timings only; no synthetic save payloads.
  const storage = await page.context().newCDPSession(page);
  const started = performance.now();
  info.events = [];
  for (const event of ['Added','Updated','Removed']) {
    storage.on('DOMStorage.domStorageItem'+event,({ storageId, key })=>{
      if (storageId.isLocalStorage && [mainKey,mainKey+':previous',runKey,markKey].includes(key))
        info.events.push([Math.round(performance.now()-started),key]);
    });
  }
  await storage.send('DOMStorage.enable');
  io.snap = async (id, ms=215) => {
    if (ms) await wait(ms);
    const g = await page.evaluate(measure);
    const measureOnly = ['look-end','select-strike','select-finish','complete','fast','rejoined'];
    if (measureOnly.includes(id)) (info.checks ??= []).push({ id, ...g });
    else info.screens.push({ ...await io.photo(id), ...g });
    assert.deepEqual(g.size, [info.width, info.height]);
    if (g.bad) console.warn(info.label, id, JSON.stringify(g.bad));
    if (io.strict) assert(!g.bad, id+' '+JSON.stringify(g.bad));
    return g;
  };
}

export async function stamp(io) {
  const data = await io.page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
  const fingerprint = k => k in data ? hash(data[k]) : null;
  return { main:fingerprint(mainKey), deck:fingerprint(runKey), intro:data[markKey] ?? null,
    others:hash(JSON.stringify(Object.keys(data).sort().filter(k=>![mainKey,runKey,markKey].includes(k)).map(k=>[k,data[k]]))),
    index:io.writes.length };
}

export async function unchanged(io, before, id, done=false) {
  const after = await stamp(io);
  const changes = io.writes.slice(before.index,after.index);
  io.step(id, { before, after, changes });
  assert.equal(before.main, after.main, 'V21 bytes changed');
  assert.equal(before.deck, after.deck, 'live journey changed');
  assert.equal(before.others, after.others, 'other local state changed');
  assert.equal(after.intro, done ? 'done' : before.intro);
  assert.deepEqual(changes, done && before.intro !== 'done' ? [markKey] : []);
}

// Do not turn off the game's 15 s timer or exempt the backup from byte checks.
// Observe it outside the exercise, then compare over one short real interval.
export async function align(io) {
  const previous = await io.raw(mainKey), deck = await io.raw(runKey);
  const start = performance.now(), index = io.writes.length;
  await io.page.waitForFunction(({key,previous})=>localStorage.getItem(key)!==previous,
    {key:mainKey,previous}, {timeout:23000,polling:50});
  await io.page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
  const updates = io.writes.slice(index);
  assert(updates.includes(mainKey));
  assert(!updates.includes(markKey) && !updates.includes(runKey));
  assert.equal(await io.raw(runKey),deck);
  const a = JSON.parse(previous), b = await io.main();
  const changed = Object.keys({...a,...b}).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
  assert(!changed.includes('swordTrials'));
  io.step('autosave-control',{ms:Math.round(performance.now()-start),updates,changed});
}
