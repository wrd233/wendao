/** Lazy workshop facade. Do not import it from a cold boot entry, Store init or a combat tick. */
import type { useGameStore } from '../useGameStore'
import { hasIssuedTower23 } from '../towerActions'
import { isBattleActive } from '../../engine/combat/battleActivity'
import { CARRIERS,type Species } from '../../engine/natalCraft/combat/carriers'
import { quoteForge23 } from '../../engine/natalCraft/combat/formalForge'
import type { Shape } from '../../engine/natalCraft/combat/shaping'
import { aspect27 } from '../../engine/treasures27/aspect'
import { readAspectRule27 } from '../../engine/treasures27/fieldFacts'
import { readLifetime } from '../../engine/natalCraft/lifetime/core'
import { validLifetime23 } from '../../engine/natalCraft/lifetime/validate'
import { applyGrowth } from '../../engine/natalCraft/growth'
import { applyLifetime } from '../../engine/natalCraft/lifetime/actions'
import { applyStudy26 } from '../../engine/natalCraft/research/study26'
import { applyVault28, readVault28, type VaultOp28 } from '../../engine/natalCraft/vault28'
import { readGrowth28, readLegacy28, readThunder28, thunderCommand28 } from '../../engine/natalCraft/lifetime/heirloom28'
import type { TreasurePick27 } from '../../engine/treasures27/choice'
import { createOriginalApi23, type OriginalAction23 } from './index'
import { comparisonKey28, comparisonUndo28, readComparison28, towerInput28, tryComparison28, tryShapedComparison28 } from './compare28'

export type Query28={view:'item'|'compare'|'vault'|'thunder'|'legacy';objectId?:string;floor?:number;eventId?:string;cursor?:string}
export type ActionKind28='preview'|'try'|'keep'|'undo'|'protect'|'unprotect'|'release'|'refine'|'defer'|'decline'
export type RowKind28='item'|'difference'|'protect'|'release'|'thunder'|'memory'
export type Fact28=Record<string,string|number|boolean>
export type Action28={id:string;kind:ActionKind28;operation:string;enabled:boolean;reason?:string;confirm?:boolean}
export type Row28={id:string;kind:RowKind28;objectId?:string;itemId?:string;floor?:number;facts:Fact28;actions:Action28[]}
export type Page28={revision:string;rows:Row28[];nextCursor?:string}
export type Request28={q:Query28;revision:string;rowId:string;actionId:string;confirmed?:boolean}
export type Reply28={ok:boolean;reason?:string;target?:string;guide?:string;objectId?:string;floor?:number}

type Host=Pick<typeof useGameStore,'getState'>
type State=ReturnType<Host['getState']>
type Route={run:()=>Reply28}
type RecentObservation={key:string;lookup:string;rows:Row28[]}
type RecentUndo={scope:string;epoch:number;rev:number;command:OriginalAction23;paid:boolean}
type RawFact=Record<string,string|number|boolean|null|undefined>
const fail=(reason:string):Reply28=>({ok:false,reason})
const facts=(f:RawFact):Fact28=>Object.fromEntries(Object.entries(f).filter((x):x is [string,string|number|boolean]=>
  x[1]!==null&&x[1]!==undefined&&(typeof x[1]!=='number'||Number.isFinite(x[1]))))
const validId=(x:unknown)=>typeof x==='string'&&x.length>0&&x.length<=160
const validQuery=(q:Query28)=>!!q&&['item','compare','vault','thunder','legacy'].includes(q.view)&&
  [q.objectId,q.eventId,q.cursor].every(x=>x===undefined||validId(x))&&
  (q.floor===undefined||Number.isSafeInteger(q.floor)&&q.floor>0)
const queryIdentity=(q:Query28)=>JSON.stringify([q.view,q.objectId??null,q.floor??null,q.eventId??null,q.cursor??null])
const pageSize=24
const readIndex=(cursor:string|undefined)=>cursor===undefined?0:/^[1-9][0-9]{0,3}$/.test(cursor)?Number(cursor):-1

