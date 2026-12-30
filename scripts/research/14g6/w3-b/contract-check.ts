// Cross-proof consistency, not a substitute for any of the real domain and Chromium replays.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { resolve,dirname } from 'node:path'
import {createGrandInitialState} from '../../../../src/engine/saveEngine'
import {claimFirstStarCallGiftPatch} from '../../../../src/engine/starGuardians/engine'
import {nextTutorial,starterGrant} from '../../../../src/engine/tutorialDirector'
import type {GameState} from '../../../../src/types/game'
import { DISCLOSURE_REGISTRY } from '../../../../src/data/fiveDomainsContract'
import { REINCARNATION_ARTIFACTS, WORLD_BOSS_TICKET_CAP, WORLD_BOSS_DAILY_TICKETS } from '../../../../src/data/playerLoopContract'
function txt(n:string){return readFileSync('docs/design/14g6/'+n,'utf8')}
function j(n:string){return JSON.parse(txt(n+'.json'))}
const readme=txt('README.md'),contract=txt('V15_PACING_AND_SIMPLIFICATION_CONTRACT.md')
const cards=readme.split('\n').filter(l=>/^\| D[1-8] \|/.test(l)).map(l=>l.slice(1,-1).split(/(?<!\\)\|/).map(x=>x.trim()))
assert.deepEqual(cards.map(r=>r[0]),Array.from({length:8},(_,i)=>'D'+(i+1)))
assert(cards.every(r=>r.length===7&&r[1].startsWith('[ ]')&&r.slice(2).every(Boolean)))
assert(readme.indexOf('D8')<readme.indexOf('怎么用这张表'))
const ids=(x:{id:string}[])=>x.map(r=>r.id).sort()
const d=j('w1-a/density'),b=j('w1-b/friction'),c=j('w1-c/anatomy'),ret=j('w1-d/return')
const p=j('w2-b/beats'),cost=j('w2-c/budget'),cut=j('w2-a/decisions'),life=j('w2-d/automation'),fit=j('w2-e/feedback')
assert.deepEqual(ids(d.registry),ids([...DISCLOSURE_REGISTRY]));assert.deepEqual(ids(p.teaching),ids(d.registry))
assert.equal(p.teaching.filter((x:{v15Stage:number|null})=>x.v15Stage!==null).length,6)
assert(p.teaching.every((x:{permissionUnchanged:boolean})=>x.permissionUnchanged));assert.equal(p.beats.length,11)
assert.equal(b.profiles.length,18);assert.equal(cost.rows.length,18);assert.equal(ret.rows.length,15)
assert.deepEqual(ids(c.resources),ids(cut.rows.filter((x:{kind:string})=>x.kind==='resource')))
assert.deepEqual(ids(c.games),ids(cut.rows.filter((x:{kind:string})=>x.kind==='game')))
assert.equal(c.resources.length,40);assert.equal(c.games.length,7);assert.equal(cut.summary.core.length,3)
assert.deepEqual(ids(life.artifacts),ids([...REINCARNATION_ARTIFACTS]));assert.equal(life.stages.length,6)
assert.equal(life.oldRoad.find((x:{peak:number;star:number;seconds:number})=>x.peak===200&&x.star===0&&x.seconds===3.001).waivedImmediateStone,57921)
assert.equal(fit.surfaces.length,3);assert.equal(WORLD_BOSS_DAILY_TICKETS,2);assert.equal(WORLD_BOSS_TICKET_CAP,6)
// Match headline numbers to the independent result, not just to the copy printed on the cards.
const online=j('w1-a/continuous').windows
assert.deepEqual(online.map((r:{minute:number;seen:number})=>[r.minute,r.seen]),[[5,6],[15,10],[30,18],[60,22],[120,23],[150,27],[180,27]])
assert.equal(d.profiles.length,2);assert(d.profiles.every((r:{days:object[]})=>r.days.length===7))
assert.deepEqual(d.profiles.map((r:{snapshots:{floor:number;seen:number;wallSec:number;activeSec:number}[]})=>{const last=r.snapshots.at(-1)!;return [last.floor,last.seen,last.wallSec,last.activeSec]}),[[464,37,604800,16500],[554,38,604800,16500]])
const scarcity=j('w2-b/pacing-evidence')
assert.equal(scarcity.starterConflict.headAtTen,'gear_enhance_main')
assert.equal(scarcity.starterConflict.canGetStarBeforeHead,false)
assert.equal(scarcity.starterConflict.repeatGrantRejected,true)
for(const t of scarcity.timeline){assert.deepEqual(t.firstHour,[7,3]);assert.equal(t.gapOnlyComparator.firstHour,4);assert.deepEqual(t.d7Totals,[11,5]);assert.equal(t.rollingActive3600Maximum,3)}
const epoch=Date.UTC(2026,0,5),baseSave=createGrandInitialState(epoch)
const ten:GameState={...baseSave,bestTowerWave:10,realmIndex:1,storyJournal:{...baseSave.storyJournal,seenBeats:['tut_ready','tut_done:core_tower_cultivation']} as GameState['storyJournal']}
assert.equal(nextTutorial(ten),'gear_enhance_main');assert.equal(starterGrant(ten,'star_call_altar',epoch),null)
const direct=claimFirstStarCallGiftPatch(ten);assert(direct&&direct.immortalSeekTokens===ten.immortalSeekTokens+10)
assert.equal(claimFirstStarCallGiftPatch({...ten,...direct}),null)

