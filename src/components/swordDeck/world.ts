import { grantFirstProof } from '../../engine/daoMasteryEngine';
import { swordForms, swordSeals } from '../../engine/swordDeck/equipment';
import { PILL_MAP } from '../../data/pills';
import { STARTERS, CARDS } from '../../data/swordDeck/cards';
import { type GauntletBoonId } from '../../data/arena';
import { activeRelicInscription, phantomStage } from '../../engine/phantomEngine';
import { activeGearSets, effectiveRelics } from '../../engine/gearSetEngine';
import { daoTier, mainTechniqueCombos } from '../../engine/daoLadderEngine';
import { grimoireSeats, swordCombat } from '../../engine/swordDaoEngine';
import { prepareBattleMedicine } from '../../engine/battleMedicine';
import { closedDaoTrial, settleClosedDaoTrial, swordTombBoonChoices } from '../../engine/daoExamEngine';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { serializeSave } from '../../engine/saveEngine';
import { SAVE_KEY } from '../../saveKey';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import type { GameState } from '../../types/game';
import type { Battle, BattleOptions, CombatFormId, TombRun } from '../../engine/swordDeck/types';

export const exam = { kind: 'exam', dao: 'gear_soul' } as const;
export const tomb = { kind: 'tomb' } as const;
export const boonRelic: Record<GauntletBoonId, string> = {
  quick_skill: 'reed', stagger_execute: 'bell', low_hp_poise: 'bone', iron_lotus: 'mirror',
  dodge_phantom: 'quill', double_counter: 'knot', parry_heal: 'river', vampiric_blade: 'salve',
  crit_storm: 'bronze', rage_overflow: 'flint',
};

const potions: Record<string, string> = {
  battle_life: 'heal', battle_fury: 'might', battle_focus: 'draw',
  battle_pierce: 'energy', battle_wind: 'guard',
};

// A closed trial borrows the shape, not an inventory transaction. Resolve only
// the actual prepared medicine (including its trial bans and rarity aliases).
export function swordKit(s: GameState, form: CombatFormId, secondary: CombatFormId, annotations: CombatFormId[]) {
  const tier = daoTier(s, 'gear_soul');
  const access = swordForms(s);
  if (!access[form].learned) form = 'flying_sword';
  if (!access[secondary].learned) secondary = form;
  const { signatures, powers } = swordSeals(s);
  const active = effectiveRelics(s);
  const blades = [...new Set([s.natalWeaponId, s.equippedBySlot.weapon])].filter((id): id is string =>
    !!id && active.includes(id) && phantomStage(s, id) >= 3);
  const natal = blades.find(id => id === s.natalWeaponId);
  const sets = activeGearSets(s);
  const combat = swordCombat(s, sets);
  const spirits = [...new Set(blades.map(id => s.boundSwordSpirits[id]))]
    .filter(id => id && s.tamedSwordSpirits.includes(id) && (id !== 'breaker' || combat.breaker) &&
      (id !== 'lone' || active.length === 1)).slice(0, tier >= 6 ? 2 : Number(tier >= 3));
  const scrolls = [...new Set([
    ...s.equippedGrimoire.filter(id => s.swordGrimoire.includes(id)),
    ...annotations.filter(id => id === form || (tier >= 5 && id === secondary)),
  ])].slice(0, grimoireSeats(s));
  const locked = blades.some(id => Object.hasOwn(s.relicLockedAffix, id));
  const polished = blades.some(id => (s.relicRefineLevels[id] ?? 0) > 0 || s.relicAffixes[id]?.length);
  const affinity = Number(sets.some(set => set.four)) * 3 + Number(mainTechniqueCombos(s).length > 0) * 2;
  const stars = Math.max(0, ...blades.map(id => s.relicStars[id] ?? 0));
  const imprint = natal && activeRelicInscription(s, natal);
  const medicine = prepareBattleMedicine(s, () => 1).used.slice(0, tier >= 4 ? 2 : 1);
  return {
    signatures, powers, form, playerRank: Math.max(1, tier), secondary: tier >= 5 && secondary !== form ? secondary : undefined,
    maxHp: 80 + Math.min(9, Math.floor((s.realmIndex + stars) / 2)),
    openingBlock: Math.min(6, affinity + Number(natal !== undefined)), spirits, scrolls,
    lockId: tier >= 2 && locked ? 'sunder' : undefined,
    upgradeId: tier >= 2 && polished ? STARTERS[form].find(id => CARDS[id].form === form && CARDS[id].kind === 'core') : undefined,
    inscription: tier >= 4 && natal ? s.swordTrials.nineThunderRelics.includes(natal) ? 9 : imprint ? 3 : 0 : 0,
    soul: tier >= 4 && !!natal,
    potions: medicine.map(id => potions[PILL_MAP[id].basePillId ?? id]).filter(Boolean),
  } satisfies Partial<BattleOptions>;
}

export function openTomb(s: GameState) {
  return s.realmIndex >= 1;
}

