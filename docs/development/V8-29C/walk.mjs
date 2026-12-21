import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {measure} from '../V8-28C/metrics.mjs'
const old=readFileSync('docs/development/V8-25C/duel-journey.mjs','utf8')
const script=old.replace("!document.querySelector('.hub-quest-slip')?.innerText.includes('吐纳')","document.querySelector('.hub-quest-slip')?.innerText.includes('冲开')").replace(/    recordVideo: .*\n/,'').replace(/    await p.video\(\).*\n/g,'')
 .replace(".trial-battle dialog[open] button",".trial-battle [data-item-inspect] button,.trial-battle dialog[open] button")
 .replace('const browser =', 'const start=Date.now(); const browser =')
 .replace('log.push({ name, ...data });','log.push({ name, ...data, elapsed:Date.now()-start, metrics:await p.evaluate('+measure.toString()+') });')
 .replace('JSON.stringify({ log, errors })','JSON.stringify({ log, errors, version:browser.version() })')
 .replace('quality: 77','quality: 86')
const r=spawnSync(process.execPath,['--input-type=module','-',...process.argv.slice(2)],{input:script,stdio:['pipe','inherit','inherit']})
if(r.status!==0)process.exit(r.status||1)
