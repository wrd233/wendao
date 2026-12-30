import { useEffect, useMemo, useState } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { CURIO_MAP } from '../../data/curios';
import { STORY_CHAPTER_MAP, type HeartChoice, type StoryChapterId } from '../../data/mainQuest';
import { SAGE_ECHO_MAP, type SageEchoChoice, type SageEchoId } from '../../data/sageEchoes';
import { MAIN_STORY_SCRIPTS, type StoryActKind } from '../../data/storyScript';
import { STAR_CORE_MAP } from '../../data/starCores';
import { isResourceSinkUnlocked } from '../../engine/resourceDisclosure';
import { previewChapterReward } from '../../engine/chapterRewards';
import { MILESTONE_SCRIPTS } from '../../data/milestoneScripts';
import type { MilestoneBeatTrigger } from '../../engine/milestoneDirector';
import type { MilestoneBeatId } from '../../engine/storyJournalEngine';
import type { OpeningStoryBeat } from '../../engine/openingStoryDirector';
import { storyChapterView, storyFirstKillStones } from '../../engine/questEngine';
import {
  resolveChapterActBeats,
  resolveStoryDuelOpponent,
  STORY_AXIS_LABELS,
} from '../../engine/storyJournalEngine';
import { useWorldStore } from '../../store/worldStore';
import { InkAvgTheatre } from '../chronicle/InkAvgTheatre';
import { Stamp } from '../chronicle/StoryRite';
import '../chronicle/TiandaoTheatre.css';
import { rewardProblem } from '../nextStep';

export type StoryTheatreTarget =
  | Extract<OpeningStoryBeat, { kind: 'story-act' }>
  | MilestoneBeatTrigger
  | { kind: 'main'; chapterId: StoryChapterId; act: StoryActKind }
  | { kind: 'sage'; echoId: SageEchoId };

interface StoryTheatreModalProps {
  target: StoryTheatreTarget;
  onClose: () => void;
  onStartStoryDuel?: (chapterId: StoryChapterId) => void;
  onFollowMilestone?: (trigger: MilestoneBeatTrigger) => void;
}

const ACT_LABELS: Record<StoryActKind, string> = {
  intro: '第一幕 · 引子',
  climax: '第二幕 · 抉择',
  epilogue: '第三幕 · 余波',
};

function formatChapterReward(
  state: ReturnType<typeof useWorldStore.getState>,
  chapterId: StoryChapterId,
  choice: HeartChoice,
): string {
  const opt = STORY_CHAPTER_MAP[chapterId].choices[choice];
  if (opt.type === 'core') {
    return state.unlockedSystems.includes('talents') ? `星核 · ${STAR_CORE_MAP[opt.reward].name}` : '破境后揭晓星核';
  }
  if (opt.type === 'curio') {
    return state.unlockedSystems.includes('codex') ? `奇珍 · ${CURIO_MAP[opt.reward].name}` : '破境后揭晓奇珍';
  }
  const quote = previewChapterReward(state, chapterId, choice);
  const hideEssence = !isResourceSinkUnlocked(state, 'relicEssence');
  const hideHerb = !isResourceSinkUnlocked(state, 'herb');
  const names = { stones: '灵石', essence: '器魄', grass: '青灵草', dew: '凝露', spirit: '神识' } as const;
  return quote.entries
    .filter((e) => e.nominal > 0 && (e.resource !== 'essence' || !hideEssence) && (e.resource !== 'grass' || !hideHerb))
    .map((e) => `${names[e.resource as keyof typeof names] ?? e.resource} ×${e.nominal}`)
    .join(' · ');
}

function formatSageReward(choice: SageEchoChoice): string {
  const parts = [
    choice.reward.talentPoints ? `悟道点 +${choice.reward.talentPoints}` : '',
    choice.reward.stones ? `灵石 +${choice.reward.stones}` : '',
    choice.reward.spirit ? `神识 +${choice.reward.spirit}` : '',
  ].filter(Boolean);
  return parts.join(' · ');
}

