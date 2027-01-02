import { lazy, Suspense, useMemo, useState } from 'react';
import { Lock, Map as MapIcon, Swords } from 'lucide-react';
import { MOUNTAIN_ART_PATHS, type DisclosureNodeId } from '../../data/fiveDomainsContract';
import { UNIFIED_ART } from '../../data/unifiedArtManifest';
import { evaluateDisclosureNode } from '../../engine/disclosureEngine';
import { readDailyRoutineSummary } from '../../engine/worldBossMetaEngine';
import type { GameState, SystemId } from '../../types/game';
import type { SceneSheet } from '../layout/sceneRouting';
import { Action, OneLine, SceneSeal } from '../system';
import '../../styles/scenes/world.css';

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

  const worldBossDisc = evaluateDisclosureNode(state, 'world_boss_1');
  const routine = worldBossDisc.unlocked ? readDailyRoutineSummary(state) : null;

  const cards = useMemo<ChallengeCardDef[]>(() => [
    {
      id: 'world_boss',
      disclosureId: 'world_boss_1',
      title: '镇世碑 · 世界首领',
      subtitle: '用讨伐令挑战首领，或照旧绩扫荡，稳定得镇世魂晶。',
      art: MOUNTAIN_ART_PATHS.worldLandmarks.world_boss,
      badgeText: routine ? `讨伐令 ${routine.worldBossTickets}/${routine.worldBossTicketCap}` : undefined,
      action: () => onOpenSheet('shell:world-boss'),
    },
    {
      id: 'arena',
      disclosureId: 'arena_ladder',
      title: '天骄论道台',
      subtitle: '登江湖三榜切磋群雄，五轮连斩赢取星核碎片与请星令。',
      art: MOUNTAIN_ART_PATHS.worldLandmarks.arena,
      action: () => onEnterScene('arena'),
    },
    {
      id: 'school',
      disclosureId: 'school_sects',
      title: '天下名门',
      subtitle: '拜入仙门历练考校，拓印跨世永存的师门道印与镇派秘法。',
      art: MOUNTAIN_ART_PATHS.worldLandmarks.school,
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
  ], [routine, onOpenSheet, onEnterScene]);

  const sectVeinDisc = evaluateDisclosureNode(state, 'sect_vein_rts');
  const showWorldMapBtn = sectVeinDisc.unlocked || state.unlockedSystems.includes('sect') ||
    state.unlockedSystems.includes('clones') || Boolean(state.rescueEvent) || Boolean(state.sectInvasion);

  return (
    <section className="wd-world-scene" data-ui="v16" data-scene="world" aria-label="山河外战与游历">
      <SceneSeal
        title="九州山河"
        location="山外历练"
        trailing={
          showWorldMapBtn ? (
            <Action
              tone="secondary"
              size="compact"
              icon={<MapIcon size={15} aria-hidden="true" />}
              verb="九州山河图"
              onIntent={onOpenWorldScroll}
            />
          ) : undefined
        }
      />

      <div className="wd-world-backdrop" aria-hidden="true">
        <img className="wd-world-backdrop-art" src="/art/scene-sanctuary.webp" alt="" />
        <div className="wd-world-backdrop-veil" />
      </div>

      <div className="wd-scene-scroll-stage" data-local-scroll="">
        {lockedHint && <OneLine kind="blocker" value={`尚未开启：${lockedHint}`} />}

        <div className="wd-world-grid">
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
                className={`wd-world-card${locked ? ' is-locked' : ''}`}
                onClick={() => {
                  if (locked) {
                    setLockedHint(`${card.title} · ${disc.progressHint}`);
                    return;
                  }
                  setLockedHint(null);
                  card.action();
                }}
              >
                <div className="wd-world-card-art-wrap">
                  <img src={card.art} alt="" aria-hidden="true" className="wd-world-card-art" draggable={false} />
                </div>
                <div className="wd-world-card-meta">
                  <div className="wd-world-card-title">
                    <span>
                      {locked && <Lock size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />}
                      {card.title}
                    </span>
                    <span className="wd-scene-tag" data-tone={locked ? 'gold' : 'jade'}>
                      {locked ? disc.spec.unlockConditionLabel : card.badgeText ?? (
                        <>
                          <Swords size={11} aria-hidden="true" />
                          前往
                        </>
                      )}
                    </span>
                  </div>
                  <p className="wd-world-card-note">{card.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {swordDeckOpen && (
        <Suspense fallback={<p className="wd-t2" role="status">临水拂剑…</p>}>
          <SwordPractice key={state.reincarnationCount} mode="tomb" startTutorial onExit={() => setSwordDeckOpen(false)} />
        </Suspense>
      )}
    </section>
  );
}
