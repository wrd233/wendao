import { DAO_IDS, DAO_LADDER } from '../../data/daoLadder';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { REALMS } from '../../data/realms';
import { INSCRIPTION_MAP } from '../../data/refining';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { signed } from './livesCarry';
import { echoKey, livesOf, studentReady, worldYear } from './livesClock';
import type { Pupil, SignatureGift, Visit } from './livesTypes';
import { currentLetter, unfold } from './tiandaoRead';

const paths = {
  formation: '阵道', merchant: '商道', polymath: '通才', free: '随心',
  sword: '剑道', alchemy: '丹道', body: '脉道', star: '星道', sect: '宗道',
};
const doctrine = (key: keyof typeof paths) => Object.hasOwn(paths, key) ? paths[key] : undefined;
const visit = (v?: Visit) => v && ({ met: v.met, metLife: v.metLife, learned: v.learned, learnedLife: v.learnedLife });

/** Enumerate facts instead of deleting a handful of secrets from a save.
 * Story prose, custom titles and names are also free text: never copy them.
 * Per-export aliases preserve equality of two inscriptions without exporting
 * the player's words or using a reversible hash as a disguised identifier. */
export function exportTiandao(s: GameState) {
  const book = livesOf(s);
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
    },
  }));
  const students = book.students.map(pupil);
  const stories = (s.tiandao?.volumes ?? []).map(v => {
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
    return { arc, seen, status: !next ? 'finished' : currentLetter(s, v) ? 'ready' : 'waiting' };
  });
  return {
    format: 'TiandaoChronicle' as const, version: 1 as const,
    world: {
      life, year: worldYear(s), realm: REALMS[s.realmIndex]?.name, realmIndex: s.realmIndex,
      doctrine: doctrine(s.lifeDoctrine), temple: !!s.sect.name,
      towerPeak: s.towerPeakWave, manualFloor: s.lifeManualTowerWave, beatLuQingsong: s.lifeDefeatedMasters.includes('lu_qingsong'),
      paths: DAO_IDS.filter(id => s.daoTiers[id]).map(id => ({ name: DAO_LADDER[id].name, tier: s.daoTiers[id] })),
    },
    equipment: s.ownedRelics.filter(id => Object.hasOwn(RELIC_MAP, id) && !isSectRelicGifted(s, id)).map(id => ({
      name: RELIC_MAP[id].name, equipped: s.equippedRelics.includes(id), stars: s.relicStars[id] ?? 1,
      refinement: s.relicRefineLevels[id] ?? 0, inscription: INSCRIPTION_MAP[s.relicInscriptions[id]?.id]?.name,
      phantom: s.phantomRelicIds.includes(id), replica: s.starterReplicaIds.includes(id),
    })),
    recipes: signed(s).map(signature), students, history,
    earlierLives: s.reincarnationChronicle.filter(r => !history.some(h => h.life === r.lifeNumber)).map(r => ({
      life: r.lifeNumber, ending: r.ending, doctrine: doctrine(r.doctrine),
      realm: REALMS[r.peakRealmIndex]?.name, tower: r.peakTowerWave,
    })),
    stories, friends, seeds, triggered, pending,
  };
}
