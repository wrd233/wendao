import {beforeEach,describe,expect,it} from 'vitest';
import { REALMS } from '../../data/realms';
import { makeBazaarSlot, rerollBazaar, toggleLockBazaarSlot } from '../bazaarEngine';
import { createInitialState, serializeSave, parseSave } from '../saveEngine';
import { BAZAAR_PRODUCT_MAP } from '../../data/bazaar';
import { createMaterialSupply24 } from '../../store/firstJourney/materialSupply';
import { useWorldStore } from '../../store/worldStore';
import { readMaterialStock24, reconcileMaterialTrace24 } from './materialFlow';
import { readMaterialPursuit24 } from './materialPursuit';
const t=1790000000000;
const smith={kind:'smith',species:'relic_wooden_sword',method:'directed',target:'twin',keep:'all'} as const;
const get=useWorldStore.getState;
const initial=()=>createInitialState(t,()=>.5);
beforeEach(()=>{useWorldStore.setState({...initial(),saveEpoch:1,saveStatus:'ready'});});
describe('V24 economic boundaries',()=>{
  it('real first enhancement does not require a duplicate, or a tower payout',()=>{
    const s=initial(),original=Object.keys(readMaterialStock24(s)).find(k=>k.startsWith('original:'))!.slice(9);
    expect(readMaterialPursuit24(s,{kind:'enhance',objectId:original})).toMatchObject({ok:true,bill:{stones:12,essence:0}});
    expect(readMaterialPursuit24(s,{kind:'enhance',objectId:original},{stones:70})).toMatchObject({next:{type:'reserve-stones',missing:7}});
    expect(readMaterialPursuit24(s,smith).reason).toBe('realm');
    expect(readMaterialPursuit24(s,{...smith,species:'relic_water_mirror',target:'near'}).reason).toBe('unknown-pattern');
  });
  it('a seed is not a herb, a kept plant cannot be converted, and bound cash is not a general wallet',()=>{
    const s=initial();Object.assign(s,{realmIndex:2,unlockedSystems:REALMS[2].unlocksSystems,spiritStones:80,herbs:{}});
    const c=s.caveGrid[0][0];c.buildingId='herb_plot';c.farm={herbId:'green_spirit_grass',keptSec:1,progressSec:300,plantedAt:t};
    expect(readMaterialPursuit24(s,smith).next.type).toBe('reserve-stones');
    s.sectLegacySupplies.stones=1000;
    expect(readMaterialPursuit24(s,smith).next).toMatchObject({type:'build-plot',cash:0,seedStones:0});
    expect(readMaterialPursuit24({...s,spiritStones:0},smith).next).toMatchObject({type:'reserve-stones',missing:80});
    delete c.farm.keptSec;s.caveCare={autoGather:false,decor:[],gentleSealUsed:false};
    expect(readMaterialPursuit24(s,smith).next).toMatchObject({type:'gather',at:{row:0,col:0},workSecondsLeft:0});
    expect(readMaterialPursuit24(s,smith,{stones:-1}).reason).toBe('invalid-reserve');
  });
  it('periodic totals separate opening, gifts, paid conversions and unknown mixed revenue; close old lots once',()=>{
    const a={'herb:A':4},b={'herb:A':5};
    const run={id:'settled',atMs:t+4000,before:a,after:b,lines:[{key:'herb:A',cause:'production' as const,amount:3,evidence:'harvest'},
      {key:'herb:A',cause:'spend' as const,amount:2,evidence:'paid-kiln'}]};
    const closed=reconcileMaterialTrace24(a,t,[run,{id:'gift',atMs:t+5000,before:b,after:{'herb:A':7},lines:[{key:'herb:A',cause:'gift',amount:2,evidence:'host-issued'}]}]);
    expect(closed[0]).toMatchObject({opening:4,production:3,spend:2,gift:2,ending:7,firstToUseMs:4000,useShare:2/9});
    expect(reconcileMaterialTrace24(a,t,[{...run,lines:[]}])[0]).toMatchObject({production:0,unknownNet:1,unknownSteps:1,useShare:null});
    expect(()=>reconcileMaterialTrace24(a,t,[run,run])).toThrow('material.duplicate:settled');
    expect(()=>reconcileMaterialTrace24(a,t,[{...run,lines:run.lines.slice(0,1)}])).toThrow('material.conservation:settled:herb:A');
    expect(()=>reconcileMaterialTrace24(a,t,[{...run,before:{}}])).toThrow('material.chain:settled:herb:A');
  });
  it('an unknown earlier gain cannot become a negative acquisition-to-use interval',()=>{
    const [r]=reconcileMaterialTrace24({},0,[
      {id:'unobserved',atMs:1000,before:{},after:{herb:1},lines:[]},
      {id:'use',atMs:2000,before:{herb:1},after:{herb:0},lines:[{key:'herb',cause:'spend',amount:1,evidence:'receipt'}]},
      {id:'harvest',atMs:3000,before:{herb:0},after:{herb:1},lines:[{key:'herb',cause:'production',amount:1,evidence:'harvest'}]},
    ]);
    expect(r).toMatchObject({firstReceivedMs:null,firstSeenHeldByMs:1000,firstClassifiedCreditMs:3000,
      firstUseMs:2000,firstToUseMs:null,unknownSteps:1,useShare:null});
  });
  it('actual memoir allowance is a substitutive choice, not lotus plus material; stale/foreign/changed epoch denied',()=>{
    const s=get();useWorldStore.setState({unlockedSystems:REALMS[5].unlocksSystems,realmIndex:5,spiritStones:1000,herbs:{green_spirit_grass:1},clones:{...s.clones,memoirs:8}});
    const api=createMaterialSupply24(get,()=>false),q=api.offer(smith),also=api.offer(smith);expect(q.ok&&also.ok).toBe(true);if(!q.ok||!also.ok)throw Error('test setup');
    expect(q).toMatchObject({count:1,memoirs:4,forgo:{count:2}});expect(api.confirm({},true).ok).toBe(false);
    expect(api.confirm(q.ticket,false).ok).toBe(false);
    expect(api.confirm(q.ticket,true).ok).toBe(true);expect(get().herbs).toEqual({green_spirit_grass:2});expect(get().clones.memoirs).toBe(4);
    expect(api.confirm(q.ticket,true)).toMatchObject({reason:'stale-or-foreign'});expect(api.confirm(also.ticket,true).ok).toBe(false);
    const saved=parseSave(serializeSave(get(),t),t)!;expect(saved.herbs.green_spirit_grass).toBe(2);expect(saved.clones.memoirExchanges).toBe(1);
    useWorldStore.setState({herbs:{},clones:{...get().clones,memoirs:40}});const old=api.offer(smith);if(!old.ok)throw Error(old.reason);
    useWorldStore.setState({saveEpoch:7});expect(api.confirm(old.ticket,true)).toMatchObject({reason:'save-changed'});
  });
  it('return receipts, celebrations, unfinished battle and a changing allowance cannot be spent through',()=>{
    const s=get();useWorldStore.setState({unlockedSystems:REALMS[5].unlocksSystems,realmIndex:5,spiritStones:160,discoveredCodex:[...s.discoveredCodex,'codex_herb_green'],herbs:{},clones:{...s.clones,memoirs:10}});
    let busy=false;const api=createMaterialSupply24(get,()=>busy),q=api.offer(smith);if(!q.ok)throw Error(q.reason);
    useWorldStore.setState({realmCelebration:{before:4,after:5}});expect(api.confirm(q.ticket,true)).toMatchObject({reason:'unread-result'});
    useWorldStore.setState({realmCelebration:null,tribulationResult:{targetRealmIndex:6,success:true,foundationGain:10}});
    expect(api.offer(smith)).toMatchObject({reason:'unread-result'});
    useWorldStore.setState({tribulationResult:null});busy=true;expect(api.confirm(q.ticket,true)).toMatchObject({reason:'battle-active'});
    busy=false;useWorldStore.setState({clones:{...get().clones,memoirs:7}});
    expect(api.confirm(q.ticket,true)).toMatchObject({reason:'requote'});expect(get().clones.memoirs).toBe(7);expect(get().herbs).toEqual({});
    useWorldStore.setState({spiritStones:79});expect(api.offer(smith)).toMatchObject({reason:'forge-wallet-short'});
    useWorldStore.setState({spiritStones:160,herbs:{green_spirit_grass:2}});expect(api.offer(smith)).toMatchObject({reason:'already-stocked'});
  });
  it('a fully locked board with a pending clue is not a purchasable refresh; failed reservations consume no draw',()=>{
    let s=initial();Object.assign(s,{realmIndex:8,unlockedSystems:REALMS[8].unlocksSystems,unlockedTalents:['fortune_lock','fortune_broker'],spiritStones:100_000});
    s.bazaar={...s.bazaar,freeRerolls:0,oddity:{slot:makeBazaarSlot(BAZAAR_PRODUCT_MAP['reforge-stone:superb']),expiresAt:Number.MAX_SAFE_INTEGER,clueSource:'combat'}};
    for(let i=0;i<5;i++){const p=toggleLockBazaarSlot(s,i,t);expect(p).not.toBeNull();s={...s,...p};}
    let calls=0;const rng=()=>{calls++;return .5;};const bytes=serializeSave(s,t);
    expect(rerollBazaar(s,'stones',rng,t)).toBeNull();expect(calls).toBe(0);expect(serializeSave(s,t)).toBe(bytes);
    const unlocked={...s,...toggleLockBazaarSlot(s,1,t)};
    expect(rerollBazaar(unlocked,'stones',rng,t,'old_vault_key')).toBeNull();expect(calls).toBe(0);
    expect(rerollBazaar(unlocked,'stones',rng,t)).not.toBeNull();expect(calls).toBeGreaterThan(0);
  });
});
