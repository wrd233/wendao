import { useState, type CSSProperties } from 'react';
import type { GameState } from '../../types/game';
import { TALENT_BRANCHES, type TalentBranch, type TalentNode } from '../../data/talents';
import { CONSTELLATIONS, CONSTELLATION_POINT_COST, type ConstellationId } from '../../data/constellations';
import {
  constellationSlots, constellationAffinity, hasConstellation, palaceInvestment, palaceAmplification, starRank,
} from '../../engine/constellationEngine';
import { hasTalent, talentUnlockStatus } from '../../engine/talentEngine';
import { orbit } from '../panels/star/skyOrbit';
import { branchMap, BRANCH_STYLE, compass, type StarView } from '../panels/star/chartGeometry';
import { useTurningSky } from '../panels/star/useTurningSky';

export { BRANCH_STYLE };

interface ChartProps {
  branch: StarView;
  state: GameState;
  selected: string;
  litPulseId: string | null;
  inspect: (node: TalentNode) => void;
  choose: (branch: StarView) => void;
  inspectStar: (id: ConstellationId) => void;
  message: string | null;
}

const starSeats = CONSTELLATIONS.map((star, i) => ({ star, ...orbit(i, CONSTELLATIONS.length, 41) }));

function ConstellationWheel({ state, inspectStar, litPulseId }: Pick<ChartProps, 'state' | 'inspectStar' | 'litPulseId'>) {
  const affinity = constellationAffinity(state);
  const [chosen, point] = useState(() => Math.max(0, starSeats.findIndex(
    ({ star }) => hasConstellation(state, star.id) || affinity[star.id] >= star.affinity,
  )));
  const dial = useTurningSky(starSeats.length, chosen, point);
  const here = starSeats[chosen].star;
  return <div className="star-wheel-space" data-local-scroll>
    <div className="star-wheel" role="group" aria-label="十二星宿，拨轮换宿，点星细看" {...dial}>
      <div className="sky-rotor">
        <svg className="star-wheel-orbits" viewBox="0 0 100 100" aria-hidden="true">
          {[24, 26, 37, 41, 47, 48].map(r => <circle key={r} cx="50" cy="50" r={r} />)}
          {starSeats.map(({ star, x, y }, i) => {
            const opposite = starSeats[(i + 5) % starSeats.length];
            return <path key={star.id} data-active={hasConstellation(state, star.id)}
              data-read={state.litConstellations.includes(star.id)}
              d={'M' + x + ' ' + y + 'L' + opposite.x + ' ' + opposite.y} />;
          })}
        </svg>
        {starSeats.map(({ star, x, y }, i) => {
          const lit = state.litConstellations.includes(star.id);
          const active = hasConstellation(state, star.id);
          const poised = affinity[star.id] >= star.affinity && state.talentPoints >= CONSTELLATION_POINT_COST;
          const stamp = active ? '在位' : lit ? '已亮' : poised ? '可点亮' : affinity[star.id] + '/' + star.affinity;
          return <button key={star.id} type="button" data-seat={i}
            className="constellation-node" data-star={star.id} data-new={litPulseId === star.id}
            data-status={active ? 'active' : lit ? 'lit' : poised ? 'ready' : 'dormant'}
            data-guide={i === chosen ? 'talents-constellations' : undefined}
            style={{ left: x + '%', top: y + '%' }} aria-pressed={chosen === i}
            aria-label={star.name + '，' + stamp}
            onClick={() => { point(i); inspectStar(star.id); }}>
            <strong>{star.name.slice(0, 2)}</strong><small>{stamp}</small>
          </button>;
        })}
      </div>
      <button type="button" className="star-wheel-reading" onClick={() => inspectStar(here.id)}>
        <span>{here.palaces.map(id => BRANCH_STYLE[id].short).join(' · ')}</span>
        <strong>{here.name}</strong>
        <span>{here.description}</span>
      </button>
    </div>
  </div>;
}

