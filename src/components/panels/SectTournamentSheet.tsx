import { useEffect, useState, type ReactNode } from 'react';
import { Award, Check, Eye, Shield, Sparkles, Swords, Trophy } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import {
  DISCIPLE_REALMS,
  SECT_RIVALS,
  SECT_STRATAGEMS,
  SECT_TACTICS,
  SECT_TOURNAMENT_ROUNDS,
  SPIRIT_ROOTS,
  VEIN_MAP,
  type SectStratagem,
} from '../../data/sect';
import { RTS_ARCHETYPE_DOCTRINE, RTS_ROOT_DOCTRINE } from '../../data/sectRts';
import { isRelicSignatureForDoctrine } from '../../data/sectRtsRelics';
import { daoTier } from '../../engine/daoLadderEngine';
import { disciplePower } from '../../engine/sectEngine';
import {
  TOURNAMENT_ROUND_POWER,
  canStartSectTournament,
  sectArtTactic,
  sectBoutOpponent,
  sectElementPairRelation,
  sectEntrants,
  sectOpponentStance,
  sectStakeChoices,
  sectTeamAura,
} from '../../engine/sectTournamentEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { Disciple, SectExchangeBreakdown, SectRoot, SectTactic, SectTournament } from '../../types/longLife';
import { useSceneUi } from '../layout/SceneUi';
import { SilkScroll } from '../system';

const TACTIC_KEYS: readonly SectTactic[] = ['press', 'guard', 'feint'];
const pct = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;

export function SectBattleTabs({ labels, personal, alternate }: {
  labels: readonly [string, string];
  personal: ReactNode;
  alternate: ReactNode;
}) {
  const [tab, selectTab] = useState(0);
  return <>
    <div className="sect-battle-tabs" role="group" aria-label="选择应战方式">
      {labels.map((label, index) => <button type="button" className="ink-action" key={label}
        aria-pressed={tab === index} onClick={() => selectTab(index)}>{label}</button>)}
    </div>
    {tab === 0 ? personal : alternate}
  </>;
}

export function DiscipleSeals({ label, disciples, chosenId, chosenIds, deployedId, onChoose, showPower }: {
  label: string;
  disciples: Disciple[];
  chosenId?: number;
  chosenIds?: readonly number[];
  deployedId?: number;
  onChoose: (id: number) => void;
  showPower?: boolean;
}) {
  return <div className="sect-commander-picker">
    <span>{label}</span>
    <div className="sect-commander-strip" role="group" aria-label={label} data-local-scroll>
      {disciples.map((disciple) => {
        const root = disciple.root as SectRoot;
        const deployed = disciple.id === deployedId;
        return <button type="button" className="sect-commander-seal" key={disciple.id}
          data-root={root} aria-pressed={chosenIds?.includes(disciple.id) ?? disciple.id === chosenId} disabled={deployed}
          onClick={() => onChoose(disciple.id)}>
          <span className="sect-commander-root" aria-label={SPIRIT_ROOTS[root].name}>{SPIRIT_ROOTS[root].name[0]}</span>
          <span>
            <strong>{disciple.name}</strong>
            <small>{deployed ? '出征中' : showPower ? `战力 ${disciplePower(disciple)}` : DISCIPLE_REALMS[disciple.rank - 1]}{chosenIds?.includes(disciple.id) && ` · ${chosenIds.indexOf(disciple.id) + 1}位`}</small>
          </span>
        </button>;
      })}
    </div>
  </div>;
}

