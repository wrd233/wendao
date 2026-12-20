import { lazy, Suspense, useEffect, useState } from 'react';
import type { EquipmentSlot } from '../../data/gearSets';
import * as api from '../../store/natalCraft';
import { scenario, explain, mark, nameOf, type Match, type Piece } from './reading';
import { Duel } from './Duel';
import { readGrowthBattle } from '../../engine/natalCraft/growth/battle';
import { useWorldStore } from '../../store/worldStore';
import { journey } from '../journeySession';
import { patchOpening } from '../opening';
import type { Rematch } from '../panels/tower/towerRun';

const ThreeWays=lazy(()=>import('./ThreeWays'));
type Decision = '已换上' | '保留原装' | '已换回';
type Offer = { piece: Piece; original?: Piece; ticket: api.OriginalTicket23 };
type Props = {
  species: string;
  slot: EquipmentSlot;
  floor: number;
  pills: number;
  originalName?: string | null;
  answer: string;
  decide: (answer: Decision) => void;
  testing: boolean;
  test: () => void;
  retry: (actual: Rematch) => void;
};
export default function Encounter({
  species,
  slot,
  floor,
  pills,
  answer,
  decide,
  testing,
  test,
  retry,
  originalName,
}: Props) {
  const [offer, set] = useState<Offer>();
  const [match, show] = useState<Match>();
  const [error, warn] = useState('');
  const [refresh, renew] = useState(0);
  const [handedOff] = useState(() => new WeakSet<api.OriginalTicket23>());
  useEffect(() => {
    const book = api.listOriginals23();
    const candidates = book.items.filter(
      (o) => o.species === species && o.phase === 'body' && o.owner === 'self' && o.holder === 'self',
    );
    if (candidates.length !== 1) {
      warn('原物不唯一或未在手中，请到藏剑阁按印记选择。');
      return;
    }
    const piece = candidates[0],
      original = book.items.find((o) => o.id === book.slots[slot]);
    const q = api.previewOriginalAction23({ type: 'life', action: { kind: 'equip', id: piece.id, slot } });
    if (!q.ok) {
      warn(explain(q.reason));
      return;
    }
    set({ piece, original, ticket: q.ticket });
    return () => {
      api.cancelOriginalAction23(q.ticket);
    };
  }, [species, slot, refresh]);
  useEffect(() => {
    if (!offer) return;
    const m = api.beginOriginalTrial23(scenario(floor), offer.ticket);
    if (!m.ok) {
      warn(explain(m.reason));
      return;
    }
    show(m);
    return () => {
      if (!handedOff.has(m.trial)) api.cancelOriginalTrial23(m.trial);
    };
  }, [offer, floor, handedOff]);
  function current(side: 'before' | 'after') {
    if (!match) return true;
    if (
      JSON.stringify(scenario(floor).plan) !== JSON.stringify(match.encounter.plan) ||
      !api.recheckOriginalTrial23(match.trial, side).ok
    ) {
      warn('开局有变，请返回战果重新比较。');
      return false;
    }
    return true;
  }
  function confirm(next: Decision) {
    if (!offer) return;
    const undo = next === '已换回';
    if (!current(undo ? 'after' : 'before')) return;
    if (next !== '保留原装') {
      const obj = undo ? offer.original : offer.piece;
      if (!obj) return;
      const q = undo
        ? api.previewOriginalAction23({ type: 'life', action: { kind: 'equip', id: obj.id, slot } })
        : null;
      if (q && !q.ok) {
        warn(explain(q.reason));
        return;
      }
      const ticket = q?.ticket ?? offer.ticket;
      const r = api.commitOriginalAction23(ticket, { deliberate: true });
      if (!r.ok) {
        if (undo) api.cancelOriginalAction23(ticket);
        warn(explain(r.reason));
        return;
      }
      const debit = api.readOriginalDebit24(ticket);
      if (
        r.duplicate ||
        debit?.objectId !== obj.id ||
        debit.changes.length ||
        api.listOriginals23().slots[slot] !== obj.id
      ) {
        warn('回执有变，请回战果核对当前佩位。');
        return;
      }
    }
    const choice = undo ? 'reverted' : next === '已换上' ? 'equipped' : 'kept';
    journey.bind()({ type: 'decision', id: species, choice });
    patchOpening({ gear: { id: species, comparison: choice } });
    warn('');
    decide(next);
  }
  function rematch() {
    if (!match) return;
    const side = answer === '已换上' ? 'after' : 'before';
    if (!current(side)) return;
    const actual = api.prepareOriginalRematch24(match.trial, side);
    if (!actual.ok) {
      warn(explain(actual.reason));
      return;
    }
    handedOff.add(match.trial);
    retry(actual);
  }
  const equipped = answer === '已换上';
  const carriers = answer ? readGrowthBattle(useWorldStore.getState()).carriers : [];
  return (
    <>
      {answer && (
        <small data-participants={carriers.map((o) => o.id).join(',')}>
          当前佩戴 ·{' '}
          {carriers.map(c=>{const item=api.listOriginals23().items.find(o=>o.id===c.id);return item?nameOf(item):'未知原件'}).join('、') ||
            '暂无原物'}
        </small>
      )}
      {!answer && offer && (
        <small>
          {mark(offer.piece)}
          {offer.original ? ' · 将换下' + originalName + '（' + mark(offer.original) + '）' : ''}
        </small>
      )}
      {error && <p role="alert">{error}</p>}
      {!answer && error && (
        <button
          onClick={() => {
            show(undefined);
            set(undefined);
            warn('');
            renew((n) => n + 1);
          }}
        >
          重读原物
        </button>
      )}
      {!answer && testing && match && <Duel match={match} />}
      {!answer && !testing && (
        <button className="ink-action" onClick={test}>
          同敌试战
        </button>
      )}
      {!answer && testing && offer?.original && <Suspense fallback={null}><ThreeWays floor={floor} source={offer.piece} keeper={offer.original}/></Suspense>}
      {offer && (
        <div className="echo-actions">
          {answer ? (
            <>
              <button className="ink-primary" data-trial="retry" onClick={rematch}>
                再战第 {floor} 层{pills ? ' · 用丹 ' + pills + ' 枚' : ''}
              </button>
              {equipped && offer.original && (
                <button className="ink-action" data-trial="undo" onClick={() => confirm('已换回')}>
                  换回{originalName}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                className="ink-primary"
                data-trial="equip"
                disabled={!match}
                onClick={() => confirm('已换上')}
              >
                换上{nameOf(offer.piece)}
              </button>
              <button
                className="ink-action"
                data-trial="keep"
                disabled={!match}
                onClick={() => confirm('保留原装')}
              >
                保留原装
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
