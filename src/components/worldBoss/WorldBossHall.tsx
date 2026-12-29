import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  CheckCircle2,
  Clock,
  FastForward,
  Flame,
  Lock,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Swords,
  Ticket,
  Trophy,
} from 'lucide-react';
import {
  WORLD_BOSS_BAR_MILESTONES,
  WORLD_BOSS_KILL_DURATION_SEC,
  WORLD_BOSS_MAX_BARS,
  WORLD_BOSS_RAID_DURATION_SEC,
  WORLD_BOSS_SPECS,
  WORLD_BOSS_SWEEP_RATIO,
  WORLD_BOSS_TICKET_CAP,
  type WorldBossId,
  type WorldBossRecord,
  type WorldBossSpec,
  type WorldBossState,
} from '../../data/playerLoopContract';
import { WORLD_BOSS_COPY, WORLD_BOSS_SHOP_CATALOG, type WorldBossShopItemSpec } from '../../data/v11StoryCopy';
import { formatDuration } from '../../utils/format';
import { InkDialog } from '../modals/InkDialog';
import './worldBoss.css';

export interface WorldBossShopItemView extends WorldBossShopItemSpec {
  purchasedCount?: number;
}

export interface WorldBossHallProps {
  worldBoss: WorldBossState;
  /** 当前最高已通关锁妖塔层数，用于判定日常讨伐与真身斩杀解锁 */
  bestTowerStage: number;
  selectedBossId?: WorldBossId;
  onSelectBoss?: (bossId: WorldBossId) => void;
  onStartRaid: (bossId: WorldBossId) => void;
  onSweep: (bossId: WorldBossId) => void;
  onStartTrueKill: (bossId: WorldBossId) => void;
  onBuyShopItem: (itemId: string) => void;
  /** 可选覆盖默认镇世魂晶商店清单 */
  shopItems?: readonly WorldBossShopItemView[];
  /** 如神器「镇世镇魂钟」带来的额外讨伐令上限 */
  ticketCapBonus?: number;
  /** 距离下一枚讨伐令自然补发的剩余秒数 */
  nextTicketInSec?: number;
  /** 若提供则渲染右上角归山/关闭按钮 */
  onClose?: () => void;
  /** 默认展开魂晶商店抽屉（测试或快捷入口用） */
  initialShopOpen?: boolean;
  className?: string;
}

/** 根据 1-1 ~ 12-50 惯例格式化关口标签 */
function formatStageAnchor(stage: number): string {
  if (stage <= 0) return '1-1';
  const domain = Math.floor((stage - 1) / 50) + 1;
  const sub = ((stage - 1) % 50) + 1;
  return `${domain}-${sub}（第 ${stage} 关）`;
}

/** 估算扫荡可落袋的碎管与魂晶（纯 UI 展示预估，实际结算由引擎拍板） */
export function estimateSweepPreview(spec: WorldBossSpec, bestBarsBroken: number): {
  bars: number;
  crystals: number;
} {
  if (bestBarsBroken <= 0) return { bars: 0, crystals: 0 };
  const bars = Math.max(1, Math.floor(bestBarsBroken * WORLD_BOSS_SWEEP_RATIO));
  const tierFactor = 1 + Math.min(1.5, bars / 18);
  const crystals = Math.max(1, Math.round(spec.baseCrystalsPerRaid * tierFactor * WORLD_BOSS_SWEEP_RATIO));
  return { bars, crystals };
}

