import { explorationEntries } from '../exploration/chronicle';
import { DAO_IDS, DAO_LADDER } from '../../data/daoLadder';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { REALMS } from '../../data/realms';
import { INSCRIPTION_MAP } from '../../data/refining';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { GHOST_LOTS } from '../../data/ghostMarket';
import { herbRings } from '../farmEngine';
import { ghostView } from '../ghostMarketEngine';
import { mechanismSummary, swordRecords } from '../gearMechanisms';
import { openMeridianPage } from '../meridianDao/archive';
import { gardenOf, signed } from './livesCarry';
import { echoKey, livesOf, studentReady, worldYear } from './livesClock';
import type { Pupil, SignatureGift, Visit } from './livesTypes';
import { unfold } from './tiandaoRead';
import { currentLetter, favor, hasRecipe, keeps } from './tiandaoLens';
import { readable } from './tiandaoGuard';
import { FOES, MERCHANTS } from './tiandaoSchema';

const paths = {
  formation: '阵道', merchant: '商道', polymath: '通才', free: '随心',
  sword: '剑道', alchemy: '丹道', body: '脉道', star: '星道', sect: '宗道',
};
const doctrine = (key: keyof typeof paths) => Object.hasOwn(paths, key) ? paths[key] : undefined;
const visit = (v?: Visit) => v && ({ met: v.met, metLife: v.metLife, learned: v.learned, learnedLife: v.learnedLife });

// Names and notes from a receipt can be modified in a local save. Emit only
// catalogue literals, never untrusted dialogue, unopened prizes or hidden bids.
const knownGoods = GHOST_LOTS.flatMap(m => [
  ...Object.values(m.reading).map(r => r[2]), ...Object.values(m.auction).map(r => r[0]),
]);
const known = (name?: string) => knownGoods.find(x => x === name);
const decor = { pine: '松石泉景', sword: '旧剑架', tea: '丹香茶案' };
const forms = { sword: '御剑', blade: '斩岳', thunder: '引雷', gu: '千蛊', star: '星轨' };
// Shelf subscriptions care about crossing a story threshold, not each idle
// tick or a change to the progress of a different plot.
export function herbGate(s: GameState): -1 | 0 | 100 | 1000 {
  let tier: -1 | 0 | 100 | 1000 = -1;
  for (const plant of keeps(s)) {
    if (!Object.hasOwn(HERB_MAP, plant.id) || !Number.isFinite(plant.keptSec) || plant.keptSec < 0) continue;
    const age = herbRings(plant.keptSec).years;
    if (age >= 1000) return 1000;
    if (age >= 100) tier = 100;
    else if (tier < 0) tier = 0;
  }
  return tier;
}

function nuances(s: GameState) {
  const garden = gardenOf(s);
  const plants = keeps(s).filter(h => Object.hasOwn(HERB_MAP, h.id) && Number.isFinite(h.keptSec) && h.keptSec >= 0);
  const years = plants.reduce((max, h) => Math.max(max, herbRings(h.keptSec).years), 0);
  const ghost = s.bazaar.ghost;
  const grudges = (Array.isArray(ghost?.grudges) ? ghost.grudges : []).flatMap(g => {
    const foe = FOES.find(name => name === g?.foe);
    return foe ? [{ foe, item: known(g.item) }] : [];
  }).slice(-32);
  // Reconstruct the *saved* night, not today's market. Only publicly
  // inspected masks and their sellers are safe to mention before purchase.
  const night = ghost && ghostView({ ...s, bazaar: { ...s.bazaar, gathering: undefined } }, 0);
  const encounters = (night && !night.corrupt ? night.lots : []).flatMap(lot => {
    if (!lot.inspected) return [];
    const r = lot.receipt;
    const method = ['buy', 'bid', 'pressure'].find(x => x === r?.method);
    const quality = ['true', 'flawed', 'legend', 'fake'].find(x => x === r?.quality);
    return [{ inspected: true, seller: lot.seller, mask: lot.name, item: known(r?.name), method, quality }];
  }).slice(-4);
  const favors = Object.fromEntries(MERCHANTS.map(k => [k, favor(s, k)]));
  const { stamps, reactions } = mechanismSummary(s);
  return {
    facts: {
      doctrineId: Object.hasOwn(paths, s.lifeDoctrine) ? s.lifeDoctrine : undefined,
      hasSignatureRecipe: hasRecipe(s), hasHeirloomHerb: plants.length > 0, heirloomYears: years,
      ghostGrudge: grudges.length > 0, ghostGrudges: [...new Set(grudges.map(g => g.foe))],
      ghostInspected: encounters.length > 0, gatheringFavor: favors, lastKingFloor: s.lives?.kingFloor,
      manualKings: s.towerManualFirstClears.filter(n => Number.isSafeInteger(n) && n > 0 && n <= 1000 && n % 5 === 0),
      luPacts: [0, 1, 2, 3, 4].find(n => n === s.arenaPactClears.lu_qingsong) ?? 0,
    },
    garden: {
      herbs: garden.herbs.filter(h => Object.hasOwn(HERB_MAP, h.id) && Number.isFinite(h.keptSec) && h.keptSec >= 0)
        .map(h => ({ name: HERB_MAP[h.id].name, ...herbRings(h.keptSec) })),
      decor: garden.decor.filter(id => Object.hasOwn(decor, id)).map(id => decor[id]),
    },
    market: { grudges, encounters, favors },
    formation: {
      form: forms[s.towerInk.form], stance: s.towerInk.stance === 'B' ? '乙' : '甲',
      arts: stamps.map(({ name, rank, sources }) => ({ name, rank, sources })), reactions,
    },
  };
}

