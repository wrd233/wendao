import { toGrandStageRef } from '../../../data/grandTowerContract';
import { surfaceKeys } from '../../system/surfaceKeys';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lock, UserPlus } from 'lucide-react';
import { STAR_GUARDIANS, type GuardianId } from '../../../data/starGuardians';
import { guardianPortraitAsset } from '../../../data/towerEcology';
import { readStarGuardians, unlockedGuardianSlots } from '../../../engine/starGuardians/engine';
import { EXAM_PRODUCER } from '../../../engine/towerInk/diagnoseCombatDefeat';
import { practiceSetup, type PracticeOverrides } from '../../../engine/towerInk/practiceArena';
import type { InkResult } from '../../../engine/towerFusion';
import { useWorldStore } from '../../../store/worldStore';
import { InkDuel } from '../../towerInk/InkDuel';
import { defeatReading, encounterId, type DefeatReading } from '../../towerInk/battleReport';
import type { ExamTrace } from '../../towerInk/examTrace';
import { Action, JadeControl, ObjectSlot, RiteStamp } from '../../system';
import { ARTS, FORMS, STANCES } from './approach';
import type { PracticeProps } from './PracticeEntry';

let serial = 0;
export function beginPractice(floor: number, overrides: PracticeOverrides, seed?: number) {
  const state = useWorldStore.getState();
  const options = { ...EXAM_PRODUCER, attemptID: 'practice/' + state.saveEpoch + '/' + (++serial), seed };
  const initial = state.previewPractice(floor, overrides, options);
  if (!initial) return;
  const setup = practiceSetup(state, overrides, floor, options);
  return { setup, epoch: state.saveEpoch, options, initial, overrides };
}

type Trial = NonNullable<ReturnType<typeof beginPractice>>;
export function reviewPractice(trial: Trial, result: InkResult) {
  const { setup, initial, overrides, options, epoch } = trial;
  const state = useWorldStore.getState();
  if (state.saveEpoch !== epoch) return;
  const replay = result.tape?.length ? state.previewPractice(setup.floor, overrides, { ...options, tape: result.tape }) : initial;
  if (
    !replay ||
    replay.observations[0]?.setupFingerprint !== setup.fingerprint ||
    replay.summary.reason !== result.reason ||
    replay.summary.ticks !== result.ticks ||
    replay.summary.hp !== result.hp ||
    replay.summary.enemyHp !== result.enemyHp
  ) {
    return;
  }
  return {
    summary: replay.summary,
    diagnosis: result.won
      ? undefined
      : defeatReading(replay.observations, setup.floor, setup, replay.seed, replay.summary).diagnosis,
  };
}

// Check the recorded real inputs against the read-only arena before making a comparison.
// An ambush or carried state may be impossible to reproduce in an isolated bout.
export function verifyPrior(prior: DefeatReading) {
  const w = prior.witness;
  const s = useWorldStore.getState();
  if (!w || w.epoch !== s.saveEpoch || w.intrusion) return false;
  try {
    const replay = s.previewPractice(prior.floor, prior.plan, {
      ...EXAM_PRODUCER, seed: prior.seed, tape: w.tape, attemptID: 'tower/' + prior.floor + '/0',
    });
    return Boolean(replay && replay.seed === prior.seed &&
      replay.observations[0]?.setupFingerprint === w.fingerprint &&
      replay.guardians.join('|') === w.guardians.join('|') &&
      replay.summary.reason === prior.reason && replay.summary.ticks === prior.ticks &&
      replay.summary.hp === w.hp && replay.summary.enemyHp === prior.enemyHp);
  } catch {
    return false;
  }
}