function writingBlocked(s:State) {
  return s.saveStatus!=='ready'?'save-not-ready':
    isBattleActive()||hasIssuedTower23(s)?'battle-active':
    s.tribulation||s.refiningTrial||s.ascensionTrial||s.pendingDestinyChoices.length||
    s.tribulationResult||s.refiningResult||s.ascensionResult?'pending-operation':null
}
const revisionTime = () => Math.floor(performance.now()/120_000)
export function create28(host:Host) {
  const existing=createOriginalApi23(()=>host.getState(),()=>isBattleActive()||hasIssuedTower23(host.getState()))
  let lastTry:RecentObservation|undefined, undo:RecentUndo|undefined
  // Pure read: only known information, never ask a smith for an outcome and never issue a ticket.
  function page(q:Query28,s:State):{view:Page28;routes:Map<string,Route>} {
    const routes=new Map<string,Route>(), rows:Row28[]=[]
    if(!validQuery(q))return {view:{revision:'invalid-query',rows},routes}
    const b=readLifetime(s), scope=queryIdentity(q), busy=writingBlocked(s)
    const object=q.objectId?b.items.find(o=>o.id===q.objectId):undefined
    const stored=q.objectId?[b.custody28?.original,b.custody28?.second?.original].find(o=>o?.id===q.objectId):undefined
    const at=readIndex(q.cursor)
    const row=(id:string,kind:RowKind28,f:RawFact,objectId?:string,itemId?:string,floor?:number)=>{
      const r:Row28={id,kind,facts:facts(f),actions:[],...(objectId&&{objectId}),...(itemId&&{itemId}),...(floor&&{floor})}
      rows.push(r)
      return r
    }
    function add(r:Row28,kind:ActionKind28,key:string, reason:string|null|undefined,confirm:boolean,run:()=>Reply28){
      const action:Action28={id:r.id+':'+key,kind,operation:key,enabled:!reason,...(reason&&{reason}),...(confirm&&{confirm:true})}
      r.actions.push(action)
      if(!reason) routes.set(r.id+'\0'+action.id,{run})
    }
    const original=(request:OriginalAction23,id?:string):Reply28=>{
      const quote=existing.previewOriginalAction23(request)
      if(!quote.ok)return fail(quote.reason)
      const result=existing.commitOriginalAction23(quote.ticket,{deliberate:true})
      if(!result.ok)return fail(result.reason)
      return {ok:true,objectId:result.receipt?.target??id}
    }
    const check=(request:OriginalAction23)=>{
      if (request.type==='forge')return 'unsupported-preview'
      const result=request.type==='life'?applyLifetime(s,request.action):
        request.type==='study'?applyStudy26(s,request.action):applyGrowth(s,request.action)
      return result.ok?null:result.reason
    }
    const vaultMutation=(op:VaultOp28, id:string):Reply28=>{
      let reason='write-not-committed'
      const committed=s.chronicleAction(live=>{
        if(live!==host.getState()||live!==s){reason='save-changed';return null}
        const gate=writingBlocked(s)
        if(gate){reason=gate;return null}
        const resolved=applyVault28(live,id,op)
        if(!resolved.ok){reason=resolved.reason;return null}
        if(!validLifetime23({...s,...resolved.patch})){reason='invalid-original-book';return null}
        return resolved.patch
      })
      return committed?{ok:true,objectId:id}:fail(reason)
    }
    let nextCursor:string|undefined,key:string|null=null
    if(q.view==='compare'&&object){
      const keeper=q.eventId?b.items.find(x=>x.id===q.eventId)?.id:b.slots.weapon
      const floor=q.floor??Math.max(1,s.bestTowerWave)
      if(keeper){
        const p:TreasurePick27={sourceId:object.id,keeperId:keeper}
        const ctx=towerInput28(s,floor)
        key=comparisonKey28(s,ctx)
        const bids=readComparison28(s,p,floor)
        // Observations are stage-local and vanish on any relevant change, including the encounter or identity.
        const observationKey=JSON.stringify([s.saveEpoch,b.rev,key,bids])
        const previous=lastTry?.lookup===scope&&lastTry.key===observationKey?lastTry.rows:[]
        const myUndo=undo
        for(const a of bids){
          const r=row('compare:'+a.arm+':'+object.id,'difference',{
            arm:a.arm,keeper,eligible:a.eligible,reason:a.reason,sourceWorn:a.sourceWorn,keeperWorn:a.keeperWorn,
            displaced:a.displaced,lessonOrigin:a.lessonOrigin, cost:a.cost,unit:'spirit-stones',essence:a.essence,
            reserveStones:a.reserveStones,spendPastReserve:a.spendPastReserve,freeTrial:true,retainsSource:true,
            ...previous.find(x=>x.id===a.arm)?.facts},object.id,object.species,floor)
          const reason=busy??a.reason
          add(r,'preview','inspect',null,false,()=>({ok:true,objectId:object.id,floor}))
          if(a.arm==='keep')add(r,'try','same-enemy',reason??(key?null:'floor-locked'),false,()=>{
            const trial=tryComparison28(s,p,ctx)
            if(!trial.ok)return fail(trial.reason)
            lastTry={lookup:scope,key:observationKey,rows:(['keep','equip','borrow'] as const).map(mode=>{
              const observed=trial[mode]
              return {id:mode,kind:'difference',actions:[],facts:facts(observed ?
                {...observed,authority:trial.authority} :
                {observed:false,reason:(mode==='equip'?trial.equipReason:trial.borrowReason)??'unavailable'})}
            })}
            return {ok:true,guide:'unpaid-tower-rehearsal',objectId:object.id,floor}
          })
          const request=a.action
          const arm=a.arm
          add(r,'keep',arm==='keep'?'retain':'confirm',reason,arm!=='keep'&&!!request,()=>{
            if(!request)return {ok:true,objectId:object.id}
            if(arm==='keep')return fail('invalid-choice')
            const reverse=comparisonUndo28(s,p,arm)
            const result=original(request,object.id)
            if(result.ok){
              const after=host.getState()
              undo=reverse?{scope,epoch:after.saveEpoch,rev:after.relicLifetime?.rev??0,command:reverse,paid:a.cost>0||a.essence>0}:undefined
            }
            return result
          })
          if(a.arm==='keep'&&myUndo?.scope===scope&&myUndo.epoch===s.saveEpoch&&myUndo.rev===b.rev){
            r.facts.undoRefund=0
            r.facts.paidLessonRetained=myUndo.paid
            add(r,'undo','reverse',busy??check(myUndo.command),true,()=>{
              const result=original(myUndo.command,object.id)
              if(result.ok)undo=undefined
              return result
            })
          }
        }
        const design=readGrowth28(s,keeper).find(w=>w.id==='shape:split')
        if(design?.command.type==='forge'){
          const command=design.command
          const quote=quoteForge23(s,keeper,command.shape,'view-28',command.sourceIds??[])
          const selfKey=JSON.stringify([observationKey,'self-shape',quote.fingerprint])
          const measurement=lastTry?.lookup===scope&&lastTry.key===selfKey?lastTry.rows[0]?.facts:{}
          const equipReason=bids.find(x=>x.arm==='equip')?.reason
          const r=row('compare:shape:'+object.id,'difference',{
            arm:'shape',keeper,eligible:quote.ok,reason:quote.reason,trialReason:equipReason,
            cost:0,unit:'spirit-stones',herbCost:Object.entries(quote.cost).map(([id,n])=>id+':'+n).join(','),
            tryCharges:false,sameOpeningBudget:true,ownsExactInputs:true, ...measurement},
            object.id,object.species,floor)
          add(r,'try','self-shape',busy??quote.reason??equipReason??(key?null:'floor-locked'),false,()=>{
            const m=tryShapedComparison28(s,p,ctx,command)
            if(!m.ok)return fail(m.reason)
            const old=m.trial.source.before, source=m.trial.source.after, own=m.trial.shape.after
            lastTry={key:selfKey,lookup:scope,rows:[{...r,facts:{authority:m.authority,
              oldWon:old.result.won,sourceWon:source.result.won,shapeWon:own.result.won,
              oldTicks:old.result.ticks,sourceTicks:source.result.ticks,shapeTicks:own.result.ticks,
              oldDamage:old.facts.damage,sourceDamage:source.facts.damage,shapeDamage:own.facts.damage,
              oldTaken:old.facts.damageTaken,sourceTaken:source.facts.damageTaken,shapeTaken:own.facts.damageTaken,
              inputTailNotUsed:m.comparisonHasUnusedInputs}}]}
            return {ok:true,guide:'unpaid-tower-rehearsal',objectId:keeper,floor}
          })
          add(r,'keep','shape',busy??quote.reason,true,()=>original(command,keeper))
        }
      }else row('compare:no-keeper','difference',{reason:'keeper-not-worn'},object.id,object.species,floor)
    }
    if(q.view==='item'&&object){
      const protection=readVault28(s).items.find(x=>x.id===object.id)
      const aspect=aspect27(object), combat=readAspectRule27(object.species,aspect)
      const r=row('item:'+object.id,'item',{species:object.species,aspect,origin:object.source==='unknown'?undefined:object.source,
        trigger:combat?.trigger,requires:combat?.requires,geometry:combat?.geometry,stanceB:combat?.stanceB,
        chargePerRelease:combat?.chargePerRelease,reserveStopsRelease:combat?.reserveStopsRelease,
        transferableByStudy:combat?.transferableByStudy,aspectGrantsThunder:false,phase:object.phase,owner:object.owner,used:object.used,worn:Object.values(b.slots).includes(object.id),bonded:b.contract===object.id,
        name:object.name,locked:!!object.locked,protected:protection?.protected,protectionReason:protection?.reason,stars:object.stars,enhance:object.enhance??0,refine:object.refine,spirit:object.spirit},
        object.id,object.species)
      add(r,'preview','inspect',null,false,()=>({ok:true,objectId:object.id}))
      const ctx=q.floor===undefined?undefined:towerInput28(s,q.floor)
      key=ctx?comparisonKey28(s,ctx):null
      for(const growth of readGrowth28(s,object.id)){
        const g=row('growth:'+object.id+':'+growth.id,'item',{...growth.facts,kind:growth.kind,design:growth.id,
          reason:growth.reason},object.id,object.species,q.floor)
        add(g,'preview','inspect',null,false,()=>({ok:true,objectId:object.id}))
        const command=growth.command
        if(command.type==='forge'&&ctx){
          // A shape rehearsal is separate from a trial of another held item,
          // and cannot charge any materials or claim fixed-setup combat loot.
          const observationKey=JSON.stringify([s.saveEpoch,b.rev,key,growth.facts,growth.reason])
          if(lastTry?.lookup===scope&&lastTry.key===observationKey)Object.assign(g.facts,lastTry.rows[0]?.facts)
          add(g,'try','test-shape',busy??(key?null:'floor-locked'),false,()=>{
            const trial=existing.forecastOriginalForgeTrial23(command.id,command.shape,ctx,command.sourceIds)
            if(!('result' in trial))return fail(trial.reason)
            const m=trial.result
            if(!m.ok)return fail(m.reason)
            lastTry={lookup:scope,key:observationKey,rows:[{...g,facts:{authority:'unpaid-tower-rehearsal',
              beforeWon:m.before.result.won,afterWon:m.after.result.won,beforeTicks:m.before.result.ticks,
              afterTicks:m.after.result.ticks,beforeDamage:m.before.facts.damage,afterDamage:m.after.facts.damage,
              beforeTaken:m.before.facts.damageTaken,afterTaken:m.after.facts.damageTaken}}]}
            return {ok:true,guide:'unpaid-tower-rehearsal',objectId:object.id,floor:ctx.floor}
          })
        }
        add(g,'keep','confirm',busy??(growth.enabled?null:growth.reason??'unavailable'),true,
          ()=>original(command,object.id))
      }
    }
    if(q.view==='vault'&&at>=0){
      const vault=readVault28(s)
      row('vault:space','protect',{capacity:vault.capacity,hardCapacity:vault.hardCapacity,used:vault.used,
        remaining:vault.remaining,awardRemaining:vault.awardRemaining,releasable:vault.releasable,
        protectedCount:vault.protectedCount,reason:vault.exit,sealedId:vault.sealedId,secondSealId:vault.secondSealId,pledgedId:vault.pledgedId,unit:'originals'})
      const available=q.objectId?vault.items.filter(x=>x.id===q.objectId||x.sealed||x.pledged):vault.items
      if(q.objectId&&!available.length)row('vault:missing','protect',{reason:'missing-exact-original'})
      const slice=available.slice(at,at+pageSize)
      if(at+slice.length<available.length)nextCursor=String(at+slice.length)
      for(const item of slice){
        const r=row('vault:'+item.id,'protect',{name:item.name,stars:item.stars,enhance:item.enhancement,species:item.species,origin:item.origin==='unknown'?undefined:item.origin, aspect:item.aspect,
          phase:item.phase,owner:item.owner,holder:item.holder,protected:item.protected,locked:item.locked,used:item.used,
          sealed:item.sealed,pledged:item.pledged,previousDeposit:item.previousDeposit,losesOnRebirth:item.losesOnRebirth,
          custodyMode:item.custodyMode,parcelFloor:item.parcelFloor,returnPhase:item.sealed?item.phase:undefined,
          retireEligible:item.retireEligible,retireArmed:item.retireArmed,mode:item.sealed?'custody':'active'},
          item.id,item.species)
        const op=item.locked?'unprotect':'protect'
        const canToggle=item.locked?item.canUnprotect:item.canProtect
        add(r,op,'toggle',busy??(canToggle?null:item.reason??'unavailable'),true,()=>vaultMutation(op,item.id))
        if(!item.locked&&item.retireEligible&&!item.retireArmed)
          add(r,'unprotect','arm-retirement',busy??(item.canUnprotect?null:item.reason),true,()=>vaultMutation('unprotect',item.id))
        if(item.sealed||item.pledged)add(r,'undo',item.pledged?'cancel-pledge':'return-from-custody',
          busy??(item.canUndo?null:'return-needs-space-or-swap'),true,()=>vaultMutation('undo',item.id))
        else add(r,'keep','seal-or-swap',busy??(item.canKeep?null:'cannot-seal-original'),true,()=>vaultMutation('keep',item.id))
        const loss=row('release:'+item.id,'release',{name:item.name,stars:item.stars,enhance:item.enhancement,species:item.species,origin:item.origin==='unknown'?undefined:item.origin,reason:item.reason,
          barriers:item.barriers.join(','),replacement:item.replacement,after:item.returns,unit:'relic-essence',irreversible:true,
          losesOriginal:item.id,releaseMode:item.releaseMode},item.id,item.species)
        add(loss,'release','release',busy??(item.barriers.length?item.reason??'protected-original':null),true,
          ()=>vaultMutation('release',item.id))
      }
    }
    if(object&&q.view==='thunder'){
      const t=readThunder28(s,object.id)
      if(t){
        row('thunder:'+object.id,'thunder',{issued:t.issued,used:t.used,remaining:t.remaining,
          deferred:t.deferred,declined:t.declined,installed:t.installed,effective:t.effective,encounters:t.encounters,
          open:t.open,legacyExcess:t.legacyExcess,installsOnTaking:false,origin:t.origin,owner:t.owner},object.id,object.species)
        const carrier=Object.hasOwn(CARRIERS,object.species)?CARRIERS[object.species as Species]:null
        const prior=object.installed
        const fitting=(label:string,ids:string[],rite?:string)=>{
          if(!carrier)return
          const payload=ids.length?'thunder':'native'
          const shape:Shape=prior?{...prior.shape,payload}:
            {payload,trigger:carrier.triggers[0],aim:'origin',branches:0,hold:0,tether:false}
          const quote=quoteForge23(s,object.id,shape,'view-28',ids)
          const r=row('thunder-fit:'+object.id+':'+label,'thunder',{mode:label,rite,ordinal:rite?t.rows.findIndex(r=>r.rite===rite)+1:undefined,
            before:prior?.sources.length??0,after:ids.length,unit:'thunder-sources',sourceIds:ids.join(','),
            trigger:shape.trigger,cost:0,herbCost:Object.entries(quote.cost).map(([id,n])=>id+':'+n).join(','),
            reason:quote.reason,finalDecline:false},object.id,object.species)
          add(r,'keep','fit',busy??quote.reason,true,()=>original({type:'forge',id:object.id,shape,sourceIds:ids},object.id))
        }
        const current=prior?.sources??[],all=t.rows.filter(r=>r.choice==='taken').map(r=>r.rite)
        if(all.length)fitting('fit-all-taken',all)
        if(current.length)fitting('refit-without-thunder',[])

        for(const right of t.rows.filter(x=>!q.eventId||x.rite===q.eventId)){
          const r=row('thunder:'+object.id+':'+right.rite,'thunder',{
            ordinal:t.rows.indexOf(right)+1,rite:right.rite,kind:right.kind,target:right.target,life:right.life,epoch:right.epoch,
            choice:right.choice,installed:right.installed,effective:right.effective,undoable:right.undoable,owner:right.owner,
            cost:t.cost,essence:t.essence,unit:'spirit-stones',finalDecline:true},object.id,object.species)
          for(const op of ['refine','defer','decline','undo'] as const){
            const command=thunderCommand28(s,object.id,right.rite,op)
            add(r,op,op,busy??(command?check(command):'no-right'),true,()=>command?original(command,object.id):fail('no-right'))
          }
          if(right.choice==='taken') {
            const already=current.includes(right.rite)
            fitting(already?'unfit:'+right.rite:'fit:'+right.rite,already?
              current.filter(id=>id!==right.rite):[...current,right.rite],right.rite)
          }
        }
      }
    }
    if(object&&q.view==='legacy'){
      const j=readLegacy28(s,object.id)
      if(j){
        row('legacy:'+object.id,'memory',{species:object.species,origin:j.origin,owner:j.owner,phase:j.phase,
          worn:j.worn,knownOrigin:j.knownOrigin,unknown:j.unknown.join(',')},
          object.id,object.species)
        const eventIds=new Map<string,number>()
        for(const event of j.events){
          const id=JSON.stringify([event.kind,event.life,event.epoch,event.evidence])
          const serial=eventIds.get(id)??0
          eventIds.set(id,serial+1)
          row('legacy:'+object.id+':'+id+':'+serial,'memory',event,object.id,object.species)
        }
      }
    }
    if(q.objectId&&!object&&q.view!=='vault'){
      const kind=q.view==='compare'?'difference':q.view==='legacy'?'memory':q.view==='thunder'?'thunder':'item'
      row('unavailable-original',kind,{reason:stored?'in-custody':'missing-exact-original',
        species:stored?.species,origin:stored?.source==='unknown'?undefined:stored?.source,protected:stored?true:undefined},
        stored?.id,stored?.species)
    }
    // Passive warmth and income can tick while a person reads. Bind the cost, fund
    // warning, applicable conditions and exact action, not an irrelevant rising balance.
    // True combat openings and current observations still compare exactly.
    const terms=q.view==='item'?rows.map(r=>{
      const terms={...r.facts}
      terms.reserveFundEroded=Number(terms.shortfallAfter??0)>Number(terms.shortfallBefore??0)
      for(const live of ['balanceAfter','stock','spirit','shortfallBefore','shortfallAfter'])delete terms[live]
      return {...r,facts:terms}
    }):rows
    // Optimistic intent, not a signature: rederive native preflight information.
    const revision=JSON.stringify([28,revisionTime(),scope,s.saveEpoch,s.reincarnationCount,s.ascensionCount,b.rev,s.realmIndex,busy,key,terms])
    return {view:{revision,rows,...(nextCursor&&{nextCursor})},routes}
  }
  return {
    read(q:Query28):Page28{return page(q,host.getState()).view},
    async act(request:Request28):Promise<Reply28>{
      if(!request||!validQuery(request.q)||typeof request.revision!=='string'||typeof request.rowId!=='string'||typeof request.actionId!=='string')
        return fail('invalid-request')
      const projected=page(request.q,host.getState())
      if(request.revision!==projected.view.revision)return fail('stale-revision')
      const r=projected.view.rows.find(x=>x.id===request.rowId)
      const available=r?.actions.find(a=>a.id===request.actionId)
      if(!available)return fail('unknown-action')
      if(!available.enabled)return fail(available.reason??'unavailable')
      if(available.confirm&&request.confirmed!==true)return fail('not-confirmed')
      try{return projected.routes.get(request.rowId+'\0'+request.actionId)?.run()??fail('unknown-action')}
      catch{return fail('action-failed')}
    },
  }
}
