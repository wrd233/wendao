import { basePillSurplus } from '../../engine/sinkEngine';
import { PILL_MAP } from '../../data/pills';
import { sectFoundingCost } from '../../engine/sectEngine';
import { sectExpeditionUnlocked, sectFoundingUnlocked } from '../../engine/progressionUnlocks';
import { DaoGate } from '../layout/SingularityEntry';
import { lazy, Suspense, useState } from 'react';
import { Crown, Flame, Mountain, ShieldAlert, Swords, UsersRound } from 'lucide-react';
import {
  DISCIPLE_REALMS,
  FAITH_CAP,
  SPIRIT_VEINS,
  VEIN_MAP,
  type SpiritVein,
} from '../../data/sect';
import { CURIO_MAP } from '../../data/curios';
import { daoAuthorities, type REGULAR_RTS_MAPS, type RtsMapId } from '../../data/sectRts';
import { RIVAL_BY_ID, type RtsRivalStageId } from '../../data/sectRivals';
import { RTS_DRILLS, type RtsDrillId } from '../../data/sectRtsDrills';
import { buildSectRtsContext, canPersonallyContestVein, hasVeinChallenge, SECT_RTS_FIRST_CLEAR, type SectRtsLaunchConfig } from '../../engine/sectRtsBridge';
import { daoTier } from '../../engine/daoLadderEngine';
import { canStartSectTournament } from '../../engine/sectTournamentEngine';
import type { DuelOpponent } from '../../engine/combat/duelPatterns';
import { computeDerivedStats } from '../../engine/modifierEngine';
import {
  availableVein,
  canManifestAtVein,
  innerDiscipleLimit,
  innerDisciples,
  isInnerDisciple,
  manifestationCost,
  manifestationPower,
  outerDisciples,
  sectDefenseReward,
  sectInvasionOpponent,
  totalDiscipleLimit,
} from '../../engine/sectEngine';
import { useGameStore } from '../../store/useGameStore';
import { formatDuration, formatNumber } from '../../utils/format';
import { DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph } from '../visuals/InkGlyph';
import { SheetItem } from '../visuals/ItemTile';
import { SpiritVeinMap } from '../visuals/SpiritVeinMap';
import { DiscipleSeals, SectBattleTabs, SectTournamentSheet } from './SectTournamentSheet';
import { SectDiscipleDetailContent, SectDisciplesHallContent } from './SectDiscipleSheets';
import { SectLegacySheet } from './SectLegacySheet';
import { DrillsFiveTrialsContent, EnemyIntelCard, RivalsChronicleContent, ThreeLayerRoster } from './SectRtsBriefing';
import { sectWatch } from '../sect/sectWatch';
import sectPanelStyles from './sectPanel.css?inline';

interface ActiveDefense {
  runKey: number;
  invader: DuelOpponent;
  veinName: string;
  veinTier: SpiritVein['tier'];
}

const VEIN_TIER_LABEL = { 1: '一阶 · 近山凡脉', 2: '二阶 · 九州灵脉', 3: '三阶 · 仙阶宝脉', 4: '四阶 · 争霸祖脉' } as const;
const StoryHub = lazy(() => import('../chronicle/StoryHub'));
const SectRtsStage = lazy(() => import('../sect/SectRtsStage'));

