import { useLayoutEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { swordForms, swordSeals } from '../../engine/swordDeck/equipment';
import { inkForms, type TowerPlan } from '../../engine/towerFusion';
import { BATTLE_MOVES } from '../../engine/towerInk/moves';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { ARTS, FORMS, STANCES, artName } from '../panels/tower/approach';

const strokes = {
  sword: 'M8 32L13 27M8 21L20 33M13 24L28 7L35 5L33 12L16 27ZM17 24L29 12',
  blade: 'M7 33L15 25M8 20L19 31M12 23Q24 13 31 4L35 16Q24 26 17 28ZM18 23Q25 20 31 14',
  thunder: 'M22 4C9 3 5 15 7 21M29 9Q39 17 32 27M25 6L10 23L19 22L15 36L31 16L22 17Z',
  gu: 'M20 10C10 1 2 8 6 15Q9 21 17 20Q6 23 9 32Q16 35 20 25Q24 35 31 32Q34 23 23 20Q31 21 34 15C38 8 30 1 20 10ZM20 10V27M18 6L16 3M22 6L24 3',
  star: 'M20 6C36 6 41 27 24 34C10 39 1 21 7 15M8 12L28 27L28 9L8 25ZM20 13L22 18L27 20L22 22L20 27L18 22L13 20L18 18Z',
};

function ArtMark({ form }: {form: TowerPlan['form']}) {
  return <svg viewBox="0 0 40 40" aria-hidden="true" className="vt-mark">
    <path d={strokes[form]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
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
