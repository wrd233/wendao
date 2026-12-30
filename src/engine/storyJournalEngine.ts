import { DISCLOSURE_REGISTRY } from '../data/fiveDomainsContract';
import { STORY_CHAPTERS, STORY_CHAPTER_MAP, type HeartChoice, type StoryChapterId } from '../data/mainQuest';
import {
  MAIN_STORY_SCRIPTS,
  type ConditionalInsert,
  type StoryActKind,
  type StoryBeat,
  type StoryPathAxis,
} from '../data/storyScript';
import { SAGE_ECHOES, SAGE_ECHO_MAP, type SageEchoConfig, type SageEchoId } from '../data/sageEchoes';
import type { DuelOpponent } from './combat/duelPatterns';
import type { GameState } from '../types/game';
import { storyChapterView } from './questEngine';
import { talentPointGrant } from './talentEngine';
import { makeLog } from '../utils/gameLog';

export const MILESTONE_BEAT_IDS = [
  'prologue_snow_night',      // 0. 新档雪夜序幕
  'beat_first_meridian',      // 1. 冲开首穴灵海穴（产灵翻倍）
  'beat_first_tower_win',     // 1-1 初见灵石
  'beat_gear_hall_open',      // 3. 首进藏剑阁（主兵淬锋教学）
  'beat_tower_two_shenlv',    // 1-5 沈律初警，旧塔对应 awakening:climax
  'beat_star_altar_open',     // 1-10 请星台首十连
  'beat_sword_bone_dual',     // 5. 冲开剑骨穴（凝聚第 2 柄飞剑）
  'beat_tower_three_weapon',  // 1-15 剑冢遗兵二选一
  'beat_heart_demon_open',    // 1-25 心魔初启
  'beat_small_cycle_boss5',   // 1-50 镇域首胜，旧塔为妖王前奏
  'beat_foundation_cave',     // 8. 筑基首入五方洞府（地底残窍、五行相生与灵田初种）
  'beat_forge_hall_star',     // 9. 首开/首入铸剑炉（武器近满级，炼魄升星破 20 级上限）
  'beat_tower_ten_stele',     // 10. 过第 10 层（镇妖碑震响与拓印扫荡）
  'beat_market_opening',      // 11. 首入万宝仙坊（黑市锁货与图鉴）
  'beat_golden_core_alchemy', // 12. 金丹首入控火丹房（黄金窗口神识压炉与灵草价值×3）
  'beat_refining_hall',       // 13. 首入铭纹殿（副词条洗练与引雷淬纹）
  'beat_nascent_clones',      // 14. 元婴首入分身/星盘（多线挂机托管与护道）
  'beat_deity_sect',          // 15. 化神首入宗门（开宗收徒夺灵脉）
  'beat_void_pocket',         // 16. 炼虚首触洞天核（封装整座洞府）
  'beat_concord_laws',        // 17. 合体首入天道星盘（道韵织法则）
  'beat_mahayana_ascension',  // 18. 大乘首入轮回/飞升台（九霄仙劫）
] as const;

export type MilestoneBeatId = (typeof MILESTONE_BEAT_IDS)[number];

export interface StoryJournalState {
  seenBeats?: string[];
  skipStoryBeats?: boolean;
  seenActs: string[];
  sageChoices: Partial<Record<SageEchoId, string>>;
}

export interface StoryCausalRecord {
  chapterId: StoryChapterId;
  chapterName: string;
  label: string;
  consequence: string;
  axis: StoryPathAxis;
}

export interface StoryCausalProfile {
  flags: Set<string>;
  axes: Record<StoryPathAxis, number>;
  dominantAxis: StoryPathAxis;
  records: StoryCausalRecord[];
}

export const STORY_AXIS_LABELS: Record<StoryPathAxis, { name: string; short: string; desc: string }> = {
  refine: { name: '炼天 · 极算', short: '炼天', desc: '万物为柴，效率至上，不留拖累自己的软肋。' },
  anchor: { name: '立锚 · 守灯', short: '立锚', desc: '看透人心易变与代价沉重，仍亲手在废墟里钉下规矩。' },
  break: { name: '盗天 · 破局', short: '破局', desc: '既不帮旧秩序缝笼子，也不照抄古魔老路，专寻第三道缝。' },
};

const VALID_ACTS: readonly StoryActKind[] = ['intro', 'climax', 'epilogue'];

export function storyActKey(chapterId: StoryChapterId, act: StoryActKind): string {
  return `${chapterId}:${act}`;
}

export function emptyStoryJournal(): StoryJournalState {
  return { seenActs: [], sageChoices: {} };
}

