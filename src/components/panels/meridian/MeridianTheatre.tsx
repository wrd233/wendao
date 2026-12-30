import { useRef, useState } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import { meridianStory } from '../../../data/meridianDao/story';
import type { MeridianAct, MeridianBook, MeridianChoice } from '../../../engine/meridianDao/records';
import { InkAvgTheatre } from '../../chronicle/InkAvgTheatre';

interface TheatreProps {
  record: MeridianBook;
  act: MeridianAct;
  error?: string;
  onChoice: (act: MeridianAct, choice: MeridianChoice) => boolean;
  onClose: () => void;
}

/** Keep the original performance intact while the parent persists a choice.
 * A recollection mounts with a coda instead of decision controls. */
export default function MeridianTheatre({ record, act, onChoice, onClose, error }: TheatreProps) {
  const [play] = useState(() => meridianStory(record, act));
  const [decision, setDecision] = useState<MeridianChoice>();
  const [warning, warn] = useState('');
  const signing = useRef(false);
  if (!play) return <div className="mj-warning" role="alert">
    这页尚未写就。<button type="button" onClick={onClose}>回手记</button>
  </div>;

  const { title, subtitle, beats, mood, options, question, memory } = play;
  const signed = memory ?? options.find(slip => slip.key === decision);
  const art = import.meta.env.BASE_URL + 'art/exploration/' + (act === 2 ? 'kiln' : 'pool');

  function sign(key: MeridianChoice) {
    if (signing.current || signed || !options.some(slip => slip.key === key)) return;
    signing.current = true;
    if (!onChoice(act, key)) {
      signing.current = false;
      warn('这一笔未能写下。请回手记再试。');
      return;
    }
    setDecision(key);
    warn('');
    inkSynth.playChime(act);
  }

  const ending = signed && <section className="mj-coda" data-meridian-verdict={signed.key} role="status">
    <small>{memory ? '重温 · 当年所题' : '脉修手记 · 题记'}</small>
    <h4>{signed.label}</h4>
    {act === 2 && <blockquote>{signed.note}</blockquote>}
    <p>{signed.coda}</p>
    <button type="button" data-meridian-return onClick={onClose}>回手记</button>
  </section>;

  return <InkAvgTheatre volumeId={'meridian-' + act} title={title} subtitle={subtitle}
    mood={mood} onClose={onClose} beats={beats} closeLabel="收卷"
    landscapeArt={<picture className="ink-avg-wall mj-wall">
      <source media="(orientation:portrait)" srcSet={art + '-p.webp'} />
      <img alt="" src={art + '.webp'} decoding="async" draggable={false} />
    </picture>}
    warning={warning && (error || warning)}
    skipLabel={memory ? '看题记' : undefined}
    choiceLabel={memory ? undefined : question}
    result={decision ? ending : undefined}
    choices={memory ? ending : options.map(slip => (
      <button type="button" data-meridian-choice={slip.key} key={slip.key} onClick={() => sign(slip.key)}>
        <b>{slip.label}</b><span>{slip.note}</span>
      </button>
    ))} />;
}
