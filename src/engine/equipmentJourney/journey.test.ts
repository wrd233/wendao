import { afterEach, describe, expect, it, vi } from 'vitest';
import { TECHNIQUE_COMBOS } from '../../data/gearDepth';
import { GEAR_SETS } from '../../data/gearSets';
import { RELICS } from '../../data/relicsAndTechniques';
import { useGameStore as store } from '../../store/useGameStore';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { collectRelics } from '../equipmentCollection';
import { gearSlots, equipRelicSlot } from '../gearSetEngine';
import { queueCuratedPick } from '../curatedPickEngine';
import { grantTreasure } from '../gachaEngine';
import { compareEquipmentJourney, observeEquipment, checkReopenedEquipment, openEquipmentTrial } from './index';
import { readEquipmentInventory } from './inventory';
import { projectEquipmentBudget } from './budget';
import { seededRandom } from '../../utils/random';
import { calculateOfflineProgress } from '../offlineEngine';

const original=store.getState(), time=1798471800000;
const wood='relic_wooden_sword',blade='relic_iron_cleaver',silk='relic_silk_sword';
const context={floor:1,plan:{form:'sword',stance:'A',auto:true}} as const;
const seed=(realmIndex=4)=>{
  const s=createInitialState(time,seededRandom(7));
  const next={...s,...collectRelics(s,[blade,silk]),realmIndex,spiritStones:8000,spirit:1500,relicEssence:80,
    daoTiers:{gear_soul:4},relicSpiritExp:{[wood]:100,[silk]:225}};
  return next;
};
const init=()=>{let disk:string|null=null;
  store.setState({...seed(),saveEpoch:108,saveStatus:'ready',saveNow:()=>{disk=serializeSave(store.getState(),time);}});
  return ()=>disk && parseSave(disk,time);
};
afterEach(()=>{store.setState(original,true);vi.restoreAllMocks();});
describe('live equipment intent',()=>{
  it('ties comparisons to receipt and witnessed use instead of cataloguing; projections never write',()=>{
    const s=seed(),orig=structuredClone(s),r=compareEquipmentJourney(s,{newRelicIds:[silk,silk,blade]},context,{[silk]:{tried:true}});
    expect(r.rows).toHaveLength(2);expect(r.rows[0]).toMatchObject({reason:'already-tried',proof:{original:wood},canConfirmNow:false});
    expect(r.rows[1].evidence.tried).toBe(null);expect(r.rows[1].proof?.chosen).toEqual(context.plan);
    expect(r.recommendedWinner).toBe(null);expect(r.rows[1].rematch?.won).toBe(null);
    expect(compareEquipmentJourney(s,{newRelicIds:[]},context).suggestedTry).toBe(null);
    expect(s).toEqual(orig);
  });
  it('real store writes only on deliberate click, separately verifies persistence and restores old weapon',()=>{
    const disk=init();
    const keep=openEquipmentTrial(store,silk,context);
    expect(keep.decide('automatic').status).toBe('requires-player');
    expect(keep.decide('keep').status).toBe('keep');expect(keep.decide('confirm').status).toBe('closed');
    const t=openEquipmentTrial(store,blade,context);
    expect(t.original?.slot).toBeNull();expect(store.getState().equippedBySlot.weapon).toBe(wood);
    store.setState({lastSavedAt:9,spiritStones:899}); // unrelated wallet/clock not an ownership discontinuity
    expect(t.decide('confirm')).toMatchObject({status:'equipped',persisted:null});
    const actual=disk();expect(actual && checkReopenedEquipment(actual,blade,'weapon').status).toBe('verified-worn');
    expect(checkReopenedEquipment(null,blade,'weapon').status).toBe('unverified');
    expect(openEquipmentTrial(store,wood,context).decide('confirm').status).toBe('equipped');
    expect(observeEquipment(store.getState(),blade)).toMatchObject({owned:true,slot:null,instanceId:null});
  });
  it.each(['gift-return','duplicate-capped','epoch','slot-revert','form-revert','phantom-restored','disconnect','source','failed-save'] as const)
  ('fails closed on %s even when the final snapshot superficially matches the issued plan',change=>{
    init();
    if(change==='duplicate-capped')store.setState({relicStars:{[silk]:5},relicRefineLevels:{[silk]:10}});
    if(change==='phantom-restored')store.setState({phantomRelicIds:[silk]});
    const s=store.getState(),t=openEquipmentTrial(store,silk,context);
    switch(change){
      case 'gift-return':store.setState({sectTeaching:{2:{relicId:silk}}});store.setState({sectTeaching:s.sectTeaching});break;
      case 'duplicate-capped':store.setState(grantTreasure(s,{kind:'relic',itemId:silk,rarity:'rare'}).nextState);break;
      case 'epoch':store.setState({saveEpoch:s.saveEpoch+1});break;
      case 'slot-revert':store.setState(equipRelicSlot(s,'weapon',blade)!);store.setState({equippedBySlot:s.equippedBySlot,equippedRelics:s.equippedRelics});break;
      case 'form-revert':store.setState({towerInk:{...s.towerInk,form:'gu'}});store.setState({towerInk:s.towerInk});break;
      case 'phantom-restored':store.setState({phantomRelicIds:[]});break;
      case 'disconnect':t.invalidate('disconnected');break;
      case 'source':t.invalidate('receipt-changed');break;
      case 'failed-save':store.setState({saveStatus:'unavailable'});break;
    }
    expect(t.decide('confirm').status).toBe('stale');expect(store.getState().equippedBySlot.weapon).toBe(wood);
    expect(t.decide('confirm').status).toBe('closed');
  });
  it('never reports an unsaved mutation as durable; refuses a stale try after disposal',()=>{
    init();
    const t=openEquipmentTrial(store,silk,context);
    store.setState({saveNow:()=>store.setState({saveStatus:'unavailable'})});
    expect(t.decide('confirm')).toMatchObject({status:'save-unconfirmed',persisted:null});
    expect(checkReopenedEquipment(null,silk,'weapon').status).toBe('unverified');
    const next=openEquipmentTrial(store,silk,context);next.dispose();expect(next.decide('confirm').status).toBe('closed');
  });
});
describe('roster and gates derived from real mechanics',()=>{
  it.each([0,2,4,5,6])('all 49 relics × 5 real slots, all 18 books at realm %i',realm=>{
    const base=seed(realm),s={...base,...collectRelics(base,RELICS.map(x=>x.id))};
    const r=readEquipmentInventory(s,context);
    expect(r.roster).toHaveLength(49);expect(r.techniques).toHaveLength(18);expect(r.sets).toHaveLength(9);
    expect(r.slots.filter(s=>s.opened).map(s=>s.slot)).toEqual(gearSlots(s,s.trials.completed));
    for(const row of r.roster)for(const slot of r.slots)expect(row.actualSlotEligibility[slot.slot]).toBe(!!equipRelicSlot(s,slot.slot,row.id));
  });
  it.each(GEAR_SETS.map(s=>s.id))('%s: one, two, three, four, wildcard three, and suppressed four-piece threshold',id=>{
    const base=seed(6),pieces=RELICS.filter(x=>x.gearSet===id);expect(pieces).toHaveLength(4);
    let s={...base,...collectRelics(base,pieces.map(r=>r.id))};
    const ordered=pieces.slice().sort((a,b)=>a.slot.localeCompare(b.slot));
    for(let i=0;i<4;i++){
      const r=ordered[i];s={...s,...equipRelicSlot(s,r.slot,r.id)!};
      const snap=readEquipmentInventory(s,context).sets.find(x=>x.id===id)!;
      expect(snap.count).toBe(i+1);expect(snap.two).toBe(i>=1);expect(snap.four).toBe(i===3);
      if(i===2){const alt={...s,relicInscriptions:{[r.id]:{id:'set_wildcard',tierId:'silver'}}};
        expect(readEquipmentInventory(alt,context).sets.find(x=>x.id===id)?.four).toBe(true);}
    }
    expect(readEquipmentInventory({...s,daoTiers:{}},context).sets.find(x=>x.id===id)?.four).toBe(false);
  });
});
describe('books and special thresholds are not automatic permissions',()=>{
  it.each(TECHNIQUE_COMBOS.map(c=>c.id))('%s: collecting the pair is not equipping and activating it',id=>{
    const cfg=TECHNIQUE_COMBOS.find(c=>c.id===id)!;
    const s=seed(6), pair=[...cfg.pair], learned={...s,unlockedTechniques:pair,historicalTechniques:pair,equippedTechniques:[]};
    const reads=(w:Parameters<typeof readEquipmentInventory>[0])=>readEquipmentInventory(w,context).tower.sources.filter(x=>x.kind==='combo'&&x.id===id);
    expect(reads(learned)).toHaveLength(0);
    const on={...learned,equippedTechniques:pair};
    expect(readEquipmentInventory(on,context).tower.sources.filter(x=>x.kind==='combo'&&x.id===id)).toHaveLength(2);
    expect(readEquipmentInventory({...on,daoTiers:{}},context).tower.sources.filter(x=>x.kind==='combo'&&x.id===id)).toHaveLength(0);
  });
  it.each(GEAR_SETS.map(s=>s.id))('%s: lone-sword privilege needs three genuine pieces; not just history or a weak phantom',id=>{
    const selected=RELICS.filter(r=>r.gearSet===id && r.slot!=='ornament');
    const b=seed(3),s={...b,...collectRelics(b,selected.map(r=>r.id)),trials:{...b.trials,completed:['lone_sword' as const]}};
    for(const r of selected)Object.assign(s,equipRelicSlot(s,r.slot,r.id));
    const on=readEquipmentInventory(s,context).sets.find(v=>v.id===id);
    expect(on).toMatchObject({count:3,two:true,four:true});
    expect(readEquipmentInventory({...s,phantomRelicIds:[selected[0].id]},context).sets.find(v=>v.id===id)?.four).toBe(false);
    expect(readEquipmentInventory({...s,trials:{...s.trials,completed:[]}},context).sets.find(v=>v.id===id)?.four).toBe(false);
  });
});
describe('fixed budget is a simulation, not a new economy',()=>{
  const cap={stones:6800,spirit:260,essence:80,hearts:0,seconds:1800,choices:1};
  it('compares warm, binding, restoration and actual costs; refuses overspend before returning an applied state',()=>{
    const s=seed(6),copy=structuredClone(s);
    const held=projectEquipmentBudget(s,[{kind:'hold'}],cap,wood,context,20);
    const bound=projectEquipmentBudget(s,[{kind:'bind',id:wood}],cap,wood,context,20);
    const forge=projectEquipmentBudget(s,[{kind:'bind',id:wood},{kind:'forge',id:wood}],cap,wood,context,20);
    if(held.status==='simulated'){expect(held.state).not.toBe(s);expect(held.state.caveGrid).not.toBe(s.caveGrid);}
    expect(()=>projectEquipmentBudget(store.getState(),[],cap,wood,context,20)).toThrow('isolated V21 snapshot');
    expect(held.status).toBe('simulated');expect(bound.status).toBe('simulated');
    if(held.status==='simulated'&&bound.status==='simulated') expect(held.opening?.tower.player.attack).toBe(bound.opening?.tower.player.attack);
    expect(forge.spent).toMatchObject({stones:1000,essence:80});
    const denied=projectEquipmentBudget(s,[{kind:'bind',id:wood},{kind:'forge',id:wood}],{...cap,essence:79},wood,context,20);
    expect(denied).toMatchObject({status:'blocked',at:1,reason:'budget',spent:{essence:0}});
    expect(s).toEqual(copy);
  });
  it('never silently consumes discount fragments in a preview over its budget',()=>{
    const base=seed(6),s={...base,sectLegacySupplies:{...base.sectLegacySupplies,fragments:2}};
    const steps=[{kind:'bind',id:wood},{kind:'forge',id:wood}] as const;
    expect(projectEquipmentBudget(s,steps,cap,wood,context,23)).toMatchObject({status:'blocked',reason:'budget',insufficient:['fragments']});
    const r=projectEquipmentBudget(s,steps,{...cap,fragments:2},wood,context,23);
    expect(r).toMatchObject({status:'simulated',spent:{stones:1000,fragments:2,essence:60}});
    expect(r.ledger.at(-1)?.delta.fragments).toBe(-2);
  });
  it('one live duplicate head buys a star or a refinement, not both rewards; lost alternatives recorded',()=>{
    const target='relic_cloud_sword',id='relic:'+target;
    for(const stars of [1,5]){
      const base=seed(), trained={...base,...collectRelics(base,[target]),relicStars:{...base.relicStars,[target]:stars}};
      const offer=queueCuratedPick(trained,'sword',seededRandom(stars===5?66:11));
      if(!offer.pendingCuratedPick)throw Error('expected a real rolled head');
      const s={...trained,pendingCuratedPick:offer.pendingCuratedPick};
      expect(s.pendingCuratedPick.optionIds).toContain(id);
      const r=projectEquipmentBudget(s,[{kind:'claim',optionId:id}],cap,target,context,20);expect(r.status).toBe('simulated');
      if(r.status==='simulated'){expect(r.spent.choices).toBe(1);expect(r.ledger[0].forfeited).toEqual(s.pendingCuratedPick.optionIds.filter(x=>x!==id));
        expect(r.ledger[0].note).toBe(stars===5?'duplicate-refine':'duplicate-star');expect(r.state.pendingCuratedPick).toBe(null);}
    }
  });
  it('nine actual guard inputs pay for a silver inscription; spending alone is not success',()=>{
    const a=seed(6);const r=projectEquipmentBudget(a,[{kind:'etch',tier:'silver',id:wood,payment:'stones',guards:Array(9).fill('spirit')}],cap,wood,context,487146);
    expect(r.status).toBe('simulated');expect(r.spent).toMatchObject({stones:6800,spirit:252});expect(r.ledger[0].inspected?.etch?.id).toBe('storm_etch');
    expect(projectEquipmentBudget(a,[{kind:'etch',tier:'silver',id:wood,payment:'stones',guards:Array(9).fill('spirit')}],{...cap,stones:6799},wood,context,487146).status).toBe('blocked');
    const low=projectEquipmentBudget(seed(2),[{kind:'etch',tier:'silver',id:wood,payment:'stones',guards:Array(9).fill('none')}],cap,wood,context,7);
    expect(low).toMatchObject({status:'blocked',reason:'rule'});
  });
  it('only an isolated existing offline engine may produce a warming projection; actual pool warms the worn item',()=>{
    const s=seed(6);s.caveGrid[1][0].buildingId='sword_pool';
    const step={kind:'retreat',seconds:1200} as const;
    expect(projectEquipmentBudget(s,[step],cap,wood,context,20).status).toBe('blocked');
    const r=projectEquipmentBudget(s,[step],cap,wood,context,20,(world,seconds,rng)=>calculateOfflineProgress(world,seconds,rng,true).nextState);
    expect(r.status).toBe('simulated');if(r.status==='simulated'){
      expect(r.state.relicSpiritExp[wood]).toBeGreaterThan(100);expect(r.state.relicSpiritExp[silk]).toBe(225);
    } expect(s.relicSpiritExp[wood]).toBe(100);
  });
});
