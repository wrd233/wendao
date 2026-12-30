import { RealmBadge } from '../visuals/Badges';
import { PowerBadge, RedDotBadge } from '../gameUi';
import { AnimatedNumber } from '../gameUi/AnimatedNumber';
import {
  CofferChestIcon,
  CompassSealIcon,
  CuratedStarIcon,
  DispatchSlipIcon,
  QiOrbIcon,
  SpiritStoneIcon,
  TimeDewIcon,
} from '../visuals/GameIcons';
import { SoundSeal } from '../../audio/SoundSeal';
import soundSealStyles from '../../audio/SoundSeal.css?inline';
import { immortalRankName, isGreaterPass, realmStageDisplay } from '../../data/heartDemon';
import { getRealmByIndex, IMMORTAL_REALM_INDEX } from '../../data/realms';
import { battlePower } from '../../engine/arenaRules';
import { hasLivesMail } from '../../engine/chronicle/livesClock';
import { shouldLightTiandao } from '../../engine/chronicle/tiandaoRead';
import { nextSecondQi } from '../../engine/progressionEngine';
import { questBadges } from '../../engine/uxSignals';
import type { GameState } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import type { SceneSheet } from '../layout/sceneRouting';

interface DomainTopHudProps {
  state: GameState;
  stats: DerivedStats;
  pendingChests: number;
  pendingPicks: number;
  canWarp: boolean;
  onOpenSheet: (sheet: SceneSheet) => void;
  onUseDew: () => void;
  onToggleSound: () => void;
}

export function DomainTopHud({
  state,
  stats,
  pendingChests,
  pendingPicks,
  canWarp,
  onOpenSheet,
  onUseDew,
  onToggleSound,
}: DomainTopHudProps) {
  const realm = getRealmByIndex(state.realmIndex);
  const realmDisplay = isGreaterPass(state.realmIndex)
    ? realmStageDisplay(realm.name, state.realmSubStage)
    : { name: state.realmIndex === IMMORTAL_REALM_INDEX ? immortalRankName(state.immortalRank) : realm.name };
  const power = battlePower(stats);
  const showStones = state.spiritStones > 0 || state.bestTowerWave > 0 || state.realmIndex >= 1;
  const showDew = state.timeDew >= 1 || state.timeWarpRemainingSec > 0;
  const hasMail = hasLivesMail(state) || shouldLightTiandao(state);
  const questCount = questBadges(state).total;
  const qiRate = nextSecondQi(state, stats.qiPerSec);

  return (
    <header className="fd-top-hud" data-surface="lacquer" aria-label="修士状态与核心资源">
      <style href="ink-sound-seal" precedence="scene">{soundSealStyles}</style>
      <div className="fd-hud-left">
        <div className="fd-hud-identity">
          <button
            type="button"
            className="fd-realm-btn"
            onClick={() => onOpenSheet('shell:daobody')}
            aria-label={`打开道体与行囊，当前 ${realmDisplay.name}`}
          >
            <RealmBadge index={state.realmIndex} />
            <span>{realmDisplay.name}</span>
            {realmDisplay.badge && <small className="fd-life-pill">{realmDisplay.badge}</small>}
            {state.reincarnationCount > 0 && (
              <span className="fd-life-pill num-tabular">第{state.reincarnationCount + 1}世</span>
            )}
          </button>
          <PowerBadge power={power} compact onClick={() => onOpenSheet('shell:daobody')} />
        </div>

        <div className="fd-hud-resources num-tabular" aria-label="核心资源">
          <span className="fd-res-chip" data-hud-target="qi" title="灵气：用于冲穴与破境">
            <QiOrbIcon size={14} />
            <strong><AnimatedNumber value={state.qi} /></strong>
            {qiRate > 0 && <small>+{formatNumber(qiRate)}/秒</small>}
          </span>
          {showStones && (
            <button
              type="button"
              className="fd-res-chip"
              data-hud-target="stones"
              onClick={() => onOpenSheet('shell:daobody')}
              aria-label="灵石 · 查看行囊与去处"
            >
              <SpiritStoneIcon size={14} />
              <strong><AnimatedNumber value={state.spiritStones} /></strong>
            </button>
          )}
          {showDew && (
            <button
              type="button"
              className={`fd-res-chip is-dew ${canWarp ? 'is-ready' : ''}`}
              disabled={!canWarp}
              onClick={onUseDew}
              title={`岁月凝露：每滴加速 15 分钟（余 ${Math.floor(state.timeDew)} 滴）`}
              aria-label={`岁月凝露 ${Math.floor(state.timeDew)} 滴`}
            >
              <TimeDewIcon size={13} />
              <strong>
                {state.timeWarpRemainingSec > 0
                  ? `${Math.ceil(state.timeWarpRemainingSec)}秒`
                  : Math.floor(state.timeDew)}
              </strong>
            </button>
          )}
        </div>
      </div>

      <div className="fd-hud-right">
        {pendingPicks > 0 ? (
          <button
            type="button"
            className="fd-hud-seal is-gold"
            onClick={() => onOpenSheet('shell:curated')}
            aria-label={`自选珍宝，待选 ${pendingPicks} 个`}
            title="自选珍宝"
          >
            <CuratedStarIcon size={18} />
            <RedDotBadge count={pendingPicks} />
          </button>
        ) : pendingChests > 0 ? (
          <button
            type="button"
            className="fd-hud-seal is-gold"
            onClick={() => onOpenSheet('shell:chests')}
            aria-label={`岁华秘匣，待启 ${pendingChests} 个`}
            title="开启秘匣"
          >
            <CofferChestIcon size={18} />
            <RedDotBadge count={pendingChests} />
          </button>
        ) : null}

        <button
          type="button"
          className="fd-hud-seal"
          onClick={() => onOpenSheet(hasMail ? 'shell:letters' : 'shell:story')}
          aria-label={hasMail ? '来信与主线任务（有新来信）' : '主线卷轴与来信'}
          title={hasMail ? '查看来信' : '主线与任务'}
        >
          <DispatchSlipIcon size={18} />
          <RedDotBadge show={hasMail || questCount > 0} count={questCount > 1 ? questCount : undefined} />
        </button>

        <SoundSeal at="hub" enabled={state.soundEnabled} toggle={onToggleSound} />

        <button
          type="button"
          className="fd-hud-seal"
          onClick={() => onOpenSheet('shell:save')}
          aria-label="存档与设置"
          title="存档与设置"
        >
          <CompassSealIcon size={18} />
        </button>
      </div>
    </header>
  );
}
