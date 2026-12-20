import {
  DISCIPLE_TRAITS, FAITH_CAP, FIRST_SECT_VEIN, MAX_FREE_RECRUIT_REFRESHES, SECT_RIVALS, SECT_TACTICS, SPIRIT_ROOTS, VEIN_MAP, type SectStratagem,
} from '../data/sect';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { RTS_ARCHETYPE_DOCTRINE, RTS_ROOT_DOCTRINE } from '../data/sectRts';
import { isRelicSignatureForDoctrine } from '../data/sectSignatures';
import type { GameState } from '../types/game';
import type { Disciple, SectBout, SectExchangeBreakdown, SectRoot, SectSupply, SectTactic, SectTournament } from '../types/longLife';
import { daoTier } from './daoLadderEngine';
import { personallyHeldVeins } from './sectLegacyEngine';
import { disciplePower, isInnerDisciple } from './sectEngine';
import { canPersonallyContestVein, hasVeinChallenge, settleSectVeinConquest } from './sectRtsBridge';
import { sectSupplyUses, sectTacticalBudget, sectTeamBonus, spendSectSupplies } from './sectTeachingEngine';

export const ROOT_COUNTER: Record<SectRoot, SectRoot> = { metal: 'wood', wood: 'earth', earth: 'water', water: 'fire', fire: 'metal' };
const ROOT_ORDER: SectRoot[] = ['metal', 'water', 'wood', 'fire', 'earth'];
const TACTIC_ORDER: SectTactic[] = ['press', 'guard', 'feint'];
export const TOURNAMENT_ROUND_POWER = {
  regular: [1150, 1450, 1700],
  champion: [2250, 2550, 2900],
} as const;
const REGULAR_POWER = TOURNAMENT_ROUND_POWER.regular;
const CHAMPION_POWER = TOURNAMENT_ROUND_POWER.champion;

export function sectElementPairRelation(playerRoot: SectRoot, enemyRoot: SectRoot): 1 | 0 | -1 {
  if (ROOT_COUNTER[playerRoot] === enemyRoot) return 1;
  if (ROOT_COUNTER[enemyRoot] === playerRoot) return -1;
  return 0;
}

export interface SectOpponentStance {
  revealed: boolean;
  revealReason?: string;
  exact?: SectTactic;
  candidates: readonly [SectTactic, SectTactic];
  excluded: SectTactic;
}

export function sectOpponentStance(
  state: GameState,
  meet: SectTournament,
  lineup: readonly Disciple[],
): SectOpponentStance {
  const opponent = sectBoutOpponent(meet);
  const bout = meet.bout;
  const hasSpiritEye = bout?.hasSpiritEye || lineup.some((d) => d.trait === 'spirit_eye');
  const playerPower = bout
    ? bout.power
    : lineup.length > 0
      ? lineup.reduce((sum, d) => sum + disciplePower(d, state.discipleTraining[d.id]), 0) / lineup.length
      : 0;
  const powerReveal = playerPower >= opponent.power * 1.15;
  const tierReveal = daoTier(state, 'sect_court') >= 5 && meet.results.length === 2;
  const revealed = hasSpiritEye || powerReveal || tierReveal;
  const revealReason = hasSpiritEye ? '照魂灵瞳窥破' : powerReveal ? '战力压制看破' : tierReveal ? '宗五决胜洞察' : undefined;

  const others = TACTIC_ORDER.filter((t) => t !== opponent.tactic);
  const turn = bout?.exchanges.length ?? 0;
  const excludeIdx = (meet.round + meet.results.length + turn) % 2;
  const excluded = others[excludeIdx];
  const partner = others[1 - excludeIdx];
  const candidates: [SectTactic, SectTactic] = (turn + meet.round) % 2 === 0
    ? [opponent.tactic, partner]
    : [partner, opponent.tactic];

  return {
    revealed,
    revealReason,
    exact: revealed ? opponent.tactic : undefined,
    candidates,
    excluded,
  };
}

export function sectStakeChoices(state: GameState) {
  return personallyHeldVeins(state).filter((id) => VEIN_MAP[id].tier <= 2 && id !== FIRST_SECT_VEIN &&
    id !== state.hereditaryVeinId);
}

export function sectEntrants(state: GameState) {
  return state.sect.disciples.filter((d) => isInnerDisciple(d) && state.sect.expedition?.discipleId !== d.id);
}

