// Use the exact previously published deterministic F4 input: no newly won cleaver in this save.
import {compileInputs} from '../../V8-21B/browser-shared.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const dir=resolve(process.argv[2]);await mkdir(dir,{recursive:true});const {fixtures}=await compileInputs(dir);
await writeFile(join(dir,'frontier.v21.json'),fixtures['tower-five']);console.log('sealed frontier input ready');

const {early}=await import('./checkpoint.mjs');await writeFile(join(dir,'near-frontier.v21.json'),early());
