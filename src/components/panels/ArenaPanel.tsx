import { getItemIdentity } from '../../engine/itemCatalog';
import { ItemMark } from '../ItemMark';
import {lessons,mountLesson} from '../layout/lessonProof';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Flame, Heart, Lock, ShieldAlert, Sparkles, Swords, Trophy } from 'lucide-react';
import { readArenaEntry, startArenaEncounter } from '../../store/firstJourney/arena';
import { headOrigin, creditedLines, rewardLines, type Receipt } from '../arenaRewards';
import './arenaInk.css';
import {
  ARENA_GAUNTLET,
  ARENA_MASTERS,
  ARENA_MASTER_MAP,
  ARENA_PACTS,
  ARENA_TIERS,
  MORTAL_MASTERS,
  arenaGauntletOpponents,
  type ArenaPactId,
  type ArenaTierId,
  type GauntletBoon,
  type GauntletBoonId,
  type MasterId,
} from '../../data/arena';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { getRealmByIndex } from '../../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { marketTokenMultiplier } from '../../data/singularities';
import {
  activeArenaPacts,
  arenaMasterUnlocked,
  arenaStandings,
  arenaTierUnlocked,
  gauntletPayout,
  pactRewardPreview, arenaVictoryTerms, canUseArenaPacts, requiresCrownPact,
  type ArenaGauntlet,
  type GauntletMode,
} from '../../engine/arenaEngine';
import { daoPressure, karmaBattleProfile } from '../../engine/karmaEngine';
import type { DuelPatternId } from '../../engine/combat/duelPatterns';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';
import { DaoPressureBadge, DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { InkSheet } from '../modals/InkSheet';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { PowerBadge } from '../gameUi';
import { battlePower } from '../../engine/arenaRules';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { JourneyVignette } from '../world/JourneyVignette';
import '../world/worldPanels.css';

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

function defeatAdvice(master: ArenaMasterEntry, playerRealm: number): string {
  if (master.realmIndex > playerRealm) return '对手境界高于当前，可先归山破境淬体、调洞府阵法或寻宝升星后再来挑战。';
  if (master.patterns.includes('golden_reflect')) return '对手开启金钟反伤时宜走位暂避，用战技与弹反破定。';
  if (master.patterns.includes('turret_summon')) return '先清两侧阵眼傀儡再压本体血线，墨影闪避可触发「破绽」增伤。';
  return '可调整本命祭炼与功法大成秘诀，用弹反和闪避寻找破绽。';
}

const counters:Record<DuelPatternId,string>={
  golden_reflect:'金钟亮起会反伤，先停手避开。', turret_summon:'两侧傀儡会开火，先拆阵眼。',
  blink_slash:'瞬身后接连出刀，别停在原地。',cross_grid:'雷线交叉时，移到格子中间。',
  spiral_barrage:'沿弹幕的空隙绕行。',hazard_zones:'毒火留在地上，绕开再攻。',
  safe_eye:'找准阵眼，尽快移进去。',mirror_clones:'分身会扰乱视线，留意本体。',orbit_blades:'剑轮还会回转，别急着贴身。',
  expanding_rings:'灵环向外扩散，留一次闪避。',vortex_pull:'漩涡会把你拉近，提前往外走。',
  quake_slam:'地裂连落三次，躲过第一下还要走。',sword_rain:'看清落剑的空隙再移步。',thunder_pillars:'远离引雷的石柱。',
  toxic_tide:'避开毒潮，别在毒区停留。',star_beams:'星束扫过时，留意下一道光。'
};
function Danger({patterns}:{patterns:readonly DuelPatternId[]}) {
  const risk=patterns.find(p=>p==='golden_reflect'||p==='turret_summon'||p==='blink_slash')??patterns[0];
  return risk ? <p className="arena-risk"><ShieldAlert size={16} aria-hidden/> 当心{DUEL_PATTERN_LABEL[risk]} · {counters[risk]}</p>:null;
}

function patternTone(pattern: DuelPatternId): string {
  if (pattern === 'golden_reflect') return 'is-gold';
  if (pattern === 'blink_slash' || pattern === 'cross_grid') return 'is-crimson';
  if (pattern === 'hazard_zones' || pattern === 'turret_summon') return 'is-violet';
  return '';
}

interface ActiveDuelState {
  masterId: MasterId;
  pacts: ArenaPactId[];
  runKey: number;
  rankBefore: number;
  terms: ReturnType<typeof arenaVictoryTerms>;
}

interface ActiveGauntletState {
  mode: GauntletMode;
  runKey: number;
  stage: number;
  wasFirstClear: boolean;
  activeBoons: readonly GauntletBoon[];
  pendingBoons: readonly GauntletBoon[];
  finished: 'victory' | 'defeat' | null;
}

export function ArenaPanel({ opponentId }: { opponentId?: MasterId }) {
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const realmIndex = useGameStore((s) => s.realmIndex);
  const ascensionCount = useGameStore((s) => s.ascensionCount);
  const defeatedMasters = useGameStore((s) => s.defeatedMasters);
  const lifeDefeatedMasters = useGameStore((s) => s.lifeDefeatedMasters);
  const arenaPactClears = useGameStore((s) => s.arenaPactClears);
  const gauntletWins = useGameStore((s) => s.lifeGauntletWins);
  const totalGauntletWins = useGameStore((s) => s.arenaGauntletWins);
  const karma = useGameStore(useShallow(karmaBattleProfile));
  const tokenMultiplier = useGameStore(marketTokenMultiplier);
  const pendingPicks = useGameStore((s) => (s.pendingCuratedPick ? 1 + s.queuedCuratedPicks.length : 0));

  const tierState = useMemo(
    () => ({ realmIndex, ascensionCount, defeatedMasters, lifeDefeatedMasters }),
    [realmIndex, ascensionCount, defeatedMasters, lifeDefeatedMasters],
  );
  const daoEvidence = useGameStore((state) => state.daoEvidence);
  const standings = useMemo(() => arenaStandings({ defeatedMasters, lifeDefeatedMasters, daoEvidence }), [defeatedMasters, lifeDefeatedMasters, daoEvidence]);
  const rankById = useMemo(
    () => Object.fromEntries([...standings.masters, ...standings.xianMasters].map((m) => [m.id, m.rank])) as Record<MasterId, number>,
    [standings],
  );
  const defeatedSet = useMemo(() => new Set<MasterId>(lifeDefeatedMasters), [lifeDefeatedMasters]);
  const nextUndefeated = useMemo(
    () => ARENA_MASTERS.find((m) => arenaMasterUnlocked(tierState, m.id) && !defeatedSet.has(m.id)) ?? MORTAL_MASTERS[0],
    [defeatedSet, tierState],
  );

  // Seed the invitation once. Returning to the board or changing tier must not
  // be overridden by a route pick that has already been honoured.
  const invitation = (opponentId && ARENA_MASTER_MAP[opponentId]) || nextUndefeated;
  const [mode, setMode] = useState<'ladder' | 'gauntlet'>('ladder');
  const [tierTab, setTierTab] = useState<ArenaTierId>(() => invitation.tier);
  const [gauntletMode, setGauntletMode] = useState<GauntletMode>('five');
  const [selectedId, setSelectedId] = useState<MasterId>(() => invitation.id);
  const [selectedPacts, setSelectedPacts] = useState<ArenaPactId[]>([]);
  const [activeDuel, setActiveDuel] = useState<ActiveDuelState | null>(null);
  const [activeGauntlet, setActiveGauntlet] = useState<ActiveGauntletState | null>(null);
  const gauntletRef = useRef<ArenaGauntlet | null>(null);

  useEffect(() => () => { gauntletRef.current?.abandon(); }, []);

  useEffect(() => {
    if (guide?.anchor === 'arena-gauntlet') setMode('gauntlet');
    else if (guide?.anchor === 'arena-ladder') setMode('ladder');
  }, [guide]);

  const tierMasters = useMemo(() => ARENA_MASTERS.filter((m) => m.tier === tierTab), [tierTab]);
  const selectedMaster = ARENA_MASTER_MAP[selectedId] ?? tierMasters[0] ?? nextUndefeated;
  const selectedTierInfo = ARENA_TIERS.find((t) => t.id === selectedMaster.tier)!;
  const selectedUnlocked = arenaMasterUnlocked(tierState, selectedMaster.id);
  const selectedDefeated = defeatedSet.has(selectedMaster.id);
  const crownRequired = requiresCrownPact(selectedMaster.id);
  const crowned = daoEvidence.crownedMasters?.includes(selectedMaster.id);
  const canUsePacts = canUseArenaPacts(tierState, selectedMaster.id);
  const pactBest = arenaPactClears?.[selectedMaster.id] ?? 0;
  const activePacts = activeArenaPacts(tierState, selectedMaster.id, selectedPacts);
  const pactPreview = pactRewardPreview(selectedMaster.id, activePacts.length, karma.calamityLevel, activePacts.length > pactBest);

  const selectedRank = rankById[selectedMaster.id];
  const forecast = activeDuel ? null : readArenaEntry(selectedMaster.id, activePacts);
  const [receipt,setReceipt] = useState<Receipt|null>(null);
  const watch = useRef<(()=>string)|undefined>(undefined);
  const [lessonVerdict,verdict]=useState('');
  const encounter = useRef<ReturnType<typeof startArenaEncounter>>(null);
  useEffect(() => () => encounter.current?.close(), []);
  function readResult() {
    if(watch.current){ verdict(watch.current()); watch.current=undefined }
    const result = encounter.current?.read();
    if (result?.state !== 'credited') return;
    const paid = result.receipt;
    const head = useGameStore.getState().pendingCuratedPick;
    if (paid.entry.openNewChoice && head) {
      headOrigin.set(head, '胜过'+ARENA_MASTER_MAP[paid.detail.source].name+' · 本场新匣');
    }
    setReceipt(paid);
  }
  const selectedPressure = daoPressure(selectedMaster.daoPressureTier ?? 0, karma);
  const selectedRealm = getRealmByIndex(selectedMaster.realmIndex);
  const isOverRealm = selectedMaster.realmIndex > realmIndex;

  const gauntletUnlocked = realmIndex >= ARENA_GAUNTLET.unlockRealm;
  const nextPayout = gauntletPayout(realmIndex, gauntletWins, karma.calamityLevel, ARENA_GAUNTLET.length);
  const gauntletLineup = useMemo(() => arenaGauntletOpponents(realmIndex), [realmIndex]);

  function selectTier(nextTier: ArenaTierId) {
    setTierTab(nextTier);
    const list = ARENA_MASTERS.filter((m) => m.tier === nextTier);
    if (list.length && !list.some((m) => m.id === selectedId)) {
      const target = list.find((m) => !defeatedSet.has(m.id)) ?? list[0];
      setSelectedId(target.id);
      setSelectedPacts([]);
    }
  }

  function togglePact(id: ArenaPactId) {
    setSelectedPacts((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]);
  }

  function startDuel(masterId: MasterId, pacts: ArenaPactId[] = []) {
    const state = useGameStore.getState();
    verdict('');
    const signed = activeArenaPacts(state, masterId, pacts);
    setSelectedId(masterId);
    setTierTab(ARENA_MASTER_MAP[masterId].tier);
    setSelectedPacts(signed);
    setReceipt(null);
    setActiveDuel((prev) => ({
      terms: arenaVictoryTerms(state, masterId, signed.length),
      masterId,
      pacts: signed,
      runKey: (prev?.runKey ?? 0) + 1,
      rankBefore: standings.playerRank,
    }));
  }

  function exitDuel() {
    encounter.current?.close();
    encounter.current = null;
    setActiveDuel(null);
  }

  function startGauntlet(chosenMode: GauntletMode) {
    gauntletRef.current?.abandon();
    const instance = useGameStore.getState().createArenaGauntlet(chosenMode);
    if (!instance) return;
    gauntletRef.current = instance;
    setActiveGauntlet((prev) => ({
      mode: chosenMode,
      runKey: (prev?.runKey ?? 0) + 1,
      stage: 0,
      wasFirstClear: useGameStore.getState().arenaGauntletWins === 0,
      activeBoons: [],
      pendingBoons: [],
      finished: null,
    }));
  }

  function pickGauntletBoon(boonId: GauntletBoonId) {
    const inst = gauntletRef.current;
    if (!inst || !inst.pickBoon(boonId)) return;
    const view = inst.getView();
    setActiveGauntlet((prev) => prev ? {
      ...prev,
      stage: view.stage,
      activeBoons: view.activeBoons,
      pendingBoons: view.pendingBoons,
    } : null);
  }

  function exitGauntlet() {
    gauntletRef.current?.abandon();
    gauntletRef.current = null;
    setActiveGauntlet(null);
  }

  const statusBar = (
    <>
      <span className={`ink-tag num-tabular ${standings.playerRank <= MORTAL_MASTERS.length ? 'ink-tag-gold' : ''}`}>
        <span className="arena-rank-prefix">榜位</span> 第{standings.playerRank}席
      </span>
      <span className="ink-tag num-tabular"><ItemMark id="arenaPrestige" size={18}/> 威望 {standings.prestige}</span>
      {pendingPicks > 0 && !activeDuel && !activeGauntlet && (
        <button type="button" className="ink-action talent-curated-btn num-tabular" onClick={() => openSheet('shell:curated')}>
          <Sparkles size={13} aria-hidden="true" />待领 ×{pendingPicks}
        </button>
      )}
    </>
  );

  // Active Roguelike Gauntlet (5-round or Endless)
  if (activeGauntlet && gauntletRef.current) {
    const view = gauntletRef.current.getView();
    const isEndless = activeGauntlet.mode === 'endless';
    const stage = activeGauntlet.stage;
    const total = view.total;
    const master = view.opponent ?? gauntletLineup[0];
    const hasPendingBoons = activeGauntlet.pendingBoons.length > 0;
    const settledRounds = Math.max(stage, view.stage);
    const payout = gauntletPayout(realmIndex, gauntletWins, karma.calamityLevel, Math.max(1, settledRounds));
    const clearBadges = [
      `灵石 +${formatNumber(payout.stones)}`,
      `寻仙令 +${payout.tokens}`,
      `洗练石 +${payout.reforgeStones}`,
      ...(settledRounds >= 5 ? ['天机择宝 ×1', '曙光星核', '群英旧旗'] : []),
      ...(activeGauntlet.wasFirstClear && settledRounds >= 5 ? ['悟道点 +3'] : []),
    ];

    return (
      <SceneFrame
        variant="arena"
        title={isEndless ? `无尽连斩 · 第 ${stage + 1} 轮` : `五轮定鼎 · 第 ${stage + 1}/${total} 阵`}
        status={
          <>
            <span className="ink-tag ink-tag-gold num-tabular">
              {isEndless ? `已斩 ${view.stage} 轮` : `连战 ${stage + 1}/${total}`}
            </span>
            <span className="ink-tag ink-tag-jade">血量与怒气继承</span>
            {activeGauntlet.activeBoons.length > 0 && (
              <span className="ink-tag num-tabular">悟道签 ×{activeGauntlet.activeBoons.length}</span>
            )}
          </>
        }
      >
        {hasPendingBoons ? (
          <div className="v9-boon-overlay" role="dialog" aria-label="临场悟道签三选一">
            <div className="v9-boon-card">
              <span className="ink-tag ink-tag-gold">第 {view.stage} 轮告捷 · 气血已回 22%</span>
              <h3>择一临场悟道签，续战第 {view.stage + 1} 轮</h3>
              <p className="v9-depth-note">当前气血 {Math.ceil(view.playerHp)}/{Math.ceil(view.playerMaxHp)} · 神通怒气 {Math.floor(view.rage)}%（保留至下轮）</p>
              <div className="v9-boon-grid">
                {activeGauntlet.pendingBoons.map((boon) => (
                  <button key={boon.id} type="button" className="v9-boon-option" onClick={() => pickGauntletBoon(boon.id)}>
                    <span className="ink-tag ink-tag-jade">{boon.tag}</span>
                    <strong>{boon.name}</strong>
                    <small>{boon.desc}</small>
                  </button>
                ))}
              </div>
              {isEndless && (
                <button type="button" className="ink-action" onClick={exitGauntlet}>
                  收剑 · 领第 {view.stage} 轮悬赏
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {activeGauntlet.activeBoons.length > 0 && (
              <div className="v9-active-boons">
                {activeGauntlet.activeBoons.map((b) => (
                  <span key={b.id} className="ink-tag ink-tag-jade" title={b.desc}>{b.name}</span>
                ))}
              </div>
            )}
            <DuelStage
              battleKey={`gauntlet:${activeGauntlet.runKey}:${stage}`}
              createEngine={(options) => gauntletRef.current?.nextDuel(options) ?? null}
              opponentName={master.name}
              opponentTitle={'title' in master ? (master as ArenaMasterEntry).title : '擂台强敌'}
              opponentTag={`第 ${stage + 1} 轮`}
              victoryStamp={view.result === 'victory' ? '定鼎' : '过关'}
              victoryHeadline={view.result === 'victory' ? '五战定鼎 · 群英伏首' : `第 ${stage + 1} 轮告捷`}
              victorySubline={view.result === 'victory' ? '连破五位当世天骄，独占擂首！' : '气血与神通怒气已承接。'}
              victoryBadges={clearBadges}
              defeatTip={isEndless && view.stage > 0 ? `无尽攀榜止步第 ${view.stage + 1} 轮，前 ${view.stage} 轮悬赏已入囊。` : '连战不易，不妨先择护体、回春之签。'}
              primaryVictoryAction={
                view.result === 'victory'
                  ? { label: '开启天机择宝', onClick: () => { exitGauntlet(); openSheet('shell:curated'); } }
                  : undefined
              }
              allowRematchOnVictory={view.result === 'victory'}
              exitLabel="返回群英台"
              onRematch={() => startGauntlet(activeGauntlet.mode)}
              onExit={exitGauntlet}
              onResult={(outcome) => {
                const nextView = gauntletRef.current?.getView();
                if (!nextView) return;
                if (outcome === 'victory' && nextView.pendingBoons.length > 0) {
                  setActiveGauntlet((prev) => prev ? {
                    ...prev,
                    activeBoons: nextView.activeBoons,
                    pendingBoons: nextView.pendingBoons,
                  } : null);
                } else {
                  setActiveGauntlet((prev) => prev ? { ...prev, finished: outcome } : null);
                }
              }}
            />
          </>
        )}
      </SceneFrame>
    );
  }

  // Active 1v1 / Pact Ladder fight
  if (activeDuel) {
    const master = ARENA_MASTER_MAP[activeDuel.masterId];
    const masterRealm = getRealmByIndex(master.realmIndex);
    const { firstWin, crownRequired, fullReward, newCrown } = activeDuel.terms;
    const victoryBadges = receipt ? [
      ...creditedLines(receipt),
      ...(newCrown ? ['问鼎称雄印'] : []),
    ] : [];

    const afterRank = standings.playerRank;
    const rankJumped = (firstWin || newCrown) && afterRank < activeDuel.rankBefore;
    const hasCuratedReady = receipt?.entry.openNewChoice;
    const nextAfterWin = ARENA_MASTERS.find((m) => arenaMasterUnlocked(useGameStore.getState(), m.id) && !defeatedSet.has(m.id) && m.id !== master.id);

    const awaitingCrown = crownRequired && !activeDuel.pacts.length && !daoEvidence.crownedMasters?.includes(master.id);
    const primaryVictoryAction = awaitingCrown
      ? { label: '选血契再战', onClick: () => { exitDuel(); openSheet('arena:pacts'); } }
      : hasCuratedReady
      ? { label: '开启天机择宝', onClick: () => { exitDuel(); openSheet('shell:curated'); } }
      : nextAfterWin
        ? { label: `续战 ${nextAfterWin.name}`, onClick: () => startDuel(nextAfterWin.id) }
        : undefined;

    return (
      <SceneFrame variant="arena" title="天骄论道台" status={statusBar}>
        {lessonVerdict&&<span role="status" className="sr-only" data-arena-verdict={lessonVerdict}>{lessonVerdict==='confirmed'?'首战已胜，战果已入账。':'回榜单调整，再来一场。'}</span>}
        <DuelStage
          battleKey={`${activeDuel.masterId}:${activeDuel.pacts.join(',')}:${activeDuel.runKey}`}
          createEngine={(options) => {
            encounter.current = startArenaEncounter(activeDuel.masterId, {...options, receipts:true}, activeDuel.pacts);
            const ticket=guide?.course==='arena'?mountLesson('arena',activeDuel.masterId):undefined;
            watch.current=ticket&&encounter.current?lessons.watchArena(ticket,activeDuel.masterId,encounter.current):undefined;
            return encounter.current?.duel ?? null;
          }}
          opponentName={master.name}
          opponentTitle={master.title}
          opponentTag={activeDuel.pacts.length > 0 ? `${masterRealm.name} · ${activeDuel.pacts.length}血契` : masterRealm.name}
          victoryStamp={newCrown ? '称雄' : activeDuel.pacts.length > 0 ? '破契' : '胜'}
          victoryHeadline={
            activeDuel.pacts.length > 0
              ? `血契 ×${activeDuel.pacts.length} 斩落 ${master.name}！`
              : firstWin
                ? rankJumped ? `斩落${master.name} · 跻身第 ${afterRank} 席` : `首胜 ${master.name} · 声震论道台`
                : `再胜 ${master.name}`
          }
          victorySubline={
            !receipt ? '本场明细未能核对，请查看行囊。' : awaitingCrown
              ? '携至少一条论道血契再胜，即可夺印领厚赏。'
              : activeDuel.terms.newPactRecord ? '血契金印已点亮。'
                : activeDuel.pacts.length ? '破契加赏已入囊。'
                  : fullReward ? '本世胜赏已入囊。' : '可携论道血契再战，另取破契加赏。'
          }
          victoryBadges={victoryBadges}
          newCuratedBoxes={receipt?.newBoxes}
          onResult={readResult}
          defeatTip={defeatAdvice(master, realmIndex)}
          primaryVictoryAction={primaryVictoryAction}
          allowRematchOnVictory={crownRequired || !firstWin || activeDuel.pacts.length > 0}
          exitLabel="返回论道榜"
          onRematch={() => startDuel(activeDuel.masterId, activeDuel.pacts)}
          onExit={exitDuel}
        />
      </SceneFrame>
    );
  }

  return (
    <SceneFrame
      variant="arena"
      title="论道擂台"
      status={
        <>
          <PowerBadge power={battlePower(computeDerivedStats(useGameStore.getState()))} compact />
          {statusBar}
        </>
      }
      tools={
        <div className="arena-mode-tabs" role="group" aria-label="切换擂台模式">
          <button type="button" className="ink-action" aria-pressed={mode === 'ladder'} onClick={() => setMode('ladder')}>
            排行榜挑战
          </button>
          <button type="button" className="ink-action" aria-pressed={mode === 'gauntlet'} onClick={() => setMode('gauntlet')}>
            <Swords size={13} aria-hidden="true" />连斩闯关
          </button>
        </div>
      }
    >
      {sheet === 'arena:pacts' && canUsePacts && selectedUnlocked && (
        <InkSheet id="arena:pacts" title="自选论道血契" eyebrow={selectedMaster.name}>
          <div className="v9-pact-grid">
            {ARENA_PACTS.map((pact) => (
              <button key={pact.id} type="button" className={`v9-pact-pill ${activePacts.includes(pact.id) ? 'is-on' : ''}`}
                aria-pressed={activePacts.includes(pact.id)} onClick={() => togglePact(pact.id)}>
                <strong>{pact.name}</strong><small>{pact.desc}</small>
              </button>
            ))}
          </div>
          {activePacts.length > 0 && <p className="num-tabular">
            破契加赏 · 寻仙令 {pactPreview.tokens * tokenMultiplier} 枚 · 洗练石 {pactPreview.reforgeStones} 枚 · 灵石 {formatNumber(pactPreview.stones)}
          </p>}
          <div className="sheet-actions">
            <button type="button" className="ink-primary" onClick={closeSheet}>
              {activePacts.length ? `带 ${activePacts.length} 契返回` : '返回论道榜'}
            </button>
          </div>
        </InkSheet>
      )}
      {mode === 'gauntlet' ? (
        <div className="arena-gauntlet-stage" data-local-scroll>
          <article data-surface="paper" className="arena-focus-card arena-gauntlet-card" data-local-scroll>
            <div className="arena-focus-head">
              <div className="arena-rank-seal" aria-hidden="true">
                <span>{gauntletMode === 'five' ? '五' : '无'}</span>
                <strong className="num-tabular">{gauntletMode === 'five' ? '轮' : '尽'}</strong>
                <span>斩</span>
              </div>
              <div className="arena-focus-title">
                <div className="arena-focus-badges">
                  <span className="ink-tag ink-tag-gold">{getRealmByIndex(ARENA_GAUNTLET.unlockRealm).name}开启</span>
                  <span className="ink-tag ink-tag-jade"><Heart size={11} aria-hidden="true" />每胜一轮，选一枚悟道签</span>
                  {gauntletWins > 0 && <span className="ink-tag num-tabular">本世定鼎 {gauntletWins} 轮</span>}
                </div>
                <h3>
                  {gauntletMode === 'five' ? '群英五轮定鼎赛' : '无尽攀榜'}
                  <small>连胜选签，保留气血与怒气</small>
                </h3>
              </div>
            </div>

            <div className="v9-tier-bar" role="group" aria-label="选择连斩模式">
              <button type="button" className="gear-filter-pill" aria-pressed={gauntletMode === 'five'} onClick={() => setGauntletMode('five')}>
                五轮定鼎 · 首通重赏
              </button>
              <button type="button" className="gear-filter-pill" aria-pressed={gauntletMode === 'endless'} onClick={() => setGauntletMode('endless')}>
                无尽攀榜 · 逐轮领赏
              </button>
            </div>

            <div className="gauntlet-lineup">
              {gauntletLineup.map((opp, idx) => (
                <div key={opp.id} className="gauntlet-step-card">
                  <span className="ink-tag ink-tag-gold">第 {idx + 1} 轮</span>
                  <strong>{opp.name}</strong>
                  <small>{opp.title} · {getRealmByIndex(opp.realmIndex).name}</small>
                  <div className="arena-pattern-tags">
                    {opp.patterns.slice(0, 2).map((p) => (
                      <span key={p} className={`arena-pattern-chip ${patternTone(p)}`}>{DUEL_PATTERN_LABEL[p]}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="arena-section-block arena-prize-block">
              <span className="arena-block-label"><Trophy size={13} aria-hidden="true" />定鼎赏赐</span>
              <div className="arena-prize-grid num-tabular">
                <span className="arena-prize-pill is-featured"><Sparkles size={13} aria-hidden="true" />曙光星核 · 群英旧旗</span>
                <span className="arena-prize-pill"><ItemMark id="immortalSeekTokens" size={20} interactive/>寻仙令 +{nextPayout.tokens}</span>
                <span className="arena-prize-pill"><ItemMark id="spiritStones" size={20} interactive/>灵石 +{formatNumber(nextPayout.stones)}</span>
                <span className="arena-prize-pill"><ItemMark id="reforgeStones" size={20} interactive/>洗练石 +{nextPayout.reforgeStones}</span>
                {totalGauntletWins === 0 && <span className="arena-prize-pill is-featured"><Sparkles size={13} aria-hidden="true" />首通悟道点 +3</span>}
              </div>
            </div>

            <div className="arena-cta-bar">
              <button
                type="button"
                data-guide="arena-gauntlet"
                disabled={!gauntletUnlocked}
                className={`ink-primary arena-challenge-btn ${gauntletUnlocked ? 'glow-gold-ready' : ''}`}
                onClick={() => startGauntlet(gauntletMode)}
              >
                <Swords size={17} aria-hidden="true" />
                <span>{gauntletUnlocked ? (gauntletMode === 'five' ? '启五轮定鼎' : '启无尽攀榜') : `修至${getRealmByIndex(ARENA_GAUNTLET.unlockRealm).name}开启`}</span>
              </button>
            </div>
          </article>
        </div>
      ) : (
        <div className="arena-hub-layout">
          <article data-surface="paper" className={`arena-focus-card arena-invitation ${selectedDefeated ? 'is-defeated' : 'is-target'}`}>
            <div className="arena-invitation-scroll" data-local-scroll key={selectedMaster.id}>
              <div className="arena-focus-head">
                <JourneyVignette scene="duel"/>
                <div className="arena-rank-seal" aria-hidden="true">
                  <span>{selectedMaster.tier === 'xian' ? '仙' : '第'}</span>
                  <strong className="num-tabular">{selectedRank}</strong>
                  <span>{selectedMaster.tier === 'xian' ? '绝' : '席'}</span>
                </div>
                <div className="arena-focus-title">
                  <div className="arena-focus-badges">
                    <span className="ink-tag ink-tag-gold">{selectedTierInfo.name} · {selectedRealm.name}</span>
                    <span className="ink-tag">{ARCHETYPE_LABEL[selectedMaster.style]}</span>
                    {selectedDefeated && <span className="arena-defeated-stamp">{crownRequired && !crowned ? '切磋已胜' : '本世已胜'}</span>}
                    {selectedMaster.forceAwakening && <span className="ink-tag ink-tag-gold">二阶真身</span>}
                    {crowned && <span className="ink-tag ink-tag-gold">问鼎称雄印</span>}
                    {pactBest > 0 && <span className="ink-tag ink-tag-gold">血契金印 {pactBest}/4</span>}
                  </div>
                  <h3>
                    {selectedMaster.name}
                    <small>{selectedMaster.title}</small>
                  </h3>
                </div>
              </div>

              {selectedPressure.tier > 0 && (
                <div className="arena-pressure-banner">
                  <DaoPressureBadge pressure={selectedPressure} showHint />
                </div>
              )}

              <Danger patterns={selectedMaster.patterns}/>
              <details className="arena-speech talk"><summary>与{selectedMaster.name}闲谈</summary>
                <blockquote>「{selectedPressure.taunt ?? selectedMaster.openingLine}」</blockquote>
              </details>
              {forecast && (forecast.terms.fullReward || activePacts.length>0 ? (
                <details className="arena-speech"><summary>{forecast.terms.newCrown ? '问鼎封赏' : forecast.terms.fullReward ? '首胜可得' : '破契可得'} · {Object.entries(forecast.fixed.resources).filter(([,n])=>n>0).slice(0,2).map(([id,n])=>(getItemIdentity('resource',id)?.name??'洗练石')+' +'+n).join('　') || '看详情'}</summary><div className="arena-prize-grid num-tabular">
                  {Object.entries(forecast.fixed.resources).filter(([,n])=>n>0).map(([id,n])=>
                    <span key={id}><ItemMark id={id} size={20} interactive/>{getItemIdentity('resource',id)?.name??'洗练石'} +{n}</span>)}
                  {rewardLines(forecast.fixed,false).map(line=><span key={line}>{line}</span>)}
                  {forecast.opportunity !== 'none' && <span>{forecast.opportunity === 'material' ? '器魄' :
                    forecast.opportunity==='check-linked-relic' ? '可能得到同流派法宝' : '另有机缘，以战果为准'}</span>}
                </div></details>
              ) : <p className="arena-replay-note">本世首胜赏已领。{pendingPicks>0 && '旧匣仍在。'}</p>)}

              <details className="arena-speech"><summary>看全部招式</summary>
                <div className="arena-pattern-tags">
                  {selectedMaster.patterns.map((pattern) => (
                    <span key={pattern} className={`arena-pattern-chip ${patternTone(pattern)}`}>
                      {DUEL_PATTERN_LABEL[pattern]}
                    </span>
                  ))}
                </div>
              </details>

              {crownRequired && !crowned && <p className="progression-whisper">携至少一条论道血契取胜，可落问鼎称雄印并领厚赏。</p>}
              {canUsePacts && selectedUnlocked && (
                <div className="arena-section-block">
                  <button type="button" className="ink-action" onClick={() => openSheet('arena:pacts')}>
                    <Flame size={13} aria-hidden="true" />论道血契 · {activePacts.length} 条已选
                  </button>
                </div>
              )}
            </div>
            <div className="arena-cta-bar">
              <button
                type="button"
                data-guide="arena-ladder"
                disabled={!selectedUnlocked}
                className="ink-primary arena-challenge-btn"
                onClick={() => startDuel(selectedMaster.id, activePacts)}
              >
                {selectedUnlocked ? <Swords size={17} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
                <span>
                  {!selectedUnlocked
                    ? `未揭榜 · ${selectedTierInfo.name}`
                    : activePacts.length > 0
                      ? `签 ${activePacts.length} 契登台`
                      : selectedDefeated ? '再度切磋' : '登台论道'}
                </span>
              </button>
              <p className="arena-cta-hint">
                {!selectedUnlocked
                  ? selectedTierInfo.unlockHint
                  : isOverRealm
                    ? '此敌高出当前境界，可先归山淬体升星再战。'
                    : <><span className="duel-touch-hint">拖动走位 · 看准敌招弹反，也可开启托管</span>
                      <span className="duel-key-hint">飞剑自动出击 · Q 战技 · E 弹反 · Shift 闪避 · 空格放神通</span></>}
              </p>
            </div>
          </article>

          <aside data-surface="lacquer" className="arena-roster-pane" aria-label="江湖三榜与仙榜">
            <div className="arena-roster-head">
              <div className="v9-tier-bar" role="group" aria-label="切换榜单">
                {ARENA_TIERS.map((tier) => {
                  const open = arenaTierUnlocked(tierState, tier.id);
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      className="gear-filter-pill"
                      aria-pressed={tierTab === tier.id}
                      onClick={() => selectTier(tier.id)}
                    >
                      {!open && <Lock size={11} aria-hidden="true" />}{tier.name}
                    </button>
                  );
                })}
              </div>
              <span className="num-tabular">已胜 {tierMasters.filter(({ id }) => defeatedSet.has(id)).length}/{tierMasters.length}</span>
            </div>
            {!arenaTierUnlocked(tierState, tierTab) && (
              <p className="v9-depth-note arena-roster-note">
                {ARENA_TIERS.find((t) => t.id === tierTab)?.unlockHint}
              </p>
            )}
            <div key={tierTab} className="arena-roster-list" data-local-scroll>
              {tierMasters.map((master) => {
                const isDefeated = defeatedSet.has(master.id);
                const isSelected = master.id === selectedMaster.id;
                const unlocked = arenaMasterUnlocked(tierState, master.id);
                const hasCrown = daoEvidence.crownedMasters?.includes(master.id);
                const needsCrown = requiresCrownPact(master.id);
                const bestPact = arenaPactClears?.[master.id] ?? 0;
                const prize = !needsCrown && !isDefeated ? prizeLabel(master.reward.prize) : null;
                const realm = getRealmByIndex(master.realmIndex);
                const rank = rankById[master.id];
                const rowPressure = daoPressure(master.daoPressureTier ?? 0, karma);

                return (
                  <button
                    key={master.id}
                    data-arena-id={master.id}
                    type="button"
                    className={`arena-roster-row ${isSelected ? 'is-selected' : ''} ${isDefeated ? 'is-defeated' : ''}`}
                    onClick={() => { setSelectedId(master.id); setSelectedPacts([]); }}
                    aria-current={isSelected ? 'true' : undefined}
                  >
                    <span className="arena-roster-rank num-tabular">{master.tier === 'xian' ? `仙${rank}` : `第${rank}`}</span>
                    <div className="arena-roster-copy">
                      <div className="arena-roster-name-line">
                        <strong>{master.name}</strong>
                        <small>{master.title}</small>
                        {bestPact > 0 && <span className="ink-tag ink-tag-gold num-tabular">契{bestPact}</span>}
                        {rowPressure.tier > 0 && <DaoPressureBadge pressure={rowPressure} compact />}
                      </div>
                      <div className="arena-roster-meta">
                        <span>{realm.name}</span>
                        {prize && <em className="arena-roster-prize">赠 {prize}</em>}
                      </div>
                    </div>
                    {!unlocked ? (
                      <span className="arena-row-stamp"><Lock size={11} aria-hidden="true" /></span>
                    ) : isDefeated ? (
                      <span className="arena-row-stamp">{hasCrown ? '称雄' : needsCrown ? '试胜' : '已胜'}</span>
                    ) : (
                      <span className="arena-row-next">可战</span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </SceneFrame>
  );
}
