import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import { SPIRIT_FIRES } from '../../../data/alchemyDepth';
import { CURIO_MAP } from '../../../data/curios';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { STAR_CORE_MAP } from '../../../data/starCores';
import { canInheritRelic, reincarnationBagLimits } from '../../../engine/prestigeEngine';
import { useWorldStore } from '../../../store/worldStore';
import { getPowerMode, subscribePower } from '../../../utils/powerProfile';
import { relicGlyph } from '../../visuals/InkGlyph';
import { ItemTile } from '../../visuals/ItemTile';

/** Only the visible ink rolls. Assistive readers, buttons and game rules
 * always get the exact number, never an animation's intermediate value. */
export function FerryCount({ value, rise = false }: { value: number; rise?: boolean }) {
  const mode = useSyncExternalStore(subscribePower, getPowerMode);
  const number = useRef<HTMLSpanElement>(null);
  const last = useRef(rise ? 0 : value);
  useLayoutEffect(() => {
    const node = number.current;
    if (!node) return;
    const from = last.current;
    last.current = value;
    if (mode !== 'rich' || from === value) {
      node.textContent = String(value);
      return;
    }
    const start = performance.now();
    const duration = rise ? 520 : 210;
    let frame = 0;
    function roll(time: number) {
      const t = Math.min(1, Math.max(0, time - start) / duration);
      if (number.current) number.current.textContent = String(Math.round(value + (from - value) * (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(roll);
    }
    roll(start);
    return () => cancelAnimationFrame(frame);
  }, [mode, rise, value]);

  return <span className="ferry-number" data-value={value} role="img" aria-label={String(value)}>
    <span ref={number} key={value} aria-hidden="true">{value}</span>
  </span>;
}

const slots = {
  relic: ['法宝', '法宝随境界渐醒，淬得深的醒得早。器灵与天劫铭仍在。'],
  core: ['星核', '来世问道星盘一开，便可镶入。'],
  fire: ['异火', '只携一缕火种。再入金丹，到丹房引火重燃。'],
  curio: ['奇珍', '来世入山时，便陈在博古架上。'],
} as const;

type Slot = keyof typeof slots;
const order: Slot[] = ['relic', 'core', 'fire', 'curio'];

export function RitualBag() {
  const s = useWorldStore();
  const [slot, choose] = useState<Slot>('relic');
  const limits = reincarnationBagLimits(s);
  const reserved = s.lives?.plan.gift?.item;
  const eligible = s.ownedRelics.filter(id => canInheritRelic(s, id));
  const counts = {
    relic: [s.inheritedRelicIds.length, limits.relics, eligible.length],
    core: [s.inheritedStarCores.length, limits.cores, s.ownedStarCores.length],
    fire: [Number(!!s.inheritedSpiritFire), limits.fire, s.spiritFires.length],
    curio: [s.inheritedCurios.length, limits.curios, s.ownedCurios.length],
  };
  const [count, limit, total] = counts[slot];
  const full = count >= limit && slot !== 'fire';
  const sound = (change: () => void) => {
    change();
    inkSynth.playChime(1);
  };

  return <div className="ferry-bag" data-ferry-packing="">
    <nav aria-label="行囊四物">
      {order.map(id => <button type="button" key={id} data-ferry-slot={id}
        aria-pressed={slot === id} onClick={() => choose(id)}>
        {slots[id][0]}<small><FerryCount value={counts[id][0]} /> / {counts[id][1]}</small>
      </button>)}
    </nav>
    <p>{slots[slot][1]}</p>
    {slot === 'relic' && reserved && RELIC_MAP[reserved] &&
      <p>{RELIC_MAP[reserved].name}已许给门下。若要随身，须先到「留于世间」改主意。</p>}
    {!total ? <p className="ferry-empty">这世尚无可带的{slots[slot][0]}。</p> :
      <div className="tile-grid">
        {slot === 'relic' && eligible.map(id => {
          const item = RELIC_MAP[id];
          const picked = s.inheritedRelicIds.includes(id);
          return <ItemTile key={id} data-ferry-item={id} name={item.name} rank={item.rarity} glyph={relicGlyph(item)}
            aria-pressed={picked} badge={picked ? '已带' : id === reserved ? '留赠' : undefined}
            disabled={id === reserved || (!picked && full)} onClick={() => sound(() => s.toggleInheritedRelic(id))} />;
        })}
        {slot === 'core' && s.ownedStarCores.map(id => {
          const picked = s.inheritedStarCores.includes(id);
          return <ItemTile key={id} data-ferry-item={id} name={STAR_CORE_MAP[id].name} glyph={{ kind: 'cosmos', tone: 'violet' }}
            aria-pressed={picked} badge={picked ? '已带' : undefined}
            disabled={!picked && full} onClick={() => sound(() => s.toggleInheritedStarCore(id))} />;
        })}
        {slot === 'fire' && s.spiritFires.map(id => {
          const picked = s.inheritedSpiritFire === id;
          return <ItemTile key={id} data-ferry-item={id} name={SPIRIT_FIRES[id].name} short={SPIRIT_FIRES[id].short}
            glyph={{ kind: 'charm', tone: 'gold' }} aria-pressed={picked} badge={picked ? '已带' : undefined}
            onClick={() => sound(() => s.chooseInheritedSpiritFire(picked ? null : id))} />;
        })}
        {slot === 'curio' && s.ownedCurios.map(id => {
          const picked = s.inheritedCurios.includes(id);
          return <ItemTile key={id} data-ferry-item={id} name={CURIO_MAP[id].name} glyph={{ kind: 'charm', tone: 'jade' }}
            aria-pressed={picked} badge={picked ? '已带' : undefined}
            disabled={!picked && full} onClick={() => sound(() => s.toggleInheritedCurio(id))} />;
        })}
      </div>}
    {full && total > count && <p>匣中已满。先点一下要取出的，再放入新的一件。</p>}
  </div>;
}
