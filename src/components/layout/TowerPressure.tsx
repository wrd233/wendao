import type { DerivedStats } from '../../types/modifiers';
import { TermText } from '../glossary/TermText';

export function TowerPressure({ tower }: { tower: DerivedStats['tower'] }) {
  const metrics = [
    ['灵气吐纳', tower.qiRate], ['神识回复', tower.spiritRate],
    ['灵田生长', tower.farmRate], ['离线综合', tower.offlineRate],
  ] as const;
  return (
    <section className="tower-pressure">
      <h3><TermText text="镇妖威压" /> <span className="ink-tag">历世最高 {tower.peak} 层</span></h3>
      <dl className="sheet-metrics num-tabular">
        {metrics.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>+{((value - 1) * 100).toFixed(2)}%</dd></div>
        ))}
      </dl>
      <p>层数越高，威压越强。以上倍率含已达成的秘宝增益，历世战绩随兵解与飞升保留。</p>
    </section>
  );
}
