import { useEffect, useState } from 'react';
import type { EquipmentSlot } from '../../data/gearSets';
import * as api from '../../store/natalCraft';
import { scenario, explain, type Match } from './reading';
import { Duel } from './Duel';

export default function Encounter({
  species,
  slot,
  floor,
  check,
}: {
  species: string;
  slot: EquipmentSlot;
  floor: number;
  check: { current: (() => boolean) | null };
}) {
  const [result, set] = useState<Match | string>();
  useEffect(() => {
    const book = api.listOriginals23();
    const candidates = book.items.filter(
      (o) => o.species === species && o.phase === 'body' && o.holder === 'self' && o.owner === 'self',
    );
    if (candidates.length !== 1) {
      set('有同名器或原物不在手中，请到藏剑阁按印记选择。');
      return;
    }
    const q = api.previewOriginalAction23({
      type: 'life',
      action: { kind: 'equip', id: candidates[0].id, slot },
    });
    if (!q.ok) {
      set(explain(q.reason));
      return;
    }
    const m = api.beginOriginalTrial23(scenario(floor), q.ticket);
    if (m.ok)
      check.current = () =>
        JSON.stringify(scenario(floor).plan) === JSON.stringify(m.encounter.plan) &&
        api.recheckOriginalTrial23(m.trial, 'before').ok;
    set(m.ok ? m : explain(m.reason));
    return () => {
      check.current = null;
      api.cancelOriginalAction23(q.ticket);
      if (m.ok) api.cancelOriginalTrial23(m.trial);
    };
  }, [species, slot, floor, check]);
  return typeof result === 'string' ? <p>{result}</p> : result ? <Duel match={result} /> : null;
}
