import { ItemMark } from '../ItemMark';
import { useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { HERB_MAP } from '../../data/herbs';
import { CHEST_FOCUS, LONGEVITY_CHEST_INTERVAL_SEC, longevityChestContents } from '../../data/longevity';
import { REALMS } from '../../data/realms';
import { totalLongevityChests } from '../../engine/glossaryEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { ChestFocus, LongevityChestRewards } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkSheet } from './InkSheet';

export function LongevityRewardCard({ rewards }: { rewards: LongevityChestRewards }) {
  const herbs = Object.entries(rewards.mutatedHerbs);
  return (
    <section className="chest-reveal" role="status" aria-label="岁华匣开匣收获">
      <h4><Sparkles size={15} aria-hidden="true" />开启 {rewards.count} 匣 · 岁华凝礼入库</h4>
      <dl className="sheet-metrics num-tabular">
        <div><dt><ItemMark interactive id="spiritStones"/>灵石</dt><dd>+{formatNumber(rewards.spiritStones)}</dd></div>
        <div><dt><ItemMark interactive id="spirit"/>神识储备</dt><dd>+{formatNumber(rewards.spirit)}</dd></div>
        <div><dt><ItemMark interactive id="timeDew"/>岁月凝露</dt><dd>+{formatNumber(rewards.timeDew)} 滴</dd></div>
        <div><dt><ItemMark interactive id="immortalSeekTokens"/>寻仙令</dt><dd>+{formatNumber(rewards.immortalSeekTokens)} 枚</dd></div>
        {rewards.relicEssence > 0 && <div><dt><ItemMark interactive id="relicEssence"/>器魄</dt><dd>+{formatNumber(rewards.relicEssence)}</dd></div>}
        {rewards.reforgeStones > 0 && <div><dt>洗练石</dt><dd>+{rewards.reforgeStones}</dd></div>}
        {rewards.daoEssence > 0 && <div><dt><ItemMark interactive id="daoEssence"/>道韵</dt><dd>+{formatNumber(rewards.daoEssence)}</dd></div>}
      </dl>
      {herbs.length > 0 && (
        <p className="chest-herbs">
          异变灵草 · {herbs.map(([id, count]) => `${HERB_MAP[id]?.name ?? id} ×${count}`).join('、')}
        </p>
      )}
    </section>
  );
}

export function LongevityChestSheet() {
  const state = useGameStore();
  const [focus, setFocus] = useState<ChestFocus>('balanced');
  const [lastRewards, setLastRewards] = useState<LongevityChestRewards | null>(null);

  const total = totalLongevityChests(state.longevityChests);
  const progressPct = Math.min(100, Math.round((state.longevityChestProgressSec / LONGEVITY_CHEST_INTERVAL_SEC) * 100));
  const tiers = REALMS
    .map((realm) => ({ realm, count: state.longevityChests[realm.index] ?? 0 }))
    .filter((item) => item.count > 0);

  const openChests = (all: boolean) => {
    const rewards = state.openLongevityChest(all, focus);
    if (!rewards) return;
    inkSynth.playBreakthrough();
    setLastRewards(rewards);
    setFocus('balanced');
  };

  return (
    <InkSheet id="shell:chests" title="长生岁华匣" eyebrow={`待开 ${total} 匣 · 寻仙令 ${formatNumber(state.immortalSeekTokens)}`}>
      <p>满效闭关之外的离线时光，每 4 小时凝结 1 只岁华匣。</p>

      <div className="chest-progress-card">
        <div className="chest-progress-head num-tabular">
          <span>下一匣凝结进度</span>
          <strong>{formatDuration(state.longevityChestProgressSec)} / {formatDuration(LONGEVITY_CHEST_INTERVAL_SEC)}</strong>
        </div>
        <div className="ink-meter" role="progressbar" aria-label="下只长生岁华匣凝结进度" aria-valuenow={progressPct}>
          <div style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {lastRewards && <LongevityRewardCard rewards={lastRewards} />}

      {tiers.length > 0 ? (
        <>
          <ul className="sheet-list chest-tier-list" aria-label="待开岁华匣列表">
            {tiers.map(({ realm, count }) => {
              const preview = longevityChestContents(realm.index);
              const herbName = HERB_MAP[preview.herbId]?.name ?? preview.herbId;
              return (
                <li key={realm.index}>
                  <div className="chest-tier-top">
                    <strong><Gift size={14} aria-hidden="true" />{realm.name} · 岁华匣</strong>
                    <span className="ink-tag ink-tag-gold num-tabular">×{count}</span>
                  </div>
                  <p className="num-tabular">
                    每匣含：灵石 {formatNumber(preview.spiritStones)} · 神识 {formatNumber(preview.spirit)} · {herbName} ×{preview.herbCount} · 凝露 {preview.timeDew} · 寻仙令 {preview.immortalSeekTokens}
                    {preview.daoEssence > 0 ? ` · 道韵 ${preview.daoEssence}` : ''}
                  </p>
                </li>
              );
            })}
          </ul>

          <div className="return-chest-choices" role="group" aria-label="开匣倾向">
            {CHEST_FOCUS.filter(([id]) => id !== 'dao' || tiers.some(({ realm }) => realm.index >= 8))
              .map(([id, label]) => <button type="button" className="ink-action" key={id}
                aria-pressed={focus === id} onClick={() => setFocus(id)}>{label}</button>)}
          </div>
          <div className="sheet-actions">
            <button type="button" className="ink-action" onClick={() => openChests(false)}>
              <Gift size={15} aria-hidden="true" />开启一匣
            </button>
            <button type="button" className="ink-primary" onClick={() => openChests(true)}>
              <Sparkles size={15} aria-hidden="true" />全部开启 ({total})
            </button>
          </div>
        </>
      ) : (
        <p className="sink-empty">
          当前暂无待开岁华匣。离线超过满效闭关时长后，多余时间会自动凝匣待启。
        </p>
      )}
    </InkSheet>
  );
}
