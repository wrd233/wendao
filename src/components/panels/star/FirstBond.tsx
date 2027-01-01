import { useState } from 'react';
import { ELITE_GUARDIAN_IDS, STAR_GUARDIAN_MAP, type GuardianId } from '../../../data/starGuardians';
import { readStarGuardians, starPoolUnlocked } from '../../../engine/starGuardians/engine';
import { useWorldStore } from '../../../store/worldStore';

export function FirstBond() {
  const state = useWorldStore();
  const { owned, firstBond } = readStarGuardians(state);
  const [draft, choose] = useState<GuardianId[]>(() => firstBond ?? []);
  const [message, say] = useState('');
  if (!starPoolUnlocked(state, 'standard')) return null;
  const filled = firstBond?.filter(id => owned[id]).length ?? 0;
  const eligible = ELITE_GUARDIAN_IDS.filter(id => !owned[id]);
  const available = !filled && eligible.length >= 2;
  const selected = draft.filter(id => !owned[id]);
  return <section className="first-bond" data-testid="first-bond" aria-label="双人初缘">
    <h3>双人初缘 · {filled === 2 ? '齐备，已回归心愿单' : filled ? '已有一人赴约，两席已锁' :
      available ? '首次赴约前可换' : '未持有的普通大能不足两位'}</h3>
    {firstBond && <p>{firstBond.map(id => STAR_GUARDIAN_MAP[id].name + (owned[id] ? '（已得）' : '（候缘）')).join(' · ')}</p>}
    {filled < 2 && <p>普通池抽到普通大能时，优先请来尚缺的那一位。品阶、张数与保底不变，其他途径请来也算。</p>}
    {available && <>
      <div className="bond-roster" role="group" aria-label="选两位未持有的普通大能">
        {eligible.map(id => {
          const picked = selected.includes(id);
          const guardian = STAR_GUARDIAN_MAP[id];
          return <button type="button" key={id} aria-pressed={picked} disabled={!picked && selected.length === 2}
            onClick={() => { say(''); choose(picked ? selected.filter(x => x !== id) : [...selected, id]); }}>
            {picked && '✓ '}{guardian.name}
          </button>;
        })}
      </div>
      <button type="button" className="ink-primary" data-testid="first-bond-confirm"
        disabled={selected.length !== 2 || selected.every((id, i) => id === firstBond?.[i])}
        onClick={() => say(useWorldStore.getState().setFirstBond(selected) ? '初缘已定。' : '人选已变化或未能保存，请重选。')}>
        定下两席 · {selected.length}/2
      </button>
    </>}
    <span role="status">{message}</span>
  </section>;
}