export function SectPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [name, setName] = useState('问鼎宗');
  const [selectedGuard, setSelectedGuard] = useState(0);
  const [activeDefense, setActiveDefense] = useState<ActiveDefense | null>(null);
  const [commanderId, setCommanderId] = useState(0);
  const [deputyId, setDeputyId] = useState<string>();
  const [rivalId, setRivalId] = useState<RtsRivalStageId>('chixiao_1');
  const [drillId, setDrillId] = useState(RTS_DRILLS[0].mapId);
  const [activeRts, setActiveRts] = useState<SectRtsLaunchConfig | null>(null);
  const [rtsRound, setRtsRound] = useState(0);

  const stats = computeDerivedStats(state);
  const foundingCost = sectFoundingCost(state);
  const { sect } = state;
  const watch = sect.name ? sectWatch(state) : null;
  const expedition = sect.expedition;
  const innerList = innerDisciples(state);
  const outerList = outerDisciples(state);
  const innerLimit = innerDiscipleLimit(state);
  const totalLimit = totalDiscipleLimit(state);
  const rosterForBattle = innerList.length > 0 ? innerList : sect.disciples;
  const idle = rosterForBattle.filter(({ id }) => id !== expedition?.discipleId);
  const guards = idle.filter((disciple) => disciple.job === 'guard');
  const guardId = guards.some((disciple) => disciple.id === selectedGuard) ? selectedGuard : guards[0]?.id ?? 0;
  const enemy = expedition && VEIN_MAP[expedition.veinId];
  const invasion = state.sectInvasion;
  const invader = sectInvasionOpponent(state);
  const invadedVein = invasion && VEIN_MAP[invasion.veinId];
  const chief = sect.disciples.find((d) => d.id === state.chiefDiscipleId);

  const chosenVein = sheet?.startsWith('sect:vein:') ? VEIN_MAP[sheet.slice('sect:vein:'.length)] : undefined;
  const chosenHeld = !!chosenVein && sect.controlledVeins.includes(chosenVein.id);
  const chosenDeployed = !!chosenVein && expedition?.veinId === chosenVein.id;
  const commander = idle.find(({ id }) => id === commanderId) ?? idle[0];
  const contestable = !!chosenVein && canPersonallyContestVein(state, chosenVein.id);
  const parley = !!chosenVein && !chosenHeld && hasVeinChallenge(chosenVein.id);
  const sectTier = daoTier(state, 'sect_court');
  const deputy = daoAuthorities(sectTier).allowDeputy && state.sectSteles.some(({ id }) => id === deputyId) ? deputyId : undefined;
  const conquest = chosenVein && commander && contestable ? buildSectRtsContext(state, commander.id, chosenVein.id, 'conquest', stats, deputy) : null;
  const defense = sheet === 'sect:defense' && invadedVein && commander
    ? buildSectRtsContext(state, commander.id, invadedVein.id, 'defense', stats, deputy) : null;
  const defenseReward = invadedVein && sectDefenseReward(state.sectDefenseWins, invadedVein.tier);
  const firstClear = chosenVein && !state.sectRts.firstClearedVeins.includes(chosenVein.id)
    ? SECT_RTS_FIRST_CLEAR[chosenVein.id as keyof typeof REGULAR_RTS_MAPS] : null;
  const chosenDisciple =
    sheet === 'sect:first-disciple'
      ? (innerList[0] ?? sect.disciples[0])
      : sheet?.startsWith('sect:disciple:')
        ? sect.disciples.find((item) => item.id === Number(sheet.slice('sect:disciple:'.length)))
        : undefined;
  const avatarReady = canManifestAtVein(state, stats);
  const rivalLaunch = commander && sheet === 'sect:rivals' ? buildSectRtsContext(state, commander.id, rivalId, 'rival', stats, deputy) : null;
  const drillLaunch = commander && sheet === 'sect:rts-drills' ? buildSectRtsContext(state, commander.id, drillId, 'drill', stats) : null;
  const playingMeet = state.sectTournament?.status === 'active';
  const meetName = state.sectTournament?.kind === 'challenge' ? '「灵脉约战」' : '「九州宗门大比」';
  const commonRtsBlocker: { text: string; actionLabel?: string; targetSheet?: `sect:${string}` } | null =
    state.realmIndex < 6
      ? { text: '须达化神境方可亲临督战。' }
      : playingMeet
        ? { text: `当前有未结赛的${meetName}，须先结赛方可出战。`, actionLabel: '前往结赛', targetSheet: 'sect:tournament' }
        : !sect.disciples.length
          ? { text: '山门尚未招纳弟子，须先前往弟子堂招徒挂帅。', actionLabel: '前往弟子堂', targetSheet: 'sect:disciples' }
          : !commander
            ? { text: '全部弟子均已外出出征，须留一名空闲弟子挂帅。', actionLabel: '查看出征', targetSheet: 'sect:expedition' }
            : null;
  const conquestBlocker = (() => {
    if (!chosenVein || conquest) return null;
    if (commonRtsBlocker) return commonRtsBlocker;
    if (chosenVein.tier >= 2 && !sectExpeditionUnlocked(state)) {
      return { text: '二阶及以上灵脉须先证得「宗道二阶 · 开山立庭」。' };
    }
    if (!chosenHeld && !availableVein(state, chosenVein.id)) {
      const missing = chosenVein.prerequisite
        .filter((id) => !sect.controlledVeins.includes(id))
        .map((id) => VEIN_MAP[id].name);
      return {
        text: missing.length > 0
          ? `前路未通：须先攻占「${missing.join('、')}」。`
          : '此灵脉暂不可亲临争夺。',
      };
    }
    return { text: '当前暂不满足亲临夺脉条件。' };
  })();
  const defenseBlocker = !defense ? (commonRtsBlocker ?? { text: '当前暂不满足亲临守山条件。' }) : null;

  function beginRts(launch: SectRtsLaunchConfig) {
    closeSheet();
    setActiveRts(launch);
  }

  function startDrillById(targetDrillId: RtsDrillId) {
    const latest = useGameStore.getState();
    const availableDisciple = latest.sect.disciples.find(({ id }) => id !== latest.sect.expedition?.discipleId) ?? latest.sect.disciples[0];
    if (!availableDisciple) return;
    const next = buildSectRtsContext(latest, availableDisciple.id, targetDrillId, 'drill');
    if (next) {
      setDrillId(targetDrillId);
      setRtsRound((round) => round + 1);
      setActiveRts(next);
    }
  }

  if (activeRts) {
    return <Suspense fallback={<p className="ink-panel panel-loading" role="status">战场展开中…</p>}>
      <SectRtsStage key={rtsRound} formal={{
        launch: activeRts,
        onRetry: () => {
          const retry = buildSectRtsContext(useGameStore.getState(), activeRts.discipleId, activeRts.veinId, activeRts.mode, undefined, activeRts.deputyId);
          if (retry) { setRtsRound((round) => round + 1); setActiveRts(retry); }
        },
        onStartDrill: startDrillById,
        onExit: () => {
          setActiveRts(null);
          const anchor = activeRts.mode === 'rival' ? 'sect-rivals-entry' : activeRts.mode === 'drill' ? 'sect-rts-drills-entry'
            : `sect-node-${activeRts.veinId}`;
          requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-guide="${anchor}"]`)?.focus());
        },
      }} />
    </Suspense>;
  }

  if (activeDefense) {
    const { runKey, invader, veinName, veinTier } = activeDefense;
    return (
      <SceneFrame
        variant="sect"
        title={`守山决战 · ${veinName}`}
        status={<span className="ink-tag ink-tag-crimson">外宗来犯</span>}
      >
        <DuelStage
          battleKey={`${invader.id}-${runKey}`}
          createEngine={(options) => useGameStore.getState().createSectDefenseDuel(options)}
          opponentName={invader.name}
          opponentTitle={veinName}
          victoryStamp="镇山"
          victoryHeadline="击退外宗来犯"
          victorySubline="山门灵脉安然无恙，护宗威名远播九州。"
          victoryBadges={['宗门奇珍', '悟道点 +1', `灵石 +${formatNumber(1400 * veinTier)}`]}
          defeatTip="归山调整阵法、任命首席护法或强化法宝后再行迎战。"
          exitLabel="回到山门"
          onRematch={() => setActiveDefense({ ...activeDefense, runKey: runKey + 1 })}
          onExit={() => setActiveDefense(null)}
        />
      </SceneFrame>
    );
  }

  return (
    <SceneFrame
      variant="sect"
      title={sect.name ?? '开宗立派'}
      status={sect.name && <span className="ink-tag ink-tag-gold">
        <Flame size={14} aria-hidden="true" />香火 {formatNumber(sect.faith)}
      </span>}
      tools={
        <>
          <button type="button" className="ink-action" data-story="sect-lamp" style={{ minHeight: 44 }} onClick={() => openSheet('sect:letters')}>亲传弟子</button>
          {sect.name && <>
            {sect.disciples.length > 0 && <button className="ink-action" onClick={() => openSheet('sect:pill-tribute')}>丹堂供奉</button>}
            <button type="button" className="ink-action" onClick={() => openSheet('sect:disciples')}>
              <UsersRound size={15} aria-hidden="true" />真传 {innerList.length}/{innerLimit}{outerList.length > 0 ? ` · 外${outerList.length}` : ''}
            </button>
            <button type="button" className="ink-action" onClick={() => openSheet('sect:income')}>
              <Mountain size={15} aria-hidden="true" />灵脉 {sect.controlledVeins.length}/{SPIRIT_VEINS.length}
            </button>
            {(sectTier >= 3 || playingMeet) && <button type="button" className="ink-action" onClick={() => openSheet('sect:tournament')}>
              {playingMeet && state.sectTournament?.kind === 'challenge' ? '继续灵脉约战' : '九州宗门大比'}
            </button>}
            {(sectTier >= 4 || state.sectSteles.length > 0) && <button type="button" className="ink-action"
              onClick={() => openSheet('sect:legacy')}>祖庭英灵谱</button>}
            {invader && (
              <button type="button" className="ink-seal glow-gold-ready" onClick={() => openSheet('sect:defense')}>
                <Swords size={15} aria-hidden="true" />守山迎战
              </button>
            )}
            {expedition && (
              <button
                type="button"
                className={`ink-action ${avatarReady && !invader ? 'glow-gold-ready' : ''}`}
                onClick={() => openSheet('sect:expedition')}
              >
                <Crown size={15} aria-hidden="true" />{expedition.contested ? '法相降临' : '出征中'}
              </button>
            )}
          </>}
          {sect.name && <>
            <button type="button" className="ink-action" data-guide="sect-rivals-entry" onClick={() => openSheet('sect:rivals')}>九州宗门录</button>
            <button type="button" className="ink-action" data-guide="sect-rts-drills-entry" onClick={() => openSheet('sect:rts-drills')}>兵法五试</button>
          </>}
          <a className="ink-action sect-sandbox-link" href="?sandbox=sect-rts" target="_blank" rel="noopener">独立演武</a>
        </>
      }
    >
      <style href="sect-panel" precedence="scene">{sectPanelStyles}</style>
      {sheet === 'sect:letters' && <Suspense fallback={null}><StoryHub /></Suspense>}
      {!watch ? (
        <div className="sect-foundation">
          <InkGlyph kind="peak" tone="gold" />
          {!sectFoundingUnlocked(state) ? <div data-guide="sect-found"><DaoGate id="sect_court" tier={1} /></div>
            : <form onSubmit={(event) => { event.preventDefault(); state.establishSect(name); }}>
            <label data-guide="sect-found" className="sheet-field">
              山门名号 · 立宗后招真传，择灵脉
              <input className="ink-select" value={name} maxLength={16} onChange={(event) => setName(event.target.value)} />
            </label>
            <button type="submit" className="ink-primary" disabled={!name.trim() || state.spiritStones < foundingCost}>
              开山立宗 · {foundingCost ? `${formatNumber(foundingCost)} 灵石` : '真证免灵石'}
            </button>
          </form>}
        </div>
      ) : (
        <div className="sect-atlas">
          <div className="sect-atlas-head">
            <h3>山门舆图</h3>
            <button className="sect-missive" type="button" data-urgent={watch.urgent}
              data-sect-watch={watch.sheet} onClick={() => openSheet(watch.sheet)}>
              <span aria-hidden="true">{watch.seal}</span>
              <strong>{watch.title}</strong>
              <b>{watch.action} ›</b>
            </button>
            <span className="sect-atlas-legend"><i /> 已据 <i /> 可争 <i /> 告急</span>
          </div>
          <div className="sect-map-stage" data-local-scroll>
            <SpiritVeinMap
              sect={sect}
              selected={chosenVein?.id ?? watch.veinId ?? ''}
              invadedVeinId={invader ? invasion?.veinId : undefined}
              canContest={(id) => canPersonallyContestVein(state, id)}
              onSelect={(id) => {
                if (invader && invasion?.veinId === id) openSheet('sect:defense');
                else if (expedition?.veinId === id) openSheet('sect:expedition');
                else openSheet(`sect:vein:${id}`);
              }}
            />
          </div>
        </div>
      )}
      {sheet === 'sect:tournament' && <SectTournamentSheet id={sheet} />}
      {sheet === 'sect:legacy' && <SectLegacySheet id={sheet} />}

      {sheet === 'sect:disciples' && (
        <InkSheet
          id="sect:disciples"
          title="宗门弟子堂"
          eyebrow={`真传 ${innerList.length}/${innerLimit} · 总门人 ${sect.disciples.length}/${totalLimit}${chief ? ` · 首席 ${chief.name}` : ''}`}
        >
          {!sect.disciples.length && <p>先收一位真传。亲临可任选一人挂帅，遣徒须派往护宗战堂。</p>}
          <SectDisciplesHallContent
            guideAnchor={guide?.anchor}
            onOpenDisciple={(id) => openSheet(`sect:disciple:${id}`)}
            onCloseAfterRecruit={closeSheet}
          />
        </InkSheet>
      )}

      {sheet && chosenDisciple && (
        <InkSheet
          id={sheet}
          title={chosenDisciple.name}
          eyebrow={`${isInnerDisciple(chosenDisciple) ? '内门真传' : '外门执事'} · ${DISCIPLE_REALMS[chosenDisciple.rank - 1]}${state.chiefDiscipleId === chosenDisciple.id ? ' · 首席护法' : ''}`}
        >
          <SectDiscipleDetailContent
            disciple={chosenDisciple}
            sheetId={sheet}
            guideAnchor={guide?.anchor}
            onBackToHall={() => openSheet('sect:disciples')}
            onCloseAfterJob={closeSheet}
          />
        </InkSheet>
      )}

      {sheet === 'sect:rivals' && (
        <InkSheet id="sect:rivals" title="九州宗门录" eyebrow={`已破宗 ${state.sectRts.clearedRivalSects.length}/7 · 破关 ${state.sectRts.clearedRivalStages.length}/21`}>
          <RivalsChronicleContent
            state={state}
            sectTier={sectTier}
            rivalId={rivalId}
            commander={commander}
            deputyId={deputy}
            rivalLaunch={rivalLaunch}
            onSelectStage={setRivalId}
            onChooseCommander={setCommanderId}
            onChooseDeputy={setDeputyId}
            onStartBattle={beginRts}
            blocker={commonRtsBlocker}
            onOpenSheet={openSheet}
          />
        </InkSheet>
      )}

      {sheet === 'sect:rts-drills' && (
        <InkSheet id="sect:rts-drills" title="兵法残局 · 演武五试" eyebrow={`已通 ${state.sectRts.clearedDrills.length}/${RTS_DRILLS.length} 试`}>
          <DrillsFiveTrialsContent
            state={state}
            drillId={drillId}
            drillLaunch={drillLaunch}
            onSelectDrill={setDrillId}
            onStartDrill={beginRts}
            blocker={commonRtsBlocker}
            onOpenSheet={openSheet}
          />
        </InkSheet>
      )}

      {sheet === 'sect:defense' && invader && invadedVein && defenseReward && (
        <InkSheet id="sect:defense" title={invader.name} eyebrow={`外宗来犯 · ${invadedVein.name}`}>
          <SectBattleTabs labels={['守山夺脉战', '老祖擂台战']} personal={<>
            <EnemyIntelCard
              launch={defense}
              playerTier={sectTier}
              mapId={invadedVein.id as RtsMapId}
              mode="defense"
              adviceOverride={defense?.builds.enemy.sectId
                ? `「${RIVAL_BY_ID[defense.builds.enemy.sectId].opening}」 ${RIVAL_BY_ID[defense.builds.enemy.sectId].advice}`
                : undefined}
            />
            <p className="sect-battle-reward">守山胜赏
              {!state.ownedCurios.includes(defenseReward.curio) && ` · 奇珍 · ${CURIO_MAP[defenseReward.curio].name}`}
              {' · '}悟道点 +{defenseReward.points} · 灵石 +{formatNumber(defenseReward.stones)}
            </p>
            <ThreeLayerRoster
              disciples={rosterForBattle}
              deployedId={expedition?.discipleId}
              chosen={commander}
              launch={defense}
              mapId={invadedVein.id as RtsMapId}
              sectTier={sectTier}
              steles={state.sectSteles}
              deputyId={deputy}
              onChooseCommander={setCommanderId}
              onChooseDeputy={setDeputyId}
              state={state}
              onOpenSheet={openSheet}
            />
            {defenseBlocker && (
              <p className="sect-launch-blocker" role="status">
                <span>{defenseBlocker.text}</span>
                {defenseBlocker.actionLabel && defenseBlocker.targetSheet && (
                  <button type="button" className="ink-action" onClick={() => openSheet(defenseBlocker.targetSheet!)}>
                    {defenseBlocker.actionLabel}
                  </button>
                )}
              </p>
            )}
            <div className="sheet-actions sect-battle-orders">
              <button type="button" className="ink-primary" disabled={!defense}
                data-guide="sect-defense" onClick={() => { if (defense) beginRts(defense); }}>亲临守山</button>
            </div>
          </>} alternate={<>
            <p>「{invader.openingLine}」</p>
            <ul className="sheet-list">
              {invader.patterns.map((pattern) => (
                <li key={pattern}><ShieldAlert size={13} aria-hidden="true" /> {DUEL_PATTERN_LABEL[pattern]}</li>
              ))}
            </ul>
            <div className="sheet-actions">
              <button type="button" className="ink-primary" onClick={() => {
                closeSheet();
                setActiveDefense({ runKey: 1, invader, veinName: invadedVein.name, veinTier: invadedVein.tier });
              }}><Swords size={14} aria-hidden="true" />老祖亲临擂台</button>
            </div>
          </>} />
        </InkSheet>
      )}

      {sheet && chosenVein && (
        <InkSheet
          id={sheet}
          title={chosenVein.name}
          eyebrow={`${VEIN_TIER_LABEL[chosenVein.tier]} · ${chosenHeld ? '宗门领地' : '待争夺'}`}
        >
          {chosenHeld && !contestable ? <>
            <SheetItem glyph={{ kind: 'peak', tone: 'gold' }}><p>{chosenVein.description}</p></SheetItem>
            <dl className="sheet-metrics">
              <div><dt>香火</dt><dd>+{Number((chosenVein.faithRate * 60).toFixed(1))}/分</dd></div>
              <div><dt>灵石</dt><dd>+{Number((chosenVein.stonesRate * 60).toFixed(1))}/分</dd></div>
            </dl>
          </> : <SectBattleTabs key={sheet} labels={['亲临夺脉', '遣徒出征']} personal={<>
            <EnemyIntelCard
              launch={conquest}
              playerTier={sectTier}
              mapId={chosenVein.id as RtsMapId}
              mode="conquest"
            />
            <p className="sect-battle-note">{chosenHeld ? '此脉已归山门，亲征可补首胜。' : '胜则据脉，败亦无损。'}</p>
            {firstClear && <p className="sect-battle-reward">亲征首胜：香火 +{formatNumber(firstClear.faith)}
              {firstClear.stones && ` · 灵石 +${formatNumber(firstClear.stones)}`}
              {firstClear.points && ` · 悟道点 +${firstClear.points}`}
              {firstClear.curio && ` · 奇珍 · ${CURIO_MAP[firstClear.curio].name}`}</p>}
            <ThreeLayerRoster
              disciples={rosterForBattle}
              deployedId={expedition?.discipleId}
              chosen={commander}
              launch={conquest}
              mapId={chosenVein.id as RtsMapId}
              sectTier={sectTier}
              steles={state.sectSteles}
              deputyId={deputy}
              onChooseCommander={setCommanderId}
              onChooseDeputy={setDeputyId}
              state={state}
              onOpenSheet={openSheet}
            />
            {conquestBlocker && (
              <p className="sect-launch-blocker" role="status">
                <span>{conquestBlocker.text}</span>
                {conquestBlocker.actionLabel && conquestBlocker.targetSheet && (
                  <button type="button" className="ink-action" onClick={() => openSheet(conquestBlocker.targetSheet!)}>
                    {conquestBlocker.actionLabel}
                  </button>
                )}
              </p>
            )}
            <div className="sheet-actions sect-battle-orders">
              <button type="button" className="ink-primary" data-guide={`sect-vein-${chosenVein.id}`} disabled={!conquest}
                onClick={() => { if (conquest) beginRts(conquest); }}>{conquest?.duration === 60 ? '强攻 60 秒' : parley ? '亲临强攻' : '亲临夺脉'}</button>
              {parley && <button className="ink-action" disabled={!canStartSectTournament(state, 'challenge', chosenVein.id)}
                onClick={() => { if (state.startSectMeet('challenge', chosenVein.id)) openSheet('sect:tournament'); }}>单人约战</button>}
              <button type="button" className="ink-action" onClick={() => openSheet('sect:rts-drills')}>演武五试</button>
            </div>
          </>} alternate={<>
            <dl className="sheet-metrics">
              <div><dt>守关战力</dt><dd>{chosenVein.defense}</dd></div>
              <div><dt>香火</dt><dd>+{Number((chosenVein.faithRate * 60).toFixed(1))}/分</dd></div>
              <div><dt>灵石</dt><dd>+{Number((chosenVein.stonesRate * 60).toFixed(1))}/分</dd></div>
            </dl>
            {guards.length > 0 ? (
              <DiscipleSeals label="领命弟子" disciples={guards} chosenId={guardId} onChoose={setSelectedGuard} showPower />
            ) : <p>遣徒自动出征需 1 名空闲「护宗战堂」弟子，可前往弟子堂指派，或切至「亲临夺脉」任选弟子挂帅。</p>}
            <div className="sheet-actions">
              <button type="button" className="ink-primary"
                disabled={!availableVein(state, chosenVein.id) || !!expedition || guardId === 0}
                onClick={() => { state.dispatchVeinExpedition(chosenVein.id, guardId); closeSheet(); }}>
                遣徒出征 · {chosenVein.seconds / 60}分
              </button>
              {chosenDeployed && <button type="button" className="ink-action" onClick={() => openSheet('sect:expedition')}>出征战况</button>}
              {guards.length === 0 && <button type="button" className="ink-action" onClick={() => openSheet('sect:disciples')}>前往弟子堂</button>}
            </div>
          </>} />}
          {!chosenHeld && !availableVein(state, chosenVein.id) && chosenVein.prerequisite.length > 0 &&
            <p>前路 · {chosenVein.prerequisite.map((id) => VEIN_MAP[id].name).join('、')}</p>}
          {chosenVein.tier >= 2 && !sectExpeditionUnlocked(state) && <DaoGate id="sect_court" tier={2} />}
        </InkSheet>
      )}

      {sheet === 'sect:expedition' && state.rescueEvent?.source === 'sect' && (
        <InkSheet id="sect:expedition" title="禁地遇险">
          <p>弟子求援，劫修正守在{VEIN_MAP[state.rescueEvent.veinId].name}关口。</p>
          <button type="button" className="ink-primary" onClick={() => openSheet('shell:rescue-duel')}>老祖救场</button>
        </InkSheet>
      )}

      {sheet === 'sect:expedition' && state.rescueEvent?.source !== 'sect' && (
        <InkSheet id="sect:expedition" title={enemy?.name ?? '出征战况'} eyebrow={expedition?.contested ? '强敌拦路' : '宗门出征'}>
          {expedition && enemy ? (
            <>
              {expedition.contested ? (
                <dl className="sheet-metrics">
                  <div><dt>法相战力</dt><dd>{manifestationPower(state, stats)} / {enemy.defense}</dd></div>
                  <div><dt>神识需求</dt><dd>{enemy.spiritMin}</dd></div>
                  <div><dt>灵气消耗</dt><dd>{formatNumber(manifestationCost(state))}</dd></div>
                </dl>
              ) : (
                <p>余 {formatDuration(Math.ceil(expedition.remainingSec))}</p>
              )}
              <div className="sheet-actions" data-guide={expedition.contested ? 'sect-manifest' : undefined}>
                {expedition.contested && (
                  <button
                    type="button"
                    className="ink-primary"
                    disabled={!avatarReady}
                    onClick={() => { state.manifestSectAvatar(); closeSheet(); }}
                  >
                    法相降临
                  </button>
                )}
                <button type="button" className="ink-action" onClick={() => openSheet(`sect:vein:${enemy.id}`)}>另择主帅</button>
                <button type="button" className="ink-action" onClick={() => { state.withdrawSectExpedition(); closeSheet(); }}>
                  召回弟子
                </button>
              </div>
            </>
          ) : (
            <p>弟子已归山。</p>
          )}
        </InkSheet>
      )}

      {sheet === 'sect:pill-tribute' && <InkSheet id="sect:pill-tribute" title="丹堂供奉" eyebrow="每十枚一份 · 同种丹保留二十枚 · 满 800 修为：夺脉祖庭 +4 兵、产兵 +6%">
        {rosterForBattle.map((member) => {
          const tr = Math.min(800, state.discipleTraining[member.id] ?? 0);
          return <section className="sink-preview" key={member.id}>
            <h3>
              {member.name} · 修为 {tr}/800
              <small style={{ marginLeft: 8, opacity: 0.8 }}>（夺脉：祖庭 +{Math.floor(tr / 200)} 兵 / 产兵 +{Number(((tr / 100) * 0.75).toFixed(1))}%）</small>
            </h3>
            <div className="sheet-actions">
              {Object.keys(state.pills).filter((id) => basePillSurplus(state, id) >= 10).map((id) =>
                <button className="ink-action" key={id} onClick={() => state.tributeBasePills(id, member.id)}>{PILL_MAP[id].name} · 供奉盈余</button>)}
            </div>
          </section>;
        })}
        {!Object.keys(state.pills).some((id) => basePillSurplus(state, id) >= 10) && <p>余丹至少十枚可供奉。</p>}
      </InkSheet>}
      {sheet === 'sect:income' && (
        <InkSheet id="sect:income" title="宗门供奉" eyebrow={`已胜守山 ${state.sectDefenseWins} 次`}>
          <dl className="sheet-metrics">
            <div><dt>香火愿力</dt><dd>{formatNumber(sect.faith)} / {formatNumber(FAITH_CAP)}</dd></div>
            <div><dt>灵脉供奉</dt><dd>+{formatNumber(sect.controlledVeins.reduce((total, id) => total + VEIN_MAP[id].faithRate * 60, 0))}/分</dd></div>
            <div><dt>护宗合击</dt><dd>{formatNumber(stats.sectFormationDps)} 真伤/秒</dd></div>
          </dl>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
