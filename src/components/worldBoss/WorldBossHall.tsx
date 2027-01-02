import { DutyButton } from '../shell/Delegation';
import { SceneUiContext } from '../layout/SceneUi';
import { SceneResources } from '../shell/ResourceBook';
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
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
  WORLD_BOSS_TICKET_CAP,
  type WorldBossId,
  type WorldBossRecord,
  type WorldBossSpec,
  type WorldBossState,
} from '../../data/playerLoopContract';
import { WORLD_BOSS_ART, worldBossPortraitAsset } from '../../data/worldBossArt';
import { WORLD_BOSS_COPY, WORLD_BOSS_SHOP_CATALOG, type WorldBossShopItemSpec } from '../../data/v11StoryCopy';
import { sweepPreview } from '../../engine/worldBossMetaEngine';
import { formatDuration } from '../../utils/format';
import { Action, SilkScroll } from '../system';
import '../../styles/scenes/worldBoss.css';
import './worldBoss.css';

export interface WorldBossShopItemView extends WorldBossShopItemSpec {
  purchasedCount?: number;
}

export interface WorldBossHallProps {
  worldBoss: WorldBossState;
  /** 当前最高已通关锁妖塔层数，用于判定日常讨伐与真身斩杀解锁 */
  bestTowerStage: number;
  raidRate?: number;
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

function formatStageAnchor(stage: number): string {
  if (stage <= 0) return '1-1';
  const domain = Math.floor((stage - 1) / 50) + 1;
  const sub = ((stage - 1) % 50) + 1;
  return `${domain}-${sub}（第 ${stage} 关）`;
}

export function estimateSweepPreview(spec: WorldBossSpec, bestBarsBroken: number, rate = 1): {
  bars: number;
  crystals: number;
} {
  return sweepPreview(spec.baseCrystalsPerRaid, bestBarsBroken, rate);
}

/** 五尊世界 BOSS 专属矢量回退徽章（供图集未就绪或独立测试使用） */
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

export function WorldBossPortrait({
  bossId,
  enraged = false,
  className = '',
}: {
  bossId: WorldBossId;
  enraged?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [bossId, enraged]);

  if (failed) {
    return (
      <span className={`wb-portrait-fallback ${className}`}>
        <WorldBossCrest bossId={bossId} size={42} />
      </span>
    );
  }
  return (
    <img
      src={worldBossPortraitAsset(bossId, enraged)}
      alt=""
      aria-hidden="true"
      className={`wb-portrait-img ${className}`}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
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
  raidRate = 1,
  nextTicketInSec,
  onClose,
  initialShopOpen = false,
  className = '',
}: WorldBossHallProps) {
  const scene = useContext(SceneUiContext);
  const hall = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!document.querySelector('dialog:modal')) hall.current?.focus({ preventScroll: true });
  }, []);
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
  const activeArt = WORLD_BOSS_ART[activeSpec.id];
  const activeRecord = worldBoss.records[activeSpec.id] ?? EMPTY_RECORD;

  const ticketCap = WORLD_BOSS_TICKET_CAP + Math.max(0, ticketCapBonus);
  const tickets = Math.max(0, worldBoss.tickets);
  const raidUnlocked = bestTowerStage >= activeSpec.raidUnlockStage;
  const killUnlocked = bestTowerStage >= activeSpec.killUnlockStage;
  const canRaid = raidUnlocked && tickets > 0;
  const canSweep = raidUnlocked && tickets > 0 && activeRecord.bestBarsBroken > 0;
  const sweepPreview = estimateSweepPreview(activeSpec, activeRecord.bestBarsBroken, raidRate);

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
    <dialog ref={hall} open data-ui="v16" data-scene="worldBoss" data-sheet="shell:world-boss" data-local-scroll
      onKeyDown={event => {
        if (event.key === 'Escape' && !document.querySelector('dialog:modal')) {
          event.preventDefault();
          (onClose ?? scene?.closeSheet)?.();
        }
      }}
      className={`wb-hall ${className}`}
      aria-label="镇世碑 · 世界首领"
      style={{ '--wb-primary': activeSpec.color, '--wb-accent': activeSpec.accent } as CSSProperties}
    >
      {/* 极简顶部战令栏（单行紧凑：讨伐令槽 + 魂晶 + 珍宝阁） */}
      <header className="wb-hall-bar" data-surface="lacquer">
        <div className="wb-ticket-gauge" data-guide="read-first-raid" aria-label={`讨伐令 ${tickets} 枚，上限 ${ticketCap} 枚`}>
          <div className="wb-ticket-head">
            <Ticket size={13} aria-hidden="true" />
            <strong>讨伐令</strong>
            <span className="num-tabular">{tickets}/{ticketCap}</span>
            <span className="wb-ticket-hint">最多蓄 3 日</span>
          </div>
          <div className="wb-ticket-bottom">
            <div className="wb-ticket-slots" aria-hidden="true">
              {Array.from({ length: ticketCap }).map((_, idx) => (
                <span key={idx} className={`wb-ticket-pip ${idx < tickets ? 'is-filled' : ''}`} />
              ))}
            </div>
            {nextTicketInSec != null && nextTicketInSec > 0 && tickets < ticketCap && (
              <span className="wb-ticket-regen num-tabular">
                <Clock size={10} aria-hidden="true" />
                {formatDuration(nextTicketInSec)}后+1
              </span>
            )}
          </div>
        </div>

        <div className="wb-bar-right">
          <div className="wb-crystal-chip" aria-label={`镇世魂晶 ${worldBoss.crystals}`}>
            <Sparkles size={14} aria-hidden="true" />
            <strong className="num-tabular">{worldBoss.crystals}</strong>
            <small>魂晶</small>
          </div>

          <button
            type="button"
            className="wb-shop-trigger"
            data-wb-shop-open
            onClick={() => setShopOpen(true)}
          >
            <ShoppingBag size={14} aria-hidden="true" />
            <span>珍宝阁</span>
            <em className="wb-seal-counter num-tabular">信物 {worldBoss.lifeRebirthSeals}</em>
          </button>

          {onClose && (
            <button type="button" className="wb-close-btn" onClick={onClose} aria-label="归山">
              归山
            </button>
          )}
        </div>
      </header>

      {/* 五尊巨兽紧致横向印章轨 */}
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
              className={`wb-boss-pill ${isSelected ? 'is-active' : ''} ${isUnlocked ? '' : 'is-locked'}`}
              style={{ '--wb-card-color': boss.color, '--wb-card-accent': boss.accent } as CSSProperties}
              onClick={() => handleSelectBoss(boss.id)}
            >
              <span className="wb-boss-mini-portrait">
                <WorldBossPortrait bossId={boss.id} />
              </span>
              <span className="wb-boss-pill-meta">
                <strong className="wb-boss-card-name">{boss.name}</strong>
                <span className="wb-boss-card-meta num-tabular">
                  {rec.lifeSlain ? (
                    <em className="wb-pill-slain">本世已斩</em>
                  ) : isUnlocked ? (
                    `${rec.bestBarsBroken}/${WORLD_BOSS_MAX_BARS} 管`
                  ) : (
                    <em className="wb-pill-lock">
                      <Lock size={10} aria-hidden="true" />
                      {boss.raidUnlockStage} 关启
                    </em>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* 沉浸式暗黑水墨巨兽祭坛主舞台（真立绘 + 战绩石碑 + 一句破局口诀 + 阶梯奖励轨） */}
      <article className="wb-altar-stage" data-surface="lacquer" style={{ backgroundImage: activeArt.arenaBackdrop }}>
        <div className="wb-altar-hero">
          <div className="wb-altar-portrait-box">
            <span className="wb-altar-halo" aria-hidden="true" />
            <WorldBossPortrait bossId={activeSpec.id} enraged={activeRecord.lifeSlain} className="is-stage" />
            <span className="wb-altar-order-tag">第 {activeSpec.order} 尊</span>
          </div>

          <div className="wb-altar-info">
            <div className="wb-stage-kicker-row">
              <span className="wb-stage-kicker">{activeSpec.title}</span>
              <span className="wb-mechanic-chip">{activeSpec.mechanicName}</span>
              {activeRecord.lifeSlain && (
                <span className="wb-slain-seal">
                  <Trophy size={11} aria-hidden="true" />
                  镇世印已亮
                </span>
              )}
              {!activeRecord.lifeSlain && activeRecord.everSlain && (
                <span className="wb-history-seal">历世曾斩</span>
              )}
            </div>

            <h2 className="wb-altar-name">{activeSpec.name}</h2>
            <p className="wb-entrance-quote">「{activeCopy.entranceBanner}」</p>

            <div className="wb-altar-stats num-tabular">
              <div className="wb-stat-chip">
                <span>最高碎管</span>
                <strong>{activeRecord.bestBarsBroken}<small>/{WORLD_BOSS_MAX_BARS}</small></strong>
              </div>
              <div className="wb-stat-chip">
                <span>基准魂晶</span>
                <strong>+{activeSpec.baseCrystalsPerRaid}/场</strong>
              </div>
              <div className="wb-stat-chip">
                <span>累计讨伐</span>
                <strong>{activeRecord.totalRaids} 场</strong>
              </div>
            </div>
          </div>
        </div>

        {/* 一眼看懂核心破局口诀 */}
        <div className="wd-wb-mantra" role="note">
          <ShieldAlert size={16} aria-hidden="true" className="wd-wb-mantra-icon" />
          <p className="wd-wb-mantra-text">
            <strong>破局口诀：</strong>
            <span>{activeCopy.counterMantra}</span>
          </p>
        </div>

        {/* 单行八阶碎管首破奖励轨 */}
        <div className="wb-milestone-strip">
          <div className="wb-milestone-head">
            <span>首破碎管魂晶箱</span>
            <strong className="num-tabular">
              已破 {activeRecord.claimedBarMilestones.length}/{WORLD_BOSS_BAR_MILESTONES.length} 阶
            </strong>
          </div>
          <div className="wb-milestone-row" role="list" aria-label="碎管里程碑">
            {WORLD_BOSS_BAR_MILESTONES.map((barTarget) => {
              const claimed = activeRecord.claimedBarMilestones.includes(barTarget);
              const reached = activeRecord.bestBarsBroken >= barTarget;
              return (
                <div
                  key={barTarget}
                  role="listitem"
                  className={`wb-ms-chip num-tabular ${claimed ? 'is-claimed' : reached ? 'is-reached' : ''}`}
                >
                  {claimed ? <CheckCircle2 size={11} aria-hidden="true" /> : null}
                  <span>{barTarget}管</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 游戏化锻造操作坞（2 + 1 紧致战钮，一屏不滚即可直接开战！） */}
        <footer className="wb-forge-dock">
          <div className="wb-forge-primary-row">
            <button
              type="button"
              className={`wb-cta-btn is-gold ${canRaid ? 'glow-gold-ready' : ''}`}
              data-wb-action="raid"
              disabled={!canRaid}
              onClick={() => onStartRaid(activeSpec.id)}
            >
              <Swords size={17} aria-hidden="true" />
              <span className="wb-cta-copy">
                <strong>
                  {!raidUnlocked
                    ? `过 ${formatStageAnchor(activeSpec.raidUnlockStage)} 解锁`
                    : tickets <= 0
                      ? '讨伐令不足'
                      : `发起 ${WORLD_BOSS_RAID_DURATION_SEC} 秒讨伐`}
                </strong>
                <small className="num-tabular">消耗 1 令 · 破条得魂晶</small>
              </span>
            </button>

            <button
              type="button"
              className="wb-cta-btn is-jade"
              data-wb-action="sweep"
              disabled={!canSweep}
              onClick={() => onSweep(activeSpec.id)}
            >
              <FastForward size={16} aria-hidden="true" />
              <span className="wb-cta-copy">
                <strong>
                  {activeRecord.bestBarsBroken <= 0
                    ? '首打后开启扫荡'
                    : tickets <= 0
                      ? '讨伐令不足'
                      : `扫荡约 ${sweepPreview.bars} 管`}
                </strong>
                <small className="num-tabular">
                  {activeRecord.bestBarsBroken > 0
                    ? `一令 · 旧绩 90% · +${sweepPreview.crystals} 魂晶`
                    : '有碎管纪录后可扫荡'}
                </small>
              </span>
            </button>
          </div>

          <DutyButton key={activeSpec.id} duty={{ kind: 'boss', bossId: activeSpec.id }} className="wb-cta-btn is-jade" />
          <button
            type="button"
            className="wb-cta-btn is-crimson wb-true-kill-btn"
            data-wb-action="true_kill"
            disabled={!killUnlocked}
            onClick={() => onStartTrueKill(activeSpec.id)}
          >
            <Flame size={16} aria-hidden="true" />
            <span className="wb-cta-copy is-inline">
              <strong>
                {!killUnlocked
                  ? `真身斩杀 · 通关 ${formatStageAnchor(activeSpec.killUnlockStage)} 开启`
                  : activeRecord.lifeSlain
                    ? '重战真身切磋（本世镇世印已亮）'
                    : '决战真身 · 点亮镇世印'}
              </strong>
              <small>
                {WORLD_BOSS_KILL_DURATION_SEC} 秒 · 免费可重试
                {!activeRecord.lifeSlain ? ` · 首杀 +${activeSpec.firstKillCrystals} 魂晶` : ''}
              </small>
            </span>
          </button>
        </footer>
      </article>

      {/* 镇世魂晶商店抽屉 */}
      {shopOpen && (
        <SilkScroll
          title="镇世魂晶珍宝阁"
          eyebrow={`当前持有 ${worldBoss.crystals} 枚镇世魂晶 · 本世轮回信物 ${worldBoss.lifeRebirthSeals} 枚`}
          wide
          onClose={() => setShopOpen(false)}
        >
          <div data-ui="v16" data-scene="worldBoss" className="wb-shop-body">
            <p className="wd-t2">
              魂晶和碎片跨世保留，轮回信物只算本世。等待按当前最高收益连续扫荡估算，真身首杀另计。
            </p>
            <SceneResources section="boss" label="查魂晶与讨伐令来源" />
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
                        <small className="wb-shop-limit wd-num">
                          {item.maxPurchases != null ? `已购 ${bought}/${item.maxPurchases}` : item.limitLabel}
                        </small>
                      </div>
                      <p className="wd-t2">{item.desc}</p>
                    </div>
                    <Action
                      tone={item.highlight && affordable ? 'rite' : 'battle'}
                      size="compact"
                      verb={soldOut ? '本世已兑满' : affordable ? `兑换 · ${item.costCrystals} 魂晶` : `缺 ${shortfall} 魂晶`}
                      state={disabled ? 'disabled' : 'idle'}
                      dataAttrs={{ 'data-shop-buy': item.id }}
                      onIntent={() => onBuyShopItem(item.id)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        </SilkScroll>
      )}
    </dialog>
  );
}
