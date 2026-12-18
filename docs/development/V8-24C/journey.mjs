// Preserve every V8-22C assertion. Add a seeded clock, then a second manual bout after the replay.
import fs from 'node:fs';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [, , dist, out, choice, seed] = process.argv;
const source = fs.readFileSync(new URL('../V8-22C/journey.mjs', import.meta.url), 'utf8');
const when = 1780056000000;
const root = resolve(out);
fs.mkdirSync(root, { recursive: true });
let script = source;
if (seed) {
  if (process.env.SMALL_VIDEO)
    script = script.replace('size:viewport', 'size:{width:viewport.width/2,height:viewport.height/2}');

  const { outputFiles } = await build({
    stdin: {
      contents: `import {createInitialState,serializeSave} from './src/engine/saveEngine';import {seededRandom} from './src/utils/random';export const input=serializeSave(createInitialState(${when},seededRandom(${Number(seed)})),${when})`,
      resolveDir: process.cwd(),
    },
    format: 'esm',
    platform: 'node',
    bundle: true,
    write: false,
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
  });
  const { input } = await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
  );
  fs.writeFileSync(root + '/initial.json', input);
  script = script
    .replace(
      'await p.goto(',
      `
 await p.clock.install({time:${when}});
 await p.addInitScript(({input,n})=>{
 if(!localStorage.getItem('wendao_changsheng_save_v1'))localStorage.setItem('wendao_changsheng_save_v1',input)
 Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
 },{input:fs.readFileSync(out+'/initial.json','utf8'),n:${Number(seed)}});
 await p.goto(`,
    )
    .replace(
      "await click(/^归山$/);await snap('homeAgain')",
      `
 await click('[data-tower=rematch]');
 if(!await p.locator('[data-tower=auto]').count())await click('[data-tower=options]')
 if(await p.locator('[data-tower=auto]').getAttribute('aria-pressed')==='true')await click('[data-tower=auto]')
 await snap('manual');await click('[data-guide=tower-enter]')
 await p.waitForSelector('[data-tower=retry],[data-tower=rematch]',{timeout:90000});await snap('manualOutcome')
 if(await p.locator('[data-tower=retry]').count()){
 await click('[data-tower=retry]');await snap('manualRetry')
 await p.waitForSelector('[data-tower=retry],[data-tower=rematch]',{timeout:90000});await snap('manualAgain')
 }
 await click(/^归山$/);await snap('homeAgain')`,
    );
}
if (process.env.COMPARE)
  script = script.replace(
    "await snap('compare');",
    `
 await snap('compare');
 await click(/^同敌试战$/);
 await p.waitForSelector('.trial-battle .duel');
 await snap('same');
`,
  );
script = script.replace("from 'vite'", "from '" + import.meta.resolve('vite') + "'");
fs.writeFileSync(root + '/run.mjs', script);
await import(pathToFileURL(root + '/run.mjs'));
