import { Check, LockKeyhole, Shield, Sparkles, Swords } from 'lucide-react';
import { JadeControl } from '../system';
import { CURIO_MAP } from '../../data/curios';
import { DISCIPLE_REALMS, DISCIPLE_TRAITS, SPIRIT_ROOTS, VEIN_MAP } from '../../data/sect';
import {
  RTS_DOCTRINES,
  RTS_SECT_SEALS,
  RTS_TRAITS,
  daoAuthorities,
  rtsMap,
  type RtsMapId,
  type RtsRoot,
  type RtsTrait,
} from '../../data/sectRts';
import { rtsRelicSoul } from '../../data/sectRtsRelics';
import { RIVALS, RIVAL_BY_ID, RIVAL_STAGE_BY_ID, VEIN_RTS_OPPONENTS, type RtsRivalStageId } from '../../data/sectRivals';
import { RTS_DRILLS, type RtsDrillId } from '../../data/sectRtsDrills';
import { innerDisciples } from '../../engine/sectEngine';
import { canChallengeRival, RTS_FAITH_THRESHOLD, type SectRtsLaunchConfig } from '../../engine/sectRtsBridge';
import { resolveRtsBuild } from '../../engine/sectRtsBuild';
import type { GameState } from '../../types/game';
import type { Disciple, SectStele } from '../../types/longLife';
import { formatNumber } from '../../utils/format';
import {
  DEPUTY_AURA_TEXT,
  DOCTRINE_DETAIL,
  DRILL_PRESENTATION,
  RIVAL_SHORT_NAMES,
  RIVAL_STAGE_TITLES,
  VEIN_ADVICE,
  daoTierBadge,
  describeMapMutators,
  describeRelicEffect,
  describeSupplyEffect,
} from '../sect/sectRtsPresentation';
import { VeinBattleSketch } from '../sect/VeinBattleSketch';
import { DiscipleSeals } from './SectTournamentSheet';

export const COMMANDER_BRIEF: Record<RtsRoot, readonly [string, string]> = {
  fire: ['疾攻破城 · 全军移速 +16%', '炎锋45 加速破城 · 焚城100 削敌驻军'],
  metal: ['多路合围 · 合围伤害 1.45 倍', '破甲45 停塔失防 · 万剑100 各营 +8 兵'],
  earth: ['固守营建 · 升阶与重铸省兵 22%', '金钟45 无敌 6 秒 · 移山100 免费升阶'],
  water: ['控场反制 · 己方守御 +12%', '玄冰45 冻结敌点 · 沧澜100 损敌并减速'],
  wood: ['兵源消耗 · 兵营产兵 +10%', '催生45 产兵翻倍 · 枯荣100 召回死兵'],
};

