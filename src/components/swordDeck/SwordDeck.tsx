import { SwordChoice } from './useSwordPress';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { GAUNTLET_BOON_MAP, type GauntletBoonId } from '../../data/arena';
import { EXAMINERS } from '../../data/swordDeck/examiners';
import { PUZZLES } from '../../data/swordDeck/puzzles';
import { RELICS, SCROLLS } from '../../data/swordDeck/relics';
import { resolveCombatForm, type CombatFormId } from '../../engine/combat/combatForm';
import { closedDaoTrial, swordTombBoonChoices } from '../../engine/daoExamEngine';
import { daoTier } from '../../engine/daoLadderEngine';
import { diagnose } from '../../engine/swordDeck';
import { useWorldStore } from '../../store/worldStore';
import { swordForms } from '../../engine/swordDeck/equipment';
import { BattleStage } from './BattleStage';
import { Loadout } from './Loadout';
import { readEmbers, recordFame } from './glory';
import { Camp, Draft, Hanshan, TombMap, numeral } from './Scroll';
import { openPage, stamp } from './checkpoint';
import { advance, currentBattle, finished, forms, recordOutcome, settlement, startJourney,
  type Journey, type JourneyStep, type Mode } from './journey';
import { boonRelic, exam, openTomb, sealVictory, takeBoon, worldReady } from './world';
import './desk.css';

const titles = { trial: '问剑五试', tomb: '古剑冢', exam: '寒山试剑台' };
const stale = '此卷已换，暂不能落笔。请回山重开存档。';
const storage = '此处未能留笺，请腾出余地再试。';

function name(j: Journey) {
  if (j.mode === 'trial') return '第' + numeral(j.index) + '试 · ' + PUZZLES[j.index - 1].name;
  if (j.mode === 'exam') return '寒山 · 第' + numeral(j.index) + '剑';
  const floor = j.run?.phase === 'map' ? j.run.floor + 1 : j.run?.path.length ?? 1;
  return (j.index === 6 ? '沉潭' : '深冢') + ' · 第' + numeral(floor) + '关';
}

function Audience({ j, back, again, next }: {
  j: Journey; back: () => void; again: () => void; next: () => void;
}) {
  const b = currentBattle(j)!;
  const won = b.result === 'won';
  const trial = j.mode === 'trial';
  return <section className="sd-leaf" data-sword="result">
    <span className="sd-kicker">{trial ? '沈迟 · 识剑语' : '收锋 · 剑评'}</span>
    <h2>{won ? trial ? '破局' : j.mode === 'exam' ? j.formal ? '剑道有证' : '问剑已毕' : '沉潭照胆' : '还可再试'}</h2>
    <p className="sd-verse">{trial && won ? PUZZLES[j.index - 1].outro.join('') : diagnose(b).join('')}</p>
    <p>交锋 {b.turn} 合　破定 {b.stats.breaks} 次　截势 {b.stats.interrupts} 次</p>
    {j.mode === 'exam' && <p>{j.formal ? won ? '已落剑道亲证。回阶碑，亲自破壁。' : '此番未取道证。'
      : '只论剑招，不发道证。'}</p>}
    {j.mode === 'tomb' && won && <p>{j.index === 15 ? '得兵形残卷「' + SCROLLS[j.form].name + '」，随此地剑笺留存。'
      : j.formal ? '六影皆过，照胆剑诀收入剑意残卷。' : '旧影重逢，不重授残卷。'}</p>}
    <div className="sd-actions">
      <SwordChoice data-sword="back" className="sd-quiet" onClick={back}>回{titles[j.mode]}</SwordChoice>
      {!won && <SwordChoice data-sword="again" className="sd-call" onClick={again}>再试一回</SwordChoice>}
      {won && trial && j.index < 5 && <SwordChoice data-sword="next" className="sd-call" onClick={next}>再问一剑</SwordChoice>}
    </div>
  </section>;
}

