import type { GameState } from '../types/game';
import { HEART_DEMON_LIMITS, type IdleChestBankState, type IdleChestUnit } from '../data/grandTowerContract';
import { grandIdleEssencePerMin } from '../data/grandTower';
import { grandLootBox, readDemonPool, readHeartDemonSnapshot } from './heartDemonEngine';
import { hashFurnace } from './natalCraft/growth/furnaceKey';

export function createIdleChestBank(): IdleChestBankState {
  return { nextUnitSeq: 0, carrySec: 0, carryBaseStones: 0, sealedUnits: [], looseStones: 0, pendingEssence: 0 };
}

// Round dust only at the 300s boundary. Whole amounts paid to the wallet
// never erase a partial unit's base or consume a second random draw.
const whole = (value: number) => Math.floor(value + 1e-8);
const remainder = (value: number) => Math.max(0, value - whole(value));
// A binary fraction keeps sealed bonuses exactly additive across claim groups.
const quantize = (value: number) => Math.round(value * 2 ** 22) / 2 ** 22;

export function accrueIdleChestPatch(
  state: GameState,
  dtSec: number,
  stonesPerSec: number,
  essencePerSec: number,
  online = true,
): Partial<GameState> {
  if (state.grandTowerScale !== 600 || !(dtSec > 0) || !Number.isFinite(dtSec)) return {};
  const { claritySec } = readHeartDemonSnapshot(state);
  const pool = readDemonPool(state, dtSec);
  if (!(stonesPerSec > 0)) return { heartDemonPool: pool };
  const bank = { ...(state.idleChestBank ?? createIdleChestBank()) };
  const bonusSec = online ? Math.min(claritySec, dtSec) : 0;
  bank.looseStones += (dtSec + bonusSec * HEART_DEMON_LIMITS.clarityYieldBonus) * stonesPerSec;
  if (grandIdleEssencePerMin(state, state.bestTowerWave)) bank.pendingEssence += dtSec * essencePerSec;
  let left = dtSec;
  const sealed: IdleChestUnit[] = [];
  while (left > 0) {
    const take = Math.min(left, 300 - bank.carrySec);
    left -= take;
    bank.carrySec += take;
    bank.carryBaseStones += take * stonesPerSec;
    if (bank.carrySec < 300 - 1e-8) break;
    const seq = bank.nextUnitSeq++;
    const roll = hashFurnace(state.idleClock?.seed ?? 0, seq, 'idle') / 2 ** 32;
    const crit = roll < 0.06 ? 'double' : roll < 0.12 ? 'box' : 'none';
    const unit: IdleChestUnit = { seq, baseStones: quantize(bank.carryBaseStones), crit };
    if (crit === 'box')
      unit.box = grandLootBox(state, 'idle_fortune_box', Math.max(1, state.bestTowerWave), 'idle-' + seq);
    sealed.push(unit);
    bank.carryBaseStones = bank.carrySec = 0;
  }
  if (sealed.length) bank.sealedUnits = bank.sealedUnits.concat(sealed);
  return { idleChestBank: bank, heartDemonPool: pool };
}

export function previewIdleChest(state: GameState) {
  const bank = state.idleChestBank ?? createIdleChestBank();
  const bonusStones = bank.sealedUnits.reduce((n, u) => n + (u.crit === 'double' ? u.baseStones : 0), 0);
  const boxes = bank.sealedUnits.flatMap((u) => (u.box ? [u.box] : []));
  return {
    bonusStones,
    boxes,
    stones: whole(bank.looseStones + bonusStones),
    essence: whole(bank.pendingEssence),
    unitCount: bank.sealedUnits.length,
    carrySec: bank.carrySec,
    carryBaseStones: bank.carryBaseStones,
  };
}

// Foreground and offline ticks auto-pay principal. The explicit claim additionally
// releases the sealed surprises, including those for a previously paid principal.
export function claimIdleChestPatch(state: GameState, principalOnly = false): Partial<GameState> {
  const bank = state.idleChestBank;
  if (state.grandTowerScale !== 600 || !bank) return {};
  const { bonusStones, boxes } = principalOnly ? { bonusStones: 0, boxes: [] } : previewIdleChest(state);
  const due = bank.looseStones + bonusStones;
  const patch: Partial<GameState> = {
    spiritStones: state.spiritStones + whole(due),
    relicEssence: state.relicEssence + whole(bank.pendingEssence),
    idleChestBank: {
      ...bank,
      looseStones: remainder(due),
      pendingEssence: remainder(bank.pendingEssence),
      sealedUnits: principalOnly ? bank.sealedUnits : [],
    },
  };
  if (boxes.length) {
    const pool = readDemonPool(state);
    patch.heartDemonPool = { ...pool, pendingBoxes: pool.pendingBoxes.concat(boxes) };
  }
  return patch;
}