export function EnemyIntelCard({
  launch,
  playerTier,
  mapId,
  mode,
  adviceOverride,
}: {
  launch: SectRtsLaunchConfig | null;
  playerTier: number;
  mapId: RtsMapId;
  mode: 'conquest' | 'defense' | 'rival';
  adviceOverride?: string;
}) {
  const enemy = launch?.builds.enemy;
  const rival = launch?.builds.rival;
  const stageEntry = RIVAL_STAGE_BY_ID[mapId as RtsRivalStageId];
  const veinOpponent = VEIN_RTS_OPPONENTS[mapId as keyof typeof VEIN_RTS_OPPONENTS];
  const fallbackProfile = stageEntry?.profile ?? (veinOpponent ? RIVAL_BY_ID[veinOpponent[0]] : undefined);
  const profile = enemy?.sectId ? RIVAL_BY_ID[enemy.sectId] : fallbackProfile;
  const enemyTier = enemy?.daoTier ?? stageEntry?.stage.daoTier ?? veinOpponent?.[1] ?? 1;
  const enemyDoctrine = enemy?.doctrine ?? profile?.doctrine;
  const thirdProfile = rival?.sectId
    ? RIVAL_BY_ID[rival.sectId]
    : veinOpponent?.[2]
      ? RIVAL_BY_ID[veinOpponent[2]]
      : undefined;
  const daoGap = enemyTier - playerTier;
  const showIntel = mode === 'rival' || daoAuthorities(playerTier).allowIntel;
  const mutators = describeMapMutators(mapId);
  const advice = adviceOverride
    ?? (mode === 'rival' ? profile?.advice : undefined)
    ?? VEIN_ADVICE[mapId]
    ?? profile?.advice
    ?? '多路合围破防，视地利争抢剑炉与神坛。';

  return (
    <section className="sect-intel-card" aria-label="敌宗军情简报" data-mode={mode}>
      <div className="sect-brief-land">
        {mode === 'rival' && <VeinBattleSketch mapId={mapId} />}
        <span>{mode === 'defense' ? '守山' : mode === 'rival' ? '破阵' : '夺脉'} · {launch?.duration ?? rtsMap(mapId).duration} 秒</span>
      </div>
      <div className="sect-intel-row-head">
        <div className="sect-intel-identity">
          <span
            className="sect-flag-pip"
            style={{ '--flag-color': profile?.color ?? '#f48e79' } as React.CSSProperties}
            aria-hidden="true"
          />
          <strong>{enemy?.sectName ?? profile?.name ?? '外宗守军'}</strong>
          {profile && <span className="sect-intel-commander">{profile.commander}</span>}
        </div>
        <div className="sect-intel-gap-group">
          <span className="sect-tier-vs">我{daoTierBadge(playerTier)} · 敌{daoTierBadge(enemyTier)}</span>
          {daoGap >= 2 ? (
            <span className="sect-gap-stamp" data-tone="crimson">逆天越阶 −{daoGap}</span>
          ) : daoGap === 1 ? (
            <span className="sect-gap-stamp" data-tone="warn">逆境夺脉 −1</span>
          ) : daoGap < 0 ? (
            <span className="sect-gap-stamp" data-tone="jade">道境占优</span>
          ) : (
            <span className="sect-gap-stamp" data-tone="neutral">同境对决</span>
          )}
        </div>
      </div>

      <div className="sect-intel-tags">
        {showIntel && enemyDoctrine ? (
          <span className="sect-intel-chip" data-tone="gold">
            {RTS_DOCTRINES[enemyDoctrine].name}
          </span>
        ) : (
          <span className="sect-intel-chip" data-tone="muted">宗道二阶可辨流派</span>
        )}
        {(rival || thirdProfile) && (
          <span className="sect-intel-chip" data-tone="violet">
            三方混战 · {rival?.sectName ?? thirdProfile?.name ?? '第三方'}
          </span>
        )}
        {mutators.map((m) => (
          <span key={m.id} className="sect-intel-chip" data-tone={m.tone} title={m.detail}>
            {m.label}
          </span>
        ))}
      </div>

      <p className="sect-intel-advice">
        <b>阵眼 · </b>
        {advice}
      </p>
    </section>
  );
}

