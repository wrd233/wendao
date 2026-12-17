// Optional slow legacy protection; uses the original unmodified audit programs and archived raw V25B.
// node .../matrix/legacy.mjs /abs/new-external-dir /abs/unpacked-25B/matrix
import assert from 'node:assert/strict'
import {join,isAbsolute,relative} from 'node:path'
import {mkdir,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {here,write} from './io.mjs'
const [out,old]=process.argv.slice(2);assert(isAbsolute(out)&&isAbsolute(old)&&relative(process.cwd(),out).startsWith('..'));await mkdir(out)
function test(script,argv){const r=spawnSync(process.execPath,[join(process.cwd(),'docs/development',script),...argv],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(r.status,0,(r.stdout+r.stderr).replace(/data:text[^\s)]+/g,'[bundled source]').slice(-3000));return r.stdout}
const suite24=test('V8-24B/combat/audit.mjs',[join(out,'suite24')])
const suite25=test('V8-25B/battle/audit.mjs',[join(out,'suite25','experiments')])
const archive=test('V8-25B/matrix/check-record.mjs',[old]),current=test('V8-25B/matrix/recheck.mjs',[old])
const expected=JSON.parse(await readFile(join(here,'legacy-anchors.json'),'utf8')),fingerprints={}
for(const [k,v] of Object.entries(expected)){const bytes=await readFile(join(out,v.file)),actual=createHash('sha256').update(bytes).digest('hex');fingerprints[k]={expected:v.sha256,actual,exact:actual===v.sha256}}
const report={fingerprints,summary24:suite24.match(/\{"matrix":472[^\n]+/)?.[0]??null,suite25,archive,current}
await write(join(out,'report.json'),report);console.log(JSON.stringify(report));for(const [k,v] of Object.entries(fingerprints))assert(v.exact,'legacy case changed:'+k+'; see explicit report, do not replace reference')