/** 五尊世界 BOSS 专属高辨识度水墨矢量徽章 */
export function WorldBossCrest({ bossId, size = 34 }: { bossId: WorldBossId; size?: number }) {
  switch (bossId) {
    case 'red_furnace_lord':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="wb-crest-svg">
          <path d="M10 12h20l4 10-4 11H10L6 22l4-10Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.2" />
          <path d="M8 14c-4 0-5 5-2 7m26-7c4 0 5 5 2 7" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M20 13l-3 7 4 3-2 7" fill="none" stroke="#ffe499" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'nether_bone_emperor':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="wb-crest-svg">
          <path d="M9 28L12 10l5 7 3-10 3 10 5-7 3 18H9Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="16" cy="23" r="2.2" fill="#5ce1b8" />
          <circle cx="24" cy="23" r="2.2" fill="#5ce1b8" />
          <path d="M15 32h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'vermilion_phoenix':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="wb-crest-svg">
          <path d="M20 11C14 5 5 9 6 19c4-2 9 1 14 6 5-5 10-8 14-6 1-10-8-14-14-8Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M20 24v11m-4-9l-3 8m11-8l3 8" stroke="#ffe07a" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'abyss_kun':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="wb-crest-svg">
          <ellipse cx="20" cy="20" rx="16" ry="5.5" transform="rotate(-18 20 20)" fill="none" stroke="#9ee6ff" strokeWidth="1.6" />
          <path d="M7 20c3-7 13-8 20-2l7-4-2 6 2 6-7-4c-7 6-17 5-20-2Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="14" cy="18.5" r="1.8" fill="#d8f6ff" />
        </svg>
      );
    case 'chaos_sovereign':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="wb-crest-svg">
          <circle cx="20" cy="20" r="14" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.2" />
          <path d="M20 6a14 14 0 0 1 0 28a7 7 0 0 1 0-14a7 7 0 0 0 0-14Z" fill="#f7c96e" fillOpacity="0.55" />
          <circle cx="20" cy="13" r="2" fill="#231234" />
          <circle cx="20" cy="27" r="2" fill="#f7c96e" />
        </svg>
      );
  }
}

const EMPTY_RECORD: WorldBossRecord = {
  bestBarsBroken: 0,
  claimedBarMilestones: [],
  everSlain: false,
  lifeSlain: false,
  totalRaids: 0,
};

