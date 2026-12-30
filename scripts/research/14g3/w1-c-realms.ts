// Run from repo root. Prints deterministic JSON only; no writes, network, save persistence, or timers.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { COFFER_PERIOD_SEC, RUSH_PERIODS, RUSH_STAGES } from '../../../src/data/balance';
import { DISCLOSURE_REGISTRY, FIVE_DOMAIN_TABS, GRAND_DOMAIN_ENEMY_REALMS, MAJOR_REALM_TIER_BY_INDEX, REALM_SUPPRESSION_TUNING } from '../../../src/data/fiveDomainsContract';
import { STAGES_PER_DOMAIN, MORTAL_GRAND_CAP } from '../../../src/data/grandTowerContract';
import { GRAND_DOMAINS, grandRealmSpec, grandIdleEssencePerMin, grandCultivationBarView } from '../../../src/data/grandTower';
import { REALMS, nextGrandRealm, realmForState } from '../../../src/data/realms';
import { REALM_CAP_TABLE, DAO_CAP_OVERRIDE_TABLE } from '../../../src/data/playerLoopContract';
import { rankGateWave, IMMORTAL_RANKS, subStageGains } from '../../../src/data/heartDemon';
import { createGrandInitialState, createInitialState, migrateSaveToGrandTower600 } from '../../../src/engine/saveEngine';
import { beginGrandBreakthroughPatch as begin, advanceGrandTribulationPatch, breakthroughGates, grandCultivationGoal } from '../../../src/engine/tribulationEngine';
import { getEffectiveCapsWithDao } from '../../../src/engine/realmCapEngine';
import { evaluateDisclosureNode, evaluateDomainTabs } from '../../../src/engine/disclosureEngine';
import { evaluateRealmSuppression } from '../../../src/engine/realmSuppression';
import { readFrontierRushView, frontierRushPatch } from '../../../src/engine/frontierRushEngine';
import { createStarGuardiansState, grantGuardianCopy } from '../../../src/engine/starGuardians/engine';
import { grandTowerWorldLimit } from '../../../src/engine/towerAutoEngine';
import { cultivationOpponent } from '../../../src/store/worldStore';
import { ASCENSION_RITE } from '../../../src/data/ascension';
import type { GameState } from '../../../src/types/game';

