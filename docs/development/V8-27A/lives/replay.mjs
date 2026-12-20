// Rebuild a single raw row rather than trusting its summary. A temporary destination is mandatory.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve,join,relative,sep} from 'node:path'
import {run} from './world.mjs'
const [source,binary,expected,destination]=process.argv.slice(2).map(path=>resolve(path))
assert(relative(source,destination).startsWith('..'+sep),'external evidence directory only')
const read=p=>JSON.parse(gunzipSync(readFileSync(p)))
const example=read(expected),{arm,mode,seed,pace,policy}=example
mkdirSync(destination)
await run({arm,mode,seed,pace,policy,source,binary,out:destination,lateHunt:example.lateHunt==='real-upper-gate'?'continue':'stop',layerControl:example.layerControl==='explicit-native-off'?'off':'legacy-default'})
const actual=read(join(destination,'row.json.gz'))
assert.deepEqual(actual,example,'immutable scenario row')
console.log(JSON.stringify({verified:true,arm,mode,seed,pace,policy,end:actual.terminal}))
