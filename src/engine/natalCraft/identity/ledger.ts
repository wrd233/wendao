import { RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import type { Choice, Event, Header, Ledger, Op, Original, Quote, Rite, Update } from './types';

const finite = (x:unknown):x is number => Number.isSafeInteger(x) && (x as number) >= 0;
const id = (x:unknown):x is string => typeof x === 'string' && x.trim() === x && x.length > 0 && x.length <= 160;
const owns = (o:object,k:string) => Object.hasOwn(o,k);
const same = (a:unknown,b:unknown) => JSON.stringify(a) === JSON.stringify(b);
const note = (l:Ledger,e:Event,patch:Partial<Ledger>):Ledger => ({...l,...patch,journal:[...l.journal,structuredClone(e)]});
export const objectOf = (l:Ledger,object:string) => l.objects.find(o=>o.id===object);
export const rejected = (ledger:Ledger,reason:string):Update => ({ok:false,ledger,reason});
export const unchanged = (ledger:Ledger):Update => ({ok:true,ledger,duplicate:true});
const updated = (ledger:Ledger):Update => ({ok:true,ledger});
const changed = (l:Ledger,o:Original) => l.objects.map(x=>x.id===o.id?o:x);
const definedPolicy = (x:unknown) => x==='archive'||x==='life-vow';
const legalRite = (x:unknown) => x==='breakthrough'||x==='refinery'||x==='ascension';

export function emptyLedger(header:Header):Ledger {
  if(header.format!=='wendao.natal.identity/1'||!id(header.scope)||!id(header.hero)||!definedPolicy(header.policy)||
     !finite(header.essence)||!finite(header.stones)||!finite(header.firstV21Reincarnation)||!finite(header.firstV21Ascension)) throw new Error('not-an-identity-sidecar');
  return {header:{...header},life:1,budget:{stones:header.stones,essence:header.essence},objects:[],evidence:[],
    completed:[],methods:[],active:null,journal:[]};
}
export const readPersonMethods = (l:Ledger,person:string) => [...new Set(l.methods.filter(m=>m.person===person).map(m=>m.method))];
export function readCraftFacts(l:Ledger,object:string) {
  const o=objectOf(l,object); if(!o)return null;
  const scars=l.evidence.filter(x=>x.object===object), thunder=scars.filter(x=>x.choice==='taken').map(x=>x.rite);
  return {objectId:o.id,speciesId:o.species,form:o.form,name:o.name,owner:o.owner,holder:o.holder,
    soulboundTo:o.contract,phase:o.phase,scars:scars.map(x=>x.rite),thunderSources:thunder,
    activeThunderSources:o.phase==='body' && o.holder!==null && o.form===o.species ? [...thunder] : [],
    phenomenon:'experimental' as const};
}
export const headOf = (l:Ledger) => JSON.stringify([l.header,l.journal]);
// Rules are experiment candidates, not in-game prices. Two stones, one existing essence,
// and EXACTLY the named opportunity; no nonlinear damage or incidental method unlock.
const price = {stones:2,essence:1};
export function previewChange(l:Ledger,who:string,key:string,op:Op):Quote {
  const q:Quote = {scope:l.header.scope,who,key,op:structuredClone(op),before:headOf(l),allowed:false,
    reasons:[],loses:[],gains:[],stones:0,essence:0,involved:l.objects.filter(o=>op.kind==='life'?o.owner===who:o.id===op.object).map(o=>{
      const facts=readCraftFacts(l,o.id)!;
      return {objectId:o.id,speciesId:o.species,name:o.name,form:o.form,owner:o.owner,holder:o.holder,contract:o.contract,
        scars:facts.scars,incorporated:facts.thunderSources,outstanding:l.evidence.filter(x=>x.object===o.id&&['open','later'].includes(x.choice)).map(x=>x.rite)};
    })};
  const no = (reason:string) => q.reasons.push(reason);
  if(!id(who)||!id(key))no('invalid-person-or-request');
  if(l.journal.some(e=>e.t==='choice'&&e.key===key))no('request-already-used');
  if(op.kind==='life'){
    if(who!==l.header.hero)no('not-this-protagonist');
    if(l.active)no('rite-in-progress');
    if(!Array.isArray(op.carry)||new Set(op.carry).size!==op.carry.length)no('invalid-carry-list');
    else for(const oid of op.carry){const o=objectOf(l,oid); if(!o||o.owner!==who||o.holder!==who||o.phase!=='body')no('carry-needs-owned-original:'+oid);}
    for(const o of l.objects.filter(x=>x.owner===who&&!op.carry.includes(x.id))){
      q.loses.push('physical-use:'+o.id); if(o.contract)q.loses.push('contract:'+o.id);
    }
    for(const s of l.evidence.filter(s=>['open','later'].includes(s.choice) &&
      objectOf(l,s.object)?.owner===who && (l.header.policy==='life-vow'||!op.carry.includes(s.object))))q.loses.push('opportunity:'+s.rite);
    q.gains.push('next-life:knowledge-stays-with-person');
  }else{
    const o=objectOf(l,op.object);
    if(!o){no('unknown-original');return q;}
    const possessed=o.holder===who&&o.owner===who&&o.phase==='body';
    if(l.active?.object===o.id)no('rite-in-progress');
    if(op.kind==='return'){
      if(o.holder!==who||o.owner===who||o.phase!=='body')no('not-borrower');
    }else if(!possessed)no('not-owned-present-body');
    switch(op.kind){
      case 'bind':
        if(o.contract || l.objects.some(x=>x.contract===who))no('contract-exists');
        q.gains.push('one-original-contract'); break;
      case 'unbind':
        if(o.contract!==who)no('not-bound');
        q.loses.push('contract:'+o.id);break;
      case 'loan': case 'gift':
        if(!id(op.to)||op.to===who)no('invalid-recipient');
        if(op.kind==='gift'&&o.contract)no('release-contract-first');
        q.loses.push('personal-use:'+o.id);
        if(op.kind==='gift'){
          q.loses.push('ownership:'+o.id,'right-to-modify:'+o.id);
          q.loses.push(...q.involved.flatMap(x=>x.incorporated.map(rite=>'personal-use-of-refinement:'+rite)));
          q.gains.push('material-shape-and-history-follow-original','person-keeps-learned-methods');
          for(const s of l.evidence.filter(x=>x.object===o.id && ['open','later'].includes(x.choice)))q.loses.push('opportunity:'+s.rite);
        }
        q.gains.push('holder:'+op.to);break;
      case 'return':q.gains.push('holder:'+o.owner);break;
      case 'rename':
        if(!id(op.name)||[...op.name].length>24)no('invalid-name');break;
      case 'reshape':
        if(!['original','crucible'].includes(op.form)||(op.form==='original'?o.species:op.form)===o.form)no('unchanged-or-invalid-form');
        q.loses.push('old-shape:'+o.form,'shape-specific-triggers:'+o.form);q.gains.push('same-original-keeps-history');
        q.stones=5;q.essence=2;break;
      case 'take': case 'defer': case 'decline': case 'undo':{
        const s=l.evidence.find(x=>x.rite===op.rite&&x.object===o.id);
        if(!s){no('no-proven-opportunity');break;}
        if(s.witness!==who)no('not-original-decision-maker');
        if(op.kind==='undo'){
          if(l.header.policy!=='life-vow'||!['taken','declined'].includes(s.choice)||
             s.life!==l.life || s.lastDecisionAt!==l.completed.length)no('choice-sealed');
          else {q.gains.push('opportunity:'+s.rite);if(s.choice==='taken'){q.stones=-price.stones;q.essence=-price.essence;q.loses.push('incorporated-source:'+s.rite);}}
        }else {
          if(!['open','later'].includes(s.choice))no('choice-already-closed');
          if(op.kind==='defer'&&s.choice==='later')no('already-deferred');
          if(op.kind==='take'){
            if(o.form!==o.species)no('reshape-requires-new-compatibility');
            q.stones=price.stones;q.essence=price.essence;
            q.gains.push('incorporated-source:'+s.rite);
          }
          if(op.kind==='take'||op.kind==='decline')q.loses.push('opportunity:'+s.rite);
        }
        break;
      }
      default:no('unknown-operation');
    }
  }
  if(q.stones>l.budget.stones)no('insufficient-stones');
  if(q.essence>l.budget.essence)no('insufficient-essence');
  q.allowed=q.reasons.length===0;return q;
}

function enact(l:Ledger,e:Extract<Event,{t:'choice'}>,q:Quote):Ledger {
  const op=e.op, budget={stones:l.budget.stones-q.stones,essence:l.budget.essence-q.essence};
  if(op.kind==='life'){
    return note(l,e,{life:l.life+1,budget,objects:l.objects.map(o=>
      o.owner===e.who&&!op.carry.includes(o.id) ? {...o,holder:o.holder===e.who?null:o.holder,
        phase:o.holder===e.who?'absent':o.phase,contract:null}:o),
      evidence:l.evidence.map(s=>q.loses.includes('opportunity:'+s.rite)?{...s,choice:'lapsed'}:s)});
  }
  const o=objectOf(l,op.object)!;
  switch(op.kind){
    case 'bind':case 'unbind':return note(l,e,{objects:changed(l,{...o,contract:op.kind==='bind'?e.who:null})});
    case 'loan':return note(l,e,{objects:changed(l,{...o,holder:op.to})});
    case 'gift':return note(l,e,{objects:changed(l,{...o,owner:op.to,holder:op.to}),evidence:l.evidence.map(s=>
      q.loses.includes('opportunity:'+s.rite)?{...s,choice:'lapsed'}:s)});
    case 'return':return note(l,e,{objects:changed(l,{...o,holder:o.owner})});
    case 'reshape':return note(l,e,{budget,objects:changed(l,{...o,form:op.form==='original'?o.species:op.form})});
    case 'rename':return note(l,e,{objects:changed(l,{...o,name:op.name})});
    default:{
      const pick:Choice = op.kind==='take'?'taken':op.kind==='decline'?'declined':op.kind==='defer'?'later':'open';
      return note(l,e,{budget,evidence:l.evidence.map(s=>s.rite===op.rite&&s.object===op.object?
        {...s,choice:pick,lastDecisionAt:l.completed.length}:s)});
    }
  }
}
// Adapter-only reducer. Direct events are evidence data, never authenticated player input.
export function applyEvidence(l:Ledger,e:Event):Update {
  switch(e.t){
    case 'object':{
      const o=e.original;
      if(!o||!id(o.id)||!id(o.species)||!owns(RELIC_MAP,o.species)||!id(o.anchor)||!id(o.name)||!id(o.owner)||
         o.holder!==o.owner||o.contract!==null||o.form!==o.species||!['body','projection'].includes(o.phase)||
         !['observed-now','acquisition','starter','restored-body'].includes(o.from))return rejected(l,'invalid-origin');
      const old=l.objects.find(x=>x.id===o.id||x.anchor===o.anchor);
      if(old)return same(l.journal.find(v=>v.t==='object'&&v.original.id===old.id),e)?unchanged(l):rejected(l,'origin-collision');
      if(o.verifiedOriginal!==undefined&&o.verifiedOriginal!==o.id)return rejected(l,'bad-instance-witness');
      if(l.objects.some(x=>x.species===o.species&&x.holder===o.holder&&x.phase!=='absent'&&(!o.verifiedOriginal||!x.verifiedOriginal)))return rejected(l,'ambiguous-live-species');
      return updated(note(l,e,{objects:[...l.objects,{...o}]}));
    }
    case 'veil':{
      const o=objectOf(l,e.object);
      const previous=l.journal.find(v=>v.t==='veil'&&v.witness===e.witness);
      if(previous)return same(previous,e)?unchanged(l):rejected(l,'receipt-collision');
      if(!o||o.phase!=='body'||o.holder!==l.header.hero||o.owner!==o.holder||!id(e.witness))return rejected(l,'no-carried-body');
      return updated(note(l,e,{objects:changed(l,{...o,phase:'projection'})}));
    }
    case 'body':{
      const o=objectOf(l,e.object);
      if(!o||!id(e.witness))return rejected(l,'invalid-redemption');
      if(l.journal.some(v=>v.t==='body'&&v.witness===e.witness))return l.journal.some(v=>same(v,e))?unchanged(l):rejected(l,'receipt-collision');
      if(o.phase!=='projection'||o.owner!==o.holder)return rejected(l,'no-same-original-promise');
      const traced=l.journal.some(v=>v.t==='veil'&&v.object===o.id);
      if(traced && e.newId===undefined)return updated(note(l,e,{objects:changed(l,{...o,phase:'body'})}));
      if(!e.newId||!id(e.newId)||objectOf(l,e.newId)||l.objects.some(x=>x.anchor===e.witness)||traced)return rejected(l,'redemption-needs-new-original');
      const fresh:Original={...o,id:e.newId,name:RELIC_MAP[o.species].name,phase:'body',form:o.species,from:'restored-body',anchor:e.witness,contract:null};
      return updated(note(l,e,{objects:[...changed(l,{...o,phase:'absent',holder:null}),fresh]}));
    }
    case 'practice':{
      if(!id(e.person)||!id(e.source)||(!owns(TECHNIQUE_MAP,e.method)&&e.method!=='silk-tether'))return rejected(l,'unknown-method');
      const old=l.methods.find(x=>x.source===e.source&&x.method===e.method);
      if(old)return old.person===e.person?unchanged(l):rejected(l,'practice-receipt-collision');
      return updated(note(l,e,{methods:[...l.methods,{person:e.person,source:e.source,method:e.method}]}));
    }
    case 'start':{
      const a=e.rite;
      if(!a||!id(a.id)||!legalRite(a.kind)||a.life!==l.life||a.person!==l.header.hero||!id(a.target)||!finite(a.count)||a.count<1||
        typeof a.edge!=='string'||!a.edge||a.edge.length>2000||a.strike!==0||!a.start||a.cursor!==a.start||a.continuous!==true||typeof a.start!=='string'||a.start.length>1000||
        (a.object!==null&&!objectOf(l,a.object)))return rejected(l,'invalid-initial-edge');
      const previous=l.journal.find(v=>v.t==='start'&&v.rite.id===a.id);
      if(previous)return same(previous,e)?unchanged(l):rejected(l,'attempt-id-collision');
      if(l.journal.some(v=>v.t==='start'&&v.rite.edge===a.edge))return rejected(l,'observed-start-already-consumed');
      if(l.active)return rejected(l,'other-rite-in-progress');
      return updated(note(l,e,{active:{...a}}));
    }
    case 'move':{
      const a=l.active;
      if(!a||a.id!==e.id||a.cursor!==e.before||!e.after||typeof e.after!=='string'||e.after.length>1000||
        !finite(e.strike)||e.strike<a.strike||e.strike>=a.count||typeof e.present!=='boolean')return rejected(l,'noncontiguous-frame');
      if(e.before===e.after&&a.continuous===(a.continuous&&e.present))return unchanged(l);
      return updated(note(l,e,{active:{...a,strike:e.strike,cursor:e.after,continuous:a.continuous&&e.present}}));
    }
    case 'end':{
      const prior=l.journal.find(x=>x.t==='end'&&x.id===e.id);
      if(prior)return same(prior,e)?unchanged(l):rejected(l,'conflicting-completion');
      const a=l.active;
      if(!a||a.id!==e.id||a.cursor!==e.before||!['success','failure','interrupted'].includes(e.result)||
        !finite(e.strikes)||e.strikes<a.strike||e.strikes>a.count||typeof e.present!=='boolean'||
        (e.result==='success'&&e.strikes!==a.count))return rejected(l,'no-matching-terminal-edge');
      const o=a.object?objectOf(l,a.object):null;
      const qualified=!!(o && o.phase==='body'&&o.owner===a.person&&o.holder===a.person&&a.continuous&&e.present&&e.result==='success');
      return updated(note(l,e,{active:null,completed:[...l.completed,{id:a.id,kind:a.kind,life:a.life,object:a.object,
        person:a.person,result:e.result,qualified,strikes:e.strikes}],
        evidence:qualified?[...l.evidence,{rite:a.id,kind:a.kind,target:a.target,object:a.object!,witness:a.person,
          life:a.life,choice:'open',lastDecisionAt:null}]:l.evidence}));
    }
    case 'choice':{
      const prior=l.journal.find(x=>x.t==='choice'&&x.key===e.key);
      if(prior)return same(prior,e)?unchanged(l):rejected(l,'request-id-collision');
      const q=previewChange(l,e.who,e.key,e.op);
      return q.allowed?updated(enact(l,e,q)):rejected(l,q.reasons.join(','));
    }
    default:return rejected(l,'unknown-evidence');
  }
}
// Current-authority comparison is exact, including diverged histories with the same revision.
// The supplied CAS must persist the candidate or do nothing. No optimistic game mutation.
export function confirmChange(l:Ledger,quote:Quote,request:{scope:string;who:string;deliberate:boolean},
  commit?:(before:Ledger,next:Ledger)=>boolean):Update {
  if(!request.deliberate||request.scope!==l.header.scope||quote.scope!==l.header.scope||request.who!==quote.who)return rejected(l,'wrong-context-or-not-confirmed');
  const e:Event={t:'choice',who:quote.who,key:quote.key,op:quote.op};
  const prior=l.journal.find(x=>x.t==='choice'&&x.key===quote.key);
  if(prior)return same(prior,e)?unchanged(l):rejected(l,'request-id-collision');
  if(!same(quote,previewChange(l,quote.who,quote.key,quote.op)))return rejected(l,'obsolete-or-altered-preview');
  const r=applyEvidence(l,e);
  if(!r.ok)return r;
  try{if(commit&&!commit(l,r.ledger))return rejected(l,'write-not-committed');}catch{return rejected(l,'write-not-committed');}
  return r;
}
export function serializeIdentity(l:Ledger){return JSON.stringify({header:l.header,events:l.journal});}
export function restoreIdentity(bytes:string,expectedScope:string):Ledger|null {
  try {
    if(bytes.length>16_000_000)return null;
    const {header,events}=JSON.parse(bytes);
    if(header.scope!==expectedScope||!Array.isArray(events)||events.length>60_000)return null;
    let l=emptyLedger(header);
    for(const e of events){const r=applyEvidence(l,e);if(!r.ok||r.duplicate)return null;l=r.ledger;}
    return l;
  }catch{return null;}
}
export type {Ledger,Op,Original,Quote,Rite,Update};
