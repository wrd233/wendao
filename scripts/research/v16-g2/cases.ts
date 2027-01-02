// Local QA only. Give a synthetic V22 sample a valid squad, using the engine's seat count.
import { grantGuardianCopy, readStarGuardians, unlockedGuardianSlots } from '../../../src/engine/starGuardians/engine';
import type { GameState } from '../../../src/types/game';
import type { GuardianId } from '../../../src/data/starGuardians';

export function prepare(state: GameState, which: string) {
  let sg = readStarGuardians(state);
  const seats = unlockedGuardianSlots(state);
  if (which === 'open' || which === 'full') {
    const party: GuardianId[] = ['long_gong','chen_yi','wu_yong','bo_qing'];
    const used = party.slice(0, which === 'full' ? seats : 1);
    for (const id of used) sg = grantGuardianCopy(sg, id).sg;
    sg.activeSquad = used;
    sg.firstBond = ['long_gong','lu_weiyin'];
    sg.pity.standardPity = 29;
    sg.pity.totalCalls = 29;
    sg.pity.standardTenPity = 9;
  } else if (which === 'exchange') {
    sg.materials.starShards = 600;
  } else if (which === 'repeat') {
    sg = grantGuardianCopy(sg,'lu_weiyin').sg;
    sg.activeSquad = ['lu_weiyin'];
    sg.pity.standardPity = 29;
    sg.pity.totalCalls = 29;
  } else if (which !== 'plain') throw Error(which);
  state.starterGuardianPicked = true;
  sg.starterGiftClaimed = true;
  state.starGuardians = sg;
  state.immortalSeekTokens = 23;
  return seats;
}

import { projectLifetime, readLifetime } from '../../../src/engine/natalCraft/lifetime/core';
export function pair(state: GameState) {
  const book = readLifetime(state);
  const item = book.items.find(i => i.id === book.slots.weapon)!;
  item.enhance = 12;
  book.items.push({...item, id:'r_candidate_cleaver', species:'relic_iron_cleaver',form:'relic_iron_cleaver',stars:1,enhance:0});
  state.ownedRelics.push('relic_iron_cleaver');
  Object.assign(state, projectLifetime(state, book));
}
