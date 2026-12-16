import { useId } from 'react';
import {
  GATES, NODE_NAMES, PATHS, flowTrial, readTurn,
  type Gate, type NodeId, type TrialState, type Verb,
} from '../../../engine/meridianDao/trial';

// The selectable endpoints sit on the same drawing as the channels.
// The second set of gates below stays in thumb reach on narrow screens.
const nodes: Record<NodeId, [number, number, number, Gate?]> = {
  mind: [169, 36, 25, 'mind'],
  left: [69, 145, 19],
  main: [169, 139, 20, 'main'],
  right: [244, 183, 19],
  body: [313, 127, 21, 'body'],
  lung: [240, 85, 21, 'break'],
  source: [169, 249, 25],
  student: [317, 237, 21, 'student'],
};

const lines: [NodeId, NodeId, string, string][] = [
  ['source', 'main', 'M169 249C186 200 151 188 169 139', 'translate(168.6 194.0) rotate(-106)'],
  ['main', 'mind', 'M169 139C186 88 151 82 169 36', 'translate(168.6 85.6) rotate(-108)'],
  ['source', 'left', 'M169 249C144 221 74 229 69 145', 'translate(111.5 218.0) rotate(-151)'],
  ['left', 'mind', 'M69 145C54 62 134 86 169 36', 'translate(100.2 78.1) rotate(-25)'],
  ['source', 'right', 'M169 249C194 220 239 227 244 183', 'translate(214.0 221.6) rotate(-26)'],
  ['right', 'body', 'M244 183C277 170 303 173 313 127', 'translate(287.1 167.4) rotate(-29)'],
  ['right', 'lung', 'M244 183C250 142 224 120 240 85', 'translate(238.2 131.8) rotate(-104)'],
  ['lung', 'main', 'M240 85C209 110 198 102 169 139', 'translate(203.8 107.5) rotate(151)'],
  ['right', 'student', 'M244 183C254 223 297 200 317 237', 'translate(276.8 211.1) rotate(15)'],
];

