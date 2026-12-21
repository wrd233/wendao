import {useEffect,useRef,useState} from 'react';
import {available,open28,labels,views,facts,problem,needsConsent,request,type Action,type Bridge,type Lane,type Page,type Query,type Row} from './bridge28';
import {SYSTEM_LABELS} from '../data/systems';
import {RELIC_MAP} from '../data/relicsAndTechniques';
import {useWorldStore} from '../store/worldStore';
import {useSceneUi} from './layout/SceneUi';
import type {SystemId} from '../types/game';

const titles={next:'下一步',hunt:'寻宝',after:'此战所得',coach:'请教',item:'观器',compare:'试招',vault:'保管',thunder:'炼雷',legacy:'前尘'};
const kinds:Record<string,string>={next:'去处',source:'来路',reward:'所得',coach:'提点',item:'器身',difference:'得失',protect:'保护',release:'处置',thunder:'雷痕',memory:'往事'};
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
  const lock=useRef(false);
  const mounted=useRef(false);
  const {memory,navigateTo,followGuide}=useSceneUi();
  const epoch=useWorldStore(s=>s.saveEpoch);
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false};
  },[]);
  useEffect(()=>{
    if(!open)return;
    let live=true;
    ask(undefined);set(undefined);say('');
    open28(lane).then(b=>{if(live && b){load(b);set(b.read(q))}}).catch(()=>{if(live)say(problem())});
    return ()=>{live=false};
  },[lane,q,epoch,open]);
  async function act(row:Row,a:Action){
    if(lock.current||!page||!api)return;
    if(needsConsent(a,row)&&choice!==a){ask(a);return}
    lock.current=true;wait(true);
    try {
      const result=await api.act(request(q,page,row,a,choice===a));
      if(!mounted.current||epoch!==useWorldStore.getState().saveEpoch)return;
      if(!result.ok){say(problem(result.reason));return}
      say('');
      const target=result.target as SystemId;
      if(result.objectId && !target)onSelect?.(result.objectId);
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
  return <details data-bridge28={lane} onToggle={e=>toggle(e.currentTarget.open)}>
    <summary>{titles[q.view]}</summary>
    {open && page?.rows.map(row=><div key={row.id} data-row28={row.kind}>
      <strong>{kinds[row.kind]??'详情'} {row.itemId&&RELIC_MAP[row.itemId]?.name} {row.objectId}</strong>
      {row.floor && <span>第 {row.floor} 层</span>}
      {Object.entries(row.facts).filter(([k])=>Object.hasOwn(facts,k)).map(([k,v])=><p key={k}>{facts[k]}　{typeof v==='boolean'?v?'是':'否':k==='reason'?problem(String(v)):RELIC_MAP[String(v)]?.name??v}</p>)}
      {row.actions.filter(a=>Object.hasOwn(labels,a.kind)).map(a=><div key={a.id}>
        <button disabled={busy||!a.enabled} data-act28={a.kind} onClick={()=>act(row,a)}>{choice===a?'确认':''}{labels[a.kind]}</button>
        {choice===a && <button disabled={busy} onClick={()=>ask(undefined)}>取消</button>}
        {!a.enabled && <small>{problem(a.reason)}</small>}
      </div>)}
    </div>)}
    {message&&<p role="status">{message}</p>}
    {open && <button disabled={busy} onClick={()=>seek({...initial})}>重新查看</button>}
    {page?.nextCursor && <button disabled={busy} onClick={()=>seek({...initial,cursor:page.nextCursor})}>下一页</button>}
  </details>;
}
