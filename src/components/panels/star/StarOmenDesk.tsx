import { useLayoutEffect, useRef, useState } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import { STAR_SIGNS, starGuesses, starSky } from '../../../engine/starDao';
import type { GuessId, OmenId, StarBook, StarCommand, StarSign } from '../../../engine/starDao/model';
import { useWorldStore } from '../../../store/worldStore';
import { OmenMark, OmenMoon } from './StarOmenArt';
import { pickOmen } from './StarOmenReading';

export function OmenDesk({ book, commit }: {
  book: StarBook;
  commit: (command: StarCommand) => void;
}) {
  const [pair, setPair] = useState<OmenId[]>([]);
  const [comparing, compare] = useState(false);
  const [guess, setGuess] = useState<GuessId | null>(null);
  const [sign, setSign] = useState<StarSign | null>(null);
  const sky = starSky(useWorldStore.getState(), book);
  const visible = pair.filter(id => sky.some(omen => omen.id === id));
  const choices = visible.length === 2 ? starGuesses(book, visible) : [];
  const second = sky.find(omen => omen.id === visible[1]);

  const title = useRef<HTMLHeadingElement>(null);
  const previous = useRef(comparing);
  useLayoutEffect(() => {
    if (previous.current === comparing) return;
    previous.current = comparing;
    const heading = title.current;
    heading?.focus({ preventScroll: true });
    heading?.closest('.ink-dialog-scroll')?.scrollTo(0, 0);
  }, [comparing]);

  function choose(id: OmenId) {
    const next = pickOmen(visible, id);
    setPair(next);
    compare(false);
    setGuess(null);
    inkSynth.playChime(next.length + 1);
  }

  if (!comparing || !choices.length) {
    return <>
      <div className="omen-banner">
        <div>
          <h3 ref={title} tabIndex={-1}>选两处看</h3>
          <p role="status">{visible.length === 0 ? '哪两处像在应答？'
            : visible.length === 1 ? '已选一处，再选一处。' : '已选两处，可并看。'}</p>
        </div>
        <OmenMoon />
      </div>
      <div className="omen-sky" role="group" aria-label="选两处异象">
        {sky.map(omen => {
          const n = visible.indexOf(omen.id);
          return <button type="button" key={omen.id} data-omen-id={omen.id}
            aria-pressed={n !== -1} onClick={() => choose(omen.id)}>
            <OmenMark id={omen.id} />
            <span><b>{omen.title}</b><small>{omen.note}</small></span>
            {n !== -1 && <em>{n === 0 ? '一' : '二'}</em>}
          </button>;
        })}
      </div>
      <div className="omen-controls">
        <p>{pair.length !== visible.length ? '景物有变，重选一处。' : visible.length === 2
          ? '再点别处，可换第二景。' : '第二景留作对照。'}</p>
        <button type="button" className="ink-primary" disabled={visible.length !== 2}
          onClick={() => { inkSynth.play({ kind: 'confluence' }); compare(true); }}>并看两处</button>
      </div>
    </>;
  }

  return <>
    <div className="omen-compare">
      {visible.map(id => {
        const omen = sky.find(o => o.id === id);
        return <div key={id}><OmenMark id={id} /><div><b>{omen?.title}</b><small>{omen?.note}</small></div></div>;
      })}
    </div>
    <div className="omen-question">
      <button type="button" data-omen-swap onClick={() => {
        setPair([visible[1], visible[0]]);
        setGuess(null);
        inkSynth.play({ kind: 'page' });
      }}>互换两景</button>
      <p className="omen-caption">我断</p>
      <h3 ref={title} tabIndex={-1}>{choices[0].prediction}</h3>
    </div>
    <fieldset className="omen-guess">
      <legend>另记一说 <span aria-live="polite">与{second?.title}对照</span></legend>
      {choices.map(choice => <button key={choice.id} type="button" data-star-guess={choice.id}
        aria-pressed={guess === choice.id} onClick={() => { setGuess(choice.id); inkSynth.playChime(3); }}>
        {choice.explanation}
      </button>)}
    </fieldset>
    <fieldset className="omen-signs">
      <legend>择时星签 <span>可不附签</span></legend>
      {STAR_SIGNS.map(slip => <button type="button" key={slip.id} data-star-sign={slip.id}
        aria-pressed={sign === slip.id} onClick={() => {
          setSign(slip.id === sign ? null : slip.id);
          inkSynth.play({ kind: 'page' });
        }}>{slip.title}</button>)}
    </fieldset>
    <p className="omen-sign-note" role="status">{STAR_SIGNS.find(slip => slip.id === sign)?.note
      ?? '择一处，那里若先有动静，便早些来报。'}</p>
    <div className="omen-controls">
      <button type="button" className="ink-action" onClick={() => compare(false)}>重选两景</button>
      <button type="button" className="ink-primary" data-omen-predict disabled={!guess}
        onClick={() => guess && commit({ type: 'predict', revision: book.revision, pair: visible, guess, sign })}>
        {guess ? '立下星断' : '先选一说'}
      </button>
    </div>
  </>;
}
