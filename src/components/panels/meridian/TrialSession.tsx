import { useLayoutEffect, useRef, useState } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import type { MeridianBook } from '../../../engine/meridianDao/records';
import { meridianShelf } from '../../../data/meridianDao/storyShelf';
import {
  advanceTrial, createTrial, flowTrial, GATES, NODE_NAMES, readTurn, TRIALS, trialProgress, VERBS,
  type Gate, type TrialMove, type TrialProof, type TrialState, type Verb,
} from '../../../engine/meridianDao/trial';
import { TrialFlow } from './TrialFlow';

export const nth = (i: number) => '〇一二三四五六七八九十'[i] ?? String(i);

const character: Record<Gate, string> = { main: '任督', mind: '左脉', body: '右脉', break: '寒关', student: '徒脉' };
const verse: Record<Verb, string> = {
  rest: '敛身养识', borrow: '引外力入脉', seal: '绕伤止漏', rush: '燃血开关',
};

export function pendingStory(trial: TrialState, choices: MeridianBook['choices']) {
  if (trial.status !== 'won' || !trial.proof) return;
  return meridianShelf.find(item => item.act * 2 - 1 === trial.id && !choices[item.act]);
}

function Measure({ name, value, max = 10 }: { name: string; value: number; max?: number }) {
  return <div className="mtr-measure" data-pulse-reading={name} data-warning={value < 3 && name !== '气血'}>
    <span>{name}{value === 0 && name === '气血' ? ' · 入寂' : ''}</span><b>{value}<small> / {max}</small></b>
    <i aria-hidden="true"><i style={{ width: value / max * 100 + '%' }} /></i>
  </div>;
}

function change(n: number) { return n ? n > 0 ? '+' + n : '−' + Math.abs(n) : '平'; }
function delta(before: TrialState, after: TrialState) {
  return '识' + change(after.mind - before.mind) + ' 血' + change(after.body - before.body)
    + (before.id === 4 ? ' 徒' + change(after.pupil - before.pupil) : '');
}

function gateNote(s: TrialState, gate: Gate) {
  const plain = flowTrial(s, { gate, verb: 'seal' });
  const extra = flowTrial(s, { gate, verb: 'borrow' });
  const rush = flowTrial(s, { gate, verb: 'rush' });
  if (plain.blocked) {
    const place = NODE_NAMES[plain.blocked] + '受阻';
    if (extra.borrowed) return place + '，可借雷接续。';
    if (rush.strain) return place + '，可燃血贯冲。';
    return place + '，再寻别路。';
  }
  if (gate === 'student') return '过掌三股才够，蛰伏难渡足。';
  if (gate === 'break') return '循右脉，过寒关，逆走任督。';
  const limit = Math.max(plain.amount, extra.amount, flowTrial(s, { gate, verb: 'rest' }).amount);
  return (gate === 'body' ? '四肢' : '眉心') + '至多可得' + nth(limit) + '股。';
}

function effect(s: TrialState, move: TrialMove) {
  const f = flowTrial(s, move);
  if (f.blocked) return '气止' + NODE_NAMES[f.blocked];
  if (f.borrowed) return '借来两股';
  if (f.sealed) return '止住伤口';
  if (f.strain) return '燃血' + nth(f.strain) + '分';
  if (move.gate === 'student') return '渡入' + nth(f.studentSupply) + '股';
  if (f.warmth) return '衣温补气';
  if (move.verb === 'borrow') return s.body < 2 ? '气血不足' : '此路无势';
  if (move.verb === 'rush') return '未能冲关';
  return (f.bodySupply ? '回养' : f.mindSupply ? '养识' : '入脉') + nth(f.amount) + '股';
}

