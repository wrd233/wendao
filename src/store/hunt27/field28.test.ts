import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../audio/inkSynth';
import { createInitialState, parseSave, SAVE_KEY } from '../../engine/saveEngine';
import { runInkDuel } from '../../engine/towerInk';
import { seededRandom } from '../../utils/random';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { useGameStore as host } from '../useGameStore';
import { actHuntRoute28, readHuntRoutes28 } from './routes28';

const get=host.getState,k='relic_wooden_sword',clock=1798471800000;
const plan={auto:true,form:'sword',stance:'A'} as const;
const rows=(species=k)=>readHuntRoutes28(get(),species).rows;
const source=(kind:string,species=k)=>rows(species).find(r=>r.facts.source===kind)!;
const track=async(species=k,kind='king-trail',consent=true)=>{
 const r=source(kind,species);return actHuntRoute28(host,r.id,r.actions[0].id,consent);
};
beforeEach(()=>{
 createCombatTestEnvironment();vi.spyOn(Date,'now').mockReturnValue(clock);
 const s=createInitialState(clock,seededRandom(1));host.setState({...s,herbs:{},alchemy:{...s.alchemy,autoCraft:false},spiritStones:160,realmIndex:2,bestTowerWave:31,towerPeakWave:31,
  unlockedSystems:[...new Set([...s.unlockedSystems,'combat' as const,'alchemy' as const])],saveEpoch:get().saveEpoch+1,saveStatus:'ready'});
});
afterEach(()=>{host.setState(host.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();inkSynth.enabled=true;});
function prepare(f:number){const s=get().beginInk(plan,f);expect(s&&get().launchInk(s)).toBe(true);if(!s)throw Error('begin');return s;}
function win(f:number){const t=prepare(f),r=runInkDuel(t);expect(r.won&&get().settleInk(t,r)).toBe(true);return r;}
describe('山河机缘只接现有战斗结算凭据',()=>{
 it('实物与种类不混用，朱参报价绑定真实库存，每个查询只有唯一对象行号',()=>{
  const body=rows().find(r=>r.facts.source==='named-original')!;
  expect(body.objectId).toBeTruthy();expect(body.facts).not.toHaveProperty('aspect');
  expect(rows().find(r=>r.facts.source==='birth')?.objectId).toBeUndefined();
  const query='relic_jiuxiao_armor',before=readHuntRoutes28(get(),query);
  expect(source('smith-field',query).facts).toMatchObject({material:'crimson_ginseng',materialNeeded:1,cost:40,rareGuaranteed:false});
  expect(new Set(before.rows.map(r=>r.id)).size).toBe(before.rows.length);
  host.setState({herbs:{crimson_ginseng:1}});const stocked=readHuntRoutes28(get(),query);
  host.setState({herbs:{green_spirit_grass:1}});expect(readHuntRoutes28(get(),query).revision).not.toBe(stocked.revision);
  expect(source('smith-field',query).facts.missingMaterial).toBe(1);
  expect(rows('crimson_ginseng').every(r=>r.itemId==='crimson_ginseng')).toBe(true);
 });
 it('丹田初开的真实 V21：未解锁的炉不报可达，出生竹剑通过已存在的塔内行装检查',async()=>{
  host.setState({...createInitialState(clock,seededRandom(1)),saveStatus:'ready',saveEpoch:get().saveEpoch+1});
  expect(get().unlockedSystems).not.toContain('gear');const tab=get().activeTab;get().setActiveTab('gear');expect(get().activeTab).toBe(tab);
  const birth=source('birth'),named=source('named-original'),smith=source('smith-field');
  for(const r of [birth,named]){
   expect(r.facts).toMatchObject({target:'combat',sheet:'combat:prepare',guide:'kit-compare-'+k,controlAttribute:'data-kit-relic',controlValue:k});
   expect(await actHuntRoute28(host,r.id,r.actions[0].id)).toMatchObject({ok:true,target:'combat'});
  }
  expect(smith.actions[0]).toMatchObject({enabled:false,reason:'materials'});
  expect(await actHuntRoute28(host,smith.id,smith.actions[0].id)).toMatchObject({ok:false,reason:'materials'});
  host.setState({herbs:{green_spirit_grass:1}});
  const stocked=source('smith-field');
  expect(stocked.actions[0]).toMatchObject({enabled:false,reason:'scene-locked'});
  expect(await actHuntRoute28(host,stocked.id,stocked.actions[0].id)).toMatchObject({ok:false,reason:'scene-locked'});
  expect(source('back-to-main').actions[0].enabled).toBe(true);
 });
 it('真妖王通过唯一发票；普通托管无操作至多一份，旧票、改时长、刷新都不产生复制物',async()=>{
  const a=await track();expect(a.ok).toBe(true);
  const t=prepare(5),result=runInkDuel(t);
  expect(t.enemy.name).toBe(source('king-trail').facts.enemy);
  expect(get().settleInk(t,{...result,ticks:result.ticks+1})).toBe(false);
  expect(get().herbs.green_spirit_grass??0).toBe(0);
  expect(get().settleInk(t,result)).toBe(true);expect(get().settleInk(t,result)).toBe(false);
  const copy=parseSave(localStorage.getItem(SAVE_KEY)!,clock)!;expect(copy.herbs.green_spirit_grass).toBe(1);
  host.setState({...copy,saveEpoch:get().saveEpoch+1});win(5);expect(get().herbs.green_spirit_grass).toBe(1);
 });
 it('巡守按实挣进度计价；预览不动钱，拒绝不留授权，兑现后只扣本驻地225秒',async()=>{
  await track();win(5);expect(get().setSuppression(5)).toBe(true);
  get().tick(224);expect(await track()).toMatchObject({ok:false,reason:'patrol-still-working'});
  get().tick(1);expect(await track(k,'king-trail',false)).toMatchObject({ok:false,reason:'confirmation-required'});
  expect(get().towerInk.suppressionSeconds).toBe(225);const stones=get().spiritStones;
  await track();win(5);expect(get().towerInk.suppressionSeconds).toBe(0);
  expect(get().herbs.green_spirit_grass).toBe(2);expect(get().spiritStones).toBe(stones);
  get().tick(225);expect(await track()).toMatchObject({ok:false,reason:'kit-already-stocked'});
 });
 it('换存档、错塔层、取消离场都拒绝发放；证明不足亦不伪造补领或逆势胜',async()=>{
  expect(await track(k,'countermarch')).toMatchObject({ok:false,reason:'no-witnessed-frontier-loss'});
  expect(await track('relic_water_mirror','reunion')).toMatchObject({ok:false,reason:'legacy-unknown'});
  expect((await track()).ok).toBe(true);host.setState({saveEpoch:get().saveEpoch+1});win(5);
  expect(get().herbs.green_spirit_grass??0).toBe(0);
 });
});
