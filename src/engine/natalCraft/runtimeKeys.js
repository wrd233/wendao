// The immutable public keys sorted by value. A punctuation marker gives
// each token's common prefix length with its predecessor. The readable export
// list and the independent vocabulary verifier guard all public names.
function sharedNames(source) {
  const markers = "!#$%&()*+,-./:;<";
  let previous='', start=0;
  const names=[];
  for(let at=1; at<=source.length; at++) if(at===source.length || markers.includes(source[at])) {
    previous=previous.slice(0,markers.indexOf(source[start]))+source.slice(start+1,at);
    names.push(previous);
    start=at;
  }
  return names;
}
export const [
  K_absent, K_abyssBestWave, K_activeDestinyId, K_activeSchoolId, K_activeSingularities, K_actual, K_additive, K_affixes, K_alchemy,
  K_alchemyQualityBonus, K_apexFlags, K_apexSkillName, K_archetype, K_ascension, K_ascensionCount, K_ascensionResult, K_ascensionTrial, K_attack,
  K_awakenedSingularities, K_awardReceipts, K_battlePillSlots, K_bestTowerWave, K_blockedBossWave, K_bodyTemperExp, K_bonuses, K_boolean, K_bossBreakStacks,
  K_boundSwordSpirits, K_branches, K_breakthrough, K_breakthroughReq, K_bridgeEffect, K_bucket, K_capacity, K_carriedProofName, K_carryCharge,
  K_carryMomentum, K_carryWitness, K_caveGrid, K_caveLaserDps, K_charCodeAt, K_charge, K_charge12, K_clearedKarmaCount, K_clearedRivalSects,
  K_clearedRivalStages, K_clones, K_codexId, K_combatMastery, K_companion23, K_completed, K_config, K_conquered, K_contract,
  K_controlledVeins, K_creatures, K_critChance, K_critMultiplier, K_crossRealmRecords, K_crossing, K_damage, K_damageReduction, K_daoEssence,
  K_daoEvidence, K_daoFruits, K_daoTiers, K_dashUntil, K_deductionPoints, K_deductionPointsEarned, K_derived, K_description, K_destination,
  K_discoveredCodex, K_domainId, K_dropRateMultiplier, K_effect, K_effectKey, K_effects, K_enemies, K_enemy, K_entries,
  K_epochInheritance, K_epochOriginal, K_equippedBySlot, K_equippedGrimoire, K_equippedRelics, K_equippedTechniques, K_essence, K_eventKey, K_everAwakenedSingularities,
  K_everDaoTiers, K_every, K_execution, K_facing, K_filament, K_filter, K_fingerprint, K_firstClearedVeins, K_flags,
  K_flatMap, K_flights, K_floor, K_formTraits, K_formation, K_fragmentCrit, K_freeze, K_gacha, K_gear_soul,
  K_guard, K_guardCost, K_guardUntil, K_hazards, K_heartDemon, K_heavenShards, K_herbGrowthSpeed, K_hereditaryVeinId, K_historicalRelics,
  K_historicalTechniques, K_history, K_holder, K_immortalRank, K_immortalReforge, K_immortalSource, K_imprintedSweepWave, K_includes, K_inheritedRelicIds,
  K_inheritedSpiritFire, K_innate, K_inscription, K_intentStacks, K_items, K_kill_shield, K_lastHit, K_lastMove, K_lastSavedAt,
  K_legacyRank, K_legacyRefine, K_legacyV20Privileges, K_legendaryEffect, K_length, K_lifeDoctrine, K_lifeManualTowerWave, K_lifeNumber, K_lifeStartCodexCount,
  K_lightning, K_lives, K_mainTechniqueId, K_manual, K_maxEquippedRelics, K_maxHp, K_mechanisms, K_methods, K_minSpirit,
  K_mireUntil, K_modifiers, K_moments, K_momentum, K_mythic, K_natalWeaponId, K_nextCast, K_nextDecision, K_nextState,
  K_nineThunderRelics, K_object, K_objectId, K_objects, K_openUntil, K_orbit, K_origin, K_original23, K_originalId,
  K_ownedRelics, K_owner, K_participants, K_payload, K_peakTowerWave, K_pendingDestinyChoices, K_pendingOfflineSummary, K_pendingQ, K_pendingRelicRoll,
  K_perfectSpent, K_phantomRelicIds, K_phase, K_player, K_pocketCores, K_poise, K_poison, K_poisonBurst, K_poisonDamageMultiplier,
  K_projection, K_qiPerSec, K_radius, K_rarity, K_ready, K_realmIndex, K_realmSubStage, K_refinement, K_refinery,
  K_refiningResult, K_refiningTrial, K_reflux, K_reforgeStones, K_reincarnationChronicle, K_reincarnationCount, K_relic, K_relicAffixes, K_relicCharges,
  K_relicEssence, K_relicId, K_relicInscriptions, K_relicLifetime, K_relicLockedAffix, K_relicRefineLevels, K_relicSpiritExp, K_relicStars, K_relic_earth_seal,
  K_relic_iron_cleaver, K_relic_silk_sword, K_relic_venom_gourd, K_relic_water_mirror, K_relic_wooden_sword, K_remainingSec, K_requested, K_result, K_retaliation,
  K_round, K_saveEpoch, K_saveStatus, K_schemaVersion, K_schoolRank, K_screenShakeEnabled, K_sectCauldronLife, K_sectLegacyElders, K_sectLegacyPending,
  K_sectLegacySupplies, K_sectRts, K_sectSteles, K_sectTeaching, K_sect_court, K_setup, K_shape, K_shield, K_signatures,
  K_slice, K_slots, K_source, K_sourceId, K_sources, K_spawnTick, K_species, K_spirit, K_spiritExp,
  K_spiritPerSec, K_spiritStones, K_split, K_stance, K_stars, K_start, K_starterReplicaIds, K_startsWith, K_status,
  K_stone_rain, K_stones, K_strikeTimeLeft, K_string, K_students, K_style, K_suppression, K_suppressionCarry, K_suppressionSeconds,
  K_sweepMinWave, K_sword, K_swordAttackSpeed, K_swordCount, K_swordDamage, K_swordGrimoire, K_swordSpirit, K_swordTrials, K_swordTrueFraction,
  K_sword_echo, K_tally, K_tamedSwordSpirits, K_target, K_targetRealmIndex, K_tech_earth_manual, K_tech_five_elements_cannon, K_tech_poison_sutra, K_tech_qingyun_sword,
  K_techniqueBranch, K_techniqueManuals, K_techniqueMasteryExp, K_techniqueRefineLevels, K_techniqueStars, K_thunder, K_thunderDamageMultiplier, K_thunderProof, K_thunder_echo,
  K_tombCleared, K_totalQiPerSec, K_towerAuto, K_towerInk, K_towerStartWave, K_toxin_focus, K_trials, K_tribulation, K_tribulationFoundation,
  K_tribulationResult, K_triggers, K_ultimateDamageMultiplier, K_unlockCostStones, K_unlockedMeridians, K_unlockedSystems, K_unlockedTalents, K_unlockedTechniques, K_upperRealm,
  K_value, K_venom, K_venomPoint, K_venomUntil, K_weaponForgeTier, K_witnesses,
] = sharedNames(
  "!absent$yssBestWave#ctiveDestinyId)SchoolId*ingularities%ual#dditive#ffixes#lchemy*QualityBonus#pexFlags&SkillName" +
  "#rchetype#scension,Count,Result,Trial#ttack#wakenedSingularities%rdReceipts!battlePillSlots#estTowerWave#lockedBossWave#odyTemperExp" +
  "$nuses$olean$ssBreakStacks$undSwordSpirits#ranches$eakthrough/Req$idgeEffect#ucket!capacity$rriedProofName&yCharge" +
  "(Momentum(Witness$veGrid&LaserDps#harCodeAt&ge)12#learedKarmaCount*RivalSects:tages$ones#odexId" +
  "$mbatMastery%panion23&leted$nfig%quered%tract(olledVeins#reatures$itChance&Multiplier$ossRealmRecords(ing" +
  "!damage)Reduction$oEssence&vidence%Fruits%Tiers$shUntil#eductionPoints<Earned$rived$scription%tination" +
  "#iscoveredCodex#omainId#ropRateMultiplier!effect)Key)s#nemies&y$tries#pochInheritance(Original#quippedBySlot" +
  "+Grimoire+Relics+Techniques#ssence#ventKey%rAwakenedSingularities&DaoTiers&y#xecution!facing#ilament%ter" +
  "$ngerprint$rstClearedVeins#lags%tMap$ights$oor#ormTraits&ation#ragmentCrit$eeze!gacha#ear_soul" +
  "#uard(Cost(Until!hazards#eartDemon%venShards$rbGrowthSpeed%editaryVeinId#istoricalRelics-Techniques)y#older" +
  "!immortalRank,eforge+Source$printedSweepWave#ncludes$heritedRelicIds,SpiritFire$nate$scription$tentStacks#tems!kill_shield" +
  "!lastHit&Move&SavedAt#egacyRank*efine)V20Privileges%endaryEffect$ngth#ifeDoctrine&ManualTowerWave&Number&StartCodexCount" +
  "$ghtning$ves!mainTechniqueId$nual$xEquippedRelics%Hp#echanisms$thods#inSpirit$reUntil#odifiers$ments" +
  ")um#ythic!natalWeaponId#extCast&Decision&State#ineThunderRelics!object)Id)s#penUntil#rbit" +
  "$igin)al23+Id#wnedRelics&r!participants$yload#eakTowerWave$ndingDestinyChoices*OfflineSummary*Q*RelicRoll" +
  "$rfectSpent#hantomRelicIds%se#layer#ocketCores$ise&on)Burst)DamageMultiplier#rojection!qiPerSec!radius" +
  "$rity#eady%lmIndex(SubStage$finement)ry(ingResult+Trial%lux%orgeStones$incarnationChronicle;ount" +
  "$lic(Affixes(Charges(Essence(Id)nscriptions(Lifetime)ockedAffix(RefineLevels(SpiritExp)tars(_earth_seal" +
  ")iron_cleaver)silk_sword)venom_gourd)water_mirror*ooden_sword$mainingSec$quested$sult$taliation#ound!saveEpoch&Status" +
  "#chemaVersion%oolRank$reenShakeEnabled#ectCauldronLife&LegacyElders-Pending-Supplies&Rts&Steles&Teaching&_court$tup" +
  "#hape$ield#ignatures#lice$ots#ource)Id)s#pawnTick$ecies$irit)Exp" +
  ")PerSec)Stones$lit#tance%rs&t(erReplicaIds(sWith%tus$one_rain(s$rikeTimeLeft" +
  "&ng$udents$yle#uppression.Carry.Seconds#weepMinWave$ord(AttackSpeed(Count(Damage(Grimoire" +
  "(Spirit(Trials*ueFraction(_echo!tally$medSwordSpirits$rget)RealmIndex#ech_earth_manual(five_elements_cannon(poison_sutra(qingyun_sword" +
  "&niqueBranch,Manuals.steryExp,RefineLevels,Stars#hunder*DamageMultiplier*Proof*_echo#ombCleared$talQiPerSec$werAuto" +
  "(Ink(StartWave$xin_focus#rials%bulation.Foundation.Result%ggers!ultimateDamageMultiplier#nlockCostStones)edMeridians+Systems" +
  "+Talents,echniques#pperRealm!value#enom(Point(Until!weaponForgeTier#itnesses"
);
export { K_absent as V_absent };
export { K_additive as V_additive };
export { K_affixes as V_affixes };
export { K_alchemy as V_alchemy };
export { K_alchemyQualityBonus as V_alchemyQualityBonus };
export { K_ascension as V_ascension };
export { K_ascensionTrial as V_ascensionTrial };
export { K_boolean as V_boolean };
export { K_boundSwordSpirits as V_boundSwordSpirits };
export { K_breakthrough as V_breakthrough };
export { K_caveLaserDps as V_caveLaserDps };
export { K_critChance as V_critChance };
export { K_critMultiplier as V_critMultiplier };
export { K_crossing as V_crossing };
export { K_dropRateMultiplier as V_dropRateMultiplier };
export { K_equippedBySlot as V_equippedBySlot };
export { K_execution as V_execution };
export { K_filament as V_filament };
export { K_formation as V_formation };
export { K_gear_soul as V_gear_soul };
export { K_guard as V_guard };
export { K_herbGrowthSpeed as V_herbGrowthSpeed };
export { K_historicalRelics as V_historicalRelics };
export { K_historicalTechniques as V_historicalTechniques };
export { K_innate as V_innate };
export { K_inscription as V_inscription };
export { K_kill_shield as V_kill_shield };
export { K_legacyV20Privileges as V_legacyV20Privileges };
export { K_manual as V_manual };
export { K_mythic as V_mythic };
export { K_object as V_object };
export { K_orbit as V_orbit };
export { K_origin as V_origin };
export { K_poison as V_poison };
export { K_poisonDamageMultiplier as V_poisonDamageMultiplier };
export { K_projection as V_projection };
export { K_qiPerSec as V_qiPerSec };
export { K_ready as V_ready };
export { K_refinery as V_refinery };
export { K_reflux as V_reflux };
export { K_reincarnationCount as V_reincarnationCount };
export { K_relic as V_relic };
export { K_relicAffixes as V_relicAffixes };
export { K_relicInscriptions as V_relicInscriptions };
export { K_relicLockedAffix as V_relicLockedAffix };
export { K_relicRefineLevels as V_relicRefineLevels };
export { K_relicSpiritExp as V_relicSpiritExp };
export { K_relicStars as V_relicStars };
export { K_relic_earth_seal as V_relic_earth_seal };
export { K_relic_iron_cleaver as V_relic_iron_cleaver };
export { K_relic_silk_sword as V_relic_silk_sword };
export { K_relic_venom_gourd as V_relic_venom_gourd };
export { K_relic_water_mirror as V_relic_water_mirror };
export { K_relic_wooden_sword as V_relic_wooden_sword };
export { K_retaliation as V_retaliation };
export { K_sectTeaching as V_sectTeaching };
export { K_spirit as V_spirit };
export { K_spiritPerSec as V_spiritPerSec };
export { K_spiritStones as V_spiritStones };
export { K_split as V_split };
export { K_stars as V_stars };
export { K_stone_rain as V_stone_rain };
export { K_stones as V_stones };
export { K_string as V_string };
export { K_sword as V_sword };
export { K_swordAttackSpeed as V_swordAttackSpeed };
export { K_swordCount as V_swordCount };
export { K_swordDamage as V_swordDamage };
export { K_swordSpirit as V_swordSpirit };
export { K_swordTrueFraction as V_swordTrueFraction };
export { K_sword_echo as V_sword_echo };
export { K_tech_earth_manual as V_tech_earth_manual };
export { K_tech_five_elements_cannon as V_tech_five_elements_cannon };
export { K_tech_poison_sutra as V_tech_poison_sutra };
export { K_tech_qingyun_sword as V_tech_qingyun_sword };
export { K_techniqueRefineLevels as V_techniqueRefineLevels };
export { K_techniqueStars as V_techniqueStars };
export { K_thunder as V_thunder };
export { K_thunderDamageMultiplier as V_thunderDamageMultiplier };
export { K_thunder_echo as V_thunder_echo };
export { K_towerAuto as V_towerAuto };
export { K_toxin_focus as V_toxin_focus };
export { K_tribulation as V_tribulation };
export { K_ultimateDamageMultiplier as V_ultimateDamageMultiplier };
export { K_venom as V_venom };
export { K_weaponForgeTier as V_weaponForgeTier };