// Save-only allowlist. Tutorial receipts must never become playable story beats.
const tutorialBeats = new Set([
  'tut_ready', 'tut_pick:relic_silk_sword', 'tut_pick:relic_iron_cleaver',
  'tut_done:pressure', 'tut_done:defeat', 'tut_done:overflow',
  ...DISCLOSURE_REGISTRY.flatMap(({ id, teachingTier }) => teachingTier === 'T0' ? [] :
    teachingTier === 'T1' ? ['tut_grant:' + id, 'tut_done:' + id, 'tut_skip:' + id] : ['tut_done:' + id]),
]);

export function isTutorialBeat(id: unknown): id is string {
  return typeof id === 'string' && tutorialBeats.has(id);
}

export function readStoryJournal(raw: unknown): StoryJournalState | null {
  if (raw === undefined) return emptyStoryJournal();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidate = raw as { seenBeats?: unknown; skipStoryBeats?: unknown; seenActs?: unknown; sageChoices?: unknown };
  if (!Array.isArray(candidate.seenActs) || candidate.seenActs.length > STORY_CHAPTERS.length * 3) return null;
  const seenSet = new Set<string>();
  for (const item of candidate.seenActs) {
    if (typeof item !== 'string') return null;
    const [cid, act] = item.split(':');
    if (!Object.hasOwn(STORY_CHAPTER_MAP, cid) || !VALID_ACTS.includes(act as StoryActKind)) return null;
    seenSet.add(item);
  }
  const sageChoices: Partial<Record<SageEchoId, string>> = {};
  if (candidate.sageChoices !== undefined) {
    if (!candidate.sageChoices || typeof candidate.sageChoices !== 'object' || Array.isArray(candidate.sageChoices)) {
      return null;
    }
    for (const [echoId, choiceId] of Object.entries(candidate.sageChoices as Record<string, unknown>)) {
      if (!Object.hasOwn(SAGE_ECHO_MAP, echoId) || typeof choiceId !== 'string') return null;
      const echo = SAGE_ECHO_MAP[echoId as SageEchoId];
      if (!echo.choices.some((c) => c.id === choiceId)) return null;
      sageChoices[echoId as SageEchoId] = choiceId;
    }
  }
  const journal: StoryJournalState = { seenActs: [...seenSet], sageChoices };
  if (candidate.seenBeats !== undefined) {
    if (!Array.isArray(candidate.seenBeats) || !candidate.seenBeats.every(id => validBeat(id) || isTutorialBeat(id))) return null;
    journal.seenBeats = [...new Set(candidate.seenBeats)];
  }
  if (candidate.skipStoryBeats !== undefined) {
    if (typeof candidate.skipStoryBeats !== 'boolean') return null;
    journal.skipStoryBeats = candidate.skipStoryBeats;
  }
  return journal;
}

function validBeat(id: unknown): id is MilestoneBeatId {
  return typeof id === 'string' && MILESTONE_BEAT_IDS.includes(id as MilestoneBeatId);
}

export function isStoryBeatsSkipped(state: Pick<GameState, 'storyJournal'>): boolean {
  return state.storyJournal?.skipStoryBeats === true;
}

export function hasSeenMilestoneBeat(state: Pick<GameState, 'storyJournal' | 'grandTowerScale'>, beatId: MilestoneBeatId): boolean {
  const journal = state.storyJournal;
  if (journal?.seenBeats?.includes(beatId)) return true;
  if (beatId === 'beat_first_meridian') return !!journal?.seenActs.includes('awakening:intro');
  if (beatId === 'beat_tower_two_shenlv' && state.grandTowerScale !== 600) return !!journal?.seenActs.includes('awakening:climax');
  return false;
}

export function markMilestoneBeatSeenPatch(state: GameState, beatId: MilestoneBeatId): Partial<GameState> | null {
  if (!validBeat(beatId) || hasSeenMilestoneBeat(state, beatId)) return null;
  const journal = getStoryJournal(state);
  return { storyJournal: { ...journal, seenBeats: [...(journal.seenBeats ?? []), beatId] } };
}

export function setSkipStoryBeatsPatch(state: GameState, skip: boolean): Partial<GameState> | null {
  if (typeof skip !== 'boolean' || skip === isStoryBeatsSkipped(state)) return null;
  return { storyJournal: { ...getStoryJournal(state), skipStoryBeats: skip } };
}

export function getStoryJournal(state: Pick<GameState, 'storyJournal'>): StoryJournalState {
  return state.storyJournal ?? emptyStoryJournal();
}

