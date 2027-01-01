import { lazy, Suspense, useState } from 'react';
import { MOUNTAIN_ART_PATHS, type DisclosureNodeId } from '../../data/fiveDomainsContract';
import { UNIFIED_ART } from '../../data/unifiedArtManifest';
import { evaluateDisclosureNode } from '../../engine/disclosureEngine';
import type { GameState, SystemId } from '../../types/game';
import type { SceneSheet } from '../layout/sceneRouting';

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
  return <section className="fd-world-hub" data-local-scroll aria-label="山河游历">
    <div className="fd-world-header">
      <div><h2>九州山河</h2><p>随时游历，不出战也照常收取山中所得。</p></div>
      <div>
        {map && <button type="button" className="im-chip-btn" onClick={onOpenWorldScroll}>
          九州山河图{state.rescueEvent ? ' · 弟子候援' : state.sectInvasion ? ' · 守山战况' : ''}
        </button>}
        <button type="button" className="im-chip-btn" onClick={() => onOpenSheet('shell:future-horizon')}>游历图录</button>
      </div>
    </div>
    {hint && <p role="status" className="im-teaser-box">{hint}</p>}
    <div className="fd-world-grid">
      {destinations.map(({ id, node, route, title, note, image }) => {
        const disc = evaluateDisclosureNode(state, node);
        if (disc.state === 'shrouded') return null;
        return <button type="button" key={id} data-world-card={id} data-disclosure-state={disc.state}
          className={'fd-world-card' + (disc.unlocked ? '' : ' is-locked')} onClick={() => {
            if (!disc.unlocked) return explain(title + ' · ' + disc.progressHint);
            explain('');
            if (route === 'deck') play(true);
            else if (route === 'boss') onOpenSheet('shell:world-boss');
            else onEnterScene(route);
          }}>
          <img className="fd-world-card-art" src={image} alt="" draggable={false} />
          <span className="fd-world-card-meta"><strong>{title}</strong><span>{note}</span>
            <span className="fd-world-card-tag">{disc.unlocked ? '前往' : disc.spec.unlockConditionLabel}</span>
          </span>
        </button>;
      })}
    </div>
    {deck && <Suspense fallback={<p role="status">临水拂剑…</p>}>
      <SwordPractice key={state.reincarnationCount} mode="tomb" onExit={() => play(false)} />
    </Suspense>}
  </section>;
}
