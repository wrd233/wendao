const activeBattles = new Set<object>();

export function setBattleActive(battle: object, active: boolean) {
  if (active) activeBattles.add(battle);
  else activeBattles.delete(battle);
}

export const isBattleActive = () => activeBattles.size > 0;

// The field is still on screen while deciding whether to change kit or
// continue. The next floor must wait, but equipment is no longer locked.
const towerChoices = new Set<object>();
export function holdTowerFrontier(owner: object, held: boolean) {
  if (held) towerChoices.add(owner);
  else towerChoices.delete(owner);
}

export const isTowerPaused = () => isBattleActive() || towerChoices.size > 0;
