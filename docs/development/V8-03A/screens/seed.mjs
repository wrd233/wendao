export const recipes = {
  storm: {form:'sword', stance:'A', weapon:'relic_cloud_sword', gear:'relic_thunder_box', robe:'relic_qingming_robe', pair:'tech_sword_rain_intent',seal:'storm_etch', names:['折云霜锋','噬雷剑匣','青冥剑衣','万剑归宗篇']},
  venom: {form:'blade', stance:'A', weapon:'relic_iron_cleaver', gear:'relic_venom_gourd', robe:'relic_jiuyou_robe', pair:'tech_poison_sutra',seal:'piercing_etch', names:['玄铁重刀','幽冥万毒葫芦','幽蝉蜕','化毒真经']},
}
export function makeInventory(original, realmIndex = 1) {
  const ownedRelics = ['relic_wooden_sword',...Object.values(recipes).flatMap(({weapon,gear,robe})=>[weapon,gear,...(realmIndex>=4?[robe]:[])])];
  const unlockedTechniques=['tech_qingyun_sword',...realmIndex>=2?['tech_sword_rain_intent','tech_poison_sutra','tech_toad_codex']:[]];
  const ids=['meridian','combat','gear',...realmIndex>=2?['cave']:[],...realmIndex>=3?['market','codex']:[],...realmIndex>=4?['alchemy','arena']:[],...realmIndex>=5?['talents','school','clones','prestige']:[],...realmIndex>=6?['sect','refining']:[]];
  const tiers=realmIndex>=2?{gear_soul:realmIndex>=4?2:1}:{};
  return {...original, lastSavedAt:Date.now(), realmIndex, unlockedSystems:ids, sceneIntrosSeen:ids.slice(), daoTiers:tiers, everDaoTiers:tiers,
    spiritStones:75, towerAuto:{...original.towerAuto,enabled:false}, soundEnabled:true,
    alchemy:{...original.alchemy, autoCraft:false},
    ownedRelics, historicalRelics:ownedRelics.slice(), unlockedTechniques, historicalTechniques:unlockedTechniques.slice(),
    relicStars:Object.fromEntries(ownedRelics.map(id=>[id,1])), relicSpiritExp:Object.fromEntries(ownedRelics.map(id=>[id,0])),
    techniqueStars:Object.fromEntries(unlockedTechniques.map(id=>[id,1])),
    relicInscriptions:realmIndex>=6?Object.fromEntries(Object.values(recipes).map(p=>[p.weapon,{id:p.seal,tierId:'silver'}])):{},
  }
}
