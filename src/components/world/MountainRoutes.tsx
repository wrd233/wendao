import { UNIFIED_ART as art, type UnifiedAsset } from '../../data/unifiedArtManifest';
import { computeUxSignals } from '../../engine/uxSignals';
import { RedDotBadge } from '../gameUi/RedDotBadge';
import type { gameAttention } from '../../engine/attentionEngine';
import { equipmentDisclosure } from '../../engine/equipmentDisclosure';
import type { GameState, SystemId } from '../../types/game';
import { useSceneUi } from '../layout/SceneUi';

type Stamp = [SystemId, string, UnifiedAsset];
const gates: [string, Stamp[]][] = [
  [
    '修身',
    [
      ['combat', '锁妖塔', art.hud.tower],
      ['gear', '藏剑阁', art.hud.armory],
      ['cave', '洞府', art.building.spirit_spring],
      ['meridian', '经脉气海', art.dao.meridian_innate],
      ['talents', '问道星盘', art.dao.talent_sovereign],
      ['laws', '天道法则', art['star-core'].constellation_core],
      ['prestige', '轮回台', art.title.tribulation],
    ],
  ],
  [
    '殿堂',
    [
      ['forge', '铸剑炉', art.building.sword_pool],
      ['refining', '铭纹殿', art.refining.violet],
      ['annals', '器传阁', art.hud.story],
    ],
  ],
  [
    '经营',
    [
      ['market', '万宝仙坊', art.dao.market_tycoon],
      ['alchemy', '控火丹房', art.building.pill_furnace_node],
      ['codex', '万象仙录', art.curio.bronze_mirror],
    ],
  ],
  [
    '山外',
    [
      ['sect', '开宗立派', art.dao.sect_court],
      ['clones', '元婴分身', art.resource.memoirs],
      ['school', '天下名门', art.realm.golden_core_1],
      ['arena', '论道台', art.resource.arenaPrestige],
    ],
  ],
];

/** Direct shortcuts stay direct. Only load their stamps when the drawer opens. */
export default function MountainRoutes({
  visible,
  state,
  attention,
  onOpenSwordDeck,
}: {
  visible: SystemId[];
  state: GameState;
  attention: ReturnType<typeof gameAttention>;
  onOpenSwordDeck?: () => void;
}) {
  const { navigateTo, openSheet, tracking } = useSceneUi();
  const equipDisc = equipmentDisclosure(state);
  const signals = computeUxSignals(state);
  const visibleSet = new Set<SystemId>(visible);
  if (equipDisc.showForgeHall) visibleSet.add('forge');
  if (equipDisc.showInscribeHall) visibleSet.add('refining');
  if (equipDisc.showAnnalsHall) visibleSet.add('annals');

  return (
    <>
      {gates.map(([title, entries]) => {
        const places = entries.filter(([id]) => visibleSet.has(id));
        return (
          places.length > 0 && (
            <nav className="mountain-routes" data-surface="paper" key={title} aria-label={title}>
              <h3>
                {title}
                <small>{places.length} 处</small>
              </h3>
              <div className="route-grid">
                {places.map(([id, name, icon]) => {
                  const label =
                    id === 'sect'
                      ? (state.sect.name ?? name)
                      : id === 'prestige' && visibleSet.has('laws')
                        ? '轮回飞升'
                        : name;
                  const signal =
                    tracking === 'main' && (attention.landmarks[id] ?? attention.systems[id]?.[0]);
                  const badge = signals[id];
                  const rescue = state.rescueEvent?.source === id;
                  return (
                    <button
                      data-route={id}
                      key={id}
                      type="button"
                      className={`route-tile${signal ? ' is-focus' : ''}${rescue ? ' is-rescue' : ''}`}
                      onClick={() => (rescue ? openSheet('shell:rescue-duel') : navigateTo(id))}
                      aria-label={label}
                      aria-description={
                        rescue
                          ? '有求援待处理'
                          : badge.hasRedDot
                            ? [badge.reason, badge.count > 0 && `${badge.count} 项待办`]
                                .filter(Boolean)
                                .join('，')
                            : undefined
                      }
                      title={signal ? `${label} · ${signal.label}` : label}
                    >
                      <img src={icon.src} alt="" />
                      <span>{label}</span>
                      <RedDotBadge show={badge.hasRedDot} count={badge.count} label={badge.reason} />
                    </button>
                  );
                })}
              </div>
            </nav>
          )
        );
      })}
      {equipDisc.showSwordDeckInGates && onOpenSwordDeck && (
        <nav className="mountain-routes" data-surface="paper" aria-label="剑道雅戏">
          <h3>
            剑道雅戏<small>1 处</small>
          </h3>
          <div className="route-grid">
            <button
              type="button"
              data-quick-sword=""
              className="route-tile"
              onClick={onOpenSwordDeck}
              title="问剑牌局 · 剑道切磋小游戏"
            >
              <img src={art.relic.relic_wooden_sword.src} alt="" />
              <span>问剑牌局</span>
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
