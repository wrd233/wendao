import { SINGULARITIES, singularityActive } from '../../data/singularities';
import { singularitySeats, singularityStatus } from '../../engine/singularityEngine';
import { useGameStore } from '../../store/useGameStore';
import type { SingularityId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { InkSheet } from '../modals/InkSheet';
import { useSceneUi } from './SceneUi';

export function SingularityEntry({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const { sheet, openSheet } = useSceneUi();
  const definition = SINGULARITIES[id];
  const sheetId = `${definition.system}:singularity` as const;
  const { awakened, ready, progress, requirements } = singularityStatus(state, id);
  const percent = awakened || ready ? 100 : Math.min(99, Math.floor(progress * 100));
  const active = singularityActive(state, id);
  const seats = singularitySeats(state);

  return <>
    <button type="button" className="ink-action num-tabular" onClick={() => openSheet(sheetId)}>
      极境印 · {active ? '生效' : awakened ? '已觉醒' : `${percent}%`}
    </button>
    {sheet === sheetId && <InkSheet id={sheetId} title={definition.name}
      eyebrow={`大道极境 · 活跃印 ${state.activeSingularities.length}/${seats}`}>
      <p>{definition.effect}</p>
      {!awakened && state.everAwakenedSingularities.includes(id) && <p>历世曾觉醒</p>}
      <ul className="talent-req-list num-tabular">
        {requirements.map(({ label, current, required }) => (
          <li key={label} className={current >= required ? 'is-met' : 'is-short'}>
            <span>{label}</span> <strong>{formatNumber(current)} / {formatNumber(required)}</strong>
          </li>
        ))}
      </ul>
      <div className="sheet-actions">
        {awakened
          ? <button type="button" className="ink-action" aria-pressed={active}
            disabled={!active && state.activeSingularities.length >= seats}
            onClick={() => state.toggleActiveSingularity(id)}>{active ? '卸下极境印' : '装配极境印'}</button>
          : <button type="button" className="ink-primary" disabled={!ready}
            onClick={() => state.awakenSingularity(id)}>觉醒极境印</button>}
      </div>
    </InkSheet>}
  </>;
}
