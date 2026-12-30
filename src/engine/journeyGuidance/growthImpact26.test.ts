import {describe,expect,it,vi} from 'vitest';
import * as milestones from '../natalCraft/growth/milestone';
import {makeHordeSetup} from '../towerFusion';
import type {GameState} from '../../types/game';
import {createInitialState} from '../saveEngine';
import {newOriginal,readLifetime,projectLifetime} from '../natalCraft/lifetime/core';
import {applyGrowth} from '../natalCraft/growth';
import {deriveGrowthGoal25} from './growthGoals25';
import {validGrowthPrice26} from './growthImpact26';

const id='old:relic_wooden_sword';
function buy(s:GameState,objectId:string,kind:'enhance'|'star'|'refine'){
  const p=applyGrowth(s,{kind,objectId});if(!p.ok)throw Error(p.reason);
  return {...s,...p.patch};
}
function prepared(){
  let s:GameState={...createInitialState(1024,()=>.35),realmIndex:6,bestTowerWave:60,spiritStones:50000,relicEssence:3000};
  const book=readLifetime(s),other=newOriginal(book,'relic_silk_sword','controlled');book.seq++;book.items.push(other);
  s={...s,...projectLifetime(s,book)};
  for(let i=0;i<4;i++)s=buy(s,other.id,'star');
  for(let i=0;i<10;i++)s=buy(s,other.id,'refine');
  for(let i=0;i<5;i++)s=buy(s,id,'enhance');
  return s;
}
function reading(s:GameState,level:number,floor:number){
  return deriveGrowthGoal25({...s,saveEpoch:1,saveStatus:'ready'},{kind:'train',method:'star',targetLevel:level,floor,objectId:id});
}
describe('V26 单件机制、全套实际与条件贡献分账',()=>{
  it('成套面板不动也能认出四次不同首击，均不把重放观察变成胜负承诺',()=>{
    let s=prepared();
    for(let n=2;n<=5;n++){
      const before=JSON.stringify(s),r=reading(s,n,55);
      expect(r.primary?.evidence).toMatchObject({kind:'live-opening',deltas:[],impact:{objectId:id,channel:'opening-echo'}});
      expect(JSON.stringify(s)).toBe(before);s=buy(s,id,'star');
    }
  });
  it('适配器夹具：没有旧槽通道时按具名通道核对真战斗；旁物、重复行或虚报值不生效',()=>{
    const actual=milestones.readTraditionalProgress25,s=prepared(),floor=55;
    let mode:'explicit'|'foreign'|'duplicate'|'untrue'='explicit';
    // ONLY replace metadata shape. Gear coefficients, actual growth costs and both actual
    // native duels below still come from this frozen checkout. Not an A+B integration result.
    const spy=vi.spyOn(milestones,'readTraditionalProgress25').mockImplementation((state,objectId)=>{
      const p=actual(state,objectId);if(!p)return null;
      const coefficient=makeHordeSetup(state,state.towerInk,floor).gear?.openingEcho??0;
      const row={objectId:mode==='foreign'?'different-body':objectId,key:'opening-echo',personal:p.personal.value,
        effective:mode==='untrue'?coefficient+1:coefficient,condition:'first-target-survives',state:'active' as const};
      return {...p,personal:{...p.personal,channel:null},effects26:mode==='duplicate'?[row,row]:[row]};
    });
    try{
      expect(reading(s,2,floor).primary?.evidence).toMatchObject({impact:{objectId:id,channel:'opening-echo'}});
      for(const other of ['foreign','duplicate','untrue'] as const){mode=other;expect(reading(s,2,floor).primary).toBeNull()}
    }finally{spy.mockRestore()}
  });
  it('缺钱只给真实来源；有系数却一击清空不推花钱',()=>{
    const s=prepared();
    expect(reading({...s,spiritStones:0},2,55).primary?.evidence).toMatchObject({kind:'quoted-opening',impact:{channel:'opening-echo'}});
    expect(reading(s,2,1)).toMatchObject({primary:null,reason:'no-measurable-change'});
  });
  it('不以负价、怪数或小数标价作投资依据',()=>{
    for(const n of [-1,NaN,Infinity,.5,Number.MAX_SAFE_INTEGER+1]) {
      expect(validGrowthPrice26({stones:n,essence:0})).toBe(false);expect(validGrowthPrice26({stones:0,essence:n})).toBe(false);
    }
    expect(validGrowthPrice26({stones:0,essence:0})).toBe(true);
  });
});

describe('V26 组合树实物首激活',()=>{
  it.each([['relic_water_mirror','armor','on-hit-answer'],['relic_iron_cleaver','weapon','opening-echo']] as const)(
    '%s 从未开启到首次实击',(species,slot,channel)=>{
      const initial=createInitialState(1024,()=>.35),book=readLifetime(initial);
      const o=newOriginal(book,species,'fixture:bridge26');
      book.seq++;book.items.push(o);book.slots[slot]=o.id;
      let s:GameState={...initial,...projectLifetime(initial,book),realmIndex:6,bestTowerWave:60,
        spiritStones:50000,relicEssence:3000,towerInk:{...initial.towerInk,auto:false}};
      for(let i=0;i<2;i++)s=buy(s,o.id,'enhance');
      const goal=deriveGrowthGoal25({...s,saveEpoch:1,saveStatus:'ready'},
        {kind:'train',method:'enhance',targetLevel:3,floor:55,objectId:o.id});
      expect(goal.primary?.evidence).toMatchObject({impact:{channel,objectId:o.id,before:0,
        after:0.08,observedBefore:null,observedAfter:expect.any(Number)}});
    });
  it('仅在本次付款挤占已足额的破境预算时预警',()=>{
    function preview(stones:number){
      return deriveGrowthGoal25({...createInitialState(1024,()=>.35),realmIndex:1,
        spiritStones:stones,saveEpoch:1,saveStatus:'ready'},
        {kind:'train',objectId:id,method:'enhance',targetLevel:5,floor:1}).primary;
    }
    expect(preview(270)?.breakthroughBudget).toEqual({required:270,remaining:258,shortfall:12});
    expect(preview(282)?.breakthroughBudget).toBeUndefined();
    expect(preview(269)?.breakthroughBudget).toBeUndefined();
  });
});
