import { lazy, Suspense, useState } from 'react';
import { BookOpen, Lock, Map as MapIcon, Swords } from 'lucide-react';
import { MOUNTAIN_ART_PATHS, type DisclosureNodeId } from '../../data/fiveDomainsContract';
import { UNIFIED_ART } from '../../data/unifiedArtManifest';
import { evaluateDisclosureNode } from '../../engine/disclosureEngine';
import type { GameState, SystemId } from '../../types/game';
import type { SceneSheet } from '../layout/sceneRouting';
import { Action, JadeLedger, OneLine, SceneSeal } from '../system';
import '../../styles/scenes/world.css';

const SwordPractice = lazy(() => import('../swordDeck/SwordDeck'));
const art = MOUNTAIN_ART_PATHS.worldLandmarks;
const destinations: {
  id: string; node: DisclosureNodeId; title: string; note: string; image: string;
  route: SystemId | 'boss' | 'deck';
}[] = [
  { id: 'world_boss', node: 'world_boss_1', title: '镇世碑 · 世界首领', route: 'boss', image: art.world_boss,
    note: '用讨伐令挑战首领，或照旧绩扫荡。真身另行挑战。' },
  { id: 'sword_deck', node: 'sword_deck_practice', title: '问剑牌局', route: 'deck', image: UNIFIED_ART.relic.relic_wooden_sword.src,
    note: '可续已保存的剑局。离席不误吐纳，想切磋时再来。' },
  { id: 'arena', node: 'arena_ladder', title: '天骄论道台', route: 'arena', image: art.arena,
    note: '登江湖三榜切磋，争取星核碎片与请星令。' },
  { id: 'school', node: 'school_sects', title: '天下名门', route: 'school', image: art.school,
    note: '拜入仙门历练，拓印师门道印与镇派秘法。' },
  { id: 'karma', node: 'karma_realms', title: '五处因果秘境', route: 'prestige', image: art.karma,
    note: '循镜背旧门踏入历世因果秘境，斩守境遗影夺跨世奇宝。' },
];

export function WorldJourneys({ state, onEnterScene, onOpenSheet, onOpenWorldScroll }: {
  state: GameState; onEnterScene: (system: SystemId) => void; onOpenSheet: (id: SceneSheet) => void; onOpenWorldScroll: () => void;
}) {
  const [deck, play] = useState(false);
  const [hint, explain] = useState('');
  const map = evaluateDisclosureNode(state, 'sect_vein_rts').unlocked || state.unlockedSystems.includes('sect') ||
    state.unlockedSystems.includes('clones') || state.rescueEvent || state.sectInvasion;

  const visibleEntries = destinations
    .map((dest) => ({ ...dest, disc: evaluateDisclosureNode(state, dest.node) }))
    .filter(({ disc }) => disc.state !== 'shrouded');

  const openEntry = (entry: (typeof visibleEntries)[number]) => {
    if (!entry.disc.unlocked) {
      explain(`${entry.title} · ${entry.disc.progressHint}`);
      return;
    }
    explain('');
    if (entry.route === 'deck') play(true);
    else if (entry.route === 'boss') onOpenSheet('shell:world-boss');
    else onEnterScene(entry.route);
  };

  return (
    <section className="wd-world-scene" data-ui="v16" data-scene="world" aria-label="山河游历">
      <SceneSeal
        title="山河"
        trailing={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)' }}>
            {map && (
              <Action
                tone="secondary"
                size="compact"
                icon={<MapIcon size={15} aria-hidden="true" />}
                verb={state.rescueEvent ? '山河图·援' : state.sectInvasion ? '山河图·战' : '山河图'}
                ariaLabel="九州山河图"
                onIntent={onOpenWorldScroll}
              />
            )}
            <Action
              tone="secondary"
              size="compact"
              icon={<BookOpen size={15} aria-hidden="true" />}
              verb="图录"
              ariaLabel="游历图录"
              onIntent={() => onOpenSheet('shell:future-horizon')}
            />
          </div>
        }
      />

      <div className="wd-scroll-layout">
        <div className="wd-world-backdrop" aria-hidden="true">
          <img className="wd-world-backdrop-art" src="/art/scene-sanctuary.webp" alt="" />
          <div className="wd-world-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-scene-rail-offset" data-local-scroll="" aria-label="山河直达">
          <div className="wd-scene-card">
            <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>山外去处</span>
            <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
              随时游历，不出战也照常收取山中所得。
            </p>
            {visibleEntries.map((entry) => (
              <Action
                key={entry.id}
                tone="secondary"
                size="compact"
                fullWidth
                icon={entry.disc.unlocked ? <Swords size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
                verb={entry.title.split(' · ')[0]}
                onIntent={() => openEntry(entry)}
              />
            ))}
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-scene-scroll-stage" data-local-scroll="">
            {hint && <OneLine kind="blocker" value={hint} />}

            <div className="wd-world-grid">
              {visibleEntries.map((entry) => (
                <button
                  type="button"
                  key={entry.id}
                  data-world-card={entry.id}
                  data-disclosure-state={entry.disc.state}
                  className={`wd-world-card${entry.disc.unlocked ? '' : ' is-locked'}`}
                  onClick={() => openEntry(entry)}
                >
                  <div className="wd-world-card-art-wrap">
                    <img className="wd-world-card-art" src={entry.image} alt="" draggable={false} />
                  </div>
                  <span className="wd-world-card-meta">
                    <span className="wd-world-card-title">
                      <span>
                        {!entry.disc.unlocked && <Lock size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />}
                        {entry.title}
                      </span>
                      <span className="wd-scene-tag" data-tone={entry.disc.unlocked ? 'jade' : 'gold'}>
                        {entry.disc.unlocked ? '前往' : entry.disc.spec.unlockConditionLabel}
                      </span>
                    </span>
                    <span className="wd-world-card-note">{entry.note}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <aside className="wd-scroll-right wd-scene-rail-offset" data-local-scroll="" aria-label="游历概要">
          <JadeLedger
            mode="inline"
            subject="九州山河"
            snapshot={`已显 ${visibleEntries.filter((e) => e.disc.unlocked).length}/${visibleEntries.length} 处去处`}
            sections={[
              {
                id: 'world-guide',
                title: '行止无拘',
                content: (
                  <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                    <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                      论道台、名门与问剑牌局皆为常开去处，随时续玩，离席不扣山中底薪。
                    </p>
                    {map && (
                      <Action tone="battle" size="compact" fullWidth verb="展九州山河图" onIntent={onOpenWorldScroll} />
                    )}
                  </div>
                ),
              },
            ]}
          />
        </aside>
      </div>

      {deck && (
        <Suspense fallback={<p role="status" className="wd-t2">临水拂剑…</p>}>
          <SwordPractice key={state.reincarnationCount} mode="tomb" onExit={() => play(false)} />
        </Suspense>
      )}
    </section>
  );
}