const frozen = '14891402409462bacffde61cc5507634e59dd128';
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const sourceTree = git('rev-parse', 'HEAD:src');
let sourceRef = git('rev-parse', 'HEAD');
try { if (sourceTree === git('rev-parse', frozen + ':src')) sourceRef = frozen; } catch { /* A shallow integration clone need not contain the historic commit. */ }
const seed = 1700000000000;
const fresh = (): GameState => createGrandInitialState(seed);
const stateAt = (s: GameState, delta: Partial<GameState>): GameState => ({ ...s, ...delta });
const gates = (s: GameState) => Object.fromEntries(breakthroughGates(s).map(g => [g.id, g.required]));
const fullyFunded = (s: GameState) => {
  const req = realmForState(s).breakthroughReq;
  return stateAt(s, { qi: req.qi, spiritStones: req.spiritStones ?? 0, spirit: req.spiritMin,
    bestTowerWave: req.minTowerWave, towerPeakWave: req.minTowerWave, unlockedMeridians: ['small_cycle'] });
};
const regime = (s: GameState, rite = false) => {
  const p = begin(s, rite);
  return !p ? 'blocked' : p.tribulation ? 'lightning' : p.ascensionTrial ? 'ascension' :
    p.realmIndex === s.realmIndex && p.domainSegment !== s.domainSegment ? 'segment' :
    p.realmIndex !== undefined ? 'realm' : 'minor';
};
const num = (v: number) => Math.round(v * 1e6) / 1e6;
const gatesAt = (name: string, d: number, r: number, segment: 0 | 1) => {
  const proto = stateAt(fresh(), { realmIndex: r, domainSegment: segment, minorSubStage: 3, realmSubStage: 2 });
  const s = fullyFunded(proto), spec = grandRealmSpec(d), next = nextGrandRealm(s);
  const hi = stateAt(s, { heartDemonGauge: 70 });
  const opt = begin(hi, true);
  const regular = begin(s);
  const nextState = stateAt(s, { ...next, minorSubStage: 0, realmSubStage: 0, qi: 0 });
  const minorTargets = r === 0 ? [] : ([0, 1, 2] as const).map(k => gates(stateAt(s, { minorSubStage: k })).qi);
  return { from: name, domain: r === 0 ? 'opening' : d+1, realmIndex: r, domainSegment: segment,
    next: next.realmIndex, nextSegment: next.domainSegment, gates: gates(s), qiMinorDebits: minorTargets,
    noCarryTotalQi: minorTargets.reduce((a,b) => a+b,0) + gates(s).qi,
    stoneMinutesAtPriorSlot: r === 0 ? 0 : spec.stoneMinutes,
    majorGroup: MAJOR_REALM_TIER_BY_INDEX[r], goalReadyNoMirror: grandCultivationGoal(s).ready,
    ordinaryNoMirror: regime(s), withMirror: regime(stateAt(s, { ascensionMirrorCleared: true })),
    bolts: regular?.tribulation ? REALMS[regular.tribulation.targetRealmIndex].tribulation?.lightning.length :
      begin(stateAt(s, { ascensionMirrorCleared: true }))?.ascensionTrial ? ASCENSION_RITE.lightning.length : 0,
    optionalRiteGradeAtGauge70: opt?.tribulation && 'demonRite' in opt.tribulation ? opt.tribulation.demonRite : null,
    stoneAtStart: regular?.spiritStones ?? null,
    denies: Object.fromEntries(['qi','spirit','stones','tower','cycle'].filter(id => gates(s)[id]).map(id => {
      const patch = id === 'cycle' ? {unlockedMeridians: []} : ({ [({qi:'qi',spirit:'spirit',stones:'spiritStones',tower:'bestTowerWave'} as const)[id as 'qi']]: gates(s)[id] - 1 });
      return [id, regime(stateAt(s, { ...patch, ascensionMirrorCleared: true })) === 'blocked'];
    })),
    // An isolated production martial factor is NOT final DPS or an observed clear time.
    nextVsCurrentMartial: r === 0 ? null : num(subStageGains(nextState.realmIndex,0,nextState).martial / subStageGains(r,2,s).martial),
    relativeBarSpeedAtEqualUpstream: num((grandCultivationBarView(nextState).cultivationMultiplier / grandCultivationBarView(s).cultivationMultiplier) * grandCultivationBarView(s).target / grandCultivationBarView(nextState).target),
    preBarPerQi: 1/grandCultivationBarView(s).target, postBarPerQi: 1/grandCultivationBarView(nextState).target };
};
const domainGates = [gatesAt('开局',0,0,0), ...GRAND_DOMAINS.map((d,i) => gatesAt(d.name,i,d.realmIndex,d.domainSegment))];
const legacy = createInitialState(seed);
const legacyGates = REALMS.map((r,i) => ({ r:i, name:r.name, configured: r.breakthroughReq,
  actual: gates(stateAt(legacy, {realmIndex:i,realmSubStage:2})) }));
const snapshot = (s: GameState) => ({
  stage:s.bestTowerWave, realm:s.realmIndex,
  tabs: evaluateDomainTabs(s).map(x=>[x.spec.id,x.visible,x.unlocked]),
  nodes: Object.fromEntries(DISCLOSURE_REGISTRY.map(n => {
    const v = evaluateDisclosureNode(s,n.id);
    return [n.id,[v.state,v.reason]];
  })) });
const controls = [[0,0],[10,0],[50,1],[50,2],[59,2],[60,2],[65,1],[65,2],[100,2],[150,3],[163,3],[180,3],[200,4],[250,5],[350,6],[450,8],[500,9],[600,10],[600,11]] as const;
const disclosures = controls.map(([bestTowerWave,realmIndex])=> snapshot(stateAt(fresh(),{bestTowerWave,realmIndex})));
const inherited = migrateSaveToGrandTower600(stateAt(legacy,{bestTowerWave:5,towerPeakWave:5,realmIndex:2,sceneIntrosSeen:['market']}));
const migration = { fromLegacyStage:5, to:inherited.bestTowerWave, floorCap:inherited.legacyMigrationFloorCap,
  genuineHistory:evaluateDisclosureNode(inherited,'market_bazaar').reason,
  freshAtSamePoint:evaluateDisclosureNode(stateAt(fresh(),{bestTowerWave:inherited.bestTowerWave,realmIndex:2}),'market_bazaar').reason };
