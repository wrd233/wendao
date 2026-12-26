import { memo, useEffect, useRef, useState } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { openingBeats } from '../../data/tiandaoArcs/opening-prologue';
import { firstLine, inscribeOpening, motives } from '../../engine/chronicle/livesPrologue';
import type { OpeningMark } from '../../engine/chronicle/livesTypes';
import { useWorldStore } from '../../store/worldStore';
import { InkAvgTheatre } from './InkAvgTheatre';

export type OpeningProps = { replay?: boolean; onClose: () => void };

// The mountain paints the idle clock ten times a second. Its rhythm
// must not recompose a still shot or restart the cadence of a sentence.
export default memo(function OpeningPrologue({ replay = false, onClose }: OpeningProps) {
  const [entryEpoch] = useState(() => useWorldStore.getState().saveEpoch);
  const leaving = useRef(false);
  const [warning, warn] = useState('');
  const [fading, fade] = useState(false);
  const original = useWorldStore(s => s.lives?.prologue);
  useEffect(() => {
    if (!fading) return;
    const id = window.setTimeout(onClose, 430);
    return () => clearTimeout(id);
  }, [fading, onClose]);

  function finish(mark: OpeningMark) {
    if (leaving.current) return;
    if (!replay) {
      const game = useWorldStore.getState();
      if (game.saveEpoch !== entryEpoch || game.saveStatus !== 'ready') return onClose();
      // Use the same compare-and-save as the rest of the chronicle. Don't
      // pre-announce success or take a snapshot before the story starts.
      if (!game.chronicleAction(s => inscribeOpening(s, mark))) {
        // The reader can still leave if the book can no longer be written.
        if (mark === 'blank') return onClose();
        return warn('未能题字。可再试，也可收卷入山。');
      }
    }
    leaving.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) onClose();
    else fade(true);
    if (!replay && mark !== 'blank') inkSynth.play({ kind: 'seal' });
  }

  const leave = () => finish('blank');
  return <InkAvgTheatre title="长生录" subtitle="序 · 雪夜封山"
    setting="gate" mood="snow" beats={openingBeats} autoStart fading={fading}
    onClose={leave} onSkip={leave} skipLabel="跳过" closeLabel="收卷" warning={warning}
    choiceLabel={replay ? '卷首' : '立愿入山 · 先吐纳冲穴'}
    choices={replay
      ? <button type="button" data-prologue="return" onClick={leave}>
          <b>合卷</b><span>{firstLine(original) ?? '回到长生录'}</span>
        </button>
      : (Object.keys(motives) as (keyof typeof motives)[]).map(key =>
          <button key={key} type="button" data-prologue={key} onClick={() => finish(key)}>
            <b>{motives[key].title}</b><span>{motives[key].line}</span>
          </button>)} />;
});