function boons(ids: readonly GauntletBoonId[], choose: (id: GauntletBoonId) => void) {
  return <section className="sd-leaf" data-sword="boons">
    <span className="sd-kicker">守剑人 · 借一式</span><h2>带哪一招过桥？</h2>
    <p>残影只随下一战，不占古器。</p>
    <div className="sd-picks">{ids.map(id => <SwordChoice key={id} data-sword-boon={id} onClick={() => choose(id)}>
      <b>{GAUNTLET_BOON_MAP[id].name}</b><span>{RELICS[boonRelic[id]].description}</span>
    </SwordChoice>)}</div>
  </section>;
}

export default function SwordDeck({ mode: entry, onExit }: { mode: Mode; onExit: () => void }) {
  const [mode, setMode] = useState(entry);
  const dialog = useRef<HTMLDialogElement>(null);
  const [epoch] = useState(() => useWorldStore.getState().saveEpoch);
  const [page] = useState(() => openPage(useWorldStore.getState()));
  const [message, notify] = useState(page.note);
  const [profile, setProfile] = useState(page.profile);
  const [pending, setPending] = useState(page.active);
  const [j, setJourney] = useState<Journey>();
  const [opening, setOpening] = useState<number>();
  const [comment, setComment] = useState<string>();
  const [settling, setSettling] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [form, setForm] = useState<CombatFormId>(() => {
    const s = useWorldStore.getState();
    const id = resolveCombatForm(s).id;
    return swordForms(s)[id].learned ? id : 'flying_sword';
  });
  const [secondary, setSecond] = useState<CombatFormId>(form === forms[0] ? forms[1] : forms[0]);
  const [rank, setRank] = useState<number>(() => closedDaoTrial(useWorldStore.getState(), exam)?.tier ?? 1);
  const [abandoned, setAbandoned] = useState(false);
  const world = useWorldStore.getState();
  const tier = daoTier(world, 'gear_soul');
  const official = closedDaoTrial(world, exam);
  const owed = mode === 'tomb' ? swordTombBoonChoices(world) : [];
  const lock = useRef<JourneyStep['type'] | undefined>(undefined);
  type Follow = Extract<JourneyStep, { type: 'end' | 'switch' | 'soul' | 'domain' }>;
  const afterPlay = useRef<{ turn: number; action: Follow } | undefined>(undefined);

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  // A following release may arrive before React commits the played card.
  // Keep just one follow-up for this turn: a winning/auto-ending strike
  // must not also end the *next* turn. Never replay a rejected instruction.
  useLayoutEffect(() => {
    lock.current = undefined;
    const queued = afterPlay.current;
    afterPlay.current = undefined;
    if (queued && j) {
      const b = currentBattle(j);
      if (b?.result === 'playing' && b.turn === queued.turn) act(queued.action);
    }
  }, [j]);
  useEffect(() => {
    if (!settling) return;
    const timer = window.setTimeout(() => setSettling(false),
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520);
    return () => window.clearTimeout(timer);
  }, [settling]);

  function ready() {
    if (!page.fresh() || !worldReady(epoch)) {
      notify(stale);
      return false;
    }
    return true;
  }

  function begin(index: number) {
    if (!ready()) return;
    const s = useWorldStore.getState();
    const from = mode === 'tomb' && index === 6 ? s.swordTrials.tombCleared % 6 : 0;
    const p = { ...profile, serial: (profile.serial + 1) >>> 0 };
    const seed = stamp([page.who.seed, index, from, p.serial, form, secondary].join(':'));
    const embers = mode === 'tomb' ? readEmbers(s) : undefined;
    const journey = startJourney(s, p, { mode, form, secondary, index, from, seed, embers });
    if (!journey) return notify('山门未开，且先回阁整剑。');
    if (!page.store(p, journey)) return notify(storage);
    notify(undefined);
    setJourney(journey);
    setProfile(p);
    setPending(undefined);
    setOpening(undefined);
    setComment(undefined);
  }

  function act(action: JourneyStep): boolean {
    if (settling || !j) return false;
    if (lock.current) {
      const turn = currentBattle(j)?.turn;
      if (lock.current === 'play' && turn !== undefined && !afterPlay.current &&
          (action.type === 'end' || action.type === 'switch' || action.type === 'soul' || action.type === 'domain'))
        afterPlay.current = { turn, action };
      return false;
    }
    if (!ready()) return false;
    const next = advance(j, action, useWorldStore.getState());
    if (!next) return false;
    const ticket = settlement(j, next);
    const b = currentBattle(next);
    const done = finished(next);
    if (ticket && (!b || !sealVictory(epoch, ticket, b))) {
      notify('未能印下此剑。请核对道证与存档，暂勿离席。');
      return false;
    }
    const p = recordOutcome(next, profile);
    const saved = page.store(p, done ? undefined : next);
    if (!saved && !ticket) {
      notify(storage);
      return false;
    }
    lock.current = action.type;
    const recorded = recordFame(useWorldStore.getState(), j, next);
    notify(!saved ? '亲证已入主卷，余局未能留笺。请腾出余地再行。'
      : !recorded ? '此剑已落，剑名却未能入卷。请腾出余地。' : undefined);
    if (b && b.result !== 'playing' && currentBattle(j)?.result === 'playing') {
      setSettling(true);
      if (next.mode === 'exam' && b.result === 'won' && (next.formal || !profile.visits.includes(next.index)))
        setComment(diagnose(b)[0]);
    }
    setProfile(p);
    setJourney(next);
    return true;
  }

  function borrow(id: GauntletBoonId) {
    if (!ready() || !takeBoon(epoch, id)) return notify('这一招尚未借成，请核对存档再试。');
    notify(undefined);
    if (j) setJourney({ ...j });
    else setAbandoned(!abandoned);
  }

  function back() { setJourney(undefined); setComment(undefined); setOpening(undefined); }
  function options() {
    return <Loadout world={world} tomb={mode === 'tomb'} form={form} secondary={secondary} scrolls={profile.scrolls}
      onSecond={setSecond} onForm={id => {
        if (secondary === id) setSecond(form);
        setForm(id);
      }} />;
  }

  function menu() {
    if (pending) return <section className="sd-leaf">
      <span className="sd-kicker">未收的一局 · {titles[pending.mode]}</span>
      <h2>{name(pending)}</h2><p>上次的剑招仍在。另开一局，便不再续此局。</p>
      <div className="sd-actions">
        <SwordChoice className="sd-quiet" data-sword="abandon" onClick={() => {
          if (!confirm) return setConfirm(true);
          if (!ready() || !page.store(profile)) return notify(storage);
          setPending(undefined);
          setConfirm(false);
        }}>{confirm ? '确实弃局' : '另起一局'}</SwordChoice>
        <SwordChoice className="sd-call" data-sword="resume" onClick={() => {
          if (ready()) { setMode(pending.mode); setJourney(pending); setPending(undefined); }
        }}>续上此局</SwordChoice>
      </div>
    </section>;
    if (mode === 'trial') return <section className="sd-leaf">
      <span className="sd-kicker">隔溪迟了一瞬 · 沈迟</span><h2>问剑五试</h2>
      <p>借残招五式，习得收剑。不耗丹石。</p>
      <div className="sd-lessons">{PUZZLES.map(p => <SwordChoice key={p.id} data-sword={'trial-' + p.id} onClick={() => setOpening(p.id)}>
        <small>第{numeral(p.id)}试</small><b>{p.name}</b><span>{profile.trials.includes(p.id) ? '已破' : '请剑'}</span>
      </SwordChoice>)}</div>
      {mode !== entry && <SwordChoice className="sd-quiet sd-return" onClick={() => setMode(entry)}>回{titles[entry]}</SwordChoice>}
    </section>;
    if (mode === 'exam') return <section className="sd-leaf sd-exam">
      <span className="sd-kicker">寒山第{numeral(rank)}剑</span><h2>{EXAMINERS[rank - 1].name}</h2>
      <div className="sd-ranks" role="group" aria-label="选择寒山考官">{EXAMINERS.map(e =>
        <SwordChoice data-sword-rank={e.rank} aria-label={e.name} key={e.rank} aria-pressed={rank === e.rank}
          onClick={() => setRank(e.rank)}>{numeral(e.rank)}</SwordChoice>)}</div>
      <p>{official?.tier === rank ? '此战取证。两相须亲手命中。' +
        (official.terms.gap ? '后相再破定或弹反' + numeral(official.terms.gap) + '次。' : '')
        : official ? '此席只切磋。第' + numeral(official.tier) + '剑可取道证。' : '此席只切磋，不授道证。实证齐备，再来叩关。'}</p>
      {options()}
      <div className="sd-actions">
        <SwordChoice className="sd-quiet" data-sword="study" onClick={() => setMode('trial')}>先试残局</SwordChoice>
        <SwordChoice data-sword="fight" className="sd-call" onClick={() => setOpening(rank)}>{official?.tier === rank ? '入场应考' : '请君赐教'}</SwordChoice>
      </div>
    </section>;
    if (owed.length) return boons(owed, borrow);
    const eligible = openTomb(world);
    const cleared = world.swordTrials.tombCleared;
    return <section className="sd-leaf">
      <span className="sd-kicker">溪上剑冢 · 问剑牌局</span><h2>沉潭试炼</h2>
      <p>{eligible ? <>浅潭初闯，两相皆须亲手递剑。<br />重游与深冢只问胜负。</> : '剑道四阶、化神初期起，携已缚剑格的本命真身来。'}</p>
      {options()}
      <div className="sd-actions">
        <SwordChoice data-sword="shallow" className="sd-call" disabled={!eligible} onClick={() => begin(6)}>
          {cleared === 6 ? '重游六关' : cleared ? '续第' + numeral(cleared + 1) + '关' : '入浅潭 · 六关'}</SwordChoice>
        <SwordChoice data-sword="deep" className="sd-quiet" disabled={!eligible || tier < 5} onClick={() => begin(15)}>
          {tier < 5 ? '五阶开深冢' : '深冢 · 十五关'}</SwordChoice>
      </div>
      {tier >= 5 && <p>通深冢，得所用兵形的残卷。已拓 {profile.scrolls.length} / 5。</p>}
    </section>;
  }

  function render(): ReactNode {
    if (opening && mode === 'exam') return <Hanshan rank={opening} proceed={() => begin(opening)} exit={back} />;
    if (opening) {
      const puzzle = PUZZLES[opening - 1];
      return <section className="sd-leaf">
        <span className="sd-kicker">第{numeral(opening)}试 · 沈迟</span><h2>{puzzle.name}</h2>
        {puzzle.intro.map(line => <p className="sd-verse" key={line}>{line}</p>)}
        <div className="sd-actions"><SwordChoice className="sd-quiet" onClick={back}>重选</SwordChoice>
          <SwordChoice className="sd-call" data-sword="begin" onClick={() => begin(opening)}>试一剑</SwordChoice></div>
      </section>;
    }
    if (!j) return menu();
    const b = currentBattle(j);
    if (b && (settling || b.result === 'playing')) return <BattleStage battle={b} title={name(j)} carried={j.run?.relics} onExit={onExit} onAction={act} />;
    if (comment) return <Hanshan rank={j.index} comment={comment} proceed={() => setComment(undefined)} exit={onExit} />;
    if (finished(j)) return <Audience j={j} again={() => { back(); if (mode === 'tomb') begin(j.index); else setOpening(j.index); }}
      back={back} next={() => { back(); setOpening(j.index + 1); }} />;
    if (!j.run) return null;
    if (j.run.phase === 'reward') return <Draft run={j.run} act={act} />;
    if (j.run.phase === 'camp') return <Camp run={j.run} act={act} exit={onExit} />;
    if (j.formal && owed.length) return boons(owed, borrow);
    return <TombMap run={j.run} act={act} />;
  }

  return <dialog data-sword-surface={mode} className="sd-desk" ref={dialog} aria-label={titles[mode]}
    onCancel={e => { e.stopPropagation(); e.preventDefault(); if (e.target === e.currentTarget) onExit(); }}>
    <div className="sd-page" data-local-scroll>
      {!(j && (settling || currentBattle(j)?.result === 'playing')) &&
        <button className="sd-leave" data-sword="exit" onClick={onExit}>{j && !finished(j) ? '暂离' : '回阁'}</button>}
      {render()}
      {message && <button className="sd-notice" role="alert" onClick={() => notify(undefined)}>{message}　知道了</button>}
    </div>
  </dialog>;
}
