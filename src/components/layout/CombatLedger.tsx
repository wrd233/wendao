import { useState } from 'react';
import { LAW_MAP } from '../../data/laws';
import type { CombatLayers, DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { TowerPressure } from './TowerPressure';

const DAMAGE_ROWS = [
  { id: 'sword', title: '飞剑', unit: '伤/剑' },
  { id: 'poison', title: '丹毒反噬', unit: '×' },
  { id: 'laser', title: '灵脉星轨', unit: '/秒' },
  { id: 'thunder', title: '焰雷神通', unit: '×' },
  { id: 'sect', title: '宗门香火', unit: '/秒' },
] as const satisfies readonly { id: keyof CombatLayers; title: string; unit: string }[];

const factor = (value: number) => `×${value.toLocaleString('zh-CN', { maximumFractionDigits: 4 })}`;

export function CombatLedger({ stats }: { stats: DerivedStats & { combatLayers: CombatLayers } }) {
  const [selected, setSelected] = useState<keyof CombatLayers>('sword');
  const bridgeNote: Record<keyof CombatLayers, string> = {
    sword: `${stats.swordCount} 柄 · ${Math.round(stats.critChance * 100)}% 暴击率 · 暴击 ${factor(stats.critMultiplier)}`,
    poison: '丹毒与心魔的转化乘区作用于附毒与击杀毒爆。',
    laser: `洞府聚灵 ${formatNumber(stats.caveQiPerSec)}/秒，星轨桥接填入基础值。`,
    thunder: `暴击引雷、淬铭落雷与老祖雷暴共用落雷倍率。老祖神通另有独立倍率 ${factor(stats.ultimateDamageMultiplier)}。`,
    sect: '护宗弟子提供基础值，香火与灵脉决定阵法桥接。独立乘区含历世剑魂、祖庭薪火、图鉴与命格。',
  };
  const layer = stats.combatLayers[selected];
  return (
    <div className="ledger-sheet" aria-label="道体与流派乘区玉简">
      <div className="ledger-index" role="group" aria-label="伤害来源">
      {DAMAGE_ROWS.map(({ id, title, unit }) => {
        const value = stats.combatLayers[id].result;
        return (
          <button key={id} className="ink-action" aria-pressed={selected === id} onClick={() => setSelected(id)}>
            <span>{title}</span>
            <strong className="num-tabular">{unit === '×' ? factor(value) : `${formatNumber(value)} ${unit}`}</strong>
          </button>
        );
      })}
      </div>
      <dl className="sheet-metrics num-tabular">
        <div><dt>基础</dt><dd>{formatNumber(layer.flat)}</dd></div>
        <div><dt>加算</dt><dd>{factor(layer.additive)}</dd></div>
        <div><dt>独立</dt><dd>{factor(layer.more)}</dd></div>
        <div><dt>跨系统桥接</dt><dd>{layer.bridgeFlat > 0 && `基础 +${formatNumber(layer.bridgeFlat)} · `}{factor(layer.bridgeMore)}</dd></div>
      </dl>
      <p><TermText text={`${bridgeNote[selected]}${layer.compression !== undefined && layer.compression < 1 ? ` 当前软上限折算 ${factor(layer.compression)}。` : ''}`} /></p>
      <TowerPressure tower={stats.tower} />
      {!!stats.activeLawIds?.length && <>
        <h3>生效法则</h3>
        <ul className="sheet-list">{stats.activeLawIds.map((id) => (
          <li key={id}><strong>{LAW_MAP[id].name}</strong><p><TermText text={LAW_MAP[id].effect} /></p></li>
        ))}</ul>
      </>}
    </div>
  );
}
