import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const base = process.argv[2];
if (!base || process.argv.length !== 3) {
  throw new Error('node docs/development/V8-13A/content-audit.mjs /path/to/pinned-base-checkout');
}
const contents = [
  "import { CARDS, STARTERS } from './src/data/swordDeck/cards.ts';",
  "import { RELICS, SPIRITS, SCROLLS } from './src/data/swordDeck/relics.ts';",
  "import { CAMP_CHOICES, ROUTES } from './src/data/swordDeck/routes.ts';",
  "export default {CARDS,STARTERS,RELICS,SPIRITS,SCROLLS,CAMP_CHOICES,ROUTES};",
].join('\n');
async function load(root) {
  const bundle = await build({ stdin: { contents, resolveDir: resolve(root), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'esm' });
  const url = 'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64');
  return (await import(url)).default;
}
const [before, after] = await Promise.all([load(base), load('.')]);
const mechanics = value => JSON.parse(JSON.stringify(value, (key, val) => key === 'description' ? undefined : val));
assert.deepEqual(mechanics(after), mechanics(before));
console.log(JSON.stringify({
  cardDefs: Object.keys(after.CARDS).length,
  tombRelics: Object.keys(after.RELICS).length,
  forms: Object.keys(after.STARTERS).length,
  onlyDescriptionFieldsChanged: true,
}, null, 2));
