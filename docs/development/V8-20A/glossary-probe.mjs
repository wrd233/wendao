// PW_PATH=... CHROME=... V8_DIST=dist node docs/development/V8-20A/glossary-probe.mjs
// A fresh profile per device. Only the synthetic V21 copy imported via the UI is touched.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { GLOSSARY } from '../../../src/data/glossary.ts';
import { connect, hash } from '../V8-13A/browser-profile.mjs';
import { importSave } from './browser-fixture.mjs';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const dir = await mkdtemp(join(process.env.V8_EVIDENCE || tmpdir(), 'words-'));
const report = { profiles: [], warnings: [], errors: [] };
const summary = {
  html: hash(await readFile(join(dist, 'index.html'))),
  dictionary: hash(JSON.stringify(GLOSSARY)),
  chromium: null, playwright: require(pw + '/package.json').version, profiles: [],
};
const palette = {
  number: 'rgb(240, 196, 117)', gain: 'rgb(111, 216, 180)', cost: 'rgb(229, 115, 104)',
};
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
console.log('evidence', dir);

// All coordinates and colours come from the live layout; no CSS file inspection.
function measure(card) {
  const rect = card.getBoundingClientRect();
  const buttons = [...card.querySelectorAll('button')];
  const size = b => Math.min(b.width, b.height);
  const readings = [...card.querySelectorAll('[data-rule]')].map(el => {
    const style = getComputedStyle(el);
    return [el.dataset.rule, style.color, Number(style.fontWeight), style.backgroundColor];
  });
  const lines = el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
  return {
    title: card.querySelector('h2').textContent,
    summary: card.querySelector('.glossary-summary').textContent,
    action: card.querySelector('.glossary-gain').textContent,
    count: Number(!!card.querySelector('.glossary-status')?.textContent.trim()),
    lines: [...card.querySelectorAll('.glossary-summary,.glossary-gain')].map(lines),
    jumps: card.querySelectorAll('.glossary-jump').length,
    nested: card.querySelectorAll('[data-glossary-term]').length,
    offscreen: Math.max(0, -rect.left, -rect.top, rect.right - innerWidth, rect.bottom - innerHeight),
    clipped: [...card.querySelectorAll('header,p,.ink-leaf-body')].some(e =>
      e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1),
    controls: buttons.length,
    minTarget: Math.min(...buttons.map(button => size(button.getBoundingClientRect()))),
    occluded: buttons.some(button => {
      const b = button.getBoundingClientRect();
      return !button.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    }),
    bottomGap: innerHeight - rect.bottom, readings,
  };
}

async function review(browser, phone) {
  const io = await connect({ browser, origin, dir, phone, report });
  const { at, use, press, page } = io;
  const evidence = { device: io.info.label, entries: 0, focusRestored: 0, oneJump: 0, badges: 0,
    minTarget: Infinity, controls: 0, maxLines: 0, minWord: Infinity,
    tones: { number: 0, gain: 0, cost: 0, action: 0 }, pictures: [] };
  try {
    await importSave(io, 'high', origin);
    await use(page.getByRole('button', { name: '行囊', exact: true }));
    await use('.term-book > summary');
    const ids = await at('.term-book [data-glossary-term]').evaluateAll(words => words.map(w => w.dataset.glossaryTerm));
    assert.deepEqual(ids, Object.keys(GLOSSARY));
    evidence.pictures.push(await io.photo('glossary-book'));
    for (const id of ids) {
      const trigger = at('.term-book [data-glossary-term="' + id + '"]');
      const entry = GLOSSARY[id];
      const size = await trigger.boundingBox();
      evidence.minWord = Math.min(evidence.minWord, size.width, size.height);
      await use(trigger);
      const card = at('dialog[open][data-glossary-popover="' + id + '"]');
      await card.waitFor();
      const sample = await card.evaluate(measure);
      assert.deepEqual([sample.title, sample.summary, sample.action], [entry.term, entry.summary, entry.howToGain], id);
      assert.deepEqual([sample.jumps, sample.nested, sample.count], [1, 0, Number(!!entry.readingKey)], id);
      assert.deepEqual([sample.offscreen, sample.clipped, sample.occluded], [0, false, false], id);
      if (phone) assert.equal(sample.bottomGap, 0, id);
      assert(sample.minTarget >= 44, id + ': small controls');
      for (const [tone, color, weight, background] of sample.readings) {
        if (tone === 'action') assert.notEqual(background, 'rgba(0, 0, 0, 0)', id);
        else assert.equal(color, palette[tone], id + ': ' + tone);
        if (tone === 'number') assert(weight >= 600, id);
        evidence.tones[tone]++;
      }
      evidence.entries++;
      evidence.oneJump += sample.jumps;
      evidence.controls += sample.controls;
      evidence.badges += sample.count;
      evidence.minTarget = Math.min(evidence.minTarget, sample.minTarget);
      evidence.maxLines = Math.max(evidence.maxLines, ...sample.lines);
      if (['natalBlade', 'smallCycle', 'myriadDeduce'].includes(id)) {
        evidence.pictures.push(await io.photo('glossary-' + id));
      }
      if (evidence.entries % 2) await use('.glossary-close');
      else await press('Escape');
      await card.waitFor({ state: 'detached' });
      assert(await trigger.evaluate(el => el === document.activeElement), id + ': focus');
      evidence.focusRestored++;
    }
    for (const count of Object.values(evidence.tones)) assert(count > 0);
    assert(evidence.minWord >= 44, '词目过窄');
    assert(evidence.maxLines <= 2, '释义或做法超过两行');
    console.log(evidence);
    summary.profiles.push(evidence);
  } catch (error) {
    await io.inspect();
    throw error;
  } finally {
    await io.close();
  }
}

let browser;
try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  summary.chromium = browser.version();
  for (const phone of [false, true]) await review(browser, phone);
  assert.deepEqual(report.errors, []);
  await writeFile(join(dir, 'glossary.json'), JSON.stringify(summary, null, 2) + '\n');
} finally {
  await browser?.close();
  await server.close();
}
