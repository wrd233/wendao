import { regularIdleChest, claimIdleChestPatch } from './idleChestEngine';
import { pickSmartNextAction } from './smartNextAction';
import { expect, it } from 'vitest';
import { SYNTHESIS_RECIPES } from '../data/curios';
import { DAO_IDS } from '../data/daoLadder';
import { PILL_MAP } from '../data/pills';
import { AUDIT_SAVE_IDS, createUiAuditFixture } from '../test/uiAuditFixtures';
import { alchemyPlan } from './alchemyEngine';
import { evaluateGameCave } from './caveGrid';
import { queueCuratedPick } from './curatedPickEngine';
import { synthesizeRecipe } from './curioEngine';
import { daoTierStatus } from './daoLadderEngine';
import { daoVisibleInScroll } from './nextAction';
import { computeUxSignals } from './uxSignals';

const fixture = (i:number) => createUiAuditFixture(AUDIT_SAVE_IDS[i],1700000000000);
it.each(AUDIT_SAVE_IDS)('%s 全景只读，所有正数都有可读理由', id => {
  const s = createUiAuditFixture(id,1700000000000), before = structuredClone(s);
  const view = computeUxSignals(s);
  expect(computeUxSignals(s)).toEqual(view);
  expect(s).toEqual(before);
  expect(Object.keys(view)).toHaveLength(20);
  for (const item of Object.values(view)) {
    expect(item.hasRedDot).toBe(item.count > 0);
    expect(!!item.reason).toBe(item.hasRedDot);
    for (const sub of Object.values(item.subBadges)) expect(sub.dot).toBe(sub.count > 0);
  }
  for (const key of DAO_IDS) expect(!!view.dao.subBadges[key]?.dot).toBe(daoVisibleInScroll(s,key) && daoTierStatus(s,key).ready);
});
it('新档不提前报出后期系统，即使误带资源', () => {
  const s = fixture(0);
  Object.assign(s,{spiritStones:1e7,daoEssence:1e7,reforgeStones:50,immortalSeekTokens:5,talentPoints:50});
  const v = computeUxSignals(s);
  for (const k of ['market','forge','gear','refining','annals','talents','clones','laws','arena','alchemy','sect','cave','prestige','school'] as const)
    expect(v[k].subBadges).toEqual({});
  expect(v.hub.reason).toBe('');
});
it('同一对象原位修改装备与余额也要更新',()=>{
  const s = fixture(1);
  expect(computeUxSignals(s).gear.subBadges.equip.dot).toBe(true);
  s.relicLifetime!.items.find(o=>o.species==='relic_iron_cleaver')!.enhance = 0;
  s.spiritStones = 0;
  const v = computeUxSignals(s);
  expect(v).toEqual(computeUxSignals(structuredClone(s)));
  expect(v.gear.subBadges.enhance.dot || v.gear.subBadges.star.dot).toBe(false);
});
it('宝箱和择宝镜像不重计，有主线时优先指向任务',()=>{
  const s = fixture(1);
  Object.assign(s,queueCuratedPick(s,null,()=>.4));
  s.mainQuest.first_generation = 'complete';
  const { hub,quests } = computeUxSignals(s);
  expect(hub.targetView).toBe('quests');
  expect(hub.subBadges.coffer.count).toBe(3);
  expect(hub.count).toBe(quests.count+3);
});
it('丹劫窗口开合随进度和神识变化',()=>{
  const s = fixture(2);
  const batch = alchemyPlan(PILL_MAP.qi_gathering_pill,'gentle',0,evaluateGameCave(s));
  batch.mutationTrial = {opens:.6, closes:.8};
  batch.elapsedSec = .7 * batch.durationSec;
  s.alchemy.batch = batch;
  expect(computeUxSignals(s).alchemy.subBadges.trial.dot).toBe(true);
  batch.elapsedSec = .9 * batch.durationSec;
  expect(computeUxSignals(s).alchemy.subBadges.trial.dot).toBe(false);
});
it('空田、成熟、图纸和封装分别判定',()=>{
  const v = computeUxSignals(fixture(4)).cave;
  for (const key of ['plant','harvest','plans','seal','defense','upgrade']) expect(v.subBadges[key].dot,key).toBe(true);
});
it('急信压过任务，保留实际抽屉路径',()=>{
  const s = fixture(3);
  s.rescueEvent = {source:'clones',serial:1};
  expect(computeUxSignals(s).hub).toMatchObject({targetView:'clones',targetSheet:'clones:letters',priority:100});
});
it('七道按当前条件升阶，含脉道',()=>{
  const s = fixture(1);
  s.daoTiers.meridian_innate = 0;
  expect(computeUxSignals(s).meridian.subBadges.dao.dot).toBe(true);
});
it('星核合成计数与逐个提交配方的判定一致',()=>{
  const s = fixture(4);
  for(const stock of [0,2,20]){
    s.starCoreShards = stock;
    s.bazaar.blueprints.wind_bell_pavilion = stock;
    s.clones.fragments = stock;
    const count = SYNTHESIS_RECIPES.filter(r => r.output[0]==='core' && synthesizeRecipe(s,r.id)).length;
    expect(computeUxSignals(s).talents.subBadges.synthesis.count).toBe(count);
  }
});
it('失去真法凭据后不能报飞升',()=>{
  const s = fixture(5);
  s.daoEvidence.verifiedLaws = [];
  expect(computeUxSignals(s).prestige.subBadges.ascend.dot).toBe(false);
});

