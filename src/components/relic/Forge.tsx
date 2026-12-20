import { useLayoutEffect, useRef, useState } from 'react';
import { CARRIERS, type Species } from '../../engine/natalCraft/combat/carriers';
import { forgeOccupancy23 } from '../../engine/natalCraft/combat/fitted';
import type { Shape } from '../../engine/natalCraft/combat/shaping';
import {
  previewOriginalForge23,
  forecastOriginalForgeTrial23,
  type OriginalAction23,
} from '../../store/natalCraft';
import { explain, herbs, scenario, type Piece } from './reading';
import { Duel } from './Duel';
const names = {
  outward: '去势',
  return: '回锋',
  impact: '劈中',
  reflection: '反照',
  reservoir: '蓄满',
  ward: '守势',
  rebound: '反震',
  'child-impact': '子剑',
};
export function describeShape(a: Shape) {
  return [
    names[a.trigger],
    { origin: '原敌', crowd: '敌群', threat: '险敌', relay: '接力' }[a.aim],
    a.branches ? '分枝 ' + a.branches : '独锋',
    a.tether ? '牵引' : '',
    a.hold ? '蓄力 ' + a.hold : '',
    a.route === 'crossing' ? '沿途释放' : '定点',
  ]
    .filter(Boolean)
    .join(' · ');
}
export function Forge({
  o,
  quote,
  draft,
}: {
  o: Piece;
  draft?: Extract<OriginalAction23, { type: 'forge' }>;
  quote: (label: string, a: OriginalAction23) => void;
}) {
  const c = CARRIERS[o.species as Species];
  const start: Shape = o.installed?.shape ?? {
    payload: 'native',
    trigger: c.triggers[0],
    aim: 'origin',
    branches: 0,
    tether: false,
    hold: 0,
    route: 'sealed',
  };
  const [a, set] = useState(draft?.shape ?? start),
    [ids, choose] = useState(draft ? [...(draft.sourceIds ?? [])] : (o.installed?.sources ?? []));
  const [test, show] = useState<ReturnType<typeof forecastOriginalForgeTrial23>>();
  const result = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (test) result.current?.scrollIntoView({ block: 'nearest' });
  }, [test]);
  const change = (shape: Partial<Shape>) => {
    set({ ...a, ...shape });
    show(undefined);
  };
  const taken = o.scars.filter((x) => x.choice === 'taken');
  const sourceIds = a.payload === 'native' ? [] : ids.length ? ids : undefined;
  const q = previewOriginalForge23(o.id, a, sourceIds);
  const fork = ['bamboo', 'filament', 'vessel'].includes(c.body);
  const x = a.trigger === 'return' ? 30 : 246,
    y = { origin: 53, crowd: 32, threat: 76, relay: 52 }[a.aim];
  return (
    <>
      <svg className="weave" viewBox="0 0 280 108" aria-label="草图，非命中记录">
        {[0, 1, 2].slice(0, a.branches + 1).map((i) => {
          const end = y + [0, -25, 25][i],
            from = 276 - x;
          return (
            <g key={i} fill={a.payload === 'native' ? '#a9decb' : '#efc778'}>
              <path
                d={'M' + from + ' 54 Q140 ' + (a.tether ? end : 12 + i * 41) + ' ' + x + ' ' + end}
                fill="none"
                stroke="currentColor"
                strokeDasharray={a.route === 'crossing' ? '5 3' : undefined}
              />
              <circle cx={x} cy={end} r="4" />
              <circle cx={from} cy="54" r={6 + a.hold * 3} fill="none" stroke="currentColor" />
            </g>
          );
        })}
      </svg>
      <div>
        承载 {forgeOccupancy23(a)} / {c.capacity}　{names[a.trigger]} ·{' '}
        {a.payload === 'native' ? '不引雷' : '引雷'}
      </div>
      <label>
        出手
        <select value={a.trigger} onChange={(e) => change({ trigger: e.target.value as Shape['trigger'] })}>
          {c.triggers.map((t) => (
            <option key={t} value={t}>
              {names[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        寻敌
        <select value={a.aim} onChange={(e) => change({ aim: e.target.value as Shape['aim'] })}>
          <option value="origin">原敌</option>
          <option value="crowd">敌群</option>
          <option value="threat">险敌</option>
          <option value="relay">接力</option>
        </select>
      </label>
      {fork && (
        <label>
          分枝
          <select
            value={a.branches}
            onChange={(e) => change({ branches: +e.target.value as Shape['branches'] })}
          >
            {[0, 1, 2].map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        蓄力
        <select value={a.hold} onChange={(e) => change({ hold: +e.target.value as Shape['hold'] })}>
          {[0, 1, 2].map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={a.tether} onChange={() => change({ tether: !a.tether })} />
        牵引
      </label>
      {fork && c.body !== 'vessel' && (
        <label>
          <input
            type="checkbox"
            checked={a.route === 'crossing'}
            onChange={(e) => change({ route: e.target.checked ? 'crossing' : 'sealed' })}
          />
          沿途释放
        </label>
      )}
      <label>
        <input
          type="checkbox"
          checked={a.payload === 'thunder'}
          onChange={(e) => change({ payload: e.target.checked ? 'thunder' : 'native' })}
        />
        引雷
      </label>
      {a.payload === 'thunder' && (
        <p>
          {!ids.length ? '未勾选时将用全部已取雷意' : '只取所选'}
          {taken.map((s) => (
            <label key={s.id}>
              <input
                type="checkbox"
                checked={ids.includes(s.id)}
                onChange={(e) => {
                  choose(e.target.checked ? [...ids, s.id] : ids.filter((v) => v !== s.id));
                  show(undefined);
                }}
              />
              第{o.scars.indexOf(s) + 1}痕
            </label>
          ))}
        </p>
      )}
      <p>
        {herbs(Object.entries(q.cost))} {q.reason && <em>{explain(q.reason)}</em>}
      </p>
      <button
        onClick={() => {
          set(start);
          choose(o.installed?.sources ?? []);
          show(undefined);
        }}
      >
        恢复
      </button>
      <button
        disabled={!q.build}
        onClick={() => show(forecastOriginalForgeTrial23(o.id, a, scenario(), sourceIds))}
      >
        试演
      </button>
      <button
        disabled={!!q.reason}
        className="main"
        onClick={() => quote('落锤，替换旧招', { type: 'forge', id: o.id, shape: a, sourceIds })}
      >
        落锤
      </button>
      <div ref={result}>
        {test &&
          ('result' in test ? (
            test.result.ok ? (
              <>
                <p>假定立契并成器，尚未落锤。</p>
                <Duel match={test.result} />
              </>
            ) : (
              explain(test.result.reason)
            )
          ) : (
            explain(test.reason)
          ))}
      </div>
    </>
  );
}