export function TrialFlow({ trial, picked, verb, onGate }: {
  trial: TrialState;
  picked: Gate | null;
  verb: Verb | null;
  onGate: (gate: Gate) => void;
}) {
  const gate = picked ?? trial.gate;
  const route = PATHS[gate];
  const flow = flowTrial(trial, { gate, verb: verb ?? 'seal' });
  const returns = gate === 'student' && flow.mindSupply > 0;
  const blocked = readTurn(trial).blocked.filter(n => !flow.path.includes(n) || flow.blocked === n);
  const key = useId();
  const label = (id: NodeId) => NODE_NAMES[id];
  const description = (picked ? '拟引' : '原向') + flow.path.map(label).join('、')
    + (flow.blocked ? '，' + label(flow.blocked) + '受阻' : '')
    + (returns ? '，另有余气循左脉护识' : '');
  const pupil = trial.id === 4;
  return <div className="mtr-chart">
    <div className="mtr-stars">
      <svg viewBox="0 0 364 286" role="img" aria-label={description}>
        <defs>
          <radialGradient id={key + 'flow'}>
            <stop stopColor="#87fadb" stopOpacity=".68" /><stop offset="1" stopColor="#3fb399" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={key + 'sun'}>
            <stop stopColor="#e9ba60" stopOpacity=".82" /><stop offset="1" stopColor="#f8b753" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={key + 'cold'}>
            <stop stopColor="#ed6a49" stopOpacity=".7" /><stop offset="1" stopColor="#ba452f" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g fill="none" stroke="#98bca9" strokeWidth=".7">
          <circle cx="169" cy="143" r="116" opacity=".22" />
          <circle cx="169" cy="143" r="122" strokeDasharray=".8 3 .8 5" opacity=".66" />
          <path d="M24 145C66 162 105 286 175 273S261 133 352 145M21 141C79 179 102 272 169 269S279 142 349 140" opacity=".29" />
          <path d="M15 156h28l-9 4h18M278 47h34l-15 4h39m-23 4h22M45 76H17l20 3H9M269 263h24l-10 4h45" opacity=".45" />
        </g>
        {lines.map(([from, to, d, arrow]) => {
          if (to === 'student' && !pupil) return null;
          const inRoute = route.indexOf(from) >= 0 && route[route.indexOf(from) + 1] === to;
          const spill = returns && to === PATHS.mind[PATHS.mind.indexOf(from) + 1];
          const touched = (inRoute && flow.path.includes(to)) || spill;
          const stopped = blocked.includes(from) || blocked.includes(to);
          const paint = stopped ? '#f38d72' : touched ? '#8de8d1' : '#72998f';
          return <g key={d} fill="none" stroke={paint} data-pulse-link={from + '-' + to}
            data-flow={touched ? 'yes' : 'no'} data-cut={stopped ? 'yes' : 'no'}>
            <path d={d} strokeWidth={touched ? 10 : 6} opacity={touched ? '.14' : '.07'} />
            <path d={d} strokeWidth={touched ? 2.6 : 1.2} strokeDasharray={stopped ? '5 6' : undefined} opacity={touched ? '.94' : '.6'} />
            {touched && <path className="mtr-current" stroke={stopped ? '#ffe1b7' : '#effff8'} d={d}
              strokeLinecap="round" strokeDasharray="3 21" strokeWidth="2.4" />}
            {touched && <path d="M-5-4 5 0-5 4-3 0Z" transform={arrow} fill="#fff9db" strokeWidth=".6" />}
          </g>;
        })}
        {(Object.keys(nodes) as NodeId[]).map(id => {
          if (id === 'student' && !pupil) return null;
          const [x, y, r, point] = nodes[id];
          const cut = blocked.includes(id);
          const source = id === 'source';
          const lit = source || flow.path.includes(id) || (returns && PATHS.mind.includes(id));
          const effect = cut ? 'cold' : source ? 'sun' : 'flow';
          const color = cut ? '#ff9e82' : source ? '#f6d394' : lit ? '#a0f0dc' : '#a3bfb9';
          return <g key={id} transform={'translate(' + x + ' ' + y + ')'} data-pulse-node={id}>
            {(lit || cut) && <circle r={r + (r === 25 ? 11 : 17)} fill={'url(#' + key + effect + ')'} />}
            {point === picked && <circle fill="none" stroke={color} r={r + 7} strokeDasharray="1.2 4" />}
            <circle r={r} stroke={color} fill={cut ? '#401e1d' : source ? '#442a13' : lit ? '#0d3935' : '#0b2124'}
              strokeWidth={lit ? '1.5' : '.75'} />
            <path d={'M-' + r + ' 2a' + r + ' ' + r + ' 0 0 1 ' + (2 * r) + ' -5'} fill="none" stroke={color} strokeWidth="2" opacity=".59" />
            <text y=".34em" textAnchor="middle" fill={color} fontSize={r === 25 ? 15 : 13}>{label(id)}</text>
            {cut && <g transform={'translate(' + (r - 2) + ' ' + (3 - r) + ')'}>
              <circle r="9" fill="#782f27" stroke="#efa991" />
              <path d="M-3-3l6 6m0-6-6 6" stroke="#ffd7be" strokeWidth="1.6" />
            </g>}
          </g>;
        })}
      </svg>
      {Object.values(nodes).map(([x, y, , point]) => point && (point !== 'student' || pupil) &&
        <button key={point} type="button" className="mtr-tap" tabIndex={-1} data-pulse-point={point}
          aria-label={'在图上改道 · ' + GATES.find(item => item.id === point)?.title}
          aria-pressed={picked === point}
          style={{ left: x / 364 * 100 + '%', top: y / 286 * 100 + '%' }}
          onClick={() => onGate(point)} />)}
    </div>
  </div>;
}