function ExchangeBreakdownBar({ breakdown }: { breakdown: SectExchangeBreakdown }) {
  return (
    <div className="tourney-breakdown" data-won={breakdown.won} role="status">
      <div className="tourney-breakdown-head">
        <strong>
          第 {breakdown.turn} 合 · 我方【{SECT_TACTICS[breakdown.playerTactic].name}】对敌【{SECT_TACTICS[breakdown.enemyTactic].name}】
        </strong>
        <span className="tourney-verdict" data-won={breakdown.won}>
          {breakdown.won ? `胜（净优势 ${pct(breakdown.margin)}）` : `负（差 ${pct(breakdown.margin)}）`}
        </span>
      </div>
      <div className="tourney-factor-pills">
        <span className="tourney-factor" data-sign={breakdown.powerDelta >= 0 ? 'pos' : 'neg'}>
          基础战力 {pct(breakdown.powerDelta)}
        </span>
        {breakdown.bonusDelta > 0.004 && (
          <span className="tourney-factor" data-sign="pos">绝学赐宝 {pct(breakdown.bonusDelta)}</span>
        )}
        <span className="tourney-factor" data-sign={breakdown.tacticDelta > 0 ? 'pos' : breakdown.tacticDelta < 0 ? 'neg' : 'zero'}>
          {breakdown.artSaved ? '绝学压阵反制' : '招式克制'} {pct(breakdown.tacticDelta)}
        </span>
        {Math.abs(breakdown.elementDelta) > 0.004 && (
          <span className="tourney-factor" data-sign={breakdown.elementDelta > 0 ? 'pos' : 'neg'}>
            五行相克 {pct(breakdown.elementDelta)}
          </span>
        )}
        {breakdown.auraDelta > 0 && (
          <span className="tourney-factor" data-sign="pos">合击光环 {pct(breakdown.auraDelta)}</span>
        )}
        {breakdown.signatureDelta > 0 && (
          <span className="tourney-factor" data-sign="gold">★专武共鸣 {pct(breakdown.signatureDelta)}</span>
        )}
      </div>
    </div>
  );
}

