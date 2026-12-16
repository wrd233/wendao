import { useEffect, useState } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import { useInkScene } from '../../../audio/useInkScene';
import { starPlay } from '../../../data/starDao/drama';
import { starPlays } from '../../../data/starDao/dramaIndex';
import { readStars, starAction, starActStatus, type StarAct, type StarChoice } from '../../../engine/starDao';
import { useWorldStore } from '../../../store/worldStore';
import { InkAvgTheatre } from '../../chronicle/InkAvgTheatre';
import { StarTheatreLand } from './StarTheatreLand';

const order = { well: '一', ferry: '二', river: '三' };
interface Props { act: StarAct; onClose: () => void }

export default function StarTheatre({ act, onClose }: Props) {
  return <Reading key={act} act={act} onClose={onClose} />;
}

function Reading({ act, onClose }: Props) {
  // Take one reading. A later save, a new life, or another pending decision
  // must not turn an open recollection into an actionable choice.
  const [{ play, epoch, revision, recall }] = useState(() => {
    const state = useWorldStore.getState();
    const book = readStars(state);
    return {
      play: starActStatus(book, act) === 'locked' ? null : starPlay(act, book.choices),
      epoch: state.saveEpoch, revision: book.revision, recall: book.choices[act],
    };
  });
  const [chosen, setChosen] = useState<StarChoice>();
  const [warning, warn] = useState('');
  const current = useWorldStore(state => state.saveEpoch);
  const expired = current !== epoch || !play;
  useEffect(() => { if (expired) onClose(); }, [expired, onClose]);
  // The theatre owns the snow and rain. The last dialogue retains the ink
  // stage's ducking but takes its bell and air from 问星废殿.
  useInkScene(!expired && act === 'river' ? 'stars' : null, 'dialogue');
  if (expired) return null;
  const entry = starPlays[act];
  const path = recall ?? chosen;
  const replay = recall !== undefined;

  function decide(choice: StarChoice) {
    if (path !== undefined) return;
    const now = useWorldStore.getState();
    if (now.saveEpoch !== epoch) return onClose();
    if (!now.chronicleAction(s => starAction(s, { type: 'choose', act, choice, revision }))) {
      warn('这一笔未能留下。请收卷，再来读一回。');
      return;
    }
    warn('');
    setChosen(choice);
    inkSynth.play({ kind: 'seal' });
  }

  const ending = path !== undefined && <section className="star-postscript" data-star-ending={path} role="status">
    <h3>{entry.choices[path]}</h3>
    {act === 'well' && <p className="star-almanac">
      十五，子初，水动。 <del aria-label="划去必有月华">必有月华</del>
    </p>}
    <p>{play.endings[path]}</p>
    <button type="button" data-star-close onClick={onClose}>合上此卷</button>
  </section>;

  return <InkAvgTheatre volumeId={'star-' + act} title={entry.title} mood={play.mood}
    subtitle={'观星手记 · 第' + order[act] + '折' + (replay ? ' · 重温' : '')}
    beats={play.beats} onClose={onClose} warning={warning} landscapeArt={<StarTheatreLand act={act} />}
    skipLabel={replay ? '看旧选' : '至抉择'} choiceLabel={replay ? undefined : play.prompt}
    result={replay ? undefined : ending}
    choices={replay ? ending : ([0, 1] as const).map(choice => (
      <button key={choice} type="button" data-star-choice={choice} onClick={() => decide(choice)}>
        <b>{entry.choices[choice]}</b>
      </button>
    ))} />;
}
