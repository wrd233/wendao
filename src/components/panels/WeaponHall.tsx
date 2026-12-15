import { MAX_RELIC_LEVEL, relicSpiritLevel } from '../../engine/progressionEngine';
import { phantomStage, PHANTOM_STAGES } from '../../engine/phantomEngine';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { equipRelicSlot } from '../../engine/gearSetEngine';
import { equipmentTraining } from '../../engine/equipmentCollection';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { useViewSelection } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { Armament } from '../visuals/Armament';
import { RANK_NAMES } from '../visuals/ItemTile';
import { MechanismChange, RelicSignature } from './tower/BuildRibbon';

export function WeaponHall({ inspect, climb }: {inspect: (id:string) => void; climb: () => void}) {
  const state = useGameStore();
  const weapons = state.ownedRelics.filter(id => RELIC_MAP[id].slot === 'weapon').reverse();
  const current = state.equippedBySlot.weapon;
  const [choice, choose] = useViewSelection('hall-choice',current);
  const id = choice && weapons.includes(choice) ? choice : current ?? weapons[0];
  const item = RELIC_MAP[id];
  const worn = current === id;
  const old = current ? RELIC_MAP[current] : null;
  const swap = worn ? null : equipRelicSlot(state,'weapon',id);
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
      <span className="hall-scroll">{worn ? '已佩' : '试换'}{natal && ' · 本命'}</span>
    </button>
    <section key={id} className="weapon-reading" data-local-scroll tabIndex={0} aria-label="主兵与得失">
      <h3 aria-live="polite"><span className="grade-seal" title={rank}>{rank[0]}</span>{item.name}</h3>
      {phase < 4 && <small>虚影 · {PHANTOM_STAGES[phase].name}{phase < 3 && ' · 器韵未醒'}</small>}
      <RelicSignature state={state} id={id}/>
      {swap ? <>
        <small>试换 · {old ? '将替下' + old.name : '主兵位空闲'}</small>
        {state.equippedBySlot.natal === id && <div className="loss">移至主兵，本命位将空出</div>}
        <MechanismChange state={state} patch={swap} brief/>
      </> : !worn && <p>暂不能换入，请在鉴兵查看限制。</p>}
    </section>
    <div className="hall-actions">
      <button className="ink-action" data-guide="gear-inspect" onClick={()=>inspect(id)}>{swap ? '鉴兵 · 对比' : '鉴兵 · 养成'}</button>
      {!worn && current && <button className="ink-action" onClick={()=>choose(current)}>撤选</button>}
      {worn ? state.unlockedSystems.includes('combat') && <button className="ink-primary" data-gear="climb" onClick={climb}>入塔试剑</button>
        : <button className="ink-primary" disabled={!swap} onClick={()=>state.equipRelicSlot('weapon',id)}>换上主兵</button>}
    </div>
    {weapons.length>1 && <div className="weapon-rack" ref={horizontalWheelRef} data-local-scroll aria-label="主兵架">
      {weapons.map(key=><button key={key} data-weapon={key} aria-pressed={id===key} onClick={event=>{
        choose(key);
        event.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'});
      }}><Armament item={RELIC_MAP[key]}/>{current===key?'佩 · ':''}{RELIC_MAP[key].name}</button>)}
    </div>}
  </div>;
}