const effectiveCaps = REALM_CAP_TABLE.map(c => {
  const s=stateAt(fresh(),{realmIndex:c.realmIndex}), v=getEffectiveCapsWithDao(s);
  return {r:c.realmIndex,weaponLevelCap:v.weaponLevelCap,guardianSlots:v.guardianSlots,formationPracticeCap:v.formationPracticeCap};
});
const rankGate = IMMORTAL_RANKS.map((_,i) => {
  const r=i+1, s=stateAt(fresh(),{realmIndex:11,ascensionCount:1,immortalRank:i,bestTowerWave:MORTAL_GRAND_CAP+1,abyssBestWave:MORTAL_GRAND_CAP+1});
  const expected=rankGateWave(r,s), id=(wave:number)=>cultivationOpponent(stateAt(s,{abyssBestWave:wave}),'rank')?.id ?? null;
  return {r, actualAtFirstGrandAbyss:id(s.abyssBestWave),worldLimit:grandTowerWorldLimit(s),
    expected, actualBelowExpected:id(expected-1), actualAtExpected:id(expected),
    legacyGate:rankGateWave(r), actualBelowLegacy:id(rankGateWave(r)-1),actualAtLegacy:id(rankGateWave(r))};
});
const sg=grantGuardianCopy(createStarGuardiansState(),'bo_qing').sg; sg.activeSquad=['bo_qing'];
const makeRush=(bestTowerWave:number, serial:number)=> {
  const s=fullyFunded(stateAt(fresh(),{realmIndex:1,minorSubStage:3,realmSubStage:2,starGuardians:sg}));
  s.bestTowerWave=bestTowerWave; s.towerPeakWave=bestTowerWave;
  s.idleClock={...s.idleClock!,cofferEvolution:{serial,starterStage:0,carrySec:0}};
  const v=readFrontierRushView(s);
  s.qi=grandCultivationBarView(s).target+v.qi; s.spiritStones=v.reserve+v.stones;
  return s;
};
const edge=makeRush(64,RUSH_PERIODS), cost=readFrontierRushView(edge), bought=frontierRushPatch(edge);
const boosted=stateAt(edge,bought ?? {});
const book5={owned:{eternal_chronicle:5 as const},pendingChoices:[]};
const pressure=(s:GameState,stage:number)=> {
  const {kind,damageDealtMult,damageTakenMult,majorGap}=evaluateRealmSuppression(s,stage);
  return {kind,damageDealtMult:num(damageDealtMult),damageTakenMult:num(damageTakenMult),majorGap};
};
const stress={chargePeriods:RUSH_PERIODS,periodSec:COFFER_PERIOD_SEC,span:RUSH_STAGES,stage:65,cost,
  atThreshold:!!bought, beforeFourthPeriod:!!frontierRushPatch(makeRush(64,RUSH_PERIODS-1)),
  shortOneStone:!!frontierRushPatch(stateAt(edge,{spiritStones:edge.spiritStones-1})),
  shortOneQi:!!frontierRushPatch(stateAt(edge,{qi:edge.qi-1})), remainingWallet:{qi:boosted.qi,stones:boosted.spiritStones},
  withNoGuardian:!!frontierRushPatch(stateAt(edge,{starGuardians:undefined})),canBuyAgain:!!frontierRushPatch(boosted),
  oldStage:pressure(boosted,64),nextStage:pressure(boosted,65),skipOne:pressure(boosted,66),
  nextAfterExpiration:pressure(stateAt(boosted,{bestTowerWave:boosted.idleClock?.frontierRush?.through ?? 75}),76),
  mixedWithBook:pressure(stateAt(boosted,{reincarnationArtifacts:book5}),65),
  crossTwo:pressure(stateAt(boosted,{bestTowerWave:150}),151),
  bookOnlyOne:pressure(stateAt(edge,{reincarnationArtifacts:book5}),65),
  bookOnlyTwo:pressure(stateAt(edge,{reincarnationArtifacts:book5}),151),
  oldTower:pressure(stateAt(edge,{grandTowerScale:undefined}),151)};