function MainActTheatre({
  chapterId,
  act,
  beatId,
  trigger,
  onClose,
  onStartStoryDuel,
  onFollowMilestone,
}: {
  chapterId: StoryChapterId;
  act: StoryActKind;
  beatId?: MilestoneBeatId;
  trigger?: MilestoneBeatTrigger;
  onClose: () => void;
  onStartStoryDuel?: (chapterId: StoryChapterId) => void;
  onFollowMilestone?: (trigger: MilestoneBeatTrigger) => void;
}) {
  const state = useWorldStore();
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState('');
  const [settledChoice, setSettledChoice] = useState<HeartChoice | null>(null);

  const chapter = storyChapterView(state, chapterId);
  const script = MAIN_STORY_SCRIPTS[chapterId];
  const resolved = useMemo(
    () => resolveChapterActBeats(state, chapterId, act),
    // Freeze the scene text when opened so committing a choice doesn't jump mid-beat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapterId, act],
  );
  const duelInfo = useMemo(() => resolveStoryDuelOpponent(state, chapterId), [state, chapterId]);

  useEffect(() => {
    const store = useWorldStore.getState();
    store.markStoryActSeen(chapterId, act);
    if (beatId) store.markMilestoneBeatSeen(beatId);
  }, [chapterId, act, beatId]);

  if (!chapter) return null;

  const pickedChoice = settledChoice ?? chapter.choice ?? null;
  const isClimax = act === 'climax';
  // Floor two precedes the chapter's small cycle and Foundation gates.
  // Seeing this scene never chooses a reward or locks the later journal replay.
  const preview = chapterId === 'awakening' && isClimax && !pickedChoice && !chapter.ready;
  const showChoiceButtons = isClimax && !pickedChoice && !preview;
  const milestoneMeta = beatId ? MILESTONE_SCRIPTS[beatId] : undefined;
  const showPreviewOnboarding = !!(milestoneMeta && trigger && (!isClimax || preview));

  async function pick(key: HeartChoice) {
    if (busy || pickedChoice) return;
    setBusy(true);
    setWarning('');
    const result = await state.settleQuestReward({ kind: 'chapter', id: chapterId, choice: key }, state.saveEpoch);
    setBusy(false);
    if (!result.ok) {
      setWarning(rewardProblem(result));
      return;
    }
    inkSynth.playChime(5);
    setSettledChoice(key);
  }

  const pickedMeta = pickedChoice ? script.choices[pickedChoice] : null;
  const resultNode = isClimax && pickedMeta ? (
    <div data-book="result" className="td-answered" role="status">
      <header>
        <Stamp>{STORY_AXIS_LABELS[pickedMeta.axis].short}</Stamp>
        <h4>{pickedMeta.label}</h4>
      </header>
      <p>{pickedMeta.consequence}</p>
      {settledChoice && <small>章赏已入囊 · {formatChapterReward(state, chapterId, settledChoice)}</small>}
      {chapter.won ? <small>精英已退，可续读第三幕余波。</small> :
        <section className="story-intercept">
          <strong>剧情精英拦路 · {duelInfo.opponent.name}</strong>
          <p>「{duelInfo.opponent.openingLine}」</p>
          <small>{duelInfo.mechanicTitle} · {duelInfo.mechanicHint}</small>
          <b>首杀 · 悟道点 +2 · 灵石 +{storyFirstKillStones(chapter.realm)} · 解锁第三幕余波</b>
        </section>}
      <div className="story-theatre-actions">
        {!chapter.won && onStartStoryDuel && (
          <button
            type="button"
            data-story="duel"
            onClick={() => {
              onClose();
              onStartStoryDuel(chapterId);
            }}
          >
            拔剑斩敌
          </button>
        )}
        <button type="button" onClick={onClose}>{chapter.won ? '合卷' : '稍后再战'}</button>
      </div>
    </div>
  ) : undefined;

  const choiceNodes = showChoiceButtons ? (
    (['resolve', 'mercy'] as const).map((key) => {
      const meta = script.choices[key];
      const quote = previewChapterReward(state, chapterId, key);
      const rewardLine = formatChapterReward(state, chapterId, key);
      return (
        <button
          key={key}
          type="button"
          data-story="answer"
          data-choice={key}
          disabled={busy || !quote.ok}
          onClick={() => { void pick(key); }}
        >
          <b>{meta.label} · {STORY_AXIS_LABELS[meta.axis].short}</b>
          <span>{meta.hint}</span>
          <small>{rewardLine}</small>
          {!quote.ok && <em>{rewardProblem(quote)}</em>}
        </button>
      );
    })
  ) : undefined;

  const previewOnboardingNodes = showPreviewOnboarding && milestoneMeta && trigger ? (
    <>
      <button
        type="button"
        data-story="answer"
        data-choice="follow"
        onClick={() => {
          if (onFollowMilestone) onFollowMilestone(trigger);
          else onClose();
        }}
      >
        <b>{milestoneMeta.onboarding.ctaLabel} · {milestoneMeta.onboarding.mechanic}</b>
        <span>{milestoneMeta.onboarding.firstStep}</span>
        <small>{milestoneMeta.onboarding.payoff}</small>
      </button>
      <button
        type="button"
        data-story="answer"
        data-choice="skip-all"
        onClick={() => {
          useWorldStore.getState().setSkipStoryBeats(true);
          onClose();
        }}
      >
        <b>以后略过剧情演出</b>
        <span>所有玩法仍按境界与实力照常解锁，可在「存档与设置」随时恢复</span>
      </button>
    </>
  ) : undefined;

  return (
    <InkAvgTheatre
      key={`main:${chapterId}:${act}`}
      title={resolved.title}
      subtitle={preview ? '沈律拦路 · 完成本章目标后回仙途录抉择' : `${chapter.name} · ${ACT_LABELS[act]}`}
      mood={resolved.mood}
      beats={resolved.beats}
      choices={choiceNodes ?? previewOnboardingNodes}
      choiceLabel={showChoiceButtons ? '落笔抉择' : showPreviewOnboarding ? '下一步引导' : undefined}
      result={resultNode}
      warning={warning}
      onSkip={showChoiceButtons ? undefined : onClose}
      skipLabel={showChoiceButtons ? '跳过剧情直接抉择' : '跳过'}
      closeLabel={preview ? '归山' : '收卷'}
      onClose={onClose}
    />
  );
}

