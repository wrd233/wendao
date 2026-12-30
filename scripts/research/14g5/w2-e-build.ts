// Build from final upstream machine artifacts only. A missing source is a blocking error, never fake content.
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as ok } from 'node:assert'
import { Script } from 'node:vm'
import { GUARDIAN_FACTIONS, GUARDIAN_ROLES, STAR_GUARDIANS } from '../../../src/data/starGuardians'
import { COMBAT_FORMS } from '../../../src/engine/combat/combatForm'
import { DAO_ATTACH_META } from '../../../src/data/daoAttachment'
import { ARENA_HZ } from '../../../src/engine/towerInk'
const d='docs/design/14g5/',src='scripts/research/14g5/',read=(p:string)=>readFileSync(p,'utf8')
const sources:Array<[string,string]>=[]
function input(p:string){const s=read(d+p);sources.push([p,createHash('sha256').update(s).digest('hex')]);return s}
const j=(f:string)=>JSON.parse(input(f)), arr=(x:any)=>Array.isArray(x)
const old=j('data/w1-a-guardians.json'),next=j('data/w2-a-guardian-kits.json')
const lab=j('w1-d-summary.json'),csv=input('w1-d-battles.csv')
const b=j('w2-b-kits.json'), exams=j('data/w2-c-exams.json'), t=j('data/w2-d-tracks.json').candidate,
  cards=j('data/w3-b-cards.json').cards,budget=j('w1-f-budget.json')
const num=(s:string)=>{ok(s.trim()!==''&&Number.isFinite(+s),s);return +s}
const keys=['G10','G20','G30','A3','A9','E30','E60'];const cmp=(x:any[],y:any[])=>ok.deepEqual([...x].sort(),[...y].sort())
function nonempty(x:any,who:string){ok(x!==undefined&&x!==null&&(typeof x!=='string'||x.trim().length>0),who)}
// RFC 4180 including doubled quotes; protects future Chinese evidence labels with embedded commas.
function parseCsv(s:string){const out:string[][]=[];let row:string[]=[],f='',quoted=false
 for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c!=='"'){f+=c;continue}if(s[i+1]==='"'){f+='"';i++}else quoted=false}
 else if(c==='"')quoted=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f.replace(/\r$/,''));out.push(row);row=[];f=''}else f+=c}
 ok(!quoted,'unterminated CSV');if(row.length||f){row.push(f.replace(/\r$/,''));out.push(row)}return out}
const [header,...rr]=parseCsv(csv);const rk=['scene','kit','stance','gu','ap','seed','result','ticks','firstArt','firstGuard','targets'].map(k=>{const i=header.indexOf(k);ok(i>=0,k);return i})
const runs=rr.map(r=>{ok.equal(r.length,header.length);return rk.map((index,i)=>[3,4,5,7,8,9,10].includes(i)?num(r[index]):r[index])})
ok.equal(lab.rows,runs.length);ok.equal(ARENA_HZ,120);ok.equal(lab.hz,ARENA_HZ);ok.equal(lab.heat.length,lab.kits.length*lab.scenes.length)
for(const cell of lab.heat){const rows=runs.filter(r=>r[0]===cell.scene&&r[1]===cell.kit);ok.equal(rows.length,cell.n);for(const [status,field] of [['win','wins'],['lose','loss'],['timeout','timeouts']])ok.equal(rows.filter(x=>x[6]===status).length,cell[field])}
cmp(old.heroes.map((x:any)=>x.id),STAR_GUARDIANS.map(x=>x.id));cmp(next.heroes.map((x:any)=>x.id),old.heroes.map((x:any)=>x.id))
const heroes=old.heroes.map((h:any)=>{const c=next.heroes.find((n:any)=>n.id===h.id);cmp(c.nodes.map((n:any)=>n.key),keys);for(const n of c.nodes){for(const k of ['kind','trigger','effect','cap','counter','metric'])nonempty(n[k],c.id+n.key+k)}
 for(const k of ['role','primitive','label','questions','weakness','alternative','early'])nonempty(c[k],c.id+k)
 for(const k of keys)ok(h.nodes.some((n:any)=>n.key===k),h.id+k)
 return {id:h.id,name:h.name,role:h.role,faction:h.faction,refs:h.refs,baseRole:h.baseRole,nodes:h.nodes,candidate:c}})
const Q=Array.from({length:8},(_,i)=>'Q'+(i+1));cmp(b.questions.map((x:any)=>x.id),Q);cmp(exams.questions.map((x:any)=>x.id),Q)
ok.equal(b.kits.length,6);for(const k of b.kits){cmp(Object.keys(k.ratings),Q);for(const x of Object.values(k.ratings) as any[]){ok(Number.isInteger(x.score)&&Math.abs(x.score)<=2);nonempty(x.why,k.id)}
 for(const key of ['name','minimum','weakness','substitute','core','stance','form','dao','meridian','pill','beats'])nonempty(k[key],k.id+key)}
ok.equal(exams.schedule.length,48);ok.equal(exams.bosses.length,5);ok.equal(t.formGrid.length,15);cmp(t.formGrid.map((x:any)=>x.id),heroes.map((x:any)=>x.id))
ok(cards.length>=5&&cards.length<=8);ok.equal(new Set(cards.map((c:any)=>c.id)).size,cards.length)
cards.forEach((c:any,i:number)=>{ok.equal(c.id,'C'+(i+1));for(const key of ['question','pain','reference','optionA','optionB','recommendation','impact'])nonempty(c[key],c.id+key)})
const fields=(o:any)=>Object.fromEntries(Object.entries(o).map(([k,v]:any)=>[k,v.name]))
const trackNames:{[k:string]:string}={T1:'主塔 · 过墙',T2:'镇世 · 答题',T3:'心魔 · 救险',T4:'变局 · 塔签与深渊'}
const q4=existsSync(d+'w1-d-q4.json')?j('w1-d-q4.json'):null
const data={schema:'14g5/atlas/1',base:lab.base,sources,factions:fields(GUARDIAN_FACTIONS),roles:fields(GUARDIAN_ROLES),forms:fields(COMBAT_FORMS),daos:Object.fromEntries(Object.entries(DAO_ATTACH_META).map(([k,v])=>[k,v.shortName])),heroes,
 lab:{...lab,runs},budget:{case:budget.rows.find((r:any)=>r.stage===601),tape:budget.tapePanel.find((r:any)=>r.floor===606&&r.level===30&&r.ap===3)},q4,
 kits:b.kits,questions:b.questions,exams:{questions:exams.questions,bosses:exams.bosses},cards,trackKeys:{id:'赛道',title:'职责',primary:'主验席位',alternates:'替补席位'},tracks:{grid:t.formGrid,dualBlocks:{total:t.omitPairs.length,failed:t.omitPairs.filter((x:any)=>x.unsolved.length)},list:t.tracks.map((id:string)=>({id,title:trackNames[id],primary:t.formGrid.filter((j:any)=>j.main[0]===id).map((x:any)=>x.id),alternates:t.formGrid.filter((j:any)=>j.alternate[0]===id).map((x:any)=>x.id)}))}}
ok.equal(data.base,old.v13);ok(data.budget.case&&data.budget.tape)
const shell=read(src+'w2-e-shell.html'),js=read(src+'w2-e-ui.js');new Script(js)
const html=shell.replace('__W2E_PAYLOAD__',()=>JSON.stringify(data).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')).replace('__W2E_JS__',()=>js)
ok(!html.includes('__W2E_'));ok(!/<(?:script|link|img|iframe)\b[^>]*(?:src|href)\s*=\s*["'](?:https?:|\/\/)/i.test(html));process.stdout.write(html)
