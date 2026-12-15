import { memo } from 'react';
import { RTS_WORLD, rtsMap, type RtsMapId, type RtsPoint } from '../../data/sectRts';

// Terrain only. Real roads may turn at waypoints; this is not a second battle
// state and must not reveal a hidden doctrine or guess a garrison.
export const VeinBattleSketch = memo(function VeinBattleSketch({ mapId }: { mapId: RtsMapId }) {
  const { nodes, waypoints, terrain, edges } = rtsMap(mapId);
  const points = new Map<string, RtsPoint>(Object.entries(waypoints));
  nodes.forEach((node) => points.set(node.id, node));

  return (
    <svg className="sect-vein-sketch" data-terrain={mapId}
      viewBox={`0 0 ${RTS_WORLD.width} ${RTS_WORLD.height}`} aria-hidden="true" focusable="false">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {terrain.rivers?.map((line, i) => <polyline key={i} stroke="#478e8a" opacity=".5" strokeWidth="6"
          points={line.map(([x, y]) => `${x},${y}`).join(' ')} />)}
        {terrain.cliffs?.map((line, i) => <polyline key={i} stroke="#9a8d6c" opacity=".45" strokeWidth="4"
          points={line.map(([x, y]) => `${x},${y}`).join(' ')} />)}
        {edges.map(([a, b]) => {
          const from = points.get(a);
          const to = points.get(b);
          return from && to && <line key={`${a}-${b}`} x1={from.x} x2={to.x} y1={from.y} y2={to.y}
            stroke="#dac790" strokeOpacity=".72" strokeWidth="1.7" />;
        })}
      </g>
      {nodes.map((node) => (
        <g key={node.id} transform={`translate(${node.x} ${node.y})`}
          fill={node.id === 'home' ? '#8eedc9' : node.hq ? '#ff9e83' : '#e5ce94'}>
          {node.hq && <circle r="11" opacity=".2" />}
          {node.hq
            ? <path d="M0 -8 7 0 0 8 -7 0Z" stroke="#112b2c" strokeWidth="1.25" />
            : <circle r="3.6" stroke="#1c3937" strokeWidth="1.35" />}
        </g>
      ))}
    </svg>
  );
});
