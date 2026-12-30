// 只测「这些实证俱全以后」的生产判定；不是养成途径、真档，也不替代实际游戏时长。
import { SINGULARITIES } from '../../../../src/data/singularities';
import { REALMS } from '../../../../src/data/realms';
import { CURIO_RESONANCES } from '../../../../src/data/curios';
import { CODEX_ENTRIES } from '../../../../src/data/codex';
import { FAITH_CAP, SPIRIT_VEINS } from '../../../../src/data/sect';
import { HIDDEN_PILLS } from '../../../../src/data/pills';
import { ALL_MERIDIANS } from '../../../../src/data/meridians';
import { TECHNIQUE_MASTERY_RANKS } from '../../../../src/data/gearDepth';
import { createGrandInitialState } from '../../../../src/engine/saveEngine';
import { grantGuardianCopy, createStarGuardiansState } from '../../../../src/engine/starGuardians/engine';
import { mainTechniqueCombos } from '../../../../src/engine/daoLadderEngine';
import { MORTAL_MASTERS } from '../../../../src/data/arena';
import type { GameState, SingularityId } from '../../../../src/types/game';
import type { DiscipleJob } from '../../../../src/types/longLife';

export function proofFixture(id: SingularityId, realm: number, focused: boolean): GameState {
  const base = createGrandInitialState(14040002);
  const natal = 'relic_wooden_sword', main = 'tech_qingyun_sword';
  const jobs: DiscipleJob[] = ['guard','mine','garden','expedition','guard','mine'];
  const art = {techniqueId:main, score:3 as const};
  const veins = SPIRIT_VEINS.map(x=>x.id);
  const sg = grantGuardianCopy(grantGuardianCopy(createStarGuardiansState(),'long_gong').sg,'wu_yong').sg;
  for (const guardian of Object.values(sg.owned)) if (guardian) Object.assign(guardian, {rank:7,natalGuLevel:20,apertureCount:3});
  const s: GameState = {
    ...base, realmIndex:realm, unlockedSystems:[...REALMS[realm].unlocksSystems],
    lifeDoctrine:focused?SINGULARITIES[id].doctrine:'free',
    equippedRelics:[natal],natalWeaponId:natal,weaponForgeTier:{[natal]:3},relicStars:{[natal]:5},
    equippedTechniques:[main,'tech_sword_rain_intent'],mainTechniqueId:main,
    techniqueMasteryExp:{[main]:TECHNIQUE_MASTERY_RANKS[4].exp},techniqueBranch:{[main]:'a'},
    lifeDefeatedMasters:[MORTAL_MASTERS[0].id],
    daoEvidence:{weaponForms:['flying_sword','heavy_melee'],lockedMythic:true,thunderInscribed:true,combatMastery:{[main]:TECHNIQUE_MASTERY_RANKS[4].exp},
      manualBrews:1,experimentalRecipes:HIDDEN_PILLS.map(x=>x.id),fireBrews:3,potionTrials:1,
      formations:['five_elements'],caveTdChapters:5,caveTdStars:75,caveTdBossesCleared:5,caveTdBestEndless:35,caveTdIronClears:10,
      lockedPurchase:true,marketPokerWins:1,marketPokerMaxStake:8,marketPokerUniqueDecks:2,marketPokerBestEndless:12,marketPokerChallenges:15,marketPokerDeckStamps:64,
      usedMeridianRoutes:['sword','gathering','body'],fusionTriggered:true,constellationTriggered:true,verifiedLaws:['return_journey'],
      journeyChoice:true,cloneService:true,sectTournamentWon:true,sectRescueWon:true,sectHighDefenseWon:true,sectChampionshipWon:true},
    alchemyBrewCount:200,learnedRecipes:HIDDEN_PILLS.map(x=>x.id),unlockedMeridians:ALL_MERIDIANS.map(x=>x.id),meridianOverclockLevel:12,bodyTemperExp:420000,
    pocketCores:[{id:1,generation:2,qiPerSec:330,spiritPerSec:0,relicExpPerSec:0}],
    equippedCurios:[...CURIO_RESONANCES.find(x=>x.members.length===3)!.members],
    discoveredCodex:CODEX_ENTRIES.map(x=>x.id),
    daoClues: [
      {dao:'alchemy_sage',source:'cave',verified:true},{dao:'talent_sovereign',source:'combat',verified:true},{dao:'sect_court',source:'clones',verified:true},
      ...(['cave','combat','alchemy'] as const).map(source=>({dao:'meridian_innate' as const,source,verified:true}))],
    swordTrials:{...base.swordTrials,tombCleared:6,nineThunderRelics:[natal]},swordGrimoire:['lake','echo','heart'],
    starCoreSockets:['sword_core'],starGuardians:{...sg,firstBattleCleared:true,chessCleared:6,activeReflections:['sword_lone']},
    sect:{...base.sect,name:'试问山',faith:FAITH_CAP,controlledVeins:veins,disciples:jobs.map((job,i)=>({id:i+1,name:String(i+1),root:'water',trait:'steady_hand',rank:6,progressSec:0,job}))},
    chiefDiscipleId:1,sectTeaching:{1:{art,relicId:natal},2:{art,relicId:'relic_silk_sword'}},
    sectRts:{...base.sectRts,firstClearedVeins:veins},sectSteles:[1,2,3].map(i=>({id:'1:'+i,lifeNumber:1,discipleId:i,name:'碑'+i,root:'water',art,traits:['steady_hand','steady_hand']})),
  };
  s.daoEvidence.combatCombos=mainTechniqueCombos(s).map(c=>c.id+':'+main);
  return s;
}