export function ThreeLayerRoster({
  disciples,
  deployedId,
  chosen,
  launch,
  mapId,
  sectTier,
  steles,
  deputyId,
  onChooseCommander,
  onChooseDeputy,
  state,
  onOpenSheet,
}: {
  disciples: Disciple[];
  deployedId?: number;
  chosen: Disciple | undefined;
  launch: SectRtsLaunchConfig | null;
  mapId: RtsMapId;
  sectTier: number;
  steles: SectStele[];
  deputyId: string | undefined;
  onChooseCommander: (id: number) => void;
  onChooseDeputy: (id: string | undefined) => void;
  state?: GameState;
  onOpenSheet?: (sheetId: `sect:${string}`) => void;
}) {
  const auth = daoAuthorities(sectTier);
  const root = chosen?.root as RtsRoot | undefined;
  const trait = chosen?.trait as RtsTrait | undefined;
  const map = rtsMap(mapId);
  const reforge = launch?.features.allowReforge ?? auth.allowReforge;
  const playerBuild = launch?.builds.player;
  const resolved = playerBuild ? resolveRtsBuild(playerBuild) : null;
  const selectedStele = deputyId ? steles.find((s) => s.id === deputyId) : undefined;
  const relicSoul = playerBuild?.relicEffect?.relicId ? rtsRelicSoul(playerBuild.relicEffect.relicId) : null;
  const veinTier = VEIN_MAP[mapId]?.tier ?? 2;
  const faithNeed = RTS_FAITH_THRESHOLD[veinTier - 1];
  const currentFaith = state?.sect.faith ?? 0;
  const training = chosen ? Math.min(800, state?.discipleTraining[chosen.id] ?? 0) : 0;
  const totalStartFaith = (launch?.startingFaithBonus ?? 0) + (resolved?.relicFaith ?? 0) +
    (trait === 'lucky' ? RTS_TRAITS.lucky.startingFaith : 0);
  const totalStartHq = (launch?.startingHqBonus ?? 0) + (resolved?.startingHqExtra ?? 0);
  const cdPct = launch ? Math.round((1 - launch.cooldownScale * (1 - (resolved?.relicCdReduction ?? 0))) * 100) : 0;
  const trainProdPct = Number(((training / 100) * 0.75).toFixed(1));
  const hints: { text: string; label: string; sheet: `sect:${string}` }[] = [];
  if (chosen && onOpenSheet) {
    if (auth.allowDoctrine && !playerBuild?.doctrineFull) {
      hints.push({ text: `${chosen.name}尚未授业，流派仅本系半效`, label: '去授业', sheet: `sect:disciple:${chosen.id}` });
    }
    if (auth.allowDoctrine && !playerBuild?.relicEffect) {
      hints.push({ text: '尚未赐予真身法宝（紫红品带专属器魂）', label: '去赐宝', sheet: `sect:disciple:${chosen.id}` });
    }
    if (hints.length < 2 && training < 400) {
      hints.push({ text: `丹堂修为 ${training}/800（满可加 +4 祖庭兵、+6% 产兵）`, label: '去供奉', sheet: 'sect:pill-tribute' });
    }
  }

  const traitTip = trait
    ? trait === 'steady_hand'
      ? (reforge ? '升阶 −1 兵 · 重铸 −2 兵 / −35% 耗时' : '升阶 −1 兵')
      : trait === 'wanderer' && !map.portals
        ? '行军移速 +8%'
        : trait === 'furnace_fan' && !reforge && !map.nodes.some(({ kind }) => kind === 'forge')
          ? '此战未生效'
          : RTS_TRAITS[trait].tip
    : '';

  return (
    <div className="sect-roster-sandbox">
      <DiscipleSeals
        label="挂帅弟子"
        disciples={disciples}
        chosenId={chosen?.id}
        deployedId={deployedId}
        onChoose={onChooseCommander}
      />

      {!chosen ? (
        <p className="sect-roster-empty">须有一位未在出征的弟子挂帅。</p>
      ) : root && trait && (
        <JadeControl
          kind="disclosure"
          className="sect-muster"
          label={`${chosen.name} · ${SPIRIT_ROOTS[root].name} · ${DISCIPLE_TRAITS[trait].name}`}
          summary="查阵容"
        >
          <div className="sect-rts-brief">
            <span>
              <strong>{SPIRIT_ROOTS[root].name}</strong> ·{' '}
              {root === 'earth' && !reforge ? '固守营建 · 升阶省兵 22%' : COMMANDER_BRIEF[root][0]}
            </span>
            <span>{COMMANDER_BRIEF[root][1]}</span>
            <span>
              {DISCIPLE_TRAITS[trait].name} · {traitTip}
              {launch && <> · 外力破阵 +{Math.round(launch.attackBonus * 100)}%</>}
            </span>
          </div>

          <div className="sect-build-layers" aria-label="兵法、器效与军需">
            <div className="sect-build-chip" data-active={auth.allowDoctrine}>
              <small>授业兵法</small>
              <strong>
                {!auth.allowDoctrine
                  ? '宗道三阶'
                  : playerBuild
                    ? `${RTS_DOCTRINES[playerBuild.doctrine].name}${playerBuild.doctrineFull ? ` · 全效${playerBuild.artScore ? `(${playerBuild.artScore}级)` : ''}` : ' · 本系半效'}`
                    : '本系基础兵法'}
              </strong>
            </div>
            <div className={`sect-build-chip${playerBuild?.relicEffect?.signatureActive ? ' sect-build-sig' : ''}`} data-active={auth.allowDoctrine && !!playerBuild?.relicEffect}>
              <small>
                赐宝器效
                {playerBuild?.relicEffect?.signatureActive && (
                  <em className="sect-sig-tag">★专武共鸣{playerBuild.relicEffect.awakened ? '·觉醒' : ''}</em>
                )}
              </small>
              <strong>
                {!auth.allowDoctrine
                  ? '宗道三阶'
                  : playerBuild?.relicEffect
                    ? describeRelicEffect(playerBuild.relicEffect)
                    : '未赐真身法宝'}
              </strong>
            </div>
            <div className="sect-build-chip" data-active={auth.allowSectSeal && !!playerBuild?.supplyEffect}>
              <small>战备军需</small>
              <strong>
                {!auth.allowSectSeal
                  ? '宗道四阶'
                  : playerBuild?.supplyEffect
                    ? describeSupplyEffect(playerBuild.supplyEffect)
                    : '未配丹药或奇珍'}
              </strong>
            </div>
            {auth.allowSectSeal && playerBuild && (
              <div className="sect-build-chip sect-build-seal" data-active={true}>
                <small>宗印{resolved && resolved.startingSectQi > 0 ? ` · 开局宗气 +${resolved.startingSectQi}` : ''}</small>
                <strong>【{RTS_SECT_SEALS[playerBuild.doctrine].name}】</strong>
              </div>
            )}
          </div>

          {launch && (
            <div className="sect-meta-summary" aria-label="临阵助益">
              <div className="sect-meta-pills">
                <span className="sect-meta-pill">境界 {DISCIPLE_REALMS[chosen.rank - 1]}</span>
                {totalStartFaith > 0 && <span className="sect-meta-pill">开局香火 +{totalStartFaith}</span>}
                {totalStartHq > 0 && <span className="sect-meta-pill">祖庭 +{totalStartHq} 兵</span>}
                {cdPct > 0 && <span className="sect-meta-pill">双技冷却 −{cdPct}%</span>}
                {trainProdPct > 0 && <span className="sect-meta-pill">丹堂产兵 +{trainProdPct}%</span>}
                {resolved && resolved.startingMorale > 0 && <span className="sect-meta-pill">开局战意 +{resolved.startingMorale}</span>}
                <span className="sect-meta-pill">外力破阵 +{Math.round(launch.attackBonus * 100)}%/12%</span>
                {state && (
                  <span className="sect-meta-pill" data-lit={currentFaith >= faithNeed}>
                    {currentFaith >= faithNeed
                      ? '香火护佑已启（+4兵/+1香火）'
                      : `香火护佑差 ${formatNumber(faithNeed - currentFaith)}`}
                  </span>
                )}
              </div>
              {relicSoul && !playerBuild?.relicEffect?.signatureActive && relicSoul.doctrine && (
                <p className="sect-meta-note">
                  当前赐宝【{relicSoul.name}】为「{RTS_DOCTRINES[relicSoul.doctrine].name}」专武，改授对应流派绝学即可激活专武共鸣。
                </p>
              )}
              {hints.length > 0 && (
                <div className="sect-meta-hints">
                  {hints.slice(0, 2).map((hint) => (
                    <span key={hint.label} className="sect-meta-hint">
                      <span>{hint.text}</span>
                      <button type="button" className="ink-action" onClick={() => onOpenSheet!(hint.sheet)}>
                        {hint.label}
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </JadeControl>
      )}

      {auth.allowDeputy && steles.length > 0 && (
        <div className="sect-commander-picker">
          <span>祖庭英灵副帅（五阶权柄）</span>
          <div className="sect-commander-strip" role="group" aria-label="祖庭英灵副帅" data-local-scroll>
            <button
              type="button"
              className="sect-commander-seal sect-deputy-none"
              aria-pressed={!deputyId}
              onClick={() => onChooseDeputy(undefined)}
            >
              <span className="sect-commander-root" aria-hidden="true">单</span>
              <span>
                <strong>单帅出征</strong>
                <small>不携英灵</small>
              </span>
            </button>
            {steles.map((stele) => {
              const resonant = root === stele.root;
              return (
                <button
                  type="button"
                  key={stele.id}
                  className="sect-commander-seal"
                  data-root={stele.root}
                  aria-pressed={deputyId === stele.id}
                  onClick={() => onChooseDeputy(stele.id)}
                >
                  <span className="sect-commander-root" aria-label={SPIRIT_ROOTS[stele.root].name}>
                    {SPIRIT_ROOTS[stele.root].name[0]}
                  </span>
                  <span>
                    <strong>{stele.name}</strong>
                    <small>{resonant ? '同系共鸣' : '异系双帅'}</small>
                  </span>
                </button>
              );
            })}
          </div>
          {selectedStele && root && (
            <p className="sect-deputy-note">
              <Sparkles size={12} aria-hidden="true" />
              {selectedStele.root === root
                ? `同系道统共鸣：主帅被动效果 +35%，宗印蓄势 +25%`
                : `${DEPUTY_AURA_TEXT[selectedStele.root]}${selectedStele.traits[0] && RTS_TRAITS[selectedStele.traits[0] as RtsTrait] ? ` · 英灵「${DISCIPLE_TRAITS[selectedStele.traits[0]]?.name}」75% 效` : ''}`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export interface RtsLaunchBlocker {
  text: string;
  actionLabel?: string;
  targetSheet?: `sect:${string}`;
}

export function RivalsChronicleContent({
  state,
  sectTier,
  rivalId,
  commander,
  deputyId,
  rivalLaunch,
  onSelectStage,
  onChooseCommander,
  onChooseDeputy,
  onStartBattle,
  blocker,
  onOpenSheet,
}: {
  state: GameState;
  sectTier: number;
  rivalId: RtsRivalStageId;
  commander: Disciple | undefined;
  deputyId: string | undefined;
  rivalLaunch: SectRtsLaunchConfig | null;
  onSelectStage: (id: RtsRivalStageId) => void;
  onChooseCommander: (id: number) => void;
  onChooseDeputy: (id: string | undefined) => void;
  onStartBattle: (launch: SectRtsLaunchConfig) => void;
  blocker?: RtsLaunchBlocker | null;
  onOpenSheet?: (sheetId: `sect:${string}`) => void;
}) {
  const entry = RIVAL_STAGE_BY_ID[rivalId];
  const { profile, stage } = entry;
  const clearedStages = state.sectRts.clearedRivalStages;
  const clearedSects = state.sectRts.clearedRivalSects;
  const sectConquered = clearedSects.includes(profile.id);
  const canFight = canChallengeRival(state, rivalId);

  return (
    <div className="sect-rivals-body">
      {/* 7-Rival Horizontal Flag Ribbon */}
      <div className="sect-rival-ribbon" role="tablist" aria-label="九州七大敌宗" data-local-scroll>
        {RIVALS.map((rival) => {
          const active = profile.id === rival.id;
          const clearedCount = rival.stages.filter((s) => clearedStages.includes(s.mapId)).length;
          const conquered = clearedSects.includes(rival.id);
          return (
            <button
              type="button"
              role="tab"
              aria-selected={active}
              key={rival.id}
              className="sect-rival-tab"
              style={{ '--flag-color': rival.color } as React.CSSProperties}
              onClick={() => {
                const nextUncleared = rival.stages.find((s) => !clearedStages.includes(s.mapId)) ?? rival.stages[0];
                onSelectStage(nextUncleared.mapId);
              }}
            >
              <span className="sect-rival-tab-flag" aria-hidden="true">{SPIRIT_ROOTS[rival.root].name[0]}</span>
              <span className="sect-rival-tab-text">
                <strong>{RIVAL_SHORT_NAMES[rival.id]}</strong>
                <small>{conquered ? '已破宗' : `${clearedCount}/3`}</small>
              </span>
            </button>
          );
        })}
      </div>

      {/* Rival Lore Dossier */}
      <article className="sect-rival-dossier" style={{ '--flag-color': profile.color } as React.CSSProperties}>
        <div className="sect-rival-dossier-top">
          <div>
            <h3>{profile.name}</h3>
            <p className="sect-rival-leader">
              {profile.commander} · {profile.title} · <b>{RTS_DOCTRINES[profile.doctrine].name}</b>
            </p>
          </div>
          {sectConquered ? (
            <span className="sect-conquered-seal"><Check size={12} aria-hidden="true" />破宗印信</span>
          ) : (
            <span className="sect-seal-preview">
              破全三关：悟道点 +{profile.rewards.points} · {CURIO_MAP[profile.rewards.curio].name}
            </span>
          )}
        </div>
        <p className="sect-rival-lore">{profile.lore}</p>
        <p className="sect-rival-counter">
          <Shield size={12} aria-hidden="true" />
          <span>{DOCTRINE_DETAIL[profile.doctrine].counter} · 破局：{profile.advice}</span>
        </p>
      </article>

      {/* Three Progressive Stage Steles */}
      <div className="sect-rival-steles" role="group" aria-label={`${profile.name}叩山三关`}>
        {profile.stages.map((item, idx) => {
          const cleared = clearedStages.includes(item.mapId);
          const unlocked = canChallengeRival(state, item.mapId);
          const selected = rivalId === item.mapId;
          const subtitle = item.name.includes('·') ? item.name.split('·')[1].trim() : item.name;
          return (
            <button
              type="button"
              key={item.mapId}
              className="sect-stage-stele"
              data-cleared={cleared}
              data-unlocked={unlocked}
              aria-pressed={selected}
              onClick={() => onSelectStage(item.mapId)}
            >
              <span className="sect-stele-head">
                <em>{RIVAL_STAGE_TITLES[idx]}</em>
                <b>{daoTierBadge(item.daoTier)}</b>
              </span>
              <strong>{subtitle}</strong>
              <span className="sect-stele-state">
                {cleared ? (
                  <><Check size={11} aria-hidden="true" />已破</>
                ) : unlocked ? (
                  `香火+${item.rewards.faith}`
                ) : (
                  <><LockKeyhole size={11} aria-hidden="true" />未启</>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Stage Briefing & 3-Layer Roster */}
      <EnemyIntelCard
        launch={rivalLaunch}
        playerTier={sectTier}
        mapId={stage.mapId}
        mode="rival"
        adviceOverride={profile.advice}
      />

      <p className="sect-battle-reward">
        {clearedStages.includes(stage.mapId)
          ? `此关已首通，可随时重战磨砺兵法。`
          : `首通赏赐 · 香火 +${formatNumber(stage.rewards.faith)} · 灵石 +${formatNumber(stage.rewards.stones)}`}
      </p>

      <ThreeLayerRoster
        disciples={innerDisciples(state).length > 0 ? innerDisciples(state) : state.sect.disciples}
        deployedId={state.sect.expedition?.discipleId}
        chosen={commander}
        launch={rivalLaunch}
        mapId={stage.mapId}
        sectTier={sectTier}
        steles={state.sectSteles}
        deputyId={deputyId}
        onChooseCommander={onChooseCommander}
        onChooseDeputy={onChooseDeputy}
        state={state}
        onOpenSheet={onOpenSheet}
      />

      {!rivalLaunch && (
        <p className="sect-launch-blocker" role="status">
          <span>
            {blocker
              ? blocker.text
              : !canFight
                ? (sectTier < profile.stages[0].daoTier
                  ? `需宗道达到 ${daoTierBadge(profile.stages[0].daoTier)} 方可叩开${profile.name}外山门。`
                  : '须按外山门 → 内护阵 → 祖师殿逐关破阵。')
                : '当前暂不满足叩山条件。'}
          </span>
          {blocker?.actionLabel && blocker.targetSheet && onOpenSheet && (
            <button type="button" className="ink-action" onClick={() => onOpenSheet(blocker.targetSheet!)}>
              {blocker.actionLabel}
            </button>
          )}
        </p>
      )}

      <div className="sheet-actions">
        <button
          type="button"
          className="ink-primary"
          disabled={!rivalLaunch}
          onClick={() => { if (rivalLaunch) onStartBattle(rivalLaunch); }}
        >
          <Swords size={14} aria-hidden="true" />叩山讨伐 · {stage.name.split('·')[1]?.trim() ?? stage.name}
        </button>
      </div>
    </div>
  );
}

export function DrillsFiveTrialsContent({
  state,
  drillId,
  drillLaunch,
  onSelectDrill,
  onStartDrill,
  blocker,
  onOpenSheet,
}: {
  state: GameState;
  drillId: RtsDrillId;
  drillLaunch: SectRtsLaunchConfig | null;
  onSelectDrill: (id: RtsDrillId) => void;
  onStartDrill: (launch: SectRtsLaunchConfig) => void;
  blocker?: RtsLaunchBlocker | null;
  onOpenSheet?: (sheetId: `sect:${string}`) => void;
}) {
  const cleared = state.sectRts.clearedDrills;
  const selected = RTS_DRILLS.find((d) => d.mapId === drillId) ?? RTS_DRILLS[0];
  const meta = DRILL_PRESENTATION[selected.mapId];

  return (
    <div className="sect-drills-body">
      <p className="sect-drills-intro">
        每试仅 30~45 秒预设残局，亲手破局一次即领首通厚赏，零损耗随时可重练。
      </p>
      <div className="sect-drill-list" role="radiogroup" aria-label="演武五试" data-local-scroll>
        {RTS_DRILLS.map((drill) => {
          const info = DRILL_PRESENTATION[drill.mapId];
          const isCleared = cleared.includes(drill.mapId);
          const isSelected = drill.mapId === drillId;
          return (
            <button
              type="button"
              role="radio"
              aria-checked={isSelected}
              key={drill.mapId}
              className="sect-drill-card"
              data-root={drill.root}
              data-cleared={isCleared}
              onClick={() => onSelectDrill(drill.mapId)}
            >
              <div className="sect-drill-card-top">
                <span className="sect-drill-ordinal">{info.ordinal}</span>
                <strong>《{drill.name}》</strong>
                <span className="sect-drill-meta-pills">
                  <em className="sect-drill-tier">推荐{daoTierBadge(drill.daoTier)}</em>
                  <em className="sect-drill-root">{SPIRIT_ROOTS[drill.root].name[0]}系</em>
                </span>
                {isCleared && (
                  <span className="sect-drill-cleared"><Check size={11} aria-hidden="true" />已通</span>
                )}
              </div>
              <p className="sect-drill-obj">{info.objective}</p>
              <div className="sect-drill-foot">
                <span>演练要点：{info.tag}</span>
                <span>
                  {isCleared ? '已领首通赏' : `首通 香火+${drill.rewards.faith} · 灵石+${drill.rewards.stones}`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {!drillLaunch && (
        <p className="sect-launch-blocker" role="status">
          <span>{blocker?.text ?? '当前暂不可入场演武。'}</span>
          {blocker?.actionLabel && blocker.targetSheet && onOpenSheet && (
            <button type="button" className="ink-action" onClick={() => onOpenSheet(blocker.targetSheet!)}>
              {blocker.actionLabel}
            </button>
          )}
        </p>
      )}

      <div className="sheet-actions">
        <button
          type="button"
          className="ink-primary"
          disabled={!drillLaunch}
          onClick={() => { if (drillLaunch) onStartDrill(drillLaunch); }}
        >
          <Swords size={14} aria-hidden="true" />入场演武 · 《{meta.title}》
        </button>
      </div>
    </div>
  );
}
