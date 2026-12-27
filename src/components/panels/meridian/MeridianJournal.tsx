import { lazy, Suspense, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { inkSynth } from '../../../audio/inkSynth';
import { useInkScene } from '../../../audio/useInkScene';
import { meridianShelf } from '../../../data/meridianDao/storyShelf';
import { TRIALS } from '../../../data/meridianDao/titles';
import { availableActs, availableHearts, heartDescription, validMeridianName } from '../../../engine/meridianDao/archive';
import type { MeridianAct, MeridianBook, MeridianChoice, MeridianHeart } from '../../../engine/meridianDao/records';
import { StoryDescCard, StoryRichText } from '../../gameUi';
import './MeridianJournal.css';

const MeridianTheatre = lazy(() => import('./MeridianTheatre'));

interface JournalProps {
  record: MeridianBook;
  initialAct?: MeridianAct;
  error?: string;
  onClose: () => void;
  onName: (name: string) => boolean;
  onTemper: (heart: MeridianHeart) => boolean;
  onChoice: (act: MeridianAct, choice: MeridianChoice) => boolean;
}

const heartTrials = { 守神: '初试', 炼体: '二试', 生息: '四试' } as const;
const hearts = ['守神', '炼体', '生息'] as const;
const numerals = '〇一二三四五六七';

function Witnesses({ record }: Pick<JournalProps, 'record'>) {
  return <section className="mj-testimony" aria-label="六试亲证">
    <h3>六试亲证 <small>{record.proofs.length ? '已记' + numerals[record.proofs.length] + '试' : '尚待落墨'}</small></h3>
    <ol>{TRIALS.map(trial => {
      const proof = record.proofs.find(witness => witness.id === trial.id);
      return <li key={trial.id} data-meridian-proof={trial.id} data-signed={!!proof}>
        <i aria-hidden="true">{numerals[trial.id]}</i>
        <div>
          <h4>{trial.title}<span>{proof?.title ?? '待证'}</span></h4>
          <p><StoryRichText text={proof?.note ?? trial.goal} /></p>
        </div>
      </li>;
    })}</ol>
  </section>;
}

export default function MeridianJournal({ record, initialAct, error, onClose, onName, onTemper, onChoice }: JournalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const shade = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const title = useId();
  const hint = useId();
  const [draft, setDraft] = useState(record.name);
  const [notice, setNotice] = useState('');
  const [nameError, nameWarn] = useState('');
  const [warning, warn] = useState('');
  const [naming, setNaming] = useState(initialAct === 1 && !record.choices[1]);
  const acts = availableActs(record);
  const options = availableHearts(record);
  const [reading, setReading] = useState(() =>
    !naming && initialAct && acts.includes(initialAct) ? initialAct : undefined);
  const name = draft.trim();
  const altered = name !== record.name;
  const errorText = warning || error || record.error;

  useInkScene('pond');
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    const origin = document.activeElement;
    sheet.showModal();
    return () => {
      sheet.close();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, []);

  function read(act: MeridianAct) {
    if (!acts.includes(act)) return;
    if (altered) {
      nameWarn('这一笔还没定。请先题名或还原。');
      input.current?.focus();
      return;
    }
    warn('');
    setNotice('');
    setNaming(false);
    setReading(act);
    inkSynth.play({ kind: 'page' });
  }

  function sign() {
    if (!validMeridianName(name)) {
      nameWarn('请用二至八个汉字，另取雅名。');
      input.current?.focus();
      return;
    }
    if (altered && !onName(name)) {
      warn('这一笔未能写下，请合卷再试。');
      return;
    }
    warn('');
    nameWarn('');
    setDraft(name);
    setNotice('已题《' + name + '》。');
    inkSynth.play({ kind: 'seal' });
    if (naming) {
      setNaming(false);
      setReading(1);
    }
  }

  function choose(heart: MeridianHeart) {
    if (!options.includes(heart) || heart === record.heart) return;
    if (!onTemper(heart)) return warn('心意未能落定，请合卷再试。');
    warn('');
    setNotice('');
    inkSynth.playChime(1);
  }

  return createPortal(<dialog className="mj-book" data-meridian-journal aria-labelledby={title} ref={dialog}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onKeyDown={event => event.stopPropagation()}
    onPointerDown={event => { shade.current = event.target === event.currentTarget && event.button === 0; }}
    onPointerCancel={() => { shade.current = false; }}
    onClick={event => {
      event.stopPropagation();
      if (shade.current && event.target === event.currentTarget) onClose();
      shade.current = false;
    }}>
    <div className="mj-binding">
      <header className="mj-heading">
        <svg aria-hidden="true" viewBox="0 0 290 70" fill="none">
          <g stroke="currentColor" strokeWidth=".85">
            <path d="M4 44c78-8 215-8 273-1m-6 11c-72 10-192 9-254-2" opacity=".42"/>
            <path d="M95 40c-36 2-48 7-9 11 32 3 87 3 126-1 42-5 13-9-20-10" />
            <ellipse cx="150" cy="45" rx="34" ry="3.4"/>
            <path d="M100 21q27 1 48 23Q136 22 100 21m52 23q14-17 51-18-24-2-51 18" />
          </g>
          <path d="M150 8q-12 22 0 23 12-2 0-23" fill="#edcc88"/>
        </svg>
        <h2 id={title}>脉修手记</h2>
        <span>寒潭卷</span>
        <button type="button" data-meridian-journal-close aria-label="合上脉修手记" onClick={onClose}>合卷</button>
      </header>
      <div className="mj-leaves" data-local-scroll>
        <div className="mj-method">
          {record.name ? <>
            <form onSubmit={event => { event.preventDefault(); sign(); }}>
              <h3>{naming ? '初成一法，题个名罢' : '自创脉法'}<small>二至八字</small></h3>
              <div className="mj-ink">
                <label>《<input ref={input} aria-label="脉法雅名" data-meridian-name autoComplete="off"
                  value={draft} aria-invalid={!!nameError} onChange={event => {
                    setDraft(event.currentTarget.value);
                    nameWarn('');
                    warn('');
                    setNotice('');
                  }} aria-describedby={hint} />》</label>
                <button type="submit" data-meridian-inscribe disabled={!naming && !altered}>
                  {naming ? '题名入戏' : '落笔'}
                </button>
              </div>
              <div id={hint} className="mj-hint" aria-live="polite">
                {nameError ? <span role="alert">{nameError}</span>
                  : naming || altered ? <span>雅名入《长生录》与天道底稿。</span>
                  : notice || '此后可改，旧题仍留当日的名。'}
                {altered && <button type="button" onClick={() => {
                  setDraft(record.name);
                  nameWarn('');
                  warn('');
                }}>还原旧名</button>}
              </div>
            </form>
            <section aria-label="脉法心性">
              <h3>所守一念 <small>可随时改意</small></h3>
              <div className="mj-hearts">
                {hearts.map(heart => <button type="button" key={heart} data-meridian-heart={heart}
                  aria-pressed={heart === record.heart} disabled={!options.includes(heart)} onClick={() => choose(heart)}>
                  {heart}{!options.includes(heart) && <small>{heartTrials[heart]}后</small>}
                </button>)}
              </div>
              <p aria-live="polite">{heartDescription(record.heart)}</p>
            </section>
          </> : (
            <StoryDescCard surface="parchment" title="初悟脉法" badge="寒潭卷">
              <p className="mj-foreword sb-desc-para">
                <StoryRichText text="通关第一试 **「寒潭初寂」** 后，即可为自己悟出的第一部 **自创脉法** 题名立传，并随后续试炼逐步解锁 ++守神、炼体、生息++ 三重脉法心性。" />
              </p>
            </StoryDescCard>
          )}
          <section aria-label="脉修三折">
            <h3>潭边三折 <small>重温不改旧事</small></h3>
            {meridianShelf.map(({ act, title: nameOfPlay, place, opens }) => {
              const readOnce = !!record.choices[act];
              const locked = !acts.includes(act);
              return <button type="button" className="mj-act" data-meridian-act={act} key={act}
                disabled={locked} onClick={() => read(act)} title={locked ? '过「' + opens + '」后可读' : undefined}>
                <span>{place}</span><b>{nameOfPlay}</b>
                <em>{locked ? ['初', '三', '五'][act - 1] + '试后' : readOnce ? '重温' : '入戏'}</em>
              </button>;
            })}
          </section>
        </div>
        <Witnesses record={record} />
      </div>
      {errorText && <div className="mj-warning" role="alert">{errorText}</div>}
      {reading && <Suspense fallback={<p className="mj-prelude" role="status">潭上起雾，故人将至。</p>}>
        <MeridianTheatre key={reading} act={reading} record={record} onChoice={onChoice} error={error || record.error}
          onClose={() => { setReading(undefined); warn(''); setNotice(''); }} />
      </Suspense>}
    </div>
  </dialog>, document.body);
}
