import { useLayoutEffect, useRef, useState } from 'react';
import { GUARDIAN_FACTIONS, STAR_CALL_POOLS, STAR_GUARDIAN_MAP, type GuardianId, type GuardianPoolId } from '../../../data/starGuardians';
import { readStarGuardians, unlockedGuardianSlots } from '../../../engine/starGuardians/engine';
import type { StarCallOutcome } from '../../../engine/starGuardians/types';
import { useWorldStore } from '../../../store/worldStore';
import { getPowerMode } from '../../../utils/powerProfile';
import { Action, LootTray, RiteStamp, SilkScroll, type LootTrayEntry } from '../../system';
import { ArrivalFigure, arrivals, MoonPool } from './GuardianArrival';
import '../../../styles/scenes/moonPool.css';

export interface StarCallRevealModalProps {
  outcomes: StarCallOutcome[];
  pool: GuardianPoolId;
  paid?: number;
  exchange?: boolean;
  bonus?: string;
  failure?: string;
  count: 1 | 10;
  currencyCount: number;
  currencyName: string;
  canDraw1: boolean;
  canDraw10: boolean;
  deployedIds?: readonly GuardianId[];
  onDrawAgain: (count: 1 | 10) => void;
  onOpenRoster: (guardianId?: GuardianId) => void;
  onGoTower?: () => void;
  onClose: () => void;
}

// Never sort or splice the receipt. A film index is a reference into the original draw.
export function arrivalsInOrder(rows: StarCallOutcome[]) {
  return rows.flatMap((row, index) =>
    row.kind === 'guardian' && row.guardianId && row.isNew && !row.convertedShards
      ? [{ id: row.guardianId, index }] : []);
}

export function starLine(row: StarCallOutcome, i: number): LootTrayEntry {
  const key = String(i + 1).padStart(2, '0');
  const name = row.guardianId && STAR_GUARDIAN_MAP[row.guardianId].name;
  const base = {id: key, label: key + '　'};
  if (row.kind === 'guardian' && name) {
    return { ...base, label: base.label + name,
      amount: row.convertedShards ? '折算碎玉 +' + row.convertedShards : row.isNew ? '新得本体' : '魂印 +1',
      bucket: row.convertedShards ? 'converted' : 'settled' };
  }
  if (row.kind === 'traces' && row.tracesFaction) {
    return { ...base, label: base.label + GUARDIAN_FACTIONS[row.tracesFaction].short + '道痕',
      amount: '×' + row.tracesAmount + (row.bonusLabel ? '（含' + row.bonusLabel + '）' : '') };
  }
  return { ...base, amount: row.bonusLabel ?? '星道资粮' };
}