export function storyCausalProfile(
  state: Pick<GameState, 'storyChoices' | 'storyBossVictories' | 'storyJournal'>,
): StoryCausalProfile {
  const flags = new Set<string>();
  const axes: Record<StoryPathAxis, number> = { refine: 0, anchor: 0, break: 0 };
  const records: StoryCausalRecord[] = [];

  for (const chapter of STORY_CHAPTERS) {
    const picked = state.storyChoices[chapter.id];
    if (!picked) continue;
    const meta = MAIN_STORY_SCRIPTS[chapter.id].choices[picked];
    flags.add(meta.flag);
    axes[meta.axis] += 1;
    records.push({
      chapterId: chapter.id,
      chapterName: chapter.name,
      label: meta.label,
      consequence: meta.consequence,
      axis: meta.axis,
    });
  }

  const journal = getStoryJournal(state);
  for (const echo of SAGE_ECHOES) {
    const choiceId = journal.sageChoices[echo.id];
    if (!choiceId) continue;
    const picked = echo.choices.find((c) => c.id === choiceId);
    if (!picked) continue;
    flags.add(echo.seenFlag);
    flags.add(picked.flag);
    axes[picked.axis] += 1;
  }

  let dominantAxis: StoryPathAxis = 'break';
  if (axes.break > 0 && axes.break >= axes.refine && axes.break >= axes.anchor) {
    dominantAxis = 'break';
  } else if (axes.refine > axes.anchor) {
    dominantAxis = 'refine';
  } else if (axes.anchor > axes.refine) {
    dominantAxis = 'anchor';
  }

  return { flags, axes, dominantAxis, records };
}

function insertMatches(insert: ConditionalInsert, profile: StoryCausalProfile): boolean {
  if (insert.dominantAxis && profile.dominantAxis !== insert.dominantAxis) return false;
  if (insert.allFlags && !insert.allFlags.every((f) => profile.flags.has(f))) return false;
  if (insert.anyFlags && !insert.anyFlags.some((f) => profile.flags.has(f))) return false;
  return true;
}

function applyInserts(
  baseBeats: readonly StoryBeat[],
  inserts: readonly ConditionalInsert[] | undefined,
  profile: StoryCausalProfile,
): StoryBeat[] {
  if (!inserts?.length) return baseBeats.map((b) => ({ ...b }));
  const opening: StoryBeat[] = [];
  const middle: StoryBeat[] = [];
  const closing: StoryBeat[] = [];
  for (const item of inserts) {
    if (!insertMatches(item, profile)) continue;
    if (item.position === 'opening') opening.push(...item.beats);
    else if (item.position === 'middle') middle.push(...item.beats);
    else closing.push(...item.beats);
  }
  const midIndex = Math.max(1, Math.min(baseBeats.length, Math.ceil(baseBeats.length / 2)));
  return [
    ...opening,
    ...baseBeats.slice(0, midIndex),
    ...middle,
    ...baseBeats.slice(midIndex),
    ...closing,
  ].map((b) => ({ ...b }));
}

export function resolveChapterActBeats(
  state: Pick<GameState, 'storyChoices' | 'storyBossVictories' | 'storyJournal'>,
  chapterId: StoryChapterId,
  act: StoryActKind,
): { title: string; mood: ChapterMood; beats: StoryBeat[] } {
  const script = MAIN_STORY_SCRIPTS[chapterId];
  const profile = storyCausalProfile(state);
  if (act === 'intro') {
    return {
      title: script.acts.intro.title,
      mood: script.acts.intro.mood,
      beats: applyInserts(script.acts.intro.beats, script.acts.intro.inserts, profile),
    };
  }
  if (act === 'climax') {
    return {
      title: script.acts.climax.title,
      mood: script.acts.climax.mood,
      beats: applyInserts(script.acts.climax.beats, script.acts.climax.inserts, profile),
    };
  }
  const picked: HeartChoice = state.storyChoices[chapterId] ?? 'mercy';
  return {
    title: script.acts.epilogue.title,
    mood: script.acts.epilogue.mood,
    beats: applyInserts(script.acts.epilogue.byChoice[picked], script.acts.epilogue.inserts, profile),
  };
}

type ChapterMood = (typeof MAIN_STORY_SCRIPTS)[StoryChapterId]['acts']['intro']['mood'];

