import type { CSSProperties } from 'react';
import type { Point } from './sectRtsDiorama';
import type { LotusPetal } from './sectLotusOrders';
import './sectLotus.css';

export type { LotusPetal } from './sectLotusOrders';

interface LotusProps {
  center: Point;
  positions: Point[];
  petals: LotusPetal[];
  onChoose: (id: string) => void;
  title?: string;
}

// Stems and petals share absolute CSS-pixel coordinates. Only the inner
// flower is animated, so even the first frame has a stable touch target.
export function SectLotus({ center, positions, petals, onChoose, title }: LotusProps) {
  return (
    <div className="sect-lotus" role="group" aria-label={title ?? '山头军令'}>
      <svg aria-hidden="true" width="100%" height="100%">
        {positions.map(({ x, y }, index) => {
          const dx = x - center.x;
          const dy = y - center.y;
          const turn = (index - (positions.length - 1) / 2) * .22;
          const cx = center.x + dx * .5 - dy * turn;
          const cy = center.y + dy * .5 + dx * turn;
          return <path key={index} d={`M${center.x} ${center.y}Q${cx} ${cy} ${x} ${y}`} />;
        })}
      </svg>
      {petals.map(({ id, label, description, cost, disabled }, i) => {
        const { x, y } = positions[i];
        const name = cost === undefined ? description : `${description}，${cost} 兵`;
        return (
          <button
            type="button" key={id} data-lotus-petal={id} data-petal={id}
            aria-label={name} title={name} disabled={disabled}
            style={{ left: x, top: y, '--lotus-angle': `${Math.atan2(y - center.y, x - center.x) + Math.PI / 4}rad`,
              '--lotus-delay': `${i * 32}ms` } as CSSProperties}
            onClick={() => onChoose(id)}
          >
            <span>{label}</span>
            {cost !== undefined && <small>{cost}兵</small>}
          </button>
        );
      })}
    </div>
  );
}
export default SectLotus;