const late = fullyFunded(stateAt(fresh(),{realmIndex:10,minorSubStage:3,realmSubStage:2}));
const pressureGrid=REALMS.map(r=>({realm:r.index,stageEndpoints:[...GRAND_DOMAINS.map((_,i)=> (i+1)*STAGES_PER_DOMAIN),MORTAL_GRAND_CAP+1].map(stage=>({stage,...pressure(stateAt(fresh(),{realmIndex:r.index}),stage)}))}));
// Bank the genuine start charge and resolve the production strikes; no artificial victory or defeat receipt.
const riteProbe=(gauge: number, optIn:boolean) => {
  const s=fullyFunded(stateAt(fresh(),{realmIndex:1,minorSubStage:3,realmSubStage:2,heartDemonGauge:gauge}));
  const init=begin(s,optIn);
  if (!init?.tribulation) return {began:false};
  let current=stateAt(s,init);
  let n=0;
  while(current.tribulation && n<30) {
    const p=advanceGrandTribulationPatch(current,current.tribulation.strikeTimeLeft,0);
    if (!p) break;
    current=stateAt(current,p); n++;
  }
  return {began:true,gauge,optIn,steps:n,outcome:current.tribulationResult?.success ?? null,
    stonesCharged:s.spiritStones-(init.spiritStones ?? s.spiritStones), refundedOnSettlement:current.spiritStones-(init.spiritStones ?? s.spiritStones),
    bonus:current.demonTribulationBonus, nextRealm:current.realmIndex};
};
const ritetrials = [[0,false],[30,true],[70,true]] as const;
const baselines={
  denomination:'Conditional funded probes, not a save history or player clear rate',
  sourceRef, sourceTree, seed, rawCaps:REALM_CAP_TABLE, effectiveCaps, daoCapOverride:DAO_CAP_OVERRIDE_TABLE,
  domainGates, legacyGates, ritesNoGuardZeroStrain:ritetrials.map(([g,r])=>riteProbe(g,r)), upperTerminalGateList:gates(stateAt(fresh(),{realmIndex:11})),
  tabs:FIVE_DOMAIN_TABS.map(({id,order,appearStage,appearRealmIndex,unlockStage,unlockRealmIndex})=>({id,order,appearStage,appearRealmIndex,unlockStage,unlockRealmIndex})),
  registry:DISCLOSURE_REGISTRY.map(n=>({id:n.id,domain:n.domain,kind:n.unlockKind,stage:n.unlockStage,realm:n.unlockRealmIndex,teaserStage:n.teaserStage,teaserRealm:n.teaserRealmIndex,teaching:n.teachingTier})),
  withdrawals:controls.map(([bestTowerWave,realmIndex])=>{
    const s=stateAt(fresh(),{realmIndex,bestTowerWave}), c=getEffectiveCapsWithDao(s);
    return {bestTowerWave,realmIndex,stars:c.weaponStarCap,level:c.weaponLevelCap,guardianSlots:c.guardianSlots,idleEssencePerMinute:grandIdleEssencePerMin(s,bestTowerWave)};
  }), disclosures,migration,majors:MAJOR_REALM_TIER_BY_INDEX,enemyRealms:GRAND_DOMAIN_ENEMY_REALMS,
  pressureTuning:REALM_SUPPRESSION_TUNING, pressureGrid, stress, rankGate,
  ascensionBehavior:{gates:gates(late),regularReady:grandCultivationGoal(late).ready,eligibleMirror:!!cultivationOpponent(late,'mirror'),missingMirror:regime(late),
    provedMirror:regime(stateAt(late,{ascensionMirrorCleared:true}))},
};
assert(domainGates.every(x=>Object.values(x.denies).every(Boolean)),'one-short gate guard');
assert.equal(rankGate.length,IMMORTAL_RANKS.length);
console.log(JSON.stringify(baselines,null,2));
