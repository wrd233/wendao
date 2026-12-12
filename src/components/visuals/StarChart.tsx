import type { CSSProperties } from 'react';
import type { GameState } from '../../types/game';
import {
  STAR_PALACES,
  TALENT_BRANCHES,
  TALENT_NODES,
  type TalentNode,
  type TalentBranch,
} from '../../data/talents';
import { palaceInvestment, starRank } from '../../engine/constellationEngine';
import { hasTalent, talentUnlockStatus } from '../../engine/talentEngine';

export const BRANCH_STYLE: Record<TalentBranch, { short: string; pigment: string; rune: string }> = {
  path: { short: '主干', pigment: '#e5b95c', rune: '道' },
  cave: { short: '洞天', pigment: '#4fd1c5', rune: '阵' },
  sword: { short: '剑道', pigment: '#ebe4d5', rune: '剑' },
  alchemy: { short: '丹毒', pigment: '#ffab74', rune: '丹' },
  fortune: { short: '天机', pigment: '#e5b95c', rune: '机' },
  spirit: { short: '神念', pigment: '#cfabff', rune: '念' },
  body: { short: '体修', pigment: '#ff8b8b', rune: '体' },
  thunder: { short: '雷火', pigment: '#8fbaff', rune: '雷' },
  outer: { short: '辅星', pigment: '#b9c9ed', rune: '垣' },
  hybrid: { short: '跨系融合', pigment: '#4fd1c5', rune: '合' },
};

const branches = Object.fromEntries(
  (Object.keys(TALENT_BRANCHES) as TalentBranch[]).map((branch) => [
    branch,
    TALENT_NODES.filter((node) => node.branch === branch),
  ]),
) as Record<TalentBranch, TalentNode[]>;

// The stem meanders between seven miniature charts. On phones the houses
// move to the margins and the stem runs from the foot toward the zenith.
const stemWide = [
  [10, 49],
  [21, 40],
  [29, 57],
  [39, 60],
  [47, 43],
  [58, 36],
  [67, 51],
  [79, 56],
  [90, 39],
];
const stemTall = [
  [41, 88],
  [61, 79],
  [56, 66],
  [38, 60],
  [42, 46],
  [62, 42],
  [57, 29],
  [38, 22],
  [54, 10],
];
const housesWide = [
  [14, 17],
  [36, 12],
  [61, 12],
  [84, 16],
  [23, 82],
  [52, 81],
  [78, 82],
];
const housesTall = [
  [14, 14],
  [14, 36],
  [14, 68],
  [14, 88],
  [86, 19],
  [86, 53],
  [86, 81],
];

function skyPosition(node: TalentNode, i: number, tall: boolean) {
  if (node.branch === 'path') return (tall ? stemTall : stemWide)[i];
  const house = STAR_PALACES.findIndex((id) => id === node.branch);
  if (house < 0) return tall ? [node.y, node.x] : [node.x, node.y];
  // Keep the two exclusive choices apart, even with the sealed marker.
  const across = house % 2 ? 100 - node.y : node.y;
  if (tall) {
    if (node.apex) return [50, 87];
    if (node.id.endsWith('_vault')) return [across < 50 ? 19 : 81, 86];
    const columns = new Map([
      [3, 13],
      [26, 36],
      [50, 50],
      [74, 64],
      [97, 87],
    ]);
    const col = columns.get(across) ?? across;
    const x = node.x === 31 ? (col < 50 ? 39 : 61) : node.x === 77 && across !== 50 ? (col < 50 ? 17 : 83) : col;
    const y = node.x === 30 ? 25 : node.x === 31 ? 33 : 3 + node.x * 0.89;
    return [x, y];
  }
  const bend = Math.sin(node.x * 0.065 + house) * [5, 2, 6, 4, 7, 3, 5][house];
  return [4 + node.x * 0.92, 10 + across * 0.77 + bend];
}

function nodeEdges(node: TalentNode, branchNodes: readonly TalentNode[]): string[] {
  const ids = new Set(branchNodes.map((entry) => entry.id));
  const sources: string[] = [];
  if (node.requiresAny?.length) {
    for (const id of node.requiresAny) if (ids.has(id)) sources.push(id);
  }
  if (node.requires && ids.has(node.requires)) {
    sources.push(node.requires);
  }
  return sources;
}

// Layout and miniatures are independent of the simulation clock.
const chartPositions = (tall: boolean) =>
  Object.fromEntries(
    Object.entries(branches).map(([id, nodes]) => [
      id,
      Object.fromEntries(nodes.map((n, i) => [n.id, skyPosition(n, i, tall)])),
    ]),
  );
const edges = Object.fromEntries(TALENT_NODES.map(n=>[n.id,nodeEdges(n,branches[n.branch])]));
const portrait = chartPositions(true);
const landscape = chartPositions(false);
const miniatures = Object.fromEntries(
  STAR_PALACES.map((id, i) => {
    const stars = branches[id];
    return [
      id,
      Object.fromEntries(
        stars.map((n, j) => {
          const [u, v] = skyPosition(n, j, false);
          const angle = [0.6, -0.82, 1.45, -0.32, 0.95, 0, -1.12][i];
          return [
            n.id,
            [
              50 + (u - 50) * Math.cos(angle) - (v - 50) * Math.sin(angle),
              50 + (u - 50) * Math.sin(angle) + (v - 50) * Math.cos(angle),
            ],
          ];
        }),
      ),
    ];
  }),
);