function StarStream({ branch, state, selected, litPulseId, inspect }: Omit<ChartProps, 'branch' | 'message' | 'choose' | 'inspectStar'> & { branch: TalentBranch }) {
  const stars = branchMap[branch];
  const ready = stars.find(({ node }) => talentUnlockStatus(state, node) === 'available');
  return <div className="sky-scroll" data-local-scroll key={branch} role="group" aria-label={TALENT_BRANCHES[branch].name + '星印'}>
    <div className="sky-chart" data-region={branch}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="sky-lines" aria-hidden="true">
        {branch === 'outer' && <g className="sky-equinoctial">
          <ellipse cx="50" cy="50" rx="34" ry="34" />
          <ellipse cx="50" cy="50" rx="32.7" ry="32.7" />
          <ellipse cx="50" cy="50" rx="20.5" ry="20.5" />
          {Array.from({ length: 24 }, (_, i) =>
            <path key={i} d={i % 3 === 0 ? 'M50 9v5' : 'M50 11v3'} transform={'rotate(' + i * 15 + ' 50 50)'} />)}
        </g>}
        {branch === 'hybrid' && <g className="sky-orbital">
          <ellipse cx="50" cy="50" rx="38" ry="38" />
          <ellipse cx="50" cy="50" rx="26" ry="26" />
          {stars.map(({ node, x, y }) => <path key={node.id} d={'M' + x + ' ' + y + 'L50 50'} />)}
        </g>}
        {stars.flatMap(({ node, x, y, parents }) => parents.map(from => {
          const live = hasTalent(state, from.node.id) && hasTalent(state, node.id);
          const next = hasTalent(state, from.node.id) && ready?.node.id === node.id;
          const d = 'M' + from.x + ' ' + from.y + 'Q' + (from.x + x) / 2 + ' ' +
            ((from.y + y) / 2 + (x > from.x ? -5 : 4)) + ' ' + x + ' ' + y;
          return <g key={from.node.id + node.id} data-live={live} data-ready={next}
            data-trace={selected === node.id || selected === from.node.id}>
            <path d={d} />
            {live && litPulseId === node.id && <path className="sky-stream-flash" d={d} pathLength="1" />}
          </g>;
        }))}
      </svg>
      {(branch === 'outer' || branch === 'hybrid') && <span className="sky-dedication">
        {branch === 'hybrid' ? '两宫各入五重' : <>四垣<br />循日而行</>}
      </span>}
      {stars.map(({ node, x, y }) => {
        const status = talentUnlockStatus(state, node);
        const rank = starRank(state, node.id);
        const words = status === 'available' ? '可参悟' : status === 'sealed' ? '同枝已择' : '查看星印';
        return <button type="button" key={node.id} className="sky-point"
          data-next={node === ready?.node} data-status={status} data-live={rank > 0} data-major={node.keystone || node.apex}
          data-new={litPulseId === node.id} data-node={node.id}
          data-guide={node.id === 'path_breath' ? 'nascent-first-star' :
            branch === 'hybrid' && node === (ready ?? stars[0]).node ? 'talents-hybrid' : undefined}
          aria-pressed={selected === node.id}
          style={{ left: x + '%', top: y + '%' }}
          onClick={() => inspect(node)}
          aria-label={node.name + '，第' + rank + '/' + node.maxRank + '重，' + words}>
          <i aria-hidden="true" />
          <span>{node.name}{node.maxRank > 1 && <small> {rank}/{node.maxRank}</small>}</span>
          {node.branch === 'outer' && <small>{node.description.slice(0, -1)}</small>}
          {node.hybridBranches && <small>{node.hybridBranches.map(b => BRANCH_STYLE[b].rune).join(' · ')}</small>}
        </button>;
      })}
    </div>
  </div>;
}

export function StarChart(props: ChartProps) {
  const { branch, state, message, choose } = props;
  const seat = compass.findIndex(id => id === branch);
  const title = branch === 'constellations' ? '十二星宿' : TALENT_BRANCHES[branch].name;
  const pigment = branch === 'constellations' ? '#b9cafb' : BRANCH_STYLE[branch].pigment;
  const next = branch === 'constellations' ? null
    : branchMap[branch].find(({ node }) => talentUnlockStatus(state, node) === 'available')?.node;
  const boon = next?.description.split('。')[0];
  const invested = branch === 'constellations'
    ? '在位 ' + state.activeConstellations.length + ' / ' + constellationSlots(state) + ' · 已亮 ' + state.litConstellations.length + ' 宿'
    : '已入 ' + palaceInvestment(state, branch) + ' 重' + (palaceAmplification(state, branch) > 1 ? ' · 星核相应 +25%' : '');
  return <section className="sky-page" data-path={branch === 'path'} style={{ '--light': pigment } as CSSProperties}>
    <div className="sky-heading">
      {branch !== 'path' && <button type="button" data-star-action="back" aria-label="返回浑天星盘"
        onClick={() => choose('path')}>‹ 全盘</button>}
      <div className="sky-name"><h3>{title}</h3><span>{invested}</span></div>
      {seat > 0 && <div className="sky-neighbours">
        <button type="button" aria-label="上一星宫" onClick={() => choose(compass[seat === 1 ? compass.length - 1 : seat - 1])}>‹</button>
        <button type="button" aria-label="下一星宫" onClick={() => choose(compass[seat === compass.length - 1 ? 1 : seat + 1])}>›</button>
      </div>}
    </div>
    {branch === 'constellations' ? <ConstellationWheel {...props} />
      : <StarStream {...props} branch={branch} />}
    <div className="sky-reading">
      {message ? <span role="status">{message}</span> : next ?
        <button type="button" onClick={() => props.inspect(next)}>
          <strong>可参悟 · {next.name}</strong>
          {boon && boon.length <= 21 && <span className="sky-boon">{boon}</span>}
          <span className="sky-cost">{next.cost} 点 ›</span>
        </button>
      : branch === 'constellations' ? <span>双宫星光照见一宿。每亮三宿，悟道未满可得一点。</span>
      : <span>{branch === 'path' ? '道起一炁，七宫各有所成。' : '轻点星印，寻它的来路。'}</span>}
    </div>
  </section>;
}
