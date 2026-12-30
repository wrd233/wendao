import { witnessTrial } from '../layout/lessonBridge';
import './forge.css';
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
} satisfies Record<Shape['trigger'], string>;
const aims = { origin: '原敌', crowd: '敌群', threat: '险敌', relay: '接力' } satisfies Record<
  Shape['aim'],
  string
>;
const routes = { sealed: '定点', crossing: '沿途', fold: '折返' } satisfies Record<
  NonNullable<Shape['route']>,
  string
>;
const timings = { steady: '常拍', counterbeat: '候招' } satisfies Record<
  NonNullable<Shape['timing']>,
  string
>;
const payloads = { native: '不引雷', thunder: '引雷' } satisfies Record<Shape['payload'], string>;
const targets = Object.keys(aims) as Shape['aim'][];
export function describeShape(a: Shape) {
  return [
    names[a.trigger],
    aims[a.aim],
    a.branches ? '分枝 ' + a.branches : '独锋',
    a.tether ? '牵引' : '',
    a.hold ? '蓄力 ' + a.hold : '',
    routes[a.route ?? 'sealed'],
    timings[a.timing ?? 'steady'],
  ]
    .filter(Boolean)
    .join(' · ');
}
type Proposal = Extract<OriginalAction23, { type: 'forge' }>;
type Design = Pick<Proposal, 'shape' | 'sourceIds'>;
const hints: Record<string, string> = {
  'needs-tether': '接力要用牵引。点牵引，或改选原敌。',
  'needs-hold': '候招要先蓄力，至少一重。',
  'wrong-beat': '候招需去势、回锋、劈中或蓄满，试试常拍。',
  unlearned: '主修剑法，佩丝剑入塔练熟招式可学牵引。',
  'no-room': '超出承载，减少分枝或蓄力。',
  'not-held-and-worn': '先佩上这件真品再试演。',
  'pending-work': '请先结束渡劫、试炼或洗练。',
  'source-not-taken': '雷意有变，重选雷痕。',
  'loan-unresolved': '借出尚未厘清，请先收回原物。',
  unchanged: '与已炼招式相同。换个落点再试。',
};
const levels = [0, 1, 2] as const;
const next = (level: Shape['hold']) => levels[(level + 1) % 3];
function Scroll({
  a,
  change,
  split,
  bend,
  taken,
}: {
  a: Shape;
  change: (patch: Partial<Shape>) => void;
  split: boolean;
  bend: boolean;
  taken: number;
}) {
  const y = 22 + targets.indexOf(a.aim) * 44;
  const [drag, setDrag] = useState<{ x: number; y: number }>();
  const down = useRef<number | undefined>(undefined);
  const start = useRef<number | undefined>(undefined);
  const [tip, setTip] = useState<{ x: number; y: number }>();
  const recall = () => change({ trigger: a.trigger === 'return' ? 'outward' : 'return' });
  const map = (e: React.PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 340) / r.width, y: ((e.clientY - r.top) * 176) / r.height };
  };
  const thunder = a.payload === 'thunder';
  const arc = a.trigger === 'return' ? 142 : 46;
  const path = 'M47 91 Q138 ' + arc + ' 308 ' + y;
  // Halfway on the sketch Bézier. This marker denotes direction only.
  const mid = (91 + 2 * arc + y) / 4;
  const angle = (Math.atan2(y - 91, 261) * 180) / Math.PI;
  const turn = a.route === 'fold';
  const fork = () => change({ branches: next(a.branches) });
  return (
    <div className="silk-map">
      <svg
        viewBox="0 0 340 176"
        preserveAspectRatio="none"
        aria-hidden="true"
        className={thunder ? 'charged' : ''}
      >
        <g stroke="currentColor" fill="none">
          {[34, 53, 87].map((r) => (
            <circle key={r} cx="47" cy="91" r={r} opacity=".22" strokeDasharray="1 4" />
          ))}
          {levels.slice(0, a.hold).map((i) => (
            <circle key={i} cx="47" cy="91" r={29 + i * 7} opacity=".8" />
          ))}
          {a.tether && <path d={'M47 91L308 ' + y} strokeDasharray="3 4" opacity=".7" />}
          <g key={describeShape(a) + a.payload} className="silk-draw">
            <path d={path} strokeWidth="15" opacity=".05" />
            <path d={path} strokeWidth="9" opacity=".12" />
            <path d={path} strokeWidth="2" strokeDasharray={a.route === 'crossing' ? '8 4' : undefined} />
            <g
              transform={'translate(158 ' + mid + ') rotate(' + angle + ')'}
              fill="currentColor"
              stroke="none"
            >
              <path d="M-15 -3 L13 -2 L29 0 L13 2 L-15 3 Z" />
              <path d="M-15 -7 L-11 -5 L-11 5 L-15 7 L-14 2 H-25 V-2 H-14 Z" fill="#e8bb77" />
              <path d="M-11 0 H22" stroke="#1d5b60" strokeWidth=".6" />
            </g>
            {turn && <path d={'M308 ' + y + 'Q190 186 47 91'} strokeWidth="1.6" stroke="#ebc583" />}
            {levels.slice(0, a.branches).map((i) => (
              <g key={i}>
                <path
                  d={'M308 ' + y + ' Q244 ' + (i ? 155 : 15) + ' 195 ' + (i ? 144 : 32)}
                  strokeWidth="1.5"
                />
                <path d={'M186 ' + (i ? 146 : 30) + 'l12 -4 3 8Z'} fill="currentColor" />
              </g>
            ))}
          </g>
          {thunder && <path d="M79 22L60 48 75 43 63 67 98 31 81 36 96 19Z" fill="currentColor" />}
          {tip && <path d={'M158 ' + mid + 'L' + tip.x + ' ' + tip.y} stroke="#fbcd79" strokeWidth="3" />}
          {drag && <path d={'M308 ' + y + 'L' + drag.x + ' ' + drag.y} strokeWidth="3" />}
        </g>
      </svg>
      {targets.map((k, i) => (
        <button
          key={k}
          data-aim={k}
          style={{ right: 4, top: i * 44 }}
          aria-pressed={a.aim === k}
          onClick={() => change({ aim: k })}
        >
          {aims[k]}
        </button>
      ))}
      <button
        className="silk-source"
        aria-label="蓄力"
        style={{ left: '4%', top: 68 }}
        onClick={() => change({ hold: next(a.hold) })}
      >
        蓄{a.hold || '力'}
      </button>
      {bend && (
        <button
          data-pull
          className="silk-pull"
          style={{ left: '24%', top: 67 }}
          aria-label="向左拉回锋，向右送出去势，点按切换"
          aria-pressed={a.trigger === 'return'}
          onPointerDown={(e) => {
            delete e.currentTarget.dataset.pulled;
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (start.current !== undefined && Math.abs(e.clientX - start.current) > 7) setTip(map(e));
          }}
          onPointerCancel={() => {
            start.current = undefined;
            setTip(undefined);
          }}
          onPointerUp={(e) => {
            if (start.current !== undefined && Math.abs(e.clientX - start.current) > 7) {
              change({ trigger: e.clientX < start.current ? 'return' : 'outward' });
              e.currentTarget.dataset.pulled = 'yes';
            }
            start.current = undefined;
            setTip(undefined);
          }}
          onClick={(e) => {
            if (!e.detail || !e.currentTarget.dataset.pulled) recall();
          }}
        >
          {a.trigger === 'return' ? '↶ 锋' : '拉回'}
        </button>
      )}
      {split && (
        <button
          className="silk-fork"
          data-fork
          style={{ left: '42%', top: 7 }}
          aria-label={'分枝 ' + a.branches + '，点按或向下拖动'}
          onPointerDown={(e) => {
            delete e.currentTarget.dataset.moved;
            e.currentTarget.setPointerCapture(e.pointerId);
            down.current = e.clientY;
          }}
          onPointerMove={(e) => {
            if (down.current !== undefined && Math.abs(e.clientY - down.current) > 7) setDrag(map(e));
          }}
          onPointerCancel={() => {
            setDrag(undefined);
            down.current = undefined;
          }}
          onPointerUp={(e) => {
            if (down.current !== undefined && Math.abs(e.clientY - down.current) > 7) {
              const end = map(e);
              change({ branches: end.y > 100 ? 2 : 1 });
              e.currentTarget.dataset.moved = 'yes';
            }
            down.current = undefined;
            setDrag(undefined);
          }}
          onClick={(e) => {
            if (e.detail && e.currentTarget.dataset.moved === 'yes') {
              delete e.currentTarget.dataset.moved;
              return;
            }
            fork();
          }}
        >
          分枝 {a.branches}
        </button>
      )}
      {bend && (
        <button
          style={{ left: '42%', bottom: 4 }}
          aria-pressed={turn}
          onClick={() => change({ route: turn ? 'sealed' : 'fold' })}
        >
          折返
        </button>
      )}
      <button
        style={{ left: '5%', top: 0 }}
        aria-pressed={thunder}
        disabled={!taken}
        onClick={() => change({ payload: thunder ? 'native' : 'thunder' })}
      >
        {taken ? '引雷' : '无雷'}
      </button>
      <button
        style={{ left: '5%', bottom: 0 }}
        aria-pressed={a.tether}
        onClick={() => change({ tether: !a.tether })}
      >
        牵引
      </button>
    </div>
  );
}

