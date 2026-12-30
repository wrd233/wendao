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
      if (!alchemy.autoCraft) return '自动续炼已关 · 现有丹药安全留在玉瓶';
      const fire = alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined;
      if (!canAutoWarm(alchemy, fire)) return '自动续炼暂停 · 需选普通丹方、文火并卸下异火';
      const recipe = PILL_MAP[alchemy.selectedRecipeId];
      const stock = furnaceStock(recipe, state.herbs, alchemyPrivileges(state).saveHerb);
      return recipe.name + (stock.batches ? ' · 药足，自动连炼中' : ' · 缺药，等待灵田收草');
    }
    case 'cave_world': {
      const fields = state.caveGrid.flat().filter(cell => cell.farm).length;
      return fields ? `${fields} 块灵田种植中 · 成熟自动入库` : '洞府建筑正常产气 · 灵田还没播种';
    }
    case 'market_tycoon': return `黑市已锁定 ${lockedBazaarSlots(state.bazaar)} 件货 · 刷新与离线都不会丢`;
    case 'sect_court': return state.sect.name ? `门下 ${state.sect.disciples.length} 位弟子 · 已占 ${state.sect.controlledVeins.length} 条灵脉` : '分身按派遣岗位后台打工，游历信随时可领';
    case 'talent_sovereign': {
      const {remaining} = starIdleStatus(state);
      return remaining > 0 ? `挂机观星还能白领 ${remaining} 点悟道点` : '本境挂机悟道点已满 · 余出自动转星辉';
    }
    case 'meridian_innate': return state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state,'primordial_memory') > 0
      ? '后台聚气并自动帮你冲开基础穴位' : '后台持续聚气 · 穴位由你手动挑选冲开';
  }
}
