import {
  Award,
  Flame,
  Gamepad2,
  Home,
  RotateCcw,
  Skull,
  Sparkles,
  Swords,
  TrendingUp,
} from 'lucide-react';
import {
  WORLD_BOSS_MAP,
  WORLD_BOSS_SWEEP_RATIO,
  type WorldBossBattleOutcome,
} from '../../data/playerLoopContract';
import { WORLD_BOSS_COPY } from '../../data/v11StoryCopy';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkDialog } from '../modals/InkDialog';
import { WorldBossCrest } from './WorldBossHall';
import './worldBoss.css';

export interface WorldBossLootEntry {
  id: string;
  label: string;
  amountText: string;
  highlight?: boolean;
}

export interface WorldBossReportProps {
  outcome: WorldBossBattleOutcome;
  /** 本战前的历史最高碎管数（用于对比展示昨日/原纪录增长） */
  previousBestBars: number;
  /** 本战结算获得的镇世魂晶总数 */
  crystalsEarned: number;
  /** 本战新打破的一次性碎管首破阶梯列表（如 [8, 12]） */
  milestonesUnlocked?: readonly number[];
  /** 是否为首杀真身（或本世首次斩杀点亮镇世印） */
  firstKillSealLit?: boolean;
  /** 额外战利品（仙蛊精粹、器魄、星陨玉等） */
  extraLoot?: readonly WorldBossLootEntry[];
  /** 是否为一键扫荡回执 */
  isSweep?: boolean;
  /** 剩余讨伐令（控制「再来一战」是否可用；真身战免费不消耗） */
  remainingTickets?: number;
  onRetry: () => void;
  onReturnHome: () => void;
  /** 默认以 InkDialog 模态卷轴展示；演播台内可设 false 内联渲染 */
  asDialog?: boolean;
}

