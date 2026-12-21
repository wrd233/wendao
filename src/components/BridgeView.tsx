import {useEffect,useRef,useState} from 'react';
import {available,open28,views,problem,needsConsent,request,type Action,type Bridge,type Lane,type Page,type Query,type Row} from './bridge28';
import {RELIC_MAP} from '../data/relicsAndTechniques';
import {SYSTEM_LABELS} from '../data/systems';
import {actionTitle,price,readableRows,rowTitle} from './bridgeTerms28';
import {useWorldStore} from '../store/worldStore';
import {useSceneUi} from './layout/SceneUi';
import type {SystemId} from '../types/game';

// Only round combat observations for display. Receipts keep the exact quoted amounts.
function combatNumber(value:Row['facts'][string]){
  return typeof value==='number'?String(Math.round(value*10)/10):'—';
}
const titles={next:'下一步',hunt:'寻宝',after:'此战所得',coach:'请教',item:'温养与改铸',compare:'试招',vault:'保管',thunder:'炼雷',legacy:'前尘'};
export function BridgeView({q,onSelect}:{q:Query;onSelect?:(id:string)=>void}){
  const lane:Lane=views.A.some(v=>v===q.view)?'A':'B';
  return available(lane)?<Shelf key={JSON.stringify(q)} lane={lane} initial={q} onSelect={onSelect}/>:null;
}
function Shelf({lane,initial,onSelect}:{lane:Lane;initial:Query;onSelect?:(id:string)=>void}){
  const [open,toggle]=useState(false);
  const [q,seek]=useState(initial);
  const [api,load]=useState<Bridge>();
  const [page,set]=useState<Page>();
  const [choice,ask]=useState<Action>();
  const [message,say]=useState('');
  const [busy,wait]=useState(false);
  const trigger=useRef<HTMLButtonElement|null>(null);
  function cancel(){
    ask(undefined);
    if(api&&!lock.current){
      try{set(api.read(q))}catch{set(undefined);say(problem())}
    }
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  const outcome=useRef<HTMLParagraphElement>(null);
  const pendingRow=useRef<HTMLDivElement>(null);
  const status=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{
    // Keep the quote and the two choices together, above the phone dock.
    const target=choice?pendingRow.current:message?(outcome.current??status.current):null;
    target?.scrollIntoView({block:'center',behavior:'instant'});
  },[choice,message]);
  const lock=useRef(false);
  const mounted=useRef(false);
  const {memory,navigateTo,followGuide}=useSceneUi();
  const epoch=useWorldStore(s=>s.saveEpoch);
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false};
  },[]);
  useEffect(()=>{
    if(!open){ask(undefined);say('');set(undefined);return}
    let live=true;
    ask(undefined);set(undefined);say('');
    open28(lane).then(b=>{if(!live)return;if(!b)throw Error();load(b);set(b.read(q))}).catch(()=>{if(live)say(problem())});
    return ()=>{live=false};
  },[lane,q,epoch,open]);
  async function act(row:Row,a:Action){
    if(!a.enabled||!actionTitle(row,a)||lock.current||!page||!api)return;
    if(needsConsent(a,row)&&choice!==a){say('');ask(a);return}
    lock.current=true;wait(true);
    try {
      const result=await api.act(request(q,page,row,a,choice===a));
      if(!mounted.current||epoch!==useWorldStore.getState().saveEpoch)return;
      if(!result.ok){say(problem(result.reason));return}
      say(a.kind==='try'?'试演完毕，未扣材料。':a.operation==='retain'?'已保留原装。':a.operation?'已办妥 · '+actionTitle(row,a):'');
      const target=result.target as SystemId;
      if(a.kind!=='try' && result.objectId && result.objectId!==q.objectId && !target)onSelect?.(result.objectId);
      if(target&&Object.hasOwn(SYSTEM_LABELS,target)&&useWorldStore.getState().unlockedSystems.includes(target)){
        if(target==='combat' && Number.isSafeInteger(result.floor))memory.current.set('tower-foe',result.floor);
        if(result.objectId && target==='gear')memory.current.set('exact-original',result.objectId);
        if(result.guide)followGuide({system:target,anchor:result.guide,hint:titles[q.view]});
        else navigateTo(target);
      }
    }catch{say(problem())}
    finally{
      ask(undefined);wait(false);lock.current=false;
      if(mounted.current&&useWorldStore.getState().saveEpoch===epoch){
        try{set(api.read(q))}catch{set(undefined);say(problem())}
      }
    }
  }
  const rows=readableRows(page?.rows??[]);
  const reversible=rows.find(r=>r.actions.some(a=>a.operation==='reverse'&&a.enabled));
  const worn=rows.find(r=>r.kind==='item'&&!r.facts.design)?.facts.worn;
  const pieces=useWorldStore(s=>s.relicLifetime?.items);
  function describe(id:string){
    const piece=pieces?.find(x=>x.id===id);
    const title=piece?.name||(piece?.species==='relic_wooden_sword'?'青竹剑':RELIC_MAP[piece?.species??'']?.name);
    const mark=id.match(/^r(\d+)$/)?.[1];
    return [title,mark?'第 '+mark+' 印':id.startsWith('old:')?'旧藏':''].filter(Boolean).join(' · ');
  }
  function render(row:Row){
    const subject=row.facts.arm==='shape'?String(row.facts.keeper):row.objectId;
    const piece=pieces?.find(x=>x.id===subject);
    const identity=subject?.match(/^r(\d+)$/)?.[1];
    const suffix=identity?'第 '+identity+' 印':subject?.startsWith('old:')?'旧藏':'';
    const f=row.facts;
    const name=piece?.name||f.name||RELIC_MAP[piece?.species??row.itemId??'']?.name||'';
    const prior=rows.find(x=>x.kind==='protect'&&x.objectId===f.previousDeposit);
    const swap=prior?.objectId&&f.custodyMode==='return-named-and-swap'&&prior.objectId!==subject
      ? [prior.facts.name||RELIC_MAP[prior.itemId??'']?.name,describe(prior.objectId)].filter(Boolean).join(' · '):'';
    const reverse=row===reversible;
    if(reversible&&!reverse&&row.kind==='difference'&&!row.actions.some(a=>a.enabled&&actionTitle(row,a)))return null;
    const armed=!!choice&&row.actions.includes(choice);
    return <div key={row.id} data-row28={row.kind} data-armed={armed} ref={armed?pendingRow:undefined}>
      {reverse&&!armed&&message&&<p ref={status} role="status">{message}</p>}
      {!armed&&!reverse&&<strong>{rowTitle(row)}</strong>}
      {!armed&&!reverse&&suffix&&<small>{row.kind==='difference'||row.kind==='source'?name+'　':''}{suffix}</small>}
      {typeof f.shapeDamage==='number'&&<p ref={outcome}>试演 · 伤敌 / 受创
        <span className="trial-lines">
          {(['old','source','shape'] as const).map((arm,i)=><span key={arm}>
            <small>{['原装','换装','分锋'][i]} · {f[arm+'Won']?'胜':'败'}</small>
            <b>{combatNumber(f[arm+'Damage'])}</b> / <em>{combatNumber(f[arm+'Taken'])}</em>
          </span>)}
        </span></p>}
      {typeof f.damageTaken==='number'&&<p ref={f.arm==='keep'?outcome:undefined}>试演 · 伤敌 {combatNumber(f.damage)}　受创 {combatNumber(f.damageTaken)}</p>}
      {typeof f.afterDamage==='number'&&<p ref={outcome}>试演 · {f.beforeWon?'胜':'败'} → {f.afterWon?'胜':'败'}<br/>伤敌 {combatNumber(f.beforeDamage)} → {combatNumber(f.afterDamage)}　受创 {combatNumber(f.beforeTaken)} → {combatNumber(f.afterTaken)}</p>}
      {row.actions.map(a=>{
        const label=actionTitle(row,a);
        if(!label)return null;
        if(reverse&&a.operation!=='reverse'&&!a.enabled)return null;
        if(row.kind==='thunder'&&!a.enabled&&['closed-choice','sealed-or-installed','unchanged','no-right'].includes(a.reason??''))return null;
        if(a.operation==='test-shape'&&!worn)return <small key={a.id}>佩上这件原器再试演。</small>;
        const terms=price(row,a);
        const pending=choice===a;
        return <div key={a.id}>
          {terms&&!pending&&<small className="payment">{terms}</small>}
          {pending&&<>
            <p>{a.operation==='reverse'?'换回 '+describe(String(f.keeper)):name+' '+suffix+' · '+rowTitle(row)}</p>
            {f.arm==='borrow'&&<p>由{describe(String(f.keeper))}借招。换回后仍会此招。</p>}
            {f.arm==='equip'&&f.displaced&&<p>卸下 {String(f.displaced).split(',').map(describe).join('、')}</p>}
            {a.operation==='seal-or-swap'&&swap&&<p>同时取回 {swap}</p>}
            {typeof (f.reserve??f.reserveStones)==='number'&&<small>破境需留 {f.reserve??f.reserveStones} 灵石</small>}
            <button autoFocus disabled={busy} onClick={cancel}>取消</button>
          </>}
          <button disabled={busy||!a.enabled||!!choice&&!pending} data-act28={a.kind} data-operation={a.operation} onClick={e=>{trigger.current=e.currentTarget;void act(row,a)}}>
            {pending?'确认':''}{label}{pending&&terms?' · '+terms:''}
          </button>
          {!a.enabled && <small>{problem(a.reason)}</small>}
        </div>
      })}
    </div>
  }
  const compact=q.view==='hunt'&&rows.length>1;
  const grow=q.view==='item';
  const instructions:Partial<Record<Query['view'],string>>={
    vault:'先核对器印。锁定可防误舍，封存后暂时不能用。退藏可能不返器魄。',
    thunder:'炼下的雷还需装入。暂缓可再选，放弃会永远失去这一次机会。',
    hunt:'先看层数再出发。首胜只领一次，追寻前看清要用的巡守时长。',
    compare:'试演不换装、无掉落。借招或换装需另点确认。',
    item:'先看器印，再选手艺。试演不耗材料，动炉后用料不退。',
  };
  return <details name={lane==='B'?'relic-workshop':undefined} data-bridge28={lane} onToggle={e=>{if(e.target===e.currentTarget)toggle(e.currentTarget.open);else if(!(e.target as HTMLDetailsElement).open)ask(undefined)}}
    onKeyDown={e=>{if(choice&&e.key==='Escape'){e.stopPropagation();e.preventDefault();cancel()}}}>
    <summary>{titles[q.view]}</summary>
    {open&&instructions[q.view]&&<details><summary>如何{titles[q.view]}？</summary>{instructions[q.view]}</details>}
    {open&&q.floor&&q.view==='compare'&&<small>第 {q.floor} 层 · 原装 {describe(q.eventId??'')}</small>}
    {open&&grow&&<>
      {rows.filter(r=>r.facts.kind==='care').map(render)}
      {!rows.some(r=>r.facts.design)&&rows.map(render)}
      {(['save','shape','seek'] as const).map(k=>{
        const group=rows.filter(r=>r.facts.kind===k);
        return group.length?<details key={k}><summary>{{save:'升星与精炼',shape:'试演与塑形',seek:'另铸新器'}[k]}</summary>{k==='shape'&&q.floor&&<small>试演 · 第 {q.floor} 层</small>}{group.map(render)}</details>:null
      })}
    </>}
    {open&&!grow && (compact?<>{render(rows[0])}<details><summary>其他来路（{rows.length-1}）</summary>{rows.slice(1).map(render)}</details></>:rows.map(render))}
    {open && page&&!rows.length&&!message&&<small>暂无记录</small>}
    {open&&!reversible&&message&&<p ref={status} role="status">{message}</p>}
    {open && <button disabled={busy} onClick={()=>seek({...initial})}>重新查看</button>}
    {open && page?.nextCursor && <button disabled={busy} onClick={()=>seek({...initial,cursor:page.nextCursor})}>下一页</button>}
  </details>;
}