function MilestoneBeatTheatre({
  trigger,
  onClose,
  onFollowMilestone,
}: {
  trigger: MilestoneBeatTrigger;
  onClose: () => void;
  onFollowMilestone?: (trigger: MilestoneBeatTrigger) => void;
}) {
  const script = MILESTONE_SCRIPTS[trigger.beatId];

  useEffect(() => {
    useWorldStore.getState().markMilestoneBeatSeen(trigger.beatId);
  }, [trigger.beatId]);

  const speakerBeat = script.beats.find((b) => b.speaker) ?? script.beats[0];
  const speakerName = speakerBeat?.speaker ?? '仙山引路';

  return (
    <div className="afk-coach-toast-wrap" role="dialog" aria-label={script.title}>
      <div className="afk-coach-toast">
        <div className="afk-coach-toast-head">
          <span className="afk-coach-pill">新解锁</span>
          <strong>{script.onboarding.mechanic}</strong>
          <button
            type="button"
            className="afk-coach-quiet"
            data-story="answer"
            data-choice="skip-all"
            onClick={() => {
              useWorldStore.getState().setSkipStoryBeats(true);
              onClose();
            }}
          >
            不再提示
          </button>
          <button type="button" className="afk-coach-close" onClick={onClose} aria-label="关闭提示">
            ×
          </button>
        </div>
        <div className="afk-coach-compact-row">
          <p className="afk-coach-line">
            <b>{speakerName}：</b>
            {script.onboarding.firstStep}
          </p>
          <button
            type="button"
            className="afk-btn-gem afk-coach-go"
            data-story="answer"
            data-choice="follow"
            onClick={() => {
              if (onFollowMilestone) onFollowMilestone(trigger);
              else onClose();
            }}
          >
            {script.onboarding.ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function SageEchoTheatre({
  echoId,
  onClose,
}: {
  echoId: SageEchoId;
  onClose: () => void;
}) {
  const state = useWorldStore();
  const echo = SAGE_ECHO_MAP[echoId];
  const initialChoiceId = state.storyJournal?.sageChoices[echoId] ?? null;
  const [freshChoice, setFreshChoice] = useState<SageEchoChoice | null>(null);
  const [warning, setWarning] = useState('');

  // Freeze replay mode based on state when opening.
  const [replayingChoice] = useState<SageEchoChoice | null>(() =>
    initialChoiceId ? echo.choices.find((c) => c.id === initialChoiceId) ?? null : null,
  );

  if (freshChoice) {
    return (
      <InkAvgTheatre
        key={`sage:${echoId}:after:${freshChoice.id}`}
        title={`${echo.title} · 余音`}
        subtitle={`先贤星影 · ${echo.sageName}（已择「${freshChoice.label}」）`}
        mood={echo.mood}
        beats={freshChoice.aftermath}
        closeLabel="收卷"
        onClose={onClose}
      />
    );
  }

  const beats = replayingChoice
    ? [...echo.beats, ...replayingChoice.aftermath]
    : echo.beats;

  function pick(choice: SageEchoChoice) {
    const ok = state.chooseSageEcho(echoId, choice.id);
    if (!ok) {
      setWarning('当前无法落定此机缘，请返回重试。');
      return;
    }
    inkSynth.playChime(5);
    setFreshChoice(choice);
  }

  return (
    <InkAvgTheatre
      key={`sage:${echoId}:main`}
      title={echo.title}
      subtitle={`先贤星影 · ${echo.sageName}（${echo.sageTitle}）`}
      mood={echo.mood}
      beats={beats}
      choiceLabel={!replayingChoice ? '应对先贤' : undefined}
      choices={!replayingChoice ? echo.choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          data-story="answer"
          data-choice={choice.id}
          onClick={() => pick(choice)}
        >
          <b>{choice.label} · {STORY_AXIS_LABELS[choice.axis].short}</b>
          <span>{choice.hint}</span>
          <small>{formatSageReward(choice)}</small>
        </button>
      )) : undefined}
      warning={warning}
      closeLabel="收卷"
      onClose={onClose}
    />
  );
}

export function StoryTheatreModal({ target, onClose, onStartStoryDuel, onFollowMilestone }: StoryTheatreModalProps) {
  if (target.kind === 'sage') {
    return <SageEchoTheatre echoId={target.echoId} onClose={onClose} />;
  }
  if (target.kind === 'milestone-beat') {
    return (
      <MilestoneBeatTheatre
        trigger={target}
        onClose={onClose}
        onFollowMilestone={onFollowMilestone}
      />
    );
  }
  const beatId = 'beatId' in target ? target.beatId : undefined;
  const trigger = 'surface' in target ? target : undefined;
  return (
    <MainActTheatre
      chapterId={target.chapterId!}
      act={target.act!}
      beatId={beatId}
      trigger={trigger}
      onClose={onClose}
      onStartStoryDuel={onStartStoryDuel}
      onFollowMilestone={onFollowMilestone}
    />
  );
}
