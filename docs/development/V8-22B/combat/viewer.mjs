import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
const dir=resolve(process.argv[2]??'/tmp/wendao-natal-duel-audit')
const template=await readFile(new URL('trace-template.html',import.meta.url),'utf8')
const raw=await readFile(join(dir,'frames.json'),'utf8')
if(!raw||!Object.hasOwn(JSON.parse(raw),'rapid'))throw Error('先运行实战审计')
await writeFile(join(dir,'回放.html'),template.replace('__TRACE_DATA__',raw.replaceAll('<','\\u003c')))
