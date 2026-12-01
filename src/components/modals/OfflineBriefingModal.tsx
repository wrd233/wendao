import { ArrowUpRight } from 'lucide-react';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../../data/longevity';
import { CODEX_MAP } from '../../data/codex';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { INSCRIPTION_MAP } from '../../data/refining';
import { VEIN_MAP } from '../../data/sect';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { offlineFollowUps } from '../../engine/offlineEngine';
import { useGameStore } from '../../store/useGameStore';
import type { SystemId } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkDialog } from './InkDialog';

export function OfflineBriefingModal({ onNavigate }: { onNavigate: (system: SystemId) => void }) {
  const summary = useGameStore((state) => state.pendingOfflineSummary);
  const dismiss = useGameStore((state) => state.dismissOfflineSummary);
  const unlocked = useGameStore((state) => state.unlockedSystems);
  if (!summary) return null;
  const followUps = offlineFollowUps(summary, unlocked);
  const herbs = Object.entries(summary.herbsHarvested);
  const mutations = Object.entries(summary.mutatedHerbs);
  const pills = Object.entries(summary.pillsCrafted);

  return (
    <InkDialog eyebrow="昨夜闭关" title="出关简报" onClose={dismiss}>
      <div className="offline-dawn" aria-hidden="true"><span>归</span></div>
      <div className="ink-dialog-body space-y-4">
        <p className="text-sm text-[#e4d9c3]">
          闭关 {formatDuration(summary.elapsedSec)}
          {summary.overflowSec > 0 && ` · 满效 ${formatDuration(summary.effectiveSec)}，余时凝结长生岁华匣`}
        </p>
        <dl className="grid grid-cols-2 gap-2.5 text-sm num-tabular">
          {[
            ['纳气', `${summary.qiGained >= 0 ? '+' : ''}${formatNumber(summary.qiGained)} 灵气`],
            ['温养', `${summary.spiritGained >= 0 ? '+' : ''}${formatNumber(summary.spiritGained)} 神识`],
            [`拓印扫荡 · ${summary.sweepRuns} 次`, `+${formatNumber(summary.spiritStonesGained)} 灵石`],
            ['岁月凝露', `+${formatNumber(summary.timeDewGained)} 滴`],
          ].map(([label, value]) => (
            <div className="offline-stat" key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        {summary.overflowSec > 0 && <p>长生岁华匣 +{summary.longevityChestsGained}
          {' · '}下只进度 {formatDuration(summary.longevityChestProgressSec)} / {formatDuration(LONGEVITY_CHEST_INTERVAL_SEC)}</p>}
        {summary.daoEssenceGained > 0 && <p>道韵 +{formatNumber(summary.daoEssenceGained)}</p>}
        {summary.lawBounty > 0 && <p>须弥岁轮额外收获灵材 {summary.lawBounty} 份。</p>}
        {summary.openedMeridians.length > 0 && <p className="text-xs text-[#9de0ca]">前世道忆 · {summary.openedMeridians.join('、')}</p>}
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
        {(summary.sect.faith > 0 || summary.sect.stones > 0 || Object.keys(summary.sect.herbs).length > 0 || summary.sect.securedVeinId || summary.sect.contestedVeinId) && (
          <section className="offline-rewards"><h3>宗门与灵脉</h3>
            <p>香火 +{formatNumber(summary.sect.faith)}（灵脉供奉 {formatNumber(summary.sect.veinFaith)}）· 灵石 +{formatNumber(summary.sect.stones)}</p>
            {Object.entries(summary.sect.herbs).length > 0 && <p>药园与探险 · {Object.entries(summary.sect.herbs).map(([id, count]) => `${HERB_MAP[id].name} ×${count}`).join('、')}</p>}
            {summary.sect.fragments > 0 && <p>探险古宝碎片 +{summary.sect.fragments}</p>}
            {summary.sect.securedVeinId && <p>弟子已占领 · {VEIN_MAP[summary.sect.securedVeinId].name}</p>}
            {summary.sect.contestedVeinId && <p>{VEIN_MAP[summary.sect.contestedVeinId].name}遇强敌，等待法相降临。</p>}
          </section>
        )}
        {summary.refining && (
          <section className="offline-rewards"><h3>引雷台</h3>
            <p>{RELIC_MAP[summary.refining.relicId].name} · {summary.refining.inscription ? `铭刻${INSCRIPTION_MAP[summary.refining.inscription.id].name}` : '承雷未成，原有词条照常生效'}</p>
          </section>
        )}
        {summary.newCodexUnlocked.length > 0 && (
          <p className="text-xs text-[#9de0ca]">仙录新页 · {summary.newCodexUnlocked.map((id) => CODEX_MAP[id].name).join('、')}</p>
        )}
        <div className="offline-actions">
          {followUps.length > 0 && (
            <div className="offline-follow-ups">
              {followUps.map(({ system, label }) => (
                <button key={system} className="ink-action" onClick={() => { dismiss(); onNavigate(system); }}>
                  纳于丹田并前往 · {label} <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
          <button onClick={dismiss} className="ink-primary w-full">尽数纳于丹田</button>
        </div>
      </div>
    </InkDialog>
  );
}