const daily=cost.rows.find((r:{stageId:string;minutes:number})=>r.stageId==='life3'&&r.minutes===45)
assert.deepEqual([daily.before.clicks,daily.sameIntents.clicks,daily.after.clicks,daily.before.entries,daily.before.repeats],[56,49,17,22,13])
const bossSample=cost.rows.find((r:{stageId:string;minutes:number})=>r.stageId==='day7'&&r.minutes===15)
assert.deepEqual([bossSample.growth.reference.crystals,bossSample.legacySingleProof.payout.crystals,bossSample.growth.payout.crystals,bossSample.declinedTicketConsent.payout.crystals],[6,4,6,0])
const tea=ret.rows.find((r:{profile:string;hours:number})=>r.profile==='crossWithGuard'&&r.hours===8)
assert.deepEqual([tea.offline.net[0],tea.arena.plain.ticks,tea.arena.charged.ticks,tea.arena.plain.won,tea.arena.charged.won,tea.cultivation.opened.length,tea.cultivation.breakthroughCompleted],[128575,1926,2298,0,0,7,true])
assert.deepEqual(cut.summary.resources,{keep:3,merge:31,playground:2,automation:4})
assert.deepEqual(cut.summary.games,{keep:0,merge:0,playground:5,automation:2})
assert(life.gates.length===5&&life.gates.every((r:{missingRejected:number})=>r.missingRejected===4))
assert.deepEqual(j('w3-c-review/review').witness.laterLifeCodecPair,[4,5])
for(const f of ['w1-e/rules','w1-f/rules']){
 const {sources,rules}=j(f);const known=new Set(sources.map((s:{id:string;url:string})=>{assert.equal(new URL(s.url).protocol,'https:');return s.id}))
 assert(rules.length>=6&&rules.length<=8);for(const r of rules)assert((r.sources??r.evidence).every((id:string)=>known.has(id)))
}
for(const f of ['README.md','V15_PACING_AND_SIMPLIFICATION_CONTRACT.md','w3-b/README.md']){
 for(const match of txt(f).matchAll(/\[[^\]\n]+\]\(([^\s)]+)\)/g)){
  const href=match[1];if(/^(https?:\/\/|#)/.test(href))continue
  const p=resolve(dirname('docs/design/14g6/'+f),decodeURI(href.split('#')[0]));assert(existsSync(p),'失效本地路径：'+f+' → '+href)
 }
}
for(const term of ['14G1','14G2','14G3','14G4','14G5','57,921','三证','旧档','真人'])assert(contract.includes(term),term)
console.log('PASS 总控：8张未勾选拍板卡、43实名权限、6首邀、18画像、40+7、15窗、11节拍、6世阶、9神器、3回归面、两线来源与文档路径一致。')
