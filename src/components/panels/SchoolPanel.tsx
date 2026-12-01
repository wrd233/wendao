import { ATTRIBUTE_LABELS } from '../../data/attributes';
import { SCHOOL_LIST, SCHOOLS } from '../../data/schools';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { schoolAdmission, schoolTrialProgress } from '../../engine/schoolEngine';
import { useGameStore } from '../../store/useGameStore';
import { SceneFrame } from '../layout/SceneUi';

const GATE_LABELS = { ...ATTRIBUTE_LABELS, formations: '激活阵法', buildings: '建筑' };

export function SchoolPanel() {
  const state = useGameStore();
  const cave = evaluateGameCave(state);
  const attributes = computeSixAttributes(state, cave);
  const school = state.activeSchoolId && SCHOOLS[state.activeSchoolId];
  return (
    <SceneFrame variant="school" title="五大名门" status={school ? school.name : '尚未拜师'}>
      <div className="ink-panel p-4" data-local-scroll style={{ overflowY: 'auto' }}>
        {SCHOOL_LIST.map(([id, entry]) => {
          const { eligible, gates } = schoolAdmission(state, id, cave, attributes);
          return (
            <section key={id}>
              <h3>{entry.name}</h3>
              <p>{gates.map(({ id: gate, current, required }) => `${GATE_LABELS[gate]} ${Math.floor(current)} / ${required}`).join(' · ')}</p>
              <p>{entry.privileges}</p>
              <p>{state.earnedSchoolSeals.includes(id) ? '已获道印' : '师门道印'} · {entry.seal}</p>
              {!school && <button className="ink-action" disabled={!eligible} onClick={() => state.joinSchool(id)}>拜师</button>}
            </section>
          );
        })}
        {schoolTrialProgress(state, cave).map((trial) => (
          <p key={trial.id}>{trial.label}（{Math.floor(trial.current)} / {trial.target}）{' '}
            <button className="ink-action" disabled={!trial.claimable} onClick={() => state.claimSchoolTrial(trial.id)}>
              {trial.claimed ? '已领赏' : '领取秘试奖励'}
            </button>
          </p>
        ))}
      </div>
    </SceneFrame>
  );
}
