import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FIRST_PROOFS, openStudy } from '../../engine/progressionEconomy/daoStudy';
import { readDaoMastery } from '../../engine/daoMasteryEngine';
import { useWorldStore } from '../../store/worldStore';
import type { GameState, SingularityId } from '../../types/game';
import { daoSheetId } from '../layout/SingularityEntry';

export function StudyReading({ state, id }: { state: Pick<GameState, 'daoMastery'>; id: SingularityId }) {
  const { exp, study = openStudy() } = readDaoMastery(state);
  const paid = study.paid[id] ?? 0;
  const [limit, value] = FIRST_PROOFS[id];
  return <section className="study-ledger" aria-label="大道授业明细">
    <strong>已付经验 {exp[id] ?? 0}</strong> · 今日已学 {paid}
    <p>七道共用学额。今日这一路还待分 {(study.demand[id] ?? 0) - paid}。按当日实练分配，未计入当前阶位。</p>
    <p>账号一次性首证 · {study.first[id]?.length ?? 0}/{limit}，每证 {value} 经验。已得计入总数，轮回不重领。</p>
  </section>;
}

// The existing ladder owns its dialog. Keep its guide, action and keyboard order intact.
export function StudyLedger({ id }: { id: SingularityId }) {
  const daoMastery = useWorldStore(s => s.daoMastery);
  const [hero, mount] = useState<Element | null>(null);
  useLayoutEffect(() => {
    mount(document.querySelector('[data-sheet="' + daoSheetId(id) + '"] .dao-natural-card'));
  }, [id]);
  return hero && createPortal(<StudyReading state={{ daoMastery }} id={id} />, hero);
}
