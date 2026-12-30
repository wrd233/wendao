import { describe, expect, it } from 'vitest';
import { DAO_IDS, DAO_LADDER, DAO_MIN_REALMS } from '../../data/daoLadder';
import { REALMS } from '../../data/realms';
import { type GameState } from '../../types/game';
import { createInitialState, serializeSave } from '../saveEngine';
import { startTribulation, TRIBULATION_GUARD_WINDOW } from '../tribulationEngine';
import { diagnoseJourneyBlock, readDaoFrontier, readLifeBoundary, resumeJourneyIntent } from './diagnosis';
import { planFirstSectService, planOwnedFinalProof } from './diagnosis/pacing';

const t=1777000000000;
function at(realmIndex:number, changes:Partial<GameState>={}):GameState {
  return {...createInitialState(t,()=>.5),realmIndex,unlockedSystems:REALMS[realmIndex].unlocksSystems.slice(),...changes};
}
describe('卡住时保留原意，不能用当前装备或曾经打到的层数猜死因',()=>{
  it('无当场战报，即使刷新后已有塔账也不猜操作，不代花资源',()=>{
    const s=at(2,{bestTowerWave:8,lifeManualTowerWave:8});
    const bytes=serializeSave(s,t);
    expect(diagnoseJourneyBlock(s,{subject:'tower-defeat'})).toMatchObject({kind:'unknown',certainCause:null,retry:null,observed:null});
    expect(serializeSave(s,t)).toBe(bytes);
  });
  it('确有待守一击才报剩余等待时间，进入可操作窗不再催着等',()=>{
    const s=at(3);s.tribulation=startTribulation(s);
    const ask={target:{kind:'cultivation'} as const};
    const response=diagnoseJourneyBlock(s,ask);
    expect(response).toMatchObject({kind:'wait',waitType:'lightning-window'});
    expect(response.waitSeconds).toBeCloseTo(s.tribulation.strikeTimeLeft-TRIBULATION_GUARD_WINDOW);
    s.tribulation.strikeTimeLeft=.4;expect(diagnoseJourneyBlock(s,ask)).toMatchObject({kind:'mechanism',waitSeconds:null});
    s.tribulation=null;expect(diagnoseJourneyBlock(s,ask).waitType).toBeNull();
  });
  it('原目标只作提议。换档、换世、手动改目标及关闭追踪均不恢复',()=>{
    const s=at(2);const target={kind:'dao',id:'gear_soul'} as const;
    const {resume}=diagnoseJourneyBlock(s,{target,session:7,subject:'tower-defeat'});
    const after={session:7,userChangedGoal:false,reason:'dismissed'} as const;
    expect(resumeJourneyIntent(s,resume,after)?.target).toEqual(target);
    expect(resumeJourneyIntent(s,resume,{...after,reason:'state-change'})).toBeNull();
    expect(resumeJourneyIntent(s,resume,{...after,userChangedGoal:true})).toBeNull();
    expect(resumeJourneyIntent(s,resume,{...after,session:8})).toBeNull();
    expect(resumeJourneyIntent({...s,reincarnationCount:1},resume,after)).toBeNull();
    expect(resumeJourneyIntent({...s,tracking:'off'},resume,after)).toBeNull();
  });
  it.each(DAO_IDS)('道阶 %s：最早可见、熟路免练与大境实证是三件事',id=>{
    const min=DAO_MIN_REALMS[id][0],r=Math.max(min,DAO_LADDER[id].tiers[0][1]);
    const wrong=at(min-1,{reincarnationCount:3,everDaoTiers:{[id]:4}});
    expect(readDaoFrontier(wrong,id)).toMatchObject({canAdvance:false});
    expect(readDaoFrontier(wrong,id).proofs.every(p=>p.route===null)).toBe(true);
    const s=at(r,{reincarnationCount:3,everDaoTiers:{[id]:4}});
    expect(readDaoFrontier(s,id)).toMatchObject({proofSource:'familiar',canAdvance:true});
    expect(readDaoFrontier({...s,tribulation:startTribulation(s)},id)).toMatchObject({requirementsReady:true,canAdvance:false});
    expect(readDaoFrontier(s,id).proofs.every(p=>p.route===null)).toBe(true);
    expect(readLifeBoundary(at(4,{realmSubStage:2,daoTiers:{[id]:4}})).provenSeal).toBeNull();
  });
  it('大乘与小境不摆出三枚不生效的印，凡间大境与上界不混报',()=>{
    expect(readLifeBoundary(at(3,{realmSubStage:0})).permittedSeals).toEqual([]);
    expect(readLifeBoundary(at(3,{realmSubStage:2})).permittedSeals.map(x=>x.id)).toEqual(['sword','alchemy','formation']);
    expect(readLifeBoundary(at(10,{realmSubStage:2}))).toMatchObject({region:'mahayana',permittedSeals:[],ascend:'unavailable'});
    expect(readLifeBoundary(at(11,{ascensionCount:1}))).toMatchObject({region:'upper',permittedSeals:[],mayReincarnate:false});
  });
  it('分身候选只用空席；有可裁信则不催再出门，没拓印不空挂扫塔',()=>{
    const s=at(5,{imprintedSweepWave:5,bestTowerWave:5});
    expect(planFirstSectService(s,'spare-seat')).toMatchObject({job:'travel',slot:0});
    s.clones.slots[0]={job:'travel',progressSec:710,cycles:0};
    expect(planFirstSectService(s,'sequential')).toBeNull();
    expect(planFirstSectService(s,'spare-seat')).toMatchObject({job:'tower',slot:1});
    expect(planFirstSectService({...s,imprintedSweepWave:0},'spare-seat')).toBeNull();
    s.clones.slots[1].job='tower';
    expect(planFirstSectService(s,'spare-seat')).toBeNull();
    const known=at(5);known.clones.notices=[{serial:1,eventId:'moon_ferry'}];
    expect(planFirstSectService(known,'spare-seat')).toBeNull();
  });
  it('登仙只建议已有储备、可用空位。绝不会拆盘、夺取未实证真法或自动换装',()=>{
    const s=at(10,{realmSubStage:2,learnedLaws:['double_pupil'],daoEvidence:{verifiedLaws:['double_pupil']},
      pocketCores:[{id:1,generation:2,qiPerSec:1,spiritPerSec:1,relicExpPerSec:0}]});
    const initial=serializeSave(s,t);
    expect(planOwnedFinalProof(s)).toMatchObject({kind:'install-earned-core',before:0,after:2});
    const warmed={...s,pocketCores:[]};
    expect(planOwnedFinalProof(warmed)).toMatchObject({kind:'equip-earned-law',id:'double_pupil',before:0,after:1});
    expect(planOwnedFinalProof({...warmed,daoEvidence:{}})).toBeNull();
    expect(planOwnedFinalProof({...s,realmSubStage:1})).toBeNull();
    expect(serializeSave(s,t)).toBe(initial);
  });
});