export function StarChart({
  branch,
  state,
  tall,
  selected,
  litPulseId,
  inspect,
  setView,
}: {
  branch: TalentBranch;
  state: GameState;
  tall: boolean;
  selected: string;
  litPulseId: string | null;
  inspect: (n: TalentNode) => void;
  setView: (branch: TalentBranch) => void;
}) {
  const nodes = branches[branch];
  const positions = (tall ? portrait : landscape)[branch];
  const next = nodes.find((n) => talentUnlockStatus(state, n) === 'available');
  return (
    <div key={branch} data-local-scroll className="sky-scroll">
      <div
        className="sky-chart"
        data-region={branch}
        data-tall={tall}
        data-guide={branch === 'hybrid' ? 'talents-hybrid' : undefined}
        style={{ '--light': BRANCH_STYLE[branch].pigment } as CSSProperties}
      >
        <svg className="armillary" viewBox="0 0 400 400" aria-hidden="true">
          {[147, 181, 187, 195].map((r) => (
            <circle key={r} cx="200" cy="200" r={r} strokeDasharray={r === 187 ? '1 5' : undefined} />
          ))}
          {Array.from({ length: 24 }, (_, i) => (
            <path key={i} transform={`rotate(${i * 15} 200 200)`} d="M200 5v14l-2 -3h4l-2 3" />
          ))}
          <ellipse cx="200" cy="200" rx="181" ry="68" transform="rotate(-28 200 200)" />
        </svg>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="sky-lines" aria-hidden="true">
          {nodes.flatMap((n) =>
            edges[n.id].map((id) => {
              const [x, y] = positions[id],
                [u, v] = positions[n.id];
              const live = hasTalent(state, id) && hasTalent(state, n.id);
              return (
                <g key={id + n.id} data-live={live} data-trace={selected === n.id || selected === id}>
                  <path vectorEffect="non-scaling-stroke" d={`M${x} ${y}L${u} ${v}`} />
                  {live && litPulseId === n.id && (
                    <path vectorEffect="non-scaling-stroke" pathLength="1" d={`M${x} ${y}L${u} ${v}`} />
                  )}
                </g>
              );
            }),
          )}
        </svg>
        {nodes.map((node) => {
          const [x, y] = positions[node.id];
          const status = talentUnlockStatus(state, node);
          const rank = starRank(state, node.id);
          return (
            <button
              key={node.id}
              className="sky-point"
              data-status={status}
              data-live={rank > 0}
              data-major={node.keystone || node.apex}
              data-new={litPulseId === node.id}
              data-node={node.id}
              data-guide={node.id === 'path_breath' ? 'nascent-first-star' : undefined}
              aria-pressed={selected === node.id}
              style={{ left: x + '%', top: y + '%' }}
              onClick={() => inspect(node)}
              aria-label={
                node.name +
                `，第${rank}/${node.maxRank}重，` +
                (status === 'available' ? '可参悟' : status === 'sealed' ? '封缄' : '查看星印')
              }
            >
              <i />
              <span>
                {node.name}
                {node.maxRank > 1 && ' ' + rank + '/' + node.maxRank}
                {status === 'sealed'
                  ? ' · 封'
                  : next === node && branch === 'path'
                    ? ' · ' + node.cost + '点'
                    : ''}
              </span>
            </button>
          );
        })}
        {branch === 'path' &&
          STAR_PALACES.map((id, i) => {
            const [x, y] = (tall ? housesTall : housesWide)[i];
            const count = palaceInvestment(state, id);
            const stars = branches[id];
            const mini = miniatures[id];
            return (
              <button
                key={id}
                className="sky-house"
                style={{ left: x + '%', top: y + '%', '--light': BRANCH_STYLE[id].pigment } as CSSProperties}
                onClick={() => setView(id)}
                aria-label={TALENT_BRANCHES[id].name + '，已入' + count + '重'}
              >
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  {stars.map((n) => {
                    const [u, v] = mini[n.id];
                    return (
                      <g key={n.id} data-live={hasTalent(state, n.id)}>
                        {edges[n.id].map((parent) => (
                          <line
                            key={parent}
                            x1={mini[parent][0]}
                            y1={mini[parent][1]}
                            x2={u}
                            y2={v}
                            opacity={hasTalent(state, parent) ? 1 : 0.25}
                          />
                        ))}
                        <circle cx={u} cy={v} r={hasTalent(state, n.id) ? 5 : 2.5} />
                      </g>
                    );
                  })}
                </svg>
                <span>
                  {BRANCH_STYLE[id].short}
                  {count > 0 ? ' · ' + count : ''}
                </span>
              </button>
            );
          })}
      </div>
    </div>
  );
}