export function canStartSectTournament(state: GameState, kind: SectTournament['kind'], veinId: string | null) {
  if (!state.sect.name || state.realmIndex < 6 || state.sectTournament?.status === 'active') return false;
  const tier = daoTier(state, 'sect_court');
  const entrants = sectEntrants(state);
  if (kind === 'challenge') {
    return tier >= 2 && !!veinId && entrants.length > 0 && hasVeinChallenge(veinId) && canPersonallyContestVein(state, veinId);
  }
  return tier >= 3 && entrants.length >= 3 && entrants.some(({ id }) => id === state.chiefDiscipleId) &&
    (!veinId || sectStakeChoices(state).includes(veinId)) &&
    (kind === 'regular' || tier >= 6 && !!state.daoEvidence.sectTournamentWon);
}

export function createSectTournament(kind: SectTournament['kind'], veinId: string | null): SectTournament {
  return { kind, veinId, round: 0, results: [], bout: null, lastBout: null, status: 'active' };
}

export function sectTeamAura(state: GameState, team: Disciple[]) {
  if (team.length !== 3) return null;
  const tags = team.flatMap(({ root, trait, id }) => {
    const ancestor = state.sectSteles.find(({ id: steleId }) => steleId === state.sectTeaching[id]?.art?.steleId);
    return [...new Set([root, trait, ancestor?.traits[0]].filter((tag): tag is string => !!tag))];
  });
  const shared = tags.find((tag, index) => tags.indexOf(tag) < index);
  if (!shared) return null;
  return DISCIPLE_TRAITS[shared]?.name ?? SPIRIT_ROOTS[shared as SectRoot].name;
}

export function sectArtTactic(state: GameState, id: number) {
  const art = state.sectTeaching[id]?.art;
  if (!art) return null;
  const archetype = TECHNIQUE_MAP[art.techniqueId].archetype;
  return archetype === 'formation' ? 'guard' :
    archetype === 'sword' || archetype === 'thunder' ? 'press' : 'feint';
}

export function sectBoutOpponent(meet: SectTournament) {
  const { kind, round, results, bout } = meet;
  const turn = bout?.exchanges.length ?? 0;
  const stage = round + results.length + Number(kind === 'champion');
  const name = kind === 'challenge' ? VEIN_MAP[meet.veinId!].name + '守将' : SECT_RIVALS[kind][round];
  const count = results.length === 1 ? 3 : 1;
  return {
    name,
    power: (kind === 'challenge' ? VEIN_MAP[meet.veinId!].defense : (kind === 'champion' ? CHAMPION_POWER : REGULAR_POWER)[round]) *
      (1 + .04 * results.length),
    roots: Array.from({ length: count }, (_, index) => ROOT_ORDER[(stage + index + turn) % ROOT_ORDER.length]),
    tactic: TACTIC_ORDER[(stage + turn * 2) % TACTIC_ORDER.length],
  };
}

export function prepareSectBout(state: GameState, meet: SectTournament, entrants: Disciple[]) {
  const supplies: SectSupply[] = [];
  const scores = entrants.map(({ id }) => {
    const choice = state.sectTeaching[id]?.supply;
    const supply = choice && sectSupplyUses(state, choice) > supplies.filter(({ id }) => id === choice.id).length ? choice : undefined;
    if (supply) supplies.push(supply);
    return sectTacticalBudget(state, id, supply).solo;
  });
  const aura = sectTeamAura(state, entrants);
  const signatureNames: string[] = [];
  for (const disciple of entrants) {
    const lesson = state.sectTeaching[disciple.id];
    if (!lesson?.relicId) continue;
    const doctrine = lesson.art
      ? RTS_ARCHETYPE_DOCTRINE[TECHNIQUE_MAP[lesson.art.techniqueId].archetype]
      : RTS_ROOT_DOCTRINE[disciple.root as SectRoot];
    if (isRelicSignatureForDoctrine(lesson.relicId, doctrine)) {
      signatureNames.push(RELIC_MAP[lesson.relicId].name);
    }
  }
  const bout: SectBout = {
    names: entrants.map(({ name }) => name),
    roots: entrants.map(({ root }) => root as SectRoot),
    power: entrants.reduce((sum, disciple) => sum + disciplePower(disciple, state.discipleTraining[disciple.id]), 0) / entrants.length,
    bonus: entrants.length === 3 ? sectTeamBonus(scores) : scores[0],
    artTactic: sectArtTactic(state, entrants[0].id), aura, exchanges: [],
    signatureBonus: signatureNames.length > 0 ? 0.03 : 0,
    signatureNames,
    hasSpiritEye: entrants.some((d) => d.trait === 'spirit_eye'),
  };
  return { ...spendSectSupplies(state, supplies), sectTournament: { ...meet, bout } };
}

