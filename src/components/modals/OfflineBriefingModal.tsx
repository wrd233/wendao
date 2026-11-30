import { MoonStar, Sparkles } from 'lucide-react';
import { HERB_MAP } from '../../data/herbs';
import { useGameStore } from '../../store/useGameStore';
import { formatDuration, formatNumber } from '../../utils/format';

export function OfflineBriefingModal() {
  const summary = useGameStore((s) => s.pendingOfflineSummary);
  const dismiss = useGameStore((s) => s.dismissOfflineSummary);

  if (!summary) return null;

  const herbEntries = Object.entries(summary.herbsHarvested);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="ink-panel rounded-2xl max-w-lg w-full p-6 space-y-4 border-[#e5b95c]/50">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 text-[#e5b95c]">
            <MoonStar className="w-5 h-5" />
            <h2 className="text-lg font-bold tracking-wider">昨夜闭关 · 出关简报</h2>
          </div>
          <span className="text-xs text-[#948e82] num-tabular">
            闭关时长：{formatDuration(summary.elapsedSec)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs num-tabular">
          <div className="p-3 rounded-lg bg-black/35 border border-white/5">
            <div className="text-[#948e82]">吸收天地灵气</div>
            <div className="text-base font-semibold text-[#4fd1c5]">
              +{formatNumber(summary.qiGained)}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-black/35 border border-white/5">
            <div className="text-[#948e82]">溢出凝聚【岁月凝露】</div>
            <div className="text-base font-semibold text-[#e5b95c]">
              +{formatNumber(summary.timeDewGained)} 滴
            </div>
          </div>
          <div className="p-3 rounded-lg bg-black/35 border border-white/5">
            <div className="text-[#948e82]">拓印秘境自动扫荡（{summary.sweepRuns}次）</div>
            <div className="text-base font-semibold text-[#f8de92]">
              +{formatNumber(summary.spiritStonesGained)} 灵石
            </div>
          </div>
          <div className="p-3 rounded-lg bg-black/35 border border-white/5">
            <div className="text-[#948e82]">剑池法宝温养灵性</div>
            <div className="text-base font-semibold text-[#c084fc]">
              +{formatNumber(summary.relicSpiritGained)} 灵性
            </div>
          </div>
        </div>

        {herbEntries.length > 0 && (
          <div className="p-3 rounded-lg bg-[#4ade80]/10 border border-[#4ade80]/30 text-xs space-y-1">
            <div className="font-semibold text-[#86efac]">灵田大丰收：</div>
            <div className="flex flex-wrap gap-1.5">
              {herbEntries.map(([hid, cnt]) => (
                <span key={hid} className="px-2 py-0.5 rounded bg-black/40 text-[#eae3d2]">
                  {HERB_MAP[hid]?.name ?? hid} ×{cnt}
                </span>
              ))}
            </div>
            {summary.mutatedHerbs.length > 0 && (
              <div className="text-[#f8de92] pt-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                发生灵气异变！额外诞出：{summary.mutatedHerbs.slice(0, 4).join('、')}
              </div>
            )}
          </div>
        )}

        {summary.newCodexUnlocked.length > 0 && (
          <div className="text-xs text-[#4fd1c5]">
            ✨ 闭关期间新点亮《万象仙录》图鉴 {summary.newCodexUnlocked.length} 条！
          </div>
        )}

        <button
          onClick={dismiss}
          className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#b8892d] via-[#e5b95c] to-[#b8892d] text-[#111318] font-semibold tracking-widest hover:brightness-110 cursor-pointer"
        >
          尽数纳于丹田
        </button>
      </div>
    </div>
  );
}