export function WorldBossHall({
  worldBoss,
  bestTowerStage,
  selectedBossId,
  onSelectBoss,
  onStartRaid,
  onSweep,
  onStartTrueKill,
  onBuyShopItem,
  shopItems,
  ticketCapBonus = 0,
  nextTicketInSec,
  onClose,
  initialShopOpen = false,
  className = '',
}: WorldBossHallProps) {
  const defaultBossId = useMemo<WorldBossId>(() => {
    const unlocked = [...WORLD_BOSS_SPECS].reverse().find((b) => bestTowerStage >= b.raidUnlockStage);
    return unlocked?.id ?? WORLD_BOSS_SPECS[0].id;
  }, [bestTowerStage]);

  const [internalBossId, setInternalBossId] = useState<WorldBossId>(selectedBossId ?? defaultBossId);
  const [shopOpen, setShopOpen] = useState(initialShopOpen);

  useEffect(() => {
    if (selectedBossId) setInternalBossId(selectedBossId);
  }, [selectedBossId]);

  const activeBossId = selectedBossId ?? internalBossId;
  const activeSpec = WORLD_BOSS_SPECS.find((b) => b.id === activeBossId) ?? WORLD_BOSS_SPECS[0];
  const activeCopy = WORLD_BOSS_COPY[activeSpec.id];
  const activeRecord = worldBoss.records[activeSpec.id] ?? EMPTY_RECORD;

  const ticketCap = WORLD_BOSS_TICKET_CAP + Math.max(0, ticketCapBonus);
  const tickets = Math.max(0, worldBoss.tickets);
  const raidUnlocked = bestTowerStage >= activeSpec.raidUnlockStage;
  const killUnlocked = bestTowerStage >= activeSpec.killUnlockStage;
  const canRaid = raidUnlocked && tickets > 0;
  const canSweep = raidUnlocked && tickets > 0 && activeRecord.bestBarsBroken > 0;
  const sweepPreview = estimateSweepPreview(activeSpec, activeRecord.bestBarsBroken);

  const resolvedShopItems = useMemo<readonly WorldBossShopItemView[]>(() => {
    if (shopItems) return shopItems;
    return WORLD_BOSS_SHOP_CATALOG.map((item) => ({
      ...item,
      purchasedCount: worldBoss.shopPurchases?.[item.id] ?? 0,
    }));
  }, [shopItems, worldBoss.shopPurchases]);

  function handleSelectBoss(id: WorldBossId) {
    setInternalBossId(id);
    onSelectBoss?.(id);
  }

  return (
    <section
      className={`wb-hall ${className}`}
      aria-label="镇世碑 · 世界 BOSS 总殿"
      style={{ '--wb-primary': activeSpec.color, '--wb-accent': activeSpec.accent } as CSSProperties}
    >
      {/* 顶部深漆金匾 + 3日蓄积讨伐令槽 + 魂晶口袋 */}
      <header className="wb-hall-header" data-surface="lacquer">
        <div className="wb-hall-brand">
          <span className="wb-hall-eyebrow">镇世碑 · 纪元巨兽讨伐殿</span>
          <h2 className="wb-hall-title">世界 BOSS 割草攻坚</h2>
        </div>

        <div className="wb-hall-wallet">
          <div className="wb-ticket-gauge" aria-label={`讨伐令 ${tickets} 枚，上限 ${ticketCap} 枚`}>
            <div className="wb-ticket-head">
              <Ticket size={14} aria-hidden="true" />
              <strong>讨伐令</strong>
              <span className="num-tabular">{tickets}/{ticketCap}</span>
              <span className="wb-ticket-hint">最多蓄 3 日</span>
            </div>
            <div className="wb-ticket-slots" aria-hidden="true">
              {Array.from({ length: ticketCap }).map((_, idx) => (
                <span key={idx} className={`wb-ticket-pip ${idx < tickets ? 'is-filled' : ''}`} />
              ))}
            </div>
            {nextTicketInSec != null && nextTicketInSec > 0 && tickets < ticketCap && (
              <span className="wb-ticket-regen num-tabular">
                <Clock size={11} aria-hidden="true" />
                {formatDuration(nextTicketInSec)}后补 1 枚
              </span>
            )}
          </div>

          <div className="wb-crystal-chip" aria-label={`镇世魂晶 ${worldBoss.crystals}`}>
            <Sparkles size={15} aria-hidden="true" />
            <div>
              <small>镇世魂晶</small>
              <strong className="num-tabular">{worldBoss.crystals}</strong>
            </div>
          </div>

          <button
            type="button"
            className="wb-shop-trigger"
            data-wb-shop-open
            onClick={() => setShopOpen(true)}
          >
            <ShoppingBag size={15} aria-hidden="true" />
            <span>魂晶珍宝阁</span>
            <em className="wb-seal-counter num-tabular">信物 {worldBoss.lifeRebirthSeals}</em>
          </button>

          {onClose && (
            <button type="button" className="wb-close-btn" onClick={onClose} aria-label="归山">
              归山
            </button>
          )}
        </div>
      </header>

      {/* 五尊巨兽卷轴导轨 */}
      <nav className="wb-boss-rail" aria-label="五尊世界巨兽" data-local-scroll>
        {WORLD_BOSS_SPECS.map((boss) => {
          const rec = worldBoss.records[boss.id] ?? EMPTY_RECORD;
          const isUnlocked = bestTowerStage >= boss.raidUnlockStage;
          const isSelected = boss.id === activeSpec.id;
          return (
            <button
              key={boss.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-boss-tab={boss.id}
              className={`wb-boss-scroll-card ${isSelected ? 'is-active' : ''} ${isUnlocked ? '' : 'is-locked'}`}
              style={{ '--wb-card-color': boss.color, '--wb-card-accent': boss.accent } as CSSProperties}
              onClick={() => handleSelectBoss(boss.id)}
            >
              <span className="wb-boss-order">第 {boss.order} 尊</span>
              <span className="wb-boss-crest-wrap">
                <WorldBossCrest bossId={boss.id} size={30} />
              </span>
              <strong className="wb-boss-card-name">{boss.name}</strong>
              <span className="wb-boss-card-meta num-tabular">
                {rec.lifeSlain ? (
                  <em className="wb-pill-slain">本世已斩</em>
                ) : isUnlocked ? (
                  `最高 ${rec.bestBarsBroken}/${WORLD_BOSS_MAX_BARS} 管`
                ) : (
                  <em className="wb-pill-lock">
                    <Lock size={11} aria-hidden="true" />
                    过 {boss.raidUnlockStage} 关启
                  </em>
                )}
              </span>
            </button>
          );
        })}
      </nav>

      {/* 选中巨兽主卷轴区（暖宣纸高可读卡片） */}
      <article className="wb-stage-scroll" data-local-scroll>
        {/* 顶部水墨巨兽横幅 */}
        <div className="wb-stage-banner" data-surface="lacquer">
          <div className="wb-stage-identity">
            <span className="wb-stage-crest">
              <WorldBossCrest bossId={activeSpec.id} size={46} />
            </span>
            <div className="wb-stage-titles">
              <div className="wb-stage-kicker-row">
                <span className="wb-stage-kicker">{activeSpec.title}</span>
                <span className="wb-mechanic-chip">{activeSpec.mechanicName}</span>
                {activeRecord.lifeSlain && (
                  <span className="wb-slain-seal">
                    <Trophy size={12} aria-hidden="true" />
                    本世镇世印已亮
                  </span>
                )}
                {!activeRecord.lifeSlain && activeRecord.everSlain && (
                  <span className="wb-history-seal">历世曾斩</span>
                )}
              </div>
              <h3>{activeSpec.name}</h3>
              <p className="wb-entrance-quote">「{activeCopy.entranceBanner}」</p>
            </div>
          </div>

          <div className="wb-record-box">
            <span className="wb-record-label">历史最高碎管</span>
            <strong className="wb-record-value num-tabular">
              {activeRecord.bestBarsBroken}
              <small>/{WORLD_BOSS_MAX_BARS} 管</small>
            </strong>
            <span className="wb-record-sub num-tabular">累计讨伐 {activeRecord.totalRaids} 场</span>
          </div>
        </div>

        {/* 一眼看懂破局口诀 */}
        <div className="wb-mantra-strip">
          <span className="wb-mantra-icon" aria-hidden="true">
            <ShieldAlert size={18} />
          </span>
          <div className="wb-mantra-body">
            <strong>核心破局口诀</strong>
            <p>{activeCopy.counterMantra}</p>
            <small>{activeCopy.loreHook}</small>
          </div>
        </div>

        {/* 八阶碎管首破阶梯箱进度轨 */}
        <div className="wb-milestone-box">
          <div className="wb-milestone-head">
            <span>日常碎管首破阶梯箱（破纪录即领一次性镇世魂晶）</span>
            <strong className="num-tabular">
              已破 {activeRecord.claimedBarMilestones.length}/{WORLD_BOSS_BAR_MILESTONES.length} 阶
            </strong>
          </div>
          <div className="wb-milestone-track" role="list" aria-label="碎管里程碑">
            {WORLD_BOSS_BAR_MILESTONES.map((barTarget) => {
              const claimed = activeRecord.claimedBarMilestones.includes(barTarget);
              const reached = activeRecord.bestBarsBroken >= barTarget;
              return (
                <div
                  key={barTarget}
                  role="listitem"
                  className={`wb-milestone-node ${claimed ? 'is-claimed' : reached ? 'is-reached' : ''}`}
                >
                  <span className="wb-milestone-dot">
                    {claimed ? <CheckCircle2 size={13} aria-hidden="true" /> : barTarget}
                  </span>
                  <small className="num-tabular">{barTarget} 管</small>
                </div>
              );
            })}
          </div>
        </div>

        {/* 三态入口操作坞：75s 日常讨伐 / 90% 护肝扫荡 / 120s 真身斩杀 */}
        <div className="wb-action-dock">
          {/* 入口 A：日常 75s 割草讨伐 */}
          <div className="wb-mode-card">
            <div className="wb-mode-head">
              <span className="wb-mode-tag is-gold">日常冲榜 · {WORLD_BOSS_RAID_DURATION_SEC}秒</span>
              <span className="wb-mode-cost num-tabular">消耗 1 枚讨伐令</span>
            </div>
            <h4>多管血割草讨伐</h4>
            <p>
              手操或托管爽打满 {WORLD_BOSS_RAID_DURATION_SEC} 秒，基准产 <strong>{activeSpec.baseCrystalsPerRaid}+ 镇世魂晶</strong>；刷新最高碎管数立刻领首破箱并永久抬高扫荡基准！
            </p>
            <button
              type="button"
              className="wb-cta-btn is-gold"
              data-wb-action="raid"
              disabled={!canRaid}
              onClick={() => onStartRaid(activeSpec.id)}
            >
              <Swords size={16} aria-hidden="true" />
              {!raidUnlocked
                ? `通关 ${formatStageAnchor(activeSpec.raidUnlockStage)} 解锁`
                : tickets <= 0
                  ? '讨伐令不足（每 12h 补 1 枚）'
                  : '发起 75 秒割草讨伐'}
            </button>
          </div>

          {/* 入口 B：90% 护肝一键扫荡 */}
          <div className="wb-mode-card">
            <div className="wb-mode-head">
              <span className="wb-mode-tag is-jade">护肝扫荡 · 瞬结</span>
              <span className="wb-mode-cost num-tabular">消耗 1 枚讨伐令</span>
            </div>
            <h4>90% 历史基准一键扫荡</h4>
            <p>
              {activeRecord.bestBarsBroken > 0 ? (
                <>
                  按历史最高 {activeRecord.bestBarsBroken} 管的 90% 瞬结 <strong>{sweepPreview.bars} 管战果</strong>（约 <strong>+{sweepPreview.crystals} 魂晶</strong>），忙时 3 秒收菜不丢大头。
                </>
              ) : (
                '先亲手打通 1 场日常讨伐创下碎管纪录，之后即可随时消耗讨伐令一键 90% 护肝扫荡。'
              )}
            </p>
            <button
              type="button"
              className="wb-cta-btn is-jade"
              data-wb-action="sweep"
              disabled={!canSweep}
              onClick={() => onSweep(activeSpec.id)}
            >
              <FastForward size={16} aria-hidden="true" />
              {activeRecord.bestBarsBroken <= 0
                ? '首次手打后开启扫荡'
                : tickets <= 0
                  ? '讨伐令不足'
                  : `一键扫荡（约 ${sweepPreview.bars} 管）`}
            </button>
          </div>

          {/* 入口 C：120s 真身斩杀战 */}
          <div className={`wb-mode-card ${killUnlocked && !activeRecord.lifeSlain ? 'is-featured' : ''}`}>
            <div className="wb-mode-head">
              <span className="wb-mode-tag is-crimson">真身大考 · {WORLD_BOSS_KILL_DURATION_SEC}秒</span>
              <span className="wb-mode-cost">免费无限次</span>
            </div>
            <h4>斩杀巨兽真身</h4>
            <p>
              {activeRecord.lifeSlain
                ? '本世已将此尊真身彻底斩落，镇世碑留名且本世轮回「镇世印」已点亮！可随时重战切磋极限手速。'
                : `彻底打穿三阶段真身血条，首杀即赠 +${activeSpec.firstKillCrystals} 镇世魂晶，并点亮本世轮回天门「镇世印」！`}
            </p>
            <button
              type="button"
              className="wb-cta-btn is-crimson"
              data-wb-action="true_kill"
              disabled={!killUnlocked}
              onClick={() => onStartTrueKill(activeSpec.id)}
            >
              <Flame size={16} aria-hidden="true" />
              {!killUnlocked
                ? `通关 ${formatStageAnchor(activeSpec.killUnlockStage)} 开启`
                : activeRecord.lifeSlain
                  ? '重战真身切磋'
                  : '决战真身 · 点亮镇世印'}
            </button>
          </div>
        </div>
      </article>

      {/* 镇世魂晶商店抽屉（复用 InkDialog） */}
      {shopOpen && (
        <InkDialog
          title="镇世魂晶珍宝阁"
          eyebrow={`当前持有 ${worldBoss.crystals} 枚镇世魂晶 · 本世轮回信物 ${worldBoss.lifeRebirthSeals} 枚`}
          wide
          onClose={() => setShopOpen(false)}
        >
          <div className="ink-dialog-body wb-shop-body">
            <p className="wb-shop-lead">
              镇世魂晶是每日世界 BOSS 限量产出的核心硬通货，跨世永久保留。优先凑齐本世轮回信物推开天门，余晶可直换尊者星陨玉或为太古神器升星。
            </p>
            <ul className="wb-shop-list" data-local-scroll>
              {resolvedShopItems.map((item) => {
                const bought = item.purchasedCount ?? 0;
                const soldOut = item.maxPurchases != null && bought >= item.maxPurchases;
                const affordable = worldBoss.crystals >= item.costCrystals;
                const disabled = soldOut || !affordable;
                const shortfall = Math.max(0, item.costCrystals - worldBoss.crystals);
                return (
                  <li
                    key={item.id}
                    className={`wb-shop-item ${item.highlight ? 'is-highlight' : ''}`}
                    data-shop-item={item.id}
                  >
                    <div className="wb-shop-info">
                      <div className="wb-shop-title-row">
                        <strong>{item.name}</strong>
                        <span className="wb-shop-tag">{item.tag}</span>
                        <small className="wb-shop-limit num-tabular">
                          {item.maxPurchases != null ? `已购 ${bought}/${item.maxPurchases}` : item.limitLabel}
                        </small>
                      </div>
                      <p>{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      className="wb-shop-buy-btn"
                      data-shop-buy={item.id}
                      disabled={disabled}
                      onClick={() => onBuyShopItem(item.id)}
                    >
                      {soldOut
                        ? '本世已兑满'
                        : affordable
                          ? `兑换 · ${item.costCrystals} 魂晶`
                          : `缺 ${shortfall} 魂晶`}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </InkDialog>
      )}
    </section>
  );
}
