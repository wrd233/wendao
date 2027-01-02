import {
  Award,
  Flame,
  Gamepad2,
  Home,
  RotateCcw,
  Skull,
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
import { Action, LootTray, OneLine, RiteStamp, SilkScroll, type LootTrayEntry } from '../system';
import '../../styles/scenes/worldBoss.css';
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
  /** 是否为一键扫荡结果 */
  isSweep?: boolean;
  /** 剩余讨伐令（控制「再来一战」是否可用；真身战免费不消耗） */
  remainingTickets?: number;
  onRetry: () => void;
  onReturnHome: () => void;
  /** 默认以 P06 SilkScroll 模态卷轴展示；演播台内可设 false 内联渲染 */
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
    ? `按历史纪录 90% 瞬结 ${outcome.barsBroken} 管战果，镇世魂晶已收好。`
    : isRaid
      ? copy.raidVictoryLine
      : outcome.victory
        ? copy.trueKillVictoryLine
        : copy.trueKillFailLine;

  const canRetry = !isRaid || remainingTickets > 0;

  const lootEntries: LootTrayEntry[] = [
    {
      id: 'crystals',
      label: '镇世魂晶',
      amount: `+${crystalsEarned}`,
      bucket: 'settled',
    },
    ...(milestonesUnlocked.length > 0
      ? [{
          id: 'milestones',
          label: '新破阶梯箱',
          amount: milestonesUnlocked.map((m) => `${m}管`).join(' · '),
          bucket: 'settled' as const,
        }]
      : []),
    ...extraLoot.map((item) => ({
      id: item.id,
      label: item.label,
      amount: item.amountText,
      bucket: 'settled' as const,
    })),
  ];

  const content = (
    <div data-ui="v16" data-scene="worldBoss" className="wb-report-scroll">
      <RiteStamp
        outcome={outcome.victory || isRaid ? 'win' : 'loss'}
        sealText={stampText}
        title={spec.name}
        evidence={
          <>
            <span>{isSweep ? '一键护肝扫荡结算' : isRaid ? '日常 75 秒割草讨伐结算' : '真身斩杀战结算'}</span>
            <span> · {summaryLine}</span>
          </>
        }
        gains={
          <LootTray
            receiptKey={`wb-${outcome.bossId}-${outcome.barsBroken}-${crystalsEarned}-${isSweep ? 's' : 'r'}`}
            title="本战落袋战利品"
            settled={lootEntries}
          />
        }
        next={
          <>
            <Action
              tone="secondary"
              size="compact"
              icon={<Home size={16} aria-hidden="true" />}
              verb="归山整备"
              dataAttrs={{ 'data-wb-report-home': '' }}
              onIntent={onReturnHome}
            />
            <Action
              tone="rite"
              size="compact"
              icon={<RotateCcw size={16} aria-hidden="true" />}
              verb={
                isRaid
                  ? remainingTickets > 0
                    ? `再来一战（余 ${remainingTickets} 令）`
                    : '今日讨伐令已用尽'
                  : '再战真身（免费）'
              }
              state={canRetry ? 'idle' : 'disabled'}
              dataAttrs={{ 'data-wb-report-retry': '' }}
              onIntent={onRetry}
            />
          </>
        }
      >
        {isRaid && (
          <div className="wb-report-compare wd-num">
            <div>
              <span className="wd-t1">{isSweep ? '扫荡折算碎管' : '本场打碎血管'}</span>
              <strong className="wd-t4" style={{ display: 'block' }}>{outcome.barsBroken} 管</strong>
            </div>
            <div>
              <span className="wd-t1">原历史纪录</span>
              <strong className="wd-t4" style={{ display: 'block' }}>{previousBestBars} 管</strong>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <OneLine
                kind={isNewRecord ? 'progress' : 'info'}
                value={
                  isNewRecord ? (
                    <><TrendingUp size={14} aria-hidden="true" /> 刷新新高 +{barGain} 管 · 扫荡保底升至 {newSweepFloor} 管</>
                  ) : (
                    `当前扫荡基准：${newSweepFloor} 管`
                  )
                }
              />
            </div>
          </div>
        )}

        {!isRaid && firstKillSealLit && (
          <OneLine
            kind="progress"
            value={<><Award size={14} aria-hidden="true" /> 本世轮回「镇世印」正式点亮，日常讨伐魂晶基础产率永久抬升。</>}
          />
        )}

        {!isSweep && (
          <dl className="wb-report-stats wd-num">
            <div>
              <dt><Swords size={13} aria-hidden="true" /> 累计伤害</dt>
              <dd>{formatNumber(outcome.totalDamage)}</dd>
            </div>
            <div>
              <dt><Skull size={13} aria-hidden="true" /> 割草斩怪</dt>
              <dd>{outcome.hordeKills} 只</dd>
            </div>
            <div>
              <dt><Flame size={13} aria-hidden="true" /> 机制破局</dt>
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
              <dt><Gamepad2 size={13} aria-hidden="true" /> 操作与耗时</dt>
              <dd>{outcome.usedManual ? '手操' : '全托管'} · {formatDuration(outcome.durationSec)}</dd>
            </div>
          </dl>
        )}
      </RiteStamp>
    </div>
  );

  if (!asDialog) return content;

  return (
    <SilkScroll title={`${spec.name} · 战果卷轴`} eyebrow="镇世碑战报" wide onClose={onReturnHome}>
      {content}
    </SilkScroll>
  );
}
