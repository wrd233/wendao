import { useLayoutEffect } from 'react';
import { useOpening, patchOpening } from '../opening';
import { trialFor, TrialReading, useTrial } from './tower/Trial';
import { ChevronRight } from 'lucide-react';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { MAX_RELIC_LEVEL, relicSpiritLevel } from '../../engine/progressionEngine';
import { phantomStage } from '../../engine/phantomEngine';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { GearReadings } from './BuildChanges';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { inkSynth } from '../../audio/inkSynth';
import { equipRelicSlot } from '../../engine/gearSetEngine';
import { equipmentTraining } from '../../engine/equipmentCollection';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { useViewSelection } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { Armament } from '../visuals/Armament';
import { RANK_NAMES } from '../visuals/ItemTile';
import { MechanismChange, RelicSignature } from './tower/BuildRibbon';

// Reveal the current blade on entry, undo or rotation. Move only this rail:
// scrolling its ancestors would displace the stage or a guide spotlight.
function revealChoice(button: HTMLButtonElement | null) {
  const strip = button?.parentElement;
  if (!strip || !button) return;
  const reveal = () => {
    const left = button.offsetLeft - strip.scrollLeft;
    if (left < 3 || left + button.offsetWidth > strip.clientWidth - 3) {
      strip.scrollLeft += left + (button.offsetWidth - strip.clientWidth) / 2;
    }
  };
  reveal();
  const resize = new ResizeObserver(reveal);
  resize.observe(strip);
  resize.observe(button);
  return () => resize.disconnect();
}

export function WeaponHall({ inspect, climb, form }: {
  inspect: (id:string) => void; climb: () => void; form: keyof typeof COMBAT_FORMS;
}) {
  const state = useGameStore();
  const weapons = state.ownedRelics.filter(id => RELIC_MAP[id].slot === 'weapon').reverse();
  const current = state.equippedBySlot.weapon;
  // A trial belongs to the outfit it compared against. If the player equips
  // a different blade in the library, return to that blade, not a stale trial.
  const [choice, select] = useViewSelection('hall-choice', { from: current, id: current });
  const { inspectId } = useOpening();
  useLayoutEffect(() => {
    if (inspectId && weapons.includes(inspectId)) {
      select({from:current,id:inspectId});
      patchOpening({inspectId:undefined});
    }
  }, [inspectId]);
  const choose = (nextId: string) => {
    if (nextId !== id) inkSynth.play({ kind: 'draw' });
    select({ from: current, id: nextId });
  };
  const id = choice.from === current && choice.id && weapons.includes(choice.id)
    ? choice.id : current ?? weapons[0];
  const item = RELIC_MAP[id];
  const worn = current === id;
  const swap = worn ? null : equipRelicSlot(state,'weapon',id);
  const view = swap ? trialFor(id) : null;
  const trial = useTrial(view);
  // Only derive the two outfits while actually trying another weapon.
  const currentStats = swap && computeDerivedStats(state);
  const previewStats = swap && computeDerivedStats({ ...state, ...swap });
  const next = previewStats?.combatForm.id;
  const natal = state.natalWeaponId === id;
  const spirit = relicSpiritLevel(state.relicSpiritExp[id] ?? 0);
  const phase = phantomStage(state,id);
  const rank = RANK_NAMES[item.rarity];
  const training = equipmentTraining(state,'relic',id);
  return <div className="weapon-hall">
    <button className="moon-window" data-phase={phase} data-natal={natal}
      aria-label={`端详${item.name} · ${rank} · ${training.stars}星 · 器灵${spirit}阶${natal?' · 本命':''}`} onClick={()=>inspect(id)}>
      <span className="moon-lattice"/>
      {spirit > 0 && <svg className="blade-spirit" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="49" pathLength={MAX_RELIC_LEVEL} strokeDasharray={`${spirit} ${MAX_RELIC_LEVEL}`}/>
      </svg>}
      <Armament key={id} item={item}/>
      <span className="sword-dais" aria-hidden="true">
        {Array.from({length:5},(_,i)=><i key={i} data-lit={i<training.stars}/>)}
      </span>
      <span className="hall-scroll">{worn ? '已佩' : '试换后'}{natal && ' · 本命'}</span>
    </button>
    <section key={id} className="weapon-reading" data-local-scroll tabIndex={0} aria-label="主兵与得失">
      <h3 aria-live="polite"><span className="grade-seal">{rank}{phase < 4 && ' · 虚影'}</span>{item.name}</h3>
      {!swap && <RelicSignature state={state} id={id} where="hall"/>}
      {view?.status === 'ready' && <TrialReading view={view}/>}
      {trial.message && <p role="alert">{trial.message}</p>}
      {previewStats && currentStats && <details><summary>常驻属性</summary><GearReadings current={currentStats} preview={previewStats}/></details>}
      <div className="hall-change">
        {swap ? <>
          {state.equippedBySlot.natal === id && <span className="loss">空出本命位</span>}
          {next && next !== form && <span className="hall-turn">器物契合{COMBAT_FORMS[next].name}</span>}
          <MechanismChange state={state} patch={swap} brief/>
        </> : !worn && <small>暂不可佩</small>}
      </div>
    </section>
    <div className="hall-actions">
      <button className="ink-action" data-guide="gear-inspect" onClick={()=>inspect(id)}>{worn ? '查看与祭炼' : '看详情'}<ChevronRight size={15} aria-hidden="true"/></button>
      {!worn && current && <button className="ink-action" data-gear="return" onClick={()=>{ trial.act("keep"); choose(current); }}>撤回</button>}
      {worn ? state.unlockedSystems.includes('combat') && <button className="ink-primary" data-gear="climb" onClick={climb}>入塔试剑</button>
        : <button className="ink-primary" disabled={!swap} onClick={() => {
            if (trial.act('confirm')) inkSynth.play({ kind: 'draw' });
          }}>换上主兵</button>}
    </div>
    {weapons.length>1 && <div className="weapon-rack" ref={horizontalWheelRef} data-local-scroll role="group" aria-label="主兵架">
      {weapons.map(key => <button key={key} data-weapon={key} aria-pressed={id === key}
        ref={id === key ? revealChoice : undefined} onClick={() => choose(key)}>
        <Armament item={RELIC_MAP[key]}/>{current === key && <span className="gf-worn">佩</span>}{RELIC_MAP[key].name}
      </button>)}
    </div>}
  </div>;
}