export function worldReady(epoch: number) {
  const s = useWorldStore.getState();
  if (s.saveEpoch !== epoch || s.saveStatus === 'stale' || s.saveStatus === 'invalid' || isBattleActive() ||
      s.refiningTrial || s.refiningResult || s.tribulation || s.tribulationResult ||
      s.ascensionTrial || s.ascensionResult) return false;
  try { return localStorage.getItem(SAVE_KEY) === saveSession.original(); }
  catch { return false; }
}

type Ticket = { kind: 'exam' | 'tomb'; level: number; gap: number };
/** Same pure ticket resolver used by worldStore.createClosedDaoDuel. No second
 * DuelEngine, synthetic onEnd or assignment of proof tiers. The main snapshot
 * becomes visible only after the existing tab's save session accepts it. */
export function proofPatch(s: GameState, ticket: Ticket, battle: Battle) {
  const request = ticket.kind === 'exam' ? exam : tomb;
  const current = closedDaoTrial(s, request);
  const p = battle.proof;
  if (!current || battle.result !== 'won' || battle.mode !== request.kind || !p ||
      p.phase !== 2 || !p.hit || p.count < ticket.gap || p.gap !== ticket.gap ||
      current.terms.gap !== ticket.gap || (ticket.kind === 'tomb' ? current.stage !== ticket.level :
        current.tier !== ticket.level || battle.enemy.rank !== current.tier)) return null;
  return settleClosedDaoTrial(s, request, current, 'victory');
}

export function sealVictory(epoch: number, ticket: Ticket, b: Battle) {
  if (!worldReady(epoch)) return false;
  const current = useWorldStore.getState();
  const patch = proofPatch(current, ticket, b);
  if (!patch) return false;
  return writeVictory(current, patch);
}

function writeVictory(current: ReturnType<typeof useWorldStore.getState>, patch: Partial<GameState>) {
  const lastSavedAt = Date.now();
  const saveStatus = saveSession.write(serializeSave({ ...current, ...patch }, lastSavedAt));
  if (saveStatus !== 'ready') {
    useWorldStore.setState({ saveStatus });
    return false;
  }
  useWorldStore.setState({ ...patch, lastSavedAt, saveStatus });
  return true;
}

export function takeBoon(epoch: number, id: GauntletBoonId) {
  if (!worldReady(epoch)) return false;
  const s = useWorldStore.getState();
  if (!swordTombBoonChoices(s).includes(id) || !s.chooseSwordTombBoon(id)) return false;
  if (useWorldStore.getState().saveStatus === 'ready') return true;
  // This older action mutates before saveNow. Never leave an unsaved boon active.
  useWorldStore.setState({ swordTrials: s.swordTrials });
  return false;
}

// Commit the proof, permanent progress and consumables as one world snapshot.
// Only a live playing → won edge may enter this path. Replaying a checkpoint
// never calls it. A failed side-page write cannot repay a recorded victory.
export function commitSwordVictory(epoch: number, b: Battle, ticket?: Ticket, run?: TombRun) {
  if (b.result !== 'won' || !worldReady(epoch)) return null;
  const s = useWorldStore.getState();
  const patch: Partial<GameState> | null = ticket ? proofPatch(s, ticket, b) : {};
  if (!patch) return null;
  const t = { ...(patch.swordTrials ?? s.swordTrials) };
  let reward = '';
  if (b.mode === 'trial' && b.trial && !t.puzzlesCleared?.includes(b.trial)) {
    if (s.grandTowerScale === 600 && Number.isInteger(b.trial) && b.trial >= 1 && b.trial <= 5)
      Object.assign(patch, grantFirstProof(s, 'gear_soul', [String(b.trial)]));
    t.puzzlesCleared = [...(t.puzzlesCleared ?? []), b.trial];
    const stones = b.trial * 100;
    const essence = b.trial * 2;
    patch.spiritStones = s.spiritStones + stones;
    patch.relicEssence = (s.relicEssence ?? 0) + essence;
    reward = '飞剑伤害 +6% · 暴击率 +1.5% · 灵石 +' + stones + ' · 器魄 +' + essence;
  } else if (b.mode === 'exam' && s.realmIndex >= 4 && !t.examinersCleared?.includes(b.enemy.rank)) {
    t.examinersCleared = [...(t.examinersCleared ?? []), b.enemy.rank];
    reward = '暴击倍率 +0.08';
  } else if (b.mode === 'tomb' && run?.battle === b && openTomb(s)) {
    if (run.depth === 6 && run.floor > (t.shallowBestStage ?? 0)) {
      t.shallowBestStage = run.floor;
      reward = '飞剑攻速 +4% · 真伤穿透 +1%' + (run.floor === 6 ? ' · 飞剑 +1' : '');
    } else if (run.depth === 15 && run.floor === 15 && t.lastDeepRun !== b.seed) {
      t.lastDeepRun = b.seed;
      t.deepClearedCount = (t.deepClearedCount ?? 0) + 1;
      if (t.deepClearedCount === 1) reward = '飞剑伤害 ×1.15 · 破定、神通 ×1.1';
    }
  }
  if (!ticket && !reward && t.deepClearedCount === s.swordTrials.deepClearedCount) return { reward };
  return writeVictory(s, { ...patch, swordTrials: t }) ? { reward } : null;
}
