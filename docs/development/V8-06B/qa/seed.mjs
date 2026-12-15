// Disposable prerequisites only. Input is an empty save produced by the
// browser under test. Hand the result to a NEW, isolated browser context.
import { seed as awaken, SAVE } from '../../V8-04/support/seed.mjs';
export { SAVE };

export const blade = 'relic_cloud_sword';
export const axe = 'relic_iron_cleaver';
export const art = 'tech_sword_rain_intent';
export function rack(raw, purpose = '') {
  const s = awaken(raw);
  const owned = [...new Set([...s.ownedRelics, ...(
    'earth_seal wood_token water_mirror sun_furnace spider_ring ink_lantern roaring_sword moon_bell ' +
    'star_cannon venom_gourd star_sail wandering_seal hidden_jade qingming_robe qingming_mark qingming_case ' +
    'jiuyou_robe jiuyou_blade iron_cleaver'
  ).split(' ').map(x => 'relic_' + x)])];
  const arts = ['tech_qingyun_sword', art, 'tech_poison_sutra', 'tech_toad_codex'];
  const outfit = {
    weapon: blade, armor: 'relic_qingming_robe', artifact: 'relic_thunder_box',
    ornament: 'relic_qingming_mark', natal: null,
  };
  Object.assign(s, {
    lastSavedAt: Date.now(), soundEnabled: false, spirit: 1800, spiritStones: 28550, relicEssence: 1800,
    ownedRelics: owned, historicalRelics: [...owned], equippedBySlot: outfit,
    equippedRelics: Object.values(outfit).filter(Boolean),
    relicStars: Object.fromEntries(owned.map(id => [id, id === blade ? 5 : 1])),
    relicSpiritExp: { ...s.relicSpiritExp, [blade]: 650 },
    relicInscriptions: { ...s.relicInscriptions, [axe]: { id: 'piercing_etch', tierId: 'silver' } },
    daoTiers: { gear_soul: 4 }, everDaoTiers: { gear_soul: 4 },
    unlockedTechniques: arts, historicalTechniques: [...arts], equippedTechniques: arts.slice(0, 2),
    techniqueStars: Object.fromEntries(arts.map(id => [id, 1])),
  });
  if (purpose === 'guide' || purpose === 'learn') {
    const quests = 'meditate first_meridian tower_two small_cycle foundation first_generation plant_herb';
    const later = ' inspect_sword tower_ten imprint_ten golden_core first_pill hidden_recipe';
    s.mainQuest = Object.fromEntries((quests + (purpose === 'learn' ? later : '')).split(' ').map(x => [x, 'claimed']));
    s.tracking = 'main';
    if (purpose === 'learn') s.equippedTechniques = arts.slice(0, 1);
    else s.sceneIntrosSeen = s.sceneIntrosSeen.filter(x => x !== 'gear');
  }
  if (purpose === 'loss') {
    s.equippedBySlot = {weapon:blade,armor:null,artifact:null,ornament:null,natal:null};
    s.equippedRelics = [blade];
    s.equippedTechniques = arts.slice(0,1);
  }
  return s;
}
