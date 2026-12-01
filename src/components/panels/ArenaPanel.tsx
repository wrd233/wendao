import { SPIRIT_FIRES } from '../../data/alchemyDepth';
import { useMemo, useState } from 'react';
import { Award, Flame, Gem, ShieldAlert, Sparkles, Swords, Trophy } from 'lucide-react';
import { ARENA_MASTERS, ARENA_MASTER_MAP, PRESTIGE_PER_MASTER, type MasterId } from '../../data/arena';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { getRealmByIndex } from '../../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { arenaStandings } from '../../engine/arenaEngine';
import type { DuelPatternId } from '../../engine/combat/duelPatterns';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';
import { DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';

type ArenaMasterEntry = (typeof ARENA_MASTERS)[number];

function prizeLabel(prize: ArenaMasterEntry['reward']['prize']): string | null {
  if (!prize) return null;
  if (prize.kind === 'blueprint') {
    const name = CAVE_BUILDING_MAP[prize.itemId]?.name ?? prize.itemId;
    return `图纸「${name}」`;
  }
  if (prize.kind === 'relic') {
    const name = RELIC_MAP[prize.itemId]?.name ?? prize.itemId;
    return `秘宝「${name}」`;
  }
  const name = TECHNIQUE_MAP[prize.itemId]?.name ?? prize.itemId;
  return `功法「${name}」`;
}

function specialRewards({ reward }: ArenaMasterEntry) {
  const { prize, bonusBlueprint, spiritFire } = reward;
  return [prizeLabel(prize), bonusBlueprint && `${CAVE_BUILDING_MAP[bonusBlueprint].name}图`, spiritFire && SPIRIT_FIRES[spiritFire].name]
    .filter((entry): entry is string => !!entry);
}

function defeatAdvice(master: ArenaMasterEntry, playerRealm: number): string {
  if (master.realmIndex > playerRealm) {
    return `对手境界高于当前，可先归山破境淬体、调洞府阵法或寻宝升星后再来挑战。`;
  }
  if (master.patterns.includes('golden_reflect')) {
    return '对手开启金钟反伤时宜走位暂避，也可先归山淬体、改洞府剑阵或寻宝升星后再战。';
  }
  if (master.patterns.includes('turret_summon')) {
    return '可先清掉两侧墨傀炮台再压血线，或归山淬体、强化法宝星阶后再战。';
  }
  return '可先归山淬体、改洞府剑阵或寻宝升星后再战，墨影闪避穿弹可触发「破绽」增伤。';
}

function patternTone(pattern: DuelPatternId): string {
  if (pattern === 'golden_reflect') return 'is-gold';
  if (pattern === 'blink_slash' || pattern === 'cross_grid') return 'is-crimson';
  if (pattern === 'hazard_zones' || pattern === 'turret_summon') return 'is-violet';
  return '';
}

interface ActiveDuelState {
  masterId: MasterId;
  runKey: number;
  wasFirstWin: boolean;
  rankBefore: number;
}

export function ArenaPanel() {
  const { openSheet } = useSceneUi();
  const realmIndex = useGameStore((s) => s.realmIndex);
  const defeatedMasters = useGameStore((s) => s.defeatedMasters);
  const pendingPicks = useGameStore((s) => (s.pendingCuratedPick ? 1 + s.queuedCuratedPicks.length : 0));

  const standings = useMemo(() => arenaStandings({ defeatedMasters }), [defeatedMasters]);
  const rankById = useMemo(
    () => Object.fromEntries(standings.masters.map((m) => [m.id, m.rank])) as Record<MasterId, number>,
    [standings],
  );
  const defeatedSet = useMemo(() => new Set<MasterId>(defeatedMasters), [defeatedMasters]);
  const nextUndefeated = useMemo(
    () => ARENA_MASTERS.find((m) => !defeatedSet.has(m.id)) ?? ARENA_MASTERS[ARENA_MASTERS.length - 1],
    [defeatedSet],
  );

  const [selectedId, setSelectedId] = useState<MasterId>(() => nextUndefeated.id);
  const [activeDuel, setActiveDuel] = useState<ActiveDuelState | null>(null);

  const selectedMaster = ARENA_MASTER_MAP[selectedId] ?? nextUndefeated;
  const selectedDefeated = defeatedSet.has(selectedMaster.id);
  const selectedRank = rankById[selectedMaster.id];
  const selectedPrizes = specialRewards(selectedMaster);
  const selectedRealm = getRealmByIndex(selectedMaster.realmIndex);
  const isOverRealm = selectedMaster.realmIndex > realmIndex;

  function startDuel(masterId: MasterId) {
    setSelectedId(masterId);
    setActiveDuel((prev) => ({
      masterId,
      runKey: (prev?.runKey ?? 0) + 1,
      wasFirstWin: !defeatedSet.has(masterId),
      rankBefore: standings.playerRank,
    }));
  }

  function exitDuel() {
    const nextTarget = ARENA_MASTERS.find((m) => !useGameStore.getState().defeatedMasters.includes(m.id));
    if (nextTarget) setSelectedId(nextTarget.id);
    setActiveDuel(null);
  }

  const statusBar = (
    <>
      <span className={`ink-tag num-tabular ${standings.playerRank <= ARENA_MASTERS.length ? 'ink-tag-gold' : ''}`}>
        榜位 第 {standings.playerRank} 席
      </span>
      <span className="ink-tag num-tabular">威望 +{standings.prestige}</span>
      {pendingPicks > 0 && !activeDuel && (
        <button
          type="button"
          className="ink-action talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />择宝 ×{pendingPicks}
        </button>
      )}
    </>
  );

  if (activeDuel) {
    const master = ARENA_MASTER_MAP[activeDuel.masterId];
    const masterRealm = getRealmByIndex(master.realmIndex);
    const specialPrizes = specialRewards(master);
    const victoryBadges = activeDuel.wasFirstWin
      ? [
          `灵石 +${formatNumber(master.reward.stones)}`,
          `寻仙令 +${master.reward.tokens}`,
          `永久威望 +${PRESTIGE_PER_MASTER}`,
          '天机择宝 ×1',
          ...specialPrizes,
        ]
      : ['切磋得胜 · 剑心愈明'];

    const afterRank = standings.playerRank;
    const rankJumped = activeDuel.wasFirstWin && afterRank < activeDuel.rankBefore;
    const hasCuratedReady = pendingPicks > 0;
    const nextAfterWin = ARENA_MASTERS.find((m) => !defeatedSet.has(m.id) && m.id !== master.id);

    const primaryVictoryAction = hasCuratedReady
      ? {
          label: '开启天机择宝',
          onClick: () => {
            exitDuel();
            openSheet('shell:curated');
          },
        }
      : nextAfterWin
        ? {
            label: `续战 ${nextAfterWin.name}`,
            onClick: () => startDuel(nextAfterWin.id),
          }
        : undefined;

    return (
      <SceneFrame variant="arena" title="天骄论道台" status={statusBar}>
        <DuelStage
          battleKey={`${activeDuel.masterId}:${activeDuel.runKey}`}
          createEngine={(options) => useGameStore.getState().createMasterDuel(activeDuel.masterId, options)}
          opponentName={master.name}
          opponentTitle={master.title}
          opponentTag={masterRealm.name}
          victoryStamp={activeDuel.wasFirstWin ? '夺魁' : '大捷'}
          victoryHeadline={
            activeDuel.wasFirstWin
              ? rankJumped
                ? `斩落${master.name} · 跻身第 ${afterRank} 席`
                : `首胜 ${master.name} · 声震论道台`
              : `再胜 ${master.name}`
          }
          victorySubline={
            activeDuel.wasFirstWin
              ? `永久论道威望增至 +${standings.prestige}，道体六维全面精进！`
              : '首胜秘宝此前已入库，此次对决磨砺剑意。'
          }
          victoryBadges={victoryBadges}
          defeatTip={defeatAdvice(master, realmIndex)}
          primaryVictoryAction={primaryVictoryAction}
          allowRematchOnVictory={!activeDuel.wasFirstWin}
          exitLabel="返回论道榜"
          onRematch={() => startDuel(activeDuel.masterId)}
          onExit={exitDuel}
        />
      </SceneFrame>
    );
  }

  return (
    <SceneFrame variant="arena" title="天骄论道台" status={statusBar}>
      <div className="arena-hub-layout">
        {/* Main Focus Card: Highlighted Challenger */}
        <article className={`arena-focus-card ${selectedDefeated ? 'is-defeated' : 'is-target'}`}>
          <div className="arena-focus-head">
            <div className="arena-rank-seal" aria-hidden="true">
              <span>第</span>
              <strong className="num-tabular">{selectedRank}</strong>
              <span>席</span>
            </div>
            <div className="arena-focus-title">
              <div className="arena-focus-badges">
                <span className="ink-tag ink-tag-gold">{selectedRealm.name}</span>
                <span className="ink-tag">{ARCHETYPE_LABEL[selectedMaster.style]}</span>
                {selectedMaster.id === nextUndefeated.id && !selectedDefeated && (
                  <span className="arena-next-pill">下一战</span>
                )}
              </div>
              <h3>
                {selectedMaster.name}
                <small>{selectedMaster.title}</small>
              </h3>
            </div>
            {selectedDefeated && (
              <span className="arena-defeated-stamp" aria-label="已击败">已败</span>
            )}
          </div>

          <blockquote className="arena-taunt-quote">
            「{selectedMaster.openingLine}」
          </blockquote>

          <div className="arena-section-block">
            <span className="arena-block-label">
              <ShieldAlert size={13} aria-hidden="true" />成名险招
            </span>
            <div className="arena-pattern-tags">
              {selectedMaster.patterns.map((pattern) => (
                <span key={pattern} className={`arena-pattern-chip ${patternTone(pattern)}`}>
                  {DUEL_PATTERN_LABEL[pattern]}
                </span>
              ))}
            </div>
          </div>

          <div className="arena-section-block arena-prize-block">
            <span className="arena-block-label">
              <Trophy size={13} aria-hidden="true" />
              {selectedDefeated ? '首胜战利（已领）' : '首胜夺宝'}
            </span>
            <div className={`arena-prize-grid num-tabular ${selectedDefeated ? 'is-claimed' : ''}`}>
              <span className="arena-prize-pill">
                <Gem size={13} aria-hidden="true" />灵石 +{formatNumber(selectedMaster.reward.stones)}
              </span>
              <span className="arena-prize-pill">
                <Sparkles size={13} aria-hidden="true" />寻仙令 +{selectedMaster.reward.tokens}
              </span>
              <span className="arena-prize-pill">
                <Award size={13} aria-hidden="true" />永久威望 +{PRESTIGE_PER_MASTER}
              </span>
              <span className="arena-prize-pill">
                <Flame size={13} aria-hidden="true" />天机择宝 ×1
              </span>
              {selectedPrizes.map((prize) => <span key={prize} className="arena-prize-pill is-featured">
                <Sparkles size={13} aria-hidden="true" />{prize}
              </span>)}
            </div>
          </div>

          <div className="arena-cta-bar">
            <button
              type="button"
              className={`ink-primary arena-challenge-btn ${!selectedDefeated ? 'glow-gold-ready' : ''}`}
              onClick={() => startDuel(selectedMaster.id)}
            >
              <Swords size={17} aria-hidden="true" />
              <span>{selectedDefeated ? '再度切磋' : '登台论道'}</span>
            </button>
            <p className="arena-cta-hint">
              {isOverRealm
                ? `此敌高出当前境界，若失利可先归山淬体升星再战。`
                : '飞剑自动出击 · 右键/Shift 墨影闪避触发「破绽」· 空格放神通'}
            </p>
          </div>
        </article>

        {/* Ladder Scroll: All 15 Tianjiao Masters */}
        <aside className="arena-roster-pane" aria-label="天骄论道榜">
          <div className="arena-roster-head">
            <h4>论道榜 · 十五天骄</h4>
            <span className="num-tabular">已胜 {defeatedMasters.length} / {ARENA_MASTERS.length}</span>
          </div>
          <div className="arena-roster-list" data-local-scroll>
            {ARENA_MASTERS.map((master) => {
              const isDefeated = defeatedSet.has(master.id);
              const isSelected = master.id === selectedMaster.id;
              const isNext = master.id === nextUndefeated.id && !isDefeated;
              const prize = prizeLabel(master.reward.prize);
              const realm = getRealmByIndex(master.realmIndex);
              const rank = rankById[master.id];

              return (
                <button
                  key={master.id}
                  type="button"
                  className={`arena-roster-row ${isSelected ? 'is-selected' : ''} ${isDefeated ? 'is-defeated' : ''} ${isNext ? 'is-next' : ''}`}
                  onClick={() => setSelectedId(master.id)}
                  aria-current={isSelected ? 'true' : undefined}
                >
                  <span className="arena-roster-rank num-tabular">#{rank}</span>
                  <div className="arena-roster-copy">
                    <div className="arena-roster-name-line">
                      <strong>{master.name}</strong>
                      <small>{master.title}</small>
                    </div>
                    <div className="arena-roster-meta">
                      <span>{realm.name}</span>
                      {prize && <em className="arena-roster-prize">赠 {prize}</em>}
                    </div>
                  </div>
                  {isDefeated ? (
                    <span className="arena-row-stamp">已败</span>
                  ) : isNext ? (
                    <span className="arena-row-next">可战</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </SceneFrame>
  );
}
