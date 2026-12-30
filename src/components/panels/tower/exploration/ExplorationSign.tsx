import { explorationIndicator } from '../../../../engine/exploration';
import { useWorldStore } from '../../../../store/worldStore';

/** Only the tower's open doorway reads this. No artwork or plays on approach. */
export default function ExplorationSign() {
  const mark = useWorldStore(explorationIndicator);
  if (!mark) return null;
  return mark === 'again' ? <i aria-label="故地可再悟">悟</i> : <i aria-label="有新迹">新</i>;
}
