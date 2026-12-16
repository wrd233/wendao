import { MAHAYANA_REALM_INDEX } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { ASCENSION_RITE } from '../../data/ascension';
import type { AscensionTrial } from '../../types/longLife';
import type { PowerMode } from '../../utils/powerProfile';
import { strikeDuration, TRIBULATION_GUARD_WINDOW } from '../tribulationEngine';

/** Read the saved clock, not a local countdown. A restored lastHit is history,
 * never a second strike. Power settings affect paint only. */
export function skyBeat(trial: Readonly<AscensionTrial>, spirit: number, cost: number,
  power: PowerMode = 'rich', enteredAt = trial.strike) {
  const duration = strikeDuration(trial.strike);
  const open = trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW;
  const free = open && !trial.guard;
  return {
    strike: trial.strike + 1,
    phase: ASCENSION_RITE.phases[Math.floor(trial.strike / 3)],
    charge: Math.max(0, Math.min(1, 1 - trial.strikeTimeLeft / duration)),
    threshold: 1 - TRIBULATION_GUARD_WINDOW / duration,
    hp: trial.hp / trial.maxHp,
    lastHit: trial.lastHit,
    impact: power === 'rich' && trial.strike > enteredAt && !!trial.lastHit,
    open,
    guard: trial.guard,
    can: {
      spirit: free && spirit >= cost,
      relic: free && trial.relicCharges > 0,
      law: free && trial.lawCharges > 0,
    },
  };
}

/** Choosing an heirloom normally clears a competing bequest immediately.
 * Keep that decision at the ferry. Ascension itself is not a bequest. */
export function skyLegacy(s: Pick<GameState, 'lives' | 'realmIndex' | 'realmSubStage'>) {
  const plan = s.lives?.plan;
  const gift = plan?.gift;
  const recipient = gift && s.lives?.students.find(p => p.id === gift.id);
  return {
    mayAscend: s.realmIndex === MAHAYANA_REALM_INDEX && s.realmSubStage === 2,
    hasPlan: !!(gift || plan?.cave || plan?.sect || plan?.recipe),
    reserved: gift?.item,
    promise: gift ? `${RELIC_MAP[gift.item]?.name ?? '此物'}已许给${recipient?.name ?? '门下'}。` : '',
  };
}
