// Independent fork of a *previously witnessed* pre-ferry save. Not the same world as that carry result.
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join} from 'node:path';import {createHash} from 'node:crypto';
export async function giftRoute(io){
 const {page,at,use,see,btn,stateAt,snap,step,key,origin,dir,writeFile,read,phone}=io;
 const q=JSON.parse,printer=async id=>q(await at(id).textContent());
 const copies=[],book=async()=>(await printer('#observed')).book,find=async id=>(await book()).items.find(i=>i.id===id);
 const audit=async()=>{await page.goto(origin+'/audit/');await see('#status');};
 async function ask(k,id,commit){if(id)await at('#object').selectOption(id);await at('#operation').selectOption(k);
   const prior=await page.evaluate(k=>localStorage.getItem(k),key);await use('#quote','逐件预览 '+k);const r=await printer('#relay');copies.push(r);assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),prior);
   if(commit){assert(r.ok,JSON.stringify(r));await use('#commit','亲手确认 '+k);const yes=await printer('#relay');copies.push(yes);assert(yes.ok,JSON.stringify(yes));}
   return r;}
 async function optional(sel,label){const el=at(sel);if(await el.waitFor({state:'visible',timeout:1500}).then(()=>true,()=>false))await use(el,label);}
 try{
 const device=phone?'phone':'desktop',id='1:qingxuan',src=join(process.env.QA_WITNESS_DIR,device+'-lifetime/10-authorized-later-rank.v21.json'),raw=await readFile(src,'utf8'),initial=q(raw);
 assert(initial.relicLifetime&&initial.reincarnationCount===0&&initial.realmIndex===5);assert(!initial.lives?.students?.some(x=>x.id===id));
 await writeFile(join(dir,'input-fork-before-ferry.v21.json'),raw);step('explicit-alternative-branch',{from:'10-authorized-later-rank.v21.json',sha256:createHash('sha256').update(raw).digest('hex')});
 await optional('[data-avg=skip]:visible','略过开场演出');await use('[aria-label="存档与设置"]','导入另一分支同一旧剑');await use('[data-save-tab=local]','原游戏玉匣');
 await at('#save-import').fill(raw);await use(btn('导入并替换当前进度'),'确认同一份真实前置存档');await at('dialog[data-sheet="shell:save"]').waitFor({state:'detached'});
 await use('[data-story=lamp]','执灯会客');await use('[data-story=candidate][data-key="1:qingxuan"]','迎清玄入门');await use('[data-avg=skip]','略过师生会面演出');await use('[data-story=admit]','正式收为亲传');await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).lives?.students?.some(x=>x.id==='1:qingxuan'),key);await stateAt('01-admitted-real-pupil');
 await audit();const old=(await book()).items.find(o=>o.name==='照水青竹'&&o.scars.length);assert(old);
 const main=old.id,orig=await find(main);await ask('uncarry',main,true);await ask('release',main,true);await ask('gift',main,true);
 const gifted=await stateAt('02-gifted-to-actual-pupil');const receipt=gifted.lives.students.find(p=>p.id===id).gift;assert.equal(receipt.originalId,main);
 const gone=await find(main);assert.equal(gone.owner,'pupil:'+id);assert.equal(gone.holder,'pupil:'+id);assert(Object.values((await book()).slots).every(x=>x!==main));assert.notEqual((await book()).contract,main);
 const denial=await ask('equip',main,false);assert.equal(denial.ok,false);await snap('02-gifted-no-longer-equippable');
 const ids=new Set((await book()).items.map(x=>x.id));await ask('plain',null,true);const newcomer=(await book()).items.find(x=>x.species===old.species&&!ids.has(x.id));assert(newcomer&&newcomer.id!==old.id);assert.equal(newcomer.scars.length,0);assert(!newcomer.name);assert(!newcomer.installed);
 await ask('equip',newcomer.id,true);assert.equal((await book()).slots.weapon,newcomer.id);await stateAt('03-reacquired-same-kind-different-person');await snap('03-later-bamboo-is-not-old');
 await use('#game','去原游戏渡口');await see('.hub-fixed-dock');await use('[data-hub-entry=gates]','打开山门');await use(at('.hub-mountain-stamp').filter({hasText:/轮回|渡口/}),'前往轮回渡口');await optional('.scene-intro-enter:visible','进入渡口');
 await use('[data-ferry-sail]','回望本世');await use('[data-ferry-next]','查看托付');await use('[data-ferry-farewell]','诀别与核对');await optional('[data-avg=skip]:visible','略过演出');await use('[data-story=rebirth]','正式兵解');await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).reincarnationCount===1,key);
 await use('[data-guide=destiny-choice] button:first-child','新世先查看命格');await use(btn('择此命格'),'确认新世命格');await use('.scene-back-btn','回到仙山');
 await use('[data-story=lamp]','新世在灯下寻故人');await use('[data-story=visit][data-key="1:qingxuan"]','亲访持旧剑的清玄');await see('[data-avg=stage]');await snap('04-real-reunion');await optional('[data-avg=skip]:visible','已相见，略过剩余台词');
 const after=await stateAt('04-met-pupil-not-reward');assert.equal(after.lives.visits[id].metLife,2);const past=after.lives.history.flatMap(l=>l.students).find(x=>x.id===id);assert.equal(past.gift.originalId,old.id);assert.equal(past.gift.uid,receipt.uid);
 await audit();const met=await find(main);assert.equal(met.owner,'pupil:'+id);assert.equal(met.holder,'pupil:'+id);assert.equal(met.name,orig.name);assert.deepEqual(met.scars.map(s=>s.id),orig.scars.map(s=>s.id));assert(Object.values((await book()).slots).every(x=>x!==main));await snap('05-reunion-not-duplication');await page.reload();await see('#status');assert.equal((await find(main)).holder,'pupil:'+id);
 step('genuine-reunion-does-not-return-item',{owner:met.owner,old:main,keepsake:receipt.uid,newAcquisition:newcomer.id,visit:after.lives.visits[id],historicalGift:past.gift,denial:denial.reason});io.info.giftComplete=true;
 }finally{await writeFile(join(dir,'transactions.json'),JSON.stringify(copies,null,2));}
}
