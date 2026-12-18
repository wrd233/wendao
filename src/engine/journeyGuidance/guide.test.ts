import {afterEach,describe,expect,it,vi} from 'vitest';
import {REALMS} from '../../data/realms';
import {MAIN_QUEST} from '../../data/mainQuest';
import {inkSynth} from '../../audio/inkSynth';
import {useGameStore} from '../../store/useGameStore';
import {createCombatTestEnvironment,seedCombatRandom} from '../../test/combatHarness';
import {witnessTowerDefeat} from '../firstJourney/diagnosis';
import {createInitialState,parseSave,serializeSave} from '../saveEngine';
import {readTowerSettlement} from '../lootReceipt';
import {runInkDuel} from '../towerInk';
import {createJourneyGuide, readJourneyTasks, proveTowerRecovery, type RecoveryEpisode, type TaskHost} from './index';

const t=1777000000000, wood='relic_wooden_sword', heavy='relic_iron_cleaver';
const get=useGameStore.getState;
function start(index=0) {
  createCombatTestEnvironment(); seedCombatRandom(1033);
  useGameStore.setState({...createInitialState(t,()=>.5), realmIndex:index,
    unlockedSystems:[...REALMS[index].unlocksSystems], saveEpoch:31, saveStatus:'ready'});
  return createJourneyGuide(get);
}
type Guide=ReturnType<typeof start>;
function fight(floor:number,auto:boolean,guide?:Guide) {
  const setup=get().beginInk({form:'sword',stance:'A',auto},floor);
  if(!setup || !get().launchInk(setup)) throw Error('cannot launch '+floor);
  const before=get(), send=guide?.bind();
  if(send) expect(send({type:'bout-start',bout:before.towerInk.bouts,floor,mode:auto?'auto':'manual'}).status).toBe('accepted');
  const result=runInkDuel(setup);
  expect(get().settleInk(setup,result)).toBe(true);
  const leg=readTowerSettlement(before,get(),{floor,won:result.won})?.leg;
  if(send && leg) expect(send({type:'bout-end',leg}).status).toBe('accepted');
  return {setup,result,witness:witnessTowerDefeat(get(),get().saveEpoch,setup,result,true),saveEpoch:get().saveEpoch};
}
afterEach(()=>{useGameStore.setState(useGameStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();inkSynth.enabled=true});

describe('同一行动、可重入意图与真实终点',()=>{
  it('仙山、任务、出关及红点不争抢；正在剧情、换场挂载和专属演练不能借机会抢焦点',()=>{
    const g=start(), send=g.bind(), before=serializeSave(get(),t);
    const p=g.read().primary;
    expect(p).toMatchObject({reason:'first-breath',anchor:'dantian'});
    for(const source of ['home','chapter','offline'] as const){
      expect(g.read({source,reducedMotion:true})).toMatchObject({primary:p,attention:{owner:'task',system:'meridian'},effect:'static'});
      expect(g.read({source,host:{busy:'story'}})).toMatchObject({primary:null,attention:null,readiness:'story',teaching:{focus:null}});
    }
    expect(send({type:'arrived',location:'combat',via:'chosen'}).status).toBe('accepted');
    expect(g.read().primary).toBeNull();
    expect(send({type:'arrived',location:'hub',via:'chosen'}).status).toBe('accepted');
    send({type:'dismiss'}); expect(g.read().primary).toBeNull();
    send({type:'request-help',system:'combat'});
    expect(g.read()).toMatchObject({primary:null,attention:{owner:'help',system:'combat'},readiness:'local-help'});
    expect(serializeSave(get(),t)).toBe(before);
  });
  it('4/5 真实补吐纳、单次收款及重导；原目标保留，不将章节进度或境界当成该手动动作',()=>{
    const g=start(2), s=get();
    const older={...s.mainQuest}; for(const step of MAIN_QUEST.slice(1,5)) older[step.id]='claimed';
    useGameStore.setState({mainQuest:older});
    const ticket={kind:'chapter',id:'awakening'} as const;
    expect(g.track(ticket)).toBe(true);
    const inspect=(host:TaskHost)=>g.read({source:'chapter',host});
    const obs={system:'meridian' as const,sheet:null,anchors:['dantian']};
    expect(inspect({observed:{...obs,system:'combat'}}).readiness).toBe('open-scene');
    expect(inspect({observed:{...obs,mounting:true}}).readiness).toBe('wait-for-mount');
    expect(inspect({observed:{...obs,anchors:['wrong']}}).readiness).toBe('missing-control');
    expect(inspect({observed:{...obs,disabled:['dantian']}}).readiness).toBe('disabled-control');
    expect(inspect({observed:obs})).toMatchObject({pursuit:{target:ticket},readiness:'inspect-control',
      primary:{reason:'mastered-no-record',progress:{current:4,required:5},anchor:'dantian'}});
    expect(get().claimMainQuest('meditate')).toBe(false);
    get().manualMeditate(); expect(get().mainQuest.meditate).toBe('complete');
    expect(g.read().evidence.journal?.remaining).toEqual([]);
    expect(get().claimMainQuest('meditate')).toBe(true);
    const paid=serializeSave(get(),t);
    expect(get().claimMainQuest('meditate')).toBe(false); expect(serializeSave(get(),t)).toBe(paid);
    expect(g.read().primary?.reason).toBe('chapter-choice');
    const late=g.bind();
    useGameStore.setState({...parseSave(paid,t)!,saveEpoch:32});
    expect(late({type:'request-help',system:'gear'}).status).toBe('wrong-visit');
    const book=g.read(); expect(book.pursuit).toBeNull();
    expect(book.evidence.fixed.find(row=>row.id==='meditate')).toMatchObject({paid:true,phase:'paid'});
    g.track(ticket); expect(g.read().evidence.journal?.remaining).toEqual([]);
    expect(get().chooseStoryPath('awakening','resolve')).toBe(true);
    expect(g.read().primary?.reason).toBe('chapter-boss');
    expect(get().chooseStoryPath('awakening','resolve')).toBe(false);
  });
  it('同一首世亲历的急升和重新载入的高阶档不同；进门、看过、选择、退出不算再战',()=>{
    const g=start(),send=g.bind();
    get().manualMeditate();
    for(let i=0;i<60&&!get().unlockedMeridians.includes('qi_1');i++){get().manualMeditate();get().unlockMeridian('qi_1')}
    expect(get().unlockedMeridians).toContain('qi_1');
    send({type:'arrived',location:'combat',via:'guide'});
    for(let floor=1;floor<=5;floor++) expect(fight(floor,true,g).result.won).toBe(true);
    expect(get().unlockedSystems).not.toContain('gear');
    expect(g.read().evidence.opening).toMatchObject({next:{reason:'compare-gear',sheet:'combat:prepare',control:{attribute:'data-kit-relic',value:heavy}}});
    expect(send({type:'decision',id:heavy,choice:'kept'}).status).toBe('bad-order');
    expect(send({type:'compare',id:heavy}).status).toBe('accepted');
    expect(g.read().evidence.opening.next).toMatchObject({reason:'decide-gear',control:{attribute:'data-kit',value:'change',forRelic:heavy}});
    // Independent projection at this point can still put a real pending reward above a lesson.
    // In the hands-on vector all overdue fixed rewards are paid by the actual writer, like QuestReceipts.
    for(const m of MAIN_QUEST) get().claimMainQuest(m.id);
    const observed={system:'combat' as const,sheet:'combat:prepare',anchors:[]};
    // Supply only observations actually scoped to this item; a 'change' for another item is not it.
    const check=(forRelic:string,disabled=false)=>readJourneyTasks({...get(),qi:0},{
      source:'home',onboarding:{gearSurface:'combat',towerAttempt:'auto',gear:{id:heavy,comparison:'seen'}}},{
      observed:{...observed,controls:[{attribute:'data-kit',value:'change',forRelic,disabled}]}}).route.step;
    expect(check(wood)).toBe('missing-control');expect(check(heavy,true)).toBe('disabled-control');expect(check(heavy)).toBe('inspect-control');
    expect(send({type:'decision',id:heavy,choice:'kept'}).status).toBe('accepted');
    expect(get().equippedBySlot.weapon).toBe(wood);
    const aborted=get().beginInk({form:'sword',stance:'A',auto:true},5)!;
    expect(get().launchInk(aborted)).toBe(true);
    const bout=get().towerInk.bouts; send({type:'bout-start',floor:5,bout,mode:'auto'}); get().leaveInk(aborted);
    send({type:'bout-left',bout});
    // Deliberately constructed rapid advancement; an old save entering here was not witnessed at birth.
    useGameStore.setState({realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems]});
    expect(g.read().evidence.opening.next?.reason).toBe('retry-tower');
    const reconstructed=createJourneyGuide(get);
    expect(reconstructed.read().evidence.opening).toMatchObject({next:null,invitationBlock:'returning',comparison:null});
    fight(5,true,g); expect(g.read().evidence.opening.comparison?.retriedTower).toBe('auto');
    expect(g.read().evidence.opening.nextSystem).toBeNull();
    send({type:'arrived',location:'hub',via:'guide'});
    const save=serializeSave(get(),t); g.clear(); expect(send({type:'compare',id:heavy}).status).toBe('wrong-visit');
    expect(get().equippedBySlot.weapon).toBe(wood); expect(serializeSave(get(),t)).toBe(save);
  });
  it('暂缓与自己指定的领取不同，另入旧档无继承；查询不吞掉容量、已领或其他选择',()=>{
    const g=start(2); const marks={...get().mainQuest}; for(const step of MAIN_QUEST.slice(0,5)) marks[step.id]='claimed';
    useGameStore.setState({mainQuest:marks});
    const key='chapter:awakening:choice';
    expect(g.read().offers.available.map(o=>o.key)).toContain(key);
    expect(g.defer('unknown')).toBe(false);expect(g.defer(key)).toBe(true);
    expect(g.read().offers.deferred.map(o=>o.key)).toContain(key);
    g.track({kind:'chapter',id:'awakening'});expect(g.read().primary?.reason).toBe('chapter-choice');
    g.clear(); expect(g.read().offers.deferred).toEqual([]);
  });
});

