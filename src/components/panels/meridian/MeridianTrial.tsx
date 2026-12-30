import { lazy, memo, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { inkSynth } from '../../../audio/inkSynth';
import { useInkScene } from '../../../audio/useInkScene';
import { meridianShelf } from '../../../data/meridianDao/storyShelf';
import {
  readMeridianBook, writeMeridianBook,
  type MeridianAction, type MeridianAct, type MeridianBook,
} from '../../../engine/meridianDao/records';
import { TRIALS, type TrialId, type TrialState } from '../../../engine/meridianDao/trial';
import { useWorldStore } from '../../../store/worldStore';
import { StoryRichText } from '../../gameUi';
import { TrialLandscape, TrialMoon } from './TrialLandscape';
import { TrialResult, TrialSession, nth, pendingStory } from './TrialSession';
import './MeridianTrial.css';

const MeridianJournal = lazy(() => import('./MeridianJournal'));

type Entry = 'trials' | 'journal';
type Props = { initialView: Entry; onClose: () => void };
type PropsForShelf = {
  book: MeridianBook;
  onEnter: (id: TrialId) => void;
  onRead: (act: MeridianAct) => void;
  onRestart: (id: TrialId) => void;
};

function TrialShelf({ book, onEnter, onRead, onRestart }: PropsForShelf) {
  const pending = meridianShelf.find(({ act }) => !book.choices[act] && book.proofs.length >= act * 2 - 1);
  const active = book.active?.status === 'playing' ? book.active : null;
  return <section className="mtr-shelf">
    <div className="mtr-invitation">
      <TrialMoon />
      <div>
        <span className="mtr-inscription">脉道 · 内景六试</span>
        <h2>形寂，神明</h2>
        <p>旧路已断，谁还听得见山外的呼唤？</p>
        {pending && <button className="mtr-visit" data-pulse-act={pending.act} onClick={() => onRead(pending.act)}>
          {pending.act === 1 ? '为脉法题名' : '展卷'} · {pending.title}
        </button>}
      </div>
    </div>
    <div className="mtr-volumes">
      {TRIALS.map(({ id, title, days, unit, goal }) => {
        const continuing = active?.id === id;
        const passed = book.proofs.length >= id;
        const locked = book.proofs.length + 1 < id;
        const action = continuing ? '续' + nth(active.day) + unit : passed ? '重入' : locked ? '未启' : '入境';
        return <button key={id} data-pulse-trial={id} data-focus-trial={continuing || (!active && !locked && !passed)}
          data-proved={passed} disabled={locked || !!book.error} onClick={() => onEnter(id)}>
          <span className="mtr-number">{nth(id)}</span>
          <span className="mtr-tome"><b>{title}</b><small>{nth(days)}{unit}</small><span><StoryRichText text={goal} /></span></span>
          <span className="mtr-open">{action}</span>
        </button>;
      })}
      {active?.history.length ? <div className="mtr-resume">
        <span>已留住这一息，再入可续。</span>
        <button data-pulse-restart="" onClick={() => onRestart(active.id)}>从头再试</button>
      </div> : <p>依次亲证。六试只在内景中，不损真身。</p>}
    </div>
  </section>;
}

function SwitchTrial({ active, pending, accept, cancel }: {
  active: TrialState;
  pending: TrialId;
  accept: () => void;
  cancel: () => void;
}) {
  const prior = TRIALS[active.id - 1];
  return <section className="mtr-question">
    <TrialMoon />
    <p className="mtr-inscription">{prior.title} · 第{nth(active.day)}{prior.unit}</p>
    <h2>舍下这一回？</h2>
    <p>{pending === active.id ? '退回第一' + prior.unit : '转入《' + TRIALS[pending - 1].title + '》'}，此番行气就此作罢。已得的亲证不会消散。</p>
    <div className="mtr-buttons">
      <button onClick={cancel}>仍留此息</button>
      <button className="mtr-affirm" data-pulse-confirm="" onClick={accept}>{pending === active.id ? '从头再试' : '舍下，另入'}</button>
    </div>
  </section>;
}

function MeridianTrial({ initialView, onClose }: Props) {
  const [epoch] = useState(() => useWorldStore.getState().saveEpoch);
  const [book, setBook] = useState(() => readMeridianBook(useWorldStore.getState()));
  // 伴生页读取与写入均已回放验证动作，主卷只结算首次通过的连续试次。
  useLayoutEffect(() => {
    const world = useWorldStore.getState();
    if (world.saveEpoch === epoch && world.saveStatus === 'ready') world.syncMeridianProofs(book.proofs.length);
  }, [book.proofs.length, epoch]);
  const latest = useRef(book);
  const [inside, enter] = useState(false);
  const [pending, confirm] = useState<TrialId>();
  const [journal, showJournal] = useState<MeridianAct | 'open'>();
  const [notice, warn] = useState('');
  const active = inside ? book.active : null;
  const modal = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const error = notice || book.error;
  useInkScene(active?.id === 3 ? 'tomb' : active?.id === 2 ? 'incense' : active?.id === 6 ? 'rain' : 'pond');

  useLayoutEffect(() => {
    const el = modal.current!;
    const previous = document.activeElement;
    el.showModal();
    // Open the journal after this layer, including direct entry from the landscape.
    if (initialView === 'journal') showJournal('open');
    return () => {
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [initialView]);

  useLayoutEffect(() => {
    if (journal) return;
    if (scroll.current) scroll.current.scrollTop = 0;
    title.current?.focus({ preventScroll: true });
  }, [active?.id, active?.status, pending, journal]);

  // A tap is resolved against the exact book that was on screen. A second
  // release before React paints must not spend tomorrow's breath.
  function save(action: MeridianAction) {
    if (latest.current !== book) return false;
    const world = useWorldStore.getState();
    if (world.saveEpoch !== epoch || world.saveStatus === 'stale' || world.saveStatus === 'invalid') {
      warn('山中已换新卷。请先退出内景，再从经脉气海入卷。');
      return false;
    }
    const result = writeMeridianBook(world, book, action);
    if (!result.ok) {
      warn(result.error);
      return false;
    }
    latest.current = result.book;
    setBook(result.book);
    warn('');
    return true;
  }

  function enterTrial(id: TrialId, agreed = false) {
    const ongoing = book.active?.status === 'playing' ? book.active : null;
    if (ongoing && ongoing.id !== id && !agreed) return confirm(id);
    if ((agreed || ongoing?.id !== id) && !save({ type: 'start', id })) return;
    inkSynth.play({ kind: 'unroll' });
    confirm(undefined);
    enter(true);
  }

  function back() {
    if (pending) confirm(undefined);
    else if (inside) enter(false);
    else onClose();
  }

  function closeJournal() {
    if (initialView === 'journal') return onClose();
    showJournal(undefined);
    if (active && active.status !== 'playing') enter(false);
  }

  const name = active ? TRIALS[active.id - 1].title : '绝境改道';
  const act = active && pendingStory(active, book.choices);
  const inTrial = !!active || !!pending;
  return createPortal(<>
    <dialog ref={modal} className="mtr-dialog" aria-label={'守神试炼 · ' + name} data-pulse-scene={active?.id} data-pulse-view={pending ? 'switch' : active?.status ?? 'shelf'}
      onCancel={e => {
        if (e.target !== e.currentTarget) return;
        e.stopPropagation();
        e.preventDefault();
        if (!journal) back();
      }}>
      <TrialLandscape />
      <div className="mtr-scroll" data-local-scroll="" ref={scroll} inert={!!journal}>
        <div className="mtr-page">
          <header className="mtr-head">
            <button data-pulse-return={inTrial ? '' : undefined} data-pulse-close={inTrial ? undefined : ''}
              onClick={back}><span aria-hidden="true">‹</span> {active?.status === 'playing' ? '暂歇' : inTrial ? '六试' : '回内景'}</button>
            <h1 ref={title} tabIndex={-1}>{active && <small>第{nth(active.id)}试</small>}{name}</h1>
            <button data-pulse-journal="" onClick={() => showJournal('open')}>脉修手记</button>
          </header>
          {error && <p className="mtr-alert" role="alert">{error}</p>}
          {pending && book.active ? <SwitchTrial active={book.active} pending={pending}
            accept={() => enterTrial(pending, true)} cancel={() => confirm(undefined)} /> :
            !active ? <TrialShelf book={book} onEnter={enterTrial} onRead={showJournal} onRestart={confirm} /> :
              active.status === 'playing' ? <TrialSession key={active.id} trial={active} onMove={move => {
                if (!save({ type: 'move', move })) return false;
                const state = latest.current.active;
                if (state?.status === 'won') inkSynth.play({ kind: 'confluence' });
                else if (state?.status === 'lost' || state?.mind === 1) inkSynth.play({ kind: 'seal' });
                else inkSynth.play({ kind: move.verb === 'rush' ? 'charge' : 'breath' });
                return true;
              }} /> :
                <TrialResult trial={active} initial={book.proofs[active.id - 1]} story={act || undefined}
                  onNext={() => act ? showJournal(act.act) : back()} onRetry={() => enterTrial(active.id)} />}
        </div>
      </div>
      {journal && <Suspense fallback={<p className="mtr-opening" role="status">正展手记…</p>}>
        <MeridianJournal record={book} initialAct={journal === 'open' ? undefined : journal} error={error}
          onClose={closeJournal} onName={name => save({ type: 'rename', name })}
          onTemper={heart => save({ type: 'heart', heart })}
          onChoice={(act, choice) => save({ type: 'choose', act, choice })} />
      </Suspense>}
    </dialog>
  </>, document.body);
}

export default memo(MeridianTrial);
