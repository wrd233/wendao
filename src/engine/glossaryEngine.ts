import { overflowQiAmount, totalLongevityChests } from './glossaryCounters';
import { nextSecondQi } from './progressionEngine';
import { GLOSSARY, type GlossaryEntry, type GlossaryId } from '../data/glossary';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../data/longevity';
import type { CaveEvalSummary } from './caveGrid';
import type { GameState, SystemId } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { formatDuration, formatNumber } from '../utils/format';
import { SYSTEM_LABELS } from '../data/systems';

export { SYSTEM_LABELS };

export interface GlossaryToken {
  text: string;
  entry?: GlossaryEntry;
}

const ORDERED_ENTRIES: readonly GlossaryEntry[] = (Object.values(GLOSSARY) as GlossaryEntry[])
  .sort((a, b) => b.term.length - a.term.length);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const TERM_MAP = new Map<string, GlossaryEntry>(ORDERED_ENTRIES.map((entry) => [entry.term, entry]));
const TERM_REGEX = new RegExp(`(${ORDERED_ENTRIES.map((entry) => escapeRegex(entry.term)).join('|')})`, 'g');

export function tokenizeGlossaryText(text: string, excludeId?: GlossaryId): GlossaryToken[] {
  if (!text) return [];
  const tokens: GlossaryToken[] = [];
  let cursor = 0;
  TERM_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = TERM_REGEX.exec(text)) !== null) {
    const start = match.index;
    const matched = match[0];
    const entry = TERM_MAP.get(matched);
    if (!entry || entry.id === excludeId) continue;
    if (start > cursor) {
      tokens.push({ text: text.slice(cursor, start) });
    }
    tokens.push({ text: matched, entry });
    cursor = start + matched.length;
  }

  if (cursor < text.length) {
    tokens.push({ text: text.slice(cursor) });
  }
  return tokens;
}

export { overflowQiAmount, totalLongevityChests };

export function readGlossaryStatus(
  state: GameState,
  stats: DerivedStats,
  cave: CaveEvalSummary,
  entry: GlossaryEntry,
): string | null {
  return readGlossaryBadge(state, entry, { stats, cave });
}

