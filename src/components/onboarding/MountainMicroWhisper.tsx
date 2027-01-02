import { useEffect, useRef, useState } from 'react';
import { guardianPortraitAsset } from '../../data/towerEcology';
import { readStarGuardians } from '../../engine/starGuardians/engine';
import type { GameState } from '../../types/game';
import { useWorldStore } from '../../store/worldStore';
import { portraitFile } from '../chronicle/InkAvgBlocking';
import { VoiceStrip } from '../system';
import '../../styles/scenes/homecoming.css';

export interface MicroWhisperBeat {
  id: string;
  speaker: string;
  portrait?: string;
  line: string;
}

const WHISPER_DURATION_MS = 2800;

function storyPortrait(id: 'keeper' | 'ferryman-guest' | 'traveler'): string | undefined {
  const rel = portraitFile(id);
  return rel ? `${import.meta.env.BASE_URL}${rel}` : undefined;
}

/**
 * Pure selector for 0-30 min authentic emotional arc micro-beats (02 §5).
 * Reads real GameState milestones only — never fabricates unowned guardians, unearned kills, or V22 fields.
 */
export function pickOpeningMicroWhisper(
  state: Pick<
    GameState,
    | 'grandTowerScale'
    | 'reincarnationCount'
    | 'ascensionCount'
    | 'storyJournal'
    | 'bestTowerWave'
    | 'realmIndex'
    | 'unlockedMeridians'
    | 'starGuardians'
  >,
  view: string,
  prev: { wave: number; realm: number; meridians: number },
  seenInSession: ReadonlySet<string>,
): MicroWhisperBeat | null {
  if (
    state.grandTowerScale !== 600 ||
    state.reincarnationCount > 0 ||
    state.ascensionCount > 0 ||
    state.storyJournal?.skipStoryBeats
  ) {
    return null;
  }

  const sg = readStarGuardians(state as GameState);

  // R2 Foundation Establishment finale (02 §5.4) — only on real realm crossing
  if (prev.realm < 2 && state.realmIndex >= 2 && !seenInSession.has('whisper_r2_door')) {
    return {
      id: 'whisper_r2_door',
      speaker: '老陈',
      portrait: storyPortrait('keeper'),
      line: '还怕冷么？门开了，远处的山，一重压着一重。',
    };
  }

  // First meridian unsealed (02 §5.3)
  if (
    view === 'meridian' &&
    prev.meridians === 0 &&
    state.unlockedMeridians.length > 0 &&
    !seenInSession.has('whisper_first_meridian')
  ) {
    return {
      id: 'whisper_first_meridian',
      speaker: '你',
      portrait: storyPortrait('traveler'),
      line: '那点烫意，从纸上落进掌心。',
    };
  }

  // Real tower frontier crossings (only when actually crossed during play)
  if (view === 'combat') {
    if (prev.wave < 50 && state.bestTowerWave >= 50 && !seenInSession.has('whisper_f50')) {
      return {
        id: 'whisper_f50',
        speaker: '老陈',
        portrait: storyPortrait('keeper'),
        line: '青林外域平了。雾散开些，第二重山露了头。',
      };
    }
    if (prev.wave < 25 && state.bestTowerWave >= 25 && !seenInSession.has('whisper_f25')) {
      return {
        id: 'whisper_f25',
        speaker: '你',
        portrait: storyPortrait('traveler'),
        line: '刚才……我分明收手了。兵刃旁多了一道慢半拍的影子。',
      };
    }
    if (prev.wave < 10 && state.bestTowerWave >= 10 && !seenInSession.has('whisper_f10')) {
      return {
        id: 'whisper_f10',
        speaker: '老陈',
        portrait: storyPortrait('keeper'),
        line: '砚台下露出一角令牌。请星台那头，风起得正好。',
      };
    }
    if (prev.wave < 5 && state.bestTowerWave >= 5 && !seenInSession.has('whisper_f5')) {
      return {
        id: 'whisper_f5',
        speaker: '执律使·沈律',
        portrait: storyPortrait('ferryman-guest'),
        line: '第五道门也开了。册子还在你怀里吧？',
      };
    }
    if (prev.wave === 0 && state.bestTowerWave >= 1 && !seenInSession.has('whisper_f1')) {
      return {
        id: 'whisper_f1',
        speaker: '老陈',
        portrait: storyPortrait('keeper'),
        line: '听见了？石阶上第一粒灵石声——山里也能养人。',
      };
    }

    // Companion comment ONLY when truly owned AND deployed in activeSquad (02 §4.3)
    const deployed = sg.activeSquad.filter((id) => Boolean(sg.owned[id]));
    if (deployed.includes('wu_yong') && !seenInSession.has('whisper_guard_wu_yong')) {
      return {
        id: 'whisper_guard_wu_yong',
        speaker: '武庸',
        portrait: guardianPortraitAsset('wu_yong', false),
        line: '站我背风这边。省得吃一嘴沙。',
      };
    }
    if (deployed.includes('bo_qing') && !seenInSession.has('whisper_guard_bo_qing')) {
      return {
        id: 'whisper_guard_bo_qing',
        speaker: '薄青',
        portrait: guardianPortraitAsset('bo_qing', false),
        line: '有缝。够了。',
      };
    }
    if (deployed.includes('feng_jiuge') && !seenInSession.has('whisper_guard_feng_jiuge')) {
      return {
        id: 'whisper_guard_feng_jiuge',
        speaker: '凤九歌',
        portrait: guardianPortraitAsset('feng_jiuge', false),
        line: '门轴唱得准。这回别拔剑早了半拍。',
      };
    }

    // Ambient hearth ember detail strictly when bestTowerWave >= 2 (02 §5.2 & §5.4)
    if (state.bestTowerWave >= 2 && state.bestTowerWave <= 15 && !seenInSession.has('whisper_hearth_coal')) {
      return {
        id: 'whisper_hearth_coal',
        speaker: '老陈',
        portrait: storyPortrait('keeper'),
        line: '炭盆里多添了半块炭。门外那双鞋，也挪进了门里。',
      };
    }

    // Fresh snow-door opening beat at F0 (02 §5.2, 0-8s)
    if (state.bestTowerWave === 0 && !seenInSession.has('whisper_f0_snow_door')) {
      return {
        id: 'whisper_f0_snow_door',
        speaker: '老陈',
        portrait: storyPortrait('keeper'),
        line: '脚印留在雪里就够了。那扇门，打里头开。',
      };
    }
  }

  return null;
}

