import { lazy, Suspense, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { TowerPlan } from '../../../engine/towerFusion';
import { encounterId, type DefeatReading } from '../../towerInk/battleReport';
import { lookupFloor } from '../../../data/v15Combat';
import { cues } from '../../../../docs/design/v15-combat/c5-audiovisual-lexicon.json';
import { Action } from '../../system';
import { ARTS } from './approach';

const Room = lazy(() => import('./PracticeRoom'));
export type PracticeProps = {
  floor: number;
  plan: TowerPlan;
  prior?: DefeatReading;
  /** Compact flank mirror seal used on TowerThreshold L1. */
  flank?: boolean;
};

export function PracticeEntry(props: PracticeProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { floor, prior, flank } = props;
  const cue = cues.find((c) => c.cueId === lookupFloor(floor)?.cueId);
  const action = prior?.diagnosis.action;

  const modal = open ? (
    <Suspense
      fallback={
        <div className="wd-practice-shade" data-ui="v16" data-practice-active="true">
          <div className="wd-rite-stamp" role="status">铺开演武场…</div>
        </div>
      }
    >
      <Room
        floor={floor}
        plan={props.plan}
        prior={prior}
        close={() => {
          setOpen(false);
          queueMicrotask(() => trigger.current?.focus({ preventScroll: true }));
        }}
      />
    </Suspense>
  ) : null;

  if (flank && !prior) {
    return (
      <>
        <button
          ref={trigger}
          type="button"
          className="wd-flank-seal"
          data-mirror="true"
          data-testid="practice-entry"
          aria-label="免费同敌试演，不耗资粮，不得战利"
          onClick={() => setOpen(true)}
        >
          <Sparkles size={18} aria-hidden="true" />
          <span className="wd-t1" style={{ fontWeight: 700 }}>心镜</span>
          <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>免费</span>
        </button>
        {modal}
      </>
    );
  }

  return (
    <div data-ui="v16" style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
      {prior ? (
        <div className="wd-exam-diagnosis" data-testid="defeat-diagnosis" data-encounter-id={encounterId(floor)}>
          <strong className="wd-t2 wd-num">
            第 {floor} 关 · {prior.ticks} 刻 · 敌余气血 {Math.ceil(prior.enemyHp)}
          </strong>
          <p className="wd-t2">{prior.diagnosis.text}</p>
          {action?.kind === 'offerSameEnemyPractice' && (
            <span className="wd-t1" style={{ color: 'var(--wd-jade)', fontWeight: 700 }}>
              可试 {ARTS[action.roster.form].name} · {action.text}
            </span>
          )}
        </div>
      ) : cue ? (
        <span className="wd-t1" style={{ color: 'var(--wd-jade)' }}>
          {cue.opening.seal} · {cue.states.open.label}
        </span>
      ) : null}

      <Action
        buttonRef={trigger}
        tone="secondary"
        size="compact"
        icon={<Sparkles size={15} aria-hidden="true" />}
        verb="同敌试演"
        consequence="免费 · 无掉落"
        ariaLabel="免费同敌试演，不耗资粮，不得战利"
        testId="practice-entry"
        onIntent={() => setOpen(true)}
      />

      {modal}
    </div>
  );
}
