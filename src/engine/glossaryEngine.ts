import { nextSecondQi } from './progressionEngine';
import { GLOSSARY, type GlossaryEntry, type GlossaryId } from '../data/glossary';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../data/longevity';
import { getRealmByIndex } from '../data/realms';
import type { CaveEvalSummary } from './caveGrid';
import type { GameState, SystemId } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { formatDuration, formatNumber } from '../utils/format';

export const SYSTEM_LABELS: Record<SystemId, string> = {
  talents: '问道天赋星盘',
  school: '五大名门',
  meridian: '气海丹田',
  combat: '锁妖塔',
  arena: '天骄论道榜',
  cave: '五方洞府',
  alchemy: '控火丹房',
  market: '万宝仙坊',
  gear: '藏剑阁',
  clones: '元婴分身',
  sect: '宗门灵脉',
  refining: '引雷台',
  codex: '万象仙录',
  prestige: '轮回台',
  laws: '天道星盘',
};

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

export function totalLongevityChests(chests: GameState['longevityChests']): number {
  return Object.values(chests).reduce<number>((sum, count) => sum + (count ?? 0), 0);
}

export function overflowQiAmount(state: Pick<GameState, 'qi' | 'realmIndex'>): number {
  return Math.max(0, state.qi - getRealmByIndex(state.realmIndex).qiCap);
}

export function readGlossaryStatus(
  state: GameState,
  stats: DerivedStats,
  cave: CaveEvalSummary,
  entry: GlossaryEntry,
): string | null {
  const key = entry.readingKey;
  if (!key) return null;

  const { attributes } = stats;
  switch (key) {
    case 'qiPower':
      return `灵力 ${Math.round(attributes.qiPower.value)} · ${attributes.qiPower.summary}`;
    case 'physique':
      return `根骨 ${Math.round(attributes.physique.value)} · ${attributes.physique.summary}`;
    case 'swordDao':
      return `剑道 ${Math.round(attributes.swordDao.value)} · ${attributes.swordDao.summary}`;
    case 'spiritSense':
      return `神识 ${Math.round(attributes.spiritSense.value)} · 储备 ${formatNumber(state.spirit)} · ${attributes.spiritSense.summary}`;
    case 'fortune':
      return `气运 ${Math.round(attributes.fortune.value)} · ${attributes.fortune.summary}`;
    case 'karmaBane':
      return `异煞 ${Math.round(attributes.karmaBane.value)} · ${attributes.karmaBane.summary}`;
    case 'spiritStones': case 'relicEssence': case 'talentPoints':
      return `现有 ${state[key].toLocaleString('zh-CN')}`;
    case 'swordDamage': case 'swordAttackSpeed':
      return `当前 ${entry.term} ${stats[key].toLocaleString('zh-CN', {maximumFractionDigits: 4})}`;
    case 'qi': {
      const cap = getRealmByIndex(state.realmIndex).qiCap;
      return `当前 ${formatNumber(state.qi)} / 参考线 ${formatNumber(cap)}（+${formatNumber(nextSecondQi(state, stats.qiPerSec))}/秒）`;
    }
    case 'spirit':
      return `神识储备 ${formatNumber(state.spirit)}（+${formatNumber(stats.spiritPerSec)}/秒）`;
    case 'swordIntentStacks':
      return '局内叠层（满 8 层触发剑雨，在锁妖塔实战中累积）';
    case 'pillToxicity':
      return `当前丹毒 ${formatNumber(state.pillToxicity)} 层 · 毒爆 ×${stats.poisonDamageMultiplier.toFixed(2)}`;
    case 'heartDemon':
      return `当前心魔 ${formatNumber(state.heartDemon)} 层`;
    case 'hasFiveElementCycle':
      return cave.hasFiveElementCycle
        ? `洞府已成大周天（全洞府 ×${cave.cycleMultiplier.toFixed(1)}）`
        : '洞府尚未结成五行大周天闭环';
    case 'swordTrueFraction':
      return `当前飞剑破甲真伤比例 ${Math.round(stats.swordTrueFraction * 100)}%`;
    case 'timeDew':
      return `当前 ${Math.floor(state.timeDew)} 滴${state.timeWarpRemainingSec > 0 ? ` · 凝露余 ${Math.ceil(state.timeWarpRemainingSec)} 秒` : ''}`;
    case 'longevityChests': {
      const count = totalLongevityChests(state.longevityChests);
      return `待开 ${count} 匣 · 下匣进度 ${formatDuration(state.longevityChestProgressSec)} / ${formatDuration(LONGEVITY_CHEST_INTERVAL_SEC)}`;
    }
    case 'bodyTemperExp':
      return `本世已淬 ${formatNumber(state.bodyTemperExp)} 溢出灵气 · 当前可投 ${formatNumber(overflowQiAmount(state))}`;
    case 'deductionPoints':
      return `悟道筹码 ${formatNumber(state.deductionPoints)}（本世累计 ${formatNumber(state.deductionPointsEarned)}）`;
    case 'imprintedSweepWave':
      return `已拓印第 ${state.imprintedSweepWave} 层（当世最高第 ${state.bestTowerWave} 层）`;
    case 'towerPeakWave':
      return `历世最高第 ${stats.tower.peak} 层 · 闭关产出 +${((stats.tower.offlineRate - 1) * 100).toFixed(1)}%`;
    case 'pocketCores': {
      const maxGen = state.pocketCores.reduce((best, core) => Math.max(best, core.generation), 0);
      return state.pocketCores.length
        ? `洞天匣 ${state.pocketCores.length} 枚（最高第 ${maxGen} 代）`
        : '尚未封装掌中洞天核';
    }
    case 'activeLawIds':
      return `当前已织入 ${stats.activeLawIds?.length ?? 0} 道天道法则`;
    case 'daoEssence':
      return `当前道韵 ${formatNumber(state.daoEssence)}`;
    default:
      return null;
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
