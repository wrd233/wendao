import { useState } from 'react';
import type { InkEncounter } from '../../../../data/exploration';
import { applyExploration, type Act, type Choice, type ScrollId, type Witness } from '../../../../engine/exploration';
import { useWorldStore } from '../../../../store/worldStore';
import { InkAvgTheatre } from '../../../chronicle/InkAvgTheatre';
import { storySound } from '../../../chronicle/StoryRite';
import { Landscape } from './Painting';

export type Play = {
  id: ScrollId;
  name: string;
  act: Act;
  epoch: number;
  witness: Witness;
  scene: InkEncounter;
  recall?: Choice;
};

/** The play is cut once from a particular moment. In a recollection there
 * are no decision buttons, and no way to call the live decision resolver. */
export function Encounter({ play, leave }: { play: Play; leave: (changed: boolean) => void }) {
  const { id, name, act, epoch, witness, scene, recall } = play;
  const [decision, setDecision] = useState<Choice>();
  const [warning, warn] = useState('');
  const chosen = decision ?? recall;
  const after = chosen !== undefined ? scene.choices[chosen] : undefined;
  const close = () => leave(decision !== undefined);

  function decide(choice: Choice) {
    if (chosen !== undefined) return;
    const now = useWorldStore.getState();
    if (now.saveEpoch !== epoch) return warn('山河已换，且回画中重看。');
    if (!now.chronicleAction(s => applyExploration(s, { type: 'choose', id, act, choice, witness }))) {
      warn('此刻难以落定。请回画中，再听一回。');
      return;
    }
    warn('');
    setDecision(choice);
    storySound('seal');
  }

  const outcome = after && <div className="xe-verdict" role="status">
    <small>{recall !== undefined ? '那年所选' : '长生录 · ' + after.title}</small>
    <h4>{after.label}</h4>
    <p>{after.consequence}</p>
    <span>信物 · {after.token}</span>
    <button type="button" data-verdict-close onClick={close}>{recall !== undefined ? '返回因果录' : '回望画中'}</button>
  </div>;
  return <InkAvgTheatre title={scene.title} mood={scene.mood} beats={scene.beats} onClose={close}
    subtitle={name + (recall !== undefined ? ' · 重温' : act === 'deep' ? ' · 再悟' : ' · 奇遇')}
    skipLabel={recall !== undefined ? '看结局' : undefined}
    landscapeArt={<Landscape id={id} stage />} warning={warning}
    result={decision !== undefined ? outcome : undefined}
    choiceLabel={recall !== undefined ? undefined : scene.prompt}
    choices={recall !== undefined ? outcome : ([0,1] as const).map(choice => {
      const path = scene.choices[choice];
      return <button type="button" data-decision={choice} key={choice} onClick={() => decide(choice)}>
        <b>{path.label}</b><span>{path.hint}</span>
      </button>;
    })} />;
}