it('限时奇货随显示时刻过期，锁定后不再催促',()=>{
  const s = fixture(2);
  const lot = s.bazaar.oddity!;
  expect(computeUxSignals(s).hub.subBadges.timed.dot).toBe(true);
  expect(computeUxSignals(s,{now:lot.expiresAt}).market.subBadges.oddity.dot).toBe(false);
  lot.slot.locked = true;
  expect(computeUxSignals(s).hub.subBadges.timed).toBeUndefined();
});

it('缓存只复用未变的洞府与星盘，农时、点数、建筑和天赋原位变化立即生效', () => {
  const s = fixture(4);
  const first = computeUxSignals(s);
  expect(first.talents.subBadges.points.dot).toBe(true);
  expect(first.cave.subBadges.harvest.dot).toBe(true);
  s.caveGrid[0][1].farm!.progressSec = 0;
  s.talentPoints = 0;
  const next = computeUxSignals(s);
  expect(next.talents.subBadges.points.dot).toBe(false);
  expect(next.cave.subBadges.harvest.dot).toBe(false);
  s.talentPoints = 5;
  s.talentRanks.path_breath = 1;
  s.unlockedTalents.push('path_breath');
  s.caveGrid[0][0].buildingId = null;
  s.caveGrid[0][2].level = 5;
  expect(computeUxSignals(s)).toEqual(computeUxSignals(structuredClone(s)));
  expect(first.cave.subBadges.harvest.dot).toBe(true);
});

it('有钱强化和升级只在内层提示，外层恰好等于能落到控件的机会数', () => {
  const s = fixture(1);
  s.qi = s.spiritStones = 1e7;
  const {gear,cave,meridian,quests} = computeUxSignals(s);
  expect(gear.subBadges.enhance.dot).toBe(true);
  expect(cave.subBadges.upgrade.dot).toBe(true);
  for (const [item, keys] of [
    [gear, ['equip','star','technique']], [cave,['plant','harvest','plans','leyline','seal']],
    [meridian,['acupoints']], [quests,['main','side','sage','dao']],
  ] as const) {
    const count = keys.reduce((sum,key) => sum + (item.subBadges[key]?.count ?? 0),0);
    expect(item.count).toBe(count);
    expect(item.hasRedDot).toBe(count > 0);
  }
  expect(computeUxSignals(fixture(2)).quests.subBadges.sage.dot).toBe(true);
});

it('金色建议不能点亮空匣，满五分钟才亮，收取后清掉', () => {
  const s = fixture(2);
  s.longevityChests = {};
  const ready = () => computeUxSignals(s).hub.subBadges.coffer.dot;
  expect(pickSmartNextAction(s)?.tone).toBe('gold');
  Object.assign(s,regularIdleChest(s,299));
  expect(ready()).toBe(false);
  Object.assign(s,regularIdleChest(s,1));
  expect(ready()).toBe(true);
  Object.assign(s,claimIdleChestPatch(s));
  expect(ready()).toBe(false);
});
