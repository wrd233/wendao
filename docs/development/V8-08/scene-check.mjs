// CHROME=/path/to/chromium node docs/development/V8-08/scene-check.mjs [dist]
// Genuine pointer/touch input; the two non-pausing CDP logpoints observe the
// bundled facade and the actual one-shot source, never call an app method.
// This complements the waveform audit: scheduling is not a listening test.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { preview } from 'vite';
import { isolatedChrome, open, point, until } from './chrome.mjs';
import { rack, SAVE, axe, blade } from '../V8-06B/qa/seed.mjs';

const dir = resolve(process.argv[2] ?? 'dist');
const out = await mkdtemp(join(process.env.V808_TMP || tmpdir(), 'v808-scenes-'));
console.log('Scene checks:', out);
const report = { node: process.version, runs: [], scripts: {} };
const probes = [];
const write = () => writeFile(join(out, 'scene-check.json'), JSON.stringify(report, null, 2) + '\n');

// Vite minifies local variable names, not API members. Resolve coordinates
// from the exact output under test. Fail closed on a different bundle shape.
for (const file of await readdir(join(dir, 'assets'))) {
  if (!file.endsWith('.js')) continue;
  const src = await readFile(join(dir, 'assets', file), 'utf8');
  function probe(offset, condition) {
    const text = src.slice(0, offset);
    const lineNumber = text.split('\n').length - 1;
    const columnNumber = text.length - text.lastIndexOf('\n') - 1;
    report.scripts[file] = createHash('sha256').update(src).digest('hex');
    probes.push({ file, lineNumber, columnNumber, condition: '(' + condition + ',false)' });
  }
  if (file.startsWith('soundscape-')) {
    for (const hit of src.matchAll(/\.start\(/g)) {
      if (!src.slice(hit.index - 130, hit.index).includes('.onended=')) continue;
      const from = src.lastIndexOf('function ', hit.index);
      const key = /^function [\w$]+\(([\w$]+),/.exec(src.slice(from))[1];
      // The one-shot cache key is the serialized cue; ambient beds are not.
      probe(hit.index + 1, key + "[0]==='{'&&globalThis.v808Audio.note('start',JSON.parse(" + key + '))');
    }
  } else if (src.includes('asPill(') && src.includes('setScene(')) {
    for (const hit of src.matchAll(/(?<!\.)\b(play|setScene)\(([\w$]+)\)\{/g)) {
      const value = hit[2];
      probe(hit.index + hit[0].length, hit[1] === 'play'
        ? "this.engine&&globalThis.v808Audio.note('call'," + value + ')'
        : "globalThis.v808Audio.note('scene',{kind:" + value + '})');
    }
  }
}
assert.equal(probes.length, 3, 'Unrecognized bundle: check both cue delivery points and scene selection');
const server = await preview({ configFile:false, publicDir:false, build:{ outDir:dir },
  preview:{ host:'127.0.0.1', port:0, open:false, strictPort:true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;

async function run(browser, width, route, initial) {
  const touch = width === 390, height = touch ? 844 : 800;
  const trace = { width, height, touch, requests:[], problems:[], lifecycle:[], nodes:{}, cancelled:[] };
  const save = initial ? [[SAVE, JSON.stringify({ ...initial, lastSavedAt:Date.now() })]] : [];
  const ctx = await open(browser, trace, origin, save, '?prologue=1');
  const { read, page } = ctx;
  const record = { width, height, route };
  const raw = () => read(k => JSON.parse(localStorage.getItem(k)), SAVE);
  const name = width + '-' + route;
  const shot = async tag => writeFile(join(out, name + '-' + tag + '.webp'), await ctx.frame());
  const tape = () => read(() => window.v808Audio.notes);
  const untilNote = (type, id, n = 1) => until(type + ': ' + id, () =>
    read((t, key, count) => window.v808Audio.notes.filter(([,a,k]) => a === t && k === key).length >= count, type,id,n));
  async function hit(selector) {
    const [x,y] = await until(selector, () => read(sel => {
      const e = document.querySelector(sel);
      if (!e || e.disabled) return;
      const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (e.contains(document.elementFromPoint(cx,cy))) return [cx,cy];
      e.scrollIntoView({ block:'nearest', inline:'nearest' });
    },selector));
    await point(page,touch,x,y);
    await wait(135);
  }
  try {
    if (!initial) return await raw();
    assert.equal((await raw()).realmIndex, initial.realmIndex);
    report.runs.push(record);
    await read(() => {
      const probe = window.v808Audio;
      probe.notes = [];
      probe.note = (lane,cue) => {
        const id = cue.kind === 'ink' ? cue.name : cue.kind === 'stroke' ? 'stroke:' + cue.form : cue.kind;
        probe.notes.push([Math.round(performance.now()), lane, id]);
      };
    });
    await page('Debugger.enable');
    for (const { file, ...args } of probes)
      await page('Debugger.setBreakpointByUrl', { ...args, url:origin + '/assets/' + file });

    if (route === 'kiln') {
      await hit('[data-hub-entry=gates]');
      await hit('button[title="控火丹房"]');
      await untilNote('scene','alchemy');
      await hit('.fire-choice button:nth-child(2)');
      await hit('[data-guide=furnace-start]');
      // aria-disabled is an intentional early tap, not a wait-until-enabled.
      const early = '[data-guide=furnace-suppress][aria-disabled=true]';
      await hit(early);
      assert(await read(s => !!document.querySelector(s),early));
      assert(!(await tape()).some(([, , k]) => k === 'pill'));
      await untilNote('start','golden');
      await hit('.kiln[data-window=true] [data-guide=furnace-suppress]');
      await untilNote('start','pill');
      assert.equal((await raw()).alchemy.batch, null);
      record.earlyPressSilent = true;
      await shot('pressed');
    } else if (route === 'ghost') {
      await hit('[data-hub-entry=gates]');
      await hit('button[title^="万宝仙坊"]');
      await hit('[data-market-tab=night]');
      await untilNote('scene','market');
      await hit('[data-night=skip]');
      await hit('[data-night-lot="0"]');
      await hit('[data-night=inspect]');
      await hit('[data-night=haggle]');
      await hit('[data-night-lot="3"]');
      await hit('[data-night=inspect]');
      await hit('[data-night=pressure]');
      assert(!(await tape()).some(([, , k]) => k === 'gavel'));
      await hit('[data-night=confirm]');
      await untilNote('start','gavel');
      const ghost = (await raw()).bazaar.ghost;
      assert.equal(ghost.deals[0].round,1);
      assert(ghost.deals[3].receipt);
      assert.equal(ghost.grudges.length,1);
      record.auctionCommitted = true;
      await shot('hammer');
      await hit('[data-night=close]');
      await hit('[data-market-tab=gathering]');
      await untilNote('scene','mist');
    } else if (route === 'dream') {
      await hit('[data-hub-entry=dock-combat]');
      await hit('[data-route=dream]');
      await hit('[data-tower=dream-enter]');
      await untilNote('scene','battle');
      await hit('[data-dream-choice]');
      // The first form contact is unique in a dream and may fall inside
      // the 45 ms anti-spam window after a swing. Follow up with a real art.
      await untilNote('call','stroke:sword');
      const art = '[data-tower-dream][data-control=manual] button[data-ink=art]';
      await until('art charged', () => read(sel => document.querySelector(sel)?.disabled === false,art), 15000);
      await hit(art);
      await until('charge spent', () => read(sel => document.querySelector(sel)?.disabled === true,art));
      record.cast = true;
      await untilNote('start','stroke:sword');
      await shot('dream');
    } else {
      if (route === 'blade') {
        await hit('[data-hub-entry=dock-gear]');
        await hit('[data-weapon=' + axe + ']');
        assert.equal((await raw()).equippedBySlot.weapon,blade);
        await shot('trial');
        await hit('.hall-actions .ink-primary');
        assert.equal((await raw()).equippedBySlot.weapon,axe);
        await hit('[data-gear=climb]');
        record.previewThenEquip = true;
      } else await hit('[data-hub-entry=dock-combat]');
      await hit('[data-form=' + route + ']');
      await hit('[data-guide=tower-enter]');
      await untilNote('scene','battle');
      await untilNote('start','stroke:' + forms[route]);
      if (route === 'blade') {
        await untilNote('start','拾珠');
        await untilNote('call','crit',2);
      }
      await shot('fight');
    }

    const notes = await tape();
    const starts = notes.filter(([,t]) => t === 'start').map(([,,k]) => k);
    record.scenes = notes.filter(([,t]) => t === 'scene').map(([,,k]) => k);
    record.buffers = trace.nodes.AudioBufferSource ?? trace.nodes.AudioBufferSourceNode ?? 0;
    record.started = Object.fromEntries([...new Set(starts)].map(k => [k,starts.filter(x => x === k).length]));
    await writeFile(join(out,name + '.json'),JSON.stringify({ notes, problems:trace.problems }) + '\n');
    assert(record.buffers >= starts.length && starts.length > 0);
    record.problems = trace.problems.length;
    assert.deepEqual(trace.problems,[]);
    if (route === 'blade') {
      assert.equal(record.started.draw,2);
      assert(record.started['连斩'] && record.started['拾珠']);
      const calls = notes.filter(([,t]) => t === 'call');
      const critical = calls.filter(([ms,,k],i) => k === 'crit' && calls[i-1]?.[2] === 'stroke:heavy' && ms - calls[i-1][0] < 45);
      // [facade call ms, source.start() ms or null if the accent was lost].
      record.overlap = critical.map(([ms]) => [ms,notes.find(([t,l,k]) => l === 'start' && k === 'crit' && t >= ms && t-ms < 45)?.[0] ?? null]);
      assert(record.overlap.length >= 2 && record.overlap.every(([,start]) => start !== null), 'A stroke swallowed its critical accent');
    } else if (route === 'kiln') {
      assert.equal(record.started.heat,1);
      assert.equal(record.started.golden,1);
      assert.equal(record.started.pill,1);
      assert(!record.started.breakthrough);
    } else if (route === 'ghost') {
      assert(record.started.inspect && record.started.haggle);
      assert.equal(record.started.gavel,1);
    }
    record.pass = true;
    console.log(name,'OK');
  } catch (e) {
    record.failure = e.message;
    await writeFile(join(out,name + '.json'),JSON.stringify({ notes:await tape(), problems:trace.problems }) + '\n');
    await shot('failure');
    console.error(name,e.message);
  } finally {
    await ctx.close();
    await write();
  }
}

const forms = { sword:'sword', blade:'heavy', gu:'poison', thunder:'thunder', star:'star' };
try {
  await isolatedChrome(process.env.CHROME || 'chromium', async browser => {
    report.chromium = (await browser.call('Browser.getVersion')).product;
    // Only use a V21 file generated in a new test profile. No completed trade,
    // fight, trigger or preheated batch. Time and game RNG run normally.
    const initial = rack(await run(browser,1280,'empty'));
    Object.assign(initial, { realmIndex:8, soundEnabled:true, spirit:12000, spiritStones:5000000,
      alchemyBrewCount:40, screenShakeEnabled:false });
    initial.daoTiers = {gear_soul:4, alchemy_sage:3, cave_world:2, market_tycoon:2};
    initial.everDaoTiers = { ...initial.daoTiers };
    Object.assign(initial.herbs,{green_spirit_grass:300,crimson_ginseng:60,jade_dew_orchid:40,scorpion_grass:10});
    Object.assign(initial.alchemy,{autoCraft:false,entrusted:false,fireMode:'gentle'});
    for (const width of [1280,390]) for (const route of ['blade','ghost','kiln','sword','gu','thunder','star','dream'])
      await run(browser,width,route,initial);
    assert.equal(report.runs.filter(r => r.pass).length,16,'Some scene checks failed: see scene-check.json');
  });
} finally { await server.close(); }