export function StarCallRevealModal({
  outcomes, pool, count, paid = count, currencyCount, currencyName, exchange, bonus, failure,
  canDraw1, canDraw10, onDrawAgain, onOpenRoster, onGoTower, onClose,
}: StarCallRevealModalProps) {
  const s = useWorldStore();
  const sg = readStarGuardians(s);
  const squad = sg.activeSquad;
  const slots = unlockedGuardianSlots(s);
  const [position, setPosition] = useState(0);
  const [again, setAgain] = useState(false);
  const [notice, setNotice] = useState('');
  const [fast, skip] = useState(
    () =>
      getPowerMode() !== 'rich' ||
      (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches),
  );
  const surface = useRef<HTMLDivElement>(null);
  const heroes = arrivalsInOrder(outcomes);
  const hero = heroes[position];
  const id = hero?.id;
  const single = outcomes.length === 1;
  const seat = id ? squad.indexOf(id) : -1;
  const full = slots > 0 && squad.length >= slots;
  const lead = full && squad[0] ? STAR_GUARDIAN_MAP[squad[0]].name : null;
  const source = exchange ? '天机碎玉兑换' : STAR_CALL_POOLS[pool].name + (count === 10 ? ' · 十连' : ' · 单抽');
  const cost = source + '　用 ' + paid + ' ' + currencyName + ' · 余 ' + currencyCount;
  const summary = () => { setPosition(heroes.length); setAgain(false); skip(true); };
  useLayoutEffect(() => { surface.current?.focus({preventScroll: true}); }, [position]);

  function deploy(target: GuardianId) {
    const live = useWorldStore.getState();
    const now = readStarGuardians(live);
    const current = now.activeSquad;
    if (live.saveEpoch !== s.saveEpoch || live.reincarnationCount !== s.reincarnationCount ||
        !now.owned[target] || current.includes(target) || !slots ||
        unlockedGuardianSlots(live) !== slots || current.join('|') !== squad.join('|')) {
      setNotice('阵位有变，请再看一眼。');
      return;
    }
    const ok = live.setActiveGuardians([...(full ? current.slice(1) : current), target]);
    setNotice(ok ? '' : '未能更换，请检查阵位与存档。');
  }

  const roster = (who: GuardianId) => { onClose(); onOpenRoster(who); };
  const lines = outcomes.map(starLine);
  const label = id ? STAR_GUARDIAN_MAP[id].name : '星光落定';
  return (
    <SilkScroll title={label} panoramic immersive className="wd-meeting" onClose={again ? summary : onClose}>
      <div ref={surface} tabIndex={-1} className="wd-arrival" data-fast={fast} data-summary={!hero}>
        <MoonPool key={position} />
        {hero && id ? <>
          <ArrivalFigure key={id} id={id} next={!again ? heroes[position + 1]?.id : undefined} />
          {(!single || !fast) && <div className="wd-meet-top">
            <Action tone="secondary" size="compact" verb={again ? '返回所得' : '跳过'}
              onIntent={single ? () => skip(true) : summary} />
          </div>}
          <div className="wd-meet-words" key={'words-' + id} aria-live="polite">
            <RiteStamp inline outcome="win" sealText={STAR_GUARDIAN_MAP[id].sigil}
              title={label} evidence={<q>{arrivals[id].line}</q>} />
            {single && <div className="wd-single-detail">
              <LootTray inline receiptKey={id} settled={[{id, label: '新得', amount: arrivals[id].use}]} reveal="instant" />
              <p>{seat >= 0 ? '已入阵 · 第 ' + (seat + 1) + ' 席'
                : lead ? '满席，上阵将换下 ' + lead : slots ? '尚未入阵' : '阵位未开'}</p>
              {notice && <p role="status">{notice}</p>}
              <div className="wd-seat-actions">
                <Action tone="secondary" size="compact" verb="布阵细选" onIntent={() => roster(id)} />
                {seat < 0 && sg.owned[id] && slots > 0 && <Action tone="rite"
                  verb={lead ? '上阵 · 换下' + lead : '上阵'} onIntent={() => deploy(id)} />}
                {seat >= 0 && onGoTower && <Action tone="battle" verb="进塔试手" onIntent={() => { onClose(); onGoTower(); }} />}
              </div>
              <p className="wd-meet-cost">{cost}</p>
            </div>}
          </div>
          <footer className="wd-meet-bottom">
            {single ? <Action tone="secondary" verb="收起" onIntent={onClose} /> :
              <Action tone="secondary" verb={!again && position + 1 < heroes.length ? '下一位' : '看所得'}
                consequence={`${position + 1} / ${heroes.length}`}
                onIntent={() => !again && position + 1 < heroes.length ? setPosition(position + 1) : summary()} />}
          </footer>
        </> : (
          <section className="wd-call-summary">
            <RiteStamp inline outcome="unseal" sealText="星"
              title={heroes.length ? `今夜初见 · ${heroes.length} 位` : '星光落定'} evidence={cost} />
            <div className="wd-sum-body" data-local-scroll="">
              {heroes.map(({ id, index }, n) => {
                const place = squad.indexOf(id);
                return <div className="wd-new-friend" key={index}>
                  <button type="button" aria-label={'重看' + STAR_GUARDIAN_MAP[id].name}
                    onClick={() => { setAgain(true); setPosition(n); }}>
                    <strong>{STAR_GUARDIAN_MAP[id].name}　<small>重看</small></strong>
                    <span>{arrivals[id].use}</span>
                  </button>
                  <Action tone="secondary" size="compact" verb="布阵" consequence={place >= 0 ? `第 ${place + 1} 席` : '未入阵'}
                    onIntent={() => roster(id)} />
                </div>;
              })}
              {bonus && <p>星潮另赠 · {bonus}</p>}
              <LootTray inline receiptKey={source} settled={lines} reveal="instant" title="按所得先后逐笔列出" />
            </div>
            {failure && <p role="alert">{failure}</p>}
            <footer className="wd-summary-controls">
              {!exchange && <Action tone="secondary" size="compact" verb={count === 10 ? '再请十连' : '再请一抽'}
                price={count + ' ' + currencyName} state={(count === 10 ? canDraw10 : canDraw1) ? 'idle' : 'disabled'}
                onIntent={() => onDrawAgain(count)} />}
              <Action tone="battle" verb="收起" onIntent={onClose} />
            </footer>
          </section>
        )}
      </div>
    </SilkScroll>
  );
}