export function TrialSession({ trial, onMove }: { trial: TrialState; onMove: (move: TrialMove) => boolean }) {
  const [gate, selectGate] = useState<Gate | null>(null);
  const [preview, inspect] = useState<Verb | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const index = trial.day;
  const { goal, days, unit } = TRIALS[trial.id - 1];
  const goalLine = trial.id === 1 ? '形寂，神明' : trial.id === 4 ? '教他独自行气' : goal;
  const pressure = readTurn(trial);
  const route = flowTrial(trial, { gate: gate ?? trial.gate, verb: preview ?? 'seal' });
  const short = route.path.map(node => NODE_NAMES[node]).join(' · ');
  const detail = preview ? VERBS.find(v => v.id === preview)?.title : gate ? '未施法' : '原路';
  const qi = pressure.qi;
  const gates = GATES.filter(g => g.id !== 'student' || trial.id === 4);

  function pick(id: Gate) {
    inspect(null);
    selectGate(id);
    inkSynth.playChime(GATES.findIndex(g => g.id === id));
  }

  useLayoutEffect(() => {
    if (index > 1 && document.activeElement?.closest('.mtr-techniques')) first.current?.focus({ preventScroll: true });
  }, [index]);

  return <section className="mtr-board" data-pulse-day={index}>
    <div className="mtr-picture">
      <div className="mtr-pressure" aria-live="polite" aria-atomic="true">
        <div className="mtr-pace">
          <span>第{nth(index)}{unit}</span>
          <span className="mtr-knots" aria-label={'共' + nth(days) + unit}>
            {Array.from({ length: days }, (_, i) => <i key={i} data-past={i < index} data-now={i === index - 1} />)}
          </span>
          <strong>{pressure.title}</strong>
          <span>气来{nth(qi)}股</span>
        </div>
        <p>{pressure.text}</p>
      </div>
      <TrialFlow trial={trial} picked={gate} verb={preview} onGate={pick} />
      <p className="mtr-track" aria-live="polite" data-pulse-path="" data-blocked={!!route.blocked}>
        <span>{detail}</span> {short}{route.blocked ? ' 受阻' : ''}
      </p>
    </div>

    <div className="mtr-choice">
      <div className="mtr-goal">
        <p>{goalLine}</p>
        <strong>{trialProgress(trial)}</strong>
      </div>
      <div className="mtr-readings" data-pupil={trial.id === 4} aria-live="polite">
        <Measure name="识海" value={trial.mind} />
        <Measure name="气血" value={trial.body} />
        {trial.id === 4 && <Measure name="徒脉" value={trial.pupil} max={5} />}
      </div>
      <div className="mtr-echo" aria-live="polite">
        {trial.history.length ? trial.last : '识海不可灭。气血虽寂，亦可清醒。'}
      </div>
      <div className="mtr-instruction" data-phase={!gate}>
        <b>一</b>拨闸改道 <span>{gate ? gateNote(trial, gate) : '轻触去处，或在下方择一路'}</span>
      </div>
      <div role="group" className="mtr-gates" aria-label="拨闸改道">
        {gates.map(({ id, title }, i) => <button ref={i === 0 ? first : undefined} key={id}
          aria-pressed={gate === id} data-pulse-gate={id} title={gateNote(trial, id)} onClick={() => pick(id)}>
          <b>{title}</b>
          <small>{character[id]}</small>
        </button>)}
      </div>
      <div className="mtr-instruction" data-phase={!!gate}>
        <b>二</b>择一法 <span aria-live="polite">{pressure.hint}</span>
      </div>
      <div role="group" className="mtr-techniques" aria-label="择一脉法，行过这一息">
        {VERBS.map(({ id, title, text }) => {
          const next = gate && advanceTrial(trial, { gate, verb: id });
          const outcome = next ? delta(trial, next) : verse[id];
          return <button key={id} data-pulse-verb={id} title={text}
            disabled={!gate} data-risk={next?.mind === 0 || next?.id === 4 && !next.pupil} aria-label={title + '，' + text + outcome}
            onPointerEnter={e => { if (e.pointerType === 'mouse' && gate) inspect(id); }}
            onPointerLeave={() => inspect(null)} onFocus={() => { if (gate) inspect(id); }}
            onBlur={() => inspect(null)}
            onClick={() => {
              if (gate && onMove({ gate, verb: id })) {
                selectGate(null);
                inspect(null);
              }
            }}>
            <span><b>{title}</b><small>{gate ? effect(trial, { gate, verb: id }) : verse[id]}</small></span>
            {next && <span className="mtr-change">
              <span>识{change(next.mind - trial.mind)}</span>
              <span>血{change(next.body - trial.body)}</span>
              {trial.id === 4 && <span>徒{change(next.pupil - trial.pupil)}</span>}
            </span>}
          </button>;
        })}
      </div>
    </div>
  </section>;
}

function recollect(trial: TrialState) {
  let earlier = createTrial(trial.id);
  return trial.history.map(move => {
    const previous = earlier;
    const flow = flowTrial(previous, move);
    earlier = advanceTrial(previous, move);
    return { previous, move, flow, next: earlier };
  });
}

export function TrialResult({ trial, story, initial, onNext, onRetry }: {
  trial: TrialState;
  story?: (typeof meridianShelf)[number];
  initial?: TrialProof;
  onNext: () => void;
  onRetry: () => void;
}) {
  const { unit } = TRIALS[trial.id - 1];
  const history = recollect(trial);
  const proof = trial.proof;
  const trouble = history.find(({ flow }) => flow.blocked) ?? history[history.length - 1];
  const changed = initial && proof && initial.route !== proof.route;
  return <section className="mtr-end" data-pulse-result={trial.status}>
    <div className="mtr-meaning" aria-live="polite">
      <span className="mtr-inscription">{proof ? '本次亲证' : '再循一回'}</span>
      <h2>{proof?.title ?? '这一息，未能绵延'}</h2>
      <p>{proof?.note ?? trial.last}</p>
      {changed && <p>这是另一条路。手记与旧事，仍留初证「{initial.title}」。</p>}
      {!proof && <p>不妨一试：{readTurn(trouble.previous).hint}</p>}
    </div>
    <ol className="mtr-memory" aria-label="逐息回看">
      {history.map(({ move, flow, previous, next }) => <li key={previous.day}>
        <span>{nth(previous.day)}{unit}</span>
        <div>
          <strong>{GATES.find(item => item.id === move.gate)?.title} · {VERBS.find(item => item.id === move.verb)?.title}</strong>
          <small>{flow.path.map(id => NODE_NAMES[id]).join(' › ')}{flow.blocked ? ' 受阻' : ''}</small>
        </div>
        <span>识 {next.mind}　血 {next.body}<small>{flow.blocked ? '未通' : nth(flow.amount) + '股入脉'}</small></span>
      </li>)}
    </ol>
    <div className="mtr-buttons">
      <button data-pulse-retry="" className={proof ? undefined : 'mtr-affirm'} onClick={onRetry}>再试此境</button>
      <button data-pulse-next="" className={proof ? 'mtr-affirm' : undefined} onClick={onNext}>
        {story ? story.act === 1 ? '题名 · ' + story.title : '入戏 · ' + story.title : '回看六试'}
      </button>
    </div>
  </section>;
}
