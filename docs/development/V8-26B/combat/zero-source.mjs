// A zero-right bamboo can stand next to lightning without becoming its source.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve,relative} from 'node:path'
import {E,get,reset,now,sha,field,commonStudy26,fitted,wood,oOf} from './fixtures.mjs'
const out=resolve(process.argv[2]),check=process.argv.includes('--check');assert(relative(process.cwd(),out).startsWith('..'))
Date.now=()=>now;Math.random=E.seededRandom(82617)
const s=check?E.parseSave(await readFile(join(out,'zero-fit-v21.json'),'utf8'),now):fitted(commonStudy26(0).paid,'iron-set')
assert(s);assert.equal(oOf(s).id,wood);assert.equal(oOf(s).scars.filter(r=>r.choice==='taken').length,0)
const rows=[]
for(const form of ['sword','thunder']){
 reset(s);assert(E.swordForms(s)[E.inkForms[form]].learned,'not a legal trained form')
 const plan={form,stance:'A',auto:true},setup=get().beginInk(plan,59);assert(setup&&get().launchInk(setup))
 const {a,result,roster}=field(setup,[]);assert(get().settleInk(setup,result))
 const lanes=setup.living??[],l=lanes.find(l=>l.study26);assert(l?.objectId===wood&&!l.sources.length&&l.shape.payload==='native')
 const trail=E.relicTrail(a),thunder=a.log.filter(h=>h.actual>0&&/雷|霆/.test(h.kind)),perOriginal=trail.filter(e=>e.phase==='hit'&&e.objectId===wood&&/雷|霆/.test(e.mechanism))
 assert.equal(perOriginal.length,0);if(form==='sword')assert.equal(thunder.length,0);else assert(thunder.length>0)
 rows.push({form,plan,ownedSources:l.sources,installed:l.shape.payload,namedStormHits:perOriginal.length,
    nativeStormHits:thunder.length,nativeTypes:[...new Set(thunder.map(h=>h.kind))],first:thunder[0]??null,
    allNativeDebits:thunder.map(h=>[h.tick,h.target,h.kind,h.actual]),roster:sha(roster),logic:sha(a.log),traj:sha(trail),result})
}
assert.equal(rows[0].roster,rows[1].roster)
const serial=JSON.stringify(rows)+'\n'
if(check)assert.equal(serial,await readFile(join(out,'zero-source.json'),'utf8'),'external-source replay diverged')
else{await writeFile(join(out,'zero-fit-v21.json'),E.serializeSave(s,now));await writeFile(join(out,'zero-source.json'),serial)}
console.log(JSON.stringify(rows.map(r=>[r.form,r.namedStormHits,r.nativeStormHits,r.nativeTypes])))
