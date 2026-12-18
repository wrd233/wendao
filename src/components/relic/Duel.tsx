import { useState } from 'react';
import type { Match } from './reading';

export function Duel({ match: m }: { match: Pick<Match, 'before' | 'after' | 'encounter'> }) {
  const [after, set] = useState(true);
  const side = after ? m.after : m.before;
  const events = side.relicEvents.filter((e) => e.phase === 'hit' || e.phase === 'miss');
  const [index, pick] = useState(0);
  const e = events[index];
  const contacts = side.hits.filter((h) => h.actual > 0 || h.phase === '护' || h.phase === '截');
  const hit = contacts[index];
  // Ordinary weapons only record contacts. Do not invent an origin or a flight path.

  const a = m.before.result,
    b = m.after.result;
  const difference =
    a.won !== b.won
      ? b.won
        ? '试装后转胜'
        : '试装后落败'
      : !a.won
        ? '两次都未过关'
        : a.ticks === b.ticks
          ? '用时相同'
          : b.ticks < a.ticks
            ? '快 ' + (a.ticks - b.ticks) + ' 刻'
            : '慢 ' + (b.ticks - a.ticks) + ' 刻';
  const health = Math.round(b.hp) - Math.round(a.hp);

  const brief = (s: Match['before']) =>
    (s.result.won ? '胜' : '败') +
    ' · 余血 ' +
    Math.round(s.result.hp) +
    ' · 敌余 ' +
    Math.round(s.result.enemyHp);
  return (
    <section className="duel">
      <p>
        第 {m.encounter.floor} 层 · {m.encounter.plan.auto ? '托管' : '不加手动操作'}推演，药材不减，无掉落
      </p>
      <p>
        {difference}
        {health !== 0 && (
          <span style={{ color: health > 0 ? '#94dabe' : '#ffa490' }}>
            {' '}
            · 余血 {health > 0 ? '+' : ''}
            {health}
          </span>
        )}
      </p>
      <button
        aria-pressed={!after}
        onClick={() => {
          set(false);
          pick(0);
        }}
      >
        原装　{brief(m.before)}
      </button>
      <button
        aria-pressed={after}
        onClick={() => {
          set(true);
          pick(0);
        }}
      >
        试装　{brief(m.after)}
      </button>
      {e && (
        <>
          <svg
            viewBox={[
              Math.min(e.from.x, e.at.x, e.via.x) - 1,
              Math.min(e.from.y, e.at.y, e.via.y) - 1,
              Math.abs(Math.max(e.from.x, e.at.x, e.via.x) - Math.min(e.from.x, e.at.x, e.via.x)) + 2,
              Math.abs(Math.max(e.from.y, e.at.y, e.via.y) - Math.min(e.from.y, e.at.y, e.via.y)) + 2,
            ].join(' ')}
            height="84"
            width="100%"
          >
            <path
              d={
                'M' + e.from.x + ' ' + e.from.y + 'Q' + e.via.x + ' ' + e.via.y + ' ' + e.at.x + ' ' + e.at.y
              }
              stroke="#d3b77b"
              fill="none"
              strokeWidth=".06"
            />
            <circle cx={e.from.x} cy={e.from.y} r=".16" fill="#89ebcc" />
            <circle cx={e.at.x} cy={e.at.y} r=".16" fill="#ea9579" />
          </svg>
          <label>
            青起朱止 · {e.tick} 刻 {e.phase === 'hit' ? '命中 ' + e.amount : '落空'}{' '}
            <input
              aria-label="逐招回看"
              type="range"
              min={0}
              max={events.length - 1}
              value={index}
              onChange={(v) => pick(+v.target.value)}
            />
          </label>
        </>
      )}
      {!events.length && hit && (
        <>
          <svg viewBox="-10 -6 20 12" className="impact-map" aria-label="战场落点">
            <ellipse cx="0" cy="0" rx="9.3" ry="5.2" fill="none" stroke="#7fa8a3" strokeWidth=".055" />
            {contacts.slice(Math.max(0, index - 5), index).map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r=".19" fill="#b4b3a6" opacity={0.15 + i * 0.1} />
            ))}
            <circle cx={hit.x} cy={hit.y} r=".75" stroke="#deb477" strokeWidth=".09" fill="none" />
            <circle cx={hit.x} cy={hit.y} r=".4" fill={hit.target ? '#a6ebcf' : '#ec987f'} />
          </svg>
          <label className="impact-caption">
            {hit.tick} 刻 · {hit.description} ·{' '}
            {hit.phase === '护' ? '护盾挡伤' : hit.phase === '截' ? '拦截' : hit.target ? '击中' : '受击'}{' '}
            {hit.actual}
            <input
              aria-label="逐处查看落点"
              type="range"
              min={0}
              max={contacts.length - 1}
              value={index}
              onChange={(v) => pick(+v.target.value)}
            />
          </label>
        </>
      )}
      <details>
        <summary>
          战录 · {side.result.ticks} 刻 · 未用指令 {side.unusedInputs}
        </summary>
        <p>
          己方余血 {side.result.hp} · 敌方余血 {side.result.enemyHp} · 已用指令 {side.inputsUsed}
        </p>
        {side.hits.map((h, i) => (
          <div key={i}>
            {h.tick} 刻 {h.description} · 实伤 {h.actual} · 盾 {h.shield} · 落点 ({h.x.toFixed(1)},{' '}
            {h.y.toFixed(1)})
          </div>
        ))}
      </details>
    </section>
  );
}
