import {journey} from '../../journeySession';
import { useEffect, useState } from 'react';
import type { EquipmentSlot } from '../../../data/gearSets';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { towerWorldLimit } from '../../../engine/combat/runRules';
import { equipDecision, previewLoadout } from '../../../engine/loadoutPreview';
import { useWorldStore } from '../../../store/worldStore';
import { patchOpening, useOpening } from '../../opening';
import { ARTS, gearDelta, nextFloor } from './approach';
import './trial.css';

type Preview = Extract<ReturnType<typeof previewLoadout>, {status:'ready'}>;
const marks = {
  split:'命中分剑', storm:'引雷连击', venom:'闪身留毒', bell:'化解破弹', orbit:'双环护身', reflux:'汲血凝盾',
};
const read = useWorldStore.getState;
export function trialFor(id: string, slot?: EquipmentSlot, floor?: number) {
  const state = read();
  return previewLoadout(state, { kind: 'owned', id, slot }, {
    plan: { form: state.towerInk.form, stance: state.towerInk.stance, auto: state.towerInk.auto },
    floor: floor ?? nextFloor(state.bestTowerWave, towerWorldLimit(state.ascensionCount > 0, state.immortalRank)),
    saveEpoch: state.saveEpoch,
  });
}

export function useTrial(preview: ReturnType<typeof trialFor> | null, observe = true) {
  const [message, setMessage] = useState('');
  const {gear} = useOpening();
  const id = preview?.status === 'ready' && preview.action ? preview.id : undefined;
  useEffect(() => {
    setMessage('');
    if(observe && id)journey.bind()({type:'compare',id});
    if (observe && id && gear?.id !== id) patchOpening({ gear: { id, comparison: 'seen' } });
  }, [id]);
  const decide = preview?.action && equipDecision(preview.action, read);
  return {message, act(choice: 'confirm'|'keep', undo = false) {
    if (!id || !decide) return false;
    const result = decide(choice);
    if (result !== 'equipped' && result !== 'keep') {
      setMessage(result === 'save-unconfirmed' ? '存档未确认，请先检查存档。' : '装备或战况有变，请重新比较。');
      return false;
    }
    journey.bind()({type:'decision',id:undo&&gear?gear.id:id,choice:undo?'reverted':result==='keep'?'kept':'equipped'});
    patchOpening({ gear: { id: undo && gear ? gear.id : id, comparison: undo ? 'reverted' : result === 'keep' ? 'kept' : 'equipped' } });
    return true;
  }};
}

export function TrialReading({view}: {view:Preview}) {
  const {before, after, changes} = view;
  const natal = useWorldStore(s=>s.natalWeaponId);
  const stats = gearDelta(before.tower, after.tower);
  const main = [stats.find(row => !row.down), stats.find(row => row.down)];
  return <div className="trial-reading" data-preview={view.id}>
    <div>{changes.mechanisms.map(({key, from, to}) =>
      <span key={key} data-loss={to < from}>{to > from ? '↑' : '↓'} {marks[key]} </span>)}
      {main.map(row => row && <span key={row.label} data-loss={row.down}>{row.down?'降':'升'} · {row.label} {row.before} → {row.after} </span>)}</div>
    <details>
      <summary>仍用{ARTS[after.tower.form].name} · 第 {after.tower.floor} 层得失</summary>
      {after.favoredForm && after.favoredForm !== after.tower.form && <p>契合{ARTS[after.favoredForm].name}，可在塔前另换兵形。</p>}
      {stats.map(row => <div key={row.label} data-loss={row.down}>{row.label}　{row.before} → {row.after}</div>)}
      {changes.reactions.gained.map(s => <p key={s}>新增 {s}</p>)}
      {changes.reactions.lost.map(s => <p key={s}>失去 {s}</p>)}
      {before.natal.boundActive && !after.natal.boundActive && <p>本命仍在，卸下后加成暂歇。</p>}
      {view.displaced && <p>换下的{view.displaced==='relic_wooden_sword'&&natal!==view.displaced?'青竹剑':RELIC_MAP[view.displaced].name}仍在，可换回。</p>}
    </details>
  </div>;
}