export function WorldBossReport({
  outcome,
  previousBestBars,
  crystalsEarned,
  milestonesUnlocked = [],
  firstKillSealLit = false,
  extraLoot = [],
  isSweep = false,
  remainingTickets = 0,
  onRetry,
  onReturnHome,
  asDialog = true,
}: WorldBossReportProps) {
  const spec = WORLD_BOSS_MAP[outcome.bossId];
  const copy = WORLD_BOSS_COPY[outcome.bossId];
  const isRaid = outcome.mode === 'daily_raid';
  const barGain = Math.max(0, outcome.barsBroken - previousBestBars);
  const isNewRecord = isRaid && !isSweep && barGain > 0;
  const newSweepFloor = Math.max(1, Math.floor(Math.max(previousBestBars, outcome.barsBroken) * WORLD_BOSS_SWEEP_RATIO));

  const stampText = isSweep
    ? '扫荡落袋'
    : isRaid
      ? isNewRecord
        ? '破新纪录'
        : '讨伐凯旋'
      : outcome.victory
        ? '斩身镇世'
        : '真身未破';

  const summaryLine = isSweep
    ? `按历史纪录 90% 瞬结 ${outcome.barsBroken} 管战果，镇世魂晶已入囊。`
    : isRaid
      ? copy.raidVictoryLine
      : outcome.victory
        ? copy.trueKillVictoryLine
        : copy.trueKillFailLine;

  const canRetry = !isRaid || remainingTickets > 0;

  const content = (
    <div className="wb-report-scroll">
      {/* 顶栏朱砂印章 + 巨兽头像 */}
      <div className={`wb-report-hero ${outcome.victory || isRaid ? 'is-win' : 'is-defeat'}`} data-surface="lacquer">
        <span className="wb-report-crest">
          <WorldBossCrest bossId={outcome.bossId} size={44} />
        </span>
        <div className="wb-report-head-text">
          <span className="wb-report-eyebrow">
            {isSweep ? '一键护肝扫荡结算' : isRaid ? '日常 75 秒割草讨伐结算' : '真身斩杀战结算'}
          </span>
          <h3>{spec.name}</h3>
          <p>{summaryLine}</p>
        </div>
        <span className={`wb-report-stamp ${outcome.victory || isRaid ? 'is-crimson' : 'is-muted'}`}>
          {stampText}
        </span>
      </div>

      {/* 核心战绩对比区：碎管数对比原纪录 */}
      {isRaid && (
        <div className="wb-report-record-compare">
          <div className="wb-compare-col">
            <small>{isSweep ? '扫荡折算碎管' : '本场打碎血管'}</small>
            <strong className="wb-compare-big num-tabular">{outcome.barsBroken} 管</strong>
          </div>
          <div className="wb-compare-divider" aria-hidden="true" />
          <div className="wb-compare-col">
            <small>原历史纪录</small>
            <strong className="num-tabular">{previousBestBars} 管</strong>
          </div>
          <div className="wb-compare-delta">
            {isNewRecord ? (
              <span className="wb-delta-pill is-up num-tabular">
                <TrendingUp size={14} aria-hidden="true" />
                刷新新高 +{barGain} 管 · 扫荡保底升至 {newSweepFloor} 管
              </span>
            ) : (
              <span className="wb-delta-pill num-tabular">
                当前扫荡基准：{newSweepFloor} 管
              </span>
            )}
          </div>
        </div>
      )}

      {!isRaid && firstKillSealLit && (
        <div className="wb-firstkill-banner">
          <Award size={18} aria-hidden="true" />
          <div>
            <strong>本世轮回「镇世印」正式点亮！</strong>
            <span>已刻入《镇世碑》，日常讨伐魂晶基础产率永久抬升。</span>
          </div>
        </div>
      )}

      {/* 战利品明细托盘 */}
      <div className="wb-report-loot">
        <h4>本战落袋战利品</h4>
        <div className="wb-loot-grid">
          <div className="wb-loot-tile is-primary">
            <Sparkles size={16} aria-hidden="true" />
            <span>镇世魂晶</span>
            <strong className="num-tabular">+{crystalsEarned}</strong>
          </div>

          {milestonesUnlocked.length > 0 && (
            <div className="wb-loot-tile is-gold">
              <Award size={16} aria-hidden="true" />
              <span>新破阶梯箱</span>
              <strong className="num-tabular">{milestonesUnlocked.map((m) => `${m}管`).join(' · ')}</strong>
            </div>
          )}

          {extraLoot.map((item) => (
            <div key={item.id} className={`wb-loot-tile ${item.highlight ? 'is-gold' : ''}`}>
              <span>{item.label}</span>
              <strong className="num-tabular">{item.amountText}</strong>
            </div>
          ))}
        </div>
      </div>

      {/* 割草实战亮点统计 */}
      {!isSweep && (
        <dl className="wb-report-stats num-tabular">
          <div>
            <dt><Swords size={13} aria-hidden="true" />累计伤害</dt>
            <dd>{formatNumber(outcome.totalDamage)}</dd>
          </div>
          <div>
            <dt><Skull size={13} aria-hidden="true" />割草斩怪</dt>
            <dd>{outcome.hordeKills} 只</dd>
          </div>
          <div>
            <dt><Flame size={13} aria-hidden="true" />机制破局</dt>
            <dd>
              {outcome.shieldBreaks > 0
                ? `炸盾 ${outcome.shieldBreaks} 次`
                : outcome.pillarsBroken > 0
                  ? `拆柱 ${outcome.pillarsBroken} 座`
                  : outcome.starCoreBlasts > 0
                    ? `星核反炸 ${outcome.starCoreBlasts} 次`
                    : '全程满压'}
            </dd>
          </div>
          <div>
            <dt><Gamepad2 size={13} aria-hidden="true" />操作与耗时</dt>
            <dd>{outcome.usedManual ? '手操' : '全托管'} · {formatDuration(outcome.durationSec)}</dd>
          </div>
        </dl>
      )}

      {/* 底部双键：再来一战 / 归山 */}
      <footer className="wb-report-actions">
        <button type="button" className="wb-cta-btn is-jade" data-wb-report-home onClick={onReturnHome}>
          <Home size={16} aria-hidden="true" />
          归山整备
        </button>
        <button
          type="button"
          className="wb-cta-btn is-gold"
          data-wb-report-retry
          disabled={!canRetry}
          onClick={onRetry}
        >
          <RotateCcw size={16} aria-hidden="true" />
          {isRaid
            ? remainingTickets > 0
              ? `再来一战（余 ${remainingTickets} 令）`
              : '今日讨伐令已用尽'
            : '再战真身（免费）'}
        </button>
      </footer>
    </div>
  );

  if (!asDialog) return content;

  return (
    <InkDialog title={`${spec.name} · 战果卷轴`} eyebrow="镇世碑战报" wide onClose={onReturnHome}>
      <div className="ink-dialog-body">{content}</div>
    </InkDialog>
  );
}
