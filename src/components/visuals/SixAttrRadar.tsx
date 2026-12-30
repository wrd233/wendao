import { useId } from 'react';
import type { AttributeId, SixAttributes } from '../../types/attributes';

export const ATTRIBUTE_ORDER: readonly AttributeId[] = [
  'qiPower',
  'swordDao',
  'spiritSense',
  'fortune',
  'karmaBane',
  'physique',
] as const;

export const ATTRIBUTE_META: Record<AttributeId, { subtitle: string; color: string }> = {
  qiPower: { subtitle: '真元底蕴', color: '#7de3c8' },
  physique: { subtitle: '肉身道体', color: '#8fd9a8' },
  swordDao: { subtitle: '攻伐锋芒', color: '#9cd2f5' },
  spiritSense: { subtitle: '悟道神念', color: '#f3d184' },
  fortune: { subtitle: '天机机缘', color: '#f0b96e' },
  karmaBane: { subtitle: '邪修秘术', color: '#cfa3f7' },
};

const CX = 130;
const CY = 122;
const RADIUS = 74;
const RINGS = [0.33, 0.66, 1];

function polarPoint(index: number, ratio: number): [number, number] {
  const angle = (-90 + index * 60) * (Math.PI / 180);
  return [CX + Math.cos(angle) * RADIUS * ratio, CY + Math.sin(angle) * RADIUS * ratio];
}

function polygonPoints(ratios: readonly number[]): string {
  return ratios.map((ratio, index) => {
    const [x, y] = polarPoint(index, ratio);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

export function SixAttrRadar({
  attributes,
  selected,
  onSelect,
}: {
  attributes: SixAttributes;
  selected: AttributeId;
  onSelect: (id: AttributeId) => void;
}) {
  const id = useId();
  const values = ATTRIBUTE_ORDER.map((key) => attributes[key].value);
  const ceiling = Math.max(190, ...values) * 1.08;
  const ratios = values.map((value) => Math.max(0.2, Math.min(0.98, value / ceiling)));

  return (
    <div className="radar-wrap">
      <svg viewBox="0 0 260 244" className="six-attr-radar" role="img" aria-label="道体六维水墨星图">
        <defs>
          <radialGradient id={`${id}-fill`} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#77d6ba" stopOpacity="0.46" />
            <stop offset="68%" stopColor="#e5b95c" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#cfa3f7" stopOpacity="0.18" />
          </radialGradient>
        </defs>

        <circle cx={CX} cy={CY} r={RADIUS + 11} className="radar-outer-halo" />

        {RINGS.map((ring) => (
          <polygon
            key={ring}
            points={polygonPoints(ATTRIBUTE_ORDER.map(() => ring))}
            className={ring === 1 ? 'radar-web radar-web-outer' : 'radar-web'}
          />
        ))}

        {ATTRIBUTE_ORDER.map((key, index) => {
          const [x, y] = polarPoint(index, 1);
          return (
            <line
              key={key}
              x1={CX}
              y1={CY}
              x2={x}
              y2={y}
              className={selected === key ? 'radar-axis is-selected' : 'radar-axis'}
            />
          );
        })}

        <polygon points={polygonPoints(ratios)} fill={`url(#${id}-fill)`} className="radar-shape" />

        {ATTRIBUTE_ORDER.map((key, index) => {
          const [px, py] = polarPoint(index, ratios[index]);
          const [lx, ly] = polarPoint(index, 1.29);
          const isSelected = selected === key;
          const meta = ATTRIBUTE_META[key];
          const reading = attributes[key];
          const anchor = index === 0 || index === 3 ? 'middle' : index < 3 ? 'start' : 'end';
          const labelX = index === 0 || index === 3 ? lx : index < 3 ? lx - 4 : lx + 4;
          const labelY = index === 0 ? ly + 2 : index === 3 ? ly + 4 : ly;

          return (
            <g
              key={key}
              className={`radar-vertex ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelect(key)}
            >
              {isSelected && <circle cx={px} cy={py} r="7.2" className="radar-node-halo" stroke={meta.color} />}
              <circle cx={px} cy={py} r={isSelected ? '4.1' : '3'} fill={meta.color} className="radar-node" />
              <text x={labelX} y={labelY - 2} textAnchor={anchor} className="radar-label" fill={isSelected ? '#ffe7b3' : '#dfd2b8'}>
                {reading.label}
              </text>
              <text x={labelX} y={labelY + 11} textAnchor={anchor} className="radar-value num-tabular" fill={meta.color}>
                {Math.round(reading.value)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