export function settleSectExchange(state: GameState, meet: SectTournament, tactic: SectTactic, stratagem: SectStratagem) {
  const bout = meet.bout!;
  const opponent = sectBoutOpponent(meet);
  const deciding = meet.results.length === 2;
  const naturalCounter = SECT_TACTICS[tactic].beats === opponent.tactic ? 1 : SECT_TACTICS[opponent.tactic].beats === tactic ? -1 : 0;
  const artCounter = deciding && stratagem === 'art' && naturalCounter < 1 && bout.artTactic && SECT_TACTICS[bout.artTactic].beats === opponent.tactic;
  const counter = artCounter ? 1 : naturalCounter;
  const element = bout.roots.reduce((sum, root, index) => {
    const enemy = opponent.roots[index];
    return sum + Number(ROOT_COUNTER[root] === enemy) - Number(ROOT_COUNTER[enemy] === root);
  }, 0) / bout.roots.length;
  const tacticImpact = deciding && stratagem === 'counter' ? .26 : .22;
  const elementImpact = deciding && stratagem === 'harmony' ? .13 : .06;
  const baseline = Math.min(1.12, Math.max(.86, bout.power / opponent.power));
  const powerDelta = baseline - 1;
  const bonusDelta = baseline * bout.bonus;
  const tacticDelta = tacticImpact * counter;
  const elementDelta = elementImpact * element;
  const auraDelta = bout.aura ? .04 : 0;
  const signatureDelta = bout.signatureBonus ?? 0;
  const margin = powerDelta + bonusDelta + tacticDelta + elementDelta + auraDelta + signatureDelta;
  const exchangeWon = margin > 0;
  const lastExchange: SectExchangeBreakdown = {
    turn: bout.exchanges.length + 1,
    playerTactic: tactic,
    enemyTactic: opponent.tactic,
    won: exchangeWon,
    margin,
    powerDelta,
    bonusDelta,
    tacticDelta,
    elementDelta,
    auraDelta,
    signatureDelta,
    ...(artCounter ? { artSaved: true } : {}),
  };
  const exchanges = [...bout.exchanges, exchangeWon];
  const wins = exchanges.filter(Boolean).length;
  const losses = exchanges.length - wins;
  if (wins < 2 && losses < 2) return { sectTournament: { ...meet, bout: { ...bout, exchanges, lastExchange } } };

  const won = wins === 2;
  const results = [...meet.results, won];
  const next = { ...meet, results, bout: null, lastBout: { won, margin, lastExchange } };
  if (meet.kind === 'challenge') {
    return {
      ...(won && canPersonallyContestVein(state, meet.veinId!) ? settleSectVeinConquest(state, meet.veinId!) : {}),
      sectTournament: { ...next, status: won ? 'won' as const : 'lost' as const },
    };
  }
  const roundWins = results.filter(Boolean).length;
  if (roundWins === 2 && meet.round < 2) return { sectTournament: { ...next, round: meet.round + 1, results: [] } };
  if (roundWins < 2 && results.length - roundWins < 2) return { sectTournament: next };
  return finishMeet(state, next, roundWins === 2);
}

export function finishMeet(state: GameState, meet: SectTournament, won: boolean): Partial<GameState> {
  const sectTournament = { ...meet, bout: null, status: won ? 'won' as const : 'lost' as const };
  if (won) {
    const nextRefresh = state.sect.freeRecruitRefreshes !== undefined
      ? { freeRecruitRefreshes: Math.min(MAX_FREE_RECRUIT_REFRESHES, state.sect.freeRecruitRefreshes + 1) }
      : {};
    return { sectTournament, sect: { ...state.sect, ...nextRefresh, faith: Math.min(FAITH_CAP, state.sect.faith + (meet.kind === 'champion' ? 3000 : 1200)) },
      daoEvidence: { ...state.daoEvidence, ...(meet.kind === 'champion' ? { sectChampionshipWon: true } : { sectTournamentWon: true }) } };
  }
  const veinId = meet.kind === 'challenge' ? null : meet.veinId;
  if (!veinId || !sectStakeChoices(state).includes(veinId)) return { sectTournament };
  return { sectTournament, sect: { ...state.sect, controlledVeins: state.sect.controlledVeins.filter((id) => id !== veinId) },
    ...(state.sectInvasion?.veinId === veinId ? { sectInvasion: null } : {}) };
}
