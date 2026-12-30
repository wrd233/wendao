import { useLayoutEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { weaponSpriteAsset } from '../../data/towerEcology';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { swordForms, swordSeals } from '../../engine/swordDeck/equipment';
import { inkForms, type TowerPlan } from '../../engine/towerFusion';
import { BATTLE_MOVES } from '../../engine/towerInk/moves';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { ARTS, FORMS, STANCES, artName } from '../panels/tower/approach';

function ArtMark({ form }: {form: TowerPlan['form']}) {
  return <img src={weaponSpriteAsset(form)} alt="" aria-hidden="true" draggable={false} className="vt-mark" style={{ objectFit: 'contain' }} />;
}

function Rhythm({ plan }: {plan: TowerPlan}) {
  const beats = BATTLE_MOVES[ARTS[plan.form].name][STANCES[plan.stance]].parts;
  return <svg viewBox="0 0 128 12" className="tf-rhythm" aria-hidden="true">
    <path d="M0 6H128" stroke="currentColor" strokeWidth=".8" opacity=".5"/>
    {beats.map(([beat, kind, strength]) =>
      <circle key={kind + beat} cx={beat * 6 + 4} cy="6" r={1.5 + strength / 50} fill="currentColor"
        style={{ animationDelay: beat * 40 + 'ms' }}/>)}
  </svg>;
}

// Only subscribe to changes in the outfit and its history, never to world
// ticks. The tablet stays mounted on the way from the gate to the defeat view.
function useEquipment() {
  useGameStore(useShallow(s => [
    s.realmIndex, s.daoEvidence, s.daoTiers, s.everDaoTiers, s.towerInk.form, s.towerInk.stance,
    s.ownedRelics, s.phantomRelicIds, s.starterReplicaIds, s.historicalRelics, s.historicalTechniques,
    s.relicStars, s.relicRefineLevels, s.unlockedTechniques, s.equippedRelics, s.equippedBySlot,
    s.relicInscriptions, s.sectTeaching, s.trials, s.natalWeaponId, s.saveEpoch,
  ]));
  return useGameStore.getState();
}

export default function TowerForms({ plan }: {plan: TowerPlan}) {
  const state = useEquipment();
  const access = swordForms(state);
  const active = access[inkForms[plan.form]];
  const tablet = useRef<HTMLDivElement>(null);
  // The defeat overlay replaces the gate but shares its stage. Keep the mark
  // local to that outing: never write it to the document or the player's save.
  useLayoutEffect(() => {
    const stage = tablet.current?.closest<HTMLElement>('.vt-stage');
    if (stage) stage.dataset.secondStance = String(active.second);
  }, [active.second]);
  const [wish, setWish] = useState<TowerPlan['form'] | 'B'>();
  const path = wish && wish !== 'B' ? access[inkForms[wish]] : undefined;
  const note = path && !path.learned ? path.hint : wish === 'B' && !active.second ? active.secondHint : '';
  const line = swordSeals(state, inkForms[plan.form]).lines[0];
  const art = ARTS[plan.form];
  const formName = COMBAT_FORMS[inkForms[plan.form]].name;
  return <div ref={tablet} className="vt-discipline">
    <div className="vt-forms" role="group" aria-label="兵形">
      {FORMS.map(form => {
        const gate = access[inkForms[form]];
        return <button type="button" key={form} data-form={form} aria-disabled={!gate.learned}
          title={gate.learned ? COMBAT_FORMS[inkForms[form]].name : gate.hint}
          aria-pressed={plan.form === form} onClick={() => {
            if (!gate.learned) return setWish(form);
            setWish(undefined);
            state.setPlan({ ...plan, form, stance: gate.second ? plan.stance : 'A' });
          }}>
          <ArtMark form={form} /><span>{ARTS[form].name}</span>
        </button>;
      })}
    </div>
    <div className="vt-awaken" data-sword-hint="" role="status" data-wish={!!note}>
      {note || line || (formName + ' · ' + STANCES[plan.stance] + '式' + (!active.second ? '　轻触暗印，寻一件有缘之器' : ''))}
    </div>
    <div className="vt-stances" role="group" aria-label="甲乙定式">
      {(['A', 'B'] as const).map(stance => {
        const locked = stance === 'B' && !active.second;
        return <button type="button" key={stance} data-stance={stance} aria-disabled={locked}
          aria-pressed={plan.stance === stance} onClick={() => {
            if (locked) return setWish('B');
            setWish(undefined);
            state.setPlan({ ...plan, stance });
          }}>
          <strong><i>{STANCES[stance]}</i>{locked ? '变招未悟' : artName({...plan, stance})}</strong>
          <span>{locked ? '筑基或升星可悟' : art[stance]}</span>
          {!locked && <Rhythm key={plan.form + plan.stance} plan={{ ...plan, stance }} />}
        </button>;
      })}
    </div>
  </div>;
}
