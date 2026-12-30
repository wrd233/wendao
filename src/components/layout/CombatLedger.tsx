import { swordIntentSummary } from '../../engine/swordDaoEngine';
import { useWorldStore } from '../../store/worldStore';
import { useViewSelection } from './SceneUi';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { LAW_MAP } from '../../data/laws';
import type { CombatLayers, DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { StoryDescCard, StoryRichText } from '../gameUi';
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
  const trials = useWorldStore(s => s.swordTrials);
  const [selected, setSelected] = useViewSelection<keyof CombatLayers>('damage-source', stats.combatForm.id === 'venom_aura' ? 'poison' :
    stats.combatForm.id === 'thunder_cast' ? 'thunder' : stats.combatForm.id === 'orbit_array' ? 'laser' : 'sword');
  const bridgeNote: Record<keyof CombatLayers, string> = {
    sword: `${stats.swordCount} 柄 · ${Math.round(stats.critChance * 100)}% 暴击 · 暴伤 ${factor(stats.critMultiplier)}`,
    poison: '丹毒与心魔增益附毒与毒爆。',
    laser: `洞府聚灵 ${formatNumber(stats.caveQiPerSec)}/秒 化为星轨伤害。`,
    thunder: `落雷倍率共用；老祖神通另享 ${factor(stats.ultimateDamageMultiplier)}。`,
    sect: '护宗弟子、香火、剑魂与图鉴合力增幅。',
  };
  const layer = stats.combatLayers[selected];
  return (
    <div className="ledger-sheet" aria-label="战力明细">
      <strong>兵形 · {COMBAT_FORMS[stats.combatForm.id].name} · 各项分列，不计为总秒伤</strong>
      <StoryDescCard surface="parchment" title="问剑剑意（永久）">
        <p className="sb-desc-para">{swordIntentSummary(trials)}</p>
      </StoryDescCard>
      <div className="ledger-index"  role="group" aria-label="伤害来源">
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
        <div><dt>累加</dt><dd>{factor(layer.additive)}</dd></div>
        <div><dt>独立</dt><dd>{factor(layer.more)}</dd></div>
        <div><dt>跨界相济</dt><dd>{layer.bridgeFlat > 0 && `+${formatNumber(layer.bridgeFlat)} · `}{factor(layer.bridgeMore)}</dd></div>
      </dl>
      <StoryDescCard surface="parchment" className="sb-ledger-note">
        <p className="sb-desc-para">
          <StoryRichText
            text={`${bridgeNote[selected]}${layer.compression !== undefined && layer.compression < 1 ? ` 当前已触发高阶收敛（--${factor(layer.compression)}--）。` : ''}${stats.singularities && stats.singularities.multiplier > 1 ? ` 大道极境独立乘区 ++${factor(stats.singularities.multiplier)}++ 已自动并入跨界相济。` : ''}`}
          />
        </p>
      </StoryDescCard>
      <dl className="sheet-metrics num-tabular">
        <div><dt>境界攻伐</dt><dd>{factor(stats.growthLayers.martialTraining)}</dd></div>
        <div><dt>仙阶道体</dt><dd>{factor(stats.growthLayers.celestialMight)}</dd></div>
        <div><dt>星印</dt><dd>{factor(stats.growthLayers.starMight)}</dd></div>
        <div><dt>地脉 · 剑匣 · 星微悟</dt><dd>{factor(stats.growthLayers.leylineMight)} · {factor(stats.growthLayers.vaultMight)} · {factor(stats.growthLayers.starDustMight)}</dd></div>
        <div><dt>温养实战合计</dt><dd>{factor(stats.growthLayers.sinkMight)}</dd></div>
        <div><dt>阵上 → 入体</dt><dd>{formatNumber(stats.caveQiPerSec)} → {formatNumber(stats.growthLayers.caveInfusion)}/秒</dd></div>
        <div><dt>境界聚灵 · 实际入账</dt><dd>{factor(stats.growthLayers.cultivation)} · {formatNumber(stats.qiPerSec)}/秒</dd></div>
      </dl>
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
