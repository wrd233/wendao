import { ABYSS_START } from '../../data/abyss';
import { SPIRIT_FIRES } from '../../data/alchemyDepth';
import { CURIO_MAP } from '../../data/curios';
import { DAO_UPGRADES, daoUpgradeCost } from '../../data/destinies';
import { immortalRankName, realmStageDisplay } from '../../data/heartDemon';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, getRealmByIndex } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { LIFE_DOCTRINES } from '../../data/singularities';
import { STAR_CORE_MAP } from '../../data/starCores';
import { PRACTICE_TRIAL_MAP } from '../../data/trials';
import type { GameState } from '../../types/game';
import { yearLabel } from '../chronicle/chronology';
import { gardenOf, signed, validFarewell } from '../chronicle/livesCarry';
import { livesOf, worldYear } from '../chronicle/livesClock';
import { availableDaoProofs } from '../daoInheritanceEngine';
import { canSelectCalamity } from '../karmaEngine';
import { validMeridianName, type MeridianPage } from '../meridianDao/archive';
import { calculatePrestigeDaoFruits, canReincarnate, canReturnToMortalRealm, packedInheritance } from '../prestigeEngine';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { readStars } from '../starDao';

export interface FerryHighlight { key: string; label: string; text: string }
export interface FerryUpgrade {
  id: string;
  name: string;
  cost: number;
  level: number;
  newlyAffordable: boolean;
  description: string;
}
export interface FerryProjection {
  tier: 1 | 2 | 3;
  life: number;
  year: number;
  highlights: FerryHighlight[];
  permanent: string[];
  carried: string[];
  world: string[];
  lost: string[];
  fruits: number;
  balance: number;
  upgrades: FerryUpgrade[];
  available: boolean;
  stale: boolean;
  hasHome: boolean;
  canFast: boolean;
}

/** Disclosure, not eligibility: reaching the gate does not pay its price. */
export function ferryTier(s: GameState): FerryProjection['tier'] {
  if (s.realmIndex === IMMORTAL_REALM_INDEX || s.ascensionTrial || s.ascensionResult ||
      (s.realmIndex === MAHAYANA_REALM_INDEX && s.realmSubStage === 2)) return 3;
  return s.reincarnationCount > 0 ? 2 : 1;
}

// The caller opens the companion leaf once. Never read a local save in a
// projection; an inherited name may belong to an entirely different life.
type MeridianLeaf = Pick<MeridianPage, 'name' | 'named'>;

export function ferryRealm(s: GameState, detailed = false) {
  if (s.realmIndex === IMMORTAL_REALM_INDEX) return immortalRankName(s.immortalRank);
  if (s.realmIndex === MAHAYANA_REALM_INDEX && s.realmSubStage < 2)
    return s.realmSubStage === 0 ? '大乘初期' : '大乘中期';
  const stage = realmStageDisplay(getRealmByIndex(s.realmIndex).name, s.realmSubStage);
  return stage.name + (detailed && stage.badge ? ' · ' + stage.badge : '');
}