describe('同敌复盘，不用资源掩盖可以免费的操作差异',()=>{
  it('真实空操作首败→原青竹托管预演→真实复战逐项相等；篡改和跨档均不归因',()=>{
    start(); let ep:RecoveryEpisode|null=null;
    for(let n=1;n<=5;n++){const e=fight(n,false);if(e.witness){ep=e;break}}
    if(!ep)throw Error('missing natural defeat');
    expect(ep.setup.floor).toBe(5);
    const s=get(), before=serializeSave(s,t);
    const prediction=proveTowerRecovery(s,ep);
    expect(prediction).toMatchObject({reason:'existing-input',action:{floor:5,auto:true,weapon:null},runs:[
      {kind:'original',won:false},{kind:'recorded-assist',won:true},{kind:'same-kit-assist',won:true}]});
    expect(proveTowerRecovery(s,{...ep,saveEpoch:99}).reason).toBe('insufficient-evidence');
    expect(proveTowerRecovery(s,{...ep,result:{...ep.result,hp:ep.result.hp+1}}).action).toBeNull();
    expect(proveTowerRecovery(s,ep,{canStartBattle:false}).reason).toBe('host-busy');
    expect(serializeSave(get(),t)).toBe(before);
    const retry=fight(prediction.action!.floor,true);
    expect(retry.result).toMatchObject({won:true,ticks:prediction.runs[2].ticks,enemyHp:prediction.runs[2].enemyHp});
    expect(proveTowerRecovery(get(),ep).action).toBeNull();
  });
});

