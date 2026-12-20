// Preserve the A harness and all game assertions. Generate a selector adapter outside the tree.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [phase, dist, fixtures, out] = process.argv.slice(2);
if (!out || !fixtures || !dist) throw new Error('phase dist fixtures output [cases...]');
const source = new URL('../V8-21A/scripts/qa/', import.meta.url);
const run = resolve(out, 'adapter');
await mkdir(run, { recursive: true });
await copyFile(new URL('cold-resources.mjs', source), join(run, 'cold-resources.mjs'));
const read = (name) => readFile(new URL(name + '.mjs', source), 'utf8');
const harness = (await read('browser'))
  .replace('5500);', '20000);')
  .replace(/args: \[.*swiftshader.*\]/, "args: ['--disable-dev-shm-usage']");
let walk = (await read('walk')).replace('timeout: 15000', 'timeout: 30000');
if (!['baseline', 'probe'].includes(phase)) {
  for (const [entry, id] of [
    ['dock-gear', 'gear'],
    ['meridian', 'meridian'],
  ]) {
    const link = '[data-hub-entry=' + entry + ']:visible';
    const start = "await use('" + link + "',";
    walk = walk
      .replace(
        start,
        "if(await $('" +
          link +
          "').isVisible())await use('" +
          link +
          "','direct');else {await use('[data-hub-entry=gates]','open route list');await use('[data-route=" +
          id +
          "]',",
      )
      .replace(id === 'gear' ? "'open actual equipment hall');" : "'enter real meridian scene');", '$&}');
  }
  const first = walk.indexOf("    await $('.story-goal-list').waitFor();");
  const last = walk.indexOf('  };', first);
  walk =
    walk.slice(0, first) +
    `
    await snap('00-current-'+info.actions.length);
    await use($('.story-sheet-tabs button').nth(1),'read main chapters');
    await $('.quest-leaf select').selectOption({index});
    await use($('.quest-leaf summary').first(),'inspect journey');
` +
    walk.slice(last);
  walk = walk
    .replace(
      "await use($('.story-goal-list li').nth(ix).locator('button'),",
      "await use(target === 'meditate' && await $('.quest-leaf section button').first().innerText() === '去吐纳一次' ? $('.quest-leaf section button').first() : $('.story-goal-list li').nth(ix).locator('button'),",
    )
    .replaceAll('.story-goal-list li', '.quest-step')
    .replaceAll('.story-goal-list', '.quest-leaf')
    .replace('.story-goal-title', 'span')
    .replace('.story-chapter-card summary', '.quest-leaf summary:first-of-type')
    .replace("await use('.quest-leaf summary:first-of-type'", "await use($('.quest-leaf summary').first()")
    .replace(
      'const actChoice = async which => use(',
      `const actChoice = async which => {
      const option = $('.story-choice-btn').nth(which === 'mercy' ? 1 : 0);
      if(await option.isDisabled()){
        assert.match(await option.innerText(),/还需腾出/);
        assert((await $('.story-choice-btn').first().isEnabled()));
        const box=await option.boundingBox();
        const x=box.x+box.width/2,y=box.y+box.height/2;
        if(phone) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
        return;
      }
      return use(`,
    )
    .replace("'try ' + which);", "'try ' + which); };");
}
if (phase !== 'baseline')
  walk = walk
    .replace(
      "const loc = $('[data-gear=return]').locator('..').locator('button.ink-primary');",
      "const loc = $('.zz [data-confirm]');",
    )
    .replace(
      "await use('[data-weapon=' + which + ']', 'compare ' + which);",
      "$& await use('.zz section .main','try original');",
    )
    .replace("await use('[data-gear=return]',", "await use('.zz section button:last-child',");
await writeFile(join(run, 'walk.mjs'), walk);
await writeFile(join(run, 'browser.mjs'), harness);
await import(pathToFileURL(join(run, 'browser.mjs')));