/** The method title is explicitly for publication. Only the checked, short
 * inscription and the choices actually made travel with these lines. The
 * player's trail, unsaid replies and the local ownership marks stay at home. */
export function meridianAnnals(s: GameState) {
  const notes: { life: number; year: number; title: string; text: string; name?: string }[] = [];
  const page = openMeridianPage(s)?.page;
  if (!page?.named) return notes;
  const { name, named, choices, actNames, actDates, proofs } = page;
  const add = ({ life, year }: { life: number; year: number }, title: string, text: string, method?: string) =>
    notes.push({ life, year, title, text, ...(method ? { name: method } : {}) });
  add(named, '自题脉法', (named.life === proofs[0].life ? '寒潭初寂，眉间独留一缕明。自题脉法' : '重展前身脉法，今题作') +
    '《' + name + '》。', name);
  if (actDates[1]) add(actDates[1], '寒潭一缕', choices[1] === 'lend' ?
    '《' + actNames[1] + '》只一页，全借了陆青松。后来他的剑名满天下，我还在山里听松。' :
    '陆青松来借《' + actNames[1] + '》。只授半句收息诀，余下半句，留在山中亲证。', actNames[1]);

  const crisis = proofs[2];
  if (crisis) {
    const day = '第' + '〇一二三四五六七'[crisis.rerouteDay] + '日';
    const mark = actDates[2];
    const together = mark?.life === crisis.life && mark.year === crisis.year;
    const guard = crisis.route === 'guard';
    const line = guard ? '第一日惯用气路已断，' +
      (crisis.rerouteDay === 1 ? '改道守神七日。' : day + '改道。清醒七日，识海未昧。') :
      '旧路首日便断，' + day + '改道，燃血强冲，断骨续脉。';
    const answer = guard ? '第八日，同门来救。请芷药把这一行，往下挪了七行。' :
      '石门是我开的。从门口到火边，是阿生背我走的。';
    add(crisis, together ? '第八日，有人来救' : '遗迹七日', line + (together ? answer : ''));
    if (mark && !together) add(mark, '第八日，有人来救', '再记遗迹旧事。' + answer);
  }
  const homecoming = proofs[4];
  if (homecoming && actDates[3]?.year !== homecoming.year) {
    add(homecoming, '寒潭入周天', '远游归来，泉已自通暗河。水上松针，犹在绕石。');
  }
  if (actDates[3]) add(actDates[3], '寒潭入周天', choices[3] === 'stone' ?
    '重游寒潭，泉自成周天。刻《' + actNames[3] + '》于石壁，头一句又刻低了些，给小孩子摸。' :
    '重游寒潭，泉自成周天。《' + actNames[3] + '》不刻石上，只留在一念呼吸里，待来世新身自认。', actNames[3]);
  return notes.sort((a, b) => a.year - b.year);
}

/** Enumerate facts instead of deleting a handful of secrets from a save.
 * Apart from the public method title, never copy private free text.
 * Per-export aliases preserve equality of two inscriptions without exporting
 * the player's words or using a reversible hash as a disguised identifier. */
