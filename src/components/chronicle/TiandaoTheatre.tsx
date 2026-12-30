import { useState, type ReactNode } from 'react';
import { lifeLabel, numeral, yearLabel } from '../../engine/chronicle/chronology';
import { answerTiandao, pendingTiandao, tiandaoShelf, type TiandaoLetter } from '../../engine/chronicle/tiandaoProtocol';
import { useWorldStore } from '../../store/worldStore';
import { Stamp, storySound } from './StoryRite';
import { InkAvgTheatre } from './InkAvgTheatre';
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
  const [warning, setWarning] = useState('');
  const [sent, setSent] = useState('');
  const [epoch] = useState(() => useWorldStore.getState().saveEpoch);
  const mood = paper.mood ?? 'mist';
  const state = useWorldStore.getState();
  const volume = tiandaoShelf(state).find(v => v.id === paper.volumeId);
  const last = volume?.history.at(-1);
  const current = pendingTiandao(state, undefined, paper.volumeId);
  const stale = state.saveEpoch !== epoch || current?.token !== paper.token;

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

  const result = sent && <div data-book="result" className="td-answered" role="status">
    <header><Stamp>已寄</Stamp><h4>{sent}</h4></header>
    {last?.text && <p>{last.text}</p>}
    {last && <small>{lifeLabel(last.life)} · 天地{yearLabel(last.year)}</small>}
    {volume?.status === 'ready' && <button type="button" data-book="next" data-story="mail" onClick={follow}>
      续读 · {volume.next} ›
    </button>}
    {volume?.status === 'waiting' && <strong>{volume.reason}</strong>}
    {volume?.status === 'finished' && <strong>此卷已终，可在旧卷架重温。</strong>}
    {book}
  </div>;
  return <InkAvgTheatre
    volumeId={paper.volumeId} mood={mood} title={paper.title} beats={paper.beats} onClose={onBack}
    subtitle={(paper.from.startsWith('客札·') ? '客札 · ' : '') + paper.volumeTitle + ' · 第' + numeral(paper.ordinal) + '幕'}
    warning={warning || (!sent && stale ? '此信已非原来那一封，请回去重读。' : '')}
    result={result}
    choices={(stale ? paper : current).choices.map(choice => <button type="button" key={choice.id}
      data-story="answer" data-choice={choice.id} data-key={choice.id}
      disabled={stale || !!choice.blocked} onClick={() => choose(choice)}>
      <b>{choice.label}</b>
      <span>{choice.spoken ?? choice.hint}</span>
      {choice.attached && <small>{choice.attached}</small>}
      {choice.blocked && <em>{choice.blocked}</em>}
    </button>)}
  />;
}
