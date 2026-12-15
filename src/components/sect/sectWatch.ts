import { SPIRIT_VEINS, VEIN_MAP } from '../../data/sect';
import { sectInvasionOpponent } from '../../engine/sectEngine';
import { canPersonallyContestVein } from '../../engine/sectRtsBridge';
import type { GameState } from '../../types/game';
import { formatDuration } from '../../utils/format';

interface SectWatch {
  seal: string;
  title: string;
  action: string;
  sheet: `sect:${string}`;
  veinId?: string;
  urgent?: boolean;
}

/** One live missive, not another queue. It only opens the existing sheet. */
export function sectWatch(state: GameState): SectWatch {
  const { sect, rescueEvent, sectInvasion, sectTournament } = state;
  const march = sect.expedition;
  if (rescueEvent?.source === 'sect') {
    return { seal: '急', title: `${VEIN_MAP[rescueEvent.veinId].name} · 弟子遇险`, action: '赴援',
      sheet: 'sect:expedition', veinId: rescueEvent.veinId, urgent: true };
  }
  if (sectInvasion && sectInvasionOpponent(state)) {
    return { seal: '守', title: `${VEIN_MAP[sectInvasion.veinId].name} · 外宗来犯`, action: '迎战',
      sheet: 'sect:defense', veinId: sectInvasion.veinId, urgent: true };
  }
  if (march) {
    const name = VEIN_MAP[march.veinId].name;
    return { seal: march.contested ? '援' : '行',
      title: `${name} · ${march.contested ? '强敌拦路' : '余 ' + formatDuration(Math.ceil(march.remainingSec))}`,
      action: march.contested ? '驰援' : '看战况', sheet: 'sect:expedition', veinId: march.veinId, urgent: march.contested };
  }
  if (sectTournament?.status === 'active') {
    return { seal: '会', title: sectTournament.kind === 'challenge' ? '灵脉约战未了' : '宗门大比正酣',
      action: '续战', sheet: 'sect:tournament' };
  }
  if (!sect.disciples.length) {
    return { seal: '门', title: '山门初立，先收一位真传', action: '去招徒', sheet: 'sect:disciples' };
  }
  const next = SPIRIT_VEINS.find(({ id }) => canPersonallyContestVein(state, id));
  if (next) {
    return { seal: '探', title: `${next.name} · ${sect.controlledVeins.includes(next.id) ? '待亲征' : '前路已通'}`,
      action: '看军情', sheet: `sect:vein:${next.id}`, veinId: next.id };
  }
  return { seal: '安', title: '山门无事，香火正盛', action: '看供奉', sheet: 'sect:income' };
}
