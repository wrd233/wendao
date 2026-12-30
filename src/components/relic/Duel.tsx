import { useEffect, useState, useMemo } from 'react';
import { ARENA_HZ } from '../../engine/towerInk';
import type { Match } from './reading';
import './duel.css';

type Trial = Pick<Match, 'before' | 'after' | 'encounter'>;
type Fight = Trial['before'];
const seconds = (ticks: number) => {
  const value = ticks / ARENA_HZ;
  return value > 0 && value < 0.01 ? '不足 0.01 秒' : Number(value.toFixed(2)) + ' 秒';
};
const amount = (n: number) => (n > 0 && n < 1 ? '不足 1' : Math.round(n));

function difference({ before: a, after: b }: Trial) {
  const ticks = b.result.ticks - a.result.ticks;
  const life = Math.round(b.result.hp - a.result.hp);
  const contact = b.facts.incomingContacts - a.facts.incomingContacts;
  const enemy = Math.round(b.result.enemyHp - a.result.enemyHp);
  const verdict =
    a.result.won !== b.result.won
      ? b.result.won
        ? '转败为胜'
        : '换后落败'
      : !a.result.won
        ? '都未过关'
        : ticks
          ? (ticks < 0 ? '快 ' : '慢 ') + seconds(Math.abs(ticks))
          : '用时相同';
  return [
    verdict,
    life ? '余血 ' + (life > 0 ? '+' : '') + life : enemy ? '敌余血 ' + (enemy > 0 ? '+' : '') + enemy : '',
    contact ? (contact < 0 ? '少' : '多') + '受击 ' + Math.abs(contact) + ' 次' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

const misses: Record<string, string> = {
  'no-neighbour': '近旁无敌可接力',
  'no-verified-target': '未锁定目标',
  'native-missed': '原招落空',
  'empty-reservoir-area': '封印内已无敌人',
  'target-died': '目标已倒下',
  'left-impact-area': '敌人离开落点',
  'not-spawned': '目标尚未入场',
  'no-target': '没有目标',
};
function exchanges(side: Fight) {
  const paths = side.relicEvents.filter((e) => e.phase === 'hit' || e.phase === 'miss');
  if (paths.length)
    return paths.map((e) => ({
      tick: e.tick,
      at: e.at,
      contact: undefined,
      weight: e.amount,
      miss: e.phase === 'miss',
      incoming: false,
      path: ['no-neighbour', 'no-verified-target', 'native-missed'].includes(e.why) ? null : e,
      label:
        e.phase === 'miss'
          ? '落空 · ' + (misses[e.why] ?? '未击中')
          : (e.why === 'folded-sweep'
              ? '折返'
              : e.why === 'crossed-trajectory'
                ? '沿途'
                : e.why === 'broke-poise'
                  ? '破势'
                  : '命中') +
            ' · 实伤 ' +
            amount(e.amount),
    }));
  // An ordinary contact has no recorded flight. Animate the impact alone.
  return side.hits
    .filter((h) => h.actual > 0 || h.phase === '护' || h.phase === '截')
    .map((h) => ({
      tick: h.tick,
      at: h,
      contact: h,
      weight: h.actual,
      miss: false,
      incoming: h.kind === '来',
      path: null,
      label:
        h.description +
        ' · ' +
        (h.phase === '护'
          ? '护盾挡伤'
          : h.phase === '截'
            ? '拦截'
            : (h.kind === '来' ? '受伤 ' : '实伤 ') + amount(h.actual)),
    }));
}

function Moment({ side, slow, change }: { side: Fight; slow: boolean; change: () => void }) {
  const points = useMemo(() => exchanges(side), [side]);
  const key = useMemo(() => points.reduce((k, p, i) => (p.weight > points[k].weight ? i : k), 0), [points]);
  const [index, pick] = useState(key);
  const [playing, play] = useState(false);
  useEffect(() => {
    pick(key);
    play(false);
  }, [key, side]);
  const p = points[index] ?? points[key];
  useEffect(() => {
    if (!playing || !p) return;
    const pause = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener('visibilitychange', pause);
    const next = points[index + 1];
    const timer = window.setTimeout(
      () => (next ? pick(index + 1) : play(false)),
      (slow ? 2 : 1) * Math.min(1250, Math.max(260, next ? ((next.tick - p.tick) * 1000) / ARENA_HZ : 380)),
    );
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [playing, index, points, slow, p]);
  if (!p) return <p>此战未留下落点。</p>;
  const e = p.path;
  const contact = p.contact;
  const peak = Math.max(1, points[key].weight);
  return (
    <>
      <div className="echo-field" data-slow={slow}>
        <svg viewBox="-10 -6 20 12" role="img" aria-label={e ? '剑路与落点' : '交锋落点'}>
          {[2, 4, 5.6].map((r) => (
            <ellipse
              key={r}
              cx="0"
              cy="0"
              rx={1.68 * r}
              ry={r}
              stroke="#9cc5b743"
              fill="none"
              strokeWidth=".045"
            />
          ))}
          <path d="M-9 0H9 M0-5.6V5.6" stroke="#aacbb947" strokeWidth=".04" strokeDasharray=".3 .28" />
          {points.slice(Math.max(0, index - 5), index).map((x, i) => (
            <circle
              key={i}
              cx={x.at.x}
              cy={x.at.y}
              r=".19"
              opacity={0.12 + i * 0.08}
              fill={x.incoming ? '#fc897b' : '#aadacc'}
            />
          ))}
          <g key={index} color={p.miss ? '#bdbdbd' : p.incoming ? '#ff9a82' : '#ffdc8a'}>
            {e && (
              <>
                <path
                  d={`M${e.from.x} ${e.from.y} Q${e.via.x} ${e.via.y} ${e.to.x} ${e.to.y}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth=".11"
                  strokeDasharray=".23 .14"
                />
                <circle cx={e.from.x} cy={e.from.y} r=".26" fill="#80dfcc" />
              </>
            )}
            <g transform={`translate(${p.at.x} ${p.at.y})`}>
              <circle className="echo-ring" r="1" stroke="currentColor" strokeWidth=".07" fill="none" />
              <circle
                r=".34"
                fill={p.miss ? 'none' : 'currentColor'}
                stroke="currentColor"
                strokeWidth=".12"
              />
              {!p.miss && <path d="M-1.5 1.5L-.1-.22L1.5-1.5L.1.22Z" fill="#fff5cd" />}
            </g>
          </g>
        </svg>
        <span>{seconds(p.tick)}</span>
        <span>{index === key && p.weight > 0 ? '最重一击' : index + 1 + ' / ' + points.length}</span>
      </div>
      <div className="echo-caption">{p.label}</div>
      {contact && (
        <div className="echo-health">
          此刻余血 {amount(contact.hp)}　敌余 {amount(contact.enemyHp)}
        </div>
      )}
      <svg
        className="echo-bars"
        viewBox="0 0 300 22"
        preserveAspectRatio="none"
        aria-label="逐击实伤，青为出手，朱为受击"
      >
        {points.map((x, i) => {
          const left = ((i + 0.5) * 300) / points.length;
          return (
            <path
              key={i}
              d={`M${left} 21v-${2 + (18 * x.weight) / peak}`}
              strokeWidth={i === index ? 3 : Math.min(3, 240 / points.length)}
              stroke={i === index ? '#ffe2a2' : x.miss ? '#7a8a86' : x.incoming ? '#fb927e' : '#7bceaf'}
              opacity={i === index ? 1 : 0.6}
            />
          );
        })}
      </svg>
      <div className="echo-player">
        <button
          data-duel="replay"
          onClick={() => {
            if (!playing && (index >= points.length - 1 || index === key)) pick(0);
            play(!playing);
          }}
        >
          {playing ? '暂停' : '重播'}
        </button>
        <input
          type="range"
          min="0"
          max={points.length - 1}
          value={index}
          aria-label="逐击回看"
          onChange={(v) => {
            play(false);
            pick(+v.target.value);
          }}
        />
        <button
          data-duel="key"
          onClick={() => {
            play(false);
            pick(key);
          }}
        >
          关键
        </button>
        <button data-duel="slow" onClick={change} aria-pressed={slow}>
          慢放
        </button>
      </div>
    </>
  );
}

export function Duel({ match: m }: { match: Trial }) {
  const [which, set] = useState<'before' | 'after'>('after');
  const [slow, change] = useState(false);
  const side = m[which],
    facts = side.facts;
  return (
    <div className="duel echo-battle">
      <div>
        {m.encounter.enemy.name} · {m.encounter.plan.auto ? '托管' : side.inputsUsed ? '手动' : '无操作'}
        试演，不耗丹无掉落
      </div>
      <strong>{difference(m)}</strong>
      <div className="echo-side">
        {(['before', 'after'] as const).map((k) => {
          const r = m[k].result;
          return (
            <button key={k} aria-pressed={k === which} data-duel={k} onClick={() => set(k)}>
              {k === 'before' ? '原装' : '试装'} · {r.won ? '胜' : '败'}
              <br />
              {seconds(r.ticks)} · {r.won ? '余血 ' + amount(r.hp) : '敌余 ' + amount(r.enemyHp)}
            </button>
          );
        })}
      </div>
      <Moment key={which + side.result.ticks} side={side} slow={slow} change={() => change(!slow)} />
      {(m.before.unusedInputs > 0 || m.after.unusedInputs > 0) && <p>战斗提前结束，只比较实际执行的操作。</p>}
      <details>
        <summary>第 {m.encounter.floor} 层 · 逐击战录</summary>
        <p>
          余血 {side.result.hp} · 敌余 {side.result.enemyHp} · 已用指令 {side.inputsUsed} · 未用{' '}
          {side.unusedInputs}
        </p>
        <p>
          命中 {facts.hits} · 受击 {facts.incomingContacts} · 拦截 {facts.intercepted} · 招架 {facts.parried}{' '}
          · 敌存 {facts.standingIds.length} · 未出场 {facts.reserveIds.length}
        </p>
        {side.hits.map((h, i) => (
          <div key={i}>
            {h.tick} 刻 {h.description} · 实伤 {h.actual} · 盾 {h.shield} · 落点 ({h.x.toFixed(1)},{' '}
            {h.y.toFixed(1)})
          </div>
        ))}
      </details>
    </div>
  );
}