export default function PracticeRoom({ floor, plan, prior, close }: PracticeProps & { close: () => void }) {
  const [matched] = useState(() => prior?.floor === floor && verifyPrior(prior));
  const [roster] = useState(() => {
    const s = useWorldStore.getState();
    return { sg: readStarGuardians(s), slots: Math.min(2, unlockedGuardianSlots(s)) };
  });
  const [seats, setSeats] = useState<(GuardianId | '')[]>(() =>
    Array.from({ length: 2 }, (_, i) => (i < roster.slots ? roster.sg.activeSquad[i] ?? '' : '')),
  );
  const [pickingSeat, setPickingSeat] = useState<number | null>(null);
  const [edited, edit] = useState(false);
  const [form, choose] = useState(plan.form);
  const [stance, switchStance] = useState(plan.stance);
  const [auto, setAuto] = useState(plan.auto);
  const [muted, mute] = useState(false);
  const [trial, setTrial] = useState<Trial>();
  const [result, setResult] = useState<ReturnType<typeof reviewPractice>>();
  const [error, warn] = useState('');
  const [trace, setTrace] = useState<ReturnType<ExamTrace['snapshot']>>();
  const exit = useRef<HTMLButtonElement>(null);
  const running = !!trial && !result && !error;

  useLayoutEffect(() => {
    const root = document.getElementById('root');
    const was = root?.inert;
    if (root) root.inert = true;
    exit.current?.focus();
    return () => {
      if (root) root.inert = !!was;
    };
  }, []);

  useLayoutEffect(() => {
    if (!running) exit.current?.focus();
  }, [running]);

  function start() {
    if (trial) return;
    warn('');
    try {
      const overrides: PracticeOverrides = {
        form,
        stance,
        auto,
        attachedDao: plan.attachedDao,
        guardians: edited ? seats.filter((id): id is GuardianId => !!id) : undefined,
      };
      const next = beginPractice(floor, overrides, prior?.seed);
      if (next) setTrial(next);
      else warn('请回战报重试。');
    } catch {
      warn('这身阵容暂不可试演，请先查看可用席位。');
    }
  }

  function finish(actual: InkResult) {
    if (!trial) return;
    try {
      const checked = reviewPractice(trial, actual);
      if (checked) {
        setResult(checked);
        return;
      }
    } catch {
      /* A changed save state cannot establish a valid comparison. */
    }
    warn(prior ? '试演已毕。这一场没能重现，没法和上回比。' : '试演已毕。这一场没能重现，没法比较。');
  }

  function assignSeat(seatIndex: number, guardianId: GuardianId | '') {
    edit(true);
    setSeats((prev) => prev.map((v, j) => (j === seatIndex ? guardianId : v)));
    setPickingSeat(null);
  }

  const recommendation = prior?.diagnosis.action;
  const originalNames = roster.sg.activeSquad.map((id) => STAR_GUARDIANS.find((g) => g.id === id)?.name).join('、') || '独战';
  const temporaryNames = seats.filter(Boolean).map((id) => STAR_GUARDIANS.find((g) => g.id === id)?.name).join('、') || '独战';

  const changed = [
    plan.form !== form && ARTS[form].name,
    plan.stance !== stance && STANCES[stance] + '式',
    plan.auto !== auto && (auto ? '托管' : '亲控'),
    edited && temporaryNames !== originalNames && temporaryNames,
  ].filter(Boolean).join('、');
  const content = (
    <div
      className="wd-practice-shade"
      data-ui="v16"
      data-scene="combat"
      data-practice-active="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !running) close();
      }}
      onKeyDown={event => surfaceKeys(event, running ? undefined : pickingSeat !== null
        ? () => setPickingSeat(null) : close)}
    >
      <section className="wd-practice-room" role="dialog" aria-modal="true" aria-label="免费同敌试演">
        <header className="wd-practice-head">
          <div>
            <strong className="wd-t4">心镜 · {toGrandStageRef(floor).label}</strong>
            <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
              免费无奖 · 出镜还原。
            </p>
          </div>
          <Action
            buttonRef={exit}
            tone="secondary"
            size="compact"
            verb="退出试演"
            testId="practice-exit"
            onIntent={close}
          />
        </header>

        {!trial ? (
          <div
            className="wd-practice-body"
            data-local-scroll=""
            data-testid="practice-ready"
            data-encounter-id={encounterId(floor)}
          >
            <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
              {prior ? matched
                ? `同敌复盘 · 已核对原局。${changed ? '这次换' + changed : '沿用原阵'}。`
                : '原局未能复现。只试当前整备，不作胜负对照。'
                : '按当前整备试招。'} 不耗丹，不算通关，不得经验。
            </p>

            {recommendation?.kind === 'offerSameEnemyPractice' && (
              <Action
                tone="secondary"
                size="compact"
                verb={`试用建议 · ${ARTS[recommendation.roster.form].name}独战`}
                onIntent={() => {
                  choose(recommendation.roster.form);
                  edit(true);
                  setSeats(['', '']);
                  setPickingSeat(null);
                }}
              />
            )}

            <Action tone="secondary" size="compact" verb="只换一式"
              consequence={`${STANCES[plan.stance]}式 → ${STANCES[plan.stance === 'A' ? 'B' : 'A']}式 · 其余还原`}
              testId="practice-change-one" onIntent={() => {
                choose(plan.form);
                setAuto(plan.auto);
                setSeats(Array.from({length: 2}, (_, i) => i < roster.slots ? roster.sg.activeSquad[i] ?? '' : ''));
                setPickingSeat(null);
                edit(false);
                switchStance(plan.stance === 'A' ? 'B' : 'A');
              }} />
            <JadeControl
              kind="single"
              label="兵形"
              value={form}
              options={FORMS.map((id) => ({
                value: id,
                label: id === 'star' ? '周天' : ARTS[id].name,
              }))}
              onDraft={choose}
            />

            <JadeControl
              kind="single"
              label="招式"
              value={stance}
              options={(['A', 'B'] as const).map((id) => ({
                value: id,
                label: `${STANCES[id]}式`,
                subLabel: ARTS[form][id],
              }))}
              onDraft={switchStance}
            />

            <div className="wd-control">
              <div className="wd-control-head">
                <span className="wd-control-label">护道阵位</span>
                <span className="wd-control-hint">已开 {roster.slots} 席 · 未持有可临借试招</span>
              </div>
              <div className="wd-practice-seats">
                {seats.map((id, idx) => {
                  const locked = idx >= roster.slots;
                  const guardian = id ? STAR_GUARDIANS.find((g) => g.id === id) : undefined;
                  const owned = id ? Boolean(roster.sg.owned[id]) : false;
                  const seatLabel = idx === 0 ? '护道一席' : '护道二席';

                  return (
                    <div key={idx} className="wd-practice-seat-card">
                      <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{seatLabel}</span>
                      <ObjectSlot
                        id={guardian?.id ?? `seat-${idx}`}
                        name={locked ? '当世未开席' : guardian?.name ?? '不带护道人'}
                        shortName={locked ? '未开席' : guardian?.name ?? '独战'}
                        art={
                          guardian
                            ? guardianPortraitAsset(guardian.id, false)
                            : locked
                              ? <Lock size={18} aria-hidden="true" style={{ marginTop: 8, opacity: 0.72 }} />
                              : <UserPlus size={18} aria-hidden="true" style={{ marginTop: 8, opacity: 0.72 }} />
                        }
                        grade={guardian ? (owned ? 'legendary' : 'epic') : 'common'}
                        size={64}
                        state={locked ? 'locked' : !guardian ? 'empty' : owned ? 'equipped' : 'borrowed'}
                        stateLabel={locked ? '未开' : !guardian ? '空席' : owned ? '已持有' : '临借'}
                        selected={pickingSeat === idx}
                        disabled={locked}
                        onSelect={locked ? undefined : () => setPickingSeat((cur) => (cur === idx ? null : idx))}
                      />
                    </div>
                  );
                })}
              </div>

              {pickingSeat !== null && pickingSeat < roster.slots && (
                <div
                  className="wd-practice-roster-grid"
                  data-local-scroll=""
                  role="region"
                  aria-label={`选择护道${pickingSeat === 0 ? '一' : '二'}席`}
                >
                  <ObjectSlot
                    id="none"
                    name="不带护道人"
                    shortName="独战"
                    grade="common"
                    size={48}
                    state="empty"
                    selected={seats[pickingSeat] === ''}
                    onSelect={() => assignSeat(pickingSeat, '')}
                  />
                  {STAR_GUARDIANS.map((g) => {
                    const owned = Boolean(roster.sg.owned[g.id]);
                    const takenOther = seats[1 - pickingSeat] === g.id;
                    return (
                      <ObjectSlot
                        key={g.id}
                        id={g.id}
                        name={`${g.name} · ${owned ? '已持有' : '临借未养成'}`}
                        shortName={g.name}
                        art={guardianPortraitAsset(g.id, false)}
                        grade={owned ? 'legendary' : 'epic'}
                        size={48}
                        state={takenOther ? 'locked' : owned ? 'owned' : 'borrowed'}
                        stateLabel={takenOther ? '他席' : owned ? '已持' : '临借'}
                        selected={seats[pickingSeat] === g.id}
                        disabled={takenOther}
                        onSelect={() => assignSeat(pickingSeat, g.id)}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <div className="wd-control">
              <div className="wd-control-head">
                <span className="wd-control-label">操控与声效</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
                <Action
                  tone="secondary"
                  size="compact"
                  verb="亲控"
                  pressed={!auto}
                  testId="exam-manual"
                  onIntent={() => setAuto(false)}
                />
                <Action
                  tone="secondary"
                  size="compact"
                  verb="托管"
                  pressed={auto}
                  testId="exam-auto"
                  onIntent={() => setAuto(true)}
                />
                <Action
                  tone="secondary"
                  size="compact"
                  verb={muted ? '已静音' : '试演静音'}
                  pressed={muted}
                  testId="exam-local-mute"
                  onIntent={() => mute(!muted)}
                />
              </div>
            </div>

            <JadeControl kind="disclosure" label="查看配装变化" triggerTestId="practice-diff">
              <p className="wd-t2">
                {ARTS[plan.form].name}{STANCES[plan.stance]} → {ARTS[form].name}{STANCES[stance]} ·{' '}
                {edited ? `${originalNames} → ${temporaryNames}` : originalNames}
              </p>
            </JadeControl>

            <Action
              tone="rite"
              fullWidth
              className="wd-start-practice"
              verb="开始试演"
              consequence="1 倍速 · 无消耗"
              testId="practice-start"
              onIntent={start}
            />
          </div>
        ) : (
          <div className="wd-practice-field">
            <InkDuel
              setup={trial.setup}
              practiceID={trial.options.attemptID}
              saveEpoch={trial.epoch}
              muted={muted}
              onStart={() => true}
              onTrace={setTrace}
              onFinish={finish}
              onLeave={close}
              suspended={false}
              stopped={!running}
            />
            {trace && <script type="application/json" data-testid="exam-trace">{JSON.stringify(trace)}</script>}
            {result && (
              <div className="wd-practice-result-wrap" data-local-scroll="">
                <RiteStamp
                  outcome="practice"
                  sealText="试"
                  title={
                    result.summary.won
                      ? '试演胜出'
                      : result.summary.reason === 'timeout'
                        ? '时辰尽了 · 未过关'
                        : '试演落败'
                  }
                  evidence={
                    <div style={{ display: 'grid', gap: 'var(--wd-space-4)' }} className="wd-num">
                      <span>
                        {ARTS[trial.setup.form].name}{STANCES[trial.setup.stance]} · {edited ? temporaryNames : originalNames}
                      </span>
                      <span>
                        {result.summary.won ? '斩落' : '终局'} {result.summary.ticks} 刻 · 敌余气血 {Math.ceil(result.summary.enemyHp)}
                      </span>
                    </div>
                  }
                  testId="practice-result"
                  dataAttrs={{ 'data-reward': 'none' }}
                  next={
                    <>
                      <Action
                        tone="battle"
                        size="compact"
                        verb="再换一阵"
                        onIntent={() => {
                          setTrial(undefined);
                          setResult(undefined);
                          setTrace(undefined);
                        }}
                      />
                    </>
                  }
                >
                  {!prior && result.diagnosis && <p className="wd-t2">{result.diagnosis.text}</p>}
                  {prior && (
                    <>
                      {matched ? <div className="wd-stat-grid" aria-label="两战比较">
                        <div className="wd-stat-cell">原局 · {STANCES[plan.stance]}式<strong>敌余 {Math.ceil(prior.enemyHp)}</strong></div>
                        <div className="wd-stat-cell">试局 · {changed || '原阵'}<strong>敌余 {Math.ceil(result.summary.enemyHp)}</strong></div>
                      </div> : <p>原局未能复现，不能作同局比较。</p>}
                      <JadeControl
                      kind="disclosure"
                      label={`原局 · ${prior.ticks} 刻 · 敌余气血 ${Math.ceil(prior.enemyHp)}`}
                      triggerTestId="practice-result-review"
                    >
                      <p className="wd-t2">{prior.diagnosis.text}</p>
                      {result.diagnosis && <p className="wd-t2">试局 · {result.diagnosis.text}</p>}
                    </JadeControl>
                    </>
                  )}
                  {matched && prior && <p className="wd-t2">
                    {prior.enemyHp === result.summary.enemyHp ? '两场敌人余血相同。'
                      : `这一场，敌人${prior.enemyHp > result.summary.enemyHp ? '少' : '多'}剩 ${Math.abs(Math.ceil(prior.enemyHp) - Math.ceil(result.summary.enemyHp)).toLocaleString('zh-CN')} 气血。`}
                  </p>}
                </RiteStamp>
              </div>
            )}
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="wd-t2"
            style={{
              padding: 'var(--wd-space-12) var(--wd-space-16)',
              color: 'var(--wd-loss)',
              background: 'var(--wd-silk)',
              borderTop: 'var(--wd-border) solid var(--wd-line-soft)',
            }}
          >
            {error}
          </p>
        )}
      </section>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