it('已有武器能改败为胜才给换装；去掉实物即撤回建议，图录或虚构的胜率不能代替',()=>{
  start();
  const relic='relic_taichu_edge';
  // Controlled inheritance/old-inventory counterexample, not a new-player drop.
  useGameStore.setState({bestTowerWave:19,ownedRelics:[wood,relic]});
  const old=fight(20,false);expect(old.result.won).toBe(false);
  const s=get(), save=serializeSave(s,t), p=proveTowerRecovery(s,old);
  expect(p.reason).toBe('owned-weapon'); expect(p.action).toMatchObject({weapon:relic,floor:20,form:'sword'});
  expect(p.runs.find(r=>r.kind==='same-kit-assist')?.won).toBe(false);
  expect(p.runs.at(-1)).toMatchObject({item:relic,won:true});
  expect(proveTowerRecovery({...s,ownedRelics:[wood]},old)).toMatchObject({reason:'no-proven-improvement',action:null});
  expect(serializeSave(get(),t)).toBe(save);
  expect(get().equipRelicSlot('weapon',relic)).toBe(true);
  const won=fight(20,true);expect(won.result).toMatchObject({won:true,ticks:p.runs.at(-1)?.ticks,enemyHp:0});
});

it('同一场景也只给当前一步：吐纳不能借冲穴的红点，道途尚缺实证不能借别道的就绪',async()=>{
  const {projectJourneyBadges}=await import('../attentionEngine');
  const raw={systems:{meridian:[{system:'meridian',label:'可冲穴',count:1,level:'todo'}]},landmarks:{meridian:{system:'meridian',label:'道阶可破壁',count:1,level:'focus'}},daoReady:true,shortcut:undefined} as const;
  const available={...raw,systems:{meridian:[...raw.systems.meridian]}},attention={owner:'task',system:'meridian'} as const;
  const p={system:'meridian',target:{kind:'opening'},status:'locate',reason:'first-breath'} as const;
  expect(projectJourneyBadges(available,p,attention)).toMatchObject({items:[],landmark:null,daoReady:false});
  expect(projectJourneyBadges(available,{...p,reason:'open-node'},attention).items).toHaveLength(1);
  expect(projectJourneyBadges(available,{...p,target:{kind:'dao'},reason:'dao-proof'},attention).daoReady).toBe(false);
  expect(projectJourneyBadges(available,{...p,target:{kind:'dao'},status:'ready',reason:'dao-tier'},attention).daoReady).toBe(true);
});

it('旧场景晚到不能打断新演练；强制命格面板独立可达，收起红点不隐藏真实权益',async()=>{
  const g=start(5), old=g.beginNavigation(), current=g.beginNavigation();
  expect(current('clones','chosen').status).toBe('accepted');expect(old('gear','guide').status).toBe('stale');
  useGameStore.setState({pendingDestinyChoices:['destiny_thunder_body'],realmIndex:0,reincarnationCount:1});
  const snap=get(), {gameAttention}=await import('../attentionEngine'),{computeDerivedStats}=await import('../modifierEngine');
  const availability=gameAttention(snap,computeDerivedStats(snap),false);
  expect(g.read({source:'home',availability})).toMatchObject({attention:null,badges:{items:[],shortcut:null},
    readiness:'confirmation',localRequirement:'destiny'});
  expect(get().pendingDestinyChoices).toHaveLength(1);
  get().chooseDestiny('destiny_thunder_body');expect(g.read().localRequirement).toBeNull();
});