function footprints(s: GameState, page?: MeridianLeaf): FerryHighlight[] {
  const life = s.reincarnationCount + 1;
  const book = livesOf(s);
  const marks: FerryHighlight[] = [];
  const add = (key: string, label: string, text: string) => marks.push({ key, label, text });
  const immortal = s.realmIndex === IMMORTAL_REALM_INDEX;
  add('realm', '问道', '此身修至' + ferryRealm(s, true));

  // Entering the upper realm sets bestTowerWave to 100 even for a traveller
  // who ascended at a lower floor. Only the signed mortal leaf is a witness.
  const ascended = immortal ? s.reincarnationChronicle.find(h => h.lifeNumber === life && h.ending === 'ascension') : undefined;
  const upperStart = immortal && s.bestTowerWave === ABYSS_START - 1;
  const peak = Math.max(ascended?.peakTowerWave ?? 0, upperStart ? 0 : s.bestTowerWave, s.lifeManualTowerWave);
  if (peak >= ABYSS_START) add('abyss', '探渊', '行至混沌深渊第' + peak + '层');
  else if (peak > 0) add('tower', '登塔', '锁妖塔最高至第' + peak + '层');

  const natal = s.natalWeaponId;
  if (natal && s.ownedRelics.includes(natal) && !isSectRelicGifted(s, natal) && RELIC_MAP[natal])
    add('natal', '本命', RELIC_MAP[natal].name + '，曾与你同修');
  else if (ascended && ascended.natalWeaponId && RELIC_MAP[ascended.natalWeaponId])
    add('natal', '本命', '飞升前，曾与' + RELIC_MAP[ascended.natalWeaponId].name + '同修');

  const pupil = book.students.find(p => p.life === life);
  const chief = s.sect.disciples.find(d => d.id === s.chiefDiscipleId);
  const home = [s.sect.name, pupil ? '亲传首徒' + pupil.name : chief && '首席' + chief.name].filter(Boolean);
  if (home.length) add('sect', '山门', home.join(' · '));

  const when = page?.named;
  if (page && when && when.life === life && when.start === book.start && when.year >= book.start &&
      when.year <= worldYear(s) && validMeridianName(page.name))
    add('meridian', '行脉', '此世脉法，名《' + page.name + '》');
  if (marks.length < 5) {
    const entry = readStars(s).entries[0];
    if (entry) add('star', '观星', entry.omens[0].title + '，' +
      (entry.verdict === 'refuted' ? '遂改了旧说' : '当日星断得了印证'));
  }

  // Sparse old saves have no reliable account of past victories. Draw from
  // the present body and calendar, never the all-life record or a stock tale.
  if (marks.length < 3 && s.unlockedMeridians.length)
    add('channels', '经脉', '一身已开' + s.unlockedMeridians.length + '处穴位');
  if (marks.length < 3 && !s.unlockedMeridians.length)
    add('doctrine', '道途', '此世所行，' + LIFE_DOCTRINES[s.lifeDoctrine]);
  if (marks.length < 3) add('year', '岁月', '天地' + yearLabel(worldYear(s)) + '，你在渡口');
  return marks.slice(0, 5);
}

function keepsakes(s: GameState, stale: boolean) {
  const { students, plan } = livesOf(s);
  const lines: string[] = [];
  if (s.sect.name) lines.push(s.sect.name + (plan.sect && !stale ? ' · 旧山门留待重访' : ' · 山门之名入传'));
  for (const p of students) {
    const pending = !stale && plan.gift?.id === p.id && RELIC_MAP[plan.gift.item]?.name;
    const given = [p.gift?.name, p.recipe && '《' + p.recipe.name + '》'].filter(Boolean).join('、');
    if (given) lines.push(p.name + '已收下' + given);
    if (pending) lines.push('临行留给' + p.name + '：' + pending);
    if (!given && !pending) lines.push(p.name + ' · 故人或有来信');
  }
  if (!stale && plan.cave) {
    const { herbs, decor } = gardenOf(s);
    const kept = [herbs.length && herbs.length + '株草木',
      ...decor.map(id => ({ tea: '茶席', pine: '松石', sword: '剑架' })[id])].filter(Boolean);
    lines.push(kept.join('、') + '，留在故园');
  }
  if (!stale && plan.recipe) {
    const recipe = signed(s).find(r => r.id === plan.recipe);
    if (recipe) lines.push('丹方《' + recipe.name + '》留在故地');
  }
  if (s.sectSteles.length) lines.push('祖庭旧碑' + s.sectSteles.length + '方，刻名犹在');
  return lines;
}

// The old flavour text quotes fixed multipliers that the attribute engine
// no longer applies. Describe the effect here, not a second balance table.
export const ferryBenefits: Record<string, string> = {
  dao_auto_meridian: '灵气一够，便会自行开穴。',
  dao_qi_mult: '往后每一世，聚气都更快。',
  dao_cave_blueprint: '筑基后，可花灵石照旧图重建洞府。',
  dao_sword_mult: '飞剑与阵光更有力。',
  dao_spirit_cap: '神识更深，余下的灵气更易凝露。',
  dao_clone_slot: '到元婴便能派出第三具分身。',
  dao_offline_extend: '闭关更久也不减收获。',
  dao_sect_resonance: '香火合击更强，分身往返更快。',
  dao_core_pouch: '此后过渡口，可多带一枚星核。',
  dao_curio_pouch: '此后过渡口，可多带一件奇珍。',
};

