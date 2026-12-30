import { lazy, Suspense, useMemo, useState } from 'react';
import { Compass, Lock, Map as MapIcon, Swords } from 'lucide-react';
import { MOUNTAIN_ART_PATHS, type DisclosureNodeId } from '../../data/fiveDomainsContract';
import { UNIFIED_ART } from '../../data/unifiedArtManifest';
import { evaluateDisclosureNode } from '../../engine/disclosureEngine';
import { computeUxSignals } from '../../engine/uxSignals';
import { readDailyRoutineSummary } from '../../engine/worldBossMetaEngine';
import type { GameState, SystemId } from '../../types/game';
import { RedDotBadge } from '../gameUi';
import type { SceneSheet } from '../layout/sceneRouting';

const SwordPractice = lazy(() => import('../swordDeck/SwordDeck'));

interface WorldDomainHubProps {
  state: GameState;
  onEnterScene: (system: SystemId) => void;
  onOpenWorldScroll: () => void;
  onOpenSheet: (sheet: SceneSheet) => void;
}

interface ChallengeCardDef {
  id: string;
  disclosureId: DisclosureNodeId;
  title: string;
  subtitle: string;
  art: string;
  action: () => void;
  urgent?: boolean;
  badgeText?: string;
}

export function WorldDomainHub({
  state,
  onEnterScene,
  onOpenWorldScroll,
  onOpenSheet,
}: WorldDomainHubProps) {
  const [swordDeckOpen, setSwordDeckOpen] = useState(false);
  const [lockedHint, setLockedHint] = useState<string | null>(null);

  const ux = useMemo(() => computeUxSignals(state), [state]);
  const worldBossDisc = evaluateDisclosureNode(state, 'world_boss_1');
  const routine = worldBossDisc.unlocked ? readDailyRoutineSummary(state) : null;

  const cards = useMemo<ChallengeCardDef[]>(() => {
    const list: ChallengeCardDef[] = [
      {
        id: 'world_boss',
        disclosureId: 'world_boss_1',
        title: '镇世碑 · 世界 BOSS',
        subtitle: '每日 75 秒割草炸盾讨伐，稳定产限量「镇世魂晶」换轮回信物与尊者。',
        art: MOUNTAIN_ART_PATHS.worldLandmarks.world_boss,
        urgent: Boolean(routine && routine.worldBossTickets >= routine.worldBossTicketCap),
        badgeText: routine ? `讨伐令 ${routine.worldBossTickets}/${routine.worldBossTicketCap}` : undefined,
        action: () => onOpenSheet('shell:world-boss'),
      },
      {
        id: 'arena',
        disclosureId: 'arena_ladder',
        title: '天骄论道台',
        subtitle: '登江湖三榜切磋群雄，五轮连斩赢取星核碎片与寻仙令。',
        art: MOUNTAIN_ART_PATHS.worldLandmarks.arena,
        urgent: ux.arena.hasRedDot,
        action: () => onEnterScene('arena'),
      },
      {
        id: 'school',
        disclosureId: 'school_sects',
        title: '天下名门',
        subtitle: '拜入五大仙门历练考校，拓印跨世永存的师门道印与镇派秘法。',
        art: MOUNTAIN_ART_PATHS.worldLandmarks.school,
        urgent: ux.school.hasRedDot,
        action: () => onEnterScene('school'),
      },
      {
        id: 'karma',
        disclosureId: 'karma_realms',
        title: '五处因果秘境',
        subtitle: '循镜背旧门踏入历世因果秘境，斩守境遗影夺跨世奇宝。',
        art: MOUNTAIN_ART_PATHS.worldLandmarks.karma,
        action: () => onEnterScene('prestige'),
      },
      {
        id: 'sword_deck',
        disclosureId: 'sword_deck_practice',
        title: '问剑牌局',
        subtitle: '剑道雅戏演练，读敌意图出招拆解，打磨破定与反击节奏。',
        art: UNIFIED_ART.relic.relic_wooden_sword.src,
        action: () => setSwordDeckOpen(true),
      },
    ];
    return list;
  }, [routine, ux, onOpenSheet, onEnterScene]);

  const sectVeinDisc = evaluateDisclosureNode(state, 'sect_vein_rts');
  const showWorldMapBtn = sectVeinDisc.unlocked || state.unlockedSystems.includes('sect') ||
    state.unlockedSystems.includes('clones') || Boolean(state.rescueEvent) || Boolean(state.sectInvasion);

  return (
    <section className="fd-world-hub" data-local-scroll aria-label="山河外战与周期历练">
      <div className="fd-world-header">
        <div>
          <h2>九州山河 · 山外历练</h2>
          <p>镇世讨伐、江湖论道、名门考校与山外急报尽收于此</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {routine && (
            <button
              type="button"
              className="im-chip-btn is-gold"
              onClick={() => onOpenSheet('shell:daily-routine')}
            >
              <Compass size={14} aria-hidden="true" />
              <span>每日四拍 {routine.doneCount}/{routine.unlockedCount}</span>
            </button>
          )}
          {showWorldMapBtn && (
            <button
              type="button"
              className="im-chip-btn"
              onClick={onOpenWorldScroll}
              style={{ position: 'relative' }}
            >
              <MapIcon size={14} aria-hidden="true" />
              <span>九州山河图</span>
              {(state.rescueEvent || state.sectInvasion) && <RedDotBadge show />}
            </button>
          )}
        </div>
      </div>

      {lockedHint && (
        <div className="im-teaser-box" role="status" aria-live="polite">
          <div><strong>尚未开启：</strong>{lockedHint}</div>
        </div>
      )}

      <div className="fd-world-grid">
        {cards.map((card) => {
          const disc = evaluateDisclosureNode(state, card.disclosureId);
          if (disc.state === 'shrouded') return null;
          const locked = !disc.unlocked;
          return (
            <button
              key={card.id}
              type="button"
              data-world-card={card.id}
              data-disclosure-state={disc.state}
              className={`fd-world-card${locked ? ' is-locked' : ''}`}
              onClick={() => {
                if (locked) {
                  setLockedHint(`${card.title} · ${disc.progressHint}`);
                  return;
                }
                setLockedHint(null);
                card.action();
              }}
            >
              <img src={card.art} alt="" aria-hidden="true" className="fd-world-card-art" draggable={false} />
              <div className="fd-world-card-meta">
                <strong>
                  {locked && <Lock size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />}
                  {card.title}
                </strong>
                <p>{card.subtitle}</p>
                <span className="fd-world-card-tag">
                  {locked
                    ? disc.spec.unlockConditionLabel
                    : card.badgeText ?? (
                      <>
                        <Swords size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} aria-hidden="true" />
                        立即前往
                      </>
                    )}
                </span>
              </div>
              {!locked && card.urgent && <RedDotBadge show />}
            </button>
          );
        })}
      </div>

      {swordDeckOpen && (
        <Suspense fallback={<p className="panel-loading" role="status">临水拂剑…</p>}>
          <SwordPractice key={state.reincarnationCount} mode="tomb" startTutorial onExit={() => setSwordDeckOpen(false)} />
        </Suspense>
      )}
    </section>
  );
}
