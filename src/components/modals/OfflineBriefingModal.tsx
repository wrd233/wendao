import { CODEX_MAP } from '../../data/codex';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { useGameStore } from '../../store/useGameStore';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkDialog } from './InkDialog';

export function OfflineBriefingModal() {
  const summary = useGameStore((state) => state.pendingOfflineSummary);
  const dismiss = useGameStore((state) => state.dismissOfflineSummary);
  if (!summary) return null;
  const herbs = Object.entries(summary.herbsHarvested);
  const mutations = Object.entries(summary.mutatedHerbs);
  const pills = Object.entries(summary.pillsCrafted);

  return (
    <InkDialog eyebrow="昨夜闭关" title="出关简报" onClose={dismiss}>
      <div className="offline-dawn" aria-hidden="true"><span>归</span></div>
      <div className="ink-dialog-body space-y-4">
        <p className="text-sm text-[#e4d9c3]">
          闭关 {formatDuration(summary.elapsedSec)}
          {summary.condensedSec > 0 && ` · 满效 ${formatDuration(summary.effectiveSec)}，余时以 35% 效率化为凝露`}
        </p>
        <dl className="grid grid-cols-2 gap-2.5 text-sm num-tabular">
          {[
            ['纳气', `+${formatNumber(summary.qiGained)} 灵气`],
            ['温养', `${summary.spiritGained >= 0 ? '+' : ''}${formatNumber(summary.spiritGained)} 神识`],
            [`拓印扫荡 · ${summary.sweepRuns} 次`, `+${formatNumber(summary.spiritStonesGained)} 灵石`],
            ['岁月凝露', `+${formatNumber(summary.timeDewGained)} 滴`],
          ].map(([label, value]) => (
            <div className="offline-stat" key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        {herbs.length > 0 && (
          <section className="offline-rewards"><h3>灵草入库</h3>
            <p>{herbs.map(([id, count]) => `${HERB_MAP[id].name} ×${count}`).join('、')}</p>
            {mutations.length > 0 && <p className="text-[#f5d992]">异变 · {mutations.map(([id, count]) => `${HERB_MAP[id].name} ×${count}`).join('、')}</p>}
          </section>
        )}
        {(summary.relicGrowth.length > 0 || summary.relicDrops.length > 0) && (
          <section className="offline-rewards"><h3>古宝与器灵</h3>
            {summary.relicDrops.map((id) => <p key={id} className="text-[#f5d992]">扫荡出货 · {RELIC_MAP[id].name}</p>)}
            {summary.relicGrowth.map((growth) => <p key={growth.id}>
              {RELIC_MAP[growth.id].name} · 灵性 +{formatNumber(growth.exp)}
              {growth.toLevel > growth.fromLevel && <span className="text-[#add8c6]"> · 器灵 Lv.{growth.fromLevel} → Lv.{growth.toLevel}</span>}
            </p>)}
          </section>
        )}
        {pills.length > 0 && (
          <section className="offline-rewards"><h3>丹炉出货</h3>
            <p>{pills.map(([id, count]) => `${PILL_MAP[id].name} ×${count}`).join('、')}</p>
          </section>
        )}
        {(summary.clones.trips > 0 || summary.clones.towerRuns > 0 || summary.clones.suppressions > 0) && (
          <section className="offline-rewards"><h3>元婴分身</h3>
            {summary.clones.suppressions > 0 && <p>分身压炉 {summary.clones.suppressions} 次</p>}
            {summary.clones.towerRuns > 0 && <p>锁妖塔额外扫荡 {summary.clones.towerRuns} 次 · 古宝碎片 +{summary.clones.fragments}</p>}
            {summary.clones.trips > 0 && <p>下山游历 {summary.clones.trips} 趟{summary.clones.notices.length > 0 && ` · 待阅 ${summary.clones.notices.join('、')}`}</p>}
            {summary.clones.stones > 0 && <p>额外灵石 +{formatNumber(summary.clones.stones)} · 灵草 {Object.entries(summary.clones.herbs).map(([id, count]) => `${HERB_MAP[id].name} ×${count}`).join('、') || '0'}</p>}
          </section>
        )}
        {summary.newCodexUnlocked.length > 0 && (
          <p className="text-xs text-[#9de0ca]">仙录新页 · {summary.newCodexUnlocked.map((id) => CODEX_MAP[id].name).join('、')}</p>
        )}
        <button onClick={dismiss} className="ink-primary w-full">尽数纳于丹田</button>
      </div>
    </InkDialog>
  );
}