function affordable(s: GameState, balance: number): FerryUpgrade[] {
  // Alternatives, not a promise that the whole list can be bought together.
  const offers: FerryUpgrade[] = [];
  for (const item of DAO_UPGRADES) {
    const lv = s.daoUpgrades[item.id] ?? 0;
    if (lv >= item.maxLevel) continue;
    const cost = daoUpgradeCost(item, lv);
    if (cost > balance) continue;
    offers.push({
      id: item.id, name: item.name, level: lv + 1, cost,
      description: ferryBenefits[item.id] ?? item.description, newlyAffordable: cost > s.daoFruits,
    });
  }
  const weight = (u: FerryUpgrade) => (u.newlyAffordable ? 4 : 0) +
    (u.id === 'dao_auto_meridian' ? 3 : u.id === 'dao_qi_mult' ? 2 : u.id === 'dao_cave_blueprint' ? 1 : 0);
  return offers.sort((a, b) => weight(b) - weight(a));
}

export function ferryProjection(s: GameState, page?: MeridianLeaf): FerryProjection {
  const book = livesOf(s);
  const stale = !validFarewell(s, book.plan);
  const bag = packedInheritance(s);
  const fruits = calculatePrestigeDaoFruits(s);
  const balance = s.daoFruits + fruits;
  const carried = [
    ...bag.inheritedRelicIds.map(id => RELIC_MAP[id].name + ' · 虚影'),
    ...bag.inheritedStarCores.map(id => STAR_CORE_MAP[id].name),
    ...bag.inheritedCurios.map(id => CURIO_MAP[id].name),
    ...(bag.inheritedSpiritFire ? [SPIRIT_FIRES[bag.inheritedSpiritFire].name] : []),
  ];
  const lost = ['修为从炼气重新起步', '灵石与寻常用物不随身'];
  if (s.ownedRelics.some(id => !bag.inheritedRelicIds.includes(id) && (stale || book.plan.gift?.item !== id) &&
      !s.starterReplicaIds.includes(id) && !isSectRelicGifted(s, id)))
    lost.push('未带走、未赠人的法宝，来世需重寻');
  return {
    tier: ferryTier(s), life: s.reincarnationCount + 1, year: worldYear(s),
    highlights: footprints(s, page),
    permanent: ['历世道果', '历世器谱', '已破试炼勋章', '《长生录》'],
    carried, world: keepsakes(s, stale), lost, fruits, balance, upgrades: affordable(s, balance),
    available: canReincarnate(s) || canReturnToMortalRealm(s), stale,
    hasHome: !!s.sect.name || book.students.length > 0, canFast: s.reincarnationCount > 0,
  };
}

type Depart = (trialId: string | null, calamity: number) => boolean;
type FerryHost = GameState & {
  saveEpoch: number;
  nextLifeDoctrine: GameState['lifeDoctrine'];
  nextProofId: GameState['carriedProofId'];
  performReincarnation: Depart;
  beginMortalEpoch: Depart;
};

/** Only freeze the choices the traveller approved. Ordinary time, qi, passive
 * stone income and a garden ageing during the scene do not void a farewell. */
function departure(s: FerryHost, trial: string | null, calamity: number) {
  const { students, plan, start } = livesOf(s);
  if (!(canReincarnate(s) || canReturnToMortalRealm(s)) || !validFarewell(s, plan) ||
      !canSelectCalamity(s, calamity) || (trial !== null && !Object.hasOwn(PRACTICE_TRIAL_MAP, trial)) ||
      (s.nextProofId && !availableDaoProofs(s).includes(s.nextProofId))) return null;
  const garden = plan.cave ? gardenOf(s) : null;
  return JSON.stringify([
    s.saveEpoch, s.reincarnationCount, start, s.realmIndex, s.nextLifeDoctrine, s.nextProofId,
    s.daoFruits, calculatePrestigeDaoFruits(s), s.daoUpgrades, packedInheritance(s),
    s.sect.name, students.map(p => [p.id, p.name, p.gift?.uid, p.recipe?.name]),
    plan, plan.recipe && signed(s).find(r => r.id === plan.recipe),
    garden && [garden.decor, garden.herbs.map(h => h.id)],
  ]);
}

/** One consent, one attempt. The host remains the sole owner of time, rolls,
 * persistence and the actual reset. A stale or failed attempt needs new consent. */
export function ferryCommit(getLive: () => FerryHost, trial: string | null, calamity: number, shown = getLive()): () => boolean {
  const expected = departure(shown, trial, calamity);
  let used = false;
  return () => {
    if (used || expected === null) return false;
    used = true;
    const current = getLive();
    if (departure(current, trial, calamity) !== expected) return false;
    return current.realmIndex === IMMORTAL_REALM_INDEX
      ? current.beginMortalEpoch(trial, calamity)
      : current.performReincarnation(trial, calamity);
  };
}
