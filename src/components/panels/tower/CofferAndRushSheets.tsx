import { Clock, Flame, Gift, Shield, Sparkles } from 'lucide-react';
import { MOUNTAIN_ART_PATHS } from '../../../data/fiveDomainsContract';
import { toGrandStageRef } from '../../../data/grandTowerContract';
import { readCofferEvolutionView } from '../../../engine/cofferEvolutionEngine';
import { grandCultivationGoal } from '../../../engine/tribulationEngine';
import { incomeLead, stoneMinutes } from '../../../engine/progressionEconomy/forecast';
import { readFrontierRushView } from '../../../engine/frontierRushEngine';
import { totalLongevityChests } from '../../../engine/glossaryCounters';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { emitJuiceFly } from '../../gameUi/GameJuice';
import { InkSheet } from '../../modals/InkSheet';

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} 小时 ${m} 分`;
  if (m > 0) return `${m} 分钟`;
  return `${s} 秒`;
}

export function CofferEvolutionSheet({
  onClose,
  onOpenBoxes,
  onOpenChests,
}: {
  onClose: () => void;
  onOpenBoxes?: () => void;
  onOpenChests: () => void;
}) {
  const state = useGameStore();
  const coffer = readCofferEvolutionView(state);
  const pendingBoxes = state.heartDemonPool?.pendingBoxes.length ?? 0;
  const longevityChests = totalLongevityChests(state.longevityChests);
  const overnightDelta = Math.max(0, Math.round((coffer.nextStonesPerMin - coffer.stonesPerMin) * 480));
  const hasStarter = coffer.starterEssence > 0 || coffer.starterReforge > 0;

  const handleClaimStarter = () => {
    if (state.claimCofferStarter()) {
      emitJuiceFly({ kind: 'stones', count: 8 });
    }
  };

  return (
    <InkSheet
      id="combat:coffer"
      title={coffer.name ? `${coffer.name} · 第 ${coffer.tier} 阶` : '挂机聚宝盆'}
      eyebrow="聚宝盆阶梯进化 × 两小时保底钟"
      onClose={onClose}
    >
      <div className="fd-coffer-sheet">
        <div className="im-teaser-hero">
          <img src={MOUNTAIN_ART_PATHS.cofferVessel} alt={coffer.name ?? '聚宝盆'} />
          <div>
            <h4>{coffer.name ?? '聚宝盆'} · {formatNumber(coffer.stonesPerMin)} 灵石/分</h4>
            <p className="num-tabular">
              再推 1 关：挂机产速升至 <strong>{formatNumber(coffer.nextStonesPerMin)}/分</strong>
              {overnightDelta > 0 && `（下一次 8 小时闭关多收约 +${formatNumber(overnightDelta)} 灵石）`}
            </p>
          </div>
        </div>

        <div className="im-teaser-box">
          <div>
            <Clock size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
            <strong>下次保底到账：</strong>
            <span className="num-tabular">约 {formatCountdown(coffer.remainingSec)} 后（已累计 {coffer.serial} 轮）</span>
          </div>
          {coffer.guaranteed && (
            <div>
              <Gift size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
              <strong>每 2 小时必得：</strong>
              {coffer.guaranteed.token > 0
                ? `请星令 +${coffer.guaranteed.token}`
                : `折算灵石 +${formatNumber(coffer.guaranteed.stones)}`}
              {coffer.essenceRoll && (
                <> · 外加随机惊喜（50% 器魄 / 30% 请星令 / 20% 洗练石，未开材料自动折灵石）</>
              )}
            </div>
          )}
          {coffer.nextStage && coffer.nextName && (
            <div>
              <Sparkles size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
              <strong>下一阶进化：</strong>
              通关 {toGrandStageRef(coffer.nextStage).label} 进阶【{coffer.nextName}】，抽中器魄时多得 1 个
            </div>
          )}
        </div>

        {hasStarter && (
          <button
            type="button"
            className="ink-primary glow-gold-ready"
            data-v13="claim-coffer-starter"
            onClick={handleClaimStarter}
            style={{ width: '100%' }}
          >
            领取初开备料（
            {[
              coffer.starterEssence > 0 ? `器魄 +${coffer.starterEssence}` : '',
              coffer.starterReforge > 0 ? `洗练石 +${coffer.starterReforge}` : '',
            ].filter(Boolean).join(' · ')}
            ）
          </button>
        )}

        <div className="ui-bar">
          {pendingBoxes > 0 && onOpenBoxes && (
            <button
              type="button"
              className="ink-primary"
              onClick={() => {
                onClose();
                onOpenBoxes();
              }}
            >
              开启心魔秘匣 ({pendingBoxes})
            </button>
          )}
          {longevityChests > 0 && (
            <button
              type="button"
              className="ink-action"
              onClick={() => {
                onClose();
                onOpenChests();
              }}
            >
              开启岁华秘匣 ({longevityChests})
            </button>
          )}
          <button type="button" className="ink-action" onClick={onClose}>
            收起
          </button>
        </div>
      </div>
    </InkSheet>
  );
}

export function FrontierRushSheet({
  onClose,
  onJumpCultivation,
}: {
  onClose: () => void;
  onJumpCultivation: () => void;
}) {
  const state = useGameStore();
  const rush = readFrontierRushView(state);
  const canBreak = grandCultivationGoal(state).ready;
  const throughLabel = toGrandStageRef(rush.through).label;

  const missingReasons: string[] = [];
  if (!rush.crossing) missingReasons.push('下一关须恰好跨一大境，且仍在凡界');
  if (!rush.deployed) missingReasons.push('请先在【器阵 → 星宫护道】安排至少 1 位护道人上阵');
  if (rush.periodsLeft > 0) missingReasons.push(`蓄势冷却中：还需累计 ${rush.periodsLeft} 个 2 小时聚宝盆保底周期`);
  if (rush.remaining > 0) missingReasons.push(`当前越境蓄势仍在生效，余 ${rush.remaining} 关`);
  if (state.spiritStones < rush.reserve + rush.stones) {
    missingReasons.push(
      `灵石不足（需在保留破境安全垫 ${formatNumber(rush.reserve)} 灵石之外，另余 ${formatNumber(rush.stones)} 灵石）`,
    );
  }
  if (state.qi < rush.target + rush.qi) {
    missingReasons.push(`灵气需在满足当前小境目标外，另余 ${formatNumber(rush.qi)} 灵气`);
  }

  return (
    <InkSheet
      id="combat:frontier-rush"
      title="越境蓄势 · 暂消一重道压"
      eyebrow="用余粮暂消道压，仍需出战"
      onClose={onClose}
    >
      <div className="fd-rush-sheet">
        <div className="im-teaser-box">
          <div>
            <Flame size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
            <strong>生效范围：</strong>
            推进至 <strong>{throughLabel}</strong> 为止（最多 11 关），对跨一大境的新关<strong>完全抵消一重道压</strong>（输出与承伤回归 ×1，战败不耗次数）。
          </div>
          <div>
            <Shield size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
            <strong>所需余粮：</strong>
            <span className="num-tabular">
              {formatNumber(rush.stones)} 灵石 + {formatNumber(rush.qi)} 灵气
            </span>
            （绝不动用破境保留金 {formatNumber(rush.reserve)} 灵石）
          </div>
        </div>

        {rush.crossing && !rush.remaining && (
          <p className="num-tabular">
            灵石约合 {stoneMinutes(state, rush.stones)} 分钟挂机。若提前两小时打到 {toGrandStageRef(rush.lead).label}，
            预计多得 {formatNumber(incomeLead(state, rush.lead, 120))} 灵石。未过关无增收。
          </p>
        )}
        {canBreak && <p>现在可以先冲关，破境后再看是否还需蓄势。</p>}
        {missingReasons.length > 0 && !rush.ready && (
          <div className="im-teaser-box" role="status">
            <strong>尚未就绪：</strong>
            {missingReasons.map((reason) => (
              <div key={reason}>· {reason}</div>
            ))}
          </div>
        )}

        <div className="ui-bar">
          {canBreak && rush.ready && <button type="button" className="ink-primary"
            onClick={() => { onClose(); onJumpCultivation(); }}>先去破境</button>}
          {rush.ready ? (
            <button
              type="button"
              className={canBreak ? 'ink-action' : 'ink-primary glow-gold-ready'}
              data-v13="confirm-frontier-rush"
              onClick={() => {
                if (state.activateFrontierRush()) {
                  emitJuiceFly({ kind: 'qi', count: 10 });
                  onClose();
                }
              }}
            >
              确认蓄势 · 抵消一重道压
            </button>
          ) : (
            <button
              type="button"
              className="ink-primary"
              onClick={() => {
                onClose();
                onJumpCultivation();
              }}
            >
              前往修行破境
            </button>
          )}
          <button type="button" className="ink-action" onClick={onClose}>
            暂不开启
          </button>
        </div>
      </div>
    </InkSheet>
  );
}