export function readGlossaryBadge(
  state: GameState,
  entry: GlossaryEntry,
  context: { readonly stats: DerivedStats; readonly cave: CaveEvalSummary },
): string | null {
  const key = entry.readingKey;
  if (!key) return null;

  switch (key) {
    case 'qiPower': case 'physique': case 'swordDao': case 'fortune': case 'karmaBane':
      return `当前 ${formatNumber(context.stats.attributes[key].value)}`;
    case 'spiritSense':
      return `强度 ${formatNumber(context.stats.attributes.spiritSense.value)} · 可用 ${formatNumber(state.spirit)}`;
    case 'spiritStones': case 'relicEssence': case 'talentPoints': case 'daoEssence': case 'starDust':
      return `现有 ${formatNumber(state[key])}`;
    case 'herbs': case 'pills': {
      const total = Object.values(state[key]).reduce((sum, count) => sum + count, 0);
      return `共 ${formatNumber(total)} ${key === 'herbs' ? '株' : '枚'}`;
    }
    case 'swordDamage':
      return `每剑 ${formatNumber(context.stats.swordDamage)}`;
    case 'swordAttackSpeed':
      return `当前 ${context.stats.swordAttackSpeed.toFixed(2)}`;
    case 'qi':
      return `${formatNumber(state.qi)} · 每秒 +${formatNumber(nextSecondQi(state, context.stats.qiPerSec))}`;
    case 'spirit':
      return `可用 ${formatNumber(state.spirit)}`;
    case 'swordIntentStacks':
      return '仅在塔内累积';
    case 'pillToxicity': case 'heartDemon':
      return `当前 ${formatNumber(state[key])} 层`;
    case 'hasFiveElementCycle':
      return context.cave.hasFiveElementCycle ? `已成阵 ×${context.cave.cycleMultiplier.toFixed(1)}` : '尚未成阵';
    case 'swordTrueFraction':
      return `额外伤害 ${Math.round(context.stats.swordTrueFraction * 100)}%`;
    case 'timeDew':
      return `${Math.floor(state.timeDew)} 滴${state.timeWarpRemainingSec > 0 ? ' · 还剩' + formatDuration(state.timeWarpRemainingSec) : ''}`;
    case 'longevityChests':
      return `待开 ${totalLongevityChests(state.longevityChests)} 匣 · 再等${formatDuration(LONGEVITY_CHEST_INTERVAL_SEC - state.longevityChestProgressSec)}`;
    case 'bodyTemperExp': case 'overflow':
      return `可用 ${formatNumber(overflowQiAmount(state))} 灵气`;
    case 'deductionPoints':
      return `已攒 ${formatNumber(state.deductionPoints)}`;
    case 'imprintedSweepWave':
      return state.imprintedSweepWave > 0 ? `第 ${state.imprintedSweepWave} 层` : '尚未拓印';
    case 'towerPeakWave': {
      const { peak, offlineRate } = context.stats.tower;
      return `最高 ${peak} 层 · 收获 +${((offlineRate - 1) * 100).toFixed(1)}%`;
    }
    case 'pocketCores':
      return `收存 ${state.pocketCores.length} 枚`;
    case 'activeLawIds':
      return `已装 ${context.stats.activeLawIds?.length ?? 0} 道`;
    case 'warm':
      return state.alchemy.batch?.autoWarm ? '正在温炉' : state.alchemy.autoCraft ? '已选自动续炼' : '未开自动续炼';
    case 'natalBlade':
      return state.natalWeaponId ? `已祭炼 ${state.weaponForgeTier[state.natalWeaponId] ?? 0} 次` : '尚未认主';
    case 'schoolSeal':
      return `已得 ${state.earnedSchoolSeals.length} 枚`;
    case 'curatedPick':
      return `待选 ${Number(!!state.pendingCuratedPick) + state.queuedCuratedPicks.length} 份`;
    case 'meridianOverclock':
      return `已练 ${state.meridianOverclockLevel} 重`;
    case 'immortalSeekTokens':
      return `现有 ${state.immortalSeekTokens} 枚`;
    case 'heavenShards':
      return `现有 ${state.gacha.heavenShards} 片`;
    case 'acupoint':
      return `已开 ${state.unlockedMeridians.filter(id => id !== 'dantian').length} 处`;
    case 'smallCycle': case 'greaterCycle':
      return state.unlockedMeridians.includes(key === 'smallCycle' ? 'small_cycle' : 'great_cycle') ? '已贯通' : '未贯通';
    case 'reforge':
      return `洗练石 ${state.reforgeStones} 枚`;
    case 'soulLock':
      return `已锁 ${Object.keys(state.relicLockedAffix).length} 件`;
    case 'swordSpirit':
      return `已收 ${state.tamedSwordSpirits.length} 种`;
    case 'swordScroll':
      return `已收 ${state.swordGrimoire.length} 卷`;
    case 'starMark':
      return `已点亮 ${state.unlockedTalents.length} 颗`;
    case 'starSocket':
      return `已镶 ${state.starCoreSockets.filter(Boolean).length} 枚`;
    case 'starCore':
      return `已收 ${state.ownedStarCores.length} 枚`;
    case 'constellations':
      return `已亮 ${state.litConstellations.length} 宿 · 上阵 ${state.activeConstellations.length} 宿`;
    case 'starPlan':
      return `已存 ${state.talentPresets.filter(Boolean).length} 套`;
  }
}

export function glossaryQuickSheet(entry: GlossaryEntry): 'shell:daobody' | 'shell:temper' | 'shell:chests' | null {
  if (entry.id === 'temperBody' || entry.id === 'myriadDeduce') return 'shell:temper';
  if (entry.id === 'longevityChests') return 'shell:chests';
  if (entry.id === 'qiPower' || entry.id === 'physique' || entry.id === 'swordDao' ||
    entry.id === 'spiritSense' || entry.id === 'fortune' || entry.id === 'karmaBane') {
    return 'shell:daobody';
  }
  return null;
}

type GlossaryDestination =
  | { kind: 'sheet'; target: 'shell:chests' | 'shell:temper' | 'shell:curated'; label: string }
  | { kind: 'system'; target: SystemId; label: string }
  | { kind: 'locked'; label: string };

/** A single next step, not two competing links back to the same dictionary. */
export function glossaryDestination(entry: GlossaryEntry, systems: readonly SystemId[], pendingPick: boolean): GlossaryDestination {
  const target = entry.id === 'myriadDeduce' ? 'talents' : entry.system;
  const name = target === 'meridian' ? '经脉气海' : SYSTEM_LABELS[target];
  if (!systems.includes(target)) return { kind: 'locked', label: name + '尚未解锁' };
  if (entry.id === 'curatedPick' && pendingPick) return { kind: 'sheet', target: 'shell:curated', label: '去挑一件' };
  if (entry.id === 'longevityChests') return { kind: 'sheet', target: 'shell:chests', label: '查看岁华匣' };
  // The existing shell:temper shortcut returns to the mountain's meditation seat.
  if (['temperBody', 'overflow', 'meditation', 'breakthrough', 'timeDew', 'physique'].includes(entry.id)) {
    return { kind: 'sheet', target: 'shell:temper', label: '回仙山' };
  }
  return { kind: 'system', target, label: '前往' + name };
}
