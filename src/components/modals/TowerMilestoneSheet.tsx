import { TowerBadge } from '../visuals/Badges';
import { Gem, LockKeyhole, ScrollText, Stamp } from 'lucide-react';
import { ABYSS_BAND_SIZE, ABYSS_START } from '../../data/abyss';
import { TOWER_MILESTONES } from '../../data/towerMilestones';
import { steleProtection, towerRegion } from '../../engine/towerFusion';
import { lastTowerMilestone, nextTowerMilestone, towerBenefits, towerMilestoneAt } from '../../engine/towerProgress';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { ActionForgeButton, StoryDescCard, StoryRichText } from '../gameUi';
import { TowerPressure } from '../layout/TowerPressure';
import { useSceneUi } from '../layout/SceneUi';
import { InkSheet } from './InkSheet';
import { formatNumber } from '../../utils/format';

export function TowerMilestoneSheet() {
  const { openSheet } = useSceneUi();
  const recorded = useGameStore((s) => s.towerPeakWave);
  const best = useGameStore((s) => s.bestTowerWave);
  const abyss = useGameStore((s) => s.abyssBestWave);
  const paid = useGameStore((s) => s.towerRewardWave);
  const ascended = useGameStore((s) => s.ascensionCount > 0);
  const claim = useGameStore((s) => s.claimLegacyTowerTreasures);
  const tower = towerBenefits({ bestTowerWave: best, abyssBestWave: abyss, towerPeakWave: recorded, towerRewardWave: paid });
  const shelter = steleProtection(tower.achieved);
  const treasurePeak = Math.max(paid, recorded);
  const achieved = lastTowerMilestone(treasurePeak);
  const next = nextTowerMilestone(achieved);
  const following = next ? nextTowerMilestone(next.wave) : undefined;
  const strip = [towerMilestoneAt(achieved), next, following].filter((item) => item !== undefined);
  const gifts = next ? [
    next.stones && `${formatNumber(next.stones)} 灵石`,
    next.dew && `${next.dew} 凝露`,
    next.essence && `${formatNumber(next.essence)} 道韵`,
    ascended && next.source && `${next.source} 仙源`,
  ].filter(Boolean) : [];
  const percent = next ? Math.floor((treasurePeak - achieved) / (next.wave - achieved) * 100) : 100;

  return (
    <InkSheet id="combat:milestones" title="镇妖碑">
      {next && <section className="tower-next-treasure">
        <TowerBadge floor={next.wave} />
        <div>
          <p>下一座首通秘宝 · 第 {next.wave} 层</p>
          <h3>{next.title}<span> · {towerRegion(next.wave).enemy}守关</span></h3>
          <p className="tower-boon-label">{next.boon}</p>
          {gifts.length > 0 && <p>{gifts.join(' · ')}</p>}
        </div>
        <div className="ink-meter" role="progressbar" aria-label="距下一座秘宝进度" aria-valuenow={percent}>
          <div style={{ width: `${percent}%` }} />
        </div>
      </section>}
      <ol className="tower-milestone-strip">
        {strip.map((item) => {
          const Icon = item.wave <= paid ? Stamp : item.wave <= achieved ? ScrollText : item.wave === next?.wave ? Gem : LockKeyhole;
          return <li key={item.wave} data-next={item.wave === next?.wave}>
            <Icon size={17} aria-hidden="true" />
            <strong>{item.wave} 层</strong>
            <span>{item.title}</span>
          </li>;
        })}
      </ol>
      {achieved > paid && <ActionForgeButton tone="gem" redDot onClick={claim}>补领旧绩秘宝</ActionForgeButton>}
      <StoryDescCard surface="parchment" title="镇妖碑护佑" badge={shelter > 0 ? `+${(shelter * 100).toFixed(2)}% 护体` : '10层开启'}>
        <p className="sb-desc-para vt-stele">
          <StoryRichText
            text={
              shelter > 0
                ? `初入锁妖塔战阵时，镇妖碑碑纹自动凝成相当于最大气血 ++${(shelter * 100).toFixed(2)}%++ 的 **护体真气**，护你稳过前阵。第 [[${ABYSS_START + ABYSS_BAND_SIZE - 1} 层]] 起每 ${ABYSS_BAND_SIZE} 层立一枚深渊道印。`
                : `踏破锁妖塔 [[第 10 层]] 后，镇妖碑碑纹便会自动凝成 ++护体真气++，大幅降低开局暴毙风险。`
            }
          />
        </p>
      </StoryDescCard>
      <TowerPressure tower={tower} />
      <h3>镇碑铭录</h3>
      <ul className="sheet-list tower-treasure-list">{TOWER_MILESTONES.map((item) => (
        <li key={item.wave}>
          <span className="ink-tag"><TowerBadge floor={item.wave} size={22} />{item.wave} 层</span>
          <div><strong>{item.title}</strong><p>{item.boon}</p></div>
          <span className="tower-treasure-state">{item.wave <= paid ? '已得' : item.wave <= achieved ? '可补领' : '待首通'}</span>
        </li>
      ))}</ul>
      <p>第 {ABYSS_START + ABYSS_BAND_SIZE - 1} 层起每 {ABYSS_BAND_SIZE} 层立一枚深渊道印。第 50 层起的秘宝妖王收录于万象仙录。</p>
      <button className="ink-action" onClick={() => openSheet('combat:prepare')}>查看入塔准备</button>
    </InkSheet>
  );
}
