import { nextSecondQi } from './progressionEngine';
import { HERB_MAP } from '../data/herbs';
import { FIRE_MODES, PILL_MAP } from '../data/pills';
import type { GameState, SystemId } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { alchemyPrivileges, canAutoWarm, furnaceStock, warmSeconds } from './alchemyEngine';
import type { CaveEvalSummary } from './caveGrid';
import { alchemyFireUnlocked } from './progressionUnlocks';
import { equipmentDisclosure } from './equipmentDisclosure';
import { starIdleStatus } from './talentEngine';
import { sideStoneCap } from './offlineEngine';
import { economySideRoutes, towerAutoRates } from './towerAutoEngine';

export function specialtyInventory(state: GameState, stats: DerivedStats, cave: CaveEvalSummary) {
  const open = (system: SystemId) => state.unlockedSystems.includes(system);
  const tower = towerAutoRates(state, economySideRoutes(state, cave.totalStonesPerSec));
  const cavePaid = Math.min(cave.totalStonesPerSec, sideStoneCap(state));
  const herbs = state.caveGrid.flat().reduce((total, cell) => {
    const herb = cell.farm?.herbId && HERB_MAP[cell.farm.herbId];
    return herb ? total + stats.herbGrowthSpeed * cave.cells[cell.row][cell.col].efficiencyMult *
      (stats.lawRules?.cropCopies ?? 1) / herb.growthSec : total;
  }, tower.herbs);
  const fire = alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined;
  const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
  const warm = FIRE_MODES.gentle;
  const autoBrew = open('alchemy') && state.alchemy.autoCraft && canAutoWarm(state.alchemy, fire);
  const stock = furnaceStock(recipe, state.herbs, alchemyPrivileges(state).saveHerb);
  const batch = state.alchemy.batch;
  const brewing = batch ? '本炉余 ' + Math.ceil(batch.durationSec - batch.elapsedSec) + ' 秒' : '';
  const continuous = autoBrew && stock.batches > 0 && (!batch || batch.autoWarm);
  const { interval, remaining } = starIdleStatus(state);
  const total = (items: Record<string, number>) => Object.values(items).reduce((sum, count) => sum + count, 0);
  const card = (name: string, count: number, source: string, usage: string, jump: SystemId, rate: number) =>
    ({ name, count, source, usage, jump: open(jump) ? jump : undefined, rate });
  return [
    card('灵气', state.qi, '吐纳与洞府聚灵', '冲穴、破境与阵盘升阶', 'meridian', nextSecondQi(state, stats.qiPerSec)),
    ...((open('combat') || state.spiritStones > 0 || state.realmIndex >= 1) ?
      [card('灵石', state.spiritStones, '锁妖塔与洞府产石', open('market') ? '兴建洞府或购入仙坊奇货' : open('cave') ? '兴建洞府' : '备作筑基所需', open('market') ? 'market' : open('cave') ? 'cave' : 'combat', tower.stones + cavePaid)] : []),
    ...(open('cave') ? [card('灵草', total(state.herbs), '灵田收成与塔中挂机', open('alchemy') ? '入炉炼丹' : '预备炼丹材料',
      open('alchemy') ? 'alchemy' : 'cave', herbs)] : []),
    ...(open('alchemy') ? [card('丹药', total(state.pills), [brewing, autoBrew ?
      stock.batches ? '在线温炼' : '缺灵草，无法续炉' : '不自动续炉'].filter(Boolean).join(' · '), '服用助修，备丹入战', 'alchemy',
      continuous ? (1 + Math.min(1, warm.extraYield + cave.doublePillChance)) / warmSeconds(stats.furnaceSpeed) : 0)] : []),
    ...(equipmentDisclosure(state).showEssenceCurrency ? [card('器魄', state.relicEssence, '铸剑炉炼化闲置兵刃、首通妖王所得', '用于藏剑阁兵刃升星破限', 'gear', tower.essence + (cave.totalStonesPerSec - cavePaid) / 80)] : []),
    ...(open('talents') ? [card('悟道点', state.talentPoints, '星盘静悟与过塔', '点亮问道星印', 'talents', remaining > 0 ? 1 / interval : 0)] : []),
  ];
}