export function chapterActAvailability(state: GameState, chapterId: StoryChapterId) {
  const chapter = storyChapterView(state, chapterId);
  const journal = getStoryJournal(state);
  const seenSet = new Set(journal.seenActs);
  const introUnlocked = !!chapter && (
    chapterId === 'awakening' ||
    state.realmIndex >= chapter.realm ||
    chapter.steps.some((s) => s.completed) ||
    !!chapter.choice ||
    chapter.won
  );
  const climaxUnlocked = !!chapter && (chapter.ready || !!chapter.choice || chapter.won);
  const epilogueUnlocked = !!chapter && chapter.won;
  return {
    intro: { unlocked: introUnlocked, seen: seenSet.has(storyActKey(chapterId, 'intro')) },
    climax: { unlocked: climaxUnlocked, seen: seenSet.has(storyActKey(chapterId, 'climax')) },
    epilogue: { unlocked: epilogueUnlocked, seen: seenSet.has(storyActKey(chapterId, 'epilogue')) },
  };
}

export function markStoryActSeenPatch(
  state: GameState,
  chapterId: StoryChapterId,
  act: StoryActKind,
): Partial<GameState> | null {
  if (!Object.hasOwn(STORY_CHAPTER_MAP, chapterId)) return null;
  const key = storyActKey(chapterId, act);
  const current = getStoryJournal(state);
  if (current.seenActs.includes(key)) return null;
  return {
    storyJournal: {
      ...current,
      seenActs: [...current.seenActs, key],
    },
  };
}

export function resolveStoryDuelOpponent(
  state: Pick<GameState, 'storyChoices' | 'storyBossVictories' | 'storyJournal'>,
  chapterId: StoryChapterId,
): {
  opponent: DuelOpponent;
  mechanicTitle: string;
  mechanicHint: string;
  extraTag?: string;
} {
  const chapter = STORY_CHAPTER_MAP[chapterId];
  const brief = MAIN_STORY_SCRIPTS[chapterId].duel;
  const profile = storyCausalProfile(state);
  const variant = brief.variants?.find((v) => profile.flags.has(v.flag));
  const opponent: DuelOpponent = {
    ...chapter.opponent,
    arenaMechanic: brief.mechanic,
    ...(variant?.openingLine ? { openingLine: variant.openingLine } : {}),
    ...(variant?.awakeningLine ? { awakeningLine: variant.awakeningLine } : {}),
  };
  return {
    opponent,
    mechanicTitle: brief.mechanicTitle,
    mechanicHint: brief.mechanicHint,
    extraTag: variant?.extraTag,
  };
}

export interface SageEchoViewItem {
  echo: SageEchoConfig;
  unlocked: boolean;
  chosenId: string | null;
  completed: boolean;
}

export function sageEchoesView(state: GameState): SageEchoViewItem[] {
  const journal = getStoryJournal(state);
  return SAGE_ECHOES.map((echo) => {
    const chosenId = journal.sageChoices[echo.id] ?? null;
    return {
      echo,
      unlocked: chosenId !== null || echo.isUnlocked(state),
      chosenId,
      completed: chosenId !== null,
    };
  });
}

export function chooseSageEchoPatch(
  state: GameState,
  echoId: SageEchoId,
  choiceId: string,
): Partial<GameState> | null {
  if (!Object.hasOwn(SAGE_ECHO_MAP, echoId)) return null;
  const echo = SAGE_ECHO_MAP[echoId];
  const current = getStoryJournal(state);
  if (current.sageChoices[echoId]) return null;
  if (!echo.isUnlocked(state)) return null;
  const choice = echo.choices.find((c) => c.id === choiceId);
  if (!choice) return null;

  const patch: Partial<GameState> = {
    storyJournal: {
      ...current,
      sageChoices: { ...current.sageChoices, [echoId]: choice.id },
    },
  };
  if (choice.reward.stones) patch.spiritStones = state.spiritStones + choice.reward.stones;
  if (choice.reward.spirit) patch.spirit = state.spirit + choice.reward.spirit;
  if (choice.reward.talentPoints) Object.assign(patch, talentPointGrant(state, choice.reward.talentPoints));

  const prizeParts: string[] = [];
  if (choice.reward.stones) prizeParts.push(`灵石 +${choice.reward.stones}`);
  if (choice.reward.spirit) prizeParts.push(`神识 +${choice.reward.spirit}`);
  if (choice.reward.talentPoints) prizeParts.push(`悟道点 +${choice.reward.talentPoints}`);
  patch.logs = [
    makeLog('loot', `先贤机缘【${echo.title} · ${echo.sageName}】：选「${choice.label}」${prizeParts.length ? `（${prizeParts.join('、')}）` : ''}。`),
    ...state.logs,
  ].slice(0, 80);

  return patch;
}