export function exportTiandao(s: GameState) {
  const book = livesOf(s);
  const { facts, garden, market, formation } = nuances(s);
  const life = s.reincarnationCount + 1;
  const aliases = new Map<string, string>();
  const triggered: string[] = [];
  const pending: string[] = [];
  const friends: { alias: string; relation: string; year: number; life: number }[] = [];
  const seeds: { arc: string; key: string; life: number; year: number }[] = [];
  function signature(r: SignatureGift) {
    const key = [r.id, r.name, r.note].join(':');
    if (!aliases.has(key)) aliases.set(key, '方' + (aliases.size + 1));
    return { alias: aliases.get(key), base: PILL_MAP[r.id]?.name, note: r.note, year: r.year, authored: r.authored };
  }
  function pupil(p: Pupil) {
    const g = p.gift;
    const key = 'local:' + p.life + ':' + p.persona;
    if (p.choice) triggered.push(key + ':crossing');
    else if (p.life === life && studentReady(s, p)) pending.push(key + ':crossing');
    return {
      persona: p.persona, life: p.life, admitted: p.admitted, choice: p.choice, decided: p.decided, read: p.read,
      taught: p.taught, technique: p.technique && TECHNIQUE_MAP[p.technique]?.name, recipe: p.recipe && signature(p.recipe),
      gift: g && {
        name: RELIC_MAP[g.id]?.name, year: g.year, stars: g.stars, refinement: g.refinement,
        inscription: g.inscription && INSCRIPTION_MAP[g.inscription.id]?.name, onDeparture: !!g.onDeparture,
      },
    };
  }
  const history = book.history.map(leaf => ({
    life: leaf.life, start: leaf.start, end: leaf.end, ending: leaf.ending, doctrine: doctrine(leaf.doctrine),
    realm: REALMS[leaf.realm]?.name, manualFloor: leaf.tower, kingFloor: leaf.kingFloor,
    recipes: leaf.recipes.map(signature),
    students: leaf.students.map(p => {
      const echo = echoKey(book, leaf, p);
      if (!book.visits[echo]?.met) pending.push('echo:' + echo);
      return { ...pupil(p), reunion: visit(book.visits[p.id]), finalLetter: visit(book.visits[p.id + ':letter']) };
    }),
    estate: {
      sect: !!leaf.estate?.sect, recipe: leaf.estate?.recipe && signature(leaf.estate.recipe),
      herbs: leaf.estate?.cave?.herbs.map(h => HERB_MAP[h.id]?.name), decor: leaf.estate?.cave?.decor.slice(),
      rings: leaf.estate?.cave?.herbs.map(h => herbRings(h.keptSec).years),
    },
  }));
  const students = book.students.map(pupil);
  const stories = readable(s).map(v => {
    const arc = v.pack.id;
    const seen: { scene: string; choice: string; life: number; year: number }[] = [];
    const cast = new Map<string, number>();
    const next = unfold(v, (scene, choice, { life, year }) => {
      triggered.push(arc + ':' + scene.id);
      seen.push({ scene: scene.id, choice: choice.id, life, year });
      for (const effect of choice.effects) {
        if (effect.kind === 'seed') seeds.push({ arc, key: effect.key, life, year });
        if (effect.kind === 'bond') {
          if (!cast.has(scene.from)) cast.set(scene.from, cast.size + 1);
          friends.push({ alias: arc + ':客' + cast.get(scene.from), relation: effect.relation, life, year });
        }
      }
    });
    if (next) pending.push(arc + ':' + next.id);
    return { arc, builtin: !!v.builtin, seen, status: !next ? 'finished' : currentLetter(s, v) ? 'ready' : 'waiting' };
  });
  return {
    format: 'TiandaoChronicle' as const, version: 2 as const,
    garden, market, formation,
    world: {
      ...facts, life, year: worldYear(s), realm: REALMS[s.realmIndex]?.name, realmIndex: s.realmIndex,
      doctrine: doctrine(s.lifeDoctrine), temple: !!s.sect.name,
      towerPeak: s.towerPeakWave, manualFloor: s.lifeManualTowerWave, beatLuQingsong: s.lifeDefeatedMasters.includes('lu_qingsong'),
      paths: DAO_IDS.filter(id => s.daoTiers[id]).map(id => ({ name: DAO_LADDER[id].name, tier: s.daoTiers[id] })),
    },
    equipment: s.ownedRelics.filter(id => Object.hasOwn(RELIC_MAP, id) && !isSectRelicGifted(s, id)).map(id => ({
      name: RELIC_MAP[id].name, equipped: s.equippedRelics.includes(id), stars: s.relicStars[id] ?? 1,
      refinement: s.relicRefineLevels[id] ?? 0, inscription: INSCRIPTION_MAP[s.relicInscriptions[id]?.id]?.name,
      phantom: s.phantomRelicIds.includes(id), replica: s.starterReplicaIds.includes(id),
    })),
    recipes: signed(s).filter(r => Object.hasOwn(PILL_MAP, r.id) && ['clear', 'warm'].includes(r.note)).map(signature), students, history,
    earlierLives: s.reincarnationChronicle.filter(r => !history.some(h => h.life === r.lifeNumber)).map(r => ({
      life: r.lifeNumber, ending: r.ending, doctrine: doctrine(r.doctrine),
      realm: REALMS[r.peakRealmIndex]?.name, tower: r.peakTowerWave,
    })),
    exploration: explorationEntries(s),
    sword: swordRecords.swordAnnals(s),
    meridian: meridianAnnals(s),
    stories, friends, seeds, triggered, pending,
  };
}
