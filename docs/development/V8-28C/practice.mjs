// Keep all course and persistence checks. Replace the historical machine's
// unbounded CPU wait with a single sequential run and a longer page timeout.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const old=readFileSync('docs/development/V8-25C/lessonPractice.mjs','utf8');
const input=old.replace('while (loadavg()[0] >= 70) await wait(15000);','').replace(/p.setDefaultTimeout\(\d+\)/,'p.setDefaultTimeout(90000)');
const r=spawnSync(process.execPath,['--input-type=module','-',...process.argv.slice(2)],{input,stdio:['pipe','inherit','inherit'],env:{...process.env,STILLS:'1'}});
process.exitCode=r.status??1;
