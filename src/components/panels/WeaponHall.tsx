import { useState } from 'react';
import { phantomStage, PHANTOM_STAGES } from '../../engine/phantomEngine';
import { LEGENDARY_EFFECTS } from '../../data/gearSets';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { activeGearSets, equipRelicSlot } from '../../engine/gearSetEngine';
import { equipmentTraining } from '../../engine/equipmentCollection';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { useGameStore } from '../../store/useGameStore';
import { useSceneUi } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { Armament } from '../visuals/Armament';
import { RANK_NAMES } from '../visuals/ItemTile';
import { BuildChanges } from './BuildChanges';

export function WeaponHall({ inspect }: {inspect: (id:string) => void}) {
  const state = useGameStore();
  const { navigateTo, back } = useSceneUi();
  const weapons = state.ownedRelics.filter(id => RELIC_MAP[id].slot === 'weapon').reverse();
  const current = state.equippedBySlot.weapon;
  const [choice, choose] = useState(current);
  const id = choice && weapons.includes(choice) ? choice : current ?? weapons[0];
  const item = RELIC_MAP[id];
  const worn = current === id;
  const old = current ? RELIC_MAP[current] : null;
  const swap = worn ? null : equipRelicSlot(state,'weapon',id);
  const before = activeGearSets(state);
  const phase = phantomStage(state,id);
  const stats = computeDerivedStats(state);
  const training = equipmentTraining(state,'relic',id);
  return <div className="weapon-hall">
    <button className="moon-window" aria-label={`端详${item.name}`} onClick={()=>inspect(id)}>
      <span className="moon-lattice"/>
      <Armament key={id} item={item}/>
      <span className="sword-dais"/>
    </button>
    <section key={id} className="weapon-reading" data-local-scroll tabIndex={0} aria-label="主兵与得失">
      <small aria-live="polite">{worn ? '已佩 · 主兵' : '试换 · 未生效'}　{RANK_NAMES[item.rarity]} · {training.stars} 星</small>
      <h3>{item.name}</h3>
      {!worn && <p>当前主兵　{old?.name ?? '空位'}</p>}
      {!swap && <p>{item.description}</p>}
      {phase < 4 && <p>虚影 · {PHANTOM_STAGES[phase].name}{phase < 3 ? ' · 器韵未醒' : ''}</p>}
      {!swap && phase >= 3 && item.legendaryEffect && <p>器韵 · {LEGENDARY_EFFECTS[item.legendaryEffect]}</p>}
      {swap ? <>
        {state.equippedBySlot.natal === id && <p className="loss">从本命位移至主兵，本命位将空出</p>}
        <BuildChanges state={state} patch={swap}/>
      </> : worn ? <div className="build-diff">
        <strong>兵形 · {COMBAT_FORMS[stats.combatForm.id].name}</strong>
        <span>剑伤 {stats.swordDamage.toLocaleString('zh-CN',{maximumFractionDigits:2})}　攻速 {stats.swordAttackSpeed.toFixed(2)}　飞剑 {stats.swordCount}</span>
        {before.filter(s => s.two).map(s=><span key={s.id}>{s.name} · {s.four?'四':'两'}件共鸣</span>)}
      </div> : <p>暂不能换入，请在详情查看穿戴限制。</p>}
    </section>
    <div className="hall-actions">
      <button className="ink-action" data-guide="gear-inspect" onClick={()=>inspect(id)}>详情与养成</button>
      {worn ? state.unlockedSystems.includes('combat') && <button className="ink-primary" onClick={()=>back?.label === '挑战' ? back.restore() : navigateTo('combat')}>入塔试剑</button>
        : <button className="ink-primary" disabled={!swap} onClick={()=>state.equipRelicSlot('weapon',id)}>换上主兵</button>}
    </div>
    {weapons.length>1 && <div className="weapon-rack" ref={horizontalWheelRef} data-local-scroll aria-label="主兵架">
      {weapons.map(key=><button key={key} aria-pressed={id===key} onClick={event=>{
        choose(key);
        event.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'});
      }}><Armament item={RELIC_MAP[key]}/>{current===key?'佩 · ':''}{RELIC_MAP[key].name}</button>)}
    </div>}
  </div>;
}