/**
 * Non-intrusive 0-30 min micro-narrative whisper (02 §4.1 & §5).
 * Click-through (pointer-events: none), auto-recedes after 2.8s, never steals focus or blocks combat/choices.
 */
export function MountainMicroWhisper({
  activeView,
  blocked,
}: {
  activeView: string;
  blocked: boolean;
}) {
  const saveEpoch = useWorldStore((s) => s.saveEpoch);
  const grandTowerScale = useWorldStore((s) => s.grandTowerScale);
  const reincarnationCount = useWorldStore((s) => s.reincarnationCount);
  const ascensionCount = useWorldStore((s) => s.ascensionCount);
  const bestTowerWave = useWorldStore((s) => s.bestTowerWave);
  const realmIndex = useWorldStore((s) => s.realmIndex);
  const meridianCount = useWorldStore((s) => s.unlockedMeridians.length);
  const skipStoryBeats = useWorldStore((s) => !!s.storyJournal?.skipStoryBeats);
  const activeSquadKey = useWorldStore((s) => (s.starGuardians?.activeSquad ?? []).join(','));

  const seenRef = useRef(new Set<string>());
  const prevRef = useRef({ epoch: saveEpoch, wave: bestTowerWave, realm: realmIndex, meridians: meridianCount });
  const [whisper, setWhisper] = useState<MicroWhisperBeat | null>(null);

  useEffect(() => {
    if (prevRef.current.epoch !== saveEpoch) {
      seenRef.current.clear();
      prevRef.current = { epoch: saveEpoch, wave: bestTowerWave, realm: realmIndex, meridians: meridianCount };
      setWhisper(null);
    }
  }, [saveEpoch, bestTowerWave, realmIndex, meridianCount]);

  useEffect(() => {
    if (blocked) {
      setWhisper(null);
      return;
    }
    const state = useWorldStore.getState();
    const next = pickOpeningMicroWhisper(state, activeView, prevRef.current, seenRef.current);
    prevRef.current = {
      epoch: saveEpoch,
      wave: state.bestTowerWave,
      realm: state.realmIndex,
      meridians: state.unlockedMeridians.length,
    };
    if (!next) return;
    seenRef.current.add(next.id);
    setWhisper(next);
  }, [
    blocked,
    activeView,
    saveEpoch,
    grandTowerScale,
    reincarnationCount,
    ascensionCount,
    bestTowerWave,
    realmIndex,
    meridianCount,
    skipStoryBeats,
    activeSquadKey,
  ]);

  useEffect(() => {
    if (!whisper) return;
    const timer = window.setTimeout(() => setWhisper(null), WHISPER_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [whisper]);

  if (!whisper || blocked) return null;

  return (
    <div
      className="wd-whisper-dock"
      data-ui="v16"
      data-v16-whisper={whisper.id}
      aria-live="polite"
    >
      <VoiceStrip
        speaker={whisper.speaker}
        portrait={whisper.portrait}
        eventKey={`${whisper.id}-${saveEpoch}`}
        line={whisper.line}
      />
    </div>
  );
}
