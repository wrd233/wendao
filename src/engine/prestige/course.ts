import { DAO_UPGRADE_MAP, daoUpgradeCost } from '../../data/destinies';
import { computeAttributeBasis } from '../attributeEngine';
import { evaluateGameCave } from '../caveGrid';
import type { GameState } from '../../types/game';

export type Shore = 'river' | 'sky';

/** A previous ascension keeps the upper court accessible, not dominant.
 * Intent survives closing a sheet, never the change to a new life. */
export function ferryCourse(
  tier: 1 | 2 | 3,
  ascended: boolean,
  drawing: boolean,
  intent?: Shore,
  sheet?: string | null,
  anchor?: string,
): Shore | 'stars' {
  if (drawing) return 'stars';
  if (tier < 3 && !ascended) return 'river';
  if (sheet?.startsWith('prestige:ascension:')) return 'sky';
  if (sheet?.startsWith('prestige:') && sheet !== 'prestige:intro') return 'river';
  if (intent) return intent;
  if (anchor === 'prestige-rebirth' || anchor === 'rebirth-preview') return 'river';
  return tier === 3 ? 'sky' : 'river';
}

/** Choices are alternatives, not simultaneous purchases or automatic grants. */
export function fruitProspects(state: Pick<GameState, 'daoFruits' | 'daoUpgrades'>, gain: number) {
  return ['dao_qi_mult', 'dao_auto_meridian', 'dao_cave_blueprint'].map(id => {
    const item = DAO_UPGRADE_MAP[id];
    const level = state.daoUpgrades[id] ?? 0;
    const paid = level >= item.maxLevel;
    const cost = paid ? 0 : daoUpgradeCost(item, level);
    return { id, name: item.name, level, paid, cost, need: Math.max(0, cost - (state.daoFruits + gain)) };
  });
}

/** Read the same individual bonuses the engine uses. The old catalogue
 * labels describe former fixed-rate upgrades, not the current curve. */
export function orchardEffect(state: GameState, id: string) {
  const row = id === 'dao_qi_mult' ? ['dao_qi', '聚气']
    : id === 'dao_sword_mult' ? ['dao_sw', '飞剑与阵光']
    : id === 'dao_spirit_cap' ? ['dao_sp', '神识上限'] : null;
  if (!row) return null;
  const cave = evaluateGameCave(state);
  const [modifier, label] = row;
  const level = state.daoUpgrades[id] ?? 0;
  const read = (s: GameState) => {
    const flat = id === 'dao_spirit_cap';
    const found = computeAttributeBasis(s, cave).modifiers.find(m => m.id === modifier);
    const value = found?.value ?? (flat ? 0 : 1);
    return (flat ? '+' : '×') + Number(value.toFixed(3));
  };
  return {
    label,
    current: read(state),
    next: level >= DAO_UPGRADE_MAP[id].maxLevel ? null
      : read({ ...state, daoUpgrades: { ...state.daoUpgrades, [id]: level + 1 } }),
  };
}
