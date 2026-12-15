import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { lifeLabel, numeral, yearLabel } from '../../engine/chronicle/chronology';
import { answerTiandao, pendingTiandao, tiandaoShelf, type TiandaoLetter } from '../../engine/chronicle/tiandaoProtocol';
import { useWorldStore } from '../../store/worldStore';
import { Stamp, storySound } from './StoryRite';
import { moodName, Vignette } from './TiandaoVignette';
import './TiandaoTheatre.css';

type TheatreProps = {
  paper: TiandaoLetter;
  onBack: () => void;
  onNext: (paper: TiandaoLetter) => void;
  book?: ReactNode;
};

/** The lamp and the book share a stage. Reading is not a choice; unfolding,
 * skipping and turning away never advance the story. Mount by letter token. */
export function TiandaoTheatre({ paper, onBack, onNext, book }: TheatreProps) {
  const root = useRef<HTMLElement>(null);
  const [still, setStill] = useState(false);
  const [warning, setWarning] = useState('');
  const [sent, setSent] = useState('');
  const [epoch] = useState(() => useWorldStore.getState().saveEpoch);
  const mood = paper.mood ?? 'mist';
  const state = useWorldStore.getState();
  const volume = tiandaoShelf(state).find(v => v.id === paper.volumeId);
  const last = volume?.history.at(-1);
  const current = pendingTiandao(state, undefined, paper.volumeId);
  const stale = state.saveEpoch !== epoch || current?.token !== paper.token;

  useLayoutEffect(() => {
    const panel = root.current;
    const scroller = panel?.closest('[data-td-pane],.ink-dialog-scroll');
    if (scroller) scroller.scrollTop = 0;
    panel?.focus({ preventScroll: true });
  }, [sent]);

  function choose(choice: TiandaoLetter['choices'][number]) {
    if (sent || choice.blocked) return;
    let reason = '';
    const fresh = useWorldStore.getState();
    if (fresh.saveEpoch !== epoch) return setWarning('已换了一册，请重新拆信。');
    const saved = fresh.chronicleAction(s => {
      const result = answerTiandao(s, paper.token, choice.id);
      if (!result.ok) reason = result.message;
      return result.patch;
    });
    if (!saved) return setWarning(reason || '信还在案头，稍后再寄。');
    setWarning('');
    setSent(choice.label);
    storySound('seal');
  }

  function follow() {
    const fresh = useWorldStore.getState();
    const next = fresh.saveEpoch === epoch && pendingTiandao(fresh, undefined, paper.volumeId);
    if (!next) return setWarning('下一封还在路上。');
    storySound('open');
    onNext(next);
  }

  return <section ref={root} className="td-theatre" tabIndex={-1} aria-label={paper.title}
    data-book="stage" data-volume={paper.volumeId} data-mood={mood} data-still={still}>
    <nav aria-label="信笺">
      <button type="button" data-book="return" data-story="back" onClick={onBack}>
        ‹ {book ? '回到灯下' : '回天机阁'}
      </button>
      {!still && <button type="button" data-book="skip" data-story="skip" onClick={() => {
        setStill(true);
        root.current?.focus({ preventScroll: true });
      }}>跳过演出</button>}
    </nav>
    <header className="td-landscape">
      <Vignette mood={mood} />
      <div>
        <small>{paper.volumeTitle} · 第{numeral(paper.ordinal)}幕</small>
        <h3>{paper.title}</h3>
        <span>{moodName[mood]}　{paper.from}</span>
      </div>
    </header>
    {sent ? <div data-book="result" className="td-answered" role="status">
      <header><Stamp>已寄</Stamp><h4>{sent}</h4></header>
      {last?.text && <p>{last.text}</p>}
      {last && <small>{lifeLabel(last.life)} · 天地{yearLabel(last.year)}</small>}
      {volume?.status === 'ready' && <button type="button" data-book="next" data-story="mail" onClick={follow}>
        续读 · {volume.next} ›
      </button>}
      {volume?.status === 'waiting' && <strong>{volume.reason}</strong>}
      {volume?.status === 'finished' && <strong>此卷已终，可在旧卷架重温。</strong>}
      {book}
    </div> : <>
      <article className="td-letter">
        {paper.body.split('\n').map((line, i) => <p key={i}>{line}</p>)}
      </article>
      <h4 className="td-invitation">捎句话去</h4>
      {stale && <p role="alert">此信已非原来那一封，请回去重读。</p>}
      <div className="td-answers">
        {(stale ? paper : current).choices.map(choice => <button type="button" key={choice.id}
          data-story="answer" data-choice={choice.id} data-key={choice.id}
          disabled={stale || !!choice.blocked} onClick={() => choose(choice)}>
          <b>{choice.label}</b>
          <span>{choice.spoken ?? choice.hint}</span>
          {choice.attached && <small>{choice.attached}</small>}
          {choice.blocked && <em>{choice.blocked}</em>}
        </button>)}
      </div>
    </>}
    {warning && <p role="alert">{warning}</p>}
  </section>;
}