export function Forge({
  o,
  quote,
  draft,
}: {
  o: Piece;
  draft?: Proposal;
  quote: (label: string, a: OriginalAction23) => void;
}) {
  const c = CARRIERS[o.species as Species];
  const bend = c.body === 'bamboo' || c.body === 'filament';
  const split = bend || c.body === 'vessel';
  const plain: Shape = {
    payload: 'native',
    trigger: c.triggers[0],
    aim: 'origin',
    branches: 0,
    tether: false,
    hold: 0,
    route: 'sealed',
    timing: 'steady',
  };
  const initial: Design = o.installed
    ? { shape: o.installed.shape, sourceIds: o.installed.sources }
    : { shape: plain, sourceIds: [] };
  const [stack, set] = useState<Design[]>([draft ?? initial]);
  const current = stack[stack.length - 1],
    a = current.shape;
  const [test, show] = useState<ReturnType<typeof forecastOriginalForgeTrial23>>();
  const [open, expand] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (test) result.current?.scrollIntoView({ block: 'nearest' });
  }, [test]);
  const push = (d: Design) => {
    set([...stack.slice(-50), d]);
    show(undefined);
  };
  const change = (part: Partial<Shape>) =>
    push({ shape: { ...a, ...part }, sourceIds: part.payload ? undefined : current.sourceIds });
  const sourceIds = a.payload === 'native' ? [] : current.sourceIds;
  const q = previewOriginalForge23(o.id, a, sourceIds);
  const taken = o.scars.filter((x) => x.choice === 'taken');
  const presets: [string, Partial<Shape>][] = [
    ['一线', { aim: 'threat' }],
    bend
      ? ['雁回', { trigger: 'return', route: 'fold', aim: 'crowd', branches: 1 }]
      : split
        ? ['散花', { branches: 2, aim: 'crowd' }]
        : ['守拙', { hold: 1, aim: 'threat' }],
    [
      '藏锋',
      {
        hold: 2,
        aim: 'crowd',
        timing: c.body === 'mirror' || c.body === 'robe' ? 'steady' : 'counterbeat',
        trigger: c.body === 'seal' ? 'impact' : plain.trigger,
      },
    ],
  ];
  const testMatch = test && 'result' in test && test.result.ok ? test.result : undefined;
  const reason = q.reason && (hints[q.reason] ?? explain(q.reason));
  const advice =
    a.aim === 'relay'
      ? '原敌身旁须有活敌，否则接力落空。'
      : a.timing === 'counterbeat'
        ? '命中后等敌起手，等不到就散去。'
        : a.route === 'fold'
          ? '到落点再折返，回途可扫敌。'
          : a.route === 'crossing'
            ? '沿途可分出劲力，余力留给落点。'
            : bend && split
              ? '下拖分枝，左拉回锋。也可点按。'
              : split
                ? '点右侧换敌，向下拖分枝，或点按。'
                : '点右侧换敌，点蓄力延迟出手。';
  const weight = forgeOccupancy23(a);
  return (
    <div className="silk" data-shape={describeShape(a)}>
      <div className="silk-forms">
        {presets.map(([name, part], i) => (
          <button
            data-forge-preset={i}
            aria-pressed={a.payload === 'native' && describeShape({ ...plain, ...part }) === describeShape(a)}
            key={name}
            onClick={() => push({ shape: { ...plain, ...part }, sourceIds: [] })}
          >
            {name}
          </button>
        ))}
        <span>
          承载 {weight}/{c.capacity}
        </span>
      </div>
      <Scroll {...{ a, change, split, bend, taken: taken.length }} />
      <div className="silk-track" aria-label={'承载 ' + weight + '/' + c.capacity}>
        <i
          style={{
            width: Math.min(100, (100 * weight) / c.capacity) + '%',
            background: weight > c.capacity ? '#ec9e86' : undefined,
          }}
        />
      </div>
      <div className="silk-note" aria-live="polite">
        {reason ? <em>{reason}</em> : advice}
      </div>
      <div className="silk-actions">
        <button onClick={() => expand(!open)} aria-expanded={open}>
          {open ? '收起' : '细调'}
        </button>
        <button
          disabled={stack.length === 1}
          onClick={() => {
            set(stack.slice(0, -1));
            show(undefined);
          }}
        >
          撤销
        </button>
        <button onClick={() => push(initial)}>重置</button>
        <button
          className="main"
          data-try-shape=""
          data-guide="forge-trial"
          disabled={!q.build}
          onClick={() => {
            const prediction = forecastOriginalForgeTrial23(o.id, a, scenario(), sourceIds);
            show(prediction);
            witnessTrial(o.id, 'result' in prediction && prediction.result.ok);
          }}
        >
          试演
        </button>
        <button
          disabled={!!q.reason}
          onClick={() => quote('落锤，替换旧招', { type: 'forge', id: o.id, shape: a, sourceIds })}
        >
          落锤
        </button>
      </div>
      <div className="silk-caption">
        草图 · {describeShape(a)} · {payloads[a.payload]}
        {a.payload === 'thunder' && q.build ? ' ' + q.build.sources.length : ''}
      </div>
      {Object.keys(q.cost).length > 0 && (
        <div className="silk-caption">落锤需 {herbs(Object.entries(q.cost))}</div>
      )}
      {open && (
        <div className="silk-fine">
          <div>
            出手{' '}
            {c.triggers.map((t) => (
              <button key={t} aria-pressed={a.trigger === t} onClick={() => change({ trigger: t })}>
                {names[t]}
              </button>
            ))}
          </div>
          {bend && (
            <div>
              行路{' '}
              {(Object.keys(routes) as (keyof typeof routes)[]).map((k) => (
                <button
                  key={k}
                  aria-pressed={(a.route ?? 'sealed') === k}
                  onClick={() => change({ route: k })}
                >
                  {routes[k]}
                </button>
              ))}
            </div>
          )}
          <div>
            蓄力{' '}
            {levels.map((n) => (
              <button key={n} aria-pressed={a.hold === n} onClick={() => change({ hold: n })}>
                {n}
              </button>
            ))}
          </div>
          {split && (
            <div>
              分枝{' '}
              {levels.map((n) => (
                <button key={n} aria-pressed={a.branches === n} onClick={() => change({ branches: n })}>
                  {n}
                </button>
              ))}
            </div>
          )}
          <div>
            时机{' '}
            {(Object.keys(timings) as (keyof typeof timings)[]).map((k) => (
              <button
                key={k}
                aria-pressed={(a.timing ?? 'steady') === k}
                onClick={() => change({ timing: k })}
              >
                {timings[k]}
              </button>
            ))}
          </div>
          <div>
            取雷{' '}
            <button aria-pressed={a.payload === 'native'} onClick={() => change({ payload: 'native' })}>
              不引雷
            </button>
            <button
              disabled={!taken.length}
              aria-pressed={a.payload === 'thunder' && !sourceIds}
              onClick={() => change({ payload: 'thunder' })}
            >
              自动全取
            </button>
            {taken.map((s) => (
              <button
                key={s.id}
                aria-pressed={sourceIds?.includes(s.id) ?? false}
                onClick={() => {
                  const ids = sourceIds ?? [];
                  const updated = ids.includes(s.id) ? ids.filter((k) => k !== s.id) : [...ids, s.id];
                  push({
                    shape: { ...a, payload: updated.length ? 'thunder' : 'native' },
                    sourceIds: updated,
                  });
                }}
              >
                第{o.scars.indexOf(s) + 1}痕
              </button>
            ))}
          </div>
          <p>
            {advice} {split && '分枝分摊劲力。'}
            先试演，看同一个对手挨了几击。落锤后还要确认，才会耗材改招。接力要先牵引，候招要先蓄力。
          </p>
        </div>
      )}
      <div ref={result} data-forge-result={testMatch ? 'ok' : undefined}>
        {testMatch ? (
          <>
            <p>假定已立契并成器，未扣料。</p>
            {testMatch.after.relicEvents.some((e) => e.objectId === o.id && e.why === 'no-neighbour') && (
              <em>接力曾落空，原敌已失或附近无邻敌。试试敌群。</em>
            )}
            <Duel match={testMatch} />
          </>
        ) : (
          test && (
            <em>
              {'result' in test
                ? !test.result.ok && explain(test.result.reason)
                : (hints[test.reason] ?? explain(test.reason))}
            </em>
          )
        )}
      </div>
    </div>
  );
}