export function SectTournamentSheet({ id }: { id: 'sect:tournament' }) {
  const state = useGameStore();
  const { closeSheet } = useSceneUi();
  const meet = state.sectTournament;
  const [stake, setStake] = useState<string | null>(null);
  const [tierView, setTierView] = useState<'regular' | 'champion'>('regular');
  const active = meet?.status === 'active' ? meet : null;
  const title = active?.kind === 'challenge' ? '灵脉约战 · 演武席' : '九州宗门大比 · 演武台';
  const entrants = sectEntrants(state);
  const chief = entrants.find((d) => d.id === state.chiefDiscipleId);
  const sectTier = daoTier(state, 'sect_court');
  const canChampion = sectTier >= 6;
  const bracketKind = canChampion ? tierView : 'regular';
  const rivals = SECT_RIVALS[bracketKind];
  const powers = TOURNAMENT_ROUND_POWER[bracketKind];

  return (
    <SilkScroll
      sheetId={id}
      title={title}
      eyebrow={active
        ? `${active.kind === 'challenge' ? '单挑夺脉' : SECT_TOURNAMENT_ROUNDS[active.round]} · ${state.sect.name ?? '本宗'}`
        : '八强淘汰 · 三局两胜（首席单挑 → 三人合击 → 决胜换将）'}
      wide
      onClose={closeSheet}
    >
      <div data-ui="v16" data-scene="sect">
      {active ? (
        <MeetFight key={`${active.kind}:${active.round}:${active.results.length}`} meet={active} />
      ) : (
        <div className="tourney-lobby">
          {meet && (
            <section className="tourney-plaque" data-won={meet.status === 'won'} role="status">
              <div className="tourney-plaque-head">
                <Trophy size={16} aria-hidden="true" />
                <strong>
                  {meet.status === 'won'
                    ? (meet.kind === 'challenge' ? '约战告捷 · 灵脉收复' : meet.kind === 'champion' ? '卫冕夺魁 · 香火 +3000' : '九州夺魁 · 香火 +1200')
                    : (meet.kind === 'challenge' ? '约战惜败 · 养精蓄锐' : `止步${SECT_TOURNAMENT_ROUNDS[meet.round]}${meet.veinId ? ` · 让出彩头 ${VEIN_MAP[meet.veinId].name}` : ''}`)}
                </strong>
              </div>
              {meet.lastBout?.lastExchange && <ExchangeBreakdownBar breakdown={meet.lastBout.lastExchange} />}
              {meet.status === 'lost' && (
                <p className="tourney-advice">
                  落败复盘：可前往弟子堂为出战真传「醍醐灌顶」、配齐绝学与流派专武，或在「丹堂供奉」补足修为后再战。
                </p>
              )}
            </section>
          )}

          {canChampion && (
            <div className="sect-battle-tabs" role="tablist" aria-label="大比组别">
              <button type="button" role="tab" aria-selected={tierView === 'regular'} className="ink-action" onClick={() => setTierView('regular')}>
                常规八强（香火 +1200）
              </button>
              <button type="button" role="tab" aria-selected={tierView === 'champion'} className="ink-action" onClick={() => setTierView('champion')}>
                高阶卫冕（香火 +3000）
              </button>
            </div>
          )}

          {/* Visual 3-Round Bracket Ladder */}
          <div className="tourney-bracket" aria-label="八强对阵签表">
            {rivals.map((rivalName, idx) => (
              <div key={rivalName} className="tourney-bracket-step">
                <span className="tourney-bracket-round">{SECT_TOURNAMENT_ROUNDS[idx]}</span>
                <strong>{rivalName}</strong>
                <small>参考战力 {powers[idx]}</small>
              </div>
            ))}
          </div>

          {/* Eligibility checklist */}
          <div className="tourney-checks">
            <span className="tourney-check" data-ok={!!chief}>
              <Check size={12} aria-hidden="true" />
              {chief ? `首席就位：${chief.name}（战力 ${disciplePower(chief, state.discipleTraining[chief.id])}）` : '尚未任命空闲首席真传'}
            </span>
            <span className="tourney-check" data-ok={entrants.length >= 3}>
              <Check size={12} aria-hidden="true" />
              空闲真传：{entrants.length}/3
            </span>
          </div>

          {/* Stake Choices */}
          <div className="tourney-stake-box">
            <span className="tourney-stake-label">边脉彩头（可选，败则暂失此脉，可随时亲征或单挑夺回）：</span>
            <div className="sheet-actions" role="group" aria-label="边脉彩头">
              <button type="button" className="ink-action" aria-pressed={!stake} onClick={() => setStake(null)}>免押</button>
              {sectStakeChoices(state).map((veinId) => (
                <button
                  type="button"
                  key={veinId}
                  className="ink-action"
                  aria-pressed={stake === veinId}
                  onClick={() => setStake(veinId)}
                >
                  {VEIN_MAP[veinId].name}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet-actions" data-guide="sect-tournament">
            <button
              type="button"
              className="ink-primary"
              disabled={!canStartSectTournament(state, 'regular', stake)}
              onClick={() => state.startSectMeet('regular', stake)}
            >
              <Swords size={14} aria-hidden="true" />鸣锣开赛 · 报名八强
            </button>
            {canChampion && (
              <button
                type="button"
                className="ink-action"
                disabled={!canStartSectTournament(state, 'champion', stake)}
                onClick={() => state.startSectMeet('champion', stake)}
              >
                <Award size={14} aria-hidden="true" />挑战高阶卫冕
              </button>
            )}
          </div>
        </div>
      )}
      </div>
    </SilkScroll>
  );
}

function MeetFight({ meet }: { meet: SectTournament }) {
  const state = useGameStore();
  const [picked, setPicked] = useState<number[]>([]);
  const [tactic, chooseTactic] = useState<SectTactic | null>(null);
  const [stratagem, setStratagem] = useState<SectStratagem>('counter');
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [clashing, setClashing] = useState(false);

  useEffect(() => {
    if (!clashing) return;
    const timer = window.setTimeout(() => setClashing(false), 480);
    return () => window.clearTimeout(timer);
  }, [clashing]);

  const entrants = sectEntrants(state);
  const count = meet.results.length === 1 ? 3 : 1;
  const deciding = meet.results.length === 2;
  const chiefOpens = meet.kind !== 'challenge' && meet.results.length === 0;
  const ids = chiefOpens ? entrants.filter(({ id }) => id === state.chiefDiscipleId).map(({ id }) => id) : picked;
  const lineup = ids.flatMap((id) => entrants.filter((disciple) => disciple.id === id));
  const opponent = sectBoutOpponent(meet);
  const bout = meet.bout;
  const artTactic = bout ? bout.artTactic : sectArtTactic(state, ids[0]);
  const aura = bout?.aura ?? sectTeamAura(state, lineup);
  const exchange = bout?.exchanges ?? [];
  const [won, lost] = [meet.results.filter(Boolean).length, meet.results.filter((win) => !win).length];
  const stageLabel = meet.kind === 'challenge' ? '灵脉单挑' : SECT_TOURNAMENT_ROUNDS[meet.round];
  const boutLabel = deciding ? '决胜局 · 临阵换将' : count === 3 ? '次局 · 三人合击' : chiefOpens ? '首局 · 首席单挑' : '灵脉单挑';
  const stance = sectOpponentStance(state, meet, lineup);
  const playerPower = bout
    ? Math.round(bout.power)
    : lineup.length > 0
      ? Math.round(lineup.reduce((s, d) => s + disciplePower(d, state.discipleTraining[d.id]), 0) / lineup.length)
      : 0;
  const enemyPower = Math.round(opponent.power);
  const powerShare = playerPower + enemyPower > 0 ? Math.max(18, Math.min(82, (playerPower / (playerPower + enemyPower)) * 100)) : 50;
  const activeRoots: SectRoot[] = bout ? bout.roots : lineup.map((d) => d.root as SectRoot);
  const activeNames: string[] = bout ? bout.names : lineup.map((d) => d.name);
  const sigNames = bout?.signatureNames ?? lineup.flatMap((d) => {
    const lesson = state.sectTeaching[d.id];
    if (!lesson?.relicId) return [];
    const doc = lesson.art ? RTS_ARCHETYPE_DOCTRINE[TECHNIQUE_MAP[lesson.art.techniqueId].archetype] : RTS_ROOT_DOCTRINE[d.root as SectRoot];
    return isRelicSignatureForDoctrine(lesson.relicId, doc) ? [RELIC_MAP[lesson.relicId].name] : [];
  });
  const latestBreakdown = bout?.lastExchange ?? meet.lastBout?.lastExchange;

  function handleStrike() {
    if (!tactic) return;
    if (state.playSectExchange(ids, tactic, stratagem)) {
      inkSynth.playClash();
      setClashing(true);
      chooseTactic(null);
    }
  }

  return (
    <div className="tourney-stage-wrap">
      {/* Top 3-round lantern bar & BO3 score */}
      <div className="tourney-progress-bar">
        {meet.kind !== 'challenge' ? (
          <div className="tourney-lanterns" aria-label="赛程进度">
            {SECT_TOURNAMENT_ROUNDS.map((label, idx) => (
              <span
                key={label}
                className="tourney-lantern"
                data-state={idx < meet.round ? 'done' : idx === meet.round ? 'active' : 'pending'}
              >
                {label.replace('四分之一决赛', '八强')}
              </span>
            ))}
          </div>
        ) : (
          <span className="tourney-lantern" data-state="active">{stageLabel}</span>
        )}
        <div className="tourney-score-pill">
          <span>{boutLabel}</span>
          <strong>{won} : {lost}</strong>
        </div>
      </div>

      {/* Light-Stage Ink Arena: Left Player vs Center Clash vs Right Enemy */}
      <section className="tourney-arena" data-clashing={clashing} aria-label="演武对峙台">
        {/* Left: Player side */}
        <div className="tourney-side player">
          <div className="tourney-side-head">
            <strong>{state.sect.name ?? '本宗'}</strong>
            <small>战力 {playerPower || '—'}</small>
          </div>
          <div className="tourney-fighters">
            {activeNames.length > 0 ? activeNames.map((name, idx) => {
              const r = activeRoots[idx];
              const rel = opponent.roots[idx] ? sectElementPairRelation(r, opponent.roots[idx]) : 0;
              return (
                <div key={`${name}-${idx}`} className="tourney-fighter" data-root={r}>
                  <span className="sect-commander-root" aria-hidden="true">{SPIRIT_ROOTS[r].name[0]}</span>
                  <div className="tourney-fighter-meta">
                    <strong>{name}</strong>
                    <small>{SPIRIT_ROOTS[r].name}</small>
                  </div>
                  {rel !== 0 && (
                    <span className="tourney-elem-tag" data-rel={rel > 0 ? 'adv' : 'dis'}>
                      {rel > 0 ? '克敌' : '被克'}
                    </span>
                  )}
                </div>
              );
            }) : (
              <p className="tourney-empty-slot">{chiefOpens ? '请先回弟子堂任命空闲首席' : `请在下方点选 ${count} 名真传登场`}</p>
            )}
          </div>
          <div className="tourney-side-badges">
            {aura && <span className="ink-tag ink-tag-jade"><Sparkles size={11} aria-hidden="true" />合击 · {aura}</span>}
            {sigNames.length > 0 && <span className="ink-tag ink-tag-gold">★专武 · {sigNames[0]}</span>}
          </div>
        </div>

        {/* Center: Clash emblem, BO3 exchange flags, and Power Balance bar */}
        <div className="tourney-center">
          <div className="tourney-clash-orb" aria-hidden="true">
            <Swords size={18} />
          </div>
          <span className="tourney-turn-label">第 {exchange.length + 1} 合</span>
          <div className="tourney-exchange-flags" aria-label="本局三合进度">
            {[0, 1, 2].map((slot) => (
              <i
                key={slot}
                className="tourney-flag"
                data-res={exchange[slot] === undefined ? 'idle' : exchange[slot] ? 'win' : 'lose'}
              />
            ))}
          </div>
          <div className="tourney-power-bar" title={`我方战力 ${playerPower} vs 敌方战力 ${enemyPower}`}>
            <span style={{ width: `${powerShare}%` }} />
          </div>
          <small className="tourney-elem-rule">金克木·木克土·土克水·水克火·火克金</small>
        </div>

        {/* Right: Opponent side */}
        <div className="tourney-side enemy">
          <div className="tourney-side-head">
            <strong>{opponent.name}</strong>
            <small>战力 {enemyPower}</small>
          </div>
          <div className="tourney-fighters">
            {opponent.roots.map((r, idx) => (
              <div key={`${r}-${idx}`} className="tourney-fighter enemy" data-root={r}>
                <span className="sect-commander-root" aria-hidden="true">{SPIRIT_ROOTS[r].name[0]}</span>
                <div className="tourney-fighter-meta">
                  <strong>{count === 3 ? `护法弟子 ${idx + 1}` : '主将'}</strong>
                  <small>{SPIRIT_ROOTS[r].name}</small>
                </div>
              </div>
            ))}
          </div>
          {/* Stance preview or Spirit-Eye Reveal */}
          <div className="tourney-stance" data-revealed={stance.revealed}>
            {stance.revealed && stance.exact ? (
              <>
                <span className="tourney-stance-badge revealed">
                  <Eye size={12} aria-hidden="true" />{stance.revealReason}
                </span>
                <p>敌方本合必出 <b>【{SECT_TACTICS[stance.exact].name}】</b>（可用克制招压制）</p>
              </>
            ) : (
              <>
                <span className="tourney-stance-badge">
                  <Shield size={12} aria-hidden="true" />起手势预兆
                </span>
                <p>
                  绝不出【{SECT_TACTICS[stance.excluded].name}】，极可能在
                  <b>【{SECT_TACTICS[stance.candidates[0]].name}】</b>与
                  <b>【{SECT_TACTICS[stance.candidates[1]].name}】</b>之间变招
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Latest Exchange Breakdown */}
      {latestBreakdown && <ExchangeBreakdownBar breakdown={latestBreakdown} />}

      {/* Lineup picker before bout locks in */}
      {!bout && !chiefOpens && (
        <DiscipleSeals
          label={count === 3 ? '依次点选三名真传合击' : '临阵选将'}
          disciples={entrants}
          chosenIds={ids}
          onChoose={(id) => setPicked((current) => current.includes(id)
            ? current.filter((member) => member !== id)
            : count === 1 ? [id] : [...current, id].slice(0, 3))}
          showPower
        />
      )}

      {/* Deciding bout stratagem */}
      {deciding && (
        <div className="tourney-stratagem-box">
          <div className="sheet-actions" role="group" aria-label="临场锦囊">
            {Object.entries(SECT_STRATAGEMS).map(([key, item]) => (
              <button
                type="button"
                className="ink-action"
                key={key}
                aria-pressed={stratagem === key}
                title={item.hint}
                onClick={() => setStratagem(key as SectStratagem)}
              >
                {item.name}
              </button>
            ))}
          </div>
          <p className="tourney-stratagem-note">
            {SECT_STRATAGEMS[stratagem].hint}
            {stratagem === 'art'
              ? (artTactic ? ` · 拿手招为【${SECT_TACTICS[artTactic].name}】` : ' · 所选真传须习有绝学')
              : ''}
          </p>
        </div>
      )}

      {/* Tactic Cards */}
      <div className="tourney-tactics" role="group" aria-label="选择出招">
        {TACTIC_KEYS.map((move) => {
          const item = SECT_TACTICS[move];
          const countersExact = stance.revealed && stance.exact && item.beats === stance.exact;
          return (
            <button
              type="button"
              key={move}
              className="tourney-tactic-btn"
              aria-pressed={tactic === move}
              data-recommended={countersExact || undefined}
              onClick={() => chooseTactic(move)}
            >
              <strong>{item.name}</strong>
              <small>{item.hint}{countersExact ? ' · 克敌' : ''}</small>
            </button>
          );
        })}
      </div>

      <div className="sheet-actions">
        <button
          type="button"
          className="ink-primary"
          disabled={(!meet.bout && lineup.length !== count) || !tactic}
          onClick={handleStrike}
        >
          <Swords size={14} aria-hidden="true" />出招决胜
        </button>
        <button
          type="button"
          className="ink-action"
          onClick={() => confirmForfeit ? state.forfeitSectMeet() : setConfirmForfeit(true)}
        >
          {confirmForfeit ? (meet.veinId && meet.kind !== 'challenge' ? '确认认负并让出彩头' : '确认认负') : '认负离场'}
        </button>
      </div>
    </div>
  );
}
