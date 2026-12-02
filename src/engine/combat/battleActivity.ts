const activeBattles = new Set<object>();

export function setBattleActive(battle: object, active: boolean) {
  if (active) activeBattles.add(battle);
  else activeBattles.delete(battle);
}

export const isBattleActive = () => activeBattles.size > 0;
