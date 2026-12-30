import { activeGearSets } from '../../gearSetEngine';
import { relicSpiritLevel } from '../../progressionEngine';
import { natalForgeTier,techniqueMasteryInfo } from './masteryFacts';
import { RELIC_MAP,TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import { NATAL_UNLOCK_REALM,NATAL_FORGE_TIERS,activeTechniqueCombos } from '../../../data/gearDepth';
import type { GameState } from '../../../types/game';

// A late equipment-sheet projection; no call to the world or progression engines.
export function isActiveNatalWeapon(state: Pick<GameState, 'natalWeaponId' | 'equippedRelics'>, relicId: string) {
  return state.natalWeaponId === relicId && state.equippedRelics.includes(relicId);
}

export function gearFocusSummary(state: GameState) {
  const path = state.gearFocusPath ?? 'solo';
  if (path === 'solo') {
    const id = state.natalWeaponId;
    if (!id) return { label: state.realmIndex < NATAL_UNLOCK_REALM ? '筑基圆满启本命道兵' : '请从已穿戴法宝立本命道兵', ratio: 0, ready: false };
    const tier = natalForgeTier(state, id);
    const stars = state.relicStars[id] ?? 1;
    const spiritLv = relicSpiritLevel(state.relicSpiritExp[id] ?? 0);
    const mythicAffixes = (state.relicAffixes[id] ?? []).filter((a) => a.grade === 2).length;
    const secondary = Math.max(stars / 5, spiritLv / 6, mythicAffixes / 2);
    const ratio = Math.min(1, (tier / 3 + Math.min(1, secondary)) / 2);
    return {
      label: `${RELIC_MAP[id]?.name ?? '本命'} · ${NATAL_FORGE_TIERS[tier].name} (${tier}/3阶)`,
      ratio,
      ready: tier >= 3 && secondary >= 1,
    };
  }
  if (path === 'set') {
    const sets = activeGearSets(state);
    const best = sets.sort((a, b) => b.count - a.count)[0];
    if (!best) return { label: '尚未激活套装（金丹起启套装共鸣）', ratio: 0, ready: false };
    const ratio = Math.min(1, best.count / 4);
    return { label: `${best.name}套 · ${best.count}/4 件${best.four ? '（四件成阵）' : ''}`, ratio, ready: best.four };
  }
  const mainId = state.mainTechniqueId && state.unlockedTechniques.includes(state.mainTechniqueId)
    ? state.mainTechniqueId : state.equippedTechniques[0];
  if (!mainId) return { label: '尚未选定主修绝学', ratio: 0, ready: false };
  const info = techniqueMasteryInfo(state, mainId);
  const combos = activeTechniqueCombos(state.equippedTechniques).length;
  return {
    label: `主修 ${TECHNIQUE_MAP[mainId]?.name ?? ''} · ${info.name}(${info.rank}/5) · 合击 ${combos}`,
    ratio: Math.min(1, ((info.rank - 1) / 4 + Math.min(1, combos)) / 2),
    ready: info.rank >= 5 && combos >= 1,
  };
}
