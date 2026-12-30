// research/v13IdlePacingSim.ts does not export Run. Reuse its exact driver in memory,
// leaving its methods, combat and state changes intact. Replace only the report entry.
import {readFileSync} from 'node:fs';
const origin = readFileSync('v13IdlePacingSim.ts','utf8');
const boundary = "console.log('# 13g2 · 600 关放置推演";
const i = origin.indexOf(boundary);
if (i<0 || i!==origin.lastIndexOf(boundary) || !origin.slice(i).includes('new Run(expert).run()')) throw Error('simulation entry changed: re-audit');
const entry=process.argv[2]==='continuous'?'continuous':'audit';
process.stdout.write(origin.slice(0,i) + "\nimport { audit } from './14g6/w1-a/"+entry+"';\naudit({newRun:(expert:boolean)=>new Run(expert),store});\n");
