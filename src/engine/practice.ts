import { immortalTalentRank } from '../data/ascension';
import { PILL_MAP } from '../data/pills';
import type { GameState, SingularityId } from '../types/game';
import { alchemyPrivileges, canAutoWarm, furnaceStock } from './alchemyEngine';
import { lockedBazaarSlots } from './bazaarEngine';
import { alchemyFireUnlocked } from './progressionUnlocks';
import { starIdleStatus } from './talentEngine';

export function towerOutlook(state: GameState) {
  const wave = Math.min(state.imprintedSweepWave, state.bestTowerWave);
  const auto = state.towerAuto;
  const push = !state.bestTowerWave ? '过首层可离塔挂机' : !auto.enabled ? '离塔挂机已关' :
    auto.mode === 'farm' ? '离塔驻守' : '离塔续推';
  return push + ' · ' + (wave ? `闭关扫荡第 ${wave} 层` : state.bestTowerWave ? '首次拓印后才有闭关扫荡' : '尚无扫荡纪录');
}

// Only describe the existing simulation. No awards or mutations on navigation.
export function practiceStatus(state: GameState, id: SingularityId): string {
  switch (id) {
    case 'gear_soul': return towerOutlook(state);
    case 'alchemy_sage': {
      const { alchemy } = state;
      if (!alchemy.autoCraft) return '续炉已关 · 现有丹药留在玉瓶';
      const fire = alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined;
      if (!canAutoWarm(alchemy, fire)) return '续炉暂停 · 需普通丹方、文火且未装异火';
      const recipe = PILL_MAP[alchemy.selectedRecipeId];
      const stock = furnaceStock(recipe, state.herbs, alchemyPrivileges(state).saveHerb);
      return recipe.name + (stock.batches ? ' · 药足时自动耗材续炉' : ' · 缺药，暂不能续炉');
    }
    case 'cave_world': {
      const fields = state.caveGrid.flat().filter(cell => cell.farm).length;
      return fields ? `${fields} 处灵田在种 · 成熟自动入库` : '已布建筑自行运转 · 灵田待播种';
    }
    case 'market_tycoon': return `已锁 ${lockedBazaarSlots(state.bazaar)} 件 · 锁定跨刷新保留`;
    case 'sect_court': return state.sect.name ? `${state.sect.disciples.length} 位弟子 · 已据 ${state.sect.controlledVeins.length} 脉` : '分身按派遣岗位历练，信札可回看';
    case 'talent_sovereign': {
      const {remaining} = starIdleStatus(state);
      return remaining > 0 ? `静悟还可得 ${remaining} 点 · 留待择星` : '静悟点已满 · 余悟积为星辉';
    }
    case 'meridian_innate': return state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state,'primordial_memory') > 0
      ? '聚气持续 · 自动冲开基础穴位' : '自行聚气 · 冲穴由你决定';
  }
}
